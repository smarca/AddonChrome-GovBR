/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Anti-Ampulheta
- Origem: src/mod-anti-ampulheta/mod-anti-ampulheta.js
- Hash: 73085df882fdc45c5cb00067f0c4de7c
- Sign: 4d19628409b0688cdfe501b82aaadca51f45f35f2874568dfbc6dd7f3e252fa2
- ============================================================================ */

/*
 * MÓDULO: Grupo 1 - ANTI-AMPULHETAS: Otimização de Performance e Desbloqueio
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-anti-ampulheta/mod-anti-ampulheta.js
 * - Classe Exportada: ModuloAntiAmpulheta (window.JusGovModuloAntiAmpulheta)
 * - Métodos Públicos: inicializar(doc), destruir(), desbloquearInterface(doc), atualizarConfiguracoes(cfg), static get NULL_OBJECTS
 * - Dependências: 7 folhas CSS modulares (pje, eproc, seeu-projudi, saj, pdpj-stf-stj, creta, generico)
 * - Eventos DOM: MutationObserver defensivo, pagehide (!persisted -> destruir via AbortController)
 * - Regras / Seções: Diretrizes 11/16, ADR-006 (Null Objects c/ setters no-op), BUG-01 (teardown determinístico)
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Fachada Principal (Facade) e Orquestrador central do Grupo 1 de opções do addon:
 *    "ANTI-AMPULHETAS: Acelerador Visual e Otimizações de Performance".
 *    Gerencia o ciclo de vida da neutralização de bloqueios visuais transientes,
 *    curtinas AJAX e cursores de espera órfãos, com preservação estrita e incondicional
 *    de travas em lote (ex: #mpProgresso, barras de progresso, confirmações decisórias).
 * 2) TOLERÂNCIA A FALHAS E PADRÃO NULL OBJECT (DIRETRIZ ROOT 16 / ADR-006):
 *    Se qualquer componente ou submódulo for excluído fisicamente ou falhar ao carregar,
 *    instancia automaticamente Null Objects seguros com métodos no-op estáveis, impedindo
 *    qualquer interrupção por TypeError ou ReferenceError em 'use strict'.
 * 3) PASSOS DE RECONSTRUÇÃO DO ZERO (PSEUDOCÓDIGO INTERCALADO):
 *    Passo 1.1: Definição dos Null Objects para Grupo 1 com getters e setters no-op.
 *    Passo 1.2: Injeção de dependências e configuração no construtor da classe ModuloAntiAmpulheta.
 *    Passo 1.3: Registro do ciclo de vida DOM governado por AbortController e MutationObserver
 *               com auto-desmontagem em pagehide (!event.persisted) para evitar vazamento
 *               de memória em subframes/iframes dinâmicos (BUG-01).
 *    Passo 1.4: Método desbloquearInterface(doc) com checagem O(1) de travas de lote
 *               antes de sanitizar cursores ou remover overlays espúrios.
 *
 * DOCUMENTAÇÃO COMPLEMENTAR:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Diretrizes 1, 9, 11, 14 e 16)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Módulo mod-anti-ampulheta)
 * - docs/04_RADAR_BUGS_E_QUALIDADE.md (BUG-01: Ciclo de vida determinístico)
 * - docs/05_DECISOES_ARQUITETURAIS_ADR.md (ADR-004 e ADR-006)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovModuloAntiAmpulheta = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* =====================================================================
     * PASSO 1.1: DEFINIÇÃO DE NULL OBJECTS IMUTÁVEIS PARA TOLERÂNCIA TOTAL A FALHAS
     * Getters e setters no-op garantem compatibilidade total com 'use strict' (Seção 6.64),
     * impedindo TypeError ao atribuir propriedades quando um submódulo estiver ausente.
     * ===================================================================== */
    const NULL_ANTI_AMPULHETA = Object.freeze({
        /* Getter ativo: retorna o valor atual de ativo */
        get ativo() { return false; },
        /* Setter ativo: atualiza o estado de ativo */
        set ativo(_) { },
        /* Getter urls: retorna o valor atual de urls */
        get urls() { return Object.freeze([]); },
        /* Setter urls: atualiza o estado de urls */
        set urls(_) { },
        inicializar: () => false,
        destruir: () => false,
        desbloquearInterface: () => false,
        atualizarConfiguracoes: () => false,
        blindarCSS: () => false,
        garantirObservadorBlindagem: () => false,
        definirAtivoAmpuletas: () => false
    });

    /* Lista imutável dos 7 arquivos CSS especializados do Grupo 1 */
    const ARQUIVOS_CSS_ESPECIALIZADOS = Object.freeze([
        'pje-anti-ampulheta.css',
        'eproc-anti-ampulheta.css',
        'seeu-projudi-anti-ampulheta.css',
        'saj-anti-ampulheta.css',
        'pdpj-stf-stj-anti-ampulheta.css',
        'creta-anti-ampulheta.css',
        'generico-anti-ampulheta.css'
    ]);

    let _cacheSistemasJsonRef = null;
    let _cacheSistemasCompilados = null;

    /* Obter Matriz Sistemas Judiciais no escopo do modulo */
    function obterMatrizSistemasJudiciais() {
        const rs = (typeof JusGovCfgDefaults !== 'undefined' && typeof JusGovCfgDefaults.obterRegrasSistema === 'function')
            ? JusGovCfgDefaults.obterRegrasSistema()
            : (typeof self !== 'undefined' ? self.__JUSGOV_REGRAS_SISTEMA_JSON__ : null);
        const lista = rs && Array.isArray(rs.sistemasJudiciais) ? rs.sistemasJudiciais : null;
        if (!lista || lista.length === 0) return Object.freeze([]);
        if (_cacheSistemasJsonRef === lista && _cacheSistemasCompilados) return _cacheSistemasCompilados;
        _cacheSistemasJsonRef = lista;
        _cacheSistemasCompilados = Object.freeze(lista.map((s) => Object.freeze({
            id: s.id,
            nome: s.nome,
            css: s.css,
            padrao: s.padrao instanceof RegExp ? s.padrao : new RegExp(String(s.padraoRegex || ''), 'i')
        })));
        return _cacheSistemasCompilados;
    }

    /* =====================================================================
     * CARREGAMENTO DINAMICO DAS FOLHAS CSS EXTERNAS (SEM CSS HARDCODED NO JS)
     * Cada sistema carrega o arquivo .css correspondente em src/mod-anti-ampulheta/
     * via preload de auditoria (__JUSGOV_CSS_ANTI_AMPULHETA__) ou IPC seguro
     * (OBTER_CSS_ANTI_AMPULHETA) no Background Service Worker.
     * ===================================================================== */
    const cacheCssPorArquivo = new Map();
    const promessasCssPorArquivo = new Map();

    /* Obter Css Em Cache Sincrono no escopo do modulo */
    function obterCssEmCacheSincrono(nomeArquivo) {
        if (!nomeArquivo) return '';
        if (cacheCssPorArquivo.has(nomeArquivo)) {
            return cacheCssPorArquivo.get(nomeArquivo) || '';
        }
        try {
            const g = (typeof globalThis !== 'undefined') ? globalThis : (typeof self !== 'undefined' ? self : null);
            const mapaPreload = g && g.__JUSGOV_CSS_ANTI_AMPULHETA__;
            if (mapaPreload && typeof mapaPreload[nomeArquivo] === 'string' && mapaPreload[nomeArquivo].length > 0) {
                cacheCssPorArquivo.set(nomeArquivo, mapaPreload[nomeArquivo]);
                return mapaPreload[nomeArquivo];
            }
        } catch (_) { }
        return '';
    }

    /* Rotina auxiliar: carregar css de arquivo */
    async function carregarCssDeArquivo(nomeArquivo) {
        const emCache = obterCssEmCacheSincrono(nomeArquivo);
        if (emCache) return emCache;
        if (!nomeArquivo || !ARQUIVOS_CSS_ESPECIALIZADOS.includes(nomeArquivo)) return '';
        if (promessasCssPorArquivo.has(nomeArquivo)) {
            return promessasCssPorArquivo.get(nomeArquivo);
        }

        const promessa = (async () => {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    const resp = await new Promise((resolve) => {
                        ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('estilos', { acao: 'OBTER_CSS_ANTI_AMPULHETA', arquivo: nomeArquivo }, (r) => {
                            if (chrome.runtime && chrome.runtime.lastError) {
                                resolve(null);
                                return;
                            }
                            resolve(r || null);
                        });
                    });
                    if (resp && resp.ok && typeof resp.css === 'string' && resp.css.length > 0) {
                        cacheCssPorArquivo.set(nomeArquivo, resp.css);
                        return resp.css;
                    }
                } catch (_) { }
            }
            if (typeof fetch === 'function') {
                try {
                    const urlCss = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
                        ? chrome.runtime.getURL(`src/mod-anti-ampulheta/${nomeArquivo}`)
                        : `../mod-anti-ampulheta/${nomeArquivo}`;
                    const respFetch = await fetch(urlCss);
                    if (respFetch && respFetch.ok) {
                        const txt = await respFetch.text();
                        if (txt && txt.length > 0) {
                            cacheCssPorArquivo.set(nomeArquivo, txt);
                            return txt;
                        }
                    }
                } catch (_) { }
            }
            return '';
        })();

        promessasCssPorArquivo.set(nomeArquivo, promessa);
        try {
            return await promessa;
        } finally {
            promessasCssPorArquivo.delete(nomeArquivo);
        }
    }


    const BaseModuloRef = (typeof self !== 'undefined' && typeof self.JusGovBaseModulo === 'function')
        ? self.JusGovBaseModulo
        : class BaseModuloFallback {
            constructor(nome) { this._nome = nome || 'ModuloAntiAmpulheta'; }
            aplicarConfig() { return true; }
        };

    /* Classe ModuloAntiAmpulheta: encapsula a logica e o estado de modulo anti ampulheta */
    class ModuloAntiAmpulheta extends BaseModuloRef {
        #ativo = true;
        #urls = [];
        #inicializado = false;
        #abortController = null;
        #observador = null;
        #observadorBlindagem = null;
        #cssBlindado = false;
        #documentoAssociado = null;
        #debounceTimer = null;
        #catalogoBloqueios = null;
        #regrasUsuarioBloqueio = [];
        #estadosBloqueioCatalogo = {};
        /* AUD-20: Mapa fraco de CSSStyleSheet por Document (evita NotAllowedError em subdocumentos/iframes) */
        #folhasBloqueiosPorDoc = new WeakMap();
        #listenersBloqueioRegistrados = false;

        /**
         * @param {Object} [opcoes={}]
         * @param {boolean} [opcoes.ativo=true]
         * @param {string[]} [opcoes.urls=[]]
         */
        constructor(opcoes = {}) {
            super('ModuloAntiAmpulheta');
            if (opcoes.ativo !== undefined) {
                this.#ativo = Boolean(opcoes.ativo);
            }
            if (Array.isArray(opcoes.urls)) {
                this.#urls = [...opcoes.urls];
            }
        }

        /* Aplicar Config mantendo consistencia do estado */
        aplicarConfig(cfg = {}) {
            this.atualizarConfiguracoes(cfg);
            return true;
        }

        /* Getter ativo: retorna o valor atual de ativo */
        get ativo() {
            return this.#ativo;
        }

        /* Setter ativo: atualiza o estado de ativo */
        set ativo(valor) {
            this.#ativo = Boolean(valor);
            if (!this.#ativo) {
                this.destruir();
            }
        }

        /* Getter urls: retorna o valor atual de urls */
        get urls() {
            return Object.freeze([...this.#urls]);
        }

        /* Setter urls: atualiza o estado de urls */
        set urls(lista) {
            this.#urls = Array.isArray(lista) ? [...lista] : [];
        }

        /* Getter inicializado: retorna o valor atual de inicializado */
        get inicializado() {
            return this.#inicializado;
        }

        /* Getter NULL_OBJECTS: retorna o valor atual de null objects */
        static get NULL_OBJECTS() {
            return Object.freeze({
                NULL_ANTI_AMPULHETA
            });
        }

        /* Getter ARQUIVOS_CSS: retorna o valor atual de arquivos css */
        static get ARQUIVOS_CSS() {
            return ARQUIVOS_CSS_ESPECIALIZADOS;
        }

        /* Verifica condicao ou integridade: eh documento editor rico isolado */
        #ehDocumentoEditorRicoIsolado(documento) {
            try {
                if (!documento) return false;
                if (documento.designMode === 'on') return true;
                if (documento.body && (documento.body.isContentEditable || (documento.body.classList && documento.body.classList.contains('cke_editable')))) {
                    return true;
                }
            } catch (_) { }
            return false;
        }

        /**
         * Inicializa o observador do ciclo de vida e monitoramento de overlays no DOM.
         * @param {Document} [doc]
         * @returns {boolean}
         */
        inicializar(doc) {
            const documento = doc || (typeof document !== 'undefined' ? document : null);
            if (!documento) return false;
            if (this.#ehDocumentoEditorRicoIsolado(documento)) return false;
            if (this.#inicializado && this.#documentoAssociado === documento) return true;

            this.destruir();

            this.#documentoAssociado = documento;
            this.#abortController = new AbortController();
            const { signal } = this.#abortController;

            const janela = documento.defaultView || (typeof window !== 'undefined' ? window : null);

            /* Auto-teardown determinístico ao descarregar a página ou subframe (BUG-01) */
            if (janela) {
                janela.addEventListener('pagehide', (ev) => {
                    if (!ev.persisted) {
                        this.destruir();
                    }
                }, { signal, capture: true });
            }

            /* Executa desbloqueio inicial de cursores e modais órfãos */
            if (this.#ativo) {
                this.desbloquearInterface(documento);
                this.#iniciarObservador(documento);
            }

            this.#inicializado = true;
            return true;
        }

        /**
         * Inicia observador de mutações com debounce para limpar cursores travados e scrims espúrios.
         * @param {Document} documento
         */
        #iniciarObservador(documento) {
            if (typeof MutationObserver === 'undefined') return;
            const alvo = documento.body || documento.documentElement;
            if (!alvo) return;

            this.#observador = new MutationObserver(() => {
                if (!this.#ativo || !this.#inicializado) return;
                if (this.#debounceTimer) return;
                this.#debounceTimer = setTimeout(() => {
                    this.#debounceTimer = null;
                    if (!this.#inicializado || !this.#ativo) return;
                    this.desbloquearInterface(documento);
                }, 150);
            });

            try {
                this.#observador.observe(alvo, {
                    attributes: true,
                    attributeFilter: ['style', 'class'],
                    childList: false,
                    subtree: false
                });
            } catch (_) {
                // Modo defensivo contra ambientes restritos
            }
        }

        /**
         * Desbloqueia cursor e overlays transientes mantendo estritamente travas de operações em lote.
         * @param {Document} [doc]
         * @returns {boolean}
         */
        desbloquearInterface(doc) {
            const documento = doc || this.#documentoAssociado || (typeof document !== 'undefined' ? document : null);
            if (!documento) return false;

            /* Fast-path O(1): evita querySelector custoso em toda a árvore se nenhum elemento raiz estiver com cursor wait */
            try {
                const elHtml = documento.documentElement;
                const elBody = documento.body;
                const htmlWait = Boolean(elHtml && elHtml.style && elHtml.style.cursor === 'wait');
                const bodyWait = Boolean(elBody && elBody.style && elBody.style.cursor === 'wait');
                if (!htmlWait && !bodyWait) {
                    return false;
                }

                /* REGRA 2: Se houver indicador de lote ou barra de progresso ativa, não intervém */
                if (this.possuiOperacaoLoteEmAndamento(documento)) {
                    return false;
                }

                /* REGRA 5: Destravamento do cursor de espera órfão no html e body */
                if (htmlWait) {
                    elHtml.style.cursor = 'auto';
                }
                if (bodyWait) {
                    elBody.style.cursor = 'auto';
                }
            } catch (_) {
                return false;
            }

            return true;
        }

        /**
         * Verifica se existe processo em lote, barra de progresso ou diálogo decisório ativo.
         * @param {Document} documento
         * @returns {boolean}
         */
        possuiOperacaoLoteEmAndamento(documento) {
            if (!documento) return false;

            try {
                /* Containers de lote no PJe, eproc e tribunais */
                const seletorLote = [
                    '#mpProgressoContainer:not([style*="display: none"])',
                    '#mpProgresso:not([style*="display: none"])',
                    '[id*="mpProgresso" i]:not(.rich-mpnl-mask-div):not([style*="display: none"])',
                    '[role="progressbar"]',
                    '.progress-bar',
                    'mat-progress-bar',
                    'p-progressbar',
                    '.rich-progress-bar',
                    '#divAvisoAssinatura:not([style*="display: none"])',
                    '#divInfraAreaProcessamento:not([style*="display: none"])'
                ].join(',');

                const elLote = documento.querySelector(seletorLote);
                return Boolean(elLote);
            } catch (_) {
                return false;
            }
        }

        /* Getter TURBO_CSS: retorna o valor atual de turbo css */
        static get TURBO_CSS() {
            return obterCssEmCacheSincrono('pje-anti-ampulheta.css') || obterCssEmCacheSincrono('generico-anti-ampulheta.css');
        }

        /* Obter Turbo CSS no escopo do modulo */
        obterTurboCSS(nomeArquivo = 'pje-anti-ampulheta.css') {
            return obterCssEmCacheSincrono(nomeArquivo);
        }

        /**
         * Garante que o observador de blindagem monitore a remoção acidental de #pje-turbo-lock.
         * @param {Document} [doc]
         */
        garantirObservadorBlindagem(doc) {
            const documento = doc || this.#documentoAssociado || (typeof document !== 'undefined' ? document : null);
            if (this.#observadorBlindagem || typeof MutationObserver === 'undefined' || !documento) return false;
            try {
                const alvo = documento.head || documento.documentElement;
                if (!alvo) return false;
                this.#observadorBlindagem = new MutationObserver(() => {
                    if (this.#ativo && !documento.getElementById('pje-turbo-lock')) {
                        this.#cssBlindado = false;
                        this.blindarCSS(documento);
                    }
                });
                this.#observadorBlindagem.observe(alvo, { childList: true });
                return true;
            } catch (_) {
                return false;
            }
        }

        /**
         * Injeta ou remove de forma atômica o estilo consolidado #pje-turbo-lock (ARQ-03 / Seção 6.102).
         * @param {Document} [doc]
         */
        blindarCSS(doc) {
            try {
                const MotorNnn = (typeof self !== 'undefined' && self.JusGovMotorCssNNN) || (typeof window !== 'undefined' && window.JusGovMotorCssNNN);
                if (typeof MotorNnn === 'function' && this.#ativo) {
                    const instNnn = new MotorNnn();
                    const urlNnn = (typeof location !== 'undefined' && location.href) ? location.href : '';
                    instNnn.carregarConfigStorage().then((cfgNnn) => instNnn.aplicarNoDocumento(doc, urlNnn, cfgNnn)).catch(() => { });
                }
            } catch (_) { }
            const documento = doc || this.#documentoAssociado || (typeof document !== 'undefined' ? document : null);
            if (documento && this.#ehDocumentoEditorRicoIsolado(documento)) {
                const elCke = documento.getElementById ? documento.getElementById('pje-turbo-lock') : null;
                if (elCke && typeof elCke.remove === 'function') elCke.remove();
                this.#cssBlindado = false;
                return false;
            }
            if (this.#ativo === false) {
                const el = documento ? documento.getElementById('pje-turbo-lock') : null;
                if (el) el.remove();
                this.#cssBlindado = false;
                if (this.#observadorBlindagem) {
                    try { this.#observadorBlindagem.disconnect(); } catch (_) { }
                    this.#observadorBlindagem = null;
                }
                return false;
            }

            if (!documento) return false;

            const tagExistente = documento.getElementById('pje-turbo-lock');
            if (tagExistente && tagExistente.isConnected) {
                this.#cssBlindado = true;
                this.garantirObservadorBlindagem(documento);
                return true;
            }
            /* Caso o marcador #pje-turbo-lock nao esteja no DOM, reseta a trava em RAM para forcar reinjecao */
            this.#cssBlindado = false;

            let dominio = '';
            let urlCompleta = '';
            try {
                const win = documento.defaultView || (typeof window !== 'undefined' ? window : null);
                dominio = (win && win.location && win.location.hostname) ? win.location.hostname.toLowerCase() : '';
                urlCompleta = (win && win.location && win.location.href) ? win.location.href.toLowerCase() : '';
                if ((!dominio || urlCompleta === 'about:blank') && win && win.top && win.top !== win) {
                    dominio = (win.top.location && win.top.location.hostname) ? win.top.location.hostname.toLowerCase() : dominio;
                    urlCompleta = (win.top.location && win.top.location.href) ? win.top.location.href.toLowerCase() : urlCompleta;
                }
            } catch (_) { }

            let sistemaIdentificado = null;
            const textoAlvo = `${dominio} ${urlCompleta}`;
            for (const sis of obterMatrizSistemasJudiciais()) {
                if (sis.padrao.test(textoAlvo)) {
                    sistemaIdentificado = sis;
                    break;
                }
            }

            const domCfg = (typeof JusGovCfgDefaults !== 'undefined' && typeof JusGovCfgDefaults.obterDominiosJusGov === 'function')
                ? JusGovCfgDefaults.obterDominiosJusGov()
                : ((typeof self !== 'undefined' && self.__JUSGOV_REGRAS_SISTEMA_JSON__ && self.__JUSGOV_REGRAS_SISTEMA_JSON__.dominiosJusGov)
                    ? self.__JUSGOV_REGRAS_SISTEMA_JSON__.dominiosJusGov
                    : null);
            const sufixosJudiciais = (domCfg && Array.isArray(domCfg.sufixosHost)) ? domCfg.sufixosHost : [];
            let ehPJeOuTribunal = Boolean(sistemaIdentificado) ||
                sufixosJudiciais.some((suf) => suf && dominio.endsWith(String(suf).toLowerCase())) ||
                (typeof window !== 'undefined' && window.__JUSGOV_TESTE_BLINDAR_CSS__ === true);

            if (!ehPJeOuTribunal && typeof window !== 'undefined' && window.self !== window.top && this.#ativo) {
                ehPJeOuTribunal = true;
            }

            if (!ehPJeOuTribunal) return false;

            const arquivoCssAlvo = sistemaIdentificado ? sistemaIdentificado.css : 'generico-anti-ampulheta.css';
            const conteudoCss = obterCssEmCacheSincrono(arquivoCssAlvo);

            if (!conteudoCss) {
                /* Carrega assincronamente o arquivo .css correspondente via Background SW e reinjeta assim que disponivel */
                carregarCssDeArquivo(arquivoCssAlvo).then((cssCarregado) => {
                    if (cssCarregado && this.#ativo) {
                        this.blindarCSS(documento);
                    }
                }).catch(() => { });
                return false;
            }

            /* Injeção estrita de folha única por aba (remove duplicatas residuais) */
            const tagsExtras = documento.querySelectorAll('style#pje-turbo-lock');
            for (let i = 1; i < tagsExtras.length; i++) {
                try { tagsExtras[i].remove(); } catch (_) { }
            }

            const style = tagExistente || documento.createElement('style');
            style.id = 'pje-turbo-lock';
            style.setAttribute('data-jusgov-ignore', 'true');
            style.setAttribute('data-sistema-judicial', sistemaIdentificado ? sistemaIdentificado.nome : 'Judicial');
            style.setAttribute('data-css-alvo', arquivoCssAlvo);
            style.textContent = conteudoCss;

            const alvo = documento.head || documento.documentElement;
            if (alvo) {
                if (!style.isConnected) {
                    alvo.appendChild(style);
                }
                this.#cssBlindado = true;
                this.garantirObservadorBlindagem(documento);
                this.aplicarRegrasBloqueioDinamicas(documento);
                return true;
            }
            return false;
        }

        /* FEAT-123 (Seção 6.309): Motor dinâmico de elementos tipo 'bloqueio' via JSON editável */
        #correspondeUrlBloqueio(urlAtual, listaPadroes) {
            if (!Array.isArray(listaPadroes) || listaPadroes.length === 0) return true;
            const url = String(urlAtual || '').toLowerCase();
            for (let i = 0; i < listaPadroes.length; i++) {
                const padrao = String(listaPadroes[i] || '').trim().toLowerCase();
                if (!padrao || padrao === '*' || padrao === '*://*/*') return true;
                try {
                    /* NAV-09: Prioriza URLPattern nativo via BaseModulo.testarUrlNativo antes do fallback RegExp */
                    if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.testarUrlNativo === 'function' && JusGovBaseModulo.testarUrlNativo(url, padrao)) return true;
                    const rxStr = '^' + padrao.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$';
                    if (new RegExp(rxStr, 'i').test(url)) return true;
                    if (!padrao.includes('://') && url.includes(padrao.replace(/\*/g, ''))) return true;
                } catch (_) {
                    if (url.includes(padrao.replace(/\*/g, ''))) return true;
                }
            }
            return false;
        }

        /* Rotina auxiliar: recarregar regras bloqueio */
        async recarregarRegrasBloqueio(doc) {
            const documento = doc || this.#documentoAssociado || (typeof document !== 'undefined' ? document : null);
            try {
                if (!this.#catalogoBloqueios) {
                    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                        const resp = await new Promise((resolve) => {
                            try {
                                ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('estilos', { acao: 'OBTER_JSON_ESTATICO', arquivo: 'catalogo-elementos-sistemas.json' }, (r) => {
                                    if (chrome.runtime && chrome.runtime.lastError) { resolve(null); return; }
                                    resolve(r && r.ok ? r.dados : null);
                                });
                            } catch (_) { resolve(null); }
                        });
                        if (resp && Array.isArray(resp.elementos)) this.#catalogoBloqueios = resp;
                    }
                    if (!this.#catalogoBloqueios && typeof fetch === 'function' && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
                        const rFetch = await fetch(chrome.runtime.getURL('src/cfg/catalogo-elementos-sistemas.json')).catch(() => null);
                        if (rFetch && rFetch.ok) { const tx = await rFetch.text().catch(() => ''); const lm = tx.replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim(); try { this.#catalogoBloqueios = lm ? JSON.parse(lm) : null; } catch (_) { this.#catalogoBloqueios = null; } }
                    }
                }
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
                    await new Promise((resolve) => {
                        chrome.storage.sync.get(['regrasMapeamentoElementos', 'regrasBloqueioEstados'], (dados) => {
                            if (chrome.runtime && chrome.runtime.lastError) { resolve(); return; }
                            const listaUsr = Array.isArray(dados && dados.regrasMapeamentoElementos) ? dados.regrasMapeamentoElementos : [];
                            this.#regrasUsuarioBloqueio = listaUsr.filter((r) => r && r.tipo === 'bloqueio');
                            this.#estadosBloqueioCatalogo = (dados && dados.regrasBloqueioEstados && typeof dados.regrasBloqueioEstados === 'object')
                                ? dados.regrasBloqueioEstados
                                : {};
                            resolve();
                        });
                    });
                }
            } catch (_) { }
            if (documento) this.aplicarRegrasBloqueioDinamicas(documento);
            return true;
        }

        /* Aplicar Regras Bloqueio Dinamicas mantendo consistencia do estado */
        aplicarRegrasBloqueioDinamicas(doc) {
            /* AUD-25: Registra atividade real no catalogo global BaseModulo (indicador nao-idle) */
            if (typeof this.registrarTrabalho === 'function') this.registrarTrabalho('bloquear_ampulhetas');
            else if (typeof self !== 'undefined' && self.JusGovBaseModulo && typeof self.JusGovBaseModulo.registrarTrabalhoModulo === 'function') self.JusGovBaseModulo.registrarTrabalhoModulo('mod_anti_ampulheta', 'bloquear_ampulhetas');
            const documento = doc || this.#documentoAssociado || (typeof document !== 'undefined' ? document : null);
            if (!documento || this.#ehDocumentoEditorRicoIsolado(documento)) return false;
            if (!this.#listenersBloqueioRegistrados && typeof chrome !== 'undefined') {
                this.#listenersBloqueioRegistrados = true;
                try {
                    if (chrome.storage && chrome.storage.onChanged) {
                        chrome.storage.onChanged.addListener((changes, area) => {
                            if (area === 'sync' && (changes.regrasMapeamentoElementos || changes.regrasBloqueioEstados)) {
                                this.recarregarRegrasBloqueio(documento);
                            }
                        });
                    }
                    if (chrome.runtime && chrome.runtime.onMessage) {
                        chrome.runtime.onMessage.addListener((msg) => {
                            if (msg && (msg.acao === 'regrasMapeamentoAtualizadas' || msg.acao === 'regrasBloqueioAtualizadas')) {
                                this.recarregarRegrasBloqueio(documento);
                            }
                        });
                    }
                } catch (_) { }
                this.recarregarRegrasBloqueio(documento);
            }
            if (!this.#ativo) {
                const stAnt = documento.getElementById('jusgov-bloqueios-json');
                if (stAnt) stAnt.remove();
                return false;
            }
            let urlAtual = '';
            try {
                const w = documento.defaultView || (typeof window !== 'undefined' ? window : null);
                urlAtual = (w && w.location && w.location.href) ? w.location.href : '';
                if ((!urlAtual || urlAtual === 'about:blank') && w && w.top && w.top !== w && w.top.location) {
                    urlAtual = w.top.location.href || urlAtual;
                }
            } catch (_) { }

            const regrasCat = (this.#catalogoBloqueios && Array.isArray(this.#catalogoBloqueios.elementos))
                ? this.#catalogoBloqueios.elementos.filter((r) => r && r.tipo === 'bloqueio').map((r) => ({
                    ...r,
                    ativo: (this.#estadosBloqueioCatalogo && Object.prototype.hasOwnProperty.call(this.#estadosBloqueioCatalogo, r.id))
                        ? Boolean(this.#estadosBloqueioCatalogo[r.id])
                        : (r.ativo !== false)
                }))
                : [];
            const todasRegras = [...regrasCat, ...this.#regrasUsuarioBloqueio];
            const seletoresCss = [];
            const expressoesXpath = [];
            todasRegras.forEach((r) => {
                if (!r || r.ativo === false || !r.expressao) return;
                const urls = Array.isArray(r.urlsAplicaveis) ? r.urlsAplicaveis : (r.urlAplicavel ? [r.urlAplicavel] : ['*']);
                if (!this.#correspondeUrlBloqueio(urlAtual, urls)) return;
                const expr = String(r.expressao).trim();
                if (!expr) return;
                const ehXpath = String(r.tipoSeletor || '').toUpperCase().includes('XPATH') || expr.startsWith('/') || expr.startsWith('(');
                if (ehXpath) expressoesXpath.push(expr);
                else seletoresCss.push(expr);
            });

            const alvoHead = documento.head || documento.documentElement;
            let stJson = documento.getElementById('jusgov-bloqueios-json');
            if (seletoresCss.length > 0 && alvoHead) {
                const cssBloqJson = seletoresCss.map((sel) => `${sel} { pointer-events: none !important; cursor: auto !important; opacity: 0.01 !important; z-index: -99999 !important; }`).join('\n');
                let aplicouSheetBloq = false;
                try {
                    const CtorSheet = (documento.defaultView && documento.defaultView.CSSStyleSheet) || (typeof CSSStyleSheet === 'function' ? CSSStyleSheet : null);
                    if (typeof CtorSheet === 'function' && Array.isArray(documento.adoptedStyleSheets)) {
                        let folhaDoc = this.#folhasBloqueiosPorDoc.get(documento);
                        if (!folhaDoc) {
                            folhaDoc = new CtorSheet();
                            this.#folhasBloqueiosPorDoc.set(documento, folhaDoc);
                        }
                        folhaDoc.replaceSync(cssBloqJson);
                        if (!documento.adoptedStyleSheets.includes(folhaDoc)) {
                            documento.adoptedStyleSheets = [...documento.adoptedStyleSheets, folhaDoc];
                        }
                        if (stJson) stJson.remove();
                        aplicouSheetBloq = true;
                    }
                } catch (_) { aplicouSheetBloq = false; }
                if (!aplicouSheetBloq) {
                    if (!stJson) {
                        stJson = documento.createElement('style');
                        stJson.id = 'jusgov-bloqueios-json';
                        stJson.setAttribute('data-jusgov-ignore', 'true');
                        alvoHead.appendChild(stJson);
                    }
                    stJson.textContent = cssBloqJson;
                }
            } else {
                try {
                    const folhaRem = this.#folhasBloqueiosPorDoc.get(documento);
                    if (folhaRem && Array.isArray(documento.adoptedStyleSheets)) {
                        documento.adoptedStyleSheets = documento.adoptedStyleSheets.filter((s) => s !== folhaRem);
                    }
                } catch (_) { }
                if (stJson) stJson.remove();
            }

            if (expressoesXpath.length > 0 && typeof documento.evaluate === 'function' && !this.possuiOperacaoLoteEmAndamento(documento)) {
                expressoesXpath.forEach((xp) => {
                    try {
                        const snap = documento.evaluate(xp, documento, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                        for (let i = 0; i < (snap ? snap.snapshotLength : 0); i++) {
                            const no = snap.snapshotItem(i);
                            if (no && no.style) {
                                no.style.setProperty('pointer-events', 'none', 'important');
                                no.style.setProperty('opacity', '0.01', 'important');
                                no.style.setProperty('z-index', '-99999', 'important');
                            }
                        }
                    } catch (_) { }
                });
            }
            return true;
        }

        /**
         * Ativa ou desativa dinamicamente a blindagem de ampulhetas no documento.
         * @param {boolean} ativo
         * @param {Document} [doc]
         */
        definirAtivoAmpuletas(ativo, doc) {
            this.#ativo = Boolean(ativo);
            return this.blindarCSS(doc);
        }

        /**
         * Sincroniza parâmetros de configuração dinamicamente.
         * @param {Object} cfg
         */
        atualizarConfiguracoes(cfg = {}) {
            if (cfg.estadoAmpuletas !== undefined) {
                this.definirAtivoAmpuletas(Boolean(cfg.estadoAmpuletas));
            } else if (cfg.ativo !== undefined) {
                this.definirAtivoAmpuletas(Boolean(cfg.ativo));
            }

            if (Array.isArray(cfg.urlsAmpuletas)) {
                this.urls = cfg.urlsAmpuletas;
            } else if (Array.isArray(cfg.urls)) {
                this.urls = cfg.urls;
            }
        }

        /**
         * Destrói observadores e listeners associados ao documento.
         */
        destruir() {
            if (this.#debounceTimer) {
                try {
                    clearTimeout(this.#debounceTimer);
                } catch (_) { }
                this.#debounceTimer = null;
            }

            if (this.#abortController) {
                try {
                    this.#abortController.abort();
                } catch (_) { }
                this.#abortController = null;
            }

            if (this.#observador) {
                try {
                    this.#observador.disconnect();
                } catch (_) { }
                this.#observador = null;
            }

            if (this.#observadorBlindagem) {
                try {
                    this.#observadorBlindagem.disconnect();
                } catch (_) { }
                this.#observadorBlindagem = null;
            }

            this.#documentoAssociado = null;
            this.#inicializado = false;
        }
    }

    Object.freeze(ModuloAntiAmpulheta.prototype);

    /* Instanciação autônoma da blindagem global para o contexto do navegador (ARQ-03) */
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        try {
            const instGlobal = new ModuloAntiAmpulheta({ ativo: true });
            window.JusGovInstanciaAntiAmpulheta = instGlobal;
            instGlobal.blindarCSS(document);
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => instGlobal.blindarCSS(document), { once: true });
            }
            document.addEventListener('readystatechange', () => {
                if (document.readyState === 'complete' && !document.getElementById('pje-turbo-lock')) {
                    instGlobal.blindarCSS(document);
                }
            });
            window.addEventListener('load', () => {
        instGlobal.blindarCSS(document);
        /* Oculta obrigatoriamente spinners loaderWrapper residuais apos o carregamento da pagina */
        setTimeout(() => {
            try {
                const seletoresLoaders = 'div.loaderWrapper.ng-star-inserted, #divProcessosTarefa > spinner > div.loaderWrapper, #conteudoTarefa > spinner > div.loaderWrapper';
                document.querySelectorAll(seletoresLoaders).forEach((el) => {
                    if (!el || !el.style) return;
                    el.classList.add('jusgov-loader-oculto-pos-carga');
                    el.style.setProperty('display', 'none', 'important');
                    el.style.setProperty('pointer-events', 'none', 'important');
                });
            } catch (_) { }
        }, 2200);
    }, { once: true });
        } catch (_) { }
    }

    return Object.freeze(ModuloAntiAmpulheta);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "mod_anti_ampulheta";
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
            origem: "src/mod-anti-ampulheta/mod-anti-ampulheta.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
