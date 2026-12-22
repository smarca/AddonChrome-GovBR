/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-base-modulo.js
- Hash: 06a8d1cf2b43456d2ceb681d33032b57
- Sign: ff4e06406c80c844e5c095129fcef4f684659e76cf09cffb10b2129709b04462
- ============================================================================ */

/*
 * ARQUIVO: src/lib/lib-base-modulo.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 * BIBLIOTECA: JusGovBR Libs - Classes-Base POO Reutilizáveis (Herança & Polimorfismo)
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-base-modulo.js
 * - Classes Exportadas:
 *     BaseModulo (self.JusGovBaseModulo / window.JusGovBaseModulo),
 *     BaseSyncCfg (self.JusGovBaseSyncCfg / window.JusGovBaseSyncCfg),
 *     BaseDomListeners (self.JusGovBaseDomListeners / window.JusGovBaseDomListeners)
 * - Métodos Polimórficos: inicializar(), aplicarConfig(cfg), registrarEventos(signal), destruir()
 * - Regras / Seções: ENG-00 (Prioridade -1: 15 Pilares POO - Herança extends, Polimorfismo,
 *   Encapsulamento, Abstração, Reusabilidade), ARQ-10 (Seção 6.262)
 *
 * DIRETIVAS DE RECONSTRUÇÃO CLEAN-ROOM:
 * 1) HERANÇA REAL (`extends`) E POLIMORFISMO:
 *    Fornece 3 classes-base abstratas reutilizáveis por todos os módulos do projeto:
 *    - `BaseModulo`: ciclo de vida padronizado (`inicializar`, `aplicarConfig`, `destruir`),
 *      verificação segura de contexto vivo da extensão e encapsulamento de estado `#ativo`.
 *    - `BaseSyncCfg extends BaseModulo`: gerencia `chrome.storage.onChanged` e
 *      `chrome.runtime.onMessage` com teardown determinístico (`removerOuvintes()`),
 *      eliminando duplicação de boilerplate de sincronização entre módulos.
 *    - `BaseDomListeners extends BaseModulo`: gerencia `AbortController`, guarda
 *      `protegerContexto(fn)` e desmontagem atômica via `destruir()`.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        /* ENG-03: Guarda de idempotência preservando caches e instanceof dos 6 módulos estáveis no retry */
        if (raiz && typeof raiz.JusGovBaseModulo === 'function' && typeof raiz.JusGovBaseSyncCfg === 'function' && typeof raiz.JusGovBaseDomListeners === 'function') return;
        const exp = fabrica();
        raiz.JusGovBaseModulo = exp.BaseModulo;
        raiz.JusGovBaseSyncCfg = exp.BaseSyncCfg;
        raiz.JusGovBaseDomListeners = exp.BaseDomListeners;
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const LIMITE_HISTORICO_MODULO = 40;
    const LIMITE_HISTORICO_GLOBAL = 120;
    const JANELA_IDLE_PADRAO_MS = 15000;
    const _obterRaizHist = () => (typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : null)));
    const _obterListaHistoricoGlobal = () => {
        const r = _obterRaizHist();
        if (!r) return [];
        if (!Array.isArray(r.__JUSGOV_HISTORICO_MODULOS__)) r.__JUSGOV_HISTORICO_MODULOS__ = [];
        return r.__JUSGOV_HISTORICO_MODULOS__;
    };
    const _obterMapaAtividadeGlobal = () => {
        const r = _obterRaizHist();
        if (!r) return Object.create(null);
        if (!r.__JUSGOV_ATIVIDADE_MODULOS__ || typeof r.__JUSGOV_ATIVIDADE_MODULOS__ !== 'object') {
            r.__JUSGOV_ATIVIDADE_MODULOS__ = Object.create(null);
        }
        return r.__JUSGOV_ATIVIDADE_MODULOS__;
    };
    const _normIdAtiv = (nome) => String(nome || 'modulo').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'modulo';

    /* Classe principal do módulo: BaseModulo (com Histórico Circular e Tolerância a Falhas Universal - ADR-132) */
    class BaseModulo {
        static _seqUidFallback = 0;
        #nome = 'BaseModulo';
        #inicializado = false;
        #ativo = true;
        #historico = [];
        #limiteHistorico = LIMITE_HISTORICO_MODULO;
        #ultimoTrabalhoTs = 0;
        #totalTrabalhos = 0;
        #ultimaAcaoTrabalho = '';

        constructor(nome = 'BaseModulo') {
            this.#nome = String(nome || 'BaseModulo');
        }

        static get JANELA_IDLE_PADRAO_MS() {
            return JANELA_IDLE_PADRAO_MS;
        }

        /* ADR-134: Registra trabalho efetivo (nao-idle) de qualquer modulo (herdeiro ou autonomo) */
        static registrarTrabalhoModulo(moduloId, acao = 'funcao_basica', detalhes = '') {
            try {
                const agora = Date.now();
                const idNorm = _normIdAtiv(moduloId);
                const mapa = _obterMapaAtividadeGlobal();
                const prev = mapa[idNorm] || {
                    modulo: String(moduloId || idNorm),
                    id: idNorm,
                    ultimoTrabalhoTs: 0,
                    totalTrabalhos: 0,
                    ultimaAcaoTrabalho: '',
                    ultimoDetalhe: ''
                };
                prev.ultimoTrabalhoTs = agora;
                prev.totalTrabalhos = Number(prev.totalTrabalhos || 0) + 1;
                prev.ultimaAcaoTrabalho = String(acao || 'funcao_basica').slice(0, 80);
                if (detalhes) prev.ultimoDetalhe = String(detalhes).slice(0, 180);
                mapa[idNorm] = prev;
                const r = _obterRaizHist();
                const hc = r && r.JusGovInstanciaHealthCentral;
                if (hc && typeof hc.receberRelatoPassivo === 'function') {
                    hc.receberRelatoPassivo(idNorm, {
                        funcional: true,
                        rodando: true,
                        trabalho: true,
                        ultimoTrabalhoTs: agora,
                        totalTrabalhos: prev.totalTrabalhos,
                        ultimaAcaoTrabalho: prev.ultimaAcaoTrabalho
                    });
                }
                return Object.assign({ emIdle: false, trabalhandoAtivo: true }, prev);
            } catch (_) {
                return null;
            }
        }

        static obterAtividadeModulo(moduloId, janelaIdleMs = JANELA_IDLE_PADRAO_MS) {
            const agora = Date.now();
            const jan = Math.max(1000, Number(janelaIdleMs) || JANELA_IDLE_PADRAO_MS);
            const idNorm = _normIdAtiv(moduloId);
            const mapa = _obterMapaAtividadeGlobal();
            const reg = mapa[idNorm] || null;
            const ultTs = reg ? Number(reg.ultimoTrabalhoTs || 0) : 0;
            const emIdle = !(ultTs > 0 && (agora - ultTs) <= jan);
            return {
                id: idNorm,
                modulo: (reg && reg.modulo) || String(moduloId || idNorm),
                ultimoTrabalhoTs: ultTs,
                totalTrabalhos: reg ? Number(reg.totalTrabalhos || 0) : 0,
                ultimaAcaoTrabalho: (reg && reg.ultimaAcaoTrabalho) || '',
                tempoDesdeTrabalhoMs: ultTs > 0 ? Math.max(0, agora - ultTs) : -1,
                emIdle,
                trabalhandoAtivo: !emIdle
            };
        }

        static obterMapaAtividadeModulos(janelaIdleMs = JANELA_IDLE_PADRAO_MS) {
            const mapa = _obterMapaAtividadeGlobal();
            const out = {};
            Object.keys(mapa).forEach((k) => {
                out[k] = BaseModulo.obterAtividadeModulo(k, janelaIdleMs);
            });
            return out;
        }

        /* ADR-136 / ARQ-134: Primitivas Nativas do Chromium 159+ com fallback seguro (zero dependencias) */
        static clonarSeguro(valor) {
            if (valor === null || typeof valor !== 'object') return valor;
            try { return structuredClone(valor); } catch (_) { }
            try { return JSON.parse(JSON.stringify(valor)); } catch (_) { return valor; }
        }

        static _cacheUrlPattern = new Map();

        static criarSinalTimeout(ms, signalExterno = null) {
            if (signalExterno && signalExterno.aborted) return signalExterno;
            const sigT = AbortSignal.timeout(Math.max(1, Number(ms) || 1000));
            return signalExterno ? AbortSignal.any([sigT, signalExterno]) : sigT;
        }

        static testarUrlNativo(urlStr, padraoStr) {
            const url = String(urlStr || '').trim();
            const padrao = String(padraoStr || '').trim();
            if (!url || !padrao) return false;
            if (padrao === '*' || padrao === '<all_urls>') return true;
            const ehRelativo = padrao.startsWith('/') && !padrao.startsWith('//');
            const cache = BaseModulo._cacheUrlPattern;
            let matcher = cache.get(padrao);
            if (!matcher) {
                if (typeof URLPattern === 'function') {
                    try {
                        if (ehRelativo) {
                            const patRel = padrao.endsWith('?') ? (padrao + '*') : padrao;
                            const idxHash = patRel.indexOf('#');
                            const semHash = idxHash >= 0 ? patRel.slice(0, idxHash) : patRel;
                            const hashPart = idxHash >= 0 ? patRel.slice(idxHash + 1) : '*';
                            const idxQ = semHash.indexOf('?');
                            const pathPart = idxQ >= 0 ? semHash.slice(0, idxQ) : semHash;
                            const searchPart = idxQ >= 0 ? semHash.slice(idxQ + 1) : '*';
                            matcher = { tipo: 'urlpattern', relativo: true, obj: new URLPattern({ pathname: pathPart || '*', search: searchPart || '*', hash: hashPart || '*' }) };
                        } else {
                            let patNorm = padrao.startsWith('//') ? ('*:' + padrao) : padrao;
                            if (patNorm.endsWith('?')) patNorm += '*';
                            matcher = { tipo: 'urlpattern', relativo: false, obj: new URLPattern(patNorm) };
                        }
                    } catch (_) { }
                }
                if (!matcher) {
                    try {
                        const patRx = padrao.endsWith('?') ? (padrao + '*') : padrao;
                        const esc = patRx.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
                        matcher = { tipo: 'regexp', relativo: ehRelativo, obj: new RegExp('^' + esc + '$', 'i') };
                    } catch (_) { return false; }
                }
                if (cache.size >= 256) { const primChave = cache.keys().next().value; if (primChave !== undefined) cache.delete(primChave); }
                cache.set(padrao, matcher);
            }
            try {
                if (matcher.tipo === 'regexp' && matcher.relativo) {
                    let alvoRel = url;
                    try { const uObj = new URL(url); alvoRel = `${uObj.pathname || '/'}${uObj.search || ''}${uObj.hash || ''}`; } catch (_) { }
                    return Boolean(matcher.obj.test(alvoRel));
                }
                return Boolean(matcher.obj.test(url));
            } catch (_) { return false; }
        }

        static elementoVisivelNativo(el) {
            if (!el || el.nodeType !== 1) return false;
            if (typeof el.checkVisibility === 'function') {
                try {
                    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
                } catch (_) { }
            }
            try {
                const win = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                const st = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(el) : null;
                if (st && (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0)) return false;
                const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
                if (rect && rect.width === 0 && rect.height === 0) return false;
                return true;
            } catch (_) {
                return true;
            }
        }

        /* ENG-00.1 / NAT-01: Aplica CSS via Constructable Stylesheets (adoptedStyleSheets) com fallback <style> */
        static aplicarCssNativo(alvoDocOuShadow, cssTxt, idFallback = '') {
            const texto = String(cssTxt || '');
            if (!alvoDocOuShadow || !texto) return false;
            try {
                const docOwner = alvoDocOuShadow.ownerDocument || (alvoDocOuShadow.nodeType === 9 ? alvoDocOuShadow : (typeof document !== 'undefined' ? document : null));
                const CtorSheet = (docOwner && docOwner.defaultView && docOwner.defaultView.CSSStyleSheet)
                    || (typeof CSSStyleSheet === 'function' ? CSSStyleSheet : null);
                if (typeof CtorSheet === 'function' && Array.isArray(alvoDocOuShadow.adoptedStyleSheets)) {
                    if (!BaseModulo._cacheSheetsNativos) BaseModulo._cacheSheetsNativos = new WeakMap();
                    let mapaAlvo = BaseModulo._cacheSheetsNativos.get(alvoDocOuShadow);
                    if (!mapaAlvo) { mapaAlvo = new Map(); BaseModulo._cacheSheetsNativos.set(alvoDocOuShadow, mapaAlvo); }
                    const chave = idFallback || ('css_' + texto.length + '_' + texto.slice(0, 32));
                    let folha = mapaAlvo.get(chave);
                    if (!folha) {
                        folha = new CtorSheet();
                        folha.replaceSync(texto);
                        mapaAlvo.set(chave, folha);
                        if (!alvoDocOuShadow.adoptedStyleSheets.includes(folha)) {
                            alvoDocOuShadow.adoptedStyleSheets = [...alvoDocOuShadow.adoptedStyleSheets, folha];
                        }
                    } else {
                        folha.replaceSync(texto);
                    }
                    return true;
                }
            } catch (_) { }
            try {
                const docFb = alvoDocOuShadow.ownerDocument || (alvoDocOuShadow.nodeType === 9 ? alvoDocOuShadow : (typeof document !== 'undefined' ? document : null));
                if (!docFb) return false;
                let stEl = idFallback && typeof alvoDocOuShadow.getElementById === 'function' ? alvoDocOuShadow.getElementById(idFallback) : null;
                if (!stEl && idFallback && typeof alvoDocOuShadow.querySelector === 'function') {
                    stEl = alvoDocOuShadow.querySelector('#' + idFallback);
                }
                if (!stEl) {
                    stEl = docFb.createElement('style');
                    if (idFallback) stEl.id = idFallback;
                    const destino = alvoDocOuShadow.nodeType === 9 ? (alvoDocOuShadow.head || alvoDocOuShadow.documentElement) : alvoDocOuShadow;
                    if (destino && typeof destino.appendChild === 'function') destino.appendChild(stEl);
                }
                stEl.textContent = texto;
                return true;
            } catch (_) {
                return false;
            }
        }

        /* ENG-00.1 / NAT-08: Cooperacao nativa com o escalonador do navegador via scheduler.yield() (Chromium 115+) */
        static cederAoNavegador() {
            if (typeof scheduler !== 'undefined' && scheduler && typeof scheduler.yield === 'function') {
                return scheduler.yield();
            }
            return new Promise((r) => setTimeout(r, 0));
        }

        /* ENG-00.1 / NAT-09: Copia texto usando Async Clipboard API nativa primeiro, com fallback seguro na raiz HTML */
        static async copiarTextoNativo(texto) {
            const s = String(texto ?? '');
            try {
                if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                    await navigator.clipboard.writeText(s);
                    return true;
                }
            } catch (_) { }
            try {
                if (typeof document !== 'undefined' && typeof document.execCommand === 'function') {
                    const ta = document.createElement('textarea');
                    ta.value = s;
                    ta.setAttribute('readonly', '');
                    ta.setAttribute('data-jusgov-ignore', 'true');
                    ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;left:-9999px;top:0;';
                    (document.documentElement || document.body).appendChild(ta);
                    try {
                        ta.select();
                        return Boolean(document.execCommand('copy'));
                    } finally {
                        ta.remove();
                    }
                }
            } catch (_) { }
            return false;
        }

        /* ENG-00.1 / NAT-03: Gera identificador unico delegando a JusGovInfraNativa / crypto.randomUUID() */
        static gerarUidNativo(prefixo = 'id') {
            const infra = (typeof globalThis !== 'undefined' && globalThis.JusGovInfraNativa) || null;
            if (infra && typeof infra.gerarUidSeguro === 'function') return infra.gerarUidSeguro(prefixo);
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
                return `${String(prefixo || 'id')}_${crypto.randomUUID()}`;
            }
            return `${String(prefixo || 'id')}_${Date.now().toString(36)}_${(++BaseModulo._seqUidFallback).toString(36)}`;
        }

        static obterHistoricoGlobal(limite = 60, filtroModulo = '') {
            const lista = _obterListaHistoricoGlobal();
            const flt = String(filtroModulo || '').trim().toLowerCase();
            const filtrada = flt ? lista.filter((it) => it && String(it.modulo || '').toLowerCase().includes(flt)) : lista;
            const n = Math.max(1, Math.min(LIMITE_HISTORICO_GLOBAL, Number(limite) || 60));
            return filtrada.slice(-n).map((it) => Object.assign({}, it));
        }

        static limparHistoricoGlobal() {
            const lista = _obterListaHistoricoGlobal();
            lista.length = 0;
            return true;
        }

        get nomeModulo() {
            return this.#nome;
        }

        get inicializado() {
            return this.#inicializado;
        }

        get ativo() {
            return this.#ativo;
        }

        set ativo(v) {
            this.#ativo = Boolean(v);
        }

        /* Método: marcar Inicializado */
        marcarInicializado(valor = true) {
            this.#inicializado = Boolean(valor);
        }

        /* Método: verificar Contexto Extensao Vivo */
        verificarContextoExtensaoVivo() {
            try {
                if (typeof chrome === 'undefined' || !chrome.runtime) return true;
                return Boolean(chrome.runtime.id);
            } catch (_) {
                return false;
            }
        }

        /* Método: inicializar */
        inicializar() {
            this.#inicializado = true;
            return true;
        }

        /* Método: aplicar Config */
        aplicarConfig(_cfg) {
            return true;
        }

        /* ADR-132: Registra evento operacional ou falha recuperada no histórico circular do módulo + índice global */
        registrarHistorico(evento, detalhes = '', opcoes = {}) {
            try {
                const agora = Date.now();
                const tipo = String((opcoes && opcoes.tipo) || 'info').toLowerCase();
                const msg = (typeof detalhes === 'string')
                    ? detalhes.slice(0, 320)
                    : String((detalhes && (detalhes.mensagem || detalhes.erro || detalhes.resumo)) || '').slice(0, 320);
                const reg = {
                    ts: agora,
                    dataHora: new Date(agora).toLocaleTimeString('pt-BR'),
                    modulo: this.#nome,
                    evento: String(evento || 'evento').slice(0, 80),
                    tipo,
                    recuperado: Boolean(opcoes && opcoes.recuperado),
                    mensagem: msg,
                    detalhes: (detalhes && typeof detalhes === 'object') ? detalhes : undefined
                };
                this.#historico.push(reg);
                if (this.#historico.length > this.#limiteHistorico) this.#historico.shift();
                if (!(opcoes && (opcoes.apenasOnline === true || opcoes.idle === true))) {
                    this.registrarTrabalho(reg.evento, msg);
                }
                const glob = _obterListaHistoricoGlobal();
                glob.push(reg);
                if (glob.length > LIMITE_HISTORICO_GLOBAL) glob.shift();
                if (tipo === 'erro' && !(opcoes && opcoes.silenciosoHealth)) {
                    const r = _obterRaizHist();
                    const resMap = r && r.__JUSGOV_MOD_RESILIENCIA__;
                    const modKey = this.#nome.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                    const hnd = resMap && (resMap[modKey] || resMap.lib_base_modulo);
                    if (hnd && typeof hnd.reportarErro === 'function') {
                        hnd.reportarErro(msg || evento, { origem: this.#nome, evento: reg.evento, recuperado: reg.recuperado, ehBugProprio: Boolean(opcoes && opcoes.ehBugProprio) });
                    }
                }
                return reg;
            } catch (_) {
                return null;
            }
        }

        /* ADR-134: Marca que este modulo executou uma funcao basica real (saiu de idle) */
        registrarTrabalho(acao = 'funcao_basica', detalhes = '') {
            const agora = Date.now();
            this.#ultimoTrabalhoTs = agora;
            this.#totalTrabalhos++;
            this.#ultimaAcaoTrabalho = String(acao || 'funcao_basica').slice(0, 80);
            BaseModulo.registrarTrabalhoModulo(this.#nome, this.#ultimaAcaoTrabalho, detalhes);
            return agora;
        }

        estaEmIdle(janelaIdleMs = JANELA_IDLE_PADRAO_MS) {
            const jan = Math.max(1000, Number(janelaIdleMs) || JANELA_IDLE_PADRAO_MS);
            return !(this.#ultimoTrabalhoTs > 0 && (Date.now() - this.#ultimoTrabalhoTs) <= jan);
        }

        obterEstadoAtividade(janelaIdleMs = JANELA_IDLE_PADRAO_MS) {
            const emIdle = this.estaEmIdle(janelaIdleMs);
            return {
                modulo: this.#nome,
                online: Boolean(this.#inicializado && this.#ativo),
                ultimoTrabalhoTs: this.#ultimoTrabalhoTs,
                totalTrabalhos: this.#totalTrabalhos,
                ultimaAcaoTrabalho: this.#ultimaAcaoTrabalho,
                emIdle,
                trabalhandoAtivo: !emIdle
            };
        }

        obterHistorico(limite = 40) {
            const n = Math.max(1, Math.min(this.#limiteHistorico, Number(limite) || this.#limiteHistorico));
            return this.#historico.slice(-n).map((it) => Object.assign({}, it));
        }

        limparHistorico() {
            this.#historico.length = 0;
            return true;
        }

        /* ADR-132: Wrapper síncrono tolerante a falha - registra no histórico e prossegue com fallback */
        executarTolerante(nomeAcao, fn, valorFallback = null, contexto = null) {
            if (typeof fn !== 'function') return valorFallback;
            try {
                return fn();
            } catch (err) {
                const msg = String((err && err.message) || err || 'erro_desconhecido');
                this.registrarHistorico(nomeAcao || 'acao_sync', { mensagem: msg, contexto: contexto || undefined }, { tipo: 'erro', recuperado: true });
                return valorFallback;
            }
        }

        /* ADR-132: Wrapper assíncrono tolerante a falha - registra no histórico e prossegue com fallback */
        async executarToleranteAsync(nomeAcao, fnAsync, valorFallback = null, contexto = null) {
            if (typeof fnAsync !== 'function') return valorFallback;
            try {
                return await fnAsync();
            } catch (err) {
                const msg = String((err && err.message) || err || 'erro_desconhecido');
                this.registrarHistorico(nomeAcao || 'acao_async', { mensagem: msg, contexto: contexto || undefined }, { tipo: 'erro', recuperado: true });
                return valorFallback;
            }
        }

        /* Método: destruir */
        destruir() {
            this.#inicializado = false;
            return true;
        }
    }

    /* Classe principal do módulo: BaseSyncCfg */
    class BaseSyncCfg extends BaseModulo {
        #ouvinteStorage = null;
        #ouvinteMensagem = null;
        #ouvintesRegistrados = false;

        constructor(nome = 'BaseSyncCfg') {
            super(nome);
        }

        get ouvintesRegistrados() {
            return this.#ouvintesRegistrados;
        }

        /* Método: registrar Ouvintes Ipc */
        registrarOuvintesIpc(aoMudarStorageFn, aoReceberMensagemFn) {
            this.removerOuvintes();
            if (typeof chrome === 'undefined') return false;
            try {
                if (typeof aoMudarStorageFn === 'function' && chrome.storage && chrome.storage.onChanged && typeof chrome.storage.onChanged.addListener === 'function') {
                    this.#ouvinteStorage = (changes, area) => {
                        if (!this.verificarContextoExtensaoVivo()) {
                            this.removerOuvintes();
                            return;
                        }
                        try { aoMudarStorageFn(changes, area); } catch (errSt) { this.registrarHistorico('storage_onChanged', String((errSt && errSt.message) || errSt), { tipo: 'erro', recuperado: true }); }
                    };
                    chrome.storage.onChanged.addListener(this.#ouvinteStorage);
                }
                if (typeof aoReceberMensagemFn === 'function' && chrome.runtime && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.addListener === 'function') {
                    this.#ouvinteMensagem = (msg, sender, sendResponse) => {
                        if (!this.verificarContextoExtensaoVivo()) {
                            this.removerOuvintes();
                            return false;
                        }
                        try { return aoReceberMensagemFn(msg, sender, sendResponse); } catch (errMsg) { this.registrarHistorico('runtime_onMessage', String((errMsg && errMsg.message) || errMsg), { tipo: 'erro', recuperado: true }); return false; }
                    };
                    chrome.runtime.onMessage.addListener(this.#ouvinteMensagem);
                }
                this.#ouvintesRegistrados = true;
                return true;
            } catch (_) {
                return false;
            }
        }

        /* Método: remover Ouvintes */
        removerOuvintes() {
            if (!this.#ouvintesRegistrados) return false;
            this.#ouvintesRegistrados = false;
            try {
                if (this.#ouvinteStorage && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged && typeof chrome.storage.onChanged.removeListener === 'function') {
                    chrome.storage.onChanged.removeListener(this.#ouvinteStorage);
                }
            } catch (_) { }
            try {
                if (this.#ouvinteMensagem && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.removeListener === 'function') {
                    chrome.runtime.onMessage.removeListener(this.#ouvinteMensagem);
                }
            } catch (_) { }
            this.#ouvinteStorage = null;
            this.#ouvinteMensagem = null;
            return true;
        }

        /* Método: destruir */
        destruir() {
            this.removerOuvintes();
            return super.destruir();
        }
    }

    /* Classe principal do módulo: BaseDomListeners */
    class BaseDomListeners extends BaseModulo {
        #abortController = null;

        constructor(nome = 'BaseDomListeners') {
            super(nome);
        }

        get signal() {
            return this.#abortController ? this.#abortController.signal : null;
        }

        /* Método: criar Novo Ciclo Abort */
        criarNovoCicloAbort() {
            this.abortarCicloAtual();
            this.#abortController = new AbortController();
            return this.#abortController.signal;
        }

        abortarCicloAtual() {
            if (this.#abortController) {
                try { this.#abortController.abort(); } catch (_) { }
                this.#abortController = null;
            }
        }

        protegerContexto(fn, aoInvalidar = null) {
            return (...args) => {
                if (!this.verificarContextoExtensaoVivo()) {
                    if (typeof aoInvalidar === 'function') {
                        try { aoInvalidar(); } catch (_) { }
                    }
                    return;
                }
                try { return fn(...args); } catch (errDom) { this.registrarHistorico('dom_listener', String((errDom && errDom.message) || errDom), { tipo: 'erro', recuperado: true }); return undefined; }
            };
        }

        registrarEventos(_signal) {
            return true;
        }

        destruir() {
            this.abortarCicloAtual();
            return super.destruir();
        }
    }

    return Object.freeze({
        BaseModulo: Object.freeze(BaseModulo),
        BaseSyncCfg: Object.freeze(BaseSyncCfg),
        BaseDomListeners: Object.freeze(BaseDomListeners)
    });
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_base_modulo";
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
            origem: "src/lib/lib-base-modulo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));