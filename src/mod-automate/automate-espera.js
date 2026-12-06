/* ==========================================================================
 * ARQUIVO: src/mod-automate/automate-espera.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-espera.js
 *
 * @MAPA-IA
 * - Arquivo: src/mod-automate/automate-espera.js
 * - Modulo: mod-automate (Submodulo de Algoritmos de Aguardo, Polling, Retry e Iteracao)
 * - Contexto: Content Script / ISOLATED World e Runners Headless V8
 * - Dependencias: JusGovAutomateSeletores (injetado via construtor; fallback autonomo se ausente)
 * - Responsabilidade: Executar algoritmos declarativos de espera de objetos (aguardar elemento aparecer,
 *   aguardar spinner/ampulheta sumir), polling assincrono com AbortSignal, politicas de retry (fixo ou
 *   exponencial) e iteracao controlada para os subfluxos do PJe e para o futuro Pseudo-Editor.
 * - Isolamento: 100% independente; pode ser removido sem quebrar nenhum outro modulo.
 * ========================================================================== */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateEspera = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Motor de algoritmos de espera, polling de elementos DOM/iframes e politicas de retry.
     */
    class JusGovAutomateEspera {
        /**
         * @param {Object} [opcoes]
         * @param {Object} [opcoes.seletores] Instancia de JusGovAutomateSeletores.
         * @param {Object} [opcoes.configAlgoritmos] Mapa `algoritmosEsperaIteracao` vindo de `automate-dados.json`.
         * @param {boolean} [opcoes.modoInstantaneo=false] Quando true (testes headless), executa delays em 0ms.
         */
        constructor(opcoes = {}) {
            this.seletores = (opcoes && opcoes.seletores) ? opcoes.seletores : null;
            this.configAlgoritmos = (opcoes && opcoes.configAlgoritmos && typeof opcoes.configAlgoritmos === 'object')
                ? JSON.parse(JSON.stringify(opcoes.configAlgoritmos))
                : {
                    intervaloPollingPadraoMs: 250,
                    timeoutElementoPadraoMs: 15000,
                    timeoutSpinnerSumirMs: 30000,
                    atrasoCurtoPadraoMs: 300,
                    atrasoMedioPadraoMs: 1000,
                    atrasoLongoPadraoMs: 3000,
                    maxIteracoesLoopSeguranca: 500,
                    politicasRetry: {
                        padrao: { tentativasMax: 2, atrasoInicialMs: 2000, fatorMultiplicador: 1.5, atrasoMaxMs: 6000 },
                        rapida: { tentativasMax: 3, atrasoInicialMs: 500, fatorMultiplicador: 1.0, atrasoMaxMs: 1500 },
                        persistente: { tentativasMax: 20, atrasoInicialMs: 2000, fatorMultiplicador: 1.0, atrasoMaxMs: 2000 }
                    }
                };
            this.modoInstantaneo = Boolean(opcoes && opcoes.modoInstantaneo);
            this.abortarAtivo = false;
            this.pausadoAtivo = false;
            this._despertadoresPausa = [];
            this._canceladoresEspera = new Set();
        }

        /**
         * Atualiza a configuracao declarativa de algoritmos de espera/iteracao.
         * @param {Object} novaConfig
         */
        definirConfigAlgoritmos(novaConfig) {
            if (novaConfig && typeof novaConfig === 'object') {
                Object.assign(this.configAlgoritmos, JSON.parse(JSON.stringify(novaConfig)));
            }
        }

        /**
         * Sinaliza interrupcao imediata de qualquer loop de espera/polling em andamento.
         * @param {boolean} [estado=true]
         */
        definirAbortar(estado = true) {
            this.abortarAtivo = Boolean(estado);
            if (this.abortarAtivo) {
                this.pausadoAtivo = false;
                this._acordarPausados();
                this._canceladoresEspera.forEach((fn) => { try { fn(); } catch (_) { } });
                this._canceladoresEspera.clear();
            }
        }

        /**
         * Aguarda um intervalo em milissegundos (respeitando `modoInstantaneo` e `abortarAtivo`).
         * @param {number} ms
         * @param {AbortSignal} [signal]
         * @returns {Promise<boolean>} true se concluiu normalmente, false se abortado.
         */
        aguardarMs(ms, signal = null) {
            if (this.abortarAtivo || (signal && signal.aborted)) {
                return Promise.resolve(false);
            }
            const tempo = Number(ms);
            if (this.modoInstantaneo || Number.isNaN(tempo) || tempo <= 0) {
                return Promise.resolve(true);
            }
            return new Promise((resolve) => {
                let timerId = null;
                let concluido = false;
                const finalizar = (ok) => {
                    if (concluido) return;
                    concluido = true;
                    if (timerId !== null) clearTimeout(timerId);
                    this._canceladoresEspera.delete(aoAbortar);
                    if (signal && typeof signal.removeEventListener === 'function') {
                        signal.removeEventListener('abort', aoAbortar);
                    }
                    resolve(ok);
                };
                const aoAbortar = () => finalizar(false);
                this._canceladoresEspera.add(aoAbortar);
                if (signal && typeof signal.addEventListener === 'function') {
                    signal.addEventListener('abort', aoAbortar, { once: true });
                }
                timerId = setTimeout(() => finalizar(!this.abortarAtivo), tempo);
            });
        }

        definirPausado(estado) {
            this.pausadoAtivo = Boolean(estado);
            if (!this.pausadoAtivo) {
                this._acordarPausados();
            }
        }

        _acordarPausados() {
            const lista = this._despertadoresPausa.splice(0, this._despertadoresPausa.length);
            for (let i = 0; i < lista.length; i++) {
                try { lista[i](); } catch (_) { }
            }
        }

        async aguardarSePausado() {
            while (this.pausadoAtivo && !this.abortarAtivo) {
                await new Promise((resolve) => {
                    this._despertadoresPausa.push(resolve);
                });
            }
            return !this.abortarAtivo;
        }

        /**
         * Aguarda ate que uma funcao de condicao retorne valor truthy (ou atinja timeout/maxIteracoes).
         * @param {Function} condicaoFn Funcao sincrona ou assincrona `() => any`.
         * @param {Object} [opcoes]
         * @param {number} [opcoes.timeoutMs]
         * @param {number} [opcoes.intervaloMs]
         * @param {number} [opcoes.maxIteracoes]
         * @param {AbortSignal} [opcoes.signal]
         * @returns {Promise<{sucesso: boolean, resultado: any, iteracoes: number, tempoDecorridoMs: number}>}
         */
        async aguardarCondicaoPolling(condicaoFn, opcoes = {}) {
            const inicio = Date.now();
            const timeoutMs = (opcoes && typeof opcoes.timeoutMs === 'number')
                ? opcoes.timeoutMs
                : (this.configAlgoritmos.timeoutElementoPadraoMs || 15000);
            const intervaloMs = (opcoes && typeof opcoes.intervaloMs === 'number')
                ? opcoes.intervaloMs
                : (this.configAlgoritmos.intervaloPollingPadraoMs || 250);
            const maxIteracoes = (opcoes && typeof opcoes.maxIteracoes === 'number')
                ? opcoes.maxIteracoes
                : (this.configAlgoritmos.maxIteracoesLoopSeguranca || 500);
            const signal = opcoes ? opcoes.signal : null;

            let iteracoes = 0;
            while (iteracoes < maxIteracoes) {
                if (this.abortarAtivo || (signal && signal.aborted)) {
                    return { sucesso: false, resultado: null, iteracoes, tempoDecorridoMs: Date.now() - inicio };
                }
                iteracoes++;
                try {
                    const res = await condicaoFn(iteracoes);
                    if (res) {
                        return { sucesso: true, resultado: res, iteracoes, tempoDecorridoMs: Date.now() - inicio };
                    }
                } catch (eCond) {
                    // Continua tentando ate o timeout
                }

                const decorrido = Date.now() - inicio;
                if (decorrido >= timeoutMs || (this.modoInstantaneo && iteracoes >= (opcoes.maxIteracoesInstantaneo || 3))) {
                    break;
                }
                const okWait = await this.aguardarMs(intervaloMs, signal);
                if (!okWait) break;
            }

            return { sucesso: false, resultado: null, iteracoes, tempoDecorridoMs: Date.now() - inicio };
        }

        /**
         * Aguarda um elemento do repositorio aparecer no DOM (`WaitForWebPageContent` `Contain`).
         * @param {string|Object} idOuDefinicaoObjeto
         * @param {Object} [opcoes]
         * @param {Object} [opcoes.variaveisLocais]
         * @param {number} [opcoes.timeoutMs]
         * @param {number} [opcoes.intervaloMs]
         * @param {Document|Element} [opcoes.raizCustomizada]
         * @returns {Promise<Element|null>}
         */
        /**
         * Barreira Reativa via MutationObserver + Promise:
         * Dorme sem polling e acorda no milissegundo em que o DOM muda e satisfaz o predicado.
         */
        _observarArvoreCrossFrame(noOuDocRaiz, aoMutar) {
            const docsObs = new WeakSet();
            const framesObs = new WeakSet();
            const limpadores = [];
            const anexar = (alvo) => {
                if (!alvo || typeof MutationObserver !== 'function') return;
                const docRef = alvo.nodeType === 9 ? alvo : (alvo.ownerDocument || null);
                const noAlvo = alvo.nodeType === 1 ? alvo : (docRef && (docRef.body || docRef.documentElement));
                if (!noAlvo || (docRef && docsObs.has(docRef))) return;
                if (docRef) docsObs.add(docRef);
                const obs = new MutationObserver(() => {
                    varrerFrames(docRef || noAlvo);
                    aoMutar();
                });
                try {
                    obs.observe(noAlvo, { childList: true, subtree: true, attributes: true, characterData: true });
                    limpadores.push(() => { try { obs.disconnect(); } catch (_) { } });
                } catch (_) { }
                varrerFrames(docRef || noAlvo);
            };
            const varrerFrames = (raiz) => {
                if (!raiz || typeof raiz.querySelectorAll !== 'function') return;
                let frs = [];
                try { frs = Array.from(raiz.querySelectorAll('iframe, frame')); } catch (_) { }
                frs.forEach((fr) => {
                    if (!fr || framesObs.has(fr)) return;
                    framesObs.add(fr);
                    const onLoad = () => {
                        try { if (fr.contentDocument) anexar(fr.contentDocument); } catch (_) { }
                        aoMutar();
                    };
                    try {
                        fr.addEventListener('load', onLoad);
                        limpadores.push(() => { try { fr.removeEventListener('load', onLoad); } catch (_) { } });
                        if (fr.contentDocument) anexar(fr.contentDocument);
                    } catch (_) { }
                });
            };
            anexar(noOuDocRaiz);
            return () => {
                limpadores.forEach((fn) => { try { fn(); } catch (_) { } });
                limpadores.length = 0;
            };
        }

        aguardarMutacaoDomReativa(predicado, opcoes = {}) {
            const timeoutMs = (opcoes && typeof opcoes.timeoutMs === 'number')
                ? opcoes.timeoutMs
                : (this.configAlgoritmos.timeoutElementoPadraoMs || 15000);
            const raizCustomizada = (opcoes && opcoes.raizCustomizada) || null;

            return new Promise((resolve) => {
                const avaliar = () => {
                    if (this.abortarAtivo) return { pronto: true, sucesso: false, abortado: true, resultado: null };
                    try {
                        const r = predicado();
                        if (r) return { pronto: true, sucesso: true, resultado: r };
                    } catch (_) { }
                    return { pronto: false, sucesso: false, resultado: null };
                };

                const ini = avaliar();
                if (ini.pronto) { resolve(ini); return; }

                const docAlvo = (raizCustomizada && (raizCustomizada.nodeType === 9 ? raizCustomizada : raizCustomizada.ownerDocument))
                    || (this.seletores && this.seletores.documentoRaiz)
                    || (typeof document !== 'undefined' ? document : null);
                const noObservar = (raizCustomizada && raizCustomizada.nodeType === 1) ? raizCustomizada : docAlvo;

                if (!noObservar || typeof MutationObserver !== 'function') {
                    this.aguardarCondicaoPolling(predicado, opcoes).then(resolve);
                    return;
                }

                let finalizado = false;
                let timerOut = null;
                let desconectarObs = null;
                let cancelarAbort = null;
                const encerrar = (res) => {
                    if (finalizado) return;
                    finalizado = true;
                    if (timerOut) { clearTimeout(timerOut); timerOut = null; }
                    if (desconectarObs) { try { desconectarObs(); } catch (_) { } desconectarObs = null; }
                    if (cancelarAbort && this._canceladoresEspera) { this._canceladoresEspera.delete(cancelarAbort); }
                    resolve(res);
                };

                cancelarAbort = () => encerrar({ pronto: true, sucesso: false, abortado: true, resultado: null });
                if (this._canceladoresEspera) this._canceladoresEspera.add(cancelarAbort);

                desconectarObs = this._observarArvoreCrossFrame(noObservar, () => {
                    const st = avaliar();
                    if (st.pronto) encerrar(st);
                });

                if (timeoutMs > 0) {
                    timerOut = setTimeout(() => {
                        const stFinal = avaliar();
                        encerrar(stFinal.pronto ? stFinal : { sucesso: false, resultado: null, timeout: true });
                    }, timeoutMs);
                }
            });
        }

        /**
         * Async Lock (Mutex 1:1) via Web Locks API (navigator.locks) com fallback Promise em memória.
         */
        async executarComAsyncLock(nomeChave, fnCallback) {
            const chave = 'jusgov_lock_' + String(nomeChave || 'default');
            if (typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function') {
                return navigator.locks.request(chave, { mode: 'exclusive' }, async () => await fnCallback());
            }
            if (!this._filaLocksMemoria) this._filaLocksMemoria = new Map();
            const anterior = this._filaLocksMemoria.get(chave) || Promise.resolve();
            let liberar = null;
            const atual = new Promise((r) => { liberar = r; });
            this._filaLocksMemoria.set(chave, anterior.then(() => atual));
            await anterior;
            try {
                return await fnCallback();
            } finally {
                if (typeof liberar === 'function') liberar();
            }
        }

        /**
         * Deferred Barrier (Barreira Condicional Assíncrona):
         * Dorme via Promise + Event Listener e acorda quando notificarBarreira(chave) é chamado.
         */
        aguardarBarreiraCondicional(nomeChave, predicado, timeoutMs = 15000) {
            const chave = 'jusgov_barrier_' + String(nomeChave || 'default');
            return new Promise((resolve) => {
                const testar = () => { try { return Boolean(predicado()); } catch (_) { return false; } };
                if (testar()) { resolve(true); return; }
                let finalizado = false;
                let timer = null;
                const aoNotificar = () => {
                    if (testar()) encerrar(true);
                };
                const encerrar = (ok) => {
                    if (finalizado) return;
                    finalizado = true;
                    if (timer) clearTimeout(timer);
                    if (typeof window !== 'undefined') window.removeEventListener(chave, aoNotificar);
                    resolve(ok);
                };
                if (typeof window !== 'undefined') window.addEventListener(chave, aoNotificar);
                if (timeoutMs > 0) timer = setTimeout(() => encerrar(testar()), timeoutMs);
            });
        }

        notificarBarreiraCondicional(nomeChave) {
            const chave = 'jusgov_barrier_' + String(nomeChave || 'default');
            if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
                window.dispatchEvent(new CustomEvent(chave));
            }
        }

        async aguardarElementoConter(idOuDefinicaoObjeto, opcoes = {}) {
            if (!this.seletores) return null;
            const variaveisLocais = (opcoes && opcoes.variaveisLocais) || {};
            const raizCustomizada = (opcoes && opcoes.raizCustomizada) || null;

            const status = await this.aguardarMutacaoDomReativa(
                () => this.seletores.localizarElemento(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada),
                opcoes
            );
            return status.sucesso ? status.resultado : null;
        }

        /**
         * Aguarda um elemento do repositorio desaparecer do DOM (`WaitForWebPageContent` `NotContain`),
         * usando barreira reativa MutationObserver + Promise.
         */
        async aguardarElementoSumir(idOuDefinicaoObjeto, opcoes = {}) {
            if (!this.seletores) return true;
            const variaveisLocais = (opcoes && opcoes.variaveisLocais) || {};
            const raizCustomizada = (opcoes && opcoes.raizCustomizada) || null;
            const timeoutMs = (opcoes && typeof opcoes.timeoutMs === 'number')
                ? opcoes.timeoutMs
                : (this.configAlgoritmos.timeoutSpinnerSumirMs || 30000);

            const status = await this.aguardarMutacaoDomReativa(
                () => !this.seletores.contemElemento(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada),
                Object.assign({}, opcoes, { timeoutMs })
            );
            return status.sucesso;
        }

        /**
         * Aguarda todas as ampulhetas/spinners informados sumirem em sequencia (com um pequeno respiro inicial).
         * @param {Array<string>} idsAmpulhetas
         * @param {Object} [opcoes]
         * @returns {Promise<boolean>}
         */
        async aguardarAmpulhetasSumirem(idsAmpulhetas = [], opcoes = {}) {
            if (!Array.isArray(idsAmpulhetas) || idsAmpulhetas.length === 0) return true;
            const atrasoInicial = (opcoes && typeof opcoes.atrasoInicialMs === 'number')
                ? opcoes.atrasoInicialMs
                : (this.configAlgoritmos.atrasoCurtoPadraoMs || 300);

            if (atrasoInicial > 0) {
                await this.aguardarMs(atrasoInicial, opcoes ? opcoes.signal : null);
            }

            for (let i = 0; i < idsAmpulhetas.length; i++) {
                const ok = await this.aguardarElementoSumir(idsAmpulhetas[i], opcoes);
                if (!ok) return false;
            }
            return true;
        }

        /**
         * Executa uma acao com politica de retry configuravel (substitui `ON ERROR REPEAT` do PAD).
         * @param {Function} acaoFn Funcao `(tentativa) => Promise<any> | any`. Se lancar erro ou retornar `false`/`null`, repete.
         * @param {string|Object} [politicaOuNome='padrao'] Nome da politica em `configAlgoritmos.politicasRetry` ou objeto `{tentativasMax, atrasoInicialMs, fatorMultiplicador, atrasoMaxMs}`.
         * @returns {Promise<{sucesso: boolean, resultado: any, tentativas: number, ultimoErro: Error|null}>}
         */
        async executarComRetry(acaoFn, politicaOuNome = 'padrao') {
            const mapaPoliticas = (this.configAlgoritmos && this.configAlgoritmos.politicasRetry) || {};
            const politica = (typeof politicaOuNome === 'string')
                ? (mapaPoliticas[politicaOuNome] || { tentativasMax: 2, atrasoInicialMs: 2000, fatorMultiplicador: 1.0, atrasoMaxMs: 6000 })
                : Object.assign({ tentativasMax: 2, atrasoInicialMs: 1000, fatorMultiplicador: 1.0, atrasoMaxMs: 5000 }, politicaOuNome);

            const tentativasMax = Math.max(1, Number(politica.tentativasMax) || 1);
            let atrasoAtual = Math.max(0, Number(politica.atrasoInicialMs) || 1000);
            const fator = Number(politica.fatorMultiplicador) || 1.0;
            const atrasoMax = Math.max(atrasoAtual, Number(politica.atrasoMaxMs) || 10000);

            let ultimoErro = null;
            for (let tentativa = 1; tentativa <= tentativasMax; tentativa++) {
                if (this.abortarAtivo) {
                    return { sucesso: false, resultado: null, tentativas: tentativa - 1, ultimoErro };
                }
                try {
                    const resultado = await acaoFn(tentativa);
                    if (resultado !== false && resultado !== null && resultado !== undefined) {
                        return { sucesso: true, resultado, tentativas: tentativa, ultimoErro: null };
                    }
                } catch (erro) {
                    ultimoErro = erro;
                }

                if (tentativa < tentativasMax) {
                    await this.aguardarMs(atrasoAtual);
                    atrasoAtual = Math.min(atrasoMax, Math.round(atrasoAtual * fator));
                }
            }

            return { sucesso: false, resultado: null, tentativas: tentativasMax, ultimoErro };
        }

        async aguardarMudancaTextoReativa(idOuDefinicaoObjeto, valorAnterior = '', opcoes = {}) {
            if (!this.seletores) return '';
            const variaveisLocais = (opcoes && opcoes.variaveisLocais) || {};
            const atributo = (opcoes && opcoes.atributo) || 'Own Text';
            const refAnt = String(valorAnterior ?? '');
            const status = await this.aguardarMutacaoDomReativa(() => {
                const val = this.seletores.obterDetalheElemento(idOuDefinicaoObjeto, atributo, variaveisLocais);
                const strVal = val !== null && val !== undefined ? String(val) : '';
                return (strVal && strVal !== refAnt) ? strVal : null;
            }, opcoes);
            return status.sucesso ? String(status.resultado || '') : refAnt;
        }

        observarDomReativo(tipoEvento, idOuDefinicaoObjeto, callback, opcoes = {}) {
            if (typeof MutationObserver !== 'function' || typeof document === 'undefined' || !this.seletores || typeof callback !== 'function') {
                return () => { };
            }
            const tipo = String(tipoEvento || 'change').toLowerCase();
            const variaveisLocais = (opcoes && opcoes.variaveisLocais) || {};
            const debounceMs = Math.max(0, Number(opcoes && opcoes.debounceMs) || 0);
            const atributo = (opcoes && opcoes.atributo) || 'Own Text';
            let estavaMontado = this.seletores.contemElemento(idOuDefinicaoObjeto, variaveisLocais);
            let ultimoValor = estavaMontado ? String(this.seletores.obterDetalheElemento(idOuDefinicaoObjeto, atributo, variaveisLocais) ?? '') : '';
            let timerDeb = null;

            const disparar = (payload) => {
                if (debounceMs > 0) {
                    if (timerDeb) clearTimeout(timerDeb);
                    timerDeb = setTimeout(() => { try { callback(payload); } catch (_) { } }, debounceMs);
                } else {
                    try { callback(payload); } catch (_) { }
                }
            };

            const obs = new MutationObserver(() => {
                if (this.abortarAtivo) return;
                const montadoAgora = this.seletores.contemElemento(idOuDefinicaoObjeto, variaveisLocais);
                if (tipo === 'mount' && !estavaMontado && montadoAgora) {
                    estavaMontado = true;
                    disparar({ tipo: 'mount', objeto: idOuDefinicaoObjeto });
                } else if (tipo === 'unmount' && estavaMontado && !montadoAgora) {
                    estavaMontado = false;
                    disparar({ tipo: 'unmount', objeto: idOuDefinicaoObjeto });
                } else if (tipo === 'change') {
                    const novoVal = montadoAgora ? String(this.seletores.obterDetalheElemento(idOuDefinicaoObjeto, atributo, variaveisLocais) ?? '') : '';
                    if (novoVal !== ultimoValor || montadoAgora !== estavaMontado) {
                        const ant = ultimoValor;
                        ultimoValor = novoVal;
                        estavaMontado = montadoAgora;
                        disparar({ tipo: 'change', objeto: idOuDefinicaoObjeto, valorAnterior: ant, valorNovo: novoVal, existe: montadoAgora });
                    }
                } else {
                    estavaMontado = montadoAgora;
                }
            });

            const raiz = (opcoes && opcoes.raizObservacao) || document.body || document.documentElement;
            try { obs.observe(raiz, { childList: true, subtree: true, attributes: true, characterData: true }); } catch (_) { }
            return () => {
                if (timerDeb) clearTimeout(timerDeb);
                try { obs.disconnect(); } catch (_) { }
            };
        }

        async executarAposRedeReativa(urlMatch, acaoFn, timeoutMs = 5000) {
            const padraoStr = String(urlMatch || '*').trim();
            let rxUrl = null;
            try {
                const esc = padraoStr.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
                rxUrl = new RegExp(esc, 'i');
            } catch (_) { rxUrl = /.*/; }

            let resolverRede = null;
            let finalizado = false;
            const promessaRede = new Promise((resolve) => {
                resolverRede = (ok) => {
                    if (finalizado) return;
                    finalizado = true;
                    resolve(ok);
                };
            });

            const origFetch = (typeof window !== 'undefined' && typeof window.fetch === 'function') ? window.fetch : null;
            const origXhrOpen = (typeof XMLHttpRequest !== 'undefined' && XMLHttpRequest.prototype) ? XMLHttpRequest.prototype.open : null;
            const origXhrSend = (typeof XMLHttpRequest !== 'undefined' && XMLHttpRequest.prototype) ? XMLHttpRequest.prototype.send : null;

            const restaurar = () => {
                try { if (origFetch && window.fetch !== origFetch) window.fetch = origFetch; } catch (_) { }
                try { if (origXhrOpen && XMLHttpRequest.prototype.open !== origXhrOpen) XMLHttpRequest.prototype.open = origXhrOpen; } catch (_) { }
                try { if (origXhrSend && XMLHttpRequest.prototype.send !== origXhrSend) XMLHttpRequest.prototype.send = origXhrSend; } catch (_) { }
            };

            try {
                if (origFetch) {
                    window.fetch = function (...args) {
                        const urlReq = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url ? args[0].url : '');
                        const p = origFetch.apply(this, args);
                        if (rxUrl.test(String(urlReq))) {
                            p.finally(() => { if (resolverRede) resolverRede(true); });
                        }
                        return p;
                    };
                }
                if (origXhrOpen && origXhrSend) {
                    XMLHttpRequest.prototype.open = function (m, url, ...rest) {
                        this.__jgUrlReq = String(url || '');
                        return origXhrOpen.apply(this, [m, url, ...rest]);
                    };
                    XMLHttpRequest.prototype.send = function (...args) {
                        if (rxUrl.test(String(this.__jgUrlReq || ''))) {
                            this.addEventListener('loadend', () => { if (resolverRede) resolverRede(true); }, { once: true });
                        }
                        return origXhrSend.apply(this, args);
                    };
                }

                if (typeof acaoFn === 'function') {
                    await acaoFn();
                }

                const timer = setTimeout(() => { if (resolverRede) resolverRede(false); }, Math.max(200, Number(timeoutMs) || 5000));
                const ok = await promessaRede;
                clearTimeout(timer);
                return ok;
            } finally {
                restaurar();
            }
        }

        _elementoRealmenteVisivel(el) {
            if (!el || el.nodeType !== 1) return false;
            if (typeof window !== 'undefined' && window.__TESTE_HEADLESS__) return true;
            try {
                const win = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                const st = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(el) : null;
                if (st && (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0)) return false;
                if (el.offsetParent === null && (!st || st.position !== 'fixed')) return false;
                const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
                if (rect && rect.width === 0 && rect.height === 0) return false;
                return true;
            } catch (_) {
                return true;
            }
        }

        async garantirEstadoUi(btnObj, indicadorAbertoObj, deveAbrir = true, opcoes = {}) {
            if (!this.seletores) return false;
            const variaveisLocais = (opcoes && opcoes.variaveisLocais) || {};
            const timeoutMs = Number((opcoes && opcoes.timeoutMs) || 5000);
            const estaVisivelAgora = () => {
                const els = typeof this.seletores.localizarTodosElementos === 'function'
                    ? this.seletores.localizarTodosElementos(indicadorAbertoObj, variaveisLocais)
                    : [this.seletores.localizarElemento(indicadorAbertoObj, variaveisLocais)].filter(Boolean);
                return els.some((e) => this._elementoRealmenteVisivel(e));
            };
            const abertoAgora = estaVisivelAgora();
            if (abertoAgora === Boolean(deveAbrir)) return true;
            const elBtn = this.seletores.localizarElemento(btnObj, variaveisLocais);
            if (!elBtn) return false;
            try { elBtn.click(); } catch (_) { return false; }
            const res = await this.aguardarMutacaoDomReativa(
                () => (estaVisivelAgora() === Boolean(deveAbrir)),
                { timeoutMs }
            );
            return Boolean(res && res.sucesso);
        }

        emitirEvento(nome, payload = {}) {
            if (!this._ouvintesEventos) this._ouvintesEventos = new Map();
            if (!this._ultimosEventos) this._ultimosEventos = new Map();
            const k = String(nome || '');
            this._ultimosEventos.set(k, { payload, ts: Date.now() });
            const lista = this._ouvintesEventos.get(k);
            if (lista) {
                lista.slice().forEach((fn) => { try { fn(payload); } catch (_) { } });
            }
            return true;
        }

        assinarEvento(nome, handler) {
            if (!this._ouvintesEventos) this._ouvintesEventos = new Map();
            const k = String(nome || '');
            if (!this._ouvintesEventos.has(k)) this._ouvintesEventos.set(k, []);
            this._ouvintesEventos.get(k).push(handler);
            return () => {
                const arr = this._ouvintesEventos.get(k);
                if (arr) {
                    const idx = arr.indexOf(handler);
                    if (idx >= 0) arr.splice(idx, 1);
                }
            };
        }

        aguardarEvento(nome, filtro = null, timeoutMs = 15000) {
            return new Promise((resolve) => {
                const k = String(nome || '');
                const casa = (p) => {
                    if (!filtro || typeof filtro !== 'object') return true;
                    return Object.keys(filtro).every((fk) => p && p[fk] === filtro[fk]);
                };
                let resolvido = false;
                let timer = null;
                let desassinar = () => { };
                const finalizar = (res) => {
                    if (resolvido) return;
                    resolvido = true;
                    if (timer) clearTimeout(timer);
                    desassinar();
                    resolve(res);
                };
                desassinar = this.assinarEvento(k, (payload) => {
                    if (casa(payload)) finalizar(payload);
                });
                if (timeoutMs > 0) {
                    timer = setTimeout(() => finalizar({ ok: false, timeout: true }), timeoutMs);
                }
            });
        }

        criarScope(chave) {
            if (!this._scopesAtivos) this._scopesAtivos = new Map();
            const k = String(chave || 'default');
            const token = { chave: k, cancelado: false, ts: Date.now() };
            this._scopesAtivos.set(k, token);
            return token;
        }

        cancelarScope(padrao = '*') {
            if (!this._scopesAtivos) return 0;
            const esc = String(padrao || '*').replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
            const rx = new RegExp('^' + esc + '$');
            let qtd = 0;
            this._scopesAtivos.forEach((tok, k) => {
                if (rx.test(k)) {
                    tok.cancelado = true;
                    qtd++;
                }
            });
            return qtd;
        }

        scopeCancelado(chave) {
            if (!this._scopesAtivos) return false;
            const tok = this._scopesAtivos.get(String(chave || 'default'));
            return Boolean(tok && tok.cancelado);
        }
    }

    return JusGovAutomateEspera;
}));
