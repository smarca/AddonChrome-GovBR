/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Estilos e Temas
- Origem: src/mod/mod-estilos-temas.js
- Hash: 1e3159b0e8ddf6aa0e6220423b885fa3
- Sign: 061e70f16cb844e14b0651dffaf40402cec62573460b3edb1e7e9b104b22c44a
- ============================================================================ */

/*
 * MÓDULO: Motor Unificado de Estilos Reutilizáveis e Temas Personalizados
 *
 * @MAPA-IA:
 * - Arquivo: src/mod/mod-estilos-temas.js
 * - Classe Exportada: ModEstilosTemas (self.JusGovModEstilosTemas) extends BaseModulo
 * - Métodos Públicos: inicializar(doc), destruir(), definirAtivo(ativo, doc),
 *   carregarCatalogoJson(), carregarEstadoCompleto(), salvarEstadoUsuario(novoEstado),
 *   restaurarPadroesFabrica(), obterEstadoConsolidadoSincrono(),
 *   obterTemasAplicaveisParaUrl(url), urlCorrespondePadroes(urlAtual, listaPadroes),
 *   possuiOperacaoLoteEmAndamento(doc), aplicarNoDocumento(doc, urlOpcional),
 *   static obterListaEstilosSincrono(), static get NULL_OBJECTS
 * - Dependências: src/cfg/estilos-temas.json (dados puros), src/lib-seletor/ (XPath cross-frame)
 * - Regras / Seções: ENG-00 (POO extends BaseModulo), ENG-01 (Null Object),
 *   ENG-02 (Módulo simples em arquivo único src/mod/), ENG-06 (Zero CSS/dados hardcoded no JS)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovModEstilosTemas = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'ModEstilosTemas'; }
            inicializar() { return true; }
        /* Executa rotina operacional: destruir */
        destruir() { return true; }
        };

    const CHAVE_STORAGE_LOCAL = 'estilosTemasPersonalizados';
    const ID_STYLE_DOM = 'jusgov-estilos-temas-css';
    const ATTR_XPATH_INLINE = 'data-jusgov-estilo-tema-prev';

    const NULL_ESTILOS_TEMAS = Object.freeze({
        /* Getter ativo: retorna o valor atual de ativo */
        get ativo() { return false; },
        /* Setter ativo: atualiza o estado de ativo */
        set ativo(_) { },
        inicializar: () => false,
        destruir: () => false,
        definirAtivo: () => false,
        carregarCatalogoJson: async () => ({ estilosPadrao: [], temasPadrao: [], seletoresProtecaoLote: [] }),
        carregarEstadoCompleto: async () => ({ estilos: [], temas: [], seletoresProtecaoLote: [] }),
        salvarEstadoUsuario: async () => false,
        restaurarPadroesFabrica: async () => false,
        obterEstadoConsolidadoSincrono: () => ({ estilos: [], temas: [], seletoresProtecaoLote: [] }),
        obterTemasAplicaveisParaUrl: () => ({ totalTemas: 0, compativeis: [], aplicaveis: [] }),
        urlCorrespondePadroes: () => false,
        possuiOperacaoLoteEmAndamento: () => false,
        aplicarNoDocumento: () => false,
        obterRelatorioClassesEObjetosAfetados: () => ({ classesModificadoras: [], objetosAfetados: [] })
    });

    let _cacheCatalogoJson = null;
    let _promessaCatalogoJson = null;
    let _cacheEstadoUsuario = null;
    let _cacheRegrasMapeamento = [];

    /* Rotina auxiliar: clonar profundo */
    function clonarProfundo(obj) {
        try {
            return obj ? ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : structuredClone)(obj) : null;
        } catch (_) {
            return null;
        }
    }

    /* Obter Preload Catalogo no escopo do modulo */
    function obterPreloadCatalogo() {
        try {
            const g = (typeof globalThis !== 'undefined') ? globalThis : raiz;
            if (g && g.__JUSGOV_ESTILOS_TEMAS_JSON__ && typeof g.__JUSGOV_ESTILOS_TEMAS_JSON__ === 'object') {
                return g.__JUSGOV_ESTILOS_TEMAS_JSON__;
            }
        } catch (_) { }
        return null;
    }

    /* Classe ModEstilosTemas: encapsula a logica e o estado de mod estilos temas */
    class ModEstilosTemas extends Base {
        #ativo = true;
        #inicializado = false;
        #documentoAssociado = null;
        #listenersRegistrados = false;
        #observadorHead = null;
        #limparOuvintesSpa = null;
        /* AUD-20: Mapa fraco de CSSStyleSheet por Document (suporte seguro a multiplos documentos/iframes) */
        #folhasAdotadasPorDoc = new WeakMap();
        #ultimoCssAplicado = '';
        #possuiEstiloNaUrlAtual = false;

        constructor(opcoes = {}) {
            super('ModEstilosTemas');
            if (opcoes && opcoes.ativo !== undefined) {
                this.#ativo = Boolean(opcoes.ativo);
            }
        }

        /* Getter NULL_OBJECTS: retorna o valor atual de null objects */
        static get NULL_OBJECTS() {
            return Object.freeze({ NULL_ESTILOS_TEMAS });
        }

        /* Obter Lista Estilos Sincrono no escopo do modulo */
        static obterListaEstilosSincrono() {
            const cat = _cacheCatalogoJson || obterPreloadCatalogo();
            const base = (cat && Array.isArray(cat.estilosPadrao)) ? cat.estilosPadrao : [];
            const extras = (_cacheEstadoUsuario && Array.isArray(_cacheEstadoUsuario.estilosCustomizados))
                ? _cacheEstadoUsuario.estilosCustomizados
                : [];
            const overrides = (_cacheEstadoUsuario && _cacheEstadoUsuario.estilosOverrides && typeof _cacheEstadoUsuario.estilosOverrides === 'object')
                ? _cacheEstadoUsuario.estilosOverrides
                : {};
            const lista = base.map((e) => (overrides[e.id] ? Object.assign({}, e, overrides[e.id]) : e));
            extras.forEach((ex) => {
                if (ex && ex.id && !lista.some((i) => i.id === ex.id)) lista.push(ex);
            });
            return lista;
        }

        /* Getter ativo: retorna o valor atual de ativo */
        get ativo() {
            return this.#ativo;
        }

        /* Setter ativo: atualiza o estado de ativo */
        set ativo(v) {
            this.#ativo = Boolean(v);
            if (!this.#ativo && this.#documentoAssociado) {
                this.#removerEstilosDoDocumento(this.#documentoAssociado);
            }
        }

        /* Rotina auxiliar: normalizar padrao url */
        normalizarPadraoUrl(padraoBruto) {
            const p = String(padraoBruto || '').trim();
            if (!p || p === '*' || p === '<all_urls>' || p === '*://*/*') return '*';
            if (p.startsWith('//')) return p;
            if (/^\*:\/\//i.test(p)) return '//' + p.slice(4);
            if (/^https?:\/\//i.test(p)) return p;
            if (p.startsWith('/')) return p;
            return '//' + p;
        }

        /* Rotina auxiliar: url corresponde padroes */
        urlCorrespondePadroes(urlAtual, listaPadroes) {
            if (!Array.isArray(listaPadroes) || listaPadroes.length === 0) return true;
            const urlBruta = String(urlAtual || '').trim();
            if (!urlBruta) return false;
            const urlLow = urlBruta.toLowerCase();
            const semProto = urlLow.replace(/^[a-z]+:\/\//i, '//');
            let caminhoLocal = '';
            try {
                const uObj = new URL(urlBruta);
                caminhoLocal = (uObj.pathname + uObj.search + uObj.hash).toLowerCase();
            } catch (_) { }

            for (let i = 0; i < listaPadroes.length; i++) {
                const pNorm = this.normalizarPadraoUrl(listaPadroes[i]).toLowerCase();
                if (pNorm === '*') return true;
                try {
                    if (pNorm.startsWith('//')) {
                        const padraoFinal = pNorm.includes('/', 2) ? pNorm : (pNorm + '/*');
                        const rxStr = '^' + padraoFinal.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$';
                        if (new RegExp(rxStr, 'i').test(semProto)) return true;
                    } else if (pNorm.startsWith('/') && caminhoLocal) {
                        const rxCam = '^' + pNorm.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
                        if (new RegExp(rxCam, 'i').test(caminhoLocal)) return true;
                    } else {
                        const rxFull = '^' + pNorm.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$';
                        if (new RegExp(rxFull, 'i').test(urlLow)) return true;
                    }
                } catch (_) {
                    const token = pNorm.replace(/^\/\//, '').replace(/\*/g, '');
                    if (token && urlLow.includes(token)) return true;
                }
            }
            return false;
        }

        /* Rotina auxiliar: carregar catalogo json */
        async carregarCatalogoJson() {
            if (_cacheCatalogoJson) return _cacheCatalogoJson;
            const preload = obterPreloadCatalogo();
            if (preload) {
                _cacheCatalogoJson = preload;
                return _cacheCatalogoJson;
            }
            if (_promessaCatalogoJson) return _promessaCatalogoJson;

            _promessaCatalogoJson = (async () => {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try {
                        const viaIpc = await new Promise((resolve) => {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('estilos', { acao: 'OBTER_JSON_ESTATICO', arquivo: 'estilos-temas.json' }, (r) => {
                                if (chrome.runtime && chrome.runtime.lastError) { resolve(null); return; }
                                resolve(r && r.ok ? r.dados : null);
                            });
                        });
                        if (viaIpc && typeof viaIpc === 'object') {
                            _cacheCatalogoJson = viaIpc;
                            return viaIpc;
                        }
                    } catch (_) { }
                }
                if (typeof fetch === 'function') {
                    try {
                        const urlJson = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
                            ? chrome.runtime.getURL('src/cfg/estilos-temas.json')
                            : '../cfg/estilos-temas.json';
                        const resp = await fetch(urlJson);
                        if (resp && resp.ok) {
                            const txtJsonEst = await resp.text(); const limpoJsonEst = txtJsonEst.replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim(); const dados = limpoJsonEst ? JSON.parse(limpoJsonEst) : null;
                            if (dados && typeof dados === 'object') {
                                _cacheCatalogoJson = dados;
                                return dados;
                            }
                        }
                    } catch (_) { }
                }
                return { estilosPadrao: [], temasPadrao: [], seletoresProtecaoLote: [] };
            })();

            try {
                return await _promessaCatalogoJson;
            } finally {
                _promessaCatalogoJson = null;
            }
        }

        /* Rotina auxiliar: carregar estado completo */
        async carregarEstadoCompleto() {
            const cat = await this.carregarCatalogoJson();
            if (typeof chrome !== 'undefined' && chrome.storage) {
                if (chrome.storage.local && typeof chrome.storage.local.get === 'function') {
                    await new Promise((resolve) => {
                        chrome.storage.local.get([CHAVE_STORAGE_LOCAL], (res) => {
                            if (chrome.runtime && chrome.runtime.lastError) { resolve(); return; }
                            _cacheEstadoUsuario = (res && res[CHAVE_STORAGE_LOCAL] && typeof res[CHAVE_STORAGE_LOCAL] === 'object')
                                ? clonarProfundo(res[CHAVE_STORAGE_LOCAL])
                                : null;
                            resolve();
                        });
                    });
                }
                if (chrome.storage.sync && typeof chrome.storage.sync.get === 'function') {
                    await new Promise((resolve) => {
                        chrome.storage.sync.get(['regrasMapeamentoElementos', 'ativoAmpuletas'], (res) => {
                            if (chrome.runtime && chrome.runtime.lastError) { resolve(); return; }
                            if (res && Array.isArray(res.regrasMapeamentoElementos)) {
                                _cacheRegrasMapeamento = res.regrasMapeamentoElementos;
                            }
                            if (res && res.ativoAmpuletas !== undefined) {
                                this.#ativo = (res.ativoAmpuletas !== false);
                            }
                            resolve();
                        });
                    });
                }
            }
            return this.obterEstadoConsolidadoSincrono(cat);
        }

        /* Obter Estado Consolidado Sincrono no escopo do modulo */
        obterEstadoConsolidadoSincrono(catOpcional = null) {
            const cat = catOpcional || _cacheCatalogoJson || obterPreloadCatalogo() || { estilosPadrao: [], temasPadrao: [], seletoresProtecaoLote: [] };
            const estilosPadrao = Array.isArray(cat.estilosPadrao) ? clonarProfundo(cat.estilosPadrao) : [];
            const temasPadrao = Array.isArray(cat.temasPadrao) ? clonarProfundo(cat.temasPadrao) : [];
            const seletoresProtecaoLote = Array.isArray(cat.seletoresProtecaoLote) ? [...cat.seletoresProtecaoLote] : [];

            const usr = _cacheEstadoUsuario || {};
            const overrides = (usr.estilosOverrides && typeof usr.estilosOverrides === 'object') ? usr.estilosOverrides : {};
            const customEstilos = Array.isArray(usr.estilosCustomizados) ? clonarProfundo(usr.estilosCustomizados) : [];

            const estilos = estilosPadrao.map((e) => (overrides[e.id] ? Object.assign({}, e, overrides[e.id], { padrao: true }) : Object.assign({}, e, { padrao: true })));
            customEstilos.forEach((ce) => {
                if (ce && ce.id && !estilos.some((x) => x.id === ce.id)) {
                    estilos.push(Object.assign({}, ce, { padrao: false }));
                }
            });

            const mapaEstilos = {};
            estilos.forEach((e) => { if (e && e.id) mapaEstilos[e.id] = e; });

            const temas = Array.isArray(usr.temas) ? clonarProfundo(usr.temas) : temasPadrao;
            return {
                estilos,
                mapaEstilos,
                temas: Array.isArray(temas) ? temas : [],
                seletoresProtecaoLote,
                regrasMapeamento: Array.isArray(_cacheRegrasMapeamento) ? _cacheRegrasMapeamento : []
            };
        }

        /* Salvar Estado Usuario mantendo consistencia do estado */
        async salvarEstadoUsuario(novoEstado = {}) {
            const cat = await this.carregarCatalogoJson();
            const idsPadrao = new Set((Array.isArray(cat.estilosPadrao) ? cat.estilosPadrao : []).map((e) => e.id));
            const estilosOverrides = {};
            const estilosCustomizados = [];

            if (Array.isArray(novoEstado.estilos)) {
                novoEstado.estilos.forEach((est) => {
                    if (!est || !est.id) return;
                    if (idsPadrao.has(est.id)) {
                        estilosOverrides[est.id] = {
                            nome: String(est.nome || '').trim(),
                            descricao: String(est.descricao || '').trim(),
                            declaracoesCss: String(est.declaracoesCss || '').trim()
                        };
                    } else {
                        estilosCustomizados.push({
                            id: String(est.id),
                            nome: String(est.nome || 'Estilo Personalizado').trim(),
                            categoria: String(est.categoria || 'custom'),
                            descricao: String(est.descricao || '').trim(),
                            declaracoesCss: String(est.declaracoesCss || '').trim()
                        });
                    }
                });
            }

            const payload = {
                estilosOverrides,
                estilosCustomizados,
                temas: Array.isArray(novoEstado.temas) ? clonarProfundo(novoEstado.temas) : []
            };
            _cacheEstadoUsuario = payload;

            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                await new Promise((resolve) => {
                    chrome.storage.local.set({ [CHAVE_STORAGE_LOCAL]: payload }, () => {
                        if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('estilos', { acao: 'estilosTemasAtualizados' }).catch(() => { });
                        }
                        resolve();
                    });
                });
            }
            if (this.#documentoAssociado) {
                this.aplicarNoDocumento(this.#documentoAssociado);
            }
            return true;
        }

        /* Rotina auxiliar: restaurar padroes fabrica */
        async restaurarPadroesFabrica() {
            _cacheEstadoUsuario = null;
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                await new Promise((resolve) => {
                    chrome.storage.local.remove([CHAVE_STORAGE_LOCAL], () => {
                        if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('estilos', { acao: 'estilosTemasAtualizados' }).catch(() => { });
                        }
                        resolve();
                    });
                });
            }
            if (this.#documentoAssociado) {
                this.aplicarNoDocumento(this.#documentoAssociado);
            }
            return true;
        }

        /* Obter Temas Aplicaveis Para Url no escopo do modulo */
        obterTemasAplicaveisParaUrl(urlAtual) {
            const est = this.obterEstadoConsolidadoSincrono();
            const achatarTemas = (lista, urlsPai = null) => {
                const saida = [];
                (Array.isArray(lista) ? lista : []).forEach((t) => {
                    if (!t) return;
                    const urlsProprias = Array.isArray(t.urlsAplicaveis) && t.urlsAplicaveis.length > 0 ? t.urlsAplicaveis : urlsPai;
                    const filhos = Array.isArray(t.subgrupos) ? t.subgrupos : (Array.isArray(t.filhos) ? t.filhos : []);
                    if (Array.isArray(t.regras) && t.regras.length > 0) saida.push({ ...t, urlsAplicaveis: urlsProprias || ['*'] });
                    if (filhos.length > 0) saida.push(...achatarTemas(filhos, urlsProprias));
                });
                return saida;
            };
            const temasValidos = achatarTemas(est.temas || []);
            const compativeis = temasValidos.filter((t) => this.urlCorrespondePadroes(urlAtual, t.urlsAplicaveis || ['*']));
            const aplicaveis = compativeis.filter((t) => t.ativo !== false);
            const regrasAvulsasComEstilo = (est.regrasMapeamento || []).filter((r) => r && r.ativo !== false && r.estiloId && this.urlCorrespondePadroes(urlAtual, r.urlsAplicaveis || ['*']));
            return {
                totalTemas: temasValidos.length,
                compativeis,
                aplicaveis,
                regrasAvulsasCount: regrasAvulsasComEstilo.length
            };
        }

        /* Verifica condicao ou integridade: eh documento editor isolado */
        #ehDocumentoEditorIsolado(doc) {
            try {
                if (!doc) return false;
                if (doc.designMode === 'on') return true;
                if (doc.body && (doc.body.isContentEditable || (doc.body.classList && doc.body.classList.contains('cke_editable')))) {
                    return true;
                }
            } catch (_) { }
            return false;
        }

        /* Verifica condicao ou integridade: possui operacao lote em andamento */
        possuiOperacaoLoteEmAndamento(doc) {
            if (!doc || typeof doc.querySelector !== 'function') return false;
            const est = this.obterEstadoConsolidadoSincrono();
            if (!Array.isArray(est.seletoresProtecaoLote) || est.seletoresProtecaoLote.length === 0) return false;
            try {
                return Boolean(doc.querySelector(est.seletoresProtecaoLote.join(',')));
            } catch (_) {
                return false;
            }
        }

        /* Executa rotina operacional: remover estilos do documento */
        #removerEstilosDoDocumento(doc) {
            this.#ultimoCssAplicado = '';
            this.#possuiEstiloNaUrlAtual = false;
            if (!doc) return;
            try {
                const st = doc.getElementById ? doc.getElementById(ID_STYLE_DOM) : null;
                if (st) st.remove();
                const legacy = doc.getElementById ? doc.getElementById('jusgov-bloqueios-json') : null;
                if (legacy) legacy.remove();
                if (typeof doc.querySelectorAll === 'function') {
                    doc.querySelectorAll(`[${ATTR_XPATH_INLINE}]`).forEach((el) => {
                        const prev = el.getAttribute(ATTR_XPATH_INLINE);
                        el.removeAttribute(ATTR_XPATH_INLINE);
                        if (prev) el.setAttribute('style', prev);
                        else el.removeAttribute('style');
                    });
                }
            } catch (_) { }
        }

        /* Rotina auxiliar: inicializar */
        inicializar(doc) {
            const documento = doc || (typeof document !== 'undefined' ? document : null);
            if (!documento || this.#ehDocumentoEditorIsolado(documento)) return false;
            this.#documentoAssociado = documento;
            this.#registrarListenersRuntime(documento);
            this.#garantirObservadorHead(documento);
            this.carregarEstadoCompleto().then(() => {
                if (this.#ativo) this.aplicarNoDocumento(documento);
                else this.#removerAdoptedStyleSheet(documento); this.#removerEstilosDoDocumento(documento);
            }).catch(() => { });
            this.#inicializado = true;
            return true;
        }

        /* Registrar Listeners Runtime mantendo consistencia do estado */
        #registrarListenersRuntime(documento) {
            if (this.#listenersRegistrados || typeof chrome === 'undefined') return;
            this.#listenersRegistrados = true;
            try {
                if (chrome.storage && chrome.storage.onChanged) {
                    chrome.storage.onChanged.addListener((changes, area) => {
                        if ((area === 'local' && changes[CHAVE_STORAGE_LOCAL]) ||
                            (area === 'sync' && (changes.regrasMapeamentoElementos || changes.ativoAmpuletas))) {
                            this.carregarEstadoCompleto().then(() => {
                                if (this.#ativo) this.aplicarNoDocumento(documento);
                                else this.#removerAdoptedStyleSheet(documento); this.#removerEstilosDoDocumento(documento);
                            }).catch(() => { });
                        }
                    });
                }
                if (chrome.runtime && chrome.runtime.onMessage) {
                    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
                        if (!msg) return;
                        if (msg.acao === 'JUSGOV_RELATORIO_TEMAS_PAGINA') {
                        const relatorio = this.obterRelatorioClassesEObjetosAfetados(documento);
                        try { if (typeof sendResponse === 'function') sendResponse({ ok: true, ...relatorio }); } catch (_) { }
                        return true;
                    }
                    if (msg.acao === 'estilosTemasAtualizados' || msg.acao === 'regrasMapeamentoAtualizadas') {
                            this.carregarEstadoCompleto().then(() => {
                                if (this.#ativo) this.aplicarNoDocumento(documento);
                                else this.#removerAdoptedStyleSheet(documento); this.#removerEstilosDoDocumento(documento);
                            }).catch(() => { });
                        } else if (msg.acao === 'atualizarEstadoModulo' && msg.ativoAmpuletas !== undefined) {
                            this.definirAtivo(msg.ativoAmpuletas !== false, documento);
                        }
                    });
                }
                const winDoc = documento.defaultView || (typeof window !== 'undefined' ? window : null);
                if (winDoc && typeof winDoc.addEventListener === 'function') {
                    if (typeof this.#limparOuvintesSpa === 'function') {
                        try { this.#limparOuvintesSpa(); } catch (_) { }
                        this.#limparOuvintesSpa = null;
                    }
                    const aoNavegarSpa = () => {
                        if (this.#ativo) this.aplicarNoDocumento(documento);
                    };
                    winDoc.addEventListener('hashchange', aoNavegarSpa, { passive: true });
                    winDoc.addEventListener('popstate', aoNavegarSpa, { passive: true });
                    const temNavApi = Boolean(winDoc.navigation && typeof winDoc.navigation.addEventListener === 'function');
                    if (temNavApi) {
                        winDoc.navigation.addEventListener('currententrychange', aoNavegarSpa, { passive: true });
                    }
                    this.#limparOuvintesSpa = () => {
                        try { winDoc.removeEventListener('hashchange', aoNavegarSpa); } catch (_) { }
                        try { winDoc.removeEventListener('popstate', aoNavegarSpa); } catch (_) { }
                        if (temNavApi && winDoc.navigation && typeof winDoc.navigation.removeEventListener === 'function') {
                            try { winDoc.navigation.removeEventListener('currententrychange', aoNavegarSpa); } catch (_) { }
                        }
                    };
                }
            } catch (_) { }
        }

        /* Rotina auxiliar: garantir observador head */
        #garantirObservadorHead(documento) {
            if (this.#observadorHead || typeof MutationObserver === 'undefined' || !documento) return;
            const alvo = documento.head || documento.documentElement;
            if (!alvo) return;
            try {
                let timerReaplica = null;
                this.#observadorHead = new MutationObserver(() => {
                    if (!this.#ativo || !this.#possuiEstiloNaUrlAtual) return;
                    const folhaObs = this.#folhasAdotadasPorDoc.get(documento);
                    if (folhaObs && Array.isArray(documento.adoptedStyleSheets) && documento.adoptedStyleSheets.includes(folhaObs)) {
                        return;
                    }
                    const stAtual = documento.getElementById(ID_STYLE_DOM);
                    if (!stAtual) {
                        if (this.#ultimoCssAplicado) {
                            if (this.#aplicarViaAdoptedStyleSheet(documento, this.#ultimoCssAplicado)) return;
                            const alvoHead = documento.head || documento.documentElement;
                            if (alvoHead) {
                                const st = documento.createElement('style');
                                st.id = ID_STYLE_DOM;
                                st.setAttribute('data-jusgov-ignore', 'true');
                                st.textContent = this.#ultimoCssAplicado;
                                alvoHead.appendChild(st);
                                return;
                            }
                        }
                        this.aplicarNoDocumento(documento);
                        return;
                    }
                    if (this.#ultimoCssAplicado && stAtual.textContent !== this.#ultimoCssAplicado) {
                        if (timerReaplica) clearTimeout(timerReaplica);
                        timerReaplica = setTimeout(() => {
                            timerReaplica = null;
                            const stChk = documento.getElementById(ID_STYLE_DOM);
                            if (this.#ativo && this.#possuiEstiloNaUrlAtual && this.#ultimoCssAplicado && (!stChk || stChk.textContent !== this.#ultimoCssAplicado)) {
                                this.aplicarNoDocumento(documento);
                            }
                        }, 60);
                    }
                });
                this.#observadorHead.observe(alvo, { childList: true, subtree: true, characterData: true });
            } catch (_) { }
        }

        /* Aplica estilos compilados via adoptedStyleSheets isolado por Document (WeakMap) */
        #aplicarViaAdoptedStyleSheet(documento, cssTexto) {
            try {
                const CtorSheet = (documento && documento.defaultView && documento.defaultView.CSSStyleSheet) || (typeof CSSStyleSheet === 'function' ? CSSStyleSheet : null);
                if (typeof CtorSheet === 'function' && documento && Array.isArray(documento.adoptedStyleSheets)) {
                    let folhaDoc = this.#folhasAdotadasPorDoc.get(documento);
                    if (!folhaDoc) {
                        folhaDoc = new CtorSheet();
                        this.#folhasAdotadasPorDoc.set(documento, folhaDoc);
                    }
                    folhaDoc.replaceSync(String(cssTexto || ''));
                    if (!documento.adoptedStyleSheets.includes(folhaDoc)) {
                        documento.adoptedStyleSheets = [...documento.adoptedStyleSheets, folhaDoc];
                    }
                    const tagAntiga = documento.getElementById(ID_STYLE_DOM);
                    if (tagAntiga) tagAntiga.remove();
                    return true;
                }
            } catch (_) { }
            return false;
        }

        /* Remove a folha adoptedStyleSheets associada ao Document informado */
        #removerAdoptedStyleSheet(documento) {
            try {
                const folhaRem = documento ? this.#folhasAdotadasPorDoc.get(documento) : null;
                if (folhaRem && documento && Array.isArray(documento.adoptedStyleSheets)) {
                    documento.adoptedStyleSheets = documento.adoptedStyleSheets.filter((s) => s !== folhaRem);
                }
            } catch (_) { }
        }

        /* Definir Ativo mantendo consistencia do estado */
        definirAtivo(ativo, doc) {
            this.#ativo = Boolean(ativo);
            const documento = doc || this.#documentoAssociado || (typeof document !== 'undefined' ? document : null);
            if (!documento) return false;
            if (!this.#ativo) {
                this.#removerAdoptedStyleSheet(documento); this.#removerEstilosDoDocumento(documento);
                return false;
            }
            return this.aplicarNoDocumento(documento);
        }

        /* Aplicar No Documento mantendo consistencia do estado */
        aplicarNoDocumento(doc, urlOpcional = '') {
            const documento = doc || this.#documentoAssociado || (typeof document !== 'undefined' ? document : null);
            if (!documento || this.#ehDocumentoEditorIsolado(documento)) return false;
            this.#documentoAssociado = documento;

            if (!this.#ativo) {
                this.#removerAdoptedStyleSheet(documento); this.#removerEstilosDoDocumento(documento);
                return false;
            }

            let urlAtual = String(urlOpcional || '').trim();
            if (!urlAtual) {
                try {
                    const w = documento.defaultView || (typeof window !== 'undefined' ? window : null);
                    urlAtual = (w && w.location && w.location.href) ? w.location.href : '';
                    if ((!urlAtual || urlAtual === 'about:blank') && w && w.top && w.top !== w && w.top.location) {
                        urlAtual = w.top.location.href || urlAtual;
                    }
                } catch (_) { }
            }

            const est = this.obterEstadoConsolidadoSincrono();
            const blocosCss = [];
            const regrasXpath = [];

            const registrarRegra = (regra) => {
                if (!regra || regra.ativo === false || !regra.expressao) return;
                const expr = String(regra.expressao || '').trim();
                if (!expr) return;
                const defEstilo = regra.estiloId ? est.mapaEstilos[regra.estiloId] : null;
                const decl = String(regra.declaracoesCssCustom || (defEstilo && defEstilo.declaracoesCss) || '').trim();
                if (!decl) return;

                const ehXpath = String(regra.tipoSeletor || '').toUpperCase().includes('XPATH') || expr.startsWith('/') || expr.startsWith('(');
                if (ehXpath) {
                    regrasXpath.push({ expressao: expr, declaracoesCss: decl });
                } else {
                    blocosCss.push(`${expr} { ${decl} }`);
                }
            };

            /* Percorre temas e subgrupos hierarquicos multinivel: pai ativo propaga aos filhos respeitando URLs proprias */
            const regrasPosCarga = [];
            const classesAplicadasRelatorio = [];
            const processarTemaRecursivo = (tema, urlsHerdadas = null, nomeCaminho = '') => {
                if (!tema || tema.ativo === false) return;
                const urlsTema = Array.isArray(tema.urlsAplicaveis) ? tema.urlsAplicaveis : [];
                const temUrlsProprias = urlsTema.length > 0;
                const urlsEfetivas = temUrlsProprias ? urlsTema : (Array.isArray(urlsHerdadas) ? urlsHerdadas : []);
                const caminhoAtual = nomeCaminho ? `${nomeCaminho} > ${tema.nome || tema.id}` : (tema.nome || tema.id || '');
                const urlCasaAqui = urlsEfetivas.length > 0 ? this.urlCorrespondePadroes(urlAtual, urlsEfetivas) : false;

                if (urlCasaAqui) {
                    (Array.isArray(tema.regras) ? tema.regras : []).forEach((r) => {
                        if (!r || r.ativo === false) return;
                        if (Array.isArray(r.urlsEspecificas) && r.urlsEspecificas.length > 0 && !this.urlCorrespondePadroes(urlAtual, r.urlsEspecificas)) return;
                        if (Number(r.ocultarAposCargaMs || 0) > 0) regrasPosCarga.push({ regra: r, temaNome: caminhoAtual });
                        classesAplicadasRelatorio.push({
                            temaId: tema.id || '', temaNome: caminhoAtual,
                            regraId: r.id || '', regraNome: r.nome || r.descricao || r.id || '',
                            seletor: String(r.expressao || '').trim(), estiloId: r.estiloId || ''
                        });
                        registrarRegra(r);
                    });
                }
                const filhos = Array.isArray(tema.subgrupos) ? tema.subgrupos : (Array.isArray(tema.filhos) ? tema.filhos : []);
                filhos.forEach((sub) => processarTemaRecursivo(sub, temUrlsProprias ? urlsTema : urlsHerdadas, caminhoAtual));
            };
            (est.temas || []).forEach((tema) => processarTemaRecursivo(tema, null, ''));
            this._ultimoRelatorioClassesTema = classesAplicadasRelatorio;

            if (regrasPosCarga.length > 0 && typeof window !== 'undefined') {
                const aplicarOcultacaoPosCarga = () => {
                    if (this.possuiOperacaoLoteEmAndamento(documento)) return;
                    regrasPosCarga.forEach(({ regra }) => {
                        setTimeout(() => {
                            try {
                                if (this.possuiOperacaoLoteEmAndamento(documento)) return;
                                documento.querySelectorAll(regra.expressao).forEach((no) => {
                                    if (!no || !no.style) return;
                                    no.classList.add('jusgov-loader-oculto-pos-carga');
                                    no.style.setProperty('display', 'none', 'important');
                                    no.style.setProperty('visibility', 'hidden', 'important');
                                    no.style.setProperty('pointer-events', 'none', 'important');
                                });
                            } catch (_) { }
                        }, Math.max(400, Number(regra.ocultarAposCargaMs || 2200)));
                    });
                };
                if (documento.readyState === 'complete') aplicarOcultacaoPosCarga();
                else ((documento && documento.defaultView) || window).addEventListener('load', aplicarOcultacaoPosCarga, { once: true });
            }

            (est.regrasMapeamento || []).forEach((rm) => {
                if (!rm || rm.ativo === false || (!rm.estiloId && !rm.declaracoesCssCustom)) return;
                const urlsRm = Array.isArray(rm.urlsAplicaveis) ? rm.urlsAplicaveis : (rm.urlAplicavel ? [rm.urlAplicavel] : ['*']);
                if (!this.urlCorrespondePadroes(urlAtual, urlsRm)) return;
                registrarRegra(rm);
            });

            const alvoHead = documento.head || documento.documentElement;
            let tagStyle = documento.getElementById ? documento.getElementById(ID_STYLE_DOM) : null;
            if (blocosCss.length > 0 && alvoHead) {
                const novoCss = blocosCss.join('\n');
                this.#ultimoCssAplicado = novoCss;
                this.#possuiEstiloNaUrlAtual = true;
                if (!this.#aplicarViaAdoptedStyleSheet(documento, novoCss)) {
                    if (!tagStyle) {
                        tagStyle = documento.createElement('style');
                        tagStyle.id = ID_STYLE_DOM;
                        tagStyle.setAttribute('data-jusgov-ignore', 'true');
                        alvoHead.appendChild(tagStyle);
                    }
                    if (tagStyle.textContent !== novoCss) {
                        tagStyle.textContent = novoCss;
                    }
                }
            } else {
                this.#ultimoCssAplicado = '';
                this.#possuiEstiloNaUrlAtual = false;
                this.#removerAdoptedStyleSheet(documento);
                if (tagStyle) tagStyle.remove();
            }

            if (regrasXpath.length > 0 && !this.possuiOperacaoLoteEmAndamento(documento)) {
                const ClsExtrator = (raiz && (raiz.JusGovLibSeletorExtratores || raiz.JusGovXPathExtratores)) || null;
                const extrator = (typeof ClsExtrator === 'function') ? new ClsExtrator() : null;
                regrasXpath.forEach((rxp) => {
                    try {
                        let nos = [];
                        if (extrator && typeof extrator.avaliarXPathCrossFrame === 'function') {
                            nos = extrator.avaliarXPathCrossFrame(rxp.expressao, documento).nos || [];
                        } else if (typeof documento.evaluate === 'function') {
                            const snap = documento.evaluate(rxp.expressao, documento, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                            for (let i = 0; i < (snap ? snap.snapshotLength : 0); i++) nos.push(snap.snapshotItem(i));
                        }
                        nos.forEach((no) => {
                            if (!no || !no.style) return;
                            if (!no.hasAttribute(ATTR_XPATH_INLINE)) {
                                no.setAttribute(ATTR_XPATH_INLINE, no.getAttribute('style') || '');
                            }
                            rxp.declaracoesCss.split(';').map((p) => p.trim()).filter(Boolean).forEach((par) => {
                                const idx2p = par.indexOf(':');
                                if (idx2p <= 0) return;
                                const prop = par.slice(0, idx2p).trim();
                                const resto = par.slice(idx2p + 1).trim();
                                const imp = /!important\s*$/i.test(resto);
                                const val = resto.replace(/!important\s*$/i, '').trim();
                                no.style.setProperty(prop, val, imp ? 'important' : '');
                            });
                        });
                    } catch (_) { }
                });
            }
            if (typeof this.registrarHistorico === 'function' && (blocosCss.length > 0 || regrasXpath.length > 0)) {
                this.registrarHistorico('aplicar_temas', `CSS: ${blocosCss.length}, XPath: ${regrasXpath.length} em ${String(urlAtual || '').slice(0, 80)}`, { tipo: 'ok' });
            }
            return blocosCss.length > 0 || regrasXpath.length > 0;
        }

        /**
         * Coleta relatorio separado de Classes Modificadoras e Objetos Afetados no documento atual
         * para exibicao selecionavel/copiavel no minipopup e destaque visual na pagina.
         */
        obterRelatorioClassesEObjetosAfetados(doc) {
            const documento = doc || this.#documentoAssociado || (typeof document !== 'undefined' ? document : null);
            const classes = Array.isArray(this._ultimoRelatorioClassesTema) ? this._ultimoRelatorioClassesTema : [];
            const objetos = [];
            const vistos = new Set();
            if (documento && typeof documento.querySelectorAll === 'function') {
                classes.forEach((cls) => {
                    if (!cls || !cls.seletor || cls.seletor.startsWith('/') || cls.seletor.startsWith('(')) return;
                    try {
                        documento.querySelectorAll(cls.seletor).forEach((el, idx) => {
                            if (!el || idx >= 12) return;
                            const tag = (el.tagName || 'el').toLowerCase();
                            const idAttr = el.id ? `#${el.id}` : '';
                            const clsAttr = (typeof el.className === 'string' && el.className.trim()) ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
                            const resumoEl = `${tag}${idAttr}${clsAttr}`;
                            const chave = `${resumoEl}|${cls.seletor}`;
                            if (vistos.has(chave)) return;
                            vistos.add(chave);
                            objetos.push({ elemento: resumoEl, seletorAplicado: cls.seletor, temaNome: cls.temaNome, regraNome: cls.regraNome });
                        });
                    } catch (_) { }
                });
            }
            return { classesModificadoras: classes, objetosAfetados: objetos };
        }

        /* Executa rotina operacional: destruir */
        destruir() {
            if (typeof this.#limparOuvintesSpa === 'function') {
                try { this.#limparOuvintesSpa(); } catch (_) { }
                this.#limparOuvintesSpa = null;
            }
            if (this.#observadorHead) {
                try { this.#observadorHead.disconnect(); } catch (_) { }
                this.#observadorHead = null;
            }
            if (this.#documentoAssociado) {
                this.#removerAdoptedStyleSheet(this.#documentoAssociado);
                this.#removerEstilosDoDocumento(this.#documentoAssociado);
            }
            this.#documentoAssociado = null;
            this.#inicializado = false;
            return true;
        }
    }

    Object.freeze(ModEstilosTemas.prototype);

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        try {
            const inst = new ModEstilosTemas({ ativo: true });
            window.JusGovInstanciaEstilosTemas = inst;
            inst.inicializar(document);
        } catch (_) { }
    }

    return Object.freeze(ModEstilosTemas);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "mod_estilos_temas";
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
            origem: "src/mod/mod-estilos-temas.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
