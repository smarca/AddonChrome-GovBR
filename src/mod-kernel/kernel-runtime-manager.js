/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-runtime-manager.js
- Hash: 9da1f8ead19f8644efbe02c847000772
- Sign: 4c8ca8f70eb8b8fa1d33fd67b657fe4a873f7fd330966d1a4ab6d71ee80e1a23
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-runtime-manager.js
 * - Classe Exportada: JusGovKernelRuntimeManager (self.JusGovKernelRuntimeManager) extends BaseModulo
 * - Responsabilidade: Orquestrador universal de módulos e runtimes do addon sob o Kernel (100% genérico,
 *   independente de domínio/UI). Executa boot ordenado por prioridade e dependências, garante execução única
 *   sem possibilidade de duplicação (modo 'singleton' com trava atômica in-flight), gerencia múltiplos runtimes
 *   isolados (modo 'paralelo' com AbortController e teto maxInstancias), supervisiona escopos
 *   ('background' | 'primeiro_plano' | 'hibrido') e recupera módulos caídos com cooldown e circuit-breaker.
 * - Referências: ADR-265, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelRuntimeManager = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'JusGovKernelRuntimeManager'; } inicializar() { return true; } destruir() { return true; } };

    const COOLDOWN_RECUP_MS = 15000;
    const JANELA_CIRCUITO_MS = 300000;
    const MAX_RECUPS_JANELA = 3;

    const NULL_RUNTIME_MGR = Object.freeze({
        inicializar: async () => true,
        estaVivo: () => false,
        registrarModulo: () => false,
        registrarAssociacaoSegura: () => false,
        iniciarModulo: async () => ({ ok: false, motivo: 'runtime_manager_indisponivel' }),
        iniciarInstanciaParalela: async () => ({ ok: false, motivo: 'runtime_manager_indisponivel' }),
        iniciarTodosPrioritarios: async () => ({ ok: false, iniciados: 0, falhas: 0 }),
        obterInstancia: () => null,
        encerrarInstancia: async () => false,
        verificarSaudeERecuperar: async () => ({ ok: false, verificados: 0, recuperados: 0 }),
        listarModulos: () => [],
        podarEncerrados: () => ({ ok: true, removidos: 0 }),
        obterMetricas: () => ({ ok: false, totalRegistrados: 0, singletonsAtivos: 0, paralelosAtivos: 0, duplicacoesBloqueadas: 0 }),
        destruir: () => true
    });

    const _instanciaViva = (inst, spec = null) => {
        if (!inst || typeof inst !== 'object') return false;
        if (inst._destruido === true) return false;
        if (typeof inst.estaVivo === 'function') { try { if (!inst.estaVivo()) return false; } catch (_) { return false; } }
        if (spec && typeof spec.sonda === 'function') { try { return Boolean(spec.sonda(inst)); } catch (_) { return false; } }
        return true;
    };

    class JusGovKernelRuntimeManager extends Base {
        static get NULL_OBJECT() { return NULL_RUNTIME_MGR; }

        constructor(opcoes = {}) {
            super('JusGovKernelRuntimeManager');
            this._opcoes = opcoes || {};
            this._destruido = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._catalogo = new Map();
            this._singletons = new Map();
            this._paralelos = new Map();
            this._locksInicio = new Map();
            this._locksParalelos = new Map();
            this._acParalelosEmVoo = new Map();
            this._canceladosInicio = new Set();
            this._canceladosParalelos = new Set();
            this._ordemSeq = 0;
            this._stats = { totalInicios: 0, duplicacoesBloqueadas: 0, totalRecuperacoes: 0, totalFalhas: 0, totalEncerrados: 0 };
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('kernel_runtime_manager', this);
            }
        }

        async inicializar() {
            this._destruido = false;
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem && typeof mem.registrarPodador === 'function') {
                mem.registrarPodador('kernel_runtime_manager', () => this.podarEncerrados());
                if (typeof mem.registrarMedidorMemoria === 'function') mem.registrarMedidorMemoria('kernel_runtime_manager', () => this._contarParalelosAtivos());
            }
            return true;
        }

        estaVivo() { return !this._destruido; }

        _emitirBus(topico, dados) {
            const bus = root && root.JusGovInstanciaKernelEventBus;
            if (bus && typeof bus.emitir === 'function' && bus.estaVivo()) {
                try { bus.emitir(topico, dados, { origem: 'kernel_runtime_manager' }); } catch (_) { }
            }
        }

        registrarModulo(idRaw, spec = {}) {
            if (this._destruido) return false;
            const id = String(idRaw || '').trim().toLowerCase();
            if (!id || !spec || typeof spec !== 'object') return false;
            const modo = spec.modo === 'paralelo' ? 'paralelo' : 'singleton';
            const escopo = ['background', 'primeiro_plano', 'hibrido'].includes(spec.escopo) ? spec.escopo : 'background';
            const anterior = this._catalogo.get(id);
            const reg = {
                id,
                nome: String(spec.nome || id),
                modo,
                escopo,
                prioridade: Math.max(0, Math.min(9, Number(spec.prioridade !== undefined ? spec.prioridade : 5))),
                ordem: anterior ? anterior.ordem : ++this._ordemSeq,
                autoIniciar: spec.autoIniciar !== false && modo === 'singleton',
                maxInstancias: modo === 'paralelo' ? Math.max(1, Math.min(64, Number(spec.maxInstancias || 16))) : 1,
                recuperavel: spec.recuperavel !== false && modo === 'singleton',
                dependencias: Array.isArray(spec.dependencias) ? spec.dependencias.map((d) => String(d || '').trim().toLowerCase()).filter(Boolean) : [],
                fabrica: typeof spec.fabrica === 'function' ? spec.fabrica : null,
                inicializar: typeof spec.inicializar === 'function' ? spec.inicializar : null,
                sonda: typeof spec.sonda === 'function' ? spec.sonda : null,
                encerrar: typeof spec.encerrar === 'function' ? spec.encerrar : null,
                nomeGlobal: spec.nomeGlobal ? String(spec.nomeGlobal) : '',
                ultimoErro: anterior ? anterior.ultimoErro : '',
                ultimoInicioTs: anterior ? anterior.ultimoInicioTs : 0,
                ultimaRecupTs: anterior ? anterior.ultimaRecupTs : 0,
                recupsJanela: (anterior && Array.isArray(anterior.recupsJanela)) ? anterior.recupsJanela.slice() : []
            };
            this._catalogo.set(id, reg);
            if (spec.instanciaExistente && modo === 'singleton' && _instanciaViva(spec.instanciaExistente, reg)) {
                const regAt = this._singletons.get(id);
                if (!regAt || !_instanciaViva(regAt.instancia, reg)) {
                    const agoraEx = Date.now();
                    reg.ultimoInicioTs = agoraEx;
                    this._singletons.set(id, { instancia: spec.instanciaExistente, iniciadaEmTs: agoraEx, meta: {} });
                    if (reg.nomeGlobal && this._registrarSingleton && root) root[reg.nomeGlobal] = spec.instanciaExistente;
                }
            }
            return true;
        }

        /* Registra modulo associado externo de forma isolada e blindada (nunca derruba o Kernel) */
        registrarAssociacaoSegura(idRaw, spec = {}) {
            if (this._destruido || !spec || typeof spec !== 'object') return false;
            let falhas = 0;
            const seguro = (fn, retornoPadrao) => (...args) => {
                if (typeof fn !== 'function' || falhas >= 3) return retornoPadrao;
                try {
                    const r = fn(...args);
                    if (r && typeof r.then === 'function') {
                        return r.catch(() => { falhas++; return retornoPadrao; });
                    }
                    falhas = 0;
                    return r;
                } catch (_) {
                    falhas++;
                    return retornoPadrao;
                }
            };
            return this.registrarModulo(idRaw, Object.assign({}, spec, {
                autoIniciar: false,
                recuperavel: false,
                prioridade: 8,
                inicializar: spec.inicializar ? seguro(spec.inicializar, false) : null,
                sonda: spec.sonda ? seguro(spec.sonda, false) : null,
                encerrar: spec.encerrar ? seguro(spec.encerrar, true) : null
            }));
        }

        async _garantirDependencias(spec, visitados = new Set()) {
            if (!spec || !Array.isArray(spec.dependencias) || spec.dependencias.length === 0) return true;
            visitados.add(spec.id);
            for (let i = 0; i < spec.dependencias.length; i++) {
                const depId = spec.dependencias[i];
                if (visitados.has(depId)) continue;
                const depSpec = this._catalogo.get(depId);
                if (depSpec && depSpec.modo === 'singleton' && !this.obterInstancia(depId)) {
                    await this.iniciarModulo(depId, { _visitados: visitados });
                }
            }
            return true;
        }

        async iniciarModulo(idRaw, opcoes = {}) {
            if (this._destruido) return { ok: false, motivo: 'runtime_manager_destruido' };
            const id = String(idRaw || '').trim().toLowerCase();
            const spec = this._catalogo.get(id);
            if (!spec) return { ok: false, motivo: 'modulo_nao_registrado', id };
            if (spec.modo === 'paralelo') {
                return await this.iniciarInstanciaParalela(id, String((opcoes && opcoes.instanciaId) || `${id}_${Date.now().toString(36)}`), opcoes);
            }
            const atual = this._singletons.get(id);
            if (atual && _instanciaViva(atual.instancia, spec)) {
                this._stats.duplicacoesBloqueadas++;
                this._emitirBus('runtime:duplicacao_bloqueada', { id, modo: 'singleton' });
                return { ok: true, id, instancia: atual.instancia, reutilizada: true };
            }
            if (this._locksInicio.has(id)) {
                this._stats.duplicacoesBloqueadas++;
                return await this._locksInicio.get(id);
            }
            this._canceladosInicio.delete(id);
            const prom = (async () => {
                let inst = null;
                try {
                    if (spec.dependeDe && spec.dependeDe.length > 0) {
                        await this._garantirDependencias(spec, (opcoes && opcoes._visitados) || new Set());
                    }
                    if (this._destruido || this._canceladosInicio.has(id)) return { ok: false, id, motivo: 'inicio_cancelado' };
                    if (spec.fabrica) inst = await spec.fabrica(opcoes || {});
                    if (!inst || !_instanciaViva(inst, spec)) throw new Error(`fabrica_retornou_invalido:${id}`);
                    const _descSing = async (o) => { try { if (spec.encerrar) await spec.encerrar(o, 'inicio_cancelado'); else if (typeof o.destruir === 'function') await o.destruir({ intencional: true, silencioso: true, motivo: 'inicio_cancelado' }); } catch (_) { } return { ok: false, id, motivo: 'inicio_cancelado' }; };
                    if (this._destruido || this._canceladosInicio.has(id)) return await _descSing(inst);
                    if (spec.inicializar) await spec.inicializar(inst, opcoes || {});
                    else if (typeof inst.inicializar === 'function') await inst.inicializar(opcoes || {});
                    if (this._destruido || this._canceladosInicio.has(id)) return await _descSing(inst);
                    if (spec.nomeGlobal && this._registrarSingleton && root) root[spec.nomeGlobal] = inst;
                    const agora = Date.now();
                    spec.ultimoInicioTs = agora;
                    spec.ultimoErro = '';
                    this._singletons.set(id, { instancia: inst, iniciadaEmTs: agora, meta: (opcoes && opcoes.meta) || {} });
                    this._stats.totalInicios++;
                    this._emitirBus('runtime:iniciado', { id, modo: 'singleton', escopo: spec.escopo, prioridade: spec.prioridade });
                    return { ok: true, id, instancia: inst, reutilizada: false };
                } catch (err) {
                    /* A2: Garante encerramento limpo se inicializar() falhar após a fábrica instanciar */
                    if (inst) {
                        try {
                            if (spec.encerrar) await spec.encerrar(inst, 'erro_inicio');
                            else if (typeof inst.destruir === 'function') await inst.destruir({ intencional: true, silencioso: true, motivo: 'erro_inicio' });
                        } catch (_) { }
                    }
                    spec.ultimoErro = String((err && err.message) || err);
                    this._stats.totalFalhas++;
                    this._emitirBus('runtime:falha', { id, modo: 'singleton', erro: spec.ultimoErro });
                    return { ok: false, id, erro: spec.ultimoErro };
                } finally {
                    this._locksInicio.delete(id);
                    this._canceladosInicio.delete(id);
                }
            })();
            this._locksInicio.set(id, prom);
            return await prom;
        }

        async iniciarInstanciaParalela(idRaw, instanciaIdRaw, opcoes = {}) {
            if (this._destruido) return { ok: false, motivo: 'runtime_manager_destruido' };
            const id = String(idRaw || '').trim().toLowerCase();
            const instId = String(instanciaIdRaw || `${id}_${Date.now().toString(36)}`).trim();
            const spec = this._catalogo.get(id);
            if (!spec) return { ok: false, motivo: 'modulo_nao_registrado', id };
            if (spec.modo !== 'paralelo') return await this.iniciarModulo(id, opcoes);

            let mapa = this._paralelos.get(id);
            if (!mapa) { mapa = new Map(); this._paralelos.set(id, mapa); }
            /* A2: Poda entradas mortas antes de contabilizar o limite de instâncias paralelas */
            mapa.forEach((regM, kM) => { if (!regM || !_instanciaViva(regM.instancia, spec)) mapa.delete(kM); });
            const ex = mapa.get(instId);
            if (ex && _instanciaViva(ex.instancia, spec)) {
                this._stats.duplicacoesBloqueadas++;
                this._emitirBus('runtime:duplicacao_bloqueada', { id, instanciaId: instId, modo: 'paralelo' });
                return { ok: true, id, instanciaId: instId, instancia: ex.instancia, reutilizada: true };
            }
            const chaveLock = `${id}::${instId}`;
            if (this._locksParalelos.has(chaveLock)) {
                this._stats.duplicacoesBloqueadas++;
                this._emitirBus('runtime:duplicacao_bloqueada', { id, instanciaId: instId, modo: 'paralelo' });
                return await this._locksParalelos.get(chaveLock);
            }
            let emVooMesmoId = 0;
            this._locksParalelos.forEach((_p, ck) => { if (ck.startsWith(`${id}::`)) emVooMesmoId++; });
            if ((mapa.size + emVooMesmoId) >= spec.maxInstancias) {
                return { ok: false, motivo: 'limite_instancias_paralelas', id, maxInstancias: spec.maxInstancias };
            }
            this._canceladosParalelos.delete(chaveLock);
            const ac = typeof AbortController === 'function' ? new AbortController() : null;
            const _descartarPar = async (obj, mot) => {
                if (ac) { try { ac.abort(mot); } catch (_) { } }
                if (obj) {
                    if (spec.encerrar) { try { await spec.encerrar(obj, mot); } catch (_) { } }
                    else if (typeof obj.destruir === 'function') { try { await obj.destruir({ intencional: true, silencioso: true, motivo: mot }); } catch (_) { } }
                }
                return { ok: false, id, instanciaId: instId, motivo: mot };
            };
            if (ac) this._acParalelosEmVoo.set(chaveLock, ac);
            const promPar = (async () => {
                let inst = null;
                try {
                    if (spec.dependeDe && spec.dependeDe.length > 0) {
                        await this._garantirDependencias(spec);
                    }
                    if (this._destruido || this._canceladosParalelos.has(chaveLock)) return await _descartarPar(null, this._destruido ? 'runtime_manager_destruido' : 'inicio_cancelado');
                    const ctxOpts = Object.assign({}, opcoes || {}, { instanciaId: instId, signal: ac ? ac.signal : null });
                    inst = spec.fabrica ? await spec.fabrica(ctxOpts) : Object.assign({ id, instanciaId: instId, _destruido: false }, (opcoes && opcoes.meta) || {});
                    if (!inst || !_instanciaViva(inst, spec)) throw new Error(`fabrica_paralela_invalida:${id}:${instId}`);
                    if (this._destruido || this._canceladosParalelos.has(chaveLock)) return await _descartarPar(inst, this._destruido ? 'runtime_manager_destruido' : 'inicio_cancelado');
                    if (spec.inicializar) await spec.inicializar(inst, ctxOpts);
                    else if (typeof inst.inicializar === 'function') await inst.inicializar(ctxOpts);
                    if (this._destruido || this._canceladosParalelos.has(chaveLock)) return await _descartarPar(inst, this._destruido ? 'runtime_manager_destruido' : 'inicio_cancelado');
                    const agora = Date.now();
                    mapa.set(instId, { instancia: inst, ac, iniciadaEmTs: agora, meta: (opcoes && opcoes.meta) || {} });
                    spec.ultimoInicioTs = agora;
                    spec.ultimoErro = '';
                    this._stats.totalInicios++;
                    this._emitirBus('runtime:iniciado', { id, instanciaId: instId, modo: 'paralelo', escopo: spec.escopo, ativos: mapa.size });
                    return { ok: true, id, instanciaId: instId, instancia: inst, reutilizada: false };
                } catch (err) {
                    if (ac) { try { ac.abort('erro_inicio'); } catch (_) { } }
                    /* A2: Evita vazamento de instância paralela quando inicializar() lança erro */
                    if (inst) {
                        try {
                            if (spec.encerrar) await spec.encerrar(inst, 'erro_inicio');
                            else if (typeof inst.destruir === 'function') await inst.destruir({ intencional: true, silencioso: true, motivo: 'erro_inicio' });
                        } catch (_) { }
                    }
                    spec.ultimoErro = String((err && err.message) || err);
                    this._stats.totalFalhas++;
                    this._emitirBus('runtime:falha', { id, instanciaId: instId, modo: 'paralelo', erro: spec.ultimoErro });
                    return { ok: false, id, instanciaId: instId, erro: spec.ultimoErro };
                } finally {
                    this._locksParalelos.delete(chaveLock);
                    this._acParalelosEmVoo.delete(chaveLock);
                    this._canceladosParalelos.delete(chaveLock);
                }
            })();
            this._locksParalelos.set(chaveLock, promPar);
            return await promPar;
        }

        async iniciarTodosPrioritarios() {
            if (this._destruido) return { ok: false, iniciados: 0, falhas: 0, ordem: [] };
            const ordenados = Array.from(this._catalogo.values())
                .filter((s) => s.autoIniciar && s.modo === 'singleton')
                .sort((a, b) => (a.prioridade - b.prioridade) || (a.ordem - b.ordem));
            let iniciados = 0, falhas = 0;
            const ordem = [];
            for (let i = 0; i < ordenados.length; i++) {
                const res = await this.iniciarModulo(ordenados[i].id);
                if (res && res.ok) { iniciados++; ordem.push(ordenados[i].id); }
                else falhas++;
            }
            return { ok: falhas === 0, iniciados, falhas, ordem };
        }

        obterInstancia(idRaw, instanciaIdRaw = '') {
            const id = String(idRaw || '').trim().toLowerCase();
            const spec = this._catalogo.get(id);
            if (!spec) return null;
            if (spec.modo === 'paralelo') {
                const mapa = this._paralelos.get(id);
                if (!mapa) return null;
                if (instanciaIdRaw) {
                    const reg = mapa.get(String(instanciaIdRaw));
                    return (reg && _instanciaViva(reg.instancia, spec)) ? reg.instancia : null;
                }
                const out = [];
                mapa.forEach((reg, k) => { if (_instanciaViva(reg.instancia, spec)) out.push({ instanciaId: k, instancia: reg.instancia, iniciadaEmTs: reg.iniciadaEmTs, meta: reg.meta }); });
                return out;
            }
            const regS = this._singletons.get(id);
            return (regS && _instanciaViva(regS.instancia, spec)) ? regS.instancia : null;
        }

        async encerrarInstancia(idRaw, instanciaIdRaw = '', motivo = 'encerramento_solicitado') {
            const id = String(idRaw || '').trim().toLowerCase();
            const spec = this._catalogo.get(id);
            if (!spec) return false;
            const desligar = async (reg) => {
                if (!reg) return;
                if (reg.ac) { try { reg.ac.abort(motivo); } catch (_) { } }
                if (spec.encerrar) { try { await spec.encerrar(reg.instancia, motivo); } catch (_) { } }
                else if (reg.instancia && typeof reg.instancia.destruir === 'function') { try { await reg.instancia.destruir({ intencional: true, silencioso: true, motivo }); } catch (_) { } }
                this._stats.totalEncerrados++;
            };
            if (spec.modo === 'paralelo') {
                const mapa = this._paralelos.get(id);
                if (instanciaIdRaw) {
                    const k = String(instanciaIdRaw);
                    const chLock = `${id}::${k}`;
                    const emVoo = this._locksParalelos.has(chLock);
                    if (emVoo) {
                        this._canceladosParalelos.add(chLock);
                        const acVoo = this._acParalelosEmVoo.get(chLock);
                        if (acVoo) { try { acVoo.abort(motivo); } catch (_) { } }
                    }
                    const reg = mapa ? mapa.get(k) : null;
                    if (!reg) return emVoo;
                    mapa.delete(k);
                    await desligar(reg);
                    this._emitirBus('runtime:encerrado', { id, instanciaId: k, modo: 'paralelo', motivo });
                    return true;
                }
                let canceladosVoo = 0;
                this._locksParalelos.forEach((_p, ck) => {
                    if (ck.startsWith(`${id}::`)) {
                        this._canceladosParalelos.add(ck);
                        const acVoo = this._acParalelosEmVoo.get(ck);
                        if (acVoo) { try { acVoo.abort(motivo); } catch (_) { } }
                        canceladosVoo++;
                    }
                });
                if (!mapa) return canceladosVoo > 0;
                const todos = Array.from(mapa.entries());
                mapa.clear();
                for (let i = 0; i < todos.length; i++) await desligar(todos[i][1]);
                this._emitirBus('runtime:encerrado', { id, modo: 'paralelo', total: todos.length, motivo });
                return todos.length > 0 || canceladosVoo > 0;
            }
            if (this._locksInicio.has(id)) this._canceladosInicio.add(id);
            const regS = this._singletons.get(id);
            if (!regS) return this._locksInicio.has(id);
            this._singletons.delete(id);
            await desligar(regS);
            if (spec.nomeGlobal && root && root[spec.nomeGlobal] === regS.instancia) root[spec.nomeGlobal] = null;
            this._emitirBus('runtime:encerrado', { id, modo: 'singleton', motivo });
            return true;
        }

        async verificarSaudeERecuperar() {
            if (this._destruido) return { ok: false, verificados: 0, recuperados: 0, falhas: 0 };
            const agora = Date.now();
            let verificados = 0, recuperados = 0, falhas = 0;
            for (const spec of this._catalogo.values()) {
                if (this._destruido) break;
                if (spec.modo === 'singleton') {
                    if (this._locksInicio.has(spec.id)) continue;
                    const regS = this._singletons.get(spec.id);
                    if (!regS && !spec.autoIniciar) continue;
                    verificados++;
                    if (regS && _instanciaViva(regS.instancia, spec)) continue;
                    if (!spec.recuperavel) { falhas++; continue; }
                    spec.recupsJanela = spec.recupsJanela.filter((t) => (agora - t) <= JANELA_CIRCUITO_MS);
                    if ((agora - spec.ultimaRecupTs) < COOLDOWN_RECUP_MS || spec.recupsJanela.length >= MAX_RECUPS_JANELA) { falhas++; continue; }
                    this._singletons.delete(spec.id);
                    spec.ultimaRecupTs = agora;
                    spec.recupsJanela.push(agora);
                    const r = await this.iniciarModulo(spec.id, { recuperacao: true });
                    if (this._destruido) break;
                    if (r && r.ok) { recuperados++; this._stats.totalRecuperacoes++; this._emitirBus('runtime:recuperado', { id: spec.id }); }
                    else falhas++;
                } else {
                    const mapa = this._paralelos.get(spec.id);
                    if (!mapa) continue;
                    for (const [k, reg] of Array.from(mapa.entries())) {
                        verificados++;
                        if (!_instanciaViva(reg.instancia, spec)) { mapa.delete(k); this._stats.totalEncerrados++; }
                    }
                }
            }
            return { ok: falhas === 0, verificados, recuperados, falhas, ts: agora };
        }

        podarEncerrados() {
            let removidos = 0;
            this._paralelos.forEach((mapa, id) => {
                const spec = this._catalogo.get(id);
                mapa.forEach((reg, k) => { if (!_instanciaViva(reg.instancia, spec)) { mapa.delete(k); removidos++; } });
            });
            return { ok: true, removidos };
        }

        _contarParalelosAtivos() {
            let n = 0;
            this._paralelos.forEach((m) => { n += m.size; });
            return n;
        }

        listarModulos() {
            const out = [];
            this._catalogo.forEach((s) => {
                const vivos = s.modo === 'singleton'
                    ? (this._singletons.has(s.id) && _instanciaViva(this._singletons.get(s.id).instancia, s) ? 1 : 0)
                    : ((this._paralelos.get(s.id) && this._paralelos.get(s.id).size) || 0);
                out.push({ id: s.id, nome: s.nome, modo: s.modo, escopo: s.escopo, prioridade: s.prioridade, ativos: vivos, maxInstancias: s.maxInstancias, ultimoErro: s.ultimoErro });
            });
            return out.sort((a, b) => a.prioridade - b.prioridade);
        }

        obterMetricas() {
            let singAtivos = 0;
            this._singletons.forEach((r, id) => { if (_instanciaViva(r.instancia, this._catalogo.get(id))) singAtivos++; });
            return Object.assign({
                ok: !this._destruido,
                totalRegistrados: this._catalogo.size,
                singletonsAtivos: singAtivos,
                paralelosAtivos: this._contarParalelosAtivos()
            }, this._stats);
        }

        destruir(opcoes = {}) {
            const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            this._destruido = true;
            if (opts.encerrarFilhos === true) {
                const _stopF = (spec, r) => {
                    if (r && r.ac) { try { r.ac.abort('kernel_destruido'); } catch (_) { } }
                    const inst = r && r.instancia;
                    if (!inst) return;
                    try { if (spec && spec.encerrar) spec.encerrar(inst, 'kernel_destruido'); else if (typeof inst.destruir === 'function') inst.destruir({ intencional: true, silencioso: true, motivo: 'kernel_destruido' }); } catch (_) { }
                    if (spec && spec.nomeGlobal && root && root[spec.nomeGlobal] === inst) root[spec.nomeGlobal] = null;
                };
                this._paralelos.forEach((mapa, id) => { const sp = this._catalogo.get(id); mapa.forEach((r) => _stopF(sp, r)); });
                this._singletons.forEach((r, id) => _stopF(this._catalogo.get(id), r));
            }
            this._acParalelosEmVoo.forEach((acV) => { try { acV.abort('kernel_destruido'); } catch (_) { } });
            this._acParalelosEmVoo.clear();
            this._locksInicio.clear();
            this._locksParalelos.clear();
            this._canceladosInicio.clear();
            this._canceladosParalelos.clear();
            this._singletons.clear();
            this._paralelos.clear();
            this._catalogo.clear();
            /* M1: Desregistra podador/medidor no Kernel Memoria ao destruir singleton */
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem) {
                if (typeof mem.removerPodador === 'function') mem.removerPodador('kernel_runtime_manager');
                if (typeof mem.removerMedidorMemoria === 'function') mem.removerMedidorMemoria('kernel_runtime_manager');
            }
            if (root && root.JusGovInstanciaKernelRuntimeManager === this) root.JusGovInstanciaKernelRuntimeManager = null;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('kernel_runtime_manager', this);
            return true;
        }
    }

    return JusGovKernelRuntimeManager;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_runtime_manager';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0, _seqSinal = 0;
        const _hashEvento = (txt) => { let h = 0x811c9dc5; const s = String(txt || '').slice(0, 240); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), mensagem: msg, ehAbort: Boolean(ehAbort), eventoUid, eventHash, ts: Date.now() }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') { rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-runtime-manager.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
