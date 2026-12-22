/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/web-dom-moderno.js
- Hash: 870060666f9c44b3c5d46e56395c2b09
- Sign: 0b1743814bb6a789e22b551632be463219f5ee6232aac82b47b613723208317e
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/web-dom-moderno.js
 * - Classe Exportada: JusGovWebDomModerno (UMD/IIFE)
 * - Responsabilidade: Camada unificada de suporte ao ambiente Web Moderno:
 *   seletores CSS modernos e XPath, travessia profunda Shadow DOM e iframes same/cross-origin,
 *   cliques e preenchimento ENG-11 (execCommand insertText + prototype setter fallback),
 *   DOMRect/checkVisibility/elementFromPoint, dataset e WeakMap/WeakSet sem memory leak.
 * - Referências: ADR-016, ADR-024, ADR-208, ARQ-34, ARQ-35, ENG-11, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovWebDomModerno = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const _mapaMetaDom = new WeakMap();
    const _conjVistosPadrao = new WeakSet();
    const _mapasVistosPorTag = new Map();
    const LIMITE_TAGS_VISTOS = 200;

    const NULL_WEB_DOM = Object.freeze({
        ehXPath: () => false,
        validarSeletorModerno: () => ({ valido: false, tipo: 'vazio', erro: 'null_object' }),
        coletarRaizesProfundas: () => ({ raizes: [], iframesCrossOrigin: 0 }),
        avaliarXPathEmRaiz: () => [],
        consultarProfundo: () => [],
        consultarEmShadowHost: () => [],
        consultarEmIframe: () => ({ ok: false, elementos: [], crossOrigin: false }),
        consultarOuAgirEmIframeAsync: async () => ({ ok: false, crossOrigin: false, estrategia: 'nenhuma', qtd: 0, valor: null, elementos: [] }),
        dispararEvento: () => false,
        clicarRealista: () => false,
        preencherRealista: () => false,
        obterDomRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, visivel: false, naViewport: false, sobreposto: false }),
        lerDataset: (_e, ch) => (ch ? '' : {}),
        definirDataset: () => false,
        definirMeta: () => false,
        obterMeta: (_e, _c, p) => p,
        marcarVisto: () => false,
        foiVisto: () => false,
        desmarcarVisto: () => false,
        limparTagsVistos: () => 0
    });

    class JusGovWebDomModerno {
        static get NULL_OBJECT() { return NULL_WEB_DOM; }

        static ehXPath(seletor) {
            const s = String(seletor || '').trim();
            return s.startsWith('/') || s.startsWith('./') || s.startsWith('../') || s.startsWith('(');
        }

        static validarSeletorModerno(seletor) {
            const s = String(seletor || '').trim();
            if (!s) return { valido: false, tipo: 'vazio', erro: 'Seletor vazio.' };
            if (this.ehXPath(s)) {
                try { if (typeof document !== 'undefined' && typeof document.evaluate === 'function') document.evaluate(s, document, null, XPathResult.ANY_TYPE, null); return { valido: true, tipo: 'xpath' }; }
                catch (e) { return { valido: false, tipo: 'xpath', erro: String((e && e.message) || e) }; }
            }
            const segmentos = s.split(/\s*(?:>>>|::shadow|>>)\s*/).map((p) => p.trim()).filter(Boolean);
            for (let i = 0; i < segmentos.length; i++) {
                try { if (typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function') document.createDocumentFragment().querySelector(segmentos[i]); }
                catch (e) { return { valido: false, tipo: 'css', erro: `Segmento inválido "${segmentos[i]}": ${String((e && e.message) || e)}` }; }
            }
            return { valido: true, tipo: segmentos.length > 1 ? 'css_composto' : 'css' };
        }

        static coletarRaizesProfundas(raizInicial = null, opcoes = {}) {
            const raiz = raizInicial || (typeof document !== 'undefined' ? document : null);
            const maxProf = Number(opcoes.maxProfundidade || 6);
            const incluirIframes = opcoes.incluirIframes !== false;
            const incluirShadow = opcoes.incluirShadow !== false;
            const raizes = [], vistas = new Set();
            let iframesCrossOrigin = 0;

            const visitar = (noRaiz, prof) => {
                if (!noRaiz || vistas.has(noRaiz) || prof > maxProf) return;
                vistas.add(noRaiz); raizes.push(noRaiz);
                if (typeof noRaiz.querySelectorAll !== 'function') return;
                if (incluirShadow) {
                    let todos = [];
                    try { todos = Array.from(noRaiz.querySelectorAll('*')); } catch (_) { }
                    for (let i = 0; i < todos.length; i++) {
                        const el = todos[i];
                        if (el && el.shadowRoot && !vistas.has(el.shadowRoot)) visitar(el.shadowRoot, prof + 1);
                    }
                }
                if (incluirIframes) {
                    let iframes = [];
                    try { iframes = Array.from(noRaiz.querySelectorAll('iframe, frame')); } catch (_) { }
                    for (let f = 0; f < iframes.length; f++) {
                        const fr = iframes[f];
                        try { const docFr = fr.contentDocument || (fr.contentWindow && fr.contentWindow.document); if (docFr && !vistas.has(docFr)) visitar(docFr, prof + 1); }
                        catch (_) { iframesCrossOrigin++; }
                    }
                }
            };
            visitar(raiz, 0);
            return { raizes, iframesCrossOrigin };
        }

        static avaliarXPathEmRaiz(xpath, raiz) {
            if (!xpath || !raiz) return [];
            const doc = raiz.nodeType === 9 ? raiz : (raiz.ownerDocument || (typeof document !== 'undefined' ? document : null));
            if (!doc || typeof doc.evaluate !== 'function') return [];
            const saida = [], vistos = new Set();
            const addSnap = (snap) => { for (let i = 0; i < (snap ? snap.snapshotLength : 0); i++) { const no = snap.snapshotItem(i); if (no && !vistos.has(no)) { vistos.add(no); saida.push(no); } } };
            try {
                if (raiz.nodeType === 11) {
                    const xpRel = xpath.startsWith('//') ? ('.' + xpath) : xpath, filhos = Array.from(raiz.children || []);
                    for (let c = 0; c < filhos.length; c++) { try { addSnap(doc.evaluate(xpRel, filhos[c], null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null)); } catch (_) { } }
                } else addSnap(doc.evaluate(xpath, raiz, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null));
            } catch (_) { }
            return saida;
        }

        static consultarProfundo(seletor, raizInicial = null, opcoes = {}) {
            const sel = String(seletor || '').trim(), raiz = raizInicial || (typeof document !== 'undefined' ? document : null);
            if (!sel || !raiz) return [];

            if (/(?:>>>|::shadow|>>)/.test(sel) && !this.ehXPath(sel)) {
                const partes = sel.split(/\s*(>>>|::shadow|>>)\s*/).filter(Boolean);
                let contextos = [raiz];
                for (let p = 0; p < partes.length; p++) {
                    const tok = partes[p];
                    if (tok === '>>>' || tok === '::shadow' || tok === '>>') continue;
                    const proximos = [], vistos = new Set();
                    for (let c = 0; c < contextos.length; c++) {
                        const ctx = contextos[c];
                        if (!ctx || typeof ctx.querySelectorAll !== 'function') continue;
                        let achados = [];
                        try { achados = Array.from(ctx.querySelectorAll(tok)); } catch (_) { }
                        if (achados.length === 0 && opcoes.incluirShadow !== false) {
                            const deep = this.coletarRaizesProfundas(ctx, { incluirIframes: false, incluirShadow: true });
                            for (let r = 1; r < deep.raizes.length; r++) { try { achados.push(...Array.from(deep.raizes[r].querySelectorAll(tok))); } catch (_) { } }
                        }
                        achados.forEach((el) => { if (el && !vistos.has(el)) { vistos.add(el); proximos.push(el); } });
                    }
                    const proxOp = partes[p + 1];
                    if (proxOp === '>>>' || proxOp === '::shadow') contextos = proximos.map((el) => el && el.shadowRoot).filter(Boolean);
                    else if (proxOp === '>>') {
                        const desceu = [];
                        proximos.forEach((el) => {
                            if (!el) return;
                            try { const docI = el.contentDocument || (el.contentWindow && el.contentWindow.document); if (docI) { desceu.push(docI); return; } } catch (_) { return; }
                            if (el.shadowRoot) { desceu.push(el.shadowRoot); return; }
                            desceu.push(el);
                        });
                        contextos = desceu;
                    } else contextos = proximos;
                }
                return contextos.filter((n) => n && n.nodeType === 1);
            }

            const resultados = [], vistos = new Set();
            const coletarEm = (r) => {
                if (!r) return;
                const lista = this.ehXPath(sel) ? this.avaliarXPathEmRaiz(sel, r) : (() => { try { return typeof r.querySelectorAll === 'function' ? Array.from(r.querySelectorAll(sel)) : []; } catch (_) { return []; } })();
                for (let i = 0; i < lista.length; i++) if (lista[i] && !vistos.has(lista[i])) { vistos.add(lista[i]); resultados.push(lista[i]); }
            };
            coletarEm(raiz);
            if (resultados.length > 0 && opcoes.somentePrimeiraRaiz !== false) return resultados;
            const { raizes } = this.coletarRaizesProfundas(raiz, opcoes);
            for (let i = 1; i < raizes.length; i++) { coletarEm(raizes[i]); if (resultados.length > 0 && opcoes.pararNoPrimeiroMatch) break; }
            return resultados;
        }

        static consultarEmShadowHost(seletorHost, seletorInterno, raizInicial = null) {
            const hosts = typeof seletorHost === 'string' ? this.consultarProfundo(seletorHost, raizInicial) : (seletorHost && seletorHost.nodeType === 1 ? [seletorHost] : []);
            const saida = [];
            for (let i = 0; i < hosts.length; i++) {
                const sr = hosts[i] && hosts[i].shadowRoot;
                if (sr) saida.push(...this.consultarProfundo(seletorInterno, sr, { incluirIframes: false, incluirShadow: true }));
            }
            return saida;
        }

        static consultarEmIframe(seletorIframe, seletorInterno, raizInicial = null) {
            const iframes = typeof seletorIframe === 'string' ? this.consultarProfundo(seletorIframe, raizInicial) : (seletorIframe && seletorIframe.nodeType === 1 ? [seletorIframe] : []);
            const elementos = []; let crossOrigin = false;
            for (let i = 0; i < iframes.length; i++) {
                try { const docFr = iframes[i].contentDocument || (iframes[i].contentWindow && iframes[i].contentWindow.document); if (docFr) elementos.push(...this.consultarProfundo(seletorInterno, docFr)); }
                catch (_) { crossOrigin = true; }
            }
            return { ok: elementos.length > 0, elementos, crossOrigin };
        }

        static async consultarOuAgirEmIframeAsync(seletorIframe, seletorInterno, opcoes = {}) {
            const acao = String((opcoes && opcoes.acao) || 'query').trim().toLowerCase();
            const valor = opcoes && opcoes.valor !== undefined ? String(opcoes.valor) : '';
            const atributo = String((opcoes && opcoes.atributo) || 'Text');
            const tipoEvento = String((opcoes && opcoes.tipoEvento) || 'input');
            const raiz = (opcoes && opcoes.raiz) || null;

            const local = this.consultarEmIframe(seletorIframe, seletorInterno, raiz);
            if (local.ok && local.elementos.length > 0) {
                const el = local.elementos[0]; let valLocal = null;
                if (acao === 'exists' || acao === 'existe') valLocal = true;
                else if (acao === 'click' || acao === 'pointerclick' || acao === 'clicar') valLocal = this.clicarRealista(el);
                else if (acao === 'fill' || acao === 'preencher') valLocal = this.preencherRealista(el, valor);
                else if (acao === 'dispatch') valLocal = this.dispararEvento(el, tipoEvento, opcoes.opcoesEvento || {});
                else if (acao === 'rect') valLocal = this.obterDomRect(el);
                else if (acao === 'dataset') valLocal = this.lerDataset(el, atributo !== 'Text' ? atributo : '');
                else {
                    const aLow = atributo.toLowerCase();
                    if (aLow === 'value' && 'value' in el) valLocal = String(el.value ?? '');
                    else if (aLow === 'owntext' || aLow === 'own text') {
                        const pOwn = []; for (let ci = 0; ci < (el.childNodes ? el.childNodes.length : 0); ci++) if (el.childNodes[ci] && el.childNodes[ci].nodeType === 3) pOwn.push(el.childNodes[ci].nodeValue || '');
                        valLocal = pOwn.join(' ').replace(/\s+/g, ' ').trim();
                    } else if (aLow === 'title') valLocal = String(el.getAttribute('title') || el.getAttribute('data-original-title') || el.getAttribute('aria-label') || '').trim();
                    else if (aLow === 'text') valLocal = String(el.innerText || el.textContent || '').trim();
                    else valLocal = String(el.getAttribute(atributo) ?? el[atributo] ?? el.textContent ?? '').trim();
                }
                return { ok: true, crossOrigin: false, estrategia: 'P1_same_origin', qtd: local.elementos.length, valor: valLocal, elementos: local.elementos };
            }

            let filtroFrame = typeof seletorIframe === 'string' ? seletorIframe : '';
            try {
                const frs = typeof seletorIframe === 'string' ? this.consultarProfundo(seletorIframe, raiz, { incluirIframes: false }) : (seletorIframe && seletorIframe.nodeType === 1 ? [seletorIframe] : []);
                if (frs.length > 0 && frs[0] && frs[0].src) filtroFrame = String(frs[0].src);
            } catch (_) { }

            const payloadSw = { acao: 'AUTOMATE_INFRAME_CROSS_ORIGIN', filtroFrame, seletorIframe: typeof seletorIframe === 'string' ? seletorIframe : '', seletorInterno: String(seletorInterno || ''), acaoFrame: acao, valor, atributo, tipoEvento, opcoes: (opcoes && opcoes.opcoesEvento) || {} };
            if (opcoes && typeof opcoes.ponteAbas === 'function') { try { const rPonte = await opcoes.ponteAbas('AUTOMATE_INFRAME_CROSS_ORIGIN', payloadSw); if (rPonte && rPonte.ok) return rPonte; } catch (_) { } }
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    const enviar = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                    const rSw = await new Promise((resolve) => enviar('automate', payloadSw, (resp) => resolve((chrome.runtime && chrome.runtime.lastError) ? null : (resp || null))));
                    if (rSw && rSw.ok) return rSw;
                } catch (_) { }
            }
            return { ok: false, crossOrigin: Boolean(local.crossOrigin), estrategia: 'nenhuma', qtd: 0, valor: null, elementos: [] };
        }

        static dispararEvento(elemento, tipoEvento, opcoes = {}) {
            if (!elemento || typeof elemento.dispatchEvent !== 'function') return false;
            const tipo = String(tipoEvento || '').trim();
            if (!tipo) return false;
            const win = (elemento.ownerDocument && elemento.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
            const baseInit = Object.assign({ bubbles: true, cancelable: true, composed: true }, opcoes || {});
            try {
                let evt = null;
                if (opcoes && Object.prototype.hasOwnProperty.call(opcoes, 'detail') && win && typeof win.CustomEvent === 'function') evt = new win.CustomEvent(tipo, baseInit);
                else if (/^pointer/i.test(tipo) && win && typeof win.PointerEvent === 'function') evt = new win.PointerEvent(tipo, Object.assign({ pointerId: 1, pointerType: 'mouse', isPrimary: true }, baseInit));
                else if (/^(?:mouse|click|dblclick|contextmenu)/i.test(tipo) && win && typeof win.MouseEvent === 'function') evt = new win.MouseEvent(tipo, Object.assign({ button: 0, buttons: 1 }, baseInit));
                else if (/^key/i.test(tipo) && win && typeof win.KeyboardEvent === 'function') evt = new win.KeyboardEvent(tipo, baseInit);
                else if (/^(?:before)?input$/i.test(tipo) && win && typeof win.InputEvent === 'function') evt = new win.InputEvent(tipo, baseInit);
                else if (/^(?:focus|blur)/i.test(tipo) && win && typeof win.FocusEvent === 'function') evt = new win.FocusEvent(tipo, baseInit);
                else if (win && typeof win.Event === 'function') evt = new win.Event(tipo, baseInit);
                else if (typeof Event === 'function') evt = new Event(tipo, baseInit);
                return evt ? elemento.dispatchEvent(evt) : false;
            } catch (_) { return false; }
        }

        static clicarRealista(elemento, opcoes = {}) {
            if (!elemento || elemento.nodeType !== 1) return false;
            const rect = typeof elemento.getBoundingClientRect === 'function' ? elemento.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
            const coords = { clientX: Math.round(rect.left + (rect.width / 2)), clientY: Math.round(rect.top + (rect.height / 2)), bubbles: true, cancelable: true, composed: true };
            try { if (typeof elemento.focus === 'function' && opcoes.focar !== false) elemento.focus({ preventScroll: opcoes.preventScroll !== false }); } catch (_) { }
            this.dispararEvento(elemento, 'pointerover', coords);
            this.dispararEvento(elemento, 'pointerenter', Object.assign({}, coords, { bubbles: false }));
            this.dispararEvento(elemento, 'mouseover', coords);
            this.dispararEvento(elemento, 'pointerdown', Object.assign({}, coords, { buttons: 1 }));
            this.dispararEvento(elemento, 'mousedown', Object.assign({}, coords, { buttons: 1 }));
            this.dispararEvento(elemento, 'pointerup', Object.assign({}, coords, { buttons: 0 }));
            this.dispararEvento(elemento, 'mouseup', Object.assign({}, coords, { buttons: 0 }));
            try { if (typeof elemento.click === 'function') { elemento.click(); return true; } } catch (_) { }
            return this.dispararEvento(elemento, 'click', Object.assign({}, coords, { buttons: 0 }));
        }

        /* ENG-11 / ADR-208: execCommand('insertText') primário + fallback prototype setter + React _valueTracker (sem corromper defaultValue) */
        static preencherRealista(elemento, valor, opcoes = {}) {
            if (!elemento || elemento.nodeType !== 1) return false;
            const valorStr = String(valor ?? '');
            const doc = elemento.ownerDocument || (typeof document !== 'undefined' ? document : null);
            const win = (doc && doc.defaultView) || (typeof window !== 'undefined' ? window : null);
            try {
                if (typeof elemento.focus === 'function') elemento.focus({ preventScroll: true });
                this.dispararEvento(elemento, 'focus', { bubbles: false, composed: true });
                const valorAnterior = String(elemento.value ?? '');
                if (elemento.isContentEditable) {
                    let okCe = false;
                    if (doc && typeof doc.execCommand === 'function') { try { doc.execCommand('selectAll', false, null); okCe = Boolean(doc.execCommand('insertText', false, valorStr)); } catch (_) { } }
                    if (!okCe) elemento.textContent = valorStr;
                } else {
                    const tagUp = String(elemento.tagName || '').toUpperCase();
                    let okExec = false;
                    if ((tagUp === 'INPUT' || tagUp === 'TEXTAREA') && doc && typeof doc.execCommand === 'function') {
                        try { if (typeof elemento.select === 'function') elemento.select(); okExec = Boolean(doc.execCommand('insertText', false, valorStr)); } catch (_) { }
                    }
                    if (!okExec || String(elemento.value ?? '') !== valorStr) {
                        const proto = win ? (tagUp === 'TEXTAREA' && win.HTMLTextAreaElement ? win.HTMLTextAreaElement.prototype : (tagUp === 'SELECT' && win.HTMLSelectElement ? win.HTMLSelectElement.prototype : (win.HTMLInputElement ? win.HTMLInputElement.prototype : null))) : null;
                        const desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
                        if (desc && typeof desc.set === 'function') desc.set.call(elemento, valorStr);
                        else elemento.value = valorStr;
                    }
                    try { if (elemento._valueTracker && typeof elemento._valueTracker.setValue === 'function') elemento._valueTracker.setValue(valorAnterior); } catch (_) { }
                }
                this.dispararEvento(elemento, 'beforeinput', { data: valorStr, inputType: 'insertText' });
                this.dispararEvento(elemento, 'input', { data: valorStr, inputType: 'insertText' });
                this.dispararEvento(elemento, 'change', {});
                if (opcoes.dispararBlur !== false) {
                    this.dispararEvento(elemento, 'keyup', { key: 'Unidentified' });
                    this.dispararEvento(elemento, 'blur', { bubbles: false, composed: true });
                }
                return true;
            } catch (_) { return false; }
        }

        static obterDomRect(elemento) {
            if (!elemento || elemento.nodeType !== 1 || typeof elemento.getBoundingClientRect !== 'function') {
                return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, visivel: false, naViewport: false, sobreposto: false };
            }
            const visNativa = (typeof elemento.checkVisibility === 'function') ? (() => { try { return elemento.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); } catch (_) { return null; } })() : null;
            const r = elemento.getBoundingClientRect();
            const doc = elemento.ownerDocument || (typeof document !== 'undefined' ? document : null);
            const win = (doc && doc.defaultView) || (typeof window !== 'undefined' ? window : null);
            const st = (visNativa === false) ? { display: 'none', visibility: 'hidden', opacity: '0' } : ((win && typeof win.getComputedStyle === 'function') ? win.getComputedStyle(elemento) : null);
            const opacidade = (st && st.opacity !== '' && st.opacity !== undefined) ? Number(st.opacity) : 1;
            const visivel = Boolean(elemento.isConnected && r.width > 0 && r.height > 0 && (!st || (st.display !== 'none' && st.visibility !== 'hidden' && opacidade > 0)));
            const vw = (win && win.innerWidth) || (doc && doc.documentElement && doc.documentElement.clientWidth) || 0;
            const vh = (win && win.innerHeight) || (doc && doc.documentElement && doc.documentElement.clientHeight) || 0;
            const naViewport = Boolean(visivel && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw);

            let sobreposto = false, elementoSobreposto = '';
            if (naViewport) {
                try {
                    const cx = Math.min(Math.max(1, r.left + r.width / 2), Math.max(1, vw - 1));
                    const cy = Math.min(Math.max(1, r.top + r.height / 2), Math.max(1, vh - 1));
                    const rootNode = typeof elemento.getRootNode === 'function' ? elemento.getRootNode() : doc;
                    const noTopo = (rootNode && typeof rootNode.elementFromPoint === 'function') ? rootNode.elementFromPoint(cx, cy) : (doc && typeof doc.elementFromPoint === 'function' ? doc.elementFromPoint(cx, cy) : null);
                    if (noTopo && noTopo !== elemento && !elemento.contains(noTopo) && !noTopo.contains(elemento)) {
                        sobreposto = true;
                        elementoSobreposto = String(noTopo.tagName || '').toLowerCase() + (noTopo.id ? ('#' + noTopo.id) : '');
                    }
                } catch (_) { }
            }
            return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height), x: Math.round(r.x ?? r.left), y: Math.round(r.y ?? r.top), visivel, naViewport, sobreposto, elementoSobreposto };
        }

        static lerDataset(elemento, chave = '') {
            if (!elemento || !elemento.dataset) return chave ? '' : {};
            const k = String(chave || '').trim();
            if (k) { const camel = k.replace(/^data-/i, '').replace(/-([a-zA-Z0-9])/g, (_, c) => c.toUpperCase()); return elemento.dataset[camel] !== undefined ? String(elemento.dataset[camel]) : ''; }
            return Object.assign({}, elemento.dataset);
        }

        static definirDataset(elemento, chave, valor) {
            if (!elemento || !elemento.dataset) return false;
            const k = String(chave || '').trim();
            if (!k) return false;
            try {
                elemento.dataset[k.replace(/^data-/i, '').replace(/-([a-zA-Z0-9])/g, (_, c) => c.toUpperCase())] = String(valor ?? '');
                return true;
            } catch (_) { return false; }
        }

        static definirMeta(elemento, chave, valor) {
            if (!elemento || typeof elemento !== 'object') return false;
            let bag = _mapaMetaDom.get(elemento);
            if (!bag) { bag = Object.create(null); _mapaMetaDom.set(elemento, bag); }
            bag[String(chave || 'padrao')] = valor;
            return true;
        }

        static obterMeta(elemento, chave = '', padrao = undefined) {
            if (!elemento || typeof elemento !== 'object') return padrao;
            const bag = _mapaMetaDom.get(elemento);
            if (!bag) return padrao;
            if (!chave) return Object.assign({}, bag);
            return Object.prototype.hasOwnProperty.call(bag, chave) ? bag[chave] : padrao;
        }

        static _obterWeakSetTag(tag = '') {
            const t = String(tag || '').trim();
            if (!t) return _conjVistosPadrao;
            if (!_mapasVistosPorTag.has(t)) {
                if (_mapasVistosPorTag.size >= LIMITE_TAGS_VISTOS) {
                    const k0 = _mapasVistosPorTag.keys().next().value;
                    if (k0 !== undefined) _mapasVistosPorTag.delete(k0);
                }
                _mapasVistosPorTag.set(t, new WeakSet());
            }
            return _mapasVistosPorTag.get(t);
        }

        static marcarVisto(elemento, tag = '') { if (!elemento || typeof elemento !== 'object') return false; this._obterWeakSetTag(tag).add(elemento); return true; }
        static foiVisto(elemento, tag = '') { if (!elemento || typeof elemento !== 'object') return false; return this._obterWeakSetTag(tag).has(elemento); }
        static desmarcarVisto(elemento, tag = '') { if (!elemento || typeof elemento !== 'object') return false; return this._obterWeakSetTag(tag).delete(elemento); }
        static limparTagsVistos() { const n = _mapasVistosPorTag.size; _mapasVistosPorTag.clear(); return n; }
    }

    return JusGovWebDomModerno;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'web_dom_moderno';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/web-dom-moderno.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
