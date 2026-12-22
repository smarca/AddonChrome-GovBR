/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/browser-hal-driver.js
- Hash: 312ac47690dcdc1e2a3fffa58a088af0
- Sign: a61f5e62b56e5e8861395a39492eaf1eb93bafa51e7c71c23568c7e212cfeccf
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/browser-hal-driver.js
 * - Classe Exportada: BrowserHalDriver (self.JusGovBrowserHalDriver + self.JusGovInstanciaBrowserHal)
 * - Responsabilidade: Camada de Abstracao de Hardware do Navegador (BrowserHAL - Clean-Room Chrome 116+ MV3)
 *   entre o motor de execucao e o DOM/Browser: Universo de Handles Efemeros (WeakRef/WeakMap),
 *   navegacao relativa na arvore DOM/Shadow, geometria e hit-test cross-frame/Shadow, propriedades JS
 *   e atributos em lote seguros, observacao diferencial descartavel (didChange), busca textual
 *   normalizada (smartSearch) e extracao estruturada de tabelas 2D e listas/cards.
 * - Politica: 100% nativo no Chrome MV3, zero dependencias externas, zero chrome.debugger, zero nativeMessaging.
 * - Referencias: ADR-172, ROOT-00, ROOT-21, ROOT-22, ENG-00.1, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        /* ENG-03: Guarda de idempotência preservando universo de handles em retry */
        if (root && typeof root.JusGovBrowserHalDriver === 'function' && root.JusGovInstanciaBrowserHal) return;
        const Cls = factory(root);
        root.JusGovBrowserHalDriver = Cls;
        if (!root.JusGovInstanciaBrowserHal) {
            try { root.JusGovInstanciaBrowserHal = new Cls(); } catch (_) { }
        }
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const BasePai = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class { constructor(n) { this.nome = n || 'BrowserHalDriver'; } destruir() { return true; } };

    const MAX_HANDLES_UNIVERSO = 2000;
    const MAX_OBSERVADORES_DIF = 64;
    const PROPS_BLOQUEADAS = new Set(['__proto__', 'prototype', 'constructor']);
    const TAGS_IGNORAR_TEXTO = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG']);

    const NULL_BROWSER_HAL = Object.freeze({
        adquirirHandle: () => null,
        localizarTodos: () => [],
        resolverElemento: () => null,
        liberarHandle: () => false,
        resetarUniverso: () => ({ handlesRemovidos: 0, observadoresRemovidos: 0 }),
        obterElementoFocado: () => null,
        contarElementos: () => 0,
        testarSeletor: () => ({ ok: false, valido: false, quantidade: 0 }),
        obterPai: () => null,
        obterFilhos: () => [],
        temFilhos: () => false,
        obterIrmaoProximo: () => null,
        obterIrmaoAnterior: () => null,
        obterAncestrais: () => [],
        ehDescendenteDe: () => false,
        obterIndiceElemento: () => -1,
        garantirVisivel: () => false,
        obterRetanguloLocal: () => null,
        obterRetanguloGlobalLocal: () => null,
        obterElementoNoPonto: () => null,
        obterOpcoesSelect: () => [],
        obterAtributo: () => null,
        obterAtributosTodos: () => ({}),
        definirAtributosTodos: () => ({ ok: false, aplicados: 0 }),
        obterPropriedade: () => undefined,
        definirPropriedade: () => false,
        adicionarClasse: () => false,
        removerClasse: () => false,
        alternarClasse: () => false,
        definirEstilo: () => false,
        removerEstilo: () => false,
        moverAntesDe: () => false,
        observarMudancas: () => ({ ok: false }),
        houveMudancaElementos: () => false,
        descartarObservador: () => false,
        buscarTextoInteligente: () => [],
        obterBaseUri: () => '',
        extrairTabela: () => ({ ok: false, linhas: [], objetos: [] }),
        extrairLista: () => [],
        destruir: () => true
    });

    /* Normaliza texto removendo acentos, espacos exóticos e espacos multiplos */
    function normalizarTextoBusca(str, preservarAcentos = false) {
        let s = String(str || '').replace(/[\u00A0\u200B\u200C\u200D\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim();
        if (!preservarAcentos && typeof s.normalize === 'function') {
            s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        }
        return s;
    }

    /* Verifica se o atributo ou valor envolve vetor XSS inline */
    function atributoEhInseguro(nome, valor) {
        const n = String(nome || '').trim().toLowerCase();
        if (!n || n.startsWith('on') || PROPS_BLOQUEADAS.has(n)) return true;
        if (n === 'href' || n === 'src' || n === 'action' || n === 'formaction' || n === 'xlink:href') {
            const v = String(valor || '').trim();
            if (/^(?:javascript|vbscript):|^data:text\/html/i.test(v)) return true;
        }
        return false;
    }

    /* Checa visibilidade priorizando API nativa Blink C++ checkVisibility */
    function checarVisibilidadeElemento(el) {
        if (!el || el.nodeType !== 1 || el.isConnected === false) return false;
        if (typeof el.checkVisibility === 'function') {
            try { return Boolean(el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })); } catch (_) { }
        }
        try {
            const win = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
            const st = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(el) : null;
            if (st && (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0)) return false;
            const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
            return Boolean(r && r.width > 0 && r.height > 0);
        } catch (_) {
            return true;
        }
    }

    /* Sobe um nivel na arvore DOM cruzando fronteiras de ShadowRoot */
    function subirUmNivelComShadow(el) {
        if (!el) return null;
        if (el.parentElement) return el.parentElement;
        if (typeof el.getRootNode === 'function') {
            const rn = el.getRootNode();
            if (rn && rn.host && rn.host !== el) return rn.host;
        }
        return null;
    }

    /* Classe principal: Driver Clean-Room de Hardware do Browser (BrowserHAL) */
    class BrowserHalDriver extends BasePai {
        #seqHandle = 0;
        #handlesPorId = new Map();
        #idPorElemento = typeof WeakMap === 'function' ? new WeakMap() : null;
        #observadoresDif = new Map();
        #redeMain = { instalado: false, token: '', pendentes: 0, ultimaResposta: null, historico: [], ultimaRota: '', ouvintes: new Set(), listenerMsg: null };
        #seletorCompostoInst = null;
        #seletorUnifInst = null;

        constructor() {
            super('BrowserHalDriver');
        }

        static get NULL_OBJECT() {
            return NULL_BROWSER_HAL;
        }

        /* ------------------------------------------------------------------ *
         * 1. UNIVERSO DE HANDLES EFEMEROS (WeakRef + WeakMap, zero leaks)
         * ------------------------------------------------------------------ */

        #extrairElementoDeRef(ref) {
            if (!ref) return null;
            const el = (typeof ref.deref === 'function') ? ref.deref() : ref;
            if (!el || el.isConnected === false) return null;
            return el;
        }

        #podarHandlesMortos() {
            if (this.#handlesPorId.size < MAX_HANDLES_UNIVERSO) return;
            for (const [hid, ref] of Array.from(this.#handlesPorId.entries())) {
                if (!this.#extrairElementoDeRef(ref)) this.#handlesPorId.delete(hid);
            }
            while (this.#handlesPorId.size >= MAX_HANDLES_UNIVERSO) {
                const primeiro = this.#handlesPorId.keys().next().value;
                if (primeiro === undefined) break;
                this.#handlesPorId.delete(primeiro);
            }
        }

        #obterSeletorUnificado(doc) {
            const ClsSel = (root && (root.JusGovAutomateSeletores || root.JusGovLibSeletor)) || null;
            if (!ClsSel) return null;
            if (!this.#seletorUnifInst) { try { this.#seletorUnifInst = (typeof ClsSel === 'function') ? new ClsSel({ documentoRaiz: doc }) : ClsSel; } catch (_) { this.#seletorUnifInst = null; } }
            return this.#seletorUnifInst;
        }
        localizarTodos(alvoOuDef, raiz = null) {
            if (!alvoOuDef) return [];
            if (typeof alvoOuDef === 'object' && alvoOuDef.nodeType === 1) return alvoOuDef.isConnected === false ? [] : [alvoOuDef];
            const doc = raiz || (typeof document !== 'undefined' ? document : null);
            if (!doc) return [];
            if (typeof alvoOuDef === 'string') {
                const sTrim = alvoOuDef.trim();
                if (!sTrim) return [];
                if (sTrim.startsWith('h_') && this.#handlesPorId.has(sTrim)) { const elH = this.#extrairElementoDeRef(this.#handlesPorId.get(sTrim)); return elH ? [elH] : []; }
            }
            const selInst = this.#obterSeletorUnificado(doc);
            if (selInst && typeof selInst.resolverTodosUnificado === 'function') { try { const ach = selInst.resolverTodosUnificado(alvoOuDef, doc, {}); if (Array.isArray(ach) && ach.length > 0) return ach; } catch (_) { } }
            if (typeof alvoOuDef === 'object' && Array.isArray(alvoOuDef.seletores)) {
                for (let i = 0; i < alvoOuDef.seletores.length; i++) {
                    const d = alvoOuDef.seletores[i], exprD = typeof d === 'string' ? d : String((d && (d.expressao || d.seletor)) || '');
                    if (!exprD) continue;
                    const listaD = this.#localizarTodosPorSeletor(exprD, doc);
                    if (listaD.length > 0) return listaD;
                }
                return [];
            }
            if (typeof alvoOuDef === 'object') { const exprObj = String(alvoOuDef.expressao || alvoOuDef.seletor || '').trim(); return exprObj ? this.#localizarTodosPorSeletor(exprObj, doc) : []; }
            return this.#localizarTodosPorSeletor(alvoOuDef, doc);
        }
        #localizarTodosPorSeletor(seletor, raiz = null) {
            const sel = String(seletor || '').trim();
            if (!sel) return [];
            const doc = raiz || (typeof document !== 'undefined' ? document : null);
            if (!doc) return [];
            if (/:eq\(\d+\)|\[(?:Text|Title|OwnText)[*=~^@]?=/i.test(sel)) {
                const ClsSelComp = (root && (root.JusGovAutomateSeletoresCompostos || root.JusGovLibSeletorComposto)) || null;
                if (ClsSelComp) {
                    try {
                        if (!this.#seletorCompostoInst) this.#seletorCompostoInst = (typeof ClsSelComp === 'function') ? new ClsSelComp() : ClsSelComp;
                        const fnSel = this.#seletorCompostoInst && this.#seletorCompostoInst.executarSeletorComposto;
                        if (typeof fnSel === 'function') { const listaComp = fnSel.call(this.#seletorCompostoInst, sel, doc); if (Array.isArray(listaComp) && listaComp.length > 0) return listaComp; }
                    } catch (_) { }
                }
            }
            if (sel.startsWith('/') || sel.startsWith('./') || sel.startsWith('../') || sel.startsWith('(')) {
                try {
                    const docEval = doc.ownerDocument || doc;
                    if (typeof docEval.evaluate === 'function' && typeof XPathResult !== 'undefined') {
                        const snap = docEval.evaluate(sel, doc, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                        const out = [];
                        for (let i = 0; i < snap.snapshotLength; i++) { const item = snap.snapshotItem(i); if (item && item.nodeType === 1) out.push(item); }
                        if (out.length > 0) return out;
                    }
                } catch (_) { }
            }
            try { if (typeof doc.querySelectorAll === 'function') { const cssRes = Array.from(doc.querySelectorAll(sel)); if (cssRes.length > 0) return cssRes; } } catch (_) { }
            const wdm = root && root.JusGovWebDomModerno;
            if (wdm && typeof wdm.consultarProfundo === 'function') { try { const lista = wdm.consultarProfundo(sel, doc); if (Array.isArray(lista) && lista.length > 0) return lista; } catch (_) { } }
            return [];
        }

        adquirirHandle(alvoOuSeletor, raiz = null) {
            const el = this.resolverElemento(alvoOuSeletor, raiz);
            if (!el) return null;
            if (this.#idPorElemento) {
                const existente = this.#idPorElemento.get(el);
                if (existente && this.#handlesPorId.has(existente)) return existente;
            }
            this.#podarHandlesMortos();
            const hid = `h_${++this.#seqHandle}`;
            const ref = (typeof WeakRef === 'function') ? new WeakRef(el) : el;
            this.#handlesPorId.set(hid, ref);
            if (this.#idPorElemento && typeof el === 'object') {
                try { this.#idPorElemento.set(el, hid); } catch (_) { }
            }
            return hid;
        }

        resolverElemento(alvoOuHandle, raiz = null) {
            if (!alvoOuHandle) return null;
            if (typeof alvoOuHandle === 'object' && alvoOuHandle.nodeType === 1) return alvoOuHandle.isConnected === false ? null : alvoOuHandle;
            if (typeof alvoOuHandle === 'string') {
                const s = alvoOuHandle.trim();
                if (!s) return null;
                if (s.startsWith('h_') && this.#handlesPorId.has(s)) { const el = this.#extrairElementoDeRef(this.#handlesPorId.get(s)); if (!el) this.#handlesPorId.delete(s); return el; }
                const lista = this.localizarTodos(s, raiz);
                return lista.length > 0 ? lista[0] : null;
            }
            if (typeof alvoOuHandle === 'object' && (Array.isArray(alvoOuHandle.seletores) || alvoOuHandle.expressao || alvoOuHandle.seletor)) {
                const listaObj = this.localizarTodos(alvoOuHandle, raiz);
                return listaObj.length > 0 ? listaObj[0] : null;
            }
            return null;
        }

        liberarHandle(handleId) {
            if (typeof handleId !== 'string') return false;
            return this.#handlesPorId.delete(handleId);
        }

        resetarUniverso() {
            const handlesRemovidos = this.#handlesPorId.size;
            this.#handlesPorId.clear();
            let observadoresRemovidos = 0;
            for (const reg of this.#observadoresDif.values()) {
                try { if (reg && reg.observer) reg.observer.disconnect(); } catch (_) { }
                observadoresRemovidos++;
            }
            this.#observadoresDif.clear();
            return { handlesRemovidos, observadoresRemovidos };
        }

        obterElementoFocado(raiz = null) {
            let docAtual = raiz || (typeof document !== 'undefined' ? document : null);
            let focado = null;
            let guarda = 0;
            while (docAtual && guarda < 12) {
                guarda++;
                let ativo = docAtual.activeElement || null;
                while (ativo && ativo.shadowRoot && ativo.shadowRoot.activeElement) {
                    ativo = ativo.shadowRoot.activeElement;
                }
                if (!ativo) break;
                focado = ativo;
                const tag = String(ativo.tagName || '').toUpperCase();
                if (tag === 'IFRAME' || tag === 'FRAME') {
                    try {
                        const subDoc = ativo.contentDocument || (ativo.contentWindow && ativo.contentWindow.document);
                        if (subDoc && subDoc !== docAtual) { docAtual = subDoc; continue; }
                    } catch (_) { break; }
                }
                break;
            }
            return focado ? this.adquirirHandle(focado) : null;
        }

        contarElementos(seletor, raiz = null) {
            return this.localizarTodos(seletor, raiz).length;
        }

        testarSeletor(seletor, raiz = null) {
            const ehObjDef = Boolean(seletor && typeof seletor === 'object' && (Array.isArray(seletor.seletores) || seletor.expressao || seletor.seletor));
            const sel = ehObjDef ? '' : String(seletor || '').trim();
            if (!ehObjDef && !sel) return { ok: false, valido: false, tipo: 'vazio', quantidade: 0, primeiroVisivel: false, amostra: [] };
            const wdm = root && root.JusGovWebDomModerno;
            let validacao = { valido: true, tipo: ehObjDef ? 'objeto' : (sel.startsWith('/') ? 'xpath' : 'css'), erro: '' };
            if (!ehObjDef && wdm && typeof wdm.validarSeletorModerno === 'function') {
                validacao = wdm.validarSeletorModerno(sel);
            }
            if (!validacao.valido) {
                return { ok: false, valido: false, tipo: validacao.tipo || 'invalido', erro: validacao.erro || 'Seletor invalido', quantidade: 0, primeiroVisivel: false, amostra: [] };
            }
            const lista = ehObjDef ? this.localizarTodos(seletor, raiz) : this.#localizarTodosPorSeletor(sel, raiz);
            const amostra = lista.slice(0, 5).map((el) => ({
                handleId: this.adquirirHandle(el),
                tag: String(el.tagName || '').toLowerCase(),
                id: el.id || '',
                texto: String(el.innerText || el.textContent || '').trim().slice(0, 80),
                visivel: checarVisibilidadeElemento(el)
            }));
            return {
                ok: true,
                valido: true,
                tipo: validacao.tipo || 'css',
                quantidade: lista.length,
                primeiroVisivel: amostra.length > 0 ? amostra[0].visivel : false,
                amostra
            };
        }

        /* ------------------------------------------------------------------ *
         * 2. NAVEGACAO RELATIVA NA ARVORE DOM (com suporte a Shadow DOM)
         * ------------------------------------------------------------------ */

        obterPai(alvo, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            const pai = subirUmNivelComShadow(el);
            return pai ? this.adquirirHandle(pai) : null;
        }

        obterFilhos(alvo, raiz = null, filtroSeletor = '') {
            const el = this.resolverElemento(alvo, raiz);
            if (!el) return [];
            const filhosBase = Array.from(el.children || []);
            const filhosShadow = (el.shadowRoot && el.shadowRoot.children) ? Array.from(el.shadowRoot.children) : [];
            const todos = filhosBase.concat(filhosShadow);
            const filtro = String(filtroSeletor || '').trim();
            const filtrados = filtro
                ? todos.filter((f) => { try { return typeof f.matches === 'function' && f.matches(filtro); } catch (_) { return false; } })
                : todos;
            return filtrados.map((f) => this.adquirirHandle(f)).filter(Boolean);
        }

        temFilhos(alvo, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el) return false;
            return Boolean((el.children && el.children.length > 0) || (el.shadowRoot && el.shadowRoot.children && el.shadowRoot.children.length > 0));
        }

        obterIrmaoProximo(alvo, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            return (el && el.nextElementSibling) ? this.adquirirHandle(el.nextElementSibling) : null;
        }

        obterIrmaoAnterior(alvo, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            return (el && el.previousElementSibling) ? this.adquirirHandle(el.previousElementSibling) : null;
        }

        obterAncestrais(alvo, raiz = null, maxProf = 32) {
            let cur = subirUmNivelComShadow(this.resolverElemento(alvo, raiz));
            const limite = Math.max(1, Math.min(64, Number(maxProf || 32)));
            const out = [];
            while (cur && out.length < limite) {
                const hid = this.adquirirHandle(cur);
                if (hid) out.push(hid);
                cur = subirUmNivelComShadow(cur);
            }
            return out;
        }

        ehDescendenteDe(alvo, ancestralAlvo, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            const anc = this.resolverElemento(ancestralAlvo, raiz);
            if (!el || !anc || el === anc) return false;
            if (typeof anc.contains === 'function' && anc.contains(el)) return true;
            let cur = subirUmNivelComShadow(el);
            let guarda = 0;
            while (cur && guarda < 64) {
                guarda++;
                if (cur === anc) return true;
                cur = subirUmNivelComShadow(cur);
            }
            return false;
        }

        obterIndiceElemento(alvo, raiz = null, mesmaTag = false) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el) return -1;
            const pai = el.parentElement || (typeof el.getRootNode === 'function' ? el.getRootNode() : null);
            const lista = pai && pai.children ? Array.from(pai.children) : [];
            if (!mesmaTag) return lista.indexOf(el);
            const tag = String(el.tagName || '').toUpperCase();
            let idx = 0;
            for (let i = 0; i < lista.length; i++) {
                if (lista[i] === el) return idx;
                if (String(lista[i].tagName || '').toUpperCase() === tag) idx++;
            }
            return -1;
        }

        /* ------------------------------------------------------------------ *
         * 3. GEOMETRIA, VISIBILIDADE NATIVA E HIT-TEST CROSS-FRAME / SHADOW
         * ------------------------------------------------------------------ */

        garantirVisivel(alvo, raiz = null, opcoes = {}) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el) return false;
            try {
                if (typeof el.scrollIntoView === 'function') {
                    let jaVisivel = false;
                    if (typeof el.getBoundingClientRect === 'function') {
                        const r = el.getBoundingClientRect();
                        const win = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                        const vw = (win && win.innerWidth) || 0, vh = (win && win.innerHeight) || 0;
                        jaVisivel = vw > 0 && vh > 0 && r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= vh && r.left >= 0 && r.right <= vw;
                    }
                    if (!jaVisivel) {
                        el.scrollIntoView({
                            container: 'nearest',
                            block: opcoes.block || 'nearest',
                            inline: opcoes.inline || 'nearest',
                            behavior: opcoes.behavior || 'instant'
                        });
                    }
                }
            } catch (_) {
                try {
                    if (typeof el.scrollIntoView === 'function') {
                        el.scrollIntoView({
                            block: opcoes.block || 'nearest',
                            inline: opcoes.inline || 'nearest',
                            behavior: opcoes.behavior || 'instant'
                        });
                    }
                } catch (_2) { }
            }
            return checarVisibilidadeElemento(el);
        }

        obterRetanguloLocal(alvo, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el || typeof el.getBoundingClientRect !== 'function') return null;
            const r = el.getBoundingClientRect();
            const win = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
            return {
                left: Math.round(r.left * 100) / 100,
                top: Math.round(r.top * 100) / 100,
                right: Math.round(r.right * 100) / 100,
                bottom: Math.round(r.bottom * 100) / 100,
                width: Math.round(r.width * 100) / 100,
                height: Math.round(r.height * 100) / 100,
                centerX: Math.round((r.left + r.width / 2) * 100) / 100,
                centerY: Math.round((r.top + r.height / 2) * 100) / 100,
                visivel: checarVisibilidadeElemento(el),
                viewportW: (win && win.innerWidth) || 0,
                viewportH: (win && win.innerHeight) || 0,
                dpr: (win && win.devicePixelRatio) || 1
            };
        }

        obterRetanguloGlobalLocal(alvo, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            const base = this.obterRetanguloLocal(el, raiz);
            if (!base) return null;
            let offX = 0;
            let offY = 0;
            let profundidadeFrames = 0;
            let bloqueadoCrossOrigin = false;
            try {
                let winAtual = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                while (winAtual && winAtual !== winAtual.parent && profundidadeFrames < 12) {
                    const fe = winAtual.frameElement;
                    if (!fe || typeof fe.getBoundingClientRect !== 'function') {
                        bloqueadoCrossOrigin = true;
                        break;
                    }
                    const fr = fe.getBoundingClientRect();
                    const pWin = fe.ownerDocument && fe.ownerDocument.defaultView;
                    const st = pWin && typeof pWin.getComputedStyle === 'function' ? pWin.getComputedStyle(fe) : null;
                    const bLeft = st ? (parseFloat(st.borderLeftWidth) || 0) : 0;
                    const bTop = st ? (parseFloat(st.borderTopWidth) || 0) : 0;
                    offX += fr.left + bLeft;
                    offY += fr.top + bTop;
                    profundidadeFrames++;
                    winAtual = winAtual.parent;
                }
            } catch (_) {
                bloqueadoCrossOrigin = true;
            }
            return Object.assign({}, base, {
                left: Math.round((base.left + offX) * 100) / 100,
                top: Math.round((base.top + offY) * 100) / 100,
                right: Math.round((base.right + offX) * 100) / 100,
                bottom: Math.round((base.bottom + offY) * 100) / 100,
                centerX: Math.round((base.centerX + offX) * 100) / 100,
                centerY: Math.round((base.centerY + offY) * 100) / 100,
                offsetFrameX: Math.round(offX * 100) / 100,
                offsetFrameY: Math.round(offY * 100) / 100,
                profundidadeFrames,
                bloqueadoCrossOrigin
            });
        }

        obterElementoNoPonto(x, y, raiz = null) {
            let docAtual = raiz || (typeof document !== 'undefined' ? document : null);
            let px = Number(x);
            let py = Number(y);
            if (!docAtual || !Number.isFinite(px) || !Number.isFinite(py)) return null;
            let alvo = null;
            let guarda = 0;
            while (docAtual && typeof docAtual.elementFromPoint === 'function' && guarda < 12) {
                guarda++;
                let el = docAtual.elementFromPoint(px, py);
                if (!el) break;
                let gShadow = 0;
                while (el && el.shadowRoot && typeof el.shadowRoot.elementFromPoint === 'function' && gShadow < 8) {
                    gShadow++;
                    const interno = el.shadowRoot.elementFromPoint(px, py);
                    if (!interno || interno === el) break;
                    el = interno;
                }
                alvo = el;
                const tag = String(el.tagName || '').toUpperCase();
                if (tag === 'IFRAME' || tag === 'FRAME') {
                    try {
                        const subDoc = el.contentDocument || (el.contentWindow && el.contentWindow.document);
                        if (subDoc && subDoc !== docAtual && typeof el.getBoundingClientRect === 'function') {
                            const fr = el.getBoundingClientRect();
                            px -= fr.left;
                            py -= fr.top;
                            docAtual = subDoc;
                            continue;
                        }
                    } catch (_) { break; }
                }
                break;
            }
            return alvo ? this.adquirirHandle(alvo) : null;
        }

        /* ------------------------------------------------------------------ *
         * 4. OPCOES SELECT, ATRIBUTOS EM LOTE & PROPRIEDADES JS SEGURAS
         * ------------------------------------------------------------------ */

        obterOpcoesSelect(alvo, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el || !el.options) return [];
            return Array.from(el.options).map((opt, idx) => ({
                index: idx,
                value: String(opt.value || ''),
                text: String(opt.textContent || opt.label || '').trim(),
                selected: Boolean(opt.selected),
                disabled: Boolean(opt.disabled)
            }));
        }

        obterAtributo(alvo, nome, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el || !nome) return null;
            const n = String(nome).trim();
            if (n === 'text' || n === 'innerText') return String(el.innerText !== undefined ? el.innerText : (el.textContent || '')).trim();
            if (n === 'value' && 'value' in el) return el.value;
            if (n === 'checked' && 'checked' in el) return Boolean(el.checked);
            return typeof el.getAttribute === 'function' ? el.getAttribute(n) : null;
        }

        obterAtributosTodos(alvo, nomes = null, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el) return {};
            const out = {};
            if (Array.isArray(nomes) && nomes.length > 0) {
                for (let i = 0; i < nomes.length; i++) {
                    const k = String(nomes[i] || '').trim();
                    if (k) out[k] = this.obterAtributo(el, k);
                }
                return out;
            }
            if (el.attributes) {
                for (let i = 0; i < el.attributes.length; i++) {
                    const a = el.attributes[i];
                    if (a && a.name) out[a.name] = a.value;
                }
            }
            return out;
        }

        definirAtributosTodos(alvo, mapaAtributos = {}, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el || !mapaAtributos || typeof mapaAtributos !== 'object') {
                return { ok: false, aplicados: 0, bloqueados: [] };
            }
            let aplicados = 0;
            const bloqueados = [];
            for (const [k, v] of Object.entries(mapaAtributos)) {
                if (atributoEhInseguro(k, v)) {
                    bloqueados.push(k);
                    continue;
                }
                try {
                    if (v === null || v === undefined) {
                        if (typeof el.removeAttribute === 'function') el.removeAttribute(k);
                    } else if (typeof el.setAttribute === 'function') {
                        el.setAttribute(k, String(v));
                    }
                    aplicados++;
                } catch (_) { }
            }
            return { ok: aplicados > 0 || bloqueados.length === 0, aplicados, bloqueados };
        }

        obterPropriedade(alvo, caminho, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el || !caminho) return undefined;
            const partes = String(caminho).split('.').map((p) => p.trim()).filter(Boolean);
            let cur = el;
            for (let i = 0; i < partes.length; i++) {
                if (PROPS_BLOQUEADAS.has(partes[i])) return undefined;
                if (cur === null || cur === undefined) return undefined;
                cur = cur[partes[i]];
            }
            return cur;
        }

        /* Parte 2.1 (ARQ-142 / ADR-181): Primitivas nativas de classe, estilo inline e Element.prototype.moveBefore() */
        adicionarClasse(alvo, classes, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el || !el.classList) return false;
            const lista = Array.isArray(classes) ? classes : String(classes || '').split(/\s+/);
            lista.map((c) => String(c || '').trim()).filter(Boolean).forEach((c) => el.classList.add(c));
            return true;
        }
        removerClasse(alvo, classes, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el || !el.classList) return false;
            const lista = Array.isArray(classes) ? classes : String(classes || '').split(/\s+/);
            lista.map((c) => String(c || '').trim()).filter(Boolean).forEach((c) => el.classList.remove(c));
            return true;
        }
        alternarClasse(alvo, classe, forcar, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            const nm = String(classe || '').trim();
            if (!el || !el.classList || !nm) return false;
            return typeof forcar === 'boolean' ? el.classList.toggle(nm, forcar) : el.classList.toggle(nm);
        }
        definirEstilo(alvo, mapaOuProp, valor = '', raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el || !el.style) return false;
            const _valCssSeguro = (v) => !/(?:javascript|vbscript)\s*:|expression\s*\(/i.test(String(v ?? ''));
            if (mapaOuProp && typeof mapaOuProp === 'object') {
                Object.keys(mapaOuProp).forEach((k) => {
                    const vStr = String(mapaOuProp[k] ?? '');
                    if (!k || !_valCssSeguro(vStr)) return;
                    try {
                        if (k.includes('-')) el.style.setProperty(k, vStr);
                        else el.style[k] = vStr;
                    } catch (_) { }
                });
                return true;
            }
            const prop = String(mapaOuProp || '').trim(), vStr = String(valor ?? '');
            if (!prop || !_valCssSeguro(vStr)) return false;
            try {
                if (prop.includes('-')) el.style.setProperty(prop, vStr);
                else el.style[prop] = vStr;
                return true;
            } catch (_) { return false; }
        }
        removerEstilo(alvo, props, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el || !el.style) return false;
            const lista = Array.isArray(props) ? props : String(props || '').split(/[,\s]+/);
            lista.map((p) => String(p || '').trim()).filter(Boolean).forEach((p) => {
                const kebab = p.startsWith('--') ? p : p.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
                try { el.style.removeProperty(kebab); } catch (_) { }
            });
            return true;
        }
        moverAntesDe(alvo, novoPai, refFilho = null, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            const pai = this.resolverElemento(novoPai, raiz);
            if (!el || !pai) return false;
            const ref = refFilho ? this.resolverElemento(refFilho, pai) : null;
            try {
                if (typeof pai.moveBefore === 'function') { pai.moveBefore(el, ref || null); return true; }
                pai.insertBefore(el, ref || null);
                return true;
            } catch (_) { return false; }
        }

        definirPropriedade(alvo, caminho, valor, raiz = null) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el || !caminho) return false;
            const partes = String(caminho).split('.').map((p) => p.trim()).filter(Boolean);
            if (partes.length === 0 || partes.some((p) => PROPS_BLOQUEADAS.has(p))) return false;
            let cur = el;
            for (let i = 0; i < partes.length - 1; i++) {
                if (cur === null || cur === undefined || typeof cur !== 'object') return false;
                cur = cur[partes[i]];
            }
            const propFinal = partes[partes.length - 1];
            if (!cur || typeof cur !== 'object') return false;
            try {
                /* Usa setter nativo do prototipo em value/checked para compatibilidade React/Angular/Vue */
                if (cur === el && (propFinal === 'value' || propFinal === 'checked')) {
                    const win = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                    const tag = String(el.tagName || '').toUpperCase();
                    const proto = win && (
                        tag === 'TEXTAREA' ? (win.HTMLTextAreaElement && win.HTMLTextAreaElement.prototype)
                            : (tag === 'SELECT' ? (win.HTMLSelectElement && win.HTMLSelectElement.prototype)
                                : (win.HTMLInputElement && win.HTMLInputElement.prototype))
                    );
                    const desc = proto ? Object.getOwnPropertyDescriptor(proto, propFinal) : null;
                    if (desc && typeof desc.set === 'function') desc.set.call(el, valor);
                    else cur[propFinal] = valor;
                    if (typeof el.dispatchEvent === 'function' && win && typeof win.Event === 'function') {
                        el.dispatchEvent(new win.Event('input', { bubbles: true }));
                        el.dispatchEvent(new win.Event('change', { bubbles: true }));
                    }
                    return true;
                }
                cur[propFinal] = valor;
                return true;
            } catch (_) {
                return false;
            }
        }

        /* ------------------------------------------------------------------ *
         * 5. OBSERVACAO DIFERENCIAL (didChange) & BUSCA INTELIGENTE
         * ------------------------------------------------------------------ */

        observarMudancas(chave, seletorOuRaiz = null, opcoes = {}) {
            const id = String(chave || 'padrao').trim();
            this.descartarObservador(id);
            const alvo = seletorOuRaiz
                ? this.resolverElemento(seletorOuRaiz, opcoes.raiz || null)
                : (typeof document !== 'undefined' ? (document.documentElement || document.body) : null);
            if (!alvo) return { ok: false, motivo: 'alvo_ausente' };
            if (typeof MutationObserver !== 'function') {
                this.#observadoresDif.set(id, { observer: null, mudou: false, mutacoes: 0, criadoEm: Date.now() });
                return { ok: true, chave: id, modo: 'noop_sem_observer' };
            }
            if (this.#observadoresDif.size >= MAX_OBSERVADORES_DIF) {
                const maisAntiga = this.#observadoresDif.keys().next().value;
                if (maisAntiga !== undefined) this.descartarObservador(maisAntiga);
            }
            const reg = { observer: null, mudou: false, mutacoes: 0, criadoEm: Date.now() };
            const obs = new MutationObserver((lista) => {
                if (lista && lista.length > 0) {
                    reg.mudou = true;
                    reg.mutacoes += lista.length;
                }
            });
            try {
                obs.observe(alvo, {
                    childList: opcoes.childList !== false,
                    subtree: opcoes.subtree !== false,
                    characterData: opcoes.characterData !== false,
                    attributes: Boolean(opcoes.attributes)
                });
                reg.observer = obs;
                this.#observadoresDif.set(id, reg);
                return { ok: true, chave: id, modo: 'ativo' };
            } catch (e) {
                return { ok: false, motivo: String((e && e.message) || e) };
            }
        }

        houveMudancaElementos(chave, resetarFlag = true) {
            const reg = this.#observadoresDif.get(String(chave || 'padrao').trim());
            if (!reg) return false;
            const mudou = Boolean(reg.mudou);
            if (resetarFlag) {
                reg.mudou = false;
                reg.mutacoes = 0;
            }
            return mudou;
        }

        descartarObservador(chave) {
            const id = String(chave || 'padrao').trim();
            const reg = this.#observadoresDif.get(id);
            if (!reg) return false;
            try { if (reg.observer) reg.observer.disconnect(); } catch (_) { }
            this.#observadoresDif.delete(id);
            return true;
        }

        buscarTextoInteligente(textoAlvo, opcoes = {}) {
            const termo = normalizarTextoBusca(textoAlvo, Boolean(opcoes.sensivelAcentos));
            if (!termo) return [];
            const termoCmp = opcoes.sensivelCaixa ? termo : termo.toLowerCase();
            const limite = Math.max(1, Math.min(200, Number(opcoes.limite || 30)));
            const apenasVisiveis = opcoes.apenasVisiveis !== false;
            const raizIni = opcoes.raiz || (typeof document !== 'undefined' ? document : null);
            if (!raizIni) return [];

            const wdm = root && root.JusGovWebDomModerno;
            const raizes = (wdm && typeof wdm.coletarRaizesProfundas === 'function')
                ? (wdm.coletarRaizesProfundas(raizIni, { incluirIframes: true, incluirShadow: true }).raizes || [raizIni])
                : [raizIni];

            const resultados = [];
            const elsVistos = new Set();
            for (let rIdx = 0; rIdx < raizes.length && resultados.length < limite; rIdx++) {
                const rDoc = raizes[rIdx];
                const docOwner = (rDoc.nodeType === 9) ? rDoc : rDoc.ownerDocument;
                if (!docOwner || typeof docOwner.createTreeWalker !== 'function' || typeof NodeFilter === 'undefined') continue;
                const noBase = rDoc.body || rDoc.documentElement || rDoc;
                const tw = docOwner.createTreeWalker(noBase, NodeFilter.SHOW_TEXT, null);
                let no;
                while ((no = tw.nextNode()) && resultados.length < limite) {
                    const pai = no.parentElement;
                    if (!pai || elsVistos.has(pai)) continue;
                    if (TAGS_IGNORAR_TEXTO.has(String(pai.tagName || '').toUpperCase())) continue;
                    if (typeof pai.closest === 'function' && pai.closest('[data-jusgov-ignore="true"]')) continue;
                    const bruto = normalizarTextoBusca(no.nodeValue || '', Boolean(opcoes.sensivelAcentos));
                    if (!bruto) continue;
                    const cmp = opcoes.sensivelCaixa ? bruto : bruto.toLowerCase();
                    const bateu = opcoes.exato ? (cmp === termoCmp) : cmp.includes(termoCmp);
                    if (!bateu) continue;
                    const vis = checarVisibilidadeElemento(pai);
                    if (apenasVisiveis && !vis) continue;
                    elsVistos.add(pai);
                    resultados.push({
                        handleId: this.adquirirHandle(pai),
                        tag: String(pai.tagName || '').toLowerCase(),
                        texto: bruto.slice(0, 240),
                        visivel: vis,
                        rect: this.obterRetanguloLocal(pai)
                    });
                }
            }
            return resultados;
        }

        obterBaseUri(raiz = null) {
            const doc = raiz || (typeof document !== 'undefined' ? document : null);
            if (doc && doc.baseURI) return String(doc.baseURI);
            if (typeof location !== 'undefined' && location.href) return String(location.href);
            return '';
        }

        /* ------------------------------------------------------------------ *
         * 6. EXTRACAO ESTRUTURADA: TABELA 2D (colspan/rowspan) & LISTAS/CARDS
         * ------------------------------------------------------------------ */

        extrairTabela(alvo, raiz = null, opcoes = {}) {
            const el = this.resolverElemento(alvo, raiz);
            if (!el) return { ok: false, linhas: [], cabecalho: [], objetos: [] };
            const tabela = (String(el.tagName || '').toUpperCase() === 'TABLE')
                ? el
                : (typeof el.querySelector === 'function' ? el.querySelector('table') : null);
            if (!tabela) return { ok: false, linhas: [], cabecalho: [], objetos: [] };

            const trs = Array.from(tabela.querySelectorAll('tr')).filter((tr) => {
                return typeof tr.closest !== 'function' || tr.closest('table') === tabela;
            });
            const grade = [];
            for (let r = 0; r < trs.length; r++) {
                if (!grade[r]) grade[r] = [];
                const celulas = Array.from(trs[r].children || []).filter((c) => {
                    const t = String(c.tagName || '').toUpperCase();
                    return t === 'TD' || t === 'TH';
                });
                let col = 0;
                for (let c = 0; c < celulas.length; c++) {
                    while (grade[r][col] !== undefined) col++;
                    const cel = celulas[c];
                    const txt = normalizarTextoBusca(cel.innerText !== undefined ? cel.innerText : (cel.textContent || ''), true);
                    const cs = Math.min(100, Math.max(1, parseInt(cel.getAttribute && cel.getAttribute('colspan'), 10) || 1));
                    const rs = Math.min(200, Math.max(1, parseInt(cel.getAttribute && cel.getAttribute('rowspan'), 10) || 1));
                    for (let dr = 0; dr < rs; dr++) {
                        if (!grade[r + dr]) grade[r + dr] = [];
                        for (let dc = 0; dc < cs; dc++) {
                            grade[r + dr][col + dc] = txt;
                        }
                    }
                    col += cs;
                }
            }
            const linhas = grade.map((ln) => ln.map((v) => (v === undefined ? '' : v)));
            const cabecalho = (linhas.length > 0 && opcoes.primeiraLinhaCabecalho !== false) ? linhas[0] : [];
            const objetos = [];
            if (opcoes.comoObjetos && cabecalho.length > 0) {
                for (let i = 1; i < linhas.length; i++) {
                    const obj = {};
                    for (let j = 0; j < cabecalho.length; j++) {
                        const ch = cabecalho[j] || `col_${j}`;
                        obj[ch] = linhas[i][j] !== undefined ? linhas[i][j] : '';
                    }
                    objetos.push(obj);
                }
            }
            return { ok: true, totalLinhas: linhas.length, cabecalho, linhas, objetos };
        }

        extrairLista(seletorItens, mapaCampos = {}, raiz = null, opcoes = {}) {
            const itens = this.localizarTodos(seletorItens, raiz);
            const limite = Math.max(1, Math.min(1000, Number(opcoes.limite || 500)));
            const campos = (mapaCampos && typeof mapaCampos === 'object') ? Object.entries(mapaCampos) : [];
            const saida = [];
            for (let i = 0; i < itens.length && saida.length < limite; i++) {
                const item = itens[i];
                if (opcoes.apenasVisiveis && !checarVisibilidadeElemento(item)) continue;
                if (campos.length === 0) {
                    saida.push({
                        handleId: this.adquirirHandle(item),
                        texto: normalizarTextoBusca(item.innerText !== undefined ? item.innerText : (item.textContent || ''), true)
                    });
                    continue;
                }
                const reg = { _handleId: this.adquirirHandle(item) };
                for (let c = 0; c < campos.length; c++) {
                    const [nomeCampo, spec] = campos[c];
                    const cfg = (typeof spec === 'string') ? { seletor: spec, attr: 'text' } : (spec || {});
                    const alvoCampo = cfg.seletor ? this.resolverElemento(cfg.seletor, item) : item;
                    reg[nomeCampo] = alvoCampo ? this.obterAtributo(alvoCampo, cfg.attr || 'text') : '';
                }
                saida.push(reg);
            }
            return saida;
        }

        _garantirOuvinteRedeMain() {
            const rm = this.#redeMain;
            if (rm.instalado || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
            rm.instalado = true;
            const lerNonce = () => {
                try {
                    const docEl = typeof document !== 'undefined' ? document.documentElement : null;
                    if (!docEl) return '';
                    let tok = docEl.getAttribute('data-jg-obs-nonce') || '';
                    if (!tok) {
                        docEl.dispatchEvent(new CustomEvent('__jg_obs_sync_req__'));
                        tok = docEl.getAttribute('data-jg-obs-nonce') || '';
                    }
                    if (tok) docEl.removeAttribute('data-jg-obs-nonce');
                    return tok;
                } catch (_) { return ''; }
            };
            rm.token = lerNonce();
            rm.listenerMsg = (ev) => {
                try {
                    if (!ev || ev.source !== window) return;
                    const d = ev.data;
                    if (!d || d.canal !== '__JUSGOV_OBS_MAIN_V1__' || d.origem !== 'MAIN_WORLD') return;
                    /* ADR-240: Exige correspondência estrita do token de sessão (impede spoofing omitindo d.token) */
                    if (rm.token && d.token !== rm.token) return;
                    if (!rm.token && d.token) rm.token = String(d.token);
                    const p = d.dados || {};
                    if (d.tipo === 'net:start') rm.pendentes = Number(p.pending ?? (rm.pendentes + 1));
                    else if (d.tipo === 'net:end') rm.pendentes = Math.max(0, Number(p.pending ?? (rm.pendentes - 1)));
                    else if (d.tipo === 'net:idle') rm.pendentes = 0;
                    else if (d.tipo === 'net:response') {
                        const item = { url: String(p.url || ''), status: Number(p.status || 0), method: String(p.method || 'GET'), body: String(p.body || ''), ts: Date.now() };
                        rm.ultimaResposta = item;
                        rm.historico.push(item);
                        if (rm.historico.length > 40) rm.historico.shift();
                    } else if (d.tipo === 'route:change') {
                        rm.ultimaRota = String(p.url || '');
                    }
                    rm.ouvintes.forEach((fn) => { try { fn(d.tipo, p, rm); } catch (_) { } });
                } catch (_) { }
            };
            window.addEventListener('message', rm.listenerMsg);
        }
        _casarPadraoUrl(url, padrao) {
            const p = String(padrao || '').trim();
            if (!p || p === '*') return true;
            const u = String(url || '');
            if (!p.includes('*')) return u.includes(p);
            try { return new RegExp(p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'), 'i').test(u); } catch (_) { return u.includes(p); }
        }
        aguardarRedeOciosa(silencioMs = 250, timeoutMs = 10000) {
            this._garantirOuvinteRedeMain();
            const rm = this.#redeMain;
            const sil = Math.max(20, Number(silencioMs) || 250);
            const to = Math.max(50, Number(timeoutMs) || 10000);
            return new Promise((resolve) => {
                let tSil = 0, tFim = 0, encerrado = false;
                const limpar = (ok) => {
                    if (encerrado) return;
                    encerrado = true;
                    if (tSil) clearTimeout(tSil);
                    if (tFim) clearTimeout(tFim);
                    rm.ouvintes.delete(onEvt);
                    resolve(ok);
                };
                const agendar = () => {
                    if (tSil) clearTimeout(tSil);
                    if (rm.pendentes === 0) tSil = setTimeout(() => limpar(true), sil);
                };
                const onEvt = (tipo) => { if (tipo === 'driver:destroy') { limpar(false); return; } agendar(); };
                rm.ouvintes.add(onEvt);
                tFim = setTimeout(() => limpar(rm.pendentes === 0), to);
                agendar();
            });
        }
        aguardarRespostaRede(padraoUrl = '', timeoutMs = 10000) {
            this._garantirOuvinteRedeMain();
            const rm = this.#redeMain;
            const agora = Date.now();
            let rec = null;
            for (let i = rm.historico.length - 1; i >= 0; i--) {
                const it = rm.historico[i];
                if ((agora - it.ts) <= 800 && this._casarPadraoUrl(it.url, padraoUrl)) { rec = it; break; }
            }
            if (rec) return Promise.resolve(Object.assign({ ok: true }, rec));
            return new Promise((resolve) => {
                let tFim = 0, encerrado = false;
                const limpar = (res) => { if (encerrado) return; encerrado = true; if (tFim) clearTimeout(tFim); rm.ouvintes.delete(onEvt); resolve(res); };
                const onEvt = (tipo, p) => {
                    if (tipo === 'driver:destroy') { limpar({ ok: false, abortado: true }); return; }
                    if (tipo === 'net:response' && this._casarPadraoUrl(p && p.url, padraoUrl)) {
                        limpar({ ok: true, url: String(p.url || ''), status: Number(p.status || 0), method: String(p.method || 'GET'), body: String(p.body || '') });
                    }
                };
                rm.ouvintes.add(onEvt);
                tFim = setTimeout(() => limpar({ ok: false, timeout: true }), Math.max(50, Number(timeoutMs) || 10000));
            });
        }
        aguardarMudancaRota(padraoUrl = '', timeoutMs = 10000) {
            this._garantirOuvinteRedeMain();
            const rm = this.#redeMain;
            return new Promise((resolve) => {
                let tFim = 0, encerrado = false;
                const limpar = (res) => { if (encerrado) return; encerrado = true; if (tFim) clearTimeout(tFim); rm.ouvintes.delete(onEvt); resolve(res); };
                const onEvt = (tipo, p) => {
                    if (tipo === 'driver:destroy') { limpar({ ok: false, abortado: true }); return; }
                    if (tipo === 'route:change' && this._casarPadraoUrl(p && p.url, padraoUrl)) {
                        limpar({ ok: true, url: String(p.url || ''), previousUrl: String(p.previousUrl || ''), origem: String(p.origem || '') });
                    }
                };
                rm.ouvintes.add(onEvt);
                tFim = setTimeout(() => limpar({ ok: false, timeout: true }), Math.max(50, Number(timeoutMs) || 10000));
            });
        }
        async aguardarRedeAposAcao(padraoUrl = '', timeoutMs = 10000) {
            const to = Math.max(100, Number(timeoutMs) || 10000);
            if (padraoUrl) {
                const r = await this.aguardarRespostaRede(padraoUrl, to);
                if (!r || !r.ok) return r;
            }
            const idleOk = await this.aguardarRedeOciosa(200, Math.min(4000, to));
            return { ok: Boolean(idleOk) };
        }
        destruir() {
            const rm = this.#redeMain;
            if (rm.listenerMsg && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
                window.removeEventListener('message', rm.listenerMsg);
                rm.listenerMsg = null;
            }
            /* ADR-240: Resolve Promises pendentes de rede/rota antes de limpar ouvintes (zero timers/fibras penduradas) */
            Array.from(rm.ouvintes).forEach((fn) => { try { fn('driver:destroy', {}, rm); } catch (_) { } });
            rm.ouvintes.clear();
            rm.instalado = false;
            this.resetarUniverso();
            return super.destruir ? super.destruir() : true;
        }
    }

    return BrowserHalDriver;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "browser_hal_driver";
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
            origem: "src/mod-automate/runtime/browser-hal-driver.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
