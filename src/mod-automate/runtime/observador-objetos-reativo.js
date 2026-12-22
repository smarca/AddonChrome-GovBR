/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/observador-objetos-reativo.js
- Hash: 6c5c4b763a69e78eea75e6da4c3037f0
- Sign: 15b0b14cb3495d20919d6b4097b1ecf92c5a0365915ea532dcd6dc4e2b6d9703
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/observador-objetos-reativo.js
 * - Classe Exportada: JusGovObservadorObjetosReativo (UMD/IIFE)
 * - Responsabilidade: Arquitetura Zero-Polling em 2 níveis para observar objetos DOM
 *   (Nível 1: MutationObserver raiz incremental + Nível 2: MutationObserver direcionado por nó
 *   encontrado), com suporte a objetos resolvidos { seletor, seletores }, Own Text real,
 *   aliases 1:1 (removerObservacao, removerTodas, atualizarTodosVinculos, destruir) e zero setInterval.
 * - Referências: ADR-012, ADR-013, ADR-016, ADR-020, ARQ-40, ROOT-22, ROOT-38, ADR-206.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        if (root && typeof root.JusGovObservadorObjetosReativo === 'function') return;
        root.JusGovObservadorObjetosReativo = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NULL_OBS = Object.freeze({
        observarObjeto: () => '',
        pararObservacao: () => false,
        removerObservacao: () => false,
        limparTudo: () => 0,
        removerTodas: () => 0,
        atualizarVinculosAgora: () => 0,
        atualizarTodosVinculos: () => 0,
        destruir: () => true
    });

    function _extrairRotuloObjeto(alvo) {
        if (!alvo) return '';
        if (typeof alvo === 'string') return alvo.trim().replace(/^obj\./i, '');
        if (typeof alvo === 'object') {
            if (alvo.id) return String(alvo.id).trim();
            if (alvo.seletor) return String(alvo.seletor).trim();
            if (Array.isArray(alvo.seletores) && alvo.seletores[0]) {
                const s0 = alvo.seletores[0];
                return String((typeof s0 === 'string' ? s0 : (s0.expressao || s0.seletor)) || '').trim();
            }
        }
        return '';
    }

    class JusGovObservadorObjetosReativo {
        static get NULL_OBJECT() { return NULL_OBS; }

        constructor(opcoes = {}) {
            this._seletores = opcoes.seletores || null;
            this._aoAtualizarVariavel = typeof opcoes.aoAtualizarVariavel === 'function' ? opcoes.aoAtualizarVariavel : null;
            this._aoDispararRotina = typeof opcoes.aoDispararRotina === 'function' ? opcoes.aoDispararRotina : null;
            this._aoAtualizarSignal = typeof opcoes.aoAtualizarSignal === 'function' ? opcoes.aoAtualizarSignal : null;
            this._observacoes = new Map();
            this._raizesObservadas = new WeakSet();
            this._limpadoresRaiz = [];
            this._seqId = 0;
            this._rafPendente = null;
            this._rafEhTimer = false;
            this._ativo = false;
            this._profHook = 0;
        }

        definirDependencias(deps = {}) {
            if (deps.seletores) this._seletores = deps.seletores;
            if (typeof deps.aoAtualizarVariavel === 'function') this._aoAtualizarVariavel = deps.aoAtualizarVariavel;
            if (typeof deps.aoDispararRotina === 'function') this._aoDispararRotina = deps.aoDispararRotina;
            if (typeof deps.aoAtualizarSignal === 'function') this._aoAtualizarSignal = deps.aoAtualizarSignal;
        }

        observarObjeto(objetoAlvo, config = {}) {
            const rotulo = _extrairRotuloObjeto(objetoAlvo);
            if (!rotulo) return '';
            const alvoReal = (typeof objetoAlvo === 'string') ? rotulo : objetoAlvo;
            const id = String(config.id || `obs_${++this._seqId}_${rotulo.slice(0, 40)}`);
            const reg = {
                id,
                objeto: rotulo,
                alvoObjeto: alvoReal,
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
                onRefresh: config.onRefresh || config.aoMudarRotina || null,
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

        aguardarESincronizar(objetoAlvo, variavelDestino = '', propriedade = 'Text', timeoutMs = 15000, opcoes = {}) {
            const varDest = String(variavelDestino || '').trim();
            const prop = String(propriedade || 'Text').trim();
            const limite = Math.max(200, Number(timeoutMs || 15000));
            return new Promise((resolve) => {
                let encerrado = false, timer = null, idObs = '';
                const finalizar = (ok, valor, elemento) => {
                    if (encerrado) return;
                    encerrado = true;
                    if (timer) { clearTimeout(timer); timer = null; }
                    if (idObs && !opcoes.manterObservando) this.pararObservacao(idObs);
                    resolve({ ok, valor, elemento, variavel: varDest });
                };
                idObs = this.observarObjeto(objetoAlvo, {
                    var: varDest, prop, regex: opcoes.regex || '', once: !opcoes.manterObservando,
                    onAppear: (valor, el) => {
                        if (opcoes.exigirNaoVazio && (valor === undefined || valor === null || String(valor).trim() === '')) return;
                        finalizar(true, valor, el);
                    },
                    onRefresh: (valor, el) => {
                        if (opcoes.exigirNaoVazio && valor !== undefined && valor !== null && String(valor).trim() !== '') finalizar(true, valor, el);
                    }
                });
                /* ADR-238: Se onAppear disparou sincronamente em _avaliarObservacao('init'), limpa observação e não agenda timer vazado */
                if (encerrado) {
                    if (idObs && !opcoes.manterObservando) this.pararObservacao(idObs);
                    return;
                }
                timer = setTimeout(() => {
                    const reg = this._observacoes.get(idObs);
                    finalizar(false, reg ? reg.ultimoValor : undefined, reg ? reg.noAtual : null);
                }, limite);
            });
        }

        atualizarVinculosAgora(objetoOpcional = '') {
            const filtroLow = _extrairRotuloObjeto(objetoOpcional).toLowerCase();
            let atualizados = 0;
            this._observacoes.forEach((reg) => {
                if (filtroLow && reg.objeto.toLowerCase() !== filtroLow) return;
                if (this._avaliarObservacao(reg, 'refresh_manual')) atualizados++;
            });
            return atualizados;
        }

        /* ADR-206: Aliases 1:1 com mod-automate.js (dom.refreshBindings / dom.unwatchObject / dom.unwatchAll) */
        atualizarTodosVinculos(objetoOpcional = '') { return this.atualizarVinculosAgora(objetoOpcional); }
        removerObservacao(id) { return this.pararObservacao(id); }
        removerTodas() { return this.limparTudo(); }

        pararObservacao(id) {
            const reg = this._observacoes.get(id);
            if (!reg) return false;
            if (typeof reg.limparNoFn === 'function') { try { reg.limparNoFn(); } catch (_) { } reg.limparNoFn = null; }
            this._observacoes.delete(id);
            if (this._observacoes.size === 0) this._desconectarObservadorGlobal();
            return true;
        }

        limparTudo() {
            const qtd = this._observacoes.size;
            Array.from(this._observacoes.keys()).forEach((id) => this.pararObservacao(id));
            this._desconectarObservadorGlobal();
            return qtd;
        }

        destruir() {
            this.limparTudo();
            return true;
        }

        _garantirObservadorGlobal() {
            if (this._ativo || typeof document === 'undefined' || typeof MutationObserver !== 'function') return;
            this._ativo = true;
            this._anexarRaizGlobal(document);
        }

        _desconectarObservadorGlobal() {
            this._ativo = false;
            if (this._rafPendente !== null) {
                if (this._rafEhTimer) clearTimeout(this._rafPendente);
                else if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this._rafPendente);
                this._rafPendente = null;
                this._rafEhTimer = false;
            }
            this._limpadoresRaiz.forEach((fn) => { try { fn(); } catch (_) { } });
            this._limpadoresRaiz = [];
            this._raizesObservadas = new WeakSet();
        }

        _agendarVarreduraGlobal() {
            if (!this._ativo || this._observacoes.size === 0 || this._rafPendente !== null) return;
            const executar = () => {
                this._rafPendente = null;
                this._rafEhTimer = false;
                if (!this._ativo) return;
                this._observacoes.forEach((reg) => this._avaliarObservacao(reg, 'mutacao_global'));
            };
            if (typeof requestAnimationFrame === 'function') {
                this._rafEhTimer = false;
                this._rafPendente = requestAnimationFrame(executar);
            } else {
                this._rafEhTimer = true;
                this._rafPendente = setTimeout(executar, 32);
            }
        }

        _anexarRaizGlobal(raiz) {
            if (!raiz || this._raizesObservadas.has(raiz) || typeof MutationObserver !== 'function') return;
            const ehShadow = raiz.nodeType === 11;
            const alvoObs = ehShadow ? raiz : (raiz.nodeType === 9 ? (raiz.documentElement || raiz.body) : raiz);
            if (!alvoObs) return;
            this._raizesObservadas.add(raiz);

            const conectarIframe = (fr) => {
                if (!fr) return;
                try { if (fr.contentDocument && !this._raizesObservadas.has(fr.contentDocument)) this._anexarRaizGlobal(fr.contentDocument); } catch (_) { }
                if (!fr.__jgObsLoadHook) {
                    fr.__jgObsLoadHook = true;
                    const onL = () => {
                        try { if (fr.contentDocument) this._anexarRaizGlobal(fr.contentDocument); } catch (_) { }
                        this._agendarVarreduraGlobal();
                    };
                    fr.addEventListener('load', onL);
                    this._limpadoresRaiz.push(() => { try { fr.removeEventListener('load', onL); fr.__jgObsLoadHook = false; } catch (_) { } });
                }
            };

            const inspecionarNoAdicionado = (no) => {
                if (!no || no.nodeType !== 1) return;
                if (no.shadowRoot && !this._raizesObservadas.has(no.shadowRoot)) this._anexarRaizGlobal(no.shadowRoot);
                const tag = String(no.tagName || '').toUpperCase();
                if (tag === 'IFRAME' || tag === 'FRAME') { conectarIframe(no); return; }
                if (typeof no.querySelectorAll === 'function') {
                    try {
                        const frs = no.querySelectorAll('iframe, frame');
                        for (let i = 0; i < frs.length; i++) conectarIframe(frs[i]);
                    } catch (_) { }
                }
            };

            const obs = new MutationObserver((mutacoes) => {
                for (let m = 0; m < mutacoes.length; m++) {
                    const adds = mutacoes[m].addedNodes;
                    if (adds && adds.length > 0) {
                        for (let k = 0; k < adds.length; k++) inspecionarNoAdicionado(adds[k]);
                    }
                }
                this._agendarVarreduraGlobal();
            });
            try {
                obs.observe(alvoObs, { childList: true, subtree: true });
                this._limpadoresRaiz.push(() => { try { obs.disconnect(); } catch (_) { } });
            } catch (_) { }

            try {
                if (typeof alvoObs.querySelectorAll === 'function') {
                    const frsIni = alvoObs.querySelectorAll('iframe, frame');
                    for (let i = 0; i < frsIni.length; i++) conectarIframe(frsIni[i]);
                }
            } catch (_) { }
        }

        _localizarNo(alvo) {
            if (this._seletores && typeof this._seletores.localizarElemento === 'function') {
                const elSel = this._seletores.localizarElemento(alvo);
                if (elSel) return elSel;
            }
            const gRef = (typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : null));
            const halDrv = gRef && (gRef.JusGovInstanciaBrowserHal || (typeof gRef.JusGovBrowserHalDriver === 'function' ? (gRef.JusGovInstanciaBrowserHal = new gRef.JusGovBrowserHalDriver()) : null));
            if (halDrv) {
                if (typeof halDrv.resolverElemento === 'function') { const elH = halDrv.resolverElemento(alvo); if (elH) return elH; }
                if (typeof halDrv.localizarTodos === 'function') { const elsH = halDrv.localizarTodos(alvo); if (Array.isArray(elsH) && elsH.length > 0) return elsH[0]; }
            }
            const wd = (gRef && gRef.JusGovWebDomModerno) || null;
            if (wd && typeof wd.consultarProfundo === 'function' && typeof alvo === 'string') return wd.consultarProfundo(alvo)[0] || null;
            if (typeof alvo === 'string' && typeof document !== 'undefined') { try { return document.querySelector(alvo); } catch (_) { } }
            return null;
        }

        _extrairValor(reg, el) {
            let val = '';
            const pLow = String((reg && reg.propriedade) || 'Text').trim().toLowerCase();
            const pSemEsp = pLow.replace(/\s+/g, '');
            if (pSemEsp === 'owntext' && el) {
                let own = '';
                for (let i = 0; i < (el.childNodes || []).length; i++) if (el.childNodes[i].nodeType === 3) own += String(el.childNodes[i].nodeValue || '');
                val = own.replace(/\s+/g, ' ').trim();
            } else if (this._seletores && typeof this._seletores.obterDetalheElemento === 'function') {
                const det = this._seletores.obterDetalheElemento(reg.alvoObjeto || reg.objeto, reg.propriedade);
                if (det !== null && det !== undefined) val = String(det);
            } else if (el) {
                if (pLow === 'value' && 'value' in el) val = String(el.value ?? '');
                else if (pLow === 'text' || pLow === 'innertext') val = String(el.innerText !== undefined ? el.innerText : (el.textContent || '')).trim();
                else val = String((el.getAttribute && el.getAttribute(reg.propriedade)) ?? el[reg.propriedade] ?? '');
            }
            if (reg.regex && val) {
                try { const m = val.match(new RegExp(reg.regex, 'i')); if (m) val = m[1] !== undefined ? m[1] : m[0]; } catch (_) { }
            }
            return val;
        }

        _anexarObservadorNoEncontrado(reg, el) {
            if (typeof reg.limparNoFn === 'function') { try { reg.limparNoFn(); } catch (_) { } reg.limparNoFn = null; }
            if (!el || typeof MutationObserver !== 'function') return;
            let timerDeb = null;
            const aoMudarNo = () => {
                if (timerDeb) clearTimeout(timerDeb);
                timerDeb = setTimeout(() => { timerDeb = null; this._avaliarObservacao(reg, 'refresh_objeto'); }, reg.debounceMs);
            };
            const obsNo = new MutationObserver(aoMudarNo);
            let obsOk = false;
            try { obsNo.observe(el, { characterData: true, childList: true, subtree: true, attributes: true }); obsOk = true; } catch (_) { obsOk = false; }
            const onVisFb = !obsOk ? () => aoMudarNo() : null;
            if (onVisFb && typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisFb, { passive: true });
            const ehInput = /^(INPUT|TEXTAREA|SELECT)$/.test(String(el.tagName || '').toUpperCase()) || el.isContentEditable;
            if (ehInput) { el.addEventListener('input', aoMudarNo, { passive: true }); el.addEventListener('change', aoMudarNo, { passive: true }); }
            reg.limparNoFn = () => {
                if (timerDeb) clearTimeout(timerDeb);
                try { obsNo.disconnect(); } catch (_) { }
                if (onVisFb && typeof document !== 'undefined') { try { document.removeEventListener('visibilitychange', onVisFb); } catch (_) { } }
                if (ehInput) { try { el.removeEventListener('input', aoMudarNo); el.removeEventListener('change', aoMudarNo); } catch (_) { } }
            };
        }

        _avaliarObservacao(reg, origem = 'auto') {
            const el = this._localizarNo(reg.alvoObjeto || reg.objeto);
            const presente = Boolean(el && el.isConnected);
            if (!presente) {
                if (reg.estavaPresente) {
                    reg.estavaPresente = false; reg.noAtual = null;
                    if (typeof reg.limparNoFn === 'function') { try { reg.limparNoFn(); } catch (_) { } reg.limparNoFn = null; }
                    this._acionarHook(reg.onDisappear, reg.ultimoValor, null, reg);
                    if (reg.condicao === 'disappear' || reg.condicao === 'notexists' || reg.condicao === 'absent') {
                        if (reg.evento && reg.onEvento) { try { reg.onEvento(reg.evento, { evento: reg.evento, objeto: reg.objeto, condicao: reg.condicao, valor: reg.ultimoValor }); } catch (_) { } }
                        if (reg.once) this.pararObservacao(reg.id);
                    }
                }
                reg.ultimoEstadoCondicao = (reg.condicao === 'disappear' || reg.condicao === 'notexists' || reg.condicao === 'absent');
                return false;
            }
            const apareceuAgora = !reg.estavaPresente, trocouNo = el !== reg.noAtual;
            reg.estavaPresente = true;
            if (trocouNo) { reg.noAtual = el; this._anexarObservadorNoEncontrado(reg, el); }
            const valorAtual = this._extrairValor(reg, el), valorMudou = valorAtual !== reg.ultimoValor;
            if (apareceuAgora || valorMudou || origem === 'refresh_manual') {
                reg.ultimoValor = valorAtual;
                if (reg.variavel && this._aoAtualizarVariavel) { try { this._aoAtualizarVariavel(reg.variavel, valorAtual, reg); } catch (_) { } }
                if (reg.signal && this._aoAtualizarSignal) { try { this._aoAtualizarSignal(reg.signal, valorAtual); } catch (_) { } }
                if (apareceuAgora) this._acionarHook(reg.onAppear, valorAtual, el, reg);
                else if (valorMudou || origem === 'refresh_manual') this._acionarHook(reg.onRefresh, valorAtual, el, reg);
                if (reg.evento && reg.onEvento) {
                    const okCond = this._avaliarCondicaoAvancada(reg, el, true, apareceuAgora, valorMudou);
                    if (okCond && (!reg.ultimoEstadoCondicao || reg.condicao === 'changed' || reg.condicao === 'change')) {
                        try { reg.onEvento(reg.evento, { evento: reg.evento, objeto: reg.objeto, condicao: reg.condicao, valor: valorAtual }); } catch (_) { }
                        if (reg.once) this.pararObservacao(reg.id);
                    }
                    reg.ultimoEstadoCondicao = okCond;
                }
                if (reg.once && apareceuAgora && !reg.evento) this.pararObservacao(reg.id);
                return true;
            }
            return false;
        }

        _avaliarCondicaoAvancada(reg, el, presente, apareceuAgora, valorMudou) {
            const c = reg.condicao || 'exists';
            if (c === 'disappear' || c === 'notexists' || c === 'absent') return !presente;
            if (!presente || !el) return false;
            if (reg.css) { try { if (!(el.matches(reg.css) || el.querySelector(reg.css))) return false; } catch (_) { return false; } }
            if (reg.xpath) { try { if (!document.evaluate(reg.xpath, el, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue) return false; } catch (_) { return false; } }
            if (reg.tema) { const cl = (String(el.className || '') + ' ' + String(document.documentElement.className || '') + ' ' + String(document.documentElement.getAttribute('data-theme') || '')).toLowerCase(); if (!cl.includes(reg.tema)) return false; }
            if (c === 'appear') return apareceuAgora;
            if (c === 'changed' || c === 'change') return apareceuAgora || valorMudou;
            if (c === 'loading') return el.getAttribute('aria-busy') === 'true' || el.classList.contains('loading') || el.classList.contains('spinner') || document.readyState !== 'complete';
            if (c === 'loaded') return el.getAttribute('aria-busy') !== 'true' && !el.classList.contains('loading') && document.readyState === 'complete';
            return true;
        }

        notificarWatchdogParaleloUi(tipo = 'heartbeat', detalhes = {}) {
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    const enviar = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                    enviar('automate', { acao: 'AUTOMATE_WATCHDOG_PARALELO_EVENTO_UI', evento: Object.assign({ tipo: String(tipo || 'heartbeat'), totalObjetosObservados: this._observacoes ? this._observacoes.size : 0, ativo: Boolean(this._ativo) }, detalhes || {}) }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            } catch (_) { }
        }

        _acionarHook(hook, valor, el, reg) {
            if (!hook || this._profHook >= 6) return;
            this._profHook++;
            try {
                if (typeof hook === 'function') { try { hook(valor, el, reg); } catch (eH) { this.notificarWatchdogParaleloUi('erro_critico', { erro: String((eH && eH.message) || eH) }); } }
                else if (typeof hook === 'string' && this._aoDispararRotina) { try { this._aoDispararRotina(hook, { _Valor_Observado: valor, _Objeto_Observado: reg.objeto }); } catch (eR) { this.notificarWatchdogParaleloUi('erro_critico', { erro: String((eR && eR.message) || eR) }); } }
            } finally { this._profHook = Math.max(0, this._profHook - 1); }
        }

        obterEstatisticas() {
            return {
                ativo: this._ativo,
                totalObjetosObservados: this._observacoes.size,
                objetos: Array.from(this._observacoes.values()).map((r) => ({ id: r.id, objeto: r.objeto, variavel: r.variavel, presente: r.estavaPresente, ultimoValor: r.ultimoValor }))
            };
        }
    }

    return JusGovObservadorObjetosReativo;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'observador_objetos_reativo';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/observador-objetos-reativo.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
