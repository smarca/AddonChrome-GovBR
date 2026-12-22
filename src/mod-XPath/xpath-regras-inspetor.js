/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Inspetor XPath e Estilos
- Origem: src/mod-XPath/xpath-regras-inspetor.js
- Hash: 0ca6dc1db73cfa54df73f656ff1dcb16
- Sign: 82bb5d1d1c64a00e05ca17c1cd5f5a1bac28ca9e972e5f29463c744fe150f6b8
- ============================================================================ */

/*
 * MÓDULO: MOD-XPATH - Mapeamento Manual Avançado Global (XPath/CSS & Inspetor)
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-XPath/xpath-regras-inspetor.js
 * - Classe Exportada: RegrasEInspetorDOM (window.JusGovRegrasEInspetor)
 * - Métodos Públicos: carregarRegrasInternas, definirRegrasUsuario, obterRegrasUsuario,
 *   definirRegrasInternas, adicionarRegrasUsuario, limparCache, elementoCorrespondeXPath,
 *   elementoCorrespondeCss, normalizarExpressaoAtributoCss, validarExpressaoSeletor,
 *   elementoCorrespondeRegraMapeamento, obterClassificacaoRegraCustomizada, descreverNoCurto,
 *   temEventosAssociadosAoObjeto, resolverTipoElementoPorPrioridade,
 *   obterDiagnosticoRegraDetalhado, obterDiagnosticoElemento, ocultarInspetorTempoReal,
 *   notificarOutrosFramesOcultarInspetor, atualizarInspetorTempoReal, temPainelInspetorVisivel,
 *   obterIdFrameInspetor
 * - Regras / Seções: Seção 6.20, Seção 6.85, Seção 6.121 (interface.json),
 *   Seção 6.134 (XPath/CSS cross-frame), Seção 6.144 (Google Wiz jsaction),
 *   ADR-009 (Soberania das Regras do Usuário), ADR-011 (IPC OBTER_JSON_ESTATICO)
 *
 * DIRETIVAS DE RECONSTRUÇÃO CLEAN-ROOM:
 * 1) SOBERANIA E ORDEM DE AVALIAÇÃO: Regras do Usuário são avaliadas sempre antes
 *    das regras internas (src/cfg/interface.json); cada regra aplica 'continuarProxima'
 *    para encerrar ou acumular diagnósticos.
 * 2) CROSS-FRAME & CACHE TTL 16ms: XPath/CSS inspecionam document.evaluate/matches/closest
 *    e sobem até frameElement pai quando 'herdarFilhos' estiver ativo; cache de 16ms acelera
 *    mousemove do inspetor.
 * 3) INSPETOR MULTI-FRAME: Mantém ID único por frame (ID_FRAME_INSPETOR_ATUAL), envia
 *    postMessage de ocultação para pai/filhos e reposiciona automaticamente na borda
 *    direita/inferior do viewport.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovRegrasEInspetor = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PADROES_FABRICA_REGRAS_MAPEAMENTO = Object.freeze([]);
    const ATRIBUTOS_CLIQUE_JS = new Set([
        'onclick', 'ondblclick', 'onmousedown', 'onmouseup', 'onpointerdown', 'onpointerup', 'onkeydown', 'onkeyup', 'onkeypress',
        '(click)', '@click', 'v-on:click', 'ng-click', 'routerlink'
    ]);
    const TAGS_ESTRUTURAIS_WIZ = new Set(['c-wiz', 'c-data', 'main', 'section', 'article']);
    const TAGS_DOCUMENTAIS_SEMPRE_LEITURA = new Set([
        'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'CODE',
        'LI', 'DT', 'DD', 'TD', 'TH', 'CAPTION', 'B', 'STRONG', 'I', 'EM', 'U',
        'INS', 'S', 'STRIKE', 'DEL', 'SUB', 'SUP', 'MARK', 'SMALL', 'ABBR',
        'CITE', 'Q', 'DFN', 'KBD', 'SAMP', 'VAR', 'ARTICLE', 'SECTION', 'MAIN',
        'HTML', 'BODY'
    ]);
    const RX_JSACTION_CLIQUE = /(?:^|[;\s])(?:click|dblclick|mousedown|mouseup|pointerdown|pointerup|tap)\s*:/i;

    class RegrasEInspetorDOM {
        _p_regrasUsuario = [];
        _p_regrasInternas = [];
        _p_ultimoAlvoValidoInspecionado = null;
        _p_cacheEl = null;
        _p_cacheTs = 0;
        _p_cacheRes = null;
        _p_painelInspetorEl = null;
        _p_idFrameInspetor = 'jusgov_insp_' + ((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36)));
        _p_ehCampoEditavelFn = () => false;

        constructor(opcoes = {}) {
            if (opcoes && typeof opcoes.ehCampoEditavelFn === 'function') {
                this._p_ehCampoEditavelFn = opcoes.ehCampoEditavelFn;
            }
            this.carregarRegrasInternas();
        }

        definirEhCampoEditavelFn(fn) {
            if (typeof fn === 'function') {
                this._p_ehCampoEditavelFn = fn;
            }
        }

        limparCache() {
            this._p_cacheEl = null;
            this._p_cacheTs = 0;
            this._p_cacheRes = null;
        }

        obterIdFrameInspetor() {
            return this._p_idFrameInspetor;
        }

        obterUltimoAlvoValidoInspecionado() {
            try {
                if (this._p_ultimoAlvoValidoInspecionado && this._p_ultimoAlvoValidoInspecionado.isConnected) {
                    return this._p_ultimoAlvoValidoInspecionado;
                }
            } catch (_) { }
            return null;
        }

        temPainelInspetorVisivel() {
            return Boolean(this._p_painelInspetorEl);
        }

        carregarRegrasInternas() {
            const aplicarRegrasInterface = (dados) => {
                if (Array.isArray(dados)) {
                    this._p_regrasInternas = dados.filter(r => r && r.origem !== 'usuario');
                    this.limparCache();
                }
            };
            try {
                if (typeof window !== 'undefined' && Array.isArray(window.__JUSGOV_INTERFACE_JSON__)) {
                    aplicarRegrasInterface(window.__JUSGOV_INTERFACE_JSON__);
                    return;
                }
                if (typeof chrome !== 'undefined' && chrome.runtime) {
                    const tentarFetchLocal = (fallbackFn) => {
                        if (typeof chrome.runtime.getURL !== 'function' || typeof fetch !== 'function') {
                            if (typeof fallbackFn === 'function') fallbackFn();
                            return;
                        }
                        fetch(chrome.runtime.getURL('src/cfg/interface.json'))
                            .then((resp) => (resp && resp.ok ? resp.text() : null))
                            .then((txt) => {
                                if (!txt) {
                                    if (typeof fallbackFn === 'function') fallbackFn();
                                    return;
                                }
                                let dados = null;
                                try {
                                    dados = (typeof JusGovCfgDefaults !== 'undefined' && JusGovCfgDefaults && typeof JusGovCfgDefaults.parsearJsonComComentarios === 'function')
                                        ? JusGovCfgDefaults.parsearJsonComComentarios(txt)
                                        : JSON.parse(String(txt || '').replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim());
                                } catch (_) { }
                                if (Array.isArray(dados)) {
                                    aplicarRegrasInterface(dados);
                                } else if (typeof fallbackFn === 'function') {
                                    fallbackFn();
                                }
                            })
                            .catch(() => { if (typeof fallbackFn === 'function') fallbackFn(); });
                    };
                    const tentarIpc = (fallbackFn) => {
                        if (typeof chrome.runtime.sendMessage !== 'function') {
                            if (typeof fallbackFn === 'function') fallbackFn();
                            return;
                        }
                        try {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('xpath', { acao: 'OBTER_JSON_ESTATICO', arquivo: 'interface.json' }, (resp) => {
                                if (chrome.runtime && chrome.runtime.lastError) {
                                    if (typeof fallbackFn === 'function') fallbackFn();
                                    return;
                                }
                                if (resp && resp.ok && Array.isArray(resp.dados)) {
                                    aplicarRegrasInterface(resp.dados);
                                } else if (typeof fallbackFn === 'function') {
                                    fallbackFn();
                                }
                            });
                        } catch (_) {
                            if (typeof fallbackFn === 'function') fallbackFn();
                        }
                    };
                    const ehPaginaExtensao = Boolean(typeof location !== 'undefined' && location.protocol === 'chrome-extension:');
                    if (ehPaginaExtensao) {
                        tentarFetchLocal(() => tentarIpc(null));
                    } else {
                        tentarIpc(() => tentarFetchLocal(null));
                    }
                }
            } catch (_) { }
        }

        definirRegrasUsuario(novasRegras) {
            this._p_regrasUsuario = Array.isArray(novasRegras) ? [...novasRegras] : [...PADROES_FABRICA_REGRAS_MAPEAMENTO];
            this.limparCache();
        }

        obterRegrasUsuario() {
            return this._p_regrasUsuario;
        }

        adicionarRegrasUsuario(novasRegras) {
            if (!Array.isArray(novasRegras) || novasRegras.length === 0) return;
            this._p_regrasUsuario.push(...novasRegras);
            this.limparCache();
        }

        definirRegrasInternas(regras) {
            this._p_regrasInternas = Array.isArray(regras) ? [...regras] : [];
            this.limparCache();
        }

        _dividirSegmentosXPathCrossFrame(expr) {
            const partes = [];
            const rx = /(\/iframe(?:\[[^\]]*\])?)(?=\/html(?:\[\d+\])?(?:\/|\[|$))/gi;
            let ultimo = 0;
            let m;
            while ((m = rx.exec(expr)) !== null) {
                const fim = m.index + m[1].length;
                partes.push(expr.slice(ultimo, fim));
                ultimo = fim;
            }
            partes.push(expr.slice(ultimo));
            return partes.filter(Boolean);
        }

        _construirCadeiaAncestraisCrossFrame(elBase) {
            const cadeia = [];
            let noAtual = (elBase && elBase.nodeType === Node.TEXT_NODE) ? elBase.parentElement : elBase;
            const vistos = new Set();
            while (noAtual && !vistos.has(noAtual)) {
                vistos.add(noAtual);
                const dAtual = noAtual.ownerDocument;
                if (!dAtual) break;
                cadeia.unshift({ el: noAtual, doc: dAtual });
                let proximoFrame = null;
                try {
                    const wAtual = dAtual.defaultView;
                    if (wAtual && wAtual !== wAtual.top && wAtual.frameElement) {
                        proximoFrame = wAtual.frameElement;
                    }
                } catch (_) {
                    proximoFrame = null;
                }
                noAtual = proximoFrame;
            }
            return cadeia;
        }

        elementoCorrespondeXPath(el, expressaoXPath, herdarFilhos = true) {
            if (!el || typeof expressaoXPath !== 'string' || !expressaoXPath.trim()) return false;
            const base = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            if (!base) return false;
            const doc = base.ownerDocument || (typeof document !== 'undefined' ? document : null);
            if (!doc || typeof doc.evaluate !== 'function') return false;
            try {
                const expr = expressaoXPath.trim();
                /* BUG-130: Suporte completo a XPath recursivo atravessando 1..N <iframe> (/.../iframe[n]/html/...) */
                const segmentos = this._dividirSegmentosXPathCrossFrame(expr);
                if (segmentos.length > 1) {
                    const cadeia = this._construirCadeiaAncestraisCrossFrame(base);
                    if (cadeia.length >= segmentos.length) {
                        const maxInicio = herdarFilhos ? (cadeia.length - segmentos.length) : (cadeia.length - segmentos.length);
                        const minInicio = herdarFilhos ? 0 : maxInicio;
                        for (let offset = maxInicio; offset >= minInicio; offset--) {
                            const permiteHerdarPorSubframe = herdarFilhos && ((offset + segmentos.length) < cadeia.length);
                            let todosBatem = true;
                            for (let s = 0; s < segmentos.length; s++) {
                                const nivel = cadeia[offset + s];
                                const segExpr = segmentos[s];
                                const ehUltimoSeg = (s === segmentos.length - 1);
                                let bateNivel = false;
                                try {
                                    const snapSeg = nivel.doc.evaluate(segExpr, nivel.doc, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                                    for (let k = 0; k < (snapSeg ? snapSeg.snapshotLength : 0); k++) {
                                        const noSeg = snapSeg.snapshotItem(k);
                                        if (!noSeg) continue;
                                        if (noSeg === nivel.el) { bateNivel = true; break; }
                                        if (ehUltimoSeg && (herdarFilhos || permiteHerdarPorSubframe) && typeof noSeg.contains === 'function' && noSeg.contains(nivel.el)) {
                                            bateNivel = true;
                                            break;
                                        }
                                    }
                                } catch (_) {
                                    bateNivel = false;
                                }
                                if (!bateNivel) { todosBatem = false; break; }
                            }
                            if (todosBatem) return true;
                        }
                    }
                    return false;
                }

                const snap = doc.evaluate(expr, doc, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                for (let i = 0; i < (snap ? snap.snapshotLength : 0); i++) {
                    const no = snap.snapshotItem(i);
                    if (!no) continue;
                    if (no === base) return true;
                    if (herdarFilhos && typeof no.contains === 'function' && no.contains(base)) return true;
                }
                if (herdarFilhos) {
                    const cadeia = this._construirCadeiaAncestraisCrossFrame(base);
                    for (let c = cadeia.length - 2; c >= 0; c--) {
                        const nivelPai = cadeia[c];
                        if (!nivelPai.doc || typeof nivelPai.doc.evaluate !== 'function') continue;
                        try {
                            const snapParent = nivelPai.doc.evaluate(expr, nivelPai.doc, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                            for (let j = 0; j < (snapParent ? snapParent.snapshotLength : 0); j++) {
                                const noParent = snapParent.snapshotItem(j);
                                if (noParent && (noParent === nivelPai.el || (typeof noParent.contains === 'function' && noParent.contains(nivelPai.el)))) {
                                    return true;
                                }
                            }
                        } catch (_) { }
                    }
                }
            } catch (_) { }
            return false;
        }

        elementoCorrespondeCss(el, seletorCss, herdarFilhos = true) {
            if (!el || typeof seletorCss !== 'string' || !seletorCss.trim()) return false;
            const base = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            if (!base) return false;
            try {
                const sel = seletorCss.trim();
                /* BUG-130: Suporte a seletor CSS recursivo atravessando <iframe> (... > iframe... > html > ...) */
                if (/iframe[^>]*>\s*html\b/i.test(sel)) {
                    const segsCss = sel.split(/\s*>\s*(?=html\b)/i).filter(Boolean);
                    const cadeia = this._construirCadeiaAncestraisCrossFrame(base).map(n => n.el);
                    if (cadeia.length >= segsCss.length) {
                        const offsetCss = cadeia.length - segsCss.length;
                        let todosBatem = true;
                        for (let s = 0; s < segsCss.length; s++) {
                            const noSeg = cadeia[offsetCss + s];
                            const segSel = segsCss[s].trim();
                            const ehUltimo = (s === segsCss.length - 1);
                            const bateu = (typeof noSeg.matches === 'function' && noSeg.matches(segSel))
                                || (ehUltimo && herdarFilhos && typeof noSeg.closest === 'function' && Boolean(noSeg.closest(segSel)));
                            if (!bateu) { todosBatem = false; break; }
                        }
                        if (todosBatem) return true;
                    }
                }
                /* ADR-016: Suporte a seletor Shadow DOM (host >>> interno) no inspetor de regras */
                if (/(?:>>>|::shadow)/.test(sel)) {
                    const partesSh = sel.split(/\s*(?:>>>|::shadow)\s*/).map((p) => p.trim()).filter(Boolean);
                    if (partesSh.length >= 2) {
                        const ultSel = partesSh[partesSh.length - 1];
                        const hostSel = partesSh[partesSh.length - 2];
                        const rn = typeof base.getRootNode === 'function' ? base.getRootNode() : null;
                        if (rn && rn.host && typeof base.matches === 'function' && (base.matches(ultSel) || (herdarFilhos && base.closest && base.closest(ultSel)))) {
                            if (typeof rn.host.matches === 'function' && (rn.host.matches(hostSel) || (rn.host.closest && rn.host.closest(hostSel)))) {
                                return true;
                            }
                        }
                    }
                }
                if (typeof base.matches === 'function' && base.matches(sel)) return true;
                if (herdarFilhos && typeof base.closest === 'function' && base.closest(sel)) return true;
                if (herdarFilhos) {
                    let winAtual = base.ownerDocument && base.ownerDocument.defaultView;
                    while (winAtual && winAtual.frameElement) {
                        const frameEl = winAtual.frameElement;
                        if (typeof frameEl.matches === 'function' && frameEl.matches(sel)) return true;
                        if (typeof frameEl.closest === 'function' && frameEl.closest(sel)) return true;
                        winAtual = frameEl.ownerDocument && frameEl.ownerDocument.defaultView;
                    }
                }
            } catch (_) { }
            return false;
        }

        normalizarExpressaoAtributoCss(expressao, tipoSeletor = '') {
            if (typeof expressao !== 'string') return '';
            let expr = expressao.trim();
            const ehXPath = (typeof tipoSeletor === 'string' && tipoSeletor.toLowerCase().includes('xpath')) || expr.startsWith('/') || expr.startsWith('(');
            if (!ehXPath && !expr.startsWith('[') && /^[a-zA-Z_][\w-]*(?:\^|\*|\$|~|\|)?=/.test(expr)) {
                if (/^[a-zA-Z_][\w-]*=$/.test(expr)) {
                    expr = `[${expr.slice(0, -1)}]`;
                } else {
                    const m = expr.match(/^([a-zA-Z_][\w-]*(?:\^|\*|\$|~|\|)?=)(.+)$/);
                    if (m) {
                        const val = m[2].trim();
                        const jaAspas = (val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"));
                        expr = `[${m[1]}${jaAspas ? val : `"${val.replace(/"/g, '\\"')}"`}]`;
                    }
                }
            }
            return expr;
        }

        validarExpressaoSeletor(expressao, tipoSeletor = '') {
            if (typeof expressao !== 'string' || !expressao.trim()) return false;
            const expr = this.normalizarExpressaoAtributoCss(expressao, tipoSeletor);
            const tipoLow = typeof tipoSeletor === 'string' ? tipoSeletor.toLowerCase() : '';
            try {
                if (/^Array\.from\(document\.querySelectorAll\(/i.test(expr) || /^iframe\.contentDocument\.querySelector\(/i.test(expr)) {
                    return true;
                }
                const ehXPath = tipoLow.includes('xpath') || expr.startsWith('/') || expr.startsWith('(');
                if (ehXPath) {
                    if (typeof document !== 'undefined' && typeof document.evaluate === 'function') {
                        const segsVal = this._dividirSegmentosXPathCrossFrame(expr);
                        for (let i = 0; i < segsVal.length; i++) {
                            document.evaluate(segsVal[i], document, null, XPathResult.ANY_TYPE, null);
                        }
                    }
                    return true;
                }
                if (tipoLow.includes('text')) {
                    return true;
                }
                const exprCss = expr.includes('<<') ? expr.split('<<')[0].trim() : expr;
                if (!exprCss) return false;
                /* ADR-016: Valida seletores modernos (:has, :is, :where, parciais) e cadeias Shadow DOM (>>> / ::shadow) / iframe (>>) */
                const segmentosCss = exprCss.split(/\s*(?:>>>|::shadow|>>)\s*/).map((p) => p.trim()).filter(Boolean);
                if (typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function') {
                    const frag = document.createDocumentFragment();
                    for (let si = 0; si < segmentosCss.length; si++) {
                        frag.querySelector(segmentosCss[si]);
                    }
                }
                return true;
            } catch (_) {
                return false;
            }
        }

        elementoCorrespondeRegraMapeamento(el, expressao, herdarFilhos = true, tipoSeletor = '') {
            if (!el || typeof expressao !== 'string' || !expressao.trim()) return false;
            try {
                const expr = this.normalizarExpressaoAtributoCss(expressao, tipoSeletor);
                if (!expr) return false;
                if (expr.startsWith('/') || expr.startsWith('(')) {
                    return this.elementoCorrespondeXPath(el, expr, herdarFilhos);
                }
                if (/^document\.querySelector/i.test(expr)) {
                    const m = expr.match(/^document\.querySelector(?:All)?\(\s*['"`](.*?)['"`]\s*\)/i);
                    if (m && m[1]) {
                        return this.elementoCorrespondeCss(el, m[1], herdarFilhos);
                    }
                }
                return this.elementoCorrespondeCss(el, expr, herdarFilhos);
            } catch (_) {
                return false;
            }
        }

        obterClassificacaoRegraCustomizada(el, apenasUsuario = false) {
            if (!el) return null;
            const base = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            if (!base) return null;

            if (!apenasUsuario) {
                const agora = Date.now();
                if (base === this._p_cacheEl && (agora - this._p_cacheTs) < 16) {
                    return this._p_cacheRes;
                }
                const det = this.obterDiagnosticoRegraDetalhado(base, false);
                const resultado = det ? det.tipo : null;
                this._p_cacheEl = base;
                this._p_cacheTs = agora;
                this._p_cacheRes = resultado;
                return resultado;
            }

            const detUsuario = this.obterDiagnosticoRegraDetalhado(base, true);
            return detUsuario ? detUsuario.tipo : null;
        }

        descreverNoCurto(el) {
            if (!el || el.nodeType !== Node.ELEMENT_NODE) return '';
            const tag = (el.tagName || '').toLowerCase();
            const idSufixo = el.id ? `#${el.id}` : '';
            const clsStr = (typeof el.className === 'string' && el.className.trim())
                ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
                : '';
            return `<${tag}${idSufixo}${clsStr}>`;
        }

        _p_temTextoDiretoVisivel(el) {
            if (!el || !el.childNodes) return false;
            const filhos = el.childNodes;
            for (let i = 0; i < filhos.length; i++) {
                const ch = filhos[i];
                if (ch && ch.nodeType === Node.TEXT_NODE && String(ch.nodeValue || '').trim().length > 0) {
                    return true;
                }
            }
            return false;
        }

        temEventosAssociadosAoObjeto(el) {
            if (!el) return null;
            const baseInicial = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            const dentroDeBlocoTexto = Boolean(baseInicial && typeof baseInicial.closest === 'function' && baseInicial.closest('p, article, blockquote, pre'));
            let atual = baseInicial;
            let profundidade = 0;

            while (atual && atual !== document.body && atual !== document.documentElement && profundidade < 3) {
                profundidade++;
                if (atual.nodeType === Node.ELEMENT_NODE) {
                    const tagAtual = (atual.tagName || '').toLowerCase();
                    if (profundidade === 3) {
                        if (dentroDeBlocoTexto || TAGS_ESTRUTURAIS_WIZ.has(tagAtual) || tagAtual === 'table' || tagAtual === 'tbody') {
                            break;
                        }
                        if (String(atual.textContent || '').trim().length > 60) {
                            break;
                        }
                    }
                    const descNo = this.descreverNoCurto(atual);
                    const onde = profundidade === 1 ? 'no elemento' : `no ancestral +${profundidade - 1}`;

                    if (atual.onclick) return `evento JS onclick em ${descNo} (${onde})`;
                    if (atual.ondblclick) return `evento JS ondblclick em ${descNo} (${onde})`;
                    if (atual.onmousedown) return `evento JS onmousedown em ${descNo} (${onde})`;
                    if (atual.onmouseup) return `evento JS onmouseup em ${descNo} (${onde})`;
                    if (atual.onpointerdown) return `evento JS onpointerdown em ${descNo} (${onde})`;
                    if (atual.onpointerup) return `evento JS onpointerup em ${descNo} (${onde})`;
                    /* Frente 4: inclui eventos de teclado no elemento e no elemento pai (captura icones filhos) */
                    if (atual.onkeydown) return `evento JS onkeydown em ${descNo} (${onde})`;
                    if (atual.onkeyup) return `evento JS onkeyup em ${descNo} (${onde})`;
                    if (atual.onkeypress) return `evento JS onkeypress em ${descNo} (${onde})`;

                    if (atual.attributes && atual.attributes.length > 0) {
                        for (let a = 0; a < atual.attributes.length; a++) {
                            const attrNome = (atual.attributes[a].name || '').toLowerCase();
                            if (ATRIBUTOS_CLIQUE_JS.has(attrNome)) {
                                return `atributo ${attrNome} em ${descNo} (${onde})`;
                            }
                            const jsActionEmWrapperCurto = (
                                profundidade === 2 &&
                                !TAGS_ESTRUTURAIS_WIZ.has(tagAtual) &&
                                (!atual.querySelector || !atual.querySelector('p, h1, h2, h3, h4, h5, h6, article, section, main, pre, code, table')) &&
                                String(atual.textContent || '').trim().length <= 80
                            );
                            if (attrNome === 'jsaction' && !TAGS_ESTRUTURAIS_WIZ.has(tagAtual) && (profundidade === 1 || jsActionEmWrapperCurto)) {
                                const valJsAction = String(atual.attributes[a].value || '');
                                if (RX_JSACTION_CLIQUE.test(valJsAction)) {
                                    return `atributo jsaction (clique) em ${descNo} (${onde})`;
                                }
                            }
                        }
                    }
                }
                atual = atual.parentElement || (atual.getRootNode && atual.getRootNode().host) || null;
            }
            return null;
        }

        resolverTipoElementoPorPrioridade(el) {
            return this.obterDiagnosticoElemento(el).tipo;
        }

    }

        const _ext_RegrasEInspetorDOM = [
        { g: 'JusGovXPathInspetorUi', p: './xpath-inspetor-ui.js' }
    ];
    for (let i = 0; i < _ext_RegrasEInspetorDOM.length; i++) {
        const it = _ext_RegrasEInspetorDOM[i];
        const Cls = (typeof self !== 'undefined' && typeof self[it.g] === 'function')
            ? self[it.g]
            : ((typeof require === 'function') ? (() => { try { return require(it.p); } catch (_) { return null; } })() : null);
        if (Cls && typeof Cls.instalarEm === 'function') {
            Cls.instalarEm(RegrasEInspetorDOM.prototype);
        }
    }

    Object.freeze(RegrasEInspetorDOM.prototype);
    return RegrasEInspetorDOM;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "xpath_regras_inspetor";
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
            origem: "src/mod-XPath/xpath-regras-inspetor.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
