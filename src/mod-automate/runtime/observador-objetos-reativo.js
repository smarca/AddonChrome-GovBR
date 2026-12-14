/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/observador-objetos-reativo.js
- Hash: 61ac6057c274e547102ecde42f9bb045
- Sign: 3b7a8a6b5754e4567d8483f33f7988b298d873b3e03f2a6a29304883c3340ce8
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/observador-objetos-reativo.js
 * - Classe Exportada: JusGovObservadorObjetosReativo (UMD/IIFE)
 * - Responsabilidade: Arquitetura Zero-Polling em 2 níveis para observar objetos
 *   DOM de qualquer site/sistema (100% genérico, sem seletores fixos):
 *   Nível 1 (Global Raiz): 1 único MutationObserver por documento/iframe/ShadowRoot
 *     detectando aparecimento (onAppear) e remoção (onDisappear) de objetos;
 *   Nível 2 (Por Objeto Encontrado): MutationObserver direcionado + listeners
 *     input/change anexados via WeakMap somente nos nós encontrados, dando refresh
 *     instantâneo nas variáveis vinculadas e disparando onRefresh/Signals sem CPU
 *     em repouso e sem setInterval.
 * - Referências: ADR-012, ADR-013, ADR-016, ADR-020, ARQ-40.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovObservadorObjetosReativo = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Observador reativo genérico em 2 níveis (Global Raiz + Direcionado por Nó Encontrado).
     */
    class JusGovObservadorObjetosReativo {
        static get NULL_OBJECT() { return Object.freeze({ observarObjeto: () => null, removerObservacao: () => false, removerTodas: () => 0, atualizarTodosVinculos: () => 0 }); }
        constructor(opcoes = {}) {
            this._seletores = opcoes.seletores || null;
            this._aoAtualizarVariavel = typeof opcoes.aoAtualizarVariavel === 'function' ? opcoes.aoAtualizarVariavel : null;
            this._aoDispararRotina = typeof opcoes.aoDispararRotina === 'function' ? opcoes.aoDispararRotina : null;
            this._aoAtualizarSignal = typeof opcoes.aoAtualizarSignal === 'function' ? opcoes.aoAtualizarSignal : null;
            this._observacoes = new Map();
            this._raizesObservadas = new WeakSet();
            this._limpadoresRaiz = [];
            this._observadoresNo = new WeakMap();
            this._seqId = 0;
            this._rafPendente = null;
            this._ativo = false;
        }

        definirDependencias(deps = {}) {
            if (deps.seletores) this._seletores = deps.seletores;
            if (typeof deps.aoAtualizarVariavel === 'function') this._aoAtualizarVariavel = deps.aoAtualizarVariavel;
            if (typeof deps.aoDispararRotina === 'function') this._aoDispararRotina = deps.aoDispararRotina;
            if (typeof deps.aoAtualizarSignal === 'function') this._aoAtualizarSignal = deps.aoAtualizarSignal;
        }

        /**
         * Registra um observador reativo para um objeto DOM (seletor ou ID do repositório do .md).
         * Assim que o objeto existir, lê o atributo, atualiza a variável associada e anexa um
         * observador direcionado ao nó para dar refresh automático sempre que o elemento mudar.
         * @returns {string} idObservacao
         */
        observarObjeto(objetoAlvo, config = {}) {
            const objId = String(objetoAlvo || '').trim().replace(/^obj\./i, '');
            if (!objId) return '';
            const id = String(config.id || `obs_${++this._seqId}_${objId}`);
            const reg = {
                id,
                objeto: objId,
                variavel: String(config.var || config.variavel || '').trim(),
                propriedade: String(config.prop || config.propriedade || 'Text').trim(),
                regex: String(config.regex || '').trim(),
                signal: String(config.signal || '').trim(),
                evento: String(config.evento || '').trim().replace(/^%_?/, ''),
                condicao: String(config.condicao || 'exists').trim().toLowerCase(),
                css: String(config.css || '').trim(),
                xpath: String(config.xpath || '').trim(),
                tema: String(config.tema || '').trim().toLowerCase(),
                onEvento: typeof config.onEvento === 'function' ? config.onEvento : null,
                ultimoEstadoCondicao: null,
                onAppear: config.onAppear || null,
                onRefresh: config.onRefresh || null,
                onDisappear: config.onDisappear || null,
                once: Boolean(config.once),
                debounceMs: Math.max(0, Number(config.debounceMs ?? 40)),
                noAtual: null,
                ultimoValor: undefined,
                estavaPresente: false,
                limparNoFn: null
            };
            this._observacoes.set(id, reg);
            this._garantirObservadorGlobal();
            this._avaliarObservacao(reg, 'init');
            return id;
        }

        /**
         * Aguarda reativamente um objeto existir (via MutationObserver, zero polling),
         * extrai seu valor, atualiza imediatamente a variável associada e resolve a Promise.
         */
        aguardarESincronizar(objetoAlvo, variavelDestino = '', propriedade = 'Text', timeoutMs = 15000, opcoes = {}) {
            const objId = String(objetoAlvo || '').trim().replace(/^obj\./i, '');
            const varDest = String(variavelDestino || '').trim();
            const prop = String(propriedade || 'Text').trim();
            const limite = Math.max(200, Number(timeoutMs || 15000));

            return new Promise((resolve) => {
                let encerrado = false;
                let timer = null;
                let idObs = '';

                const finalizar = (ok, valor, elemento) => {
                    if (encerrado) return;
                    encerrado = true;
                    if (timer) { clearTimeout(timer); timer = null; }
                    if (idObs && !opcoes.manterObservando) this.pararObservacao(idObs);
                    resolve({ ok, valor, elemento, variavel: varDest });
                };

                idObs = this.observarObjeto(objId, {
                    var: varDest,
                    prop,
                    regex: opcoes.regex || '',
                    once: !opcoes.manterObservando,
                    onAppear: (valor, el) => {
                        if (opcoes.exigirNaoVazio && (valor === undefined || valor === null || String(valor).trim() === '')) {
                            return;
                        }
                        finalizar(true, valor, el);
                    },
                    onRefresh: (valor, el) => {
                        if (opcoes.exigirNaoVazio && valor !== undefined && valor !== null && String(valor).trim() !== '') {
                            finalizar(true, valor, el);
                        }
                    }
                });

                timer = setTimeout(() => {
                    const reg = this._observacoes.get(idObs);
                    finalizar(false, reg ? reg.ultimoValor : undefined, reg ? reg.noAtual : null);
                }, limite);
            });
        }

        /**
         * Força leitura e refresh imediato de todas as variáveis vinculadas (ou de um objeto específico).
         */
        atualizarVinculosAgora(objetoOpcional = '') {
            const filtroLow = String(objetoOpcional || '').trim().replace(/^obj\./i, '').toLowerCase();
            let atualizados = 0;
            this._observacoes.forEach((reg) => {
                if (filtroLow && reg.objeto.toLowerCase() !== filtroLow) return;
                if (this._avaliarObservacao(reg, 'refresh_manual')) atualizados++;
            });
            return atualizados;
        }

        pararObservacao(id) {
            const reg = this._observacoes.get(id);
            if (!reg) return false;
            if (typeof reg.limparNoFn === 'function') {
                try { reg.limparNoFn(); } catch (_) { }
                reg.limparNoFn = null;
            }
            this._observacoes.delete(id);
            if (this._observacoes.size === 0) this._desconectarObservadorGlobal();
            return true;
        }

        limparTudo() {
            Array.from(this._observacoes.keys()).forEach((id) => this.pararObservacao(id));
            this._desconectarObservadorGlobal();
        }

        _garantirObservadorGlobal() {
            if (this._ativo || typeof document === 'undefined' || typeof MutationObserver !== 'function') return;
            this._ativo = true;
            this._anexarRaizGlobal(document);
        }

        _desconectarObservadorGlobal() {
            this._ativo = false;
            if (this._rafPendente && typeof cancelAnimationFrame === 'function') {
                cancelAnimationFrame(this._rafPendente);
                this._rafPendente = null;
            }
            this._limpadoresRaiz.forEach((fn) => { try { fn(); } catch (_) { } });
            this._limpadoresRaiz = [];
            this._raizesObservadas = new WeakSet();
        }

        _agendarVarreduraGlobal() {
            if (!this._ativo || this._observacoes.size === 0 || this._rafPendente) return;
            const executar = () => {
                this._rafPendente = null;
                if (!this._ativo) return;
                this._observacoes.forEach((reg) => this._avaliarObservacao(reg, 'mutacao_global'));
            };
            if (typeof requestAnimationFrame === 'function') {
                this._rafPendente = requestAnimationFrame(executar);
            } else {
                this._rafPendente = setTimeout(executar, 32);
            }
        }

        _anexarRaizGlobal(raiz) {
            if (!raiz || this._raizesObservadas.has(raiz) || typeof MutationObserver !== 'function') return;
            const ehShadow = raiz.nodeType === 11;
            const alvoObs = ehShadow ? raiz : (raiz.nodeType === 9 ? (raiz.documentElement || raiz.body) : raiz);
            if (!alvoObs) return;
            this._raizesObservadas.add(raiz);

            const varrerSubRaizes = (base) => {
                if (!base || typeof base.querySelectorAll !== 'function') return;
                try {
                    const frs = base.querySelectorAll('iframe, frame');
                    for (let i = 0; i < frs.length; i++) {
                        const fr = frs[i];
                        try {
                            if (fr.contentDocument && !this._raizesObservadas.has(fr.contentDocument)) {
                                this._anexarRaizGlobal(fr.contentDocument);
                            }
                        } catch (_) { }
                        if (!fr.__jgObsLoadHook) {
                            fr.__jgObsLoadHook = true;
                            const onL = () => {
                                try { if (fr.contentDocument) this._anexarRaizGlobal(fr.contentDocument); } catch (_) { }
                                this._agendarVarreduraGlobal();
                            };
                            fr.addEventListener('load', onL);
                            this._limpadoresRaiz.push(() => { try { fr.removeEventListener('load', onL); fr.__jgObsLoadHook = false; } catch (_) { } });
                        }
                    }
                    const todos = base.querySelectorAll('*');
                    for (let s = 0; s < todos.length; s++) {
                        if (todos[s] && todos[s].shadowRoot && !this._raizesObservadas.has(todos[s].shadowRoot)) {
                            this._anexarRaizGlobal(todos[s].shadowRoot);
                        }
                    }
                } catch (_) { }
            };

            const obs = new MutationObserver((mutacoes) => {
                for (let m = 0; m < mutacoes.length; m++) {
                    if (mutacoes[m].addedNodes && mutacoes[m].addedNodes.length > 0) {
                        varrerSubRaizes(alvoObs);
                        break;
                    }
                }
                this._agendarVarreduraGlobal();
            });
            try {
                obs.observe(alvoObs, { childList: true, subtree: true });
                this._limpadoresRaiz.push(() => { try { obs.disconnect(); } catch (_) { } });
            } catch (_) { }
            varrerSubRaizes(alvoObs);
        }

        _localizarNo(objeto) {
            if (this._seletores && typeof this._seletores.localizarElemento === 'function') {
                const elSel = this._seletores.localizarElemento(objeto);
                if (elSel) return elSel;
            }
            const wd = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
            if (wd && typeof wd.consultarProfundo === 'function') {
                return wd.consultarProfundo(objeto)[0] || null;
            }
            return null;
        }

        _extrairValor(reg, el) {
            let val = '';
            if (this._seletores && typeof this._seletores.obterDetalheElemento === 'function') {
                const det = this._seletores.obterDetalheElemento(reg.objeto, reg.propriedade);
                if (det !== null && det !== undefined) val = String(det);
            } else if (el) {
                const pLow = reg.propriedade.toLowerCase();
                if (pLow === 'value' && 'value' in el) val = String(el.value ?? '');
                else if (pLow === 'text' || pLow === 'owntext' || pLow === 'own text') val = String(el.innerText || el.textContent || '').trim();
                else val = String(el.getAttribute(reg.propriedade) ?? el[reg.propriedade] ?? '');
            }
            if (reg.regex && val) {
                try {
                    const m = val.match(new RegExp(reg.regex, 'i'));
                    if (m) val = m[1] !== undefined ? m[1] : m[0];
                } catch (_) { }
            }
            return val;
        }

        /**
         * Anexa um MutationObserver direcionado (Nível 2) diretamente ao nó encontrado,
         * reagindo imediatamente a qualquer alteração de texto/valor/atributo desse elemento.
         */
        _anexarObservadorNoEncontrado(reg, el) {
            if (typeof reg.limparNoFn === 'function') {
                try { reg.limparNoFn(); } catch (_) { }
                reg.limparNoFn = null;
            }
            if (!el || typeof MutationObserver !== 'function') return;

            let timerDeb = null;
            const aoMudarNo = () => {
                if (timerDeb) clearTimeout(timerDeb);
                timerDeb = setTimeout(() => {
                    timerDeb = null;
                    this._avaliarObservacao(reg, 'refresh_objeto');
                }, reg.debounceMs);
            };

            const obsNo = new MutationObserver(aoMudarNo);
            let obsOk = false;
            try {
                obsNo.observe(el, { characterData: true, childList: true, subtree: true, attributes: true });
                obsOk = true;
            } catch (_) { obsOk = false; }
            /* Failback P2: se MutationObserver não puder anexar no nó, usa foco/visibilidade como contingência sem polling */
            const onVisFb = !obsOk ? () => aoMudarNo() : null;
            if (onVisFb && typeof document !== 'undefined') {
                document.addEventListener('visibilitychange', onVisFb, { passive: true });
            }

            const ehInput = /^(INPUT|TEXTAREA|SELECT)$/.test(String(el.tagName || '').toUpperCase()) || el.isContentEditable;
            if (ehInput) {
                el.addEventListener('input', aoMudarNo, { passive: true });
                el.addEventListener('change', aoMudarNo, { passive: true });
            }

            reg.limparNoFn = () => {
                if (timerDeb) clearTimeout(timerDeb);
                try { obsNo.disconnect(); } catch (_) { }
                if (onVisFb && typeof document !== 'undefined') { try { document.removeEventListener('visibilitychange', onVisFb); } catch (_) { } }
                if (ehInput) {
                    try { el.removeEventListener('input', aoMudarNo); el.removeEventListener('change', aoMudarNo); } catch (_) { }
                }
            };
        }

        _avaliarObservacao(reg, origem = 'auto') {
            const el = this._localizarNo(reg.objeto);
            const presente = Boolean(el && el.isConnected);

            if (!presente) {
                if (reg.estavaPresente) {
                    reg.estavaPresente = false;
                    reg.noAtual = null;
                    if (typeof reg.limparNoFn === 'function') { try { reg.limparNoFn(); } catch (_) { } reg.limparNoFn = null; }
                    this._acionarHook(reg.onDisappear, reg.ultimoValor, null, reg);
                    if (reg.condicao === 'disappear' || reg.condicao === 'notexists' || reg.condicao === 'absent') {
                        if (reg.evento && reg.onEvento) { try { reg.onEvento(reg.evento, { objeto: reg.objeto, condicao: reg.condicao, valor: reg.ultimoValor }); } catch (_) { } }
                        if (reg.once) this.pararObservacao(reg.id);
                    }
                }
                reg.ultimoEstadoCondicao = (reg.condicao === 'disappear' || reg.condicao === 'notexists' || reg.condicao === 'absent');
                return false;
            }

            const apareceuAgora = !reg.estavaPresente;
            const trocouNo = el !== reg.noAtual;
            reg.estavaPresente = true;

            if (trocouNo) {
                reg.noAtual = el;
                this._anexarObservadorNoEncontrado(reg, el);
            }

            const valorAtual = this._extrairValor(reg, el);
            const valorMudou = valorAtual !== reg.ultimoValor;
            if (apareceuAgora || valorMudou || origem === 'refresh_manual') {
                reg.ultimoValor = valorAtual;
                if (reg.variavel && this._aoAtualizarVariavel) {
                    try { this._aoAtualizarVariavel(reg.variavel, valorAtual, reg); } catch (_) { }
                }
                if (reg.signal && this._aoAtualizarSignal) {
                    try { this._aoAtualizarSignal(reg.signal, valorAtual); } catch (_) { }
                }
                if (apareceuAgora) {
                    this._acionarHook(reg.onAppear, valorAtual, el, reg);
                } else if (valorMudou || origem === 'refresh_manual') {
                    this._acionarHook(reg.onRefresh, valorAtual, el, reg);
                }
                if (reg.evento && reg.onEvento) {
                    const okCond = this._avaliarCondicaoAvancada(reg, el, true, apareceuAgora, valorMudou);
                    if (okCond && (!reg.ultimoEstadoCondicao || reg.condicao === 'changed' || reg.condicao === 'change')) {
                        try { reg.onEvento(reg.evento, { objeto: reg.objeto, condicao: reg.condicao, valor: valorAtual }); } catch (_) { }
                        if (reg.once) this.pararObservacao(reg.id);
                    }
                    reg.ultimoEstadoCondicao = okCond;
                }
                if (reg.once && apareceuAgora && !reg.evento) {
                    this.pararObservacao(reg.id);
                }
                return true;
            }
            return false;
        }

        _avaliarCondicaoAvancada(reg, el, presente, apareceuAgora, valorMudou) {
            const c = reg.condicao || 'exists';
            if (c === 'disappear' || c === 'notexists' || c === 'absent') return !presente;
            if (!presente || !el) return false;
            if (reg.css) {
                try { if (!(el.matches(reg.css) || el.querySelector(reg.css))) return false; } catch (_) { return false; }
            }
            if (reg.xpath) {
                try { if (!document.evaluate(reg.xpath, el, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue) return false; } catch (_) { return false; }
            }
            if (reg.tema) {
                const cl = (String(el.className || '') + ' ' + String(document.documentElement.className || '') + ' ' + String(document.documentElement.getAttribute('data-theme') || '')).toLowerCase();
                if (!cl.includes(reg.tema)) return false;
            }
            if (c === 'appear') return apareceuAgora;
            if (c === 'changed' || c === 'change') return apareceuAgora || valorMudou;
            if (c === 'loading') return el.getAttribute('aria-busy') === 'true' || el.classList.contains('loading') || el.classList.contains('spinner') || document.readyState !== 'complete';
            if (c === 'loaded') return el.getAttribute('aria-busy') !== 'true' && !el.classList.contains('loading') && document.readyState === 'complete';
            return true;
        }

        notificarWatchdogParaleloUi(tipo = 'heartbeat', detalhes = {}) {
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({
                        acao: 'AUTOMATE_WATCHDOG_PARALELO_EVENTO_UI',
                        evento: Object.assign({
                            tipo: String(tipo || 'heartbeat'),
                            totalObjetosObservados: this._observacoes ? this._observacoes.size : 0,
                            ativo: Boolean(this._ativo)
                        }, detalhes || {})
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            } catch (_) { }
        }

        _acionarHook(hook, valor, el, reg) {
            if (!hook) return;
            if (this._profHook >= 6) return;
            this._profHook = (this._profHook || 0) + 1;
            try {
                if (typeof hook === 'function') {
                    try { hook(valor, el, reg); } catch (eH) { this.notificarWatchdogParaleloUi('erro_critico', { erro: String((eH && eH.message) || eH) }); }
                } else if (typeof hook === 'string' && this._aoDispararRotina) {
                    try { this._aoDispararRotina(hook, { _Valor_Observado: valor, _Objeto_Observado: reg.objeto }); } catch (eR) { this.notificarWatchdogParaleloUi('erro_critico', { erro: String((eR && eR.message) || eR) }); }
                }
            } finally {
                this._profHook = Math.max(0, (this._profHook || 1) - 1);
            }
        }

        obterEstatisticas() {
            return {
                ativo: this._ativo,
                totalObjetosObservados: this._observacoes.size,
                objetos: Array.from(this._observacoes.values()).map((r) => ({
                    id: r.id, objeto: r.objeto, variavel: r.variavel, presente: r.estavaPresente, ultimoValor: r.ultimoValor
                }))
            };
        }
    }

    return JusGovObservadorObjetosReativo;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "observador_objetos_reativo";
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
            origem: "src/mod-automate/runtime/observador-objetos-reativo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
