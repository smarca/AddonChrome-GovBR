/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca de Seletores DOM/XPath
- Origem: src/lib-seletor/lib-seletor-extratores.js
- Hash: 5585f947693b7cc4d5208ddc751c6002
- Sign: 52217d047b9daeed7e7ab9abd43862c02e41a6f8e3fc0d3169c4d70e12990547
- ============================================================================ */

/*
 * MÓDULO: MOD-XPATH - Extratores Recursivos de XPath/CSS, Trilha DOM e Sugestões
 *
 * @MAPA-IA:
 * - Arquivo: src/lib-seletor/lib-seletor-extratores.js
 * - Classe Exportada: XPathExtratores (self.JusGovXPathExtratores) extends BaseModulo
 * - Métodos Públicos: _obterTagSegura, _obterFrameAncestral, extrairCaminhoXPathAbsolutoLocal, extrairCaminhoXPathNormal, extrairCaminhoXPathAbsoluto, extrairCaminhoXPathRelativo, _dividirXPathPorIframes, avaliarXPathCrossFrame, avaliarCssCrossFrame, _escaparIdentCss, _obterClassesOrdenadasCss, extrairSeletorCssSimplificado, isRegraMuitoCurta, extrairSeletorCssSimples, extrairSeletorCss2, construirTrilhaElementos, formatarTagDetalhada, contarCorrespondenciasRegra, _escaparXPathLiteral, gerarSugestoesSeletor, static instalarEm(proto)
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP), ARQ-10 (Seção 6.259)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        const exp = fabrica(raiz);
        raiz.JusGovLibSeletorExtratores = exp;
        raiz.JusGovXPathExtratores = exp;
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'BaseFallback'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    class XPathExtratores extends Base {
        constructor() {
            super('XPathExtratores');
        }

        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(XPathExtratores.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(XPathExtratores.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        _obterTagSegura(el) {
            try {
                if (!el || typeof el.tagName !== 'string') return '';
                return el.tagName.toLowerCase();
            } catch (_) {
                return '';
            }
        }

        _obterFrameAncestral(el) {
            try {
                const doc = el && el.ownerDocument;
                const win = doc && doc.defaultView;
                if (!win || win === win.top) return null;
                const fe = win.frameElement;
                return (fe && fe.nodeType === Node.ELEMENT_NODE) ? fe : null;
            } catch (_) {
                return null;
            }
        }

        /**
         * Extrai o caminho XPath indexado local ao documento do elemento (sem subir iframes pais).
         */
        extrairCaminhoXPathAbsolutoLocal(el) {
            try {
                if (!el || el.nodeType !== Node.ELEMENT_NODE) return '';
                const tagBase = this._obterTagSegura(el);
                if (!tagBase) return '';
                if (tagBase === 'html') return '/html';
                if (tagBase === 'body') return '/html/body';

                let caminho = '';
                let atual = el;
                while (atual && atual.nodeType === Node.ELEMENT_NODE) {
                    const tag = this._obterTagSegura(atual);
                    if (!tag || tag === 'html') break;
                    let index = 1;
                    let irmao = atual.previousElementSibling;
                    while (irmao) {
                        if (this._obterTagSegura(irmao) === tag) {
                            index++;
                        }
                        irmao = irmao.previousElementSibling;
                    }
                    caminho = `/${tag}[${index}]` + caminho;
                    atual = atual.parentElement;
                }
                return '/html' + caminho;
            } catch (_) {
                return '';
            }
        }

        /**
         * Extrai o XPath absoluto "normal" (direto no documento local, omitindo [1] quando filho único da mesma tag).
         */
        extrairCaminhoXPathNormal(el) {
            try {
                if (!el || el.nodeType !== Node.ELEMENT_NODE) return '';
                const tagBase = this._obterTagSegura(el);
                if (!tagBase) return '';
                if (tagBase === 'html') return '/html';
                if (tagBase === 'body') return '/html/body';

                const partes = [];
                let atual = el;
                while (atual && atual.nodeType === Node.ELEMENT_NODE) {
                    const tag = this._obterTagSegura(atual);
                    if (!tag || tag === 'html') break;
                    let index = 1;
                    let temIrmaoMesmaTag = false;
                    let ant = atual.previousElementSibling;
                    while (ant) {
                        if (this._obterTagSegura(ant) === tag) {
                            temIrmaoMesmaTag = true;
                            index++;
                        }
                        ant = ant.previousElementSibling;
                    }
                    if (!temIrmaoMesmaTag) {
                        let prox = atual.nextElementSibling;
                        while (prox) {
                            if (this._obterTagSegura(prox) === tag) {
                                temIrmaoMesmaTag = true;
                                break;
                            }
                            prox = prox.nextElementSibling;
                        }
                    }
                    partes.unshift(temIrmaoMesmaTag ? `${tag}[${index}]` : tag);
                    atual = atual.parentElement;
                }
                return '/html/' + partes.join('/');
            } catch (_) {
                return '';
            }
        }

        /**
         * Extrai o XPath Completo recursivo reverso (padrão): parte do elemento e sobe recursivamente
         * pelos pais e por todos os <iframe> ancestrais até o documento raiz.
         */
        extrairCaminhoXPathAbsoluto(el) {
            try {
                const caminhoLocal = this.extrairCaminhoXPathAbsolutoLocal(el);
                if (!caminhoLocal) return '';
                const framePai = this._obterFrameAncestral(el);
                if (framePai) {
                    const prefixoFrame = this.extrairCaminhoXPathAbsoluto(framePai);
                    if (prefixoFrame) return `${prefixoFrame}${caminhoLocal}`;
                }
                return caminhoLocal;
            } catch (_) {
                return '';
            }
        }

        /**
         * Extrai o XPath Simplificado (relativo com //, ancorado em @id, atributo ou cauda curta local,
         * nunca igual ao XPath Completo recursivo reverso).
         */
        extrairCaminhoXPathRelativo(el) {
            try {
                if (!el || el.nodeType !== Node.ELEMENT_NODE) return '';
                if (el.id && typeof el.id === 'string' && el.id.trim()) {
                    return `//*[@id=${this._escaparXPathLiteral(el.id.trim())}]`;
                }
                const docLocal = el.ownerDocument || (typeof document !== 'undefined' ? document : null);
                const bodyLocal = docLocal ? docLocal.body : null;
                const docElLocal = docLocal ? docLocal.documentElement : null;
                const tagAlvo = this._obterTagSegura(el);
                if (!tagAlvo) return '';
                if (tagAlvo === 'html') return '//html';
                if (tagAlvo === 'body') {
                    const clsBody = this._obterClassesOrdenadasCss(el);
                    if (clsBody.length > 0) {
                        const litClsB = this._escaparXPathLiteral(` ${clsBody[0]} `);
                        return `//body[contains(concat(" ", normalize-space(@class), " "), ${litClsB})]`;
                    }
                    return '//body';
                }

                const segmentosAbaixoBody = [];
                let atual = el;
                let caminhoRel = '';
                while (atual && atual.nodeType === Node.ELEMENT_NODE && atual !== bodyLocal && atual !== docElLocal) {
                    if (atual !== el && atual.id && typeof atual.id === 'string' && atual.id.trim()) {
                        return `//*[@id=${this._escaparXPathLiteral(atual.id.trim())}]` + caminhoRel;
                    }
                    const tag = this._obterTagSegura(atual);
                    if (!tag || tag === 'html' || tag === 'body') break;
                    let index = 1;
                    let irmao = atual.previousElementSibling;
                    while (irmao) {
                        if (this._obterTagSegura(irmao) === tag) {
                            index++;
                        }
                        irmao = irmao.previousElementSibling;
                    }
                    const seg = `${tag}[${index}]`;
                    segmentosAbaixoBody.unshift(seg);
                    caminhoRel = `/${seg}` + caminhoRel;
                    atual = atual.parentElement;
                }

                const attrsUnicos = ['name', 'data-testid', 'aria-label', 'placeholder', 'title', 'role'];
                for (let a = 0; a < attrsUnicos.length; a++) {
                    const nomeAttr = attrsUnicos[a];
                    const valAttr = el.getAttribute && el.getAttribute(nomeAttr);
                    if (valAttr && valAttr.trim() && valAttr.length <= 60) {
                        const exprAttr = `//${tagAlvo}[@${nomeAttr}=${this._escaparXPathLiteral(valAttr.trim())}]`;
                        if (docLocal && typeof docLocal.evaluate === 'function') {
                            try {
                                const snapA = docLocal.evaluate(exprAttr, docLocal, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                                if (snapA && snapA.snapshotLength === 1 && snapA.snapshotItem(0) === el) return exprAttr;
                            } catch (_) { }
                        }
                    }
                }

                if (docLocal && typeof docLocal.evaluate === 'function' && segmentosAbaixoBody.length > 0) {
                    const maxJanela = Math.min(segmentosAbaixoBody.length, 4);
                    for (let tam = Math.min(2, segmentosAbaixoBody.length); tam <= maxJanela; tam++) {
                        const cauda = '//' + segmentosAbaixoBody.slice(-tam).join('/');
                        try {
                            const snapC = docLocal.evaluate(cauda, docLocal, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                            if (snapC && snapC.snapshotLength === 1 && snapC.snapshotItem(0) === el) {
                                return cauda;
                            }
                        } catch (_) { }
                    }
                }

                if (segmentosAbaixoBody.length > 0) {
                    const caudaCurta = segmentosAbaixoBody.slice(-3).join('/');
                    return segmentosAbaixoBody.length <= 3 ? `//body/${caudaCurta}` : `//${caudaCurta}`;
                }
                return `//${tagAlvo}`;
            } catch (_) {
                return '';
            }
        }

        _escaparIdentCss(ident) {
            const val = String(ident || '').trim();
            if (!val) return '';
            try {
                return (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
                    ? CSS.escape(val)
                    : val.replace(/([^\w-])/g, '\\$1');
            } catch (_) {
                return val.replace(/([^\w-])/g, '\\$1');
            }
        }

        _obterClassesOrdenadasCss(el) {
            try {
                if (!el || !el.classList) return [];
                const todas = Array.from(el.classList).filter(c => c && !c.startsWith('jusgov') && !c.startsWith('ng-') && !c.startsWith('v-'));
                const limpas = todas.filter(c => !c.includes(':') && !c.includes('[') && !c.includes('/'));
                const fallback = todas.filter(c => c.includes(':') || c.includes('[') || c.includes('/'));
                return [...limpas, ...fallback];
            } catch (_) {
                return [];
            }
        }

        extrairSeletorCssSimplificado(el) {
            if (!el || el.nodeType !== Node.ELEMENT_NODE) return '';
            if (el.id && typeof el.id === 'string' && el.id.trim()) {
                return `#${this._escaparIdentCss(el.id.trim())}`;
            }

            const partes = [];
            let atual = el;
            let profundidade = 0;
            while (atual && atual.nodeType === Node.ELEMENT_NODE && profundidade < 5) {
                profundidade++;
                const tag = atual.tagName.toLowerCase();
                if (tag === 'body' || tag === 'html') break;

                if (atual.id && typeof atual.id === 'string' && atual.id.trim()) {
                    partes.unshift(`#${this._escaparIdentCss(atual.id.trim())}`);
                    break;
                }

                let descritor = tag;
                const classesValidas = this._obterClassesOrdenadasCss(atual).filter(c => !c.includes(':'));
                if (classesValidas.length > 0) {
                    descritor += '.' + classesValidas.slice(0, 2).map(c => this._escaparIdentCss(c)).join('.');
                }

                let irmao = atual.previousElementSibling;
                let index = 1;
                let temIrmaosMesmaTag = false;
                while (irmao) {
                    if (irmao.tagName.toLowerCase() === tag) {
                        temIrmaosMesmaTag = true;
                        index++;
                    }
                    irmao = irmao.previousElementSibling;
                }
                if (!temIrmaosMesmaTag) {
                    let prox = atual.nextElementSibling;
                    while (prox) {
                        if (prox.tagName.toLowerCase() === tag) {
                            temIrmaosMesmaTag = true;
                            break;
                        }
                        prox = prox.nextElementSibling;
                    }
                }
                if (temIrmaosMesmaTag) {
                    descritor += `:nth-of-type(${index})`;
                }

                partes.unshift(descritor);
                atual = atual.parentElement;
            }

            return partes.join(' > ') || el.tagName.toLowerCase();
        }

        isRegraMuitoCurta(expressao) {
            if (!expressao || typeof expressao !== 'string') return true;
            const limpa = expressao.trim().toLowerCase();
            return limpa === '/html' || limpa === '/html/body' || limpa === 'html' || limpa === 'body';
        }

        extrairSeletorCssSimples(el) {
            try {
                if (!el || el.nodeType !== Node.ELEMENT_NODE) return '';
                if (el.id && typeof el.id === 'string' && el.id.trim()) {
                    return `#${this._escaparIdentCss(el.id.trim())}`;
                }
                const classes = this._obterClassesOrdenadasCss(el).filter(c => !c.includes(':'));
                if (classes.length > 0) {
                    return '.' + classes.slice(0, 3).map(c => this._escaparIdentCss(c)).join('.');
                }
                return this._obterTagSegura(el);
            } catch (_) {
                return '';
            }
        }

        extrairSeletorCss2(el) {
            try {
                if (!el || el.nodeType !== Node.ELEMENT_NODE) return '';
                const partes = [];
                let atual = el;
                while (atual && atual.nodeType === Node.ELEMENT_NODE) {
                    const tag = this._obterTagSegura(atual);
                    if (!tag) break;
                    if (tag === 'html') {
                        partes.unshift('html');
                        break;
                    }
                    let indice = 1;
                    let irmao = atual.previousElementSibling;
                    while (irmao) {
                        indice++;
                        irmao = irmao.previousElementSibling;
                    }
                    partes.unshift(`${tag}:nth-child(${indice})`);
                    atual = atual.parentElement;
                }
                const localCss = partes.join(' > ');
                /* BUG-130: Sobe recursivamente pelos iframes ancestrais até o documento raiz */
                const framePai = this._obterFrameAncestral(el);
                if (framePai && localCss) {
                    const prefixoFrame = this.extrairSeletorCss2(framePai);
                    if (prefixoFrame) return `${prefixoFrame} > ${localCss}`;
                }
                return localCss;
            } catch (_) {
                return '';
            }
        }

        /**
         * Constrói a trilha hierárquica completa do <html> até o elemento alvo,
         * atravessando recursivamente iframes ancestrais (BUG-130),
         * incluindo o índice XPath entre irmãos de mesma tag em cada degrau.
         * @param {Element} el
         * @returns {Array<{el: Element, tag: string, segmentoXPath: string, segmentoTag: string}>}
         */
        construirTrilhaElementos(el) {
            try {
                if (!el || el.nodeType !== Node.ELEMENT_NODE) return [];
                const trilha = [];
                let atual = el;
                while (atual && atual.nodeType === Node.ELEMENT_NODE) {
                    const tag = this._obterTagSegura(atual);
                    if (!tag) break;
                    if (tag === 'html') {
                        trilha.unshift({
                            el: atual,
                            tag,
                            segmentoXPath: 'html',
                            segmentoTag: '<html>'
                        });
                        const framePai = this._obterFrameAncestral(atual);
                        if (framePai) {
                            const trilhaPai = this.construirTrilhaElementos(framePai);
                            if (trilhaPai.length > 0) {
                                return [...trilhaPai, ...trilha];
                            }
                        }
                        break;
                    }
                    let index = 1;
                    let irmao = atual.previousElementSibling;
                    while (irmao) {
                        if (this._obterTagSegura(irmao) === tag) {
                            index++;
                        }
                        irmao = irmao.previousElementSibling;
                    }
                    trilha.unshift({
                        el: atual,
                        tag,
                        segmentoXPath: `${tag}[${index}]`,
                        segmentoTag: `<${tag}>`
                    });
                    atual = atual.parentElement;
                }
                return trilha;
            } catch (_) {
                return [];
            }
        }

        /**
         * Formata uma representação HTML detalhada do elemento selecionado
         * exibindo tag e principais atributos (id, name, type, role, class, etc.).
         * @param {Element} el
         * @returns {{completo: string, resumido: string}}
         */
        formatarTagDetalhada(el) {
            try {
                if (!el || el.nodeType !== Node.ELEMENT_NODE) {
                    return { completo: '', resumido: '' };
                }
                const tag = this._obterTagSegura(el);
                if (!tag) return { completo: '', resumido: '' };
                const partes = [tag];
                const classesEl = Array.from(el.classList || []).filter(c => c && !c.startsWith('jusgov-'));
                const attrsOrdem = ['id', 'name', 'type', 'role', 'aria-label', 'data-testid', 'title', 'href'];
                attrsOrdem.forEach((nomeAttr) => {
                    const val = nomeAttr === 'id' ? el.id : (el.getAttribute && el.getAttribute(nomeAttr));
                    if (val && typeof val === 'string' && val.trim()) {
                        partes.push(`${nomeAttr}="${val.trim()}"`);
                    }
                });
                if (classesEl.length > 0) {
                    partes.push(`class="${classesEl.join(' ')}"`);
                }
                const completo = `<${partes.join(' ')}>`;
                return { completo, resumido: completo };
            } catch (_) {
                return { completo: '', resumido: '' };
            }
        }

        /**
         * Divide uma expressão XPath cross-frame em segmentos por fronteira de <iframe> (/.../iframe[n]/html...).
         */
        _dividirXPathPorIframes(expressao) {
            const expr = String(expressao || '').trim();
            if (!expr) return [];
            if (expr.includes('>>')) {
                return expr.split(/\s*>>\s*/).map((s) => s.trim()).filter(Boolean);
            }
            const partes = [];
            const rx = /(\/iframe(?:\[[^\]]*\])?)(?=\/html(?:\[\d+\])?(?:\/|\[|$))/gi;
            let ultimoIndice = 0;
            let m;
            while ((m = rx.exec(expr)) !== null) {
                const fimIframe = m.index + m[1].length;
                partes.push(expr.slice(ultimoIndice, fimIframe));
                ultimoIndice = fimIframe;
            }
            partes.push(expr.slice(ultimoIndice));
            return partes.filter(Boolean);
        }

        _obterDocumentosAncestraisAcessiveis(docBase) {
            const lista = [];
            let atual = docBase || (typeof document !== 'undefined' ? document : null);
            const visitados = new Set();
            while (atual && !visitados.has(atual)) {
                visitados.add(atual);
                lista.unshift(atual);
                try {
                    const win = atual.defaultView;
                    if (!win || win === win.top) break;
                    const fe = win.frameElement;
                    if (!fe || !fe.ownerDocument) break;
                    atual = fe.ownerDocument;
                } catch (_) {
                    break;
                }
            }
            return lista;
        }

        _coletarSubDocumentosAcessiveis(docRaiz, limite = 25) {
            const docs = [];
            if (!docRaiz) return docs;
            const visitados = new Set([docRaiz]);
            const fila = [docRaiz];
            while (fila.length > 0 && docs.length < limite) {
                const d = fila.shift();
                docs.push(d);
                try {
                    const iframes = d.querySelectorAll ? d.querySelectorAll('iframe, frame') : [];
                    for (let i = 0; i < iframes.length; i++) {
                        const ifr = iframes[i];
                        try {
                            const subDoc = ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document);
                            if (subDoc && !visitados.has(subDoc)) {
                                visitados.add(subDoc);
                                fila.push(subDoc);
                            }
                        } catch (_) { }
                    }
                } catch (_) { }
            }
            return docs;
        }

        _obterDocInternoIframe(noIframe) {
            if (!noIframe) return null;
            try {
                if (noIframe.contentDocument) return noIframe.contentDocument;
                if (noIframe.contentWindow && noIframe.contentWindow.document) return noIframe.contentWindow.document;
            } catch (_) { }
            return null;
        }

        /**
         * Avalia XPath suportando travessia recursiva de <iframe> (/.../iframe[1]/html/body...)
         * e documentos locais de editores ricos (CKEditor/TinyMCE/subframes).
         */
        avaliarXPathCrossFrame(expressao, docReferencia = null) {
            const expr = String(expressao || '').trim();
            if (!expr) return { nos: [], invalida: false };
            const docRef = docReferencia || (typeof document !== 'undefined' ? document : null);
            if (!docRef) return { nos: [], invalida: false };

            const segmentos = this._dividirXPathPorIframes(expr);
            if (segmentos.length > 1) {
                const ancestrais = this._obterDocumentosAncestraisAcessiveis(docRef);
                const encontrados = [];
                const vistos = new Set();
                let sintaxeValidaEmAlgum = false;

                for (let inicio = 0; inicio < ancestrais.length; inicio++) {
                    let docsNivel = [ancestrais[inicio]];
                    let falhouSintaxe = false;
                    for (let s = 0; s < segmentos.length; s++) {
                        const segExpr = segmentos[s];
                        const ehUltimo = (s === segmentos.length - 1);
                        const proxDocs = [];
                        for (let d = 0; d < docsNivel.length; d++) {
                            const docAtual = docsNivel[d];
                            if (!docAtual || typeof docAtual.evaluate !== 'function') continue;
                            try {
                                const snap = docAtual.evaluate(segExpr, docAtual, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                                sintaxeValidaEmAlgum = true;
                                for (let k = 0; k < (snap ? snap.snapshotLength : 0); k++) {
                                    const no = snap.snapshotItem(k);
                                    if (!no || no.nodeType !== 1) continue;
                                    if (ehUltimo) {
                                        if (!vistos.has(no)) {
                                            vistos.add(no);
                                            encontrados.push(no);
                                        }
                                    } else {
                                        const subDoc = this._obterDocInternoIframe(no);
                                        if (subDoc && !proxDocs.includes(subDoc)) {
                                            proxDocs.push(subDoc);
                                        }
                                    }
                                }
                            } catch (_) {
                                falhouSintaxe = true;
                            }
                        }
                        docsNivel = proxDocs;
                        if (docsNivel.length === 0) break;
                    }
                    if (encontrados.length > 0) break;
                    if (falhouSintaxe && !sintaxeValidaEmAlgum) {
                        return { nos: [], invalida: true };
                    }
                }
                return { nos: encontrados, invalida: !sintaxeValidaEmAlgum };
            }

            try {
                const snapLocal = docRef.evaluate(expr, docRef, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                const nosLocais = [];
                for (let i = 0; i < (snapLocal ? snapLocal.snapshotLength : 0); i++) {
                    const no = snapLocal.snapshotItem(i);
                    if (no && no.nodeType === 1) nosLocais.push(no);
                }
                if (nosLocais.length > 0) return { nos: nosLocais, invalida: false };

                const ancestrais = this._obterDocumentosAncestraisAcessiveis(docRef);
                const docRaiz = ancestrais[0] || docRef;
                const todosDocs = this._coletarSubDocumentosAcessiveis(docRaiz);
                const nosSub = [];
                const vistos = new Set();
                for (let d = 0; d < todosDocs.length; d++) {
                    const sub = todosDocs[d];
                    if (sub === docRef || typeof sub.evaluate !== 'function') continue;
                    try {
                        const snapSub = sub.evaluate(expr, sub, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                        for (let k = 0; k < (snapSub ? snapSub.snapshotLength : 0); k++) {
                            const noS = snapSub.snapshotItem(k);
                            if (noS && noS.nodeType === 1 && !vistos.has(noS)) {
                                vistos.add(noS);
                                nosSub.push(noS);
                            }
                        }
                    } catch (_) { }
                }
                return { nos: nosSub, invalida: false };
            } catch (_) {
                return { nos: [], invalida: true };
            }
        }

        /**
         * Avalia seletor CSS suportando travessia recursiva de <iframe> (... > iframe... > html > ...).
         */
        _extrairOwnText(el) {
            if (!el || !el.childNodes) return '';
            let out = '';
            try {
                for (let i = 0; i < el.childNodes.length; i++) {
                    const ch = el.childNodes[i];
                    if (ch && ch.nodeType === 3) out += ch.nodeValue || '';
                }
            } catch (_) { }
            return out.replace(/\s+/g, ' ').trim();
        }

        avaliarTextCrossFrame(exprBruta, docReferencia = null) {
            const expr = String(exprBruta || '').trim();
            if (!expr) return { nos: [], invalida: false };
            const docRef = docReferencia || (typeof document !== 'undefined' ? document : null);
            if (!docRef) return { nos: [], invalida: false };

            const coletarDocs = () => {
                const lista = [docRef];
                try {
                    const ancestrais = this._obterDocumentosAncestraisAcessiveis(docRef);
                    const docRaiz = ancestrais[0] || docRef;
                    this._coletarSubDocumentosAcessiveis(docRaiz).forEach((d) => {
                        if (d && !lista.includes(d)) lista.push(d);
                    });
                } catch (_) { }
                return lista;
            };

            // 1) Array.from(document.querySelectorAll('tag')).find(...)
            const mQsa = expr.match(/^Array\.from\(document\.querySelectorAll\(['"]([^'"]+)['"]\)\)\.find\(.+?===\s*(['"])([\s\S]*?)\2\)/i);
            if (mQsa) {
                const tagAlvo = mQsa[1];
                const txtAlvo = mQsa[3].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
                const nos = [];
                const vistos = new Set();
                coletarDocs().forEach((d) => {
                    if (!d || typeof d.querySelectorAll !== 'function') return;
                    try {
                        d.querySelectorAll(tagAlvo).forEach((el) => {
                            if (!el || vistos.has(el)) return;
                            const v = String(el.value || el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
                            if (v === txtAlvo) { vistos.add(el); nos.push(el); }
                        });
                    } catch (_) { }
                });
                return { nos, invalida: false };
            }

            // 2) iframe.contentDocument.querySelector('...')
            const mIfr = expr.match(/^iframe\.contentDocument\.querySelector\(['"](.+?)['"]\)$/i);
            if (mIfr && mIfr[1]) {
                return this.avaliarCssCrossFrame(mIfr[1], docRef);
            }

            // 3) XPath dentro da linha Text
            if (expr.startsWith('/') || expr.startsWith('(')) {
                return this.avaliarXPathCrossFrame(expr, docRef);
            }

            // 4) Seletor CSS de atributo ([title="..."], tag[value="..." i])
            if (expr.startsWith('[') || /^[a-z0-9_-]+\[[^\]]+\]$/i.test(expr)) {
                const resCss = this.avaliarCssCrossFrame(expr, docRef);
                if (!resCss.invalida) return resCss;
            }

            // 5) Texto exato / Own Text normalizado
            const alvoNorm = expr.replace(/\s+/g, ' ').trim().toLowerCase();
            if (!alvoNorm) return { nos: [], invalida: false };
            const candidatos = [];
            const vistos = new Set();
            coletarDocs().forEach((d) => {
                if (!d || typeof d.querySelectorAll !== 'function') return;
                try {
                    const todos = d.querySelectorAll('body *');
                    for (let i = 0; i < todos.length; i++) {
                        const el = todos[i];
                        if (!el || vistos.has(el) || (el.closest && el.closest('[data-jusgov-ignore="true"]'))) continue;
                        const tag = (el.tagName || '').toLowerCase();
                        if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'template') continue;
                        const ownT = this._extrairOwnText(el).toLowerCase();
                        const fullT = String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
                        const valT = String(el.value || (el.getAttribute && el.getAttribute('value')) || '').replace(/\s+/g, ' ').trim().toLowerCase();
                        const titT = String((el.getAttribute && (el.getAttribute('title') || el.getAttribute('aria-label'))) || '').replace(/\s+/g, ' ').trim().toLowerCase();
                        if (ownT === alvoNorm || fullT === alvoNorm || valT === alvoNorm || titT === alvoNorm) {
                            vistos.add(el);
                            candidatos.push(el);
                        }
                    }
                } catch (_) { }
            });
            // Prefere nos mais especificos (remove ancestrais que so casam por conter um filho ja casado)
            const filtrados = candidatos.filter((el) => !candidatos.some((outro) => outro !== el && el.contains && el.contains(outro)));
            return { nos: filtrados.length > 0 ? filtrados : candidatos, invalida: false };
        }

        avaliarCssCrossFrame(seletorCss, docReferencia = null) {
            const sel = String(seletorCss || '').trim();
            if (!sel) return { nos: [], invalida: false };
            const docRef = docReferencia || (typeof document !== 'undefined' ? document : null);
            if (!docRef) return { nos: [], invalida: false };
            if (sel.includes('<<')) {
                const partesP = sel.split('<<');
                const baseRes = this.avaliarCssCrossFrame(partesP[0].trim(), docRef);
                if (baseRes.invalida) return baseRes;
                const alvoPaiSel = partesP.slice(1).join('<<').trim();
                const pais = [];
                const vistosP = new Set();
                baseRes.nos.forEach((no) => {
                    try {
                        const p = no && no.closest ? no.closest(alvoPaiSel) : null;
                        if (p && !vistosP.has(p)) { vistosP.add(p); pais.push(p); }
                    } catch (_) { }
                });
                return { nos: pais, invalida: false };
            }

            if (/iframe[^>]*>\s*html\b/i.test(sel)) {
                const segsCss = sel.split(/\s*>\s*(?=html\b)/i).filter(Boolean);
                const ancestrais = this._obterDocumentosAncestraisAcessiveis(docRef);
                const encontrados = [];
                const vistos = new Set();
                let sintaxeOk = false;

                for (let inicio = 0; inicio < ancestrais.length; inicio++) {
                    let docsNivel = [ancestrais[inicio]];
                    for (let s = 0; s < segsCss.length; s++) {
                        const segSel = segsCss[s].trim();
                        const ehUltimo = (s === segsCss.length - 1);
                        const proxDocs = [];
                        for (let d = 0; d < docsNivel.length; d++) {
                            const docAtual = docsNivel[d];
                            if (!docAtual || typeof docAtual.querySelectorAll !== 'function') continue;
                            try {
                                const lista = docAtual.querySelectorAll(segSel);
                                sintaxeOk = true;
                                for (let k = 0; k < lista.length; k++) {
                                    const no = lista[k];
                                    if (!no) continue;
                                    if (ehUltimo) {
                                        if (!vistos.has(no)) {
                                            vistos.add(no);
                                            encontrados.push(no);
                                        }
                                    } else {
                                        const subDoc = this._obterDocInternoIframe(no);
                                        if (subDoc && !proxDocs.includes(subDoc)) proxDocs.push(subDoc);
                                    }
                                }
                            } catch (_) { }
                        }
                        docsNivel = proxDocs;
                        if (docsNivel.length === 0) break;
                    }
                    if (encontrados.length > 0) break;
                }
                return { nos: encontrados, invalida: !sintaxeOk };
            }

            try {
                const listaLocal = docRef.querySelectorAll(sel);
                if (listaLocal.length > 0) return { nos: Array.from(listaLocal), invalida: false };

                const ancestrais = this._obterDocumentosAncestraisAcessiveis(docRef);
                const docRaiz = ancestrais[0] || docRef;
                const todosDocs = this._coletarSubDocumentosAcessiveis(docRaiz);
                const nosSub = [];
                const vistos = new Set();
                for (let d = 0; d < todosDocs.length; d++) {
                    const sub = todosDocs[d];
                    if (sub === docRef || typeof sub.querySelectorAll !== 'function') continue;
                    try {
                        const lSub = sub.querySelectorAll(sel);
                        for (let k = 0; k < lSub.length; k++) {
                            if (lSub[k] && !vistos.has(lSub[k])) {
                                vistos.add(lSub[k]);
                                nosSub.push(lSub[k]);
                            }
                        }
                    } catch (_) { }
                }
                return { nos: nosSub, invalida: false };
            } catch (_) {
                return { nos: [], invalida: true };
            }
        }

        /**
         * Avalia quantos elementos da página (inclusive dentro de iframes de editores ricos)
         * correspondem às expressões fornecidas, ignorando o próprio modal.
         */
        contarCorrespondenciasRegra(itensAtivos = [], docAlvo = null) {
            try {
                const doc = docAlvo || (typeof document !== 'undefined' ? document : null);
                if (!doc || !Array.isArray(itensAtivos) || itensAtivos.length === 0) {
                    return { total: 0, nos: [], invalida: false };
                }
                const encontrados = new Set();
                let algumaInvalida = false;

                itensAtivos.forEach((item) => {
                    const expr = item && item.expressao ? String(item.expressao).trim() : '';
                    const tipoSeletor = item && item.tipoSeletor ? String(item.tipoSeletor) : '';
                    if (!expr) return;
                    const tipoLow = tipoSeletor.toLowerCase();
                    const ehText = tipoLow.includes('text') || /^Array\.from\(document\.querySelectorAll\(/i.test(expr) || /^iframe\.contentDocument\.querySelector\(/i.test(expr);
                    const ehXPath = !ehText && (tipoLow.includes('xpath') || expr.startsWith('/') || expr.startsWith('('));
                    let avaliacao;
                    if (ehText) {
                        avaliacao = this.avaliarTextCrossFrame(expr, doc);
                    } else if (ehXPath) {
                        avaliacao = this.avaliarXPathCrossFrame(expr, doc);
                    } else {
                        avaliacao = this.avaliarCssCrossFrame(expr, doc);
                    }
                    if (avaliacao.invalida) {
                        algumaInvalida = true;
                        return;
                    }
                    for (let i = 0; i < avaliacao.nos.length; i++) {
                        const no = avaliacao.nos[i];
                        if (no && no.nodeType === 1 && (!no.closest || !no.closest('[data-jusgov-ignore="true"]'))) {
                            encontrados.add(no);
                        }
                    }
                });

                return { total: encontrados.size, nos: Array.from(encontrados), invalida: algumaInvalida };
            } catch (_) {
                return { total: 0, nos: [], invalida: true };
            }
        }

        /**
         * UX-42: Gera XPath reverso subindo do elemento atual ate a raiz do documento,
         * incluindo travessia de iframes/frames (ownerDocument.defaultView.frameElement).
         */
        gerarXPathReverso(el) {
            if (!el || el.nodeType !== 1) return '';
            const construirCaminhoDoc = (noInicial) => {
                const segs = [];
                let cur = noInicial;
                while (cur && cur.nodeType === 1) {
                    const tag = (cur.tagName || '').toLowerCase();
                    if (!tag) break;
                    if (cur.id && typeof cur.id === 'string' && cur.id.trim() && !/^\d/.test(cur.id.trim())) {
                        segs.unshift(`//${tag}[@id=${this._escaparXPathLiteral(cur.id.trim())}]`);
                        break;
                    }
                    let idx = 1;
                    let sib = cur.previousElementSibling;
                    while (sib) {
                        if ((sib.tagName || '').toLowerCase() === tag) idx++;
                        sib = sib.previousElementSibling;
                    }
                    segs.unshift(`${tag}[${idx}]`);
                    cur = cur.parentElement;
                }
                const joined = segs.join('/');
                return joined.startsWith('//') ? joined : ('/' + joined);
            };
            const partesFrame = [];
            let atualEl = el;
            let guarda = 0;
            while (atualEl && guarda < 8) {
                guarda++;
                partesFrame.unshift(construirCaminhoDoc(atualEl));
                try {
                    const win = atualEl.ownerDocument && atualEl.ownerDocument.defaultView;
                    const frameEl = (win && win !== win.top) ? win.frameElement : null;
                    atualEl = frameEl || null;
                } catch (_) {
                    atualEl = null;
                }
            }
            return partesFrame.join(' >> ');
        }

        _escaparXPathLiteral(str) {
            const txt = String(str || '');
            if (!txt.includes('"')) return `"${txt}"`;
            if (!txt.includes("'")) return `'${txt}'`;
            return 'concat("' + txt.split('"').join('", \'"\', "') + '")';
        }

        /**
         * Gera variações ordenadas (do mais específico ao mais genérico),
         * exibindo tag pura unitária exclusivamente ao final de "CSS (Simples)".
         */
        gerarSugestoesSeletor(tipoSeletor, baseEl, valorPadrao, seletores = {}) {
            const sugestoes = [];
            if (!baseEl || baseEl.nodeType !== Node.ELEMENT_NODE) return sugestoes;

            const tagNome = (baseEl.tagName || '').toLowerCase();
            const classesEl = this._obterClassesOrdenadasCss(baseEl);
            const classesLimpiasParaCss = classesEl.filter(c => !c.includes(':'));
            const idValido = (baseEl.id && typeof baseEl.id === 'string' && baseEl.id.trim())
                ? baseEl.id.trim()
                : '';
            const idCss = idValido ? `#${this._escaparIdentCss(idValido)}` : '';

            const docOwner = baseEl.ownerDocument || (typeof document !== 'undefined' ? document : null);
            const domRealDisponivel = Boolean(docOwner && typeof docOwner.querySelectorAll === 'function');
            const contarOcorrenciasSeletor = (valSeletor) => {
                if (!valSeletor || !domRealDisponivel) return -1;
                try {
                    const ehTxt = tipoSeletor === 'Text' || /^Array\.from\(document\.querySelectorAll\(/i.test(valSeletor) || /^iframe\.contentDocument\.querySelector\(/i.test(valSeletor);
                    const resAval = ehTxt
                        ? this.avaliarTextCrossFrame(valSeletor, docOwner)
                        : (tipoSeletor.startsWith('XPath')
                            ? this.avaliarXPathCrossFrame(valSeletor, docOwner)
                            : this.avaliarCssCrossFrame(valSeletor, docOwner));
                    if (resAval.invalida) return 0;
                    return resAval.nos.filter(no => no && (!no.closest || !no.closest('[data-jusgov-ignore="true"]'))).length;
                } catch (_) {
                    return 0;
                }
            };

            const add = (rotulo, val, forcar = false) => {
                if (!val || sugestoes.some(s => s.val === val)) return;
                const qtd = contarOcorrenciasSeletor(val);
                // Regra estrita (BUG-153): nunca exibir opcao com 0 correspondencias no DOM vivo!
                if (domRealDisponivel && qtd <= 0) return;
                if (!forcar && qtd > 30) return;
                const sufixoQtd = qtd === 1 ? ' [único]' : (qtd > 1 ? ` [${qtd}]` : '');
                sugestoes.push({ rotulo: `${rotulo}${sufixoQtd}`, val, _qtd: qtd > 0 ? qtd : 999 });
            };

            const calcularIndiceTipo = (el) => {
                let idx = 1;
                let irmao = el && el.previousElementSibling;
                const t = el && el.tagName ? el.tagName.toLowerCase() : '';
                while (irmao) {
                    if (irmao.tagName && irmao.tagName.toLowerCase() === t) idx++;
                    irmao = irmao.previousElementSibling;
                }
                return idx;
            };

            const attrsRelevantes = ['title', 'aria-label', 'aria-description', 'placeholder', 'value', 'alt', 'data-original-title', 'data-bs-original-title', 'data-tooltip', 'data-tip', 'data-title', 'data-label', 'tooltip', 'name', 'type', 'role', 'data-testid'];
            /* FEAT-158: Detecta atributos personalizados (data123-..., tooltip-..., data-*) presentes no elemento alvo */
            if (baseEl && baseEl.attributes) {
                for (let ai = 0; ai < baseEl.attributes.length; ai++) {
                    const atObj = baseEl.attributes[ai];
                    if (!atObj || !atObj.name) continue;
                    const nmAt = String(atObj.name).toLowerCase();
                    if (attrsRelevantes.includes(nmAt)) continue;
                    if (/^(?:data[a-z0-9]*-|tooltip[a-z0-9_-]*|aria-)/i.test(nmAt) && !/^data-(?:jusgov|v-|reactid|ng-)/i.test(nmAt)) {
                        const vlAt = String(atObj.value || '').trim();
                        if (vlAt && vlAt.length <= 60) attrsRelevantes.push(atObj.name);
                    }
                }
            }

            if (tipoSeletor === 'CSS (Simples)') {
                if (idCss) {
                    add(`ID próprio (#${idValido})`, idCss);
                    add(`Tag + ID (${tagNome}#${idValido})`, `${tagNome}${idCss}`);
                }
                attrsRelevantes.slice(0, 8).forEach((attr) => {
                    const vAttr = baseEl.getAttribute && baseEl.getAttribute(attr);
                    if (vAttr && vAttr.length <= 60) {
                        const esc = vAttr.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
                        add(`Visual [${attr}]`, `[${attr}="${esc}"]`);
                        add(`Tag + [${attr}]`, `${tagNome}[${attr}="${esc}"]`);
                    }
                });
                const paiBtn = baseEl.closest ? baseEl.closest('a, button, [role="button"]') : null;
                if (paiBtn && paiBtn !== baseEl && classesLimpiasParaCss.length > 0) {
                    add(`Ícone -> Botão/Link pai (.${classesLimpiasParaCss[0]} << a, button)`, `.${this._escaparIdentCss(classesLimpiasParaCss[0])} << a, button`);
                    const titPai = paiBtn.getAttribute && (paiBtn.getAttribute('title') || paiBtn.getAttribute('aria-label'));
                    if (titPai && titPai.length <= 60) {
                        const escP = titPai.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
                        add(`Botão/Link pai [title/aria]`, `[title="${escP}"], [aria-label="${escP}"]`);
                    }
                }
                if (classesLimpiasParaCss.length > 0) {
                    const clsCombBruto = classesLimpiasParaCss.slice(0, 3).join('.');
                    const clsCombCss = classesLimpiasParaCss.slice(0, 3).map(c => this._escaparIdentCss(c)).join('.');
                    const cls1Css = this._escaparIdentCss(classesLimpiasParaCss[0]);
                    add(`Classes combinadas (.${clsCombBruto})`, `.${clsCombCss}`);
                    add(`Tag + Classes (${tagNome}.${clsCombBruto})`, `${tagNome}.${clsCombCss}`);
                    add(`Classe principal (.${classesLimpiasParaCss[0]})`, `.${cls1Css}`);
                    add(`Tag + Classe (${tagNome}.${classesLimpiasParaCss[0]})`, `${tagNome}.${cls1Css}`);
                }
                let anc = baseEl.parentElement;
                let profAnc = 0;
                while (anc && anc !== (docOwner && docOwner.body) && profAnc < 5) {
                    const ancId = (anc.id && typeof anc.id === 'string') ? anc.id.trim() : '';
                    if (ancId) {
                        const ancCss = `#${this._escaparIdentCss(ancId)}`;
                        if (classesLimpiasParaCss.length > 0) {
                            add(`Ancestral + Classe (${ancCss} ${tagNome}.${classesLimpiasParaCss[0]})`, `${ancCss} ${tagNome}.${this._escaparIdentCss(classesLimpiasParaCss[0])}`);
                        }
                        add(`Ancestral + Tag (${ancCss} ${tagNome})`, `${ancCss} ${tagNome}`);
                        add(`ID ancestral (${ancCss})`, ancCss);
                        break;
                    }
                    const ancCls = this._obterClassesOrdenadasCss(anc).filter((c) => !c.includes(':') && !c.startsWith('_ngcontent'));
                    if (ancCls.length > 0 && classesLimpiasParaCss.length > 0 && profAnc < 2) {
                        add(`Contêiner + Classe (.${ancCls[0]} ${tagNome}.${classesLimpiasParaCss[0]})`, `.${this._escaparIdentCss(ancCls[0])} ${tagNome}.${this._escaparIdentCss(classesLimpiasParaCss[0])}`);
                    }
                    anc = anc.parentElement;
                    profAnc++;
                }
                attrsRelevantes.forEach((attr) => {
                    const vAttr = baseEl.getAttribute && baseEl.getAttribute(attr);
                    if (vAttr && vAttr.length <= 60) {
                        const esc = vAttr.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
                        add(`Atributo [${attr}]`, `[${attr}="${esc}"]`);
                        add(`Tag + [${attr}]`, `${tagNome}[${attr}="${esc}"]`);
                    }
                });
                /* ADR-016: Sugestões CSS Modernas (atributos parciais ^=, $=, *=, :is(), :has(), dataset e Shadow DOM >>>) */
                if (idValido && idValido.includes('_')) {
                    const partesId = idValido.split('_').filter(Boolean);
                    if (partesId.length >= 2) {
                        add(`ID prefixo ([id^="${partesId[0]}_"])`, `${tagNome}[id^="${partesId[0]}_"]`);
                        add(`ID sufixo ([id$="_${partesId[partesId.length - 1]}"])`, `${tagNome}[id$="_${partesId[partesId.length - 1]}"]`);
                    }
                }
                if (classesLimpiasParaCss.length >= 2) {
                    add(`Pseudoclasse :is()`, `${tagNome}:is(.${this._escaparIdentCss(classesLimpiasParaCss[0])}, .${this._escaparIdentCss(classesLimpiasParaCss[1])})`);
                }
                if (baseEl && baseEl.dataset) {
                    const dsKeys = Object.keys(baseEl.dataset).slice(0, 2);
                    dsKeys.forEach((dk) => {
                        const attrKebab = 'data-' + dk.replace(/([A-Z])/g, '-$1').toLowerCase();
                        const vDs = String(baseEl.dataset[dk] || '').slice(0, 40).replace(/"/g, '\"');
                        if (vDs) add(`Dataset ([${attrKebab}])`, `${tagNome}[${attrKebab}="${vDs}"]`);
                    });
                }
                if (baseEl && typeof baseEl.querySelector === 'function') {
                    const filhoDest = baseEl.querySelector('button[class], a[class], input[id], span[class]');
                    if (filhoDest) {
                        const fTag = String(filhoDest.tagName || '').toLowerCase();
                        const fCls = (typeof filhoDest.className === 'string' && filhoDest.className.trim()) ? '.' + this._escaparIdentCss(filhoDest.className.trim().split(/\s+/)[0]) : '';
                        if (fCls && classesLimpiasParaCss.length > 0) {
                            add(`Seletor de pai :has()`, `${tagNome}.${this._escaparIdentCss(classesLimpiasParaCss[0])}:has(${fTag}${fCls})`);
                        }
                    }
                }
                if (baseEl && typeof baseEl.getRootNode === 'function') {
                    const rn = baseEl.getRootNode();
                    if (rn && rn.host && rn.host.tagName) {
                        const hostTag = String(rn.host.tagName).toLowerCase() + (rn.host.id ? ('#' + this._escaparIdentCss(rn.host.id)) : '');
                        const innerSel = idCss || (classesLimpiasParaCss.length > 0 ? `${tagNome}.${this._escaparIdentCss(classesLimpiasParaCss[0])}` : tagNome);
                        add(`Shadow DOM (>>>)`, `${hostTag} >>> ${innerSel}`, true);
                    }
                }
                if (tagNome && contarOcorrenciasSeletor(tagNome) > 0) {
                    add(`Tag (<${tagNome}>)`, tagNome, true);
                }
            } else if (tipoSeletor === 'CSS (Hierárquico)') {
                add('Hierárquico padrão', valorPadrao || seletores.seletorCss, true);
                const pai = baseEl.parentElement;
                if (pai && pai.tagName) {
                    const paiTag = pai.tagName.toLowerCase();
                    if (idCss) {
                        add(`Pai > #${idValido}`, `${paiTag} > ${idCss}`);
                    }
                    if (classesLimpiasParaCss.length > 0) {
                        add(`Pai > ${tagNome}.${classesLimpiasParaCss[0]}`, `${paiTag} > ${tagNome}.${this._escaparIdentCss(classesLimpiasParaCss[0])}`);
                    }
                    const idxTipo = calcularIndiceTipo(baseEl);
                    add(`Pai > ${tagNome}:nth-of-type(${idxTipo})`, `${paiTag} > ${tagNome}:nth-of-type(${idxTipo})`);
                }
            } else if (tipoSeletor === 'CSS (Estrutural)') {
                const completo = valorPadrao || seletores.seletorCss2 || '';
                add('Estrutural completo (:nth-child)', completo, true);
                const partes = completo ? completo.split(' > ') : [];
                if (partes.length > 3) {
                    add('Últimos 3 níveis (:nth-child)', partes.slice(-3).join(' > '));
                }
                if (partes.length > 2) {
                    add('Últimos 2 níveis (:nth-child)', partes.slice(-2).join(' > '));
                }
            } else if (tipoSeletor === 'XPath (Simplificado)') {
                add('Simplificado padrão', valorPadrao || seletores.xpathRel, true);
                if (idValido) {
                    const litId = this._escaparXPathLiteral(idValido);
                    add(`Por ID (//*[@id=...])`, `//*[@id=${litId}]`);
                    add(`Por Tag + ID (//${tagNome}[@id=...])`, `//${tagNome}[@id=${litId}]`);
                }
                attrsRelevantes.forEach((attr) => {
                    const vAttr = baseEl.getAttribute && baseEl.getAttribute(attr);
                    if (vAttr && vAttr.length <= 60) {
                        const lit = this._escaparXPathLiteral(vAttr);
                        add(`Tag + @${attr}`, `//${tagNome}[@${attr}=${lit}]`);
                        add(`Qualquer @${attr}`, `//*[@${attr}=${lit}]`);
                    }
                });
                const textoCurto = (baseEl.innerText || baseEl.textContent || baseEl.value || '').replace(/\s+/g, ' ').trim();
                if (textoCurto.length >= 2 && textoCurto.length <= 48) {
                    const litTxt = this._escaparXPathLiteral(textoCurto);
                    add(`Texto ou @value ("${textoCurto.slice(0, 20)}")`, `//*[normalize-space(text())=${litTxt} or @value=${litTxt}]`);
                    add(`Texto exato ("${textoCurto.slice(0, 20)}")`, `//${tagNome}[normalize-space(.)=${litTxt}]`);
                    add(`Contém texto ("${textoCurto.slice(0, 20)}")`, `//${tagNome}[contains(normalize-space(), ${litTxt})]`);
                }
                /* ADR-016: XPath de hierarquia reversa em linha de tabela (ancestor::tr) */
                const trPai = baseEl && baseEl.closest ? baseEl.closest('tr') : null;
                if (trPai) {
                    const rotuloCel = trPai.querySelector('td span, td a, th');
                    const txtRot = rotuloCel ? String(rotuloCel.textContent || '').replace(/\s+/g, ' ').trim() : '';
                    if (txtRot.length >= 2 && txtRot.length <= 36) {
                        const litRot = this._escaparXPathLiteral(txtRot);
                        const tagRot = String(rotuloCel.tagName || 'span').toLowerCase();
                        add(`Hierarquia reversa (ancestor::tr)`, `//${tagRot}[contains(normalize-space(), ${litRot})]/ancestor::tr//${tagNome}`);
                    }
                }
                if (classesEl.length > 0) {
                    const litCls = this._escaparXPathLiteral(` ${classesEl[0]} `);
                    add(`Tag + classe (.${classesEl[0]})`, `//${tagNome}[contains(concat(" ", normalize-space(@class), " "), ${litCls})]`);
                }
            } else if (tipoSeletor === 'XPath (Completo)') {
                const absReverso = seletores.xpathAbs || this.extrairCaminhoXPathAbsoluto(baseEl) || valorPadrao || '';
                const absLocalIndexado = seletores.xpathAbsLocal || this.extrairCaminhoXPathAbsolutoLocal(baseEl) || '';
                const absNormal = seletores.xpathNormal || this.extrairCaminhoXPathNormal(baseEl) || '';

                if (absReverso) {
                    add('Recursivo reverso pelo pai (padrão)', absReverso, true);
                }
                if (absLocalIndexado && absLocalIndexado !== absReverso) {
                    add('Normal indexado (documento local)', absLocalIndexado, true);
                }
                if (absNormal && absNormal !== absReverso && absNormal !== absLocalIndexado) {
                    add('Normal direto (padrão navegador)', absNormal, true);
                }
                const xpRevIframe = this.gerarXPathReverso(baseEl);
                if (xpRevIframe && xpRevIframe !== absReverso && xpRevIframe !== absNormal && xpRevIframe !== absLocalIndexado) {
                    add('XPath Reverso (Objeto -> Pai / Iframe)', xpRevIframe, true);
                }
                const refSegs = absLocalIndexado || absReverso;
                if (refSegs) {
                    const segs = refSegs.split('/').filter(Boolean);
                    if (segs.length >= 2) {
                        const paiSeg = segs[segs.length - 2];
                        const alvoSeg = segs[segs.length - 1];
                        add(`Pai indexado + alvo (//${paiSeg}/${alvoSeg})`, `//${paiSeg}/${alvoSeg}`);
                        const paiSemIdx = paiSeg.replace(/\[\d+\]/g, '');
                        add(`Pai + Tag sem índice (//${paiSemIdx}/${tagNome})`, `//${paiSemIdx}/${tagNome}`);
                    }
                }
            } else if (tipoSeletor === 'Text') {
                const txtFull = String(baseEl.innerText || baseEl.textContent || '').replace(/\s+/g, ' ').trim();
                const ownTxt = this._extrairOwnText(baseEl);
                const valAttr = String(baseEl.value || (baseEl.getAttribute && baseEl.getAttribute('value')) || '').trim();
                const titAttr = String((baseEl.getAttribute && (baseEl.getAttribute('title') || baseEl.getAttribute('aria-label'))) || '').trim();
                const txtRef = (ownTxt || txtFull || valAttr || titAttr || '').slice(0, 80);
                if (txtFull) {
                    const tCut = txtFull.slice(0, 80);
                    add('Text (Texto exato)', tCut, true);
                    add(`Tag + Texto (//${tagNome}[normalize-space(.)=...])`, `//${tagNome}[normalize-space(.)=${this._escaparXPathLiteral(tCut)}]`, true);
                }
                if (ownTxt && ownTxt !== txtFull) {
                    const oCut = ownTxt.slice(0, 80);
                    add('Own Text (Texto próprio)', oCut, true);
                    add(`Tag + Own Text (//${tagNome}[normalize-space(text())=...])`, `//${tagNome}[normalize-space(text())=${this._escaparXPathLiteral(oCut)}]`, true);
                }
                if (valAttr) {
                    const escV = valAttr.replace(/"/g, '\\"');
                    add('Atributo ([value="..." i])', `${tagNome}[value="${escV}" i]`, true);
                }
                if (titAttr) {
                    const escT = titAttr.replace(/"/g, '\\"');
                    add('Visual ([title/aria-label])', `[title="${escT}"], [aria-label="${escT}"]`, true);
                }
                if (txtRef) {
                    const escQ = txtRef.replace(/'/g, "\\'");
                    add('querySelectorAll (Tag + Text/Value)', `Array.from(document.querySelectorAll('${tagNome}')).find(el => (el.value || el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase() === '${escQ.toLowerCase()}')`, true);
                }
            }

            if (valorPadrao && !sugestoes.some(s => s.val === valorPadrao)) {
                const qtdPad = contarOcorrenciasSeletor(valorPadrao);
                if (!domRealDisponivel || qtdPad > 0) {
                    const sufPad = qtdPad === 1 ? ' [único]' : (qtdPad > 1 ? ` [${qtdPad}]` : '');
                    sugestoes.unshift({ rotulo: `Padrão calculado${sufPad}`, val: valorPadrao, _qtd: qtdPad > 0 ? qtdPad : 999 });
                }
            }
            // Ordena priorizando seletores unitarios ([unico]) e pequenos grupos (2..10)
            const pesoQtd = (q) => (q === 1 ? 0 : (q <= 10 ? 1 : (q <= 30 ? 2 : 3)));
            sugestoes.sort((a, b) => pesoQtd(a._qtd || 999) - pesoQtd(b._qtd || 999));
            return sugestoes.map((s) => ({ rotulo: s.rotulo, val: s.val }));
        }
    }

    Object.freeze(XPathExtratores.prototype);
    return Object.freeze(XPathExtratores);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_seletor_extratores";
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
            origem: "src/lib-seletor/lib-seletor-extratores.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
