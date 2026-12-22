/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca de Seletores DOM/XPath
- Origem: src/lib-seletor/lib-seletor.js
- Hash: 2cad2cfac59e6a7056adc9445f68dd8d
- Sign: b890a1af8ebc49b4b9a370ad60ee6544467d2c8a3655f5cb4a2ff1c16a9f9f89
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib-seletor/lib-seletor.js
 *
 * @MAPA-IA
 * - Arquivo: src/lib-seletor/lib-seletor.js
 * - Modulo: mod-automate (Submodulo de Resolucao de Seletores XPath / CSS / Seletor Composto e Iframes)
 * - Contexto: Content Script / ISOLATED World e Runners Headless V8
 * - Dependencias: Opcional JusGovRegrasEInspetor (fallback autonomo se ausente)
 * - Responsabilidade: Resolver objetos de UI declarados em automate-dados.json (ou registrados
 *   dinamicamente pelo futuro Pseudo-Editor), atravessar cadeias de iframes do PJe (ngFrame -> frame-tarefa),
 *   interpolar variaveis dinamicas (${v_TimeLineX}, ${v_ContadorProcSequencialX}, etc.) e executar
 *   primitivas de leitura/interacao DOM (localizar, clicar, preencher texto, extrair atributos).
 * - Isolamento: 100% independente; pode ser removido sem quebrar nenhum outro modulo.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        if (root && typeof root.JusGovAutomateSeletores === 'function') return;
        const exp = factory();
        root.JusGovLibSeletor = exp;
        root.JusGovAutomateSeletores = exp;
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Motor desacoplado de resolucao de objetos de UI (XPath, CSS, seletores hibridos estendidos
     * com :eq(N) e predicados de texto/atributos, alem de travessia automatica de iframes).
     */
    class JusGovAutomateSeletores {
        /**
         * @param {Object} [opcoes]
         * @param {Object} [opcoes.repositorioObjetos] Mapa declarativo de controles (vindo de automate-dados.json).
         * @param {Function} [opcoes.resolvedorVariavel] Callback (nomeVariavel) => valor para interpolacao ${var}.
         * @param {Document} [opcoes.documentoRaiz] Documento DOM base (padrao: window.document).
         */
        constructor(opcoes = {}) {
            this.repositorioObjetos = (opcoes && opcoes.repositorioObjetos && typeof opcoes.repositorioObjetos === 'object')
                ? ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : structuredClone)(opcoes.repositorioObjetos)
                : {};
            this.resolvedorVariavel = (opcoes && typeof opcoes.resolvedorVariavel === 'function')
                ? opcoes.resolvedorVariavel
                : null;
            this.documentoRaiz = (opcoes && opcoes.documentoRaiz)
                ? opcoes.documentoRaiz
                : (typeof document !== 'undefined' ? document : null);
        }

        /**
         * Atualiza ou mescla o repositorio de objetos declarativos em tempo de execucao (util para o Pseudo-Editor).
         * @param {Object} novoRepositorio
         * @param {boolean} [substituir=false]
         */
        definirRepositorioObjetos(novoRepositorio, substituir = false) {
            if (!novoRepositorio || typeof novoRepositorio !== 'object') return;
            if (substituir) {
                this.repositorioObjetos = ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : structuredClone)(novoRepositorio);
            } else {
                Object.assign(this.repositorioObjetos, ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : structuredClone)(novoRepositorio));
            }
        }

        /**
         * Registra ou sobrescreve um unico objeto de UI no repositorio (API para Pseudo-Editor).
         * @param {string} idObjeto
         * @param {Object} definicaoObjeto
         */
        registrarObjeto(idObjeto, definicaoObjeto) {
            if (!idObjeto || typeof idObjeto !== 'string' || !definicaoObjeto || typeof definicaoObjeto !== 'object') {
                return false;
            }
            this.repositorioObjetos[idObjeto] = ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : structuredClone)(definicaoObjeto);
            return true;
        }

        /**
         * Define a funcao responsavel por resolver variaveis em templates `${nomeVar}`.
         * @param {Function} fn
         */
        definirResolvedorVariavel(fn) {
            if (typeof fn === 'function') {
                this.resolvedorVariavel = fn;
            }
        }

        /**
         * Interpola placeholders `${nomeVariavel}` usando o mapa de parametros locais e o resolvedor global.
         * @param {string} textoTemplate
         * @param {Object} [variaveisLocais]
         * @returns {string}
         */
        /* ADR-046 / BUG-159: Suporte pleno aos sigilos canonicos ($__Local, $_Contexto, $$_Global, &_Const) mantendo ${Var} */
        interpolarTemplate(textoTemplate, variaveisLocais = {}) {
            if (typeof textoTemplate !== 'string' || (textoTemplate.indexOf('$') === -1 && textoTemplate.indexOf('&_') === -1)) {
                return textoTemplate || '';
            }
            const CHAVES_INTERNAS_IGNORAR = new Set(['__proto__', 'prototype', 'constructor', '__argsPosicionais', '__meta', '__escopo']);
            const resolverNome = (nomeVarBruto) => {
                const bruto = String(nomeVarBruto || '').trim().replace(/^(?:this\.|local\.)/i, '');
                if (!bruto) return undefined;
                const semSigilo = bruto.replace(/^(?:\$\$_?|\$__?|&_)/, '');
                const limpo = semSigilo.replace(/^_+/, '');
                const candidatos = [];
                [bruto, semSigilo, limpo, limpo ? ('_' + limpo) : '', limpo ? ('__' + limpo) : ''].forEach((c) => {
                    if (c && !CHAVES_INTERNAS_IGNORAR.has(c) && !candidatos.includes(c)) candidatos.push(c);
                });
                if (variaveisLocais && typeof variaveisLocais === 'object') {
                    for (let i = 0; i < candidatos.length; i++) {
                        if (Object.prototype.hasOwnProperty.call(variaveisLocais, candidatos[i])) {
                            return variaveisLocais[candidatos[i]];
                        }
                    }
                    const chavesObj = Object.keys(variaveisLocais).filter((k) => !CHAVES_INTERNAS_IGNORAR.has(k));
                    for (let i = 0; i < candidatos.length; i++) {
                        const nLow = candidatos[i].toLowerCase();
                        const kCi = chavesObj.find((k) => k.toLowerCase() === nLow);
                        if (kCi) return variaveisLocais[kCi];
                    }
                }
                if (typeof this.resolvedorVariavel === 'function') {
                    for (let i = 0; i < candidatos.length; i++) {
                        const r = this.resolvedorVariavel(candidatos[i]);
                        if (r !== undefined && r !== null) return r;
                    }
                }
                return undefined;
            };
            let out = textoTemplate.replace(/\$\{([^}]+)\}/g, (_, nomeVarBruto) => {
                const v = resolverNome(nomeVarBruto);
                return (v !== undefined && v !== null) ? String(v) : '';
            });
            out = out.replace(/(?:\$\$|\$|&_)(_?[A-Za-z_][A-Za-z0-9_.-]*)(?![A-Za-z0-9_.-]|=)/g, (match) => {
                const v = resolverNome(match);
                return (v !== undefined && v !== null) ? String(v) : match;
            });
            return out;
        }

        /**
         * Atravessa a cadeia de iframes declarada no objeto (ex.: ["iframe#ngFrame", "iframe#frame-tarefa"]).
         * @param {Array<string>} [listaFrames]
         * @param {Document|Element} [raizInicial]
         * @param {Object} [variaveisLocais]
         * @returns {Document|Element|null}
         */
        resolverContextoFrames(listaFrames = [], raizInicial = null, variaveisLocais = {}) {
            let contextoAtual = raizInicial || this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            if (!contextoAtual) return null;
            if (!Array.isArray(listaFrames) || listaFrames.length === 0) {
                return contextoAtual;
            }

            const passosExpandidos = [];
            for (let k = 0; k < listaFrames.length; k++) {
                const bruto = listaFrames[k];
                if (!bruto || typeof bruto !== 'string') continue;
                bruto.split('>>').map((p) => p.trim()).filter(Boolean).forEach((p) => passosExpandidos.push(p));
            }
            for (let i = 0; i < passosExpandidos.length; i++) {
                const seletorFrame = this.interpolarTemplate(passosExpandidos[i], variaveisLocais);
                let elementoIframe = null;
                try {
                    elementoIframe = contextoAtual.querySelector(seletorFrame);
                    if (!elementoIframe && /^iframe[#.]/i.test(seletorFrame)) {
                        elementoIframe = contextoAtual.querySelector(seletorFrame.replace(/^iframe/i, ''));
                    }
                } catch (e) {
                    elementoIframe = null;
                }
                if (!elementoIframe) {
                    // Quando o script ja executa dentro de um sub-frame (ex.: iframe#ngFrame ou iframe#frame-tarefa),
                    // pula saltos de iframes ancestrais ja atravessados pelo navegador e avalia no documento atual.
                    const emSubframeReal = (typeof window !== 'undefined' && window !== window.top &&
                        (!raizInicial || raizInicial === this.documentoRaiz));
                    if (emSubframeReal) {
                        continue;
                    }
                    /* ADR-042: Zero seletores de sistemas específicos hardcoded; o salto genérico emSubframeReal acima já cobre subframes */
                    return null;
                }
                try {
                    const docInterno = elementoIframe.contentDocument ||
                        (elementoIframe.contentWindow && elementoIframe.contentWindow.document);
                    if (docInterno) {
                        contextoAtual = docInterno;
                    } else if (elementoIframe.shadowRoot) {
                        contextoAtual = elementoIframe.shadowRoot;
                    } else {
                        // Suporte a caixas de conteudo navegavel internas (div, section, modal, role=dialog) e mocks de DOM
                        contextoAtual = elementoIframe;
                    }
                } catch (eCrossOrigin) {
                    return null;
                }
            }
            return contextoAtual;
        }

        /**
         * Extrai texto proprio do elemento (Own Text, sem concatenar filhos profundos quando solicitado)
         * ou texto completo normalizado.
         * @param {Element} elemento
         * @param {boolean} [apenasTextoProprio=false]
         * @returns {string}
         */
        extrairTextoElemento(elemento, apenasTextoProprio = false) {
            if (!elemento) return '';
            if (apenasTextoProprio && elemento.childNodes && elemento.childNodes.length > 0) {
                let textoDireto = '';
                for (let i = 0; i < elemento.childNodes.length; i++) {
                    const no = elemento.childNodes[i];
                    if (no && no.nodeType === 3) {
                        textoDireto += no.nodeValue || '';
                    }
                }
                const limpoDireto = textoDireto.replace(/\s+/g, ' ').trim();
                if (limpoDireto.length > 0) {
                    return limpoDireto;
                }
            }
            const textoCompleto = (typeof elemento.innerText === 'string' && elemento.innerText.length > 0)
                ? elemento.innerText
                : (elemento.textContent || '');
            return String(textoCompleto).replace(/\s+/g, ' ').trim();
        }

        /**
         * Avalia se um elemento satisfaz os filtros declarativos adicionais (texto regex, contem, atributo, etc.).
         * @param {Element} elemento
         * @param {Object} descritorSeletor
         * @param {Object} [variaveisLocais]
         * @returns {boolean}
         */
        /* FEAT-158 / ADR-147: Extracao unificada de Title e tooltips personalizados (title, data-*-title, data-tooltip, tooltip, aria-label) */
        extrairTitleElemento(elemento) {
            if (!elemento || typeof elemento.getAttribute !== 'function') return '';
            const cands = ['title', 'data-original-title', 'data-bs-original-title', 'data-tooltip', 'data-tip', 'data-title', 'tooltip', 'aria-label'];
            for (let i = 0; i < cands.length; i++) {
                const v = elemento.getAttribute(cands[i]);
                if (v && String(v).trim()) return String(v).replace(/\s+/g, ' ').trim();
            }
            if (elemento.attributes) {
                for (let j = 0; j < elemento.attributes.length; j++) {
                    const at = elemento.attributes[j];
                    if (at && at.name && /^(?:tooltip|data-.*(?:title|tooltip|label))/i.test(at.name) && String(at.value || '').trim()) {
                        return String(at.value).replace(/\s+/g, ' ').trim();
                    }
                }
            }
            return '';
        }

        /* Compara texto com suporte a mascara coringa * ("*" casa qualquer valor/palavra) */
        _casarTextoOuCoringa(valorAtual, esperado, modoExato = false) {
            const esp = String(esperado ?? '').trim();
            if (!esp || esp === '*') return true;
            const val = String(valorAtual ?? '');
            if (esp.includes('*')) {
                try {
                    const esc = esp.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
                    const rx = new RegExp(modoExato ? ('^' + esc + '$') : esc, 'i');
                    return rx.test(val);
                } catch (_) { }
            }
            return modoExato ? (val.trim() === esp) : val.toLowerCase().includes(esp.toLowerCase());
        }

        /* Rotina auxiliar: avaliar filtros adicionais */
        avaliarFiltrosAdicionais(elemento, descritorSeletor, variaveisLocais = {}) {
            if (!elemento || !descritorSeletor) return false;
            const textoElemento = this.extrairTextoElemento(elemento, false);

            if (descritorSeletor.filtroTextoNaoVazio) {
                if (!textoElemento || textoElemento.length === 0) return false;
            }

            if (descritorSeletor.filtroTextoExato !== undefined && descritorSeletor.filtroTextoExato !== null) {
                const esperado = this.interpolarTemplate(String(descritorSeletor.filtroTextoExato), variaveisLocais).trim();
                if (!this._casarTextoOuCoringa(textoElemento, esperado, true)) return false;
            }

            if (descritorSeletor.filtroTextoContem !== undefined && descritorSeletor.filtroTextoContem !== null) {
                const trecho = this.interpolarTemplate(String(descritorSeletor.filtroTextoContem), variaveisLocais).trim();
                if (trecho && !this._casarTextoOuCoringa(textoElemento, trecho, false)) {
                    return false;
                }
            }

            if (descritorSeletor.filtroTextoRegex !== undefined && descritorSeletor.filtroTextoRegex !== null) {
                const padraoRegex = this.interpolarTemplate(String(descritorSeletor.filtroTextoRegex), variaveisLocais);
                if (padraoRegex) {
                    try {
                        const rx = new RegExp(padraoRegex, descritorSeletor.flagsRegex || 'i');
                        if (!rx.test(textoElemento)) return false;
                    } catch (eRegex) {
                        if (!textoElemento.includes(padraoRegex)) return false;
                    }
                }
            }

            /* FEAT-158: Filtros declarativos condicionais por OwnText e Title (interpolados por variaveis, com coringa *) */
            if (descritorSeletor.filtroOwnText !== undefined && descritorSeletor.filtroOwnText !== null) {
                const ownEsp = this.interpolarTemplate(String(descritorSeletor.filtroOwnText), variaveisLocais).trim();
                if (ownEsp && ownEsp !== '*') {
                    const ownEl = this.extrairTextoElemento(elemento, true);
                    if (!this._casarTextoOuCoringa(ownEl, ownEsp, Boolean(descritorSeletor.filtroOwnTextExato))) {
                        return false;
                    }
                }
            }

            if (descritorSeletor.filtroTitle !== undefined && descritorSeletor.filtroTitle !== null) {
                const titEsp = this.interpolarTemplate(String(descritorSeletor.filtroTitle), variaveisLocais).trim();
                if (titEsp && titEsp !== '*') {
                    const titEl = this.extrairTitleElemento(elemento);
                    if (!this._casarTextoOuCoringa(titEl, titEsp, Boolean(descritorSeletor.filtroTitleExato))) {
                        return false;
                    }
                }
            }

            if (descritorSeletor.filtroAtributo && typeof descritorSeletor.filtroAtributo === 'object') {
                const cfgAttr = descritorSeletor.filtroAtributo;
                const nomeAttr = cfgAttr.nome || 'title';
                const valorAttr = String(nomeAttr.toLowerCase() === 'title'
                    ? (elemento.getAttribute('title') || this.extrairTitleElemento(elemento))
                    : (elemento.getAttribute(nomeAttr) || ''));

                /* AUD-33: Suporta formato canonico (exato/contem como string) e coringa * ("*" casa qualquer valor) */
                if (typeof cfgAttr.exato === 'string') {
                    const exatoAttr = this.interpolarTemplate(cfgAttr.exato, variaveisLocais).trim();
                    if (exatoAttr && !this._casarTextoOuCoringa(valorAttr, exatoAttr, true)) return false;
                }
                if (typeof cfgAttr.contem === 'string') {
                    const trechoAttr = this.interpolarTemplate(cfgAttr.contem, variaveisLocais);
                    if (trechoAttr && !this._casarTextoOuCoringa(valorAttr, trechoAttr, false)) {
                        return false;
                    }
                }
                if (cfgAttr.valor !== undefined && cfgAttr.valor !== null && typeof cfgAttr.exato !== 'string' && typeof cfgAttr.contem !== 'string') {
                    const valInterp = this.interpolarTemplate(String(cfgAttr.valor), variaveisLocais).trim();
                    if (valInterp && !this._casarTextoOuCoringa(valorAttr, valInterp, cfgAttr.exato === true)) {
                        return false;
                    }
                }
                if (cfgAttr.regex !== undefined) {
                    const padraoAttr = this.interpolarTemplate(String(cfgAttr.regex), variaveisLocais);
                    if (padraoAttr) {
                        try {
                            const rxAttr = new RegExp(padraoAttr, cfgAttr.flags || 'i');
                            if (!rxAttr.test(valorAttr)) return false;
                        } catch (e) {
                            if (!valorAttr.includes(padraoAttr)) return false;
                        }
                    }
                }
            }

            return true;
        }

        /**
         * Executa um seletor XPath puro retornando todos os elementos correspondentes.
         * @param {string} expressaoXpath
         * @param {Document|Element} contextoDOM
         * @returns {Array<Element>}
         */
        executarSeletorXpath(expressaoXpath, contextoDOM) {
            const resultados = [];
            if (!expressaoXpath || !contextoDOM) return resultados;
            const docAvaliador = contextoDOM.nodeType === 9 ? contextoDOM : (contextoDOM.ownerDocument || this.documentoRaiz);
            if (!docAvaliador || typeof docAvaliador.evaluate !== 'function') {
                return resultados;
            }
            try {
                const tipoResultado = (typeof XPathResult !== 'undefined')
                    ? XPathResult.ORDERED_NODE_SNAPSHOT_TYPE
                    : 7;
                if (/\/iframe(?:\[[^\]]*\])?\/html(?:\[\d+\])?(?:\/|\[|$)/i.test(expressaoXpath)) {
                    const rxSeg = /(\/iframe(?:\[[^\]]*\])?)(?=\/html(?:\[\d+\])?(?:\/|\[|$))/gi;
                    const segmentos = [];
                    let ult = 0;
                    let m;
                    while ((m = rxSeg.exec(expressaoXpath)) !== null) {
                        const fim = m.index + m[1].length;
                        segmentos.push(expressaoXpath.slice(ult, fim));
                        ult = fim;
                    }
                    segmentos.push(expressaoXpath.slice(ult));
                    let docTopo = docAvaliador;
                    try {
                        while (docTopo.defaultView && docTopo.defaultView !== docTopo.defaultView.top && docTopo.defaultView.frameElement && docTopo.defaultView.frameElement.ownerDocument) {
                            docTopo = docTopo.defaultView.frameElement.ownerDocument;
                        }
                    } catch (_) { }
                    let docsNivel = [docTopo];
                    if (docAvaliador !== docTopo) docsNivel.push(docAvaliador);
                    for (let s = 0; s < segmentos.length; s++) {
                        const ehUltimo = (s === segmentos.length - 1);
                        const proxDocs = [];
                        for (let d = 0; d < docsNivel.length; d++) {
                            const dAt = docsNivel[d];
                            if (!dAt || typeof dAt.evaluate !== 'function') continue;
                            try {
                                const snapS = dAt.evaluate(segmentos[s], dAt, null, tipoResultado, null);
                                for (let k = 0; k < (snapS ? snapS.snapshotLength : 0); k++) {
                                    const noS = snapS.snapshotItem(k);
                                    if (!noS || noS.nodeType !== 1) continue;
                                    if (ehUltimo) {
                                        if (!resultados.includes(noS)) resultados.push(noS);
                                    } else {
                                        try {
                                            const subD = noS.contentDocument || (noS.contentWindow && noS.contentWindow.document);
                                            if (subD && !proxDocs.includes(subD)) proxDocs.push(subD);
                                        } catch (_) { }
                                    }
                                }
                            } catch (_) { }
                        }
                        docsNivel = proxDocs;
                        if (docsNivel.length === 0) break;
                    }
                    return resultados;
                }
                const snapshot = docAvaliador.evaluate(
                    expressaoXpath,
                    contextoDOM,
                    null,
                    tipoResultado,
                    null
                );
                if (snapshot && typeof snapshot.snapshotLength === 'number') {
                    for (let i = 0; i < snapshot.snapshotLength; i++) {
                        const item = snapshot.snapshotItem(i);
                        if (item && item.nodeType === 1) {
                            resultados.push(item);
                        }
                    }
                }
            } catch (eXpath) {
                // XPath invalido ou nao suportado no ambiente
            }
            return resultados;
        }

        /**
         * Resolve uma lista de candidatos para um unico descritor de seletor (`css`, `xpath` ou `pad_custom`).
         * @param {Object} descritorSeletor
         * @param {Document|Element} contextoDOM
         * @param {Object} [variaveisLocais]
         * @returns {Array<Element>}
         */
        normalizarExpressaoNaturalOuHtml(exprBruta) {
            const s = String(exprBruta || '').trim();
            if (!s) return { tipo: 'css', expressao: '' };
            if (s.startsWith('/') || s.startsWith('(//') || s.startsWith('./')) {
                return { tipo: 'xpath', expressao: s };
            }
            const mTagHtml = s.match(/^<([a-zA-Z0-9-]+)\s+([^>]+?)\s*\/?>$/);
            if (mTagHtml) {
                const tag = mTagHtml[1].toLowerCase();
                const attrsTxt = mTagHtml[2].trim();
                let sel = tag;
                const rxAttr = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
                let ma;
                while ((ma = rxAttr.exec(attrsTxt)) !== null) {
                    const k = ma[1].toLowerCase();
                    const v = String(ma[2] ?? ma[3] ?? ma[4] ?? '').trim();
                    if (!v || v === '*') continue;
                    if (v.includes('*')) {
                        const partes = v.split('*').map((p) => p.trim()).filter(Boolean);
                        partes.forEach((pt) => { sel += `[${k}*="${pt.replace(/"/g, '\\"')}"]`; });
                    } else if (k === 'id' && /^[A-Za-z_][A-Za-z0-9_-]*$/.test(v)) {
                        sel += `#${v}`;
                    } else if (k === 'class') {
                        v.split(/\s+/).filter(Boolean).forEach((cl) => {
                            if (/^[A-Za-z_-][A-Za-z0-9_-]*$/.test(cl)) sel += `.${cl}`;
                            else sel += `[class*="${cl.replace(/"/g, '\\"')}"]`;
                        });
                    } else {
                        sel += `[${k}="${v.replace(/"/g, '\\"')}"]`;
                    }
                }
                return { tipo: 'css', expressao: sel };
            }
            const mNat = s.match(/^([a-zA-Z0-9-]+)\s+class\s+([a-zA-Z0-9_*.-]+)$/i);
            if (mNat) {
                const tg = mNat[1].toLowerCase();
                const cl = mNat[2].trim();
                if (cl.includes('*')) return { tipo: 'css', expressao: `${tg}[class*="${cl.replace(/\*/g, '').trim()}"]` };
                return { tipo: 'css', expressao: `${tg}.${cl.replace(/^\./, '')}` };
            }
            const mWildCls = s.match(/^([a-zA-Z0-9-]*)\.([a-zA-Z0-9_-]+)\*$/);
            if (mWildCls) {
                return { tipo: 'css', expressao: `${mWildCls[1] || ''}[class*="${mWildCls[2]}"]` };
            }
            return { tipo: 'css', expressao: s };
        }

        /* Resolver Referencia Objeto no escopo do modulo */
        _resolverReferenciaObjeto(idOuDefinicaoObjeto, variaveisLocais = {}) {
            if (idOuDefinicaoObjeto && typeof idOuDefinicaoObjeto === 'object') {
                return { definicao: idOuDefinicaoObjeto, indiceZero: null };
            }
            /* ADR-021: Aceita @Objeto, obj.Objeto ou Objeto indistintamente */
            const bruto = this.interpolarTemplate(String(idOuDefinicaoObjeto || '').trim(), variaveisLocais).replace(/^@_?/, '').replace(/^obj\./i, '');
            if (!bruto) return { definicao: null, indiceZero: null };
            if (bruto.toLowerCase() === '__page__') return { definicao: { __paginaDocumento: true }, indiceZero: null };
            const buscarRepoCI = (k) => {
                if (!this.repositorioObjetos || !k) return null;
                if (this.repositorioObjetos[k]) return this.repositorioObjetos[k];
                const low = String(k).toLowerCase();
                const ks = Object.keys(this.repositorioObjetos);
                for (let i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === low) return this.repositorioObjetos[ks[i]];
                return null;
            };
            let chaveBase = bruto;
            let indiceZero = null;
            const mIdx = bruto.match(/^([A-Za-z0-9_$-]+)(?:\[([^\]]+)\]|\.(first|primeiro|second|segundo|last|ultimo))$/i);
            if (mIdx && (buscarRepoCI(mIdx[1]) || /^[A-Za-z_][A-Za-z0-9_]*$/.test(mIdx[1]))) {
                chaveBase = mIdx[1];
                const tok = String(mIdx[2] !== undefined ? mIdx[2] : mIdx[3]).trim().toLowerCase().replace(/[ºª°]/g, '');
                if (tok === 'first' || tok === 'primeiro') indiceZero = 0;
                else if (tok === 'second' || tok === 'segundo') indiceZero = 1;
                else if (tok === 'last' || tok === 'ultimo' || tok === '-1') indiceZero = -1;
                else {
                    const n = parseInt(tok, 10);
                    if (!Number.isNaN(n)) indiceZero = n >= 1 ? (n - 1) : 0;
                }
            }
            const defRepoEncontrado = buscarRepoCI(chaveBase);
            if (defRepoEncontrado) {
                const defRepo = defRepoEncontrado;
                if (indiceZero === null && defRepo.indicePadrao !== undefined && defRepo.indicePadrao !== '' && defRepo.indicePadrao !== 'todos') {
                    let brutoIdx = String(defRepo.indicePadrao).trim();
                    const ehRefVar = /\$\{[^}]+\}/.test(brutoIdx) || /^this\.[A-Za-z_][A-Za-z0-9_]*$/.test(brutoIdx);
                    if (/\$\{[^}]+\}/.test(brutoIdx)) {
                        brutoIdx = this.interpolarTemplate(brutoIdx, variaveisLocais).trim();
                    } else if (/^this\.[A-Za-z_][A-Za-z0-9_]*$/.test(brutoIdx)) {
                        const nmV = brutoIdx.slice(5);
                        const valV = (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, nmV))
                            ? variaveisLocais[nmV]
                            : (typeof this.resolvedorVariavel === 'function' ? this.resolvedorVariavel(nmV) : '');
                        brutoIdx = (valV !== undefined && valV !== null) ? String(valV).trim() : '';
                    }
                    const tpIdx = brutoIdx.toLowerCase();
                    if (tpIdx === 'last' || tpIdx === 'ultimo' || tpIdx === '-1') {
                        indiceZero = -1;
                    } else if (ehRefVar && (!tpIdx || tpIdx === 'null' || tpIdx === 'undefined')) {
                        indiceZero = 0;
                    } else {
                        const ni = parseInt(tpIdx, 10);
                        if (!Number.isNaN(ni)) indiceZero = ni >= 1 ? (ni - 1) : 0;
                        else if (ehRefVar) indiceZero = 0;
                    }
                }
                return { definicao: defRepo, indiceZero };
            }
            if (/^[<\/.\[#*]|[.#\[:>~+]|\s/.test(bruto)) {
                const norm = this.normalizarExpressaoNaturalOuHtml(bruto);
                return { definicao: { frames: [], seletores: [{ tipo: norm.tipo, expressao: norm.expressao }] }, indiceZero };
            }
            return { definicao: null, indiceZero: null };
        }

        /* Extrair Textos Visuais Elemento no escopo do modulo */
        _extrairTextosVisuaisElemento(el) {
            if (!el || el.nodeType !== 1) return [];
            const setTxt = new Set();
            const add = (v) => {
                const s = String(v || '').replace(/\s+/g, ' ').trim();
                if (s) setTxt.add(s);
            };
            add(typeof el.innerText === 'string' ? el.innerText : '');
            add(el.textContent);
            add(this.extrairTextoElemento(el, true));
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'OPTION') add(el.value);
            if (typeof el.getAttribute === 'function') {
                ['value', 'placeholder', 'title', 'aria-label', 'aria-description', 'alt', 'data-original-title', 'data-bs-original-title', 'data-tooltip', 'data-tip', 'data-title', 'data-label', 'data-content', 'tooltip'].forEach((atr) => {
                    add(el.getAttribute(atr));
                });
                const doc = el.ownerDocument;
                if (doc) {
                    ['aria-labelledby', 'aria-describedby'].forEach((refAtr) => {
                        const ids = String(el.getAttribute(refAtr) || '').trim().split(/\s+/).filter(Boolean);
                        ids.forEach((idR) => {
                            try { const rel = doc.getElementById(idR); if (rel) add(rel.textContent); } catch (_) { }
                        });
                    });
                    if (el.id) {
                        try {
                            const lbl = doc.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]');
                            if (lbl) add(lbl.textContent);
                        } catch (_) { }
                    }
                }
            }
            return Array.from(setTxt);
        }

        /* Executa rotina operacional: executar seletor texto visual */
        executarSeletorTextoVisual(expressao, contextoDOM) {
            if (!expressao || !contextoDOM || typeof contextoDOM.querySelectorAll !== 'function') return [];
            let raw = String(expressao || '').trim();
            raw = raw.replace(/^(?:text|texto|visual|tip)\s*:\s*/i, '').trim();
            let tagFiltro = '';
            const mTag = raw.match(/^([a-z][a-z0-9_-]*)\s*:\s*(.+)$/i);
            if (mTag) {
                tagFiltro = mTag[1].toLowerCase();
                raw = mTag[2].trim();
            }
            const unquote = (s) => s.replace(/^["']|["']$/g, '').trim();
            const alvo = unquote(raw);
            if (!alvo) return [];
            const mRxLit = alvo.match(/^\/(.+)\/([a-z]*)$/i);
            const usaWildcard = !mRxLit && (alvo.includes('*') || alvo.includes('?'));
            let rxAlvo = null;
            if (mRxLit) {
                try { rxAlvo = new RegExp(mRxLit[1], mRxLit[2] || 'i'); } catch (_) { rxAlvo = null; }
            } else if (usaWildcard) {
                try {
                    rxAlvo = new RegExp('^' + alvo.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
                } catch (_) { rxAlvo = null; }
            }
            const alvoLow = alvo.toLowerCase();
            const candidatos = Array.from(contextoDOM.querySelectorAll(tagFiltro || 'input, button, a, select, textarea, [role="button"], [role="menuitem"], [role="tab"], [onclick], label, span, i, p, li, div, td, th, h1, h2, h3, h4'));
            const batidos = [];
            candidatos.forEach((el) => {
                if (!el || (el.closest && el.closest('[data-jusgov-ignore="true"]'))) return;
                const textos = this._extrairTextosVisuaisElemento(el);
                const casou = textos.some((t) => rxAlvo ? rxAlvo.test(t) : (t.toLowerCase() === alvoLow));
                if (casou) batidos.push(el);
            });
            if (batidos.length === 0 && !tagFiltro) {
                const corpo = contextoDOM.body || contextoDOM.documentElement || contextoDOM;
                const txtCorpo = corpo ? String(corpo.innerText || corpo.textContent || '') : '';
                const achouNoCorpo = rxAlvo ? rxAlvo.test(txtCorpo) : txtCorpo.toLowerCase().includes(alvoLow);
                if (achouNoCorpo) {
                    const contem = candidatos.filter((el) => {
                        if (!el || (el.closest && el.closest('[data-jusgov-ignore="true"]'))) return false;
                        const t = String(el.innerText || el.textContent || '').trim();
                        return t && (rxAlvo ? rxAlvo.test(t) : t.toLowerCase().includes(alvoLow));
                    });
                    const internosCorpo = contem.filter((el) => !contem.some((o) => o !== el && el.contains && el.contains(o)));
                    if (internosCorpo.length > 0) return internosCorpo;
                    if (corpo && corpo.nodeType === 1) return [corpo];
                }
            }
            if (batidos.length <= 1) return batidos;
            const ehInterativo = (el) => /^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL)$/i.test(el.tagName || '') || (el.hasAttribute && (el.hasAttribute('onclick') || el.getAttribute('role') === 'button' || el.getAttribute('role') === 'menuitem'));
            const internos = batidos.filter((el) => !batidos.some((outro) => outro !== el && el.contains && el.contains(outro)));
            const listaFinal = internos.length > 0 ? internos : batidos;
            return listaFinal.sort((a, b) => (ehInterativo(b) ? 1 : 0) - (ehInterativo(a) ? 1 : 0));
        }

        /* Resolver Descritor Unico no escopo do modulo */
        resolverDescritorUnico(descritorSeletor, contextoDOM, variaveisLocais = {}) {
            if (!descritorSeletor || !contextoDOM || descritorSeletor.desabilitado === true || descritorSeletor.desativado === true) return [];
            let tipo = String(descritorSeletor.tipo || 'css').toLowerCase();
            const exprOriginalRaw = String(descritorSeletor.expressao || '');
            /* Em execucao real, se qualquer variavel condicional do seletor ou dos filtros estiver vazia/indefinida, assume-se que o elemento inexiste */
            const faChk = (descritorSeletor.filtroAtributo && typeof descritorSeletor.filtroAtributo === 'object') ? descritorSeletor.filtroAtributo : null;
            const fontesCondChk = [
                exprOriginalRaw,
                descritorSeletor.filtroTextoExato,
                descritorSeletor.filtroTextoContem,
                descritorSeletor.filtroOwnText,
                descritorSeletor.filtroTitle,
                faChk && faChk.exato,
                faChk && faChk.contem,
                faChk && faChk.valor
            ];
            for (let fc = 0; fc < fontesCondChk.length; fc++) {
                const txtFonte = String(fontesCondChk[fc] ?? '');
                if (!txtFonte || (txtFonte.indexOf('$') === -1 && txtFonte.indexOf('&_') === -1)) continue;
                const tokensVar = txtFonte.match(/(?:\$\$_|\$__|\$_|&_)[A-Za-z0-9_-]+|\$\{[^}]+\}/g);
                if (!tokensVar) continue;
                for (let tv = 0; tv < tokensVar.length; tv++) {
                    const tk = tokensVar[tv];
                    const resTk = String(this.interpolarTemplate(tk, variaveisLocais) ?? '').trim();
                    if (!resTk || resTk === tk) return [];
                }
            }
            let expressaoInterpolada = this.interpolarTemplate(exprOriginalRaw, variaveisLocais);
            if (!expressaoInterpolada) return [];
            /* Mascara coringa "*": quando uma variavel interpolada resolve para "*", casa qualquer texto/palavra em XPath e CSS */
            if (expressaoInterpolada !== exprOriginalRaw && expressaoInterpolada.includes('*')) {
                if (tipo === 'xpath') {
                    expressaoInterpolada = expressaoInterpolada
                        .replace(/translate\s*\(\s*["']\*["']\s*,\s*(?:"[^"]*"|'[^']*')\s*,\s*(?:"[^"]*"|'[^']*')\s*\)/gi, '""')
                        .replace(/(contains\s*\([^,]+,\s*)["']\*["'](\s*\))/gi, '$1""$2')
                        .replace(/=\s*["']\*["']/g, '!= ""');
                } else if (tipo === 'css') {
                    expressaoInterpolada = expressaoInterpolada.replace(/\[([a-zA-Z0-9_:-]+)\s*[*^$~|]?=\s*["']\*["']\s*\]/g, '[$1]');
                }
            }
            if (tipo !== 'xpath' && expressaoInterpolada.includes('>>>')) {
                expressaoInterpolada = expressaoInterpolada.replace(/\s*>>>\s*/g, ' >> ');
            }
            let cadeiaSubida = [];
            if (tipo !== 'xpath' && expressaoInterpolada.includes('<<')) {
                const partesSub = expressaoInterpolada.split('<<').map((s) => s.trim()).filter(Boolean);
                expressaoInterpolada = partesSub.shift() || '';
                cadeiaSubida = partesSub;
                if (!expressaoInterpolada) return [];
            }
            if (expressaoInterpolada.includes('>>')) {
                const segmentos = expressaoInterpolada.split('>>').map((s) => s.trim()).filter(Boolean);
                const tentarResolverCadeia = (raizInit, inicioIdx) => {
                    let docAtual = raizInit;
                    for (let sg = inicioIdx; sg < segmentos.length - 1; sg++) {
                        if (!docAtual) return null;
                        const segStr = segmentos[sg];
                        let elFrame = null;
                        if (segStr.startsWith('/') || segStr.startsWith('(')) {
                            try {
                                const rXp = this.executarSeletorXpath(segStr, docAtual);
                                elFrame = (rXp && rXp.length > 0) ? rXp[0] : null;
                            } catch (_) { elFrame = null; }
                        } else if (typeof docAtual.querySelector === 'function') {
                            try { elFrame = docAtual.querySelector(segStr); } catch (_) { elFrame = null; }
                        }
                        if (!elFrame) return null;
                        try {
                            docAtual = elFrame.contentDocument || (elFrame.contentWindow && elFrame.contentWindow.document) || elFrame.shadowRoot || elFrame;
                        } catch (_) {
                            return null;
                        }
                    }
                    return docAtual;
                };
                let docRes = tentarResolverCadeia(contextoDOM, 0);
                // Se o script/fallback ja estiver executando DENTRO de um iframe intermediario, pula os prefixos de iframe ja atravessados
                const ehDentroIframe = Boolean(contextoDOM && ((contextoDOM.defaultView && contextoDOM.defaultView !== contextoDOM.defaultView.top) || (this.documentoRaiz && contextoDOM !== this.documentoRaiz)));
                if (!docRes && ehDentroIframe && segmentos.length > 1) {
                    for (let skip = 1; skip < segmentos.length; skip++) {
                        const candDoc = (skip === segmentos.length - 1) ? contextoDOM : tentarResolverCadeia(contextoDOM, skip);
                        if (candDoc) {
                            docRes = candDoc;
                            break;
                        }
                    }
                }
                if (!docRes) return [];
                contextoDOM = docRes;
                expressaoInterpolada = segmentos[segmentos.length - 1] || '';
                if (!expressaoInterpolada) return [];
            }
            if (tipo !== 'xpath' && (/^</.test(expressaoInterpolada.trim()) || /\s+class\s+/i.test(expressaoInterpolada) || /\.[A-Za-z0-9_-]+\*$/.test(expressaoInterpolada.trim()))) {
                const conv = this.normalizarExpressaoNaturalOuHtml(expressaoInterpolada);
                tipo = conv.tipo;
                expressaoInterpolada = conv.expressao;
            }

            let elementosBase = [];
            const rodarCssComWildcard = (raizDoc, exprCss) => {
                if (!raizDoc || typeof raizDoc.querySelectorAll !== 'function') return [];
                const tentarQuery = (sel) => {
                    let res = [];
                    try { res = Array.from(raizDoc.querySelectorAll(sel)); } catch (_) { res = []; }
                    if (res.length === 0) {
                        const buscarShadow = (raiz, prof) => {
                            if (!raiz || prof > 4 || typeof raiz.querySelectorAll !== 'function') return;
                            const todos = raiz.querySelectorAll('*');
                            for (let si = 0; si < todos.length; si++) {
                                const sr = todos[si] && todos[si].shadowRoot;
                                if (sr) {
                                    try {
                                        const achados = Array.from(sr.querySelectorAll(sel));
                                        if (achados.length > 0) res.push(...achados);
                                    } catch (_) { }
                                    buscarShadow(sr, prof + 1);
                                }
                            }
                        };
                        buscarShadow(raizDoc, 0);
                    }
                    return res;
                };
                let achados = tentarQuery(exprCss);
                if (achados.length === 0 && />\s*\*+\s*>/.test(exprCss)) {
                    const exprDesc = exprCss.replace(/\s*>\s*\*+\s*>\s*/g, ' ').trim();
                    achados = tentarQuery(exprDesc);
                }
                return achados;
            };

            if (tipo === 'text' || tipo === 'texto' || tipo === 'visual' || tipo === 'tip' || (tipo !== 'xpath' && /^(?:text|texto|visual|tip)\s*:/i.test(expressaoInterpolada))) {
                elementosBase = this.executarSeletorTextoVisual(expressaoInterpolada, contextoDOM);
            } else if (tipo === 'xpath') {
                elementosBase = this.executarSeletorXpath(expressaoInterpolada, contextoDOM);
            } else if (tipo === 'seletor_composto' || tipo === 'composto') {
                elementosBase = this.executarSeletorComposto(expressaoInterpolada, contextoDOM);
            } else {
                if (/:eq\(\d+\)|\[[A-Za-z0-9_-]+![*@~^$]?=|\[[A-Za-z]+@=|\[(?:Text|OwnText|Title)/i.test(expressaoInterpolada)) {
                    elementosBase = this.executarSeletorComposto(expressaoInterpolada, contextoDOM);
                } else {
                    elementosBase = rodarCssComWildcard(contextoDOM, expressaoInterpolada);
                }
            }

            if (cadeiaSubida.length > 0 && elementosBase.length > 0) {
                cadeiaSubida.forEach((selAnc) => {
                    const novos = [];
                    elementosBase.forEach((el) => {
                        if (!el) return;
                        const alvoAnc = selAnc === '*' ? el.parentElement : (el.closest ? el.closest(selAnc) : null);
                        if (alvoAnc && !novos.includes(alvoAnc)) novos.push(alvoAnc);
                    });
                    elementosBase = novos;
                });
            }

            if (descritorSeletor.indice !== undefined && descritorSeletor.indice !== null && descritorSeletor.indice !== '') {
                const strIndice = this.interpolarTemplate(String(descritorSeletor.indice), variaveisLocais);
                const idx = parseInt(strIndice, 10);
                if (!Number.isNaN(idx)) {
                    elementosBase = (idx >= 0 && idx < elementosBase.length) ? [elementosBase[idx]] : [];
                }
            }

            let filtrados = elementosBase.filter(el => this.avaliarFiltrosAdicionais(el, descritorSeletor, variaveisLocais));

            if (descritorSeletor.subSeletorFilho && filtrados.length > 0) {
                const subSeletor = this.interpolarTemplate(String(descritorSeletor.subSeletorFilho), variaveisLocais);
                const subElementos = [];
                for (let i = 0; i < filtrados.length; i++) {
                    try {
                        const sub = filtrados[i].querySelector(subSeletor);
                        if (sub) subElementos.push(sub);
                    } catch (e) { }
                }
                filtrados = subElementos;
            }

            return filtrados;
        }

        resolverTodosUnificado(alvoOuSeletor, raizCustomizada = null, variaveisLocais = {}) {
            if (!alvoOuSeletor) return [];
            const raiz = raizCustomizada || this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            if (!raiz) return [];
            if (typeof alvoOuSeletor === 'object') {
                if (alvoOuSeletor.nodeType === 1) return alvoOuSeletor.isConnected === false ? [] : [alvoOuSeletor];
                if (Array.isArray(alvoOuSeletor.seletores)) return this.localizarTodosElementos(alvoOuSeletor, variaveisLocais, raiz);
                if (alvoOuSeletor.expressao || alvoOuSeletor.seletor) return this.resolverDescritorUnico(alvoOuSeletor, raiz, variaveisLocais);
                return [];
            }
            const expr = String(alvoOuSeletor || '').trim();
            if (!expr) return [];
            if (expr.includes('>>>') || expr.includes('::shadow')) {
                const partes = expr.split(/>>>|::shadow/).map((s) => s.trim()).filter(Boolean);
                let atuais = [raiz];
                for (let i = 0; i < partes.length && atuais.length > 0; i++) {
                    const prox = [];
                    for (let j = 0; j < atuais.length; j++) {
                        const baseBusca = (i > 0 && atuais[j] && atuais[j].shadowRoot) ? atuais[j].shadowRoot : atuais[j];
                        if (!baseBusca) continue;
                        const ach = this.resolverTodosUnificado(partes[i], baseBusca, variaveisLocais);
                        for (let k = 0; k < ach.length; k++) if (!prox.includes(ach[k])) prox.push(ach[k]);
                    }
                    atuais = prox;
                }
                return atuais;
            }
            if (/^aria=/i.test(expr)) {
                const alvoAria = expr.slice(5).trim().toLowerCase();
                if (!alvoAria || typeof raiz.querySelectorAll !== 'function') return [];
                return Array.from(raiz.querySelectorAll('[aria-label], [role], button, a, input, select, textarea')).filter((el) => {
                    const lbl = String((el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title'))) || '').trim().toLowerCase();
                    const txt = String(el.innerText !== undefined ? el.innerText : (el.textContent || '')).trim().toLowerCase();
                    return lbl === alvoAria || lbl.includes(alvoAria) || txt === alvoAria;
                });
            }
            const tipoDet = (expr.startsWith('/') || expr.startsWith('./') || expr.startsWith('../') || expr.startsWith('(')) ? 'xpath' : (/^(?:text|texto|visual|tip)=/i.test(expr) ? 'text' : 'css');
            const achados = this.resolverDescritorUnico({ tipo: tipoDet, expressao: expr }, raiz, variaveisLocais);
            if (achados.length > 0) return achados;
            if (tipoDet === 'css' && typeof raiz.querySelectorAll === 'function') {
                const encontradosShadow = [];
                const visitarShadow = (noRaiz, prof) => {
                    if (!noRaiz || prof > 6 || typeof noRaiz.querySelectorAll !== 'function') return;
                    const todos = noRaiz.querySelectorAll('*');
                    for (let i = 0; i < todos.length; i++) {
                        const sr = todos[i] && todos[i].shadowRoot;
                        if (!sr) continue;
                        const locais = this.resolverDescritorUnico({ tipo: 'css', expressao: expr }, sr, variaveisLocais);
                        for (let k = 0; k < locais.length; k++) if (!encontradosShadow.includes(locais[k])) encontradosShadow.push(locais[k]);
                        visitarShadow(sr, prof + 1);
                    }
                };
                try { visitarShadow(raiz, 0); } catch (_) { }
                if (encontradosShadow.length > 0) return encontradosShadow;
            }
            return [];
        }

        /* Localizar Todos Elementos no escopo do modulo */
        localizarTodosElementos(idOuDefinicaoObjeto, variaveisLocais = {}, raizCustomizada = null) {
            const resolvido = this._resolverReferenciaObjeto(idOuDefinicaoObjeto, variaveisLocais);
            const definicao = resolvido.definicao;
            if (!definicao || typeof definicao !== 'object' || definicao.__paginaDocumento) return [];
            if (definicao.desabilitado === true || definicao.desativado === true) return [];

            const contextoDOM = this.resolverContextoFrames(
                definicao.frames || [],
                raizCustomizada || this.documentoRaiz,
                variaveisLocais
            );
            if (!contextoDOM) return [];

            const aplicarIndiceRef = (arr) => {
                if (resolvido.indiceZero === null || !Array.isArray(arr)) return arr;
                if (arr.length === 0) return [];
                const pos = resolvido.indiceZero < 0 ? (arr.length - 1) : resolvido.indiceZero;
                return (pos >= 0 && pos < arr.length) ? [arr[pos]] : [];
            };

            const listaSeletores = (Array.isArray(definicao.seletores) ? definicao.seletores.slice() : []).sort((a, b) => (Number(a && a.prioridade) || 999) - (Number(b && b.prioridade) || 999));
            for (let i = 0; i < listaSeletores.length; i++) {
                const candidatos = this.resolverDescritorUnico(listaSeletores[i], contextoDOM, variaveisLocais);
                if (candidatos.length > 0) {
                    return aplicarIndiceRef(candidatos);
                }
            }
            /* ADR-016: Travessia profunda de Shadow DOM (#shadow-root abertos) e Iframes same-origin + suporte a >>> / ::shadow / :has() / :is() / :where() */
            const WebDomMod = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
            if (WebDomMod && contextoDOM) {
                for (let i = 0; i < listaSeletores.length; i++) {
                    const desc = listaSeletores[i];
                    const exprBruta = desc && (desc.expressao || desc.seletor || '');
                    if (!exprBruta) continue;
                    const exprInterp = typeof this.interpolarTemplate === 'function' ? this.interpolarTemplate(String(exprBruta), variaveisLocais) : String(exprBruta);
                    const achadosProf = WebDomMod.consultarProfundo(exprInterp, contextoDOM, { incluirShadow: true, incluirIframes: (!Array.isArray(definicao.frames) || definicao.frames.length === 0) });
                    if (achadosProf.length > 0) return aplicarIndiceRef(achadosProf);
                }
            }
            if ((!Array.isArray(definicao.frames) || definicao.frames.length === 0) && contextoDOM && typeof contextoDOM.querySelectorAll === 'function') {
                const subDocs = [];
                const coletar = (dPai, prof) => {
                    if (!dPai || prof > 4 || typeof dPai.querySelectorAll !== 'function') return;
                    /* Coleta shadowRoots abertos nesta raiz */
                    try {
                        const todosNos = dPai.querySelectorAll('*');
                        for (let s = 0; s < todosNos.length; s++) {
                            if (todosNos[s] && todosNos[s].shadowRoot && !subDocs.includes(todosNos[s].shadowRoot)) {
                                subDocs.push(todosNos[s].shadowRoot);
                                coletar(todosNos[s].shadowRoot, prof + 1);
                            }
                        }
                    } catch (_) { }
                    let ifrs = []; try { ifrs = Array.from(dPai.querySelectorAll('iframe, frame')); } catch (_) { }
                    for (let f = 0; f < ifrs.length; f++) {
                        try { const dI = ifrs[f].contentDocument || (ifrs[f].contentWindow && ifrs[f].contentWindow.document); if (dI && !subDocs.includes(dI)) { subDocs.push(dI); coletar(dI, prof + 1); } } catch (_) { }
                    }
                };
                coletar(contextoDOM, 1);
                for (let d = 0; d < subDocs.length; d++) {
                    for (let i = 0; i < listaSeletores.length; i++) {
                        const cs = this.resolverDescritorUnico(listaSeletores[i], subDocs[d], variaveisLocais);
                        if (cs.length > 0) return aplicarIndiceRef(cs);
                    }
                }
            }
            return [];
        }

        /* Definir Auto Cura Ativa mantendo consistencia do estado */
        definirAutoCuraAtiva(ativa = true) {
            this._autoCuraAtiva = Boolean(ativa);
        }

        /* Rotina auxiliar: consumir sinal auto cura usada */
        consumirSinalAutoCuraUsada() {
            const usada = Boolean(this._ultimaAutoCuraUsada);
            this._ultimaAutoCuraUsada = false;
            return usada;
        }

        /* Obter Instancia Auto Cura no escopo do modulo */
        _obterInstanciaAutoCura() {
            if (this._instAutoCura) return this._instAutoCura;
            const ShCls = (typeof self !== 'undefined' && typeof self.JusGovAutomateSelfHealing === 'function')
                ? self.JusGovAutomateSelfHealing
                : ((typeof window !== 'undefined' && typeof window.JusGovAutomateSelfHealing === 'function') ? window.JusGovAutomateSelfHealing : null);
            if (!ShCls) return null;
            this._instAutoCura = new ShCls({
                aoCurar: (alerta) => {
                    this._ultimaAutoCuraUsada = true;
                    try {
                        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('xpath', { acao: 'AUTOMATE_MONITOR_REGISTRAR_AUTOCURA', alerta }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                        }
                    } catch (_) { }
                }
            });
            return this._instAutoCura;
        }

        /* Localizar Elemento no escopo do modulo */
        localizarElemento(idOuDefinicaoObjeto, variaveisLocais = {}, raizCustomizada = null) {
            const chaveObj = typeof idOuDefinicaoObjeto === 'string'
                ? idOuDefinicaoObjeto
                : String((idOuDefinicaoObjeto && (idOuDefinicaoObjeto.id || idOuDefinicaoObjeto.seletor)) || '');
            const todos = this.localizarTodosElementos(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada);
            let escolhido = null;
            if (todos.length === 1) {
                escolhido = todos[0];
            } else if (todos.length > 1) {
                for (let i = 0; i < todos.length; i++) {
                    const el = todos[i];
                    if (!el || el.nodeType !== 1) continue;
                    try {
                        const w = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                        const st = w && typeof w.getComputedStyle === 'function' ? w.getComputedStyle(el) : null;
                        if (!st || (st.display !== 'none' && st.visibility !== 'hidden')) { escolhido = el; break; }
                    } catch (_) {
                        escolhido = el;
                        break;
                    }
                }
                if (!escolhido) escolhido = todos[0];
            }

            /* ARQ-29: Captura assinatura semantica leve quando encontrado; aciona Auto-Cura quando seletor primario falhar */
            const sh = this._autoCuraAtiva === false ? null : this._obterInstanciaAutoCura();
            if (sh && chaveObj) {
                if (!this._assinaturasSemanticasAutoCura) this._assinaturasSemanticasAutoCura = new Map();
                if (escolhido) {
                    const sig = sh.capturarAssinaturaSemantica(escolhido);
                    if (sig) this._assinaturasSemanticasAutoCura.set(chaveObj, sig);
                    return escolhido;
                }
                const sigSalva = this._assinaturasSemanticasAutoCura.get(chaveObj);
                const docBusca = raizCustomizada || this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
                if (sigSalva && docBusca) {
                    const defObj = (typeof this.obterDefinicaoObjeto === 'function') ? this.obterDefinicaoObjeto(chaveObj) : null;
                    const selOrig = (defObj && defObj.seletor) || chaveObj;
                    const resCura = sh.localizarComAutoCura(docBusca, '', sigSalva, { objetoId: chaveObj, seletorOriginal: selOrig });
                    if (resCura && resCura.elemento) return resCura.elemento;
                }
                /* P4 Failback textual normalizado via XPath quando o objeto possuir descricao/rotulo curto */
                if (!escolhido && docBusca && typeof docBusca.evaluate === 'function') {
                    const defP4 = (typeof this.obterDefinicaoObjeto === 'function') ? this.obterDefinicaoObjeto(chaveObj) : null;
                    const txtP4 = String((defP4 && (defP4.textoEsperado || defP4.rotulo)) || '').trim();
                    if (txtP4.length >= 3 && txtP4.length <= 45) {
                        try {
                            const lit = txtP4.includes('"') ? `'${txtP4.replace(/'/g, '')}'` : `"${txtP4}"`;
                            const noXp = docBusca.evaluate(`//*[self::button or self::a or self::input or @role="button"][contains(normalize-space(), ${lit})]`, docBusca, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
                            if (noXp) return noXp;
                        } catch (_) { }
                    }
                }
            }
            return escolhido;
        }

        /* Rotina auxiliar: contem elemento */
        contemElemento(idOuDefinicaoObjeto, variaveisLocais = {}, raizCustomizada = null) {
            return this.localizarElemento(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada) !== null;
        }

        /* Obter Titulo Pagina no escopo do modulo */
        obterTituloPagina(raizCustomizada = null) {
            const doc = raizCustomizada || this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            if (doc && typeof doc.title === 'string' && doc.title.trim()) return doc.title.trim();
            try {
                if (typeof window !== 'undefined' && window.top && window.top.document && window.top.document.title) {
                    return String(window.top.document.title).trim();
                }
            } catch (_) { }
            return '';
        }

        /* Extrair Numero De Texto no escopo do modulo */
        extrairNumeroDeTexto(txt) {
            const s = String(txt || '');
            const m = s.match(/-?\d{1,3}(?:\.\d{3})+,\d+|-?\d+(?:[.,]\d+)?/);
            if (!m) return null;
            const bruto = m[0];
            const norm = (bruto.includes('.') && bruto.includes(',')) ? bruto.replace(/\./g, '').replace(',', '.') : bruto.replace(',', '.');
            const n = Number(norm);
            return Number.isFinite(n) ? n : null;
        }

        /* Obter Detalhe Elemento no escopo do modulo */
        obterDetalheElemento(idOuDefinicaoObjeto, nomeAtributo = 'Own Text', variaveisLocais = {}, raizCustomizada = null) {
            const attrNorm = String(nomeAtributo || 'Own Text').trim().toLowerCase();
            if (attrNorm === 'pagetitle' || idOuDefinicaoObjeto === '__page__') {
                return this.obterTituloPagina(raizCustomizada);
            }
            if (attrNorm === 'count' || attrNorm === 'quantidade') {
                return String(this.localizarTodosElementos(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada).length);
            }
            if (attrNorm === 'exists' || attrNorm === 'existe') {
                return String(this.contemElemento(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada));
            }
            const elemento = this.localizarElemento(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada);
            if (attrNorm === 'hasnumber' || attrNorm === 'temnumero') {
                if (!elemento) return 'false';
                return String(/\d/.test(this.extrairTextoElemento(elemento, false) || String(elemento.value || '')));
            }
            if (!elemento) return null;

            if (attrNorm === 'number' || attrNorm === 'numero') {
                const num = this.extrairNumeroDeTexto(this.extrairTextoElemento(elemento, false) || String(elemento.value || ''));
                return num !== null ? String(num) : null;
            }
            if (attrNorm === 'own text' || attrNorm === 'owntext') {
                return this.extrairTextoElemento(elemento, true);
            }
            if (attrNorm === 'title') {
                return this.extrairTitleElemento(elemento);
            }
            if (attrNorm === 'text' || attrNorm === 'innertext' || attrNorm === 'textcontent') {
                return this.extrairTextoElemento(elemento, false);
            }
            if (attrNorm === 'value') {
                return elemento.value !== undefined ? String(elemento.value) : String(elemento.getAttribute('value') || '');
            }
            /* ADR-016: APIs DOM nativas (DOMRect, visibilidade, sobreposição e dataset) */
            const WebDomModDet = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
            if (attrNorm === 'rect' || attrNorm === 'domrect') {
                return JSON.stringify(WebDomModDet ? WebDomModDet.obterDomRect(elemento) : (elemento.getBoundingClientRect ? elemento.getBoundingClientRect() : {}));
            }
            if (attrNorm === 'visible' || attrNorm === 'visivel') {
                return String(Boolean(WebDomModDet ? WebDomModDet.obterDomRect(elemento).visivel : (elemento.getBoundingClientRect && elemento.getBoundingClientRect().width > 0)));
            }
            if (attrNorm === 'obscured' || attrNorm === 'sobreposto') {
                return String(Boolean(WebDomModDet ? WebDomModDet.obterDomRect(elemento).sobreposto : false));
            }
            if (attrNorm === 'dataset') {
                return JSON.stringify(WebDomModDet ? WebDomModDet.lerDataset(elemento) : Object.assign({}, elemento.dataset || {}));
            }
            if (attrNorm.startsWith('dataset.')) {
                const kDs = nomeAtributo.trim().slice(8);
                return WebDomModDet ? WebDomModDet.lerDataset(elemento, kDs) : String((elemento.dataset && elemento.dataset[kDs]) || '');
            }
            if (attrNorm === 'checked' || attrNorm === 'disabled' || attrNorm === 'selected' || attrNorm === 'readonly' || attrNorm === 'hidden') {
                const propReal = attrNorm === 'readonly' ? 'readOnly' : attrNorm;
                if (propReal in elemento) return String(Boolean(elemento[propReal]));
                return String(Boolean(elemento.hasAttribute(attrNorm)));
            }
            const valorAttr = elemento.getAttribute(nomeAtributo);
            if (valorAttr !== null && valorAttr !== undefined) return String(valorAttr);
            const propDireta = elemento[nomeAtributo];
            return propDireta !== undefined && propDireta !== null ? String(propDireta) : '';
        }

        /**
         * Executa clique físico/sintetico sobre um elemento localizado (`PressButton` / `ClickElementInWebPage`).
         * @param {string|Object} idOuDefinicaoObjeto
         * @param {Object} [variaveisLocais]
         * @param {Document|Element} [raizCustomizada]
         * @returns {boolean}
         */
        clicarElemento(idOuDefinicaoObjeto, variaveisLocais = {}, raizCustomizada = null) {
            let elemento = this.localizarElemento(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada);
            if (!elemento) return false;
            if (/^(i|svg|path|use)$/i.test(elemento.tagName || '') && elemento.closest) {
                const interativoPai = elemento.closest('a, button, [role="button"], [onclick]');
                if (interativoPai) elemento = interativoPai;
            }

            try {
                if (typeof elemento.focus === 'function') {
                    elemento.focus({ preventScroll: true });
                }
            } catch (e) {
                // ignora falha de focus
            }

            /* ADR-016: Clique realista com PointerEvent + MouseEvent + composed: true (React/Angular/Vue/Shadow DOM) */
            const WebDomModClk = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
            if (WebDomModClk && typeof WebDomModClk.clicarRealista === 'function') {
                if (WebDomModClk.clicarRealista(elemento)) return true;
            }
            try {
                if (typeof elemento.click === 'function') {
                    if (elemento.tagName === 'A' && /^javascript:/i.test(String((elemento.getAttribute && elemento.getAttribute('href')) || '').trim())) { elemento.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: (elemento.ownerDocument && elemento.ownerDocument.defaultView) || window })); } else { elemento.click(); }
                    return true;
                }
            } catch (eClick) {
                // fallback para MouseEvent
            }

            try {
                const doc = elemento.ownerDocument || this.documentoRaiz;
                if (doc && typeof doc.createEvent === 'function') {
                    const evt = doc.createEvent('MouseEvents');
                    evt.initEvent('click', true, true);
                    elemento.dispatchEvent(evt);
                    return true;
                }
            } catch (eEvt) {
                // ignora
            }
            return false;
        }

        /**
         * Preenche um campo de texto compatível com Angular/RichFaces/JSF do PJe (`PopulateTextField`).
         * @param {string|Object} idOuDefinicaoObjeto
         * @param {string} texto
         * @param {Object} [variaveisLocais]
         * @param {Document|Element} [raizCustomizada]
         * @returns {boolean}
         */
        preencherCampoTexto(idOuDefinicaoObjeto, texto, variaveisLocais = {}, raizCustomizada = null) {
            const elemento = this.localizarElemento(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada);
            if (!elemento) return false;

            const valorFinal = this.interpolarTemplate(String(texto !== undefined && texto !== null ? texto : ''), variaveisLocais);
            try {
                if (typeof elemento.focus === 'function') {
                    elemento.focus({ preventScroll: true });
                }
                const win = (elemento.ownerDocument && elemento.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                const tagUp = String(elemento.tagName || '').toUpperCase();
                const prototipoAlvo = win
                    ? (tagUp === 'TEXTAREA' && win.HTMLTextAreaElement ? win.HTMLTextAreaElement.prototype : (tagUp === 'SELECT' && win.HTMLSelectElement ? win.HTMLSelectElement.prototype : (win.HTMLInputElement ? win.HTMLInputElement.prototype : null)))
                    : null;
                const descritorValue = prototipoAlvo ? Object.getOwnPropertyDescriptor(prototipoAlvo, 'value') : null;
                if (descritorValue && typeof descritorValue.set === 'function') {
                    descritorValue.set.call(elemento, valorFinal);
                } else {
                    elemento.value = valorFinal;
                }
                elemento.setAttribute('value', valorFinal);

                const WebDomModFill = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
                if (WebDomModFill && typeof WebDomModFill.preencherRealista === 'function') {
                    return WebDomModFill.preencherRealista(elemento, valorFinal);
                }
                const disparar = (tipoEvento) => {
                    if (typeof Event === 'function') {
                        elemento.dispatchEvent(new Event(tipoEvento, { bubbles: true, cancelable: true, composed: true }));
                    }
                };
                disparar('input');
                disparar('change');
                disparar('keyup');
                disparar('blur');
                return true;
            } catch (ePopulate) {
                try {
                    elemento.value = valorFinal;
                    return true;
                } catch (e2) {
                    return false;
                }
            }
        }

        /* Resolver Escopo Container no escopo do modulo */
        resolverEscopoContainer(caminhoContainers, raizInicial = null, variaveisLocais = {}) {
            const lista = Array.isArray(caminhoContainers) ? caminhoContainers : String(caminhoContainers || '').split('>>').map((s) => s.trim()).filter(Boolean);
            return this.resolverContextoFrames(lista, raizInicial, variaveisLocais);
        }

        /* Listar Containers Navegaveis no escopo do modulo */
        listarContainersNavegaveis(raiz = null) {
            const doc = raiz || this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            if (!doc || typeof doc.querySelectorAll !== 'function') return [];
            const encontrados = [];
            try {
                const nos = doc.querySelectorAll('iframe, frame, [role="dialog"], [role="region"], [role="tabpanel"], main, dialog, *');
                for (let i = 0; i < nos.length; i++) {
                    const el = nos[i];
                    const tag = (el.tagName || '').toLowerCase();
                    const id = el.id ? ('#' + el.id) : '';
                    const cls = (typeof el.className === 'string' && el.className.trim()) ? ('.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')) : '';
                    const ehShadowHost = Boolean(el && el.shadowRoot);
                    const ehContainer = ehShadowHost || tag === 'iframe' || tag === 'frame' || tag === 'main' || tag === 'dialog' || ['dialog', 'region', 'tabpanel'].includes(String(el.getAttribute('role') || ''));
                    if (!ehContainer) continue;
                    encontrados.push({ tipo: ehShadowHost ? 'shadow_host' : ((tag === 'iframe' || tag === 'frame') ? tag : 'caixa_navegavel'), seletor: tag + (id || cls), titulo: el.getAttribute('title') || el.getAttribute('aria-label') || el.name || '' });
                }
            } catch (_) { }
            return encontrados;
        }

        /* Rotina auxiliar: clicar texto cascata */
        clicarTextoCascata(idOuDefinicaoObjeto, textoOuRegex, modo = 'cascata', variaveisLocais = {}, raizCustomizada = null) {
            const todos = this.localizarTodosElementos(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada);
            if (!todos.length) return { clicado: false, nivel: 0, elemento: null };
            const alvoBruto = String(textoOuRegex || '').trim();
            if (!alvoBruto) return { clicado: false, nivel: 0, elemento: null };
            const normTxt = (el) => String(this.extrairTextoElemento(el, false) || (el.getAttribute ? el.getAttribute('title') : '') || '').trim();
            const testarNivel = (nivel) => {
                for (let i = 0; i < todos.length; i++) {
                    const txt = normTxt(todos[i]);
                    if (nivel === 1 && txt === alvoBruto) return todos[i];
                    if (nivel === 2) {
                        try { if (new RegExp('^' + alvoBruto + '$', 'i').test(txt)) return todos[i]; } catch (_) { }
                    }
                    if (nivel === 3) {
                        try { if (new RegExp('(^' + alvoBruto + '|' + alvoBruto + '$)', 'i').test(txt)) return todos[i]; } catch (_) { }
                    }
                    if (nivel === 4) {
                        try { if (new RegExp(alvoBruto, 'i').test(txt)) return todos[i]; } catch (_) { if (txt.toLowerCase().includes(alvoBruto.toLowerCase())) return todos[i]; }
                    }
                }
                return null;
            };
            const mLow = String(modo || 'cascata').toLowerCase();
            const ordem = mLow === 'exato' ? [1]
                : (mLow === 'regex_exato' ? [2]
                    : (mLow === 'regex_bordas' ? [3]
                        : (mLow === 'regex_contem' ? [4] : [1, 2, 3, 4])));
            for (let oi = 0; oi < ordem.length; oi++) {
                const el = testarNivel(ordem[oi]);
                if (el) {
                    try { el.click(); } catch (_) { }
                    return { clicado: true, nivel: ordem[oi], elemento: el };
                }
            }
            return { clicado: false, nivel: 0, elemento: null };
        }

        /* Rotina auxiliar: clicar por padrao */
        clicarPorPadrao(idOuDefinicaoObjeto, padraoRegex, opcoes = {}, variaveisLocais = {}, raizCustomizada = null) {
            const todos = this.localizarTodosElementos(idOuDefinicaoObjeto, variaveisLocais, raizCustomizada);
            if (!todos.length) return 0;
            const atributo = String((opcoes && opcoes.atributo) || 'text').toLowerCase();
            const ignoreCase = Boolean(opcoes && opcoes.ignoreCase);
            const limite = (opcoes && typeof opcoes.limite === 'number') ? opcoes.limite : 1;
            let rx = null;
            try { rx = new RegExp(String(padraoRegex || ''), ignoreCase ? 'i' : ''); } catch (_) { return 0; }
            let clicados = 0;
            for (let i = 0; i < todos.length; i++) {
                const el = todos[i];
                const val = atributo === 'title'
                    ? String((el.getAttribute ? el.getAttribute('title') : '') || '')
                    : (atributo === 'text' ? String(this.extrairTextoElemento(el, false) || '') : String((el.getAttribute ? el.getAttribute(atributo) : '') || ''));
                if (rx.test(val)) {
                    try { el.click(); clicados++; } catch (_) { }
                    if (limite > 0 && clicados >= limite) break;
                }
            }
            return clicados;
        }
    }

        const _ext_JusGovAutomateSeletores = [
        { g: 'JusGovLibSeletorComposto', p: './lib-seletor-composto.js' },
        { g: 'JusGovAutomateSeletoresCompostos', p: './lib-seletor-composto.js' }
    ];
    for (let i = 0; i < _ext_JusGovAutomateSeletores.length; i++) {
        const it = _ext_JusGovAutomateSeletores[i];
        const Cls = (typeof self !== 'undefined' && typeof self[it.g] === 'function')
            ? self[it.g]
            : ((typeof require === 'function') ? (() => { try { return require(it.p); } catch (_) { return null; } })() : null);
        if (Cls && typeof Cls.instalarEm === 'function') {
            Cls.instalarEm(JusGovAutomateSeletores.prototype);
        }
    }

    JusGovAutomateSeletores.criarDialogoSeletor = function criarDialogoSeletor() {
        const g = typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : {});
        const Cls = g.JusGovLibSeletorDialogo || g.JusGovDialogoMapeamentoRegra;
        return typeof Cls === 'function' ? new Cls() : null;
    };
    JusGovAutomateSeletores.criarExtratores = function criarExtratores() {
        const g = typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : {});
        const Cls = g.JusGovLibSeletorExtratores || g.JusGovXPathExtratores;
        return typeof Cls === 'function' ? new Cls() : null;
    };

    Object.freeze(JusGovAutomateSeletores.prototype);
    return JusGovAutomateSeletores;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_seletor";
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
            origem: "src/lib-seletor/lib-seletor.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
