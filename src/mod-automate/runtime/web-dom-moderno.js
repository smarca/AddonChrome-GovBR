/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/web-dom-moderno.js
- Hash: a6d6d2ad03a088f6cf8d79db15b2b9b1
- Sign: 0b40f41d0f4e33590769ea28e9ab853badef67caca6003d87b5dd5f99f112710
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/web-dom-moderno.js
 * - Classe Exportada: JusGovWebDomModerno (UMD/IIFE)
 * - Responsabilidade: Camada unificada de suporte pleno ao ambiente Web Moderno:
 *   1) Seletores Modernos: CSS (:has(), :is(), :where(), [attr^=], [attr$=],
 *      [attr*=]) e XPath (contains(normalize-space(), ...), ancestor::, ..);
 *   2) Isolamento & Encapsulamento: travessia profunda de Shadow DOM (open
 *      shadowRoot aninhados via >>> / ::shadow ou busca automática) e Iframes
 *      same-origin (com detecção segura de cross-origin);
 *   3) Eventos Modernos & Interação Realista: PointerEvent + MouseEvent,
 *      Event/InputEvent/CustomEvent com { bubbles: true, composed: true } e
 *      setter nativo de protótipo para React/Angular/Vue/Web Components;
 *   4) APIs Nativas DOM: DOMRect + visibilidade/sobreposição (elementFromPoint),
 *      dataset (data-*) e armazenamento de metadados/estado sem vazamento de
 *      memória via WeakMap e WeakSet.
 * - Referências: ADR-016, ARQ-34, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovWebDomModerno = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* Armazenamento global livre de vazamento de memória (WeakMap / WeakSet) */
    const _mapaMetaDom = new WeakMap();
    const _conjVistosPadrao = new WeakSet();
    const _mapasVistosPorTag = new Map();

    /**
     * Motor unificado de interação, consulta e inspeção DOM para aplicações Web modernas.
     */
    class JusGovWebDomModerno {
        static get NULL_OBJECT() { return Object.freeze({ localizarShadow: () => null, despacharEvento: () => false, obterGeometria: () => null }); }
        /**
         * Verifica se uma expressão é XPath (iniciando por /, ./, ../ ou ().
         */
        static ehXPath(seletor) {
            const s = String(seletor || '').trim();
            return s.startsWith('/') || s.startsWith('./') || s.startsWith('../') || s.startsWith('(');
        }

        /**
         * Valida sintaticamente seletores CSS modernos (:has(), :is(), :where(), atributos parciais)
         * e expressões compostas com travessia Shadow DOM (>>> / ::shadow) ou iframe (>>).
         */
        static validarSeletorModerno(seletor) {
            const s = String(seletor || '').trim();
            if (!s) return { valido: false, tipo: 'vazio', erro: 'Seletor vazio.' };
            if (this.ehXPath(s)) {
                try {
                    if (typeof document !== 'undefined' && typeof document.evaluate === 'function') {
                        document.evaluate(s, document, null, XPathResult.ANY_TYPE, null);
                    }
                    return { valido: true, tipo: 'xpath' };
                } catch (e) {
                    return { valido: false, tipo: 'xpath', erro: String(e && e.message || e) };
                }
            }
            const segmentos = s.split(/\s*(?:>>>|::shadow|>>)\s*/).map((p) => p.trim()).filter(Boolean);
            for (let i = 0; i < segmentos.length; i++) {
                try {
                    if (typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function') {
                        document.createDocumentFragment().querySelector(segmentos[i]);
                    }
                } catch (e) {
                    return { valido: false, tipo: 'css', erro: `Segmento inválido "${segmentos[i]}": ${String(e && e.message || e)}` };
                }
            }
            return { valido: true, tipo: segmentos.length > 1 ? 'css_composto' : 'css' };
        }

        /**
         * Coleta recursivamente todas as raízes navegáveis a partir de uma raiz inicial:
         * documento atual, todos os #shadow-root abertos aninhados e iframes same-origin.
         * @returns {{ raizes: Array<Document|ShadowRoot>, iframesCrossOrigin: number }}
         */
        static coletarRaizesProfundas(raizInicial = null, opcoes = {}) {
            const raiz = raizInicial || (typeof document !== 'undefined' ? document : null);
            const maxProf = Number(opcoes.maxProfundidade || 6);
            const incluirIframes = opcoes.incluirIframes !== false;
            const incluirShadow = opcoes.incluirShadow !== false;
            const raizes = [];
            const vistas = new Set();
            let iframesCrossOrigin = 0;

            const visitar = (noRaiz, prof) => {
                if (!noRaiz || vistas.has(noRaiz) || prof > maxProf) return;
                vistas.add(noRaiz);
                raizes.push(noRaiz);

                if (typeof noRaiz.querySelectorAll !== 'function') return;

                /* 1) Shadow DOM: encontra todos os Web Components com shadowRoot aberto */
                if (incluirShadow) {
                    let todos = [];
                    try { todos = Array.from(noRaiz.querySelectorAll('*')); } catch (_) { }
                    for (let i = 0; i < todos.length; i++) {
                        const el = todos[i];
                        if (el && el.shadowRoot && !vistas.has(el.shadowRoot)) {
                            visitar(el.shadowRoot, prof + 1);
                        }
                    }
                }

                /* 2) Iframes same-origin (com contagem segura de cross-origin bloqueados pela SOP) */
                if (incluirIframes) {
                    let iframes = [];
                    try { iframes = Array.from(noRaiz.querySelectorAll('iframe, frame')); } catch (_) { }
                    for (let f = 0; f < iframes.length; f++) {
                        const fr = iframes[f];
                        try {
                            const docFr = fr.contentDocument || (fr.contentWindow && fr.contentWindow.document);
                            if (docFr && !vistas.has(docFr)) {
                                visitar(docFr, prof + 1);
                            }
                        } catch (_) {
                            iframesCrossOrigin++;
                        }
                    }
                }
            };

            visitar(raiz, 0);
            return { raizes, iframesCrossOrigin };
        }

        /**
         * Executa XPath em um Document ou dentro de um ShadowRoot (avaliando sobre os filhos do shadowRoot).
         */
        static avaliarXPathEmRaiz(xpath, raiz) {
            if (!xpath || !raiz) return [];
            const doc = raiz.nodeType === 9 ? raiz : (raiz.ownerDocument || (typeof document !== 'undefined' ? document : null));
            if (!doc || typeof doc.evaluate !== 'function') return [];

            const saida = [];
            const vistos = new Set();
            const adicionarSnap = (snap) => {
                for (let i = 0; i < (snap ? snap.snapshotLength : 0); i++) {
                    const no = snap.snapshotItem(i);
                    if (no && !vistos.has(no)) {
                        vistos.add(no);
                        saida.push(no);
                    }
                }
            };

            try {
                /* Em ShadowRoot (DocumentFragment), converte '//' inicial para './/' nos filhos diretos */
                if (raiz.nodeType === 11) {
                    const xpRel = xpath.startsWith('//') ? ('.' + xpath) : xpath;
                    const filhos = Array.from(raiz.children || []);
                    for (let c = 0; c < filhos.length; c++) {
                        try {
                            const snap = doc.evaluate(xpRel, filhos[c], null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                            adicionarSnap(snap);
                        } catch (_) { }
                    }
                } else {
                    const snap = doc.evaluate(xpath, raiz, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                    adicionarSnap(snap);
                }
            } catch (_) { }
            return saida;
        }

        /**
         * Consulta elementos suportando:
         * - CSS Moderno (:has(), :is(), :where(), atributos parciais)
         * - XPath (normalize-space(), ancestor::, following-sibling::, ..)
         * - Travessia encadeada de Shadow DOM (>>> / ::shadow) e Iframe (>>)
         * - Busca profunda automática em #shadow-root e iframes same-origin.
         * @returns {Array<Element>}
         */
        static consultarProfundo(seletor, raizInicial = null, opcoes = {}) {
            const sel = String(seletor || '').trim();
            const raiz = raizInicial || (typeof document !== 'undefined' ? document : null);
            if (!sel || !raiz) return [];

            /* 1) Cadeia explícita de travessia: Shadow DOM (>>> / ::shadow) e/ou Iframes (>>) */
            if (/(?:>>>|::shadow|>>)/.test(sel) && !this.ehXPath(sel)) {
                const partes = sel.split(/\s*(>>>|::shadow|>>)\s*/).filter(Boolean);
                let contextos = [raiz];
                let modoOp = '';

                for (let p = 0; p < partes.length; p++) {
                    const tok = partes[p];
                    if (tok === '>>>' || tok === '::shadow' || tok === '>>') {
                        modoOp = tok;
                        continue;
                    }
                    const proximos = [];
                    const vistos = new Set();
                    for (let c = 0; c < contextos.length; c++) {
                        const ctx = contextos[c];
                        if (!ctx || typeof ctx.querySelectorAll !== 'function') continue;
                        let achados = [];
                        try { achados = Array.from(ctx.querySelectorAll(tok)); } catch (_) { }
                        if (achados.length === 0 && opcoes.incluirShadow !== false) {
                            const deep = this.coletarRaizesProfundas(ctx, { incluirIframes: false, incluirShadow: true });
                            for (let r = 1; r < deep.raizes.length; r++) {
                                try { achados.push(...Array.from(deep.raizes[r].querySelectorAll(tok))); } catch (_) { }
                            }
                        }
                        achados.forEach((el) => {
                            if (el && !vistos.has(el)) {
                                vistos.add(el);
                                proximos.push(el);
                            }
                        });
                    }

                    /* Se há próximo operador de travessia, desce para shadowRoot ou contentDocument */
                    const proxOp = partes[p + 1];
                    if (proxOp === '>>>' || proxOp === '::shadow') {
                        contextos = proximos.map((el) => el && el.shadowRoot).filter(Boolean);
                    } else if (proxOp === '>>') {
                        const desceu = [];
                        proximos.forEach((el) => {
                            if (!el) return;
                            try {
                                const docI = el.contentDocument || (el.contentWindow && el.contentWindow.document);
                                if (docI) { desceu.push(docI); return; }
                            } catch (_) { return; }
                            if (el.shadowRoot) { desceu.push(el.shadowRoot); return; }
                            desceu.push(el);
                        });
                        contextos = desceu;
                    } else {
                        contextos = proximos;
                    }
                    void modoOp;
                }
                return contextos.filter((n) => n && n.nodeType === 1);
            }

            /* 2) Consulta direta na raiz principal + fallback automático profundo (Shadow DOM + Iframes) */
            const resultados = [];
            const vistos = new Set();
            const coletarEm = (r) => {
                if (!r) return;
                const lista = this.ehXPath(sel)
                    ? this.avaliarXPathEmRaiz(sel, r)
                    : (() => { try { return typeof r.querySelectorAll === 'function' ? Array.from(r.querySelectorAll(sel)) : []; } catch (_) { return []; } })();
                for (let i = 0; i < lista.length; i++) {
                    if (lista[i] && !vistos.has(lista[i])) {
                        vistos.add(lista[i]);
                        resultados.push(lista[i]);
                    }
                }
            };

            coletarEm(raiz);
            if (resultados.length > 0 && opcoes.somentePrimeiraRaiz !== false) {
                return resultados;
            }

            const { raizes } = this.coletarRaizesProfundas(raiz, opcoes);
            for (let i = 1; i < raizes.length; i++) {
                coletarEm(raizes[i]);
                if (resultados.length > 0 && opcoes.pararNoPrimeiroMatch) break;
            }
            return resultados;
        }

        /**
         * Consulta direta dentro de um host Shadow DOM específico (`host.shadowRoot`).
         */
        static consultarEmShadowHost(seletorHost, seletorInterno, raizInicial = null) {
            const hosts = typeof seletorHost === 'string'
                ? this.consultarProfundo(seletorHost, raizInicial)
                : (seletorHost && seletorHost.nodeType === 1 ? [seletorHost] : []);
            const saida = [];
            for (let i = 0; i < hosts.length; i++) {
                const sr = hosts[i] && hosts[i].shadowRoot;
                if (!sr) continue;
                saida.push(...this.consultarProfundo(seletorInterno, sr, { incluirIframes: false, incluirShadow: true }));
            }
            return saida;
        }

        /**
         * Consulta direta dentro de um iframe same-origin específico (`iframe.contentDocument`).
         * Retorna `{ ok, elementos, crossOrigin }`.
         */
        static consultarEmIframe(seletorIframe, seletorInterno, raizInicial = null) {
            const iframes = typeof seletorIframe === 'string'
                ? this.consultarProfundo(seletorIframe, raizInicial)
                : (seletorIframe && seletorIframe.nodeType === 1 ? [seletorIframe] : []);
            const elementos = [];
            let crossOrigin = false;
            for (let i = 0; i < iframes.length; i++) {
                try {
                    const docFr = iframes[i].contentDocument || (iframes[i].contentWindow && iframes[i].contentWindow.document);
                    if (docFr) {
                        elementos.push(...this.consultarProfundo(seletorInterno, docFr));
                    }
                } catch (_) {
                    crossOrigin = true;
                }
            }
            return { ok: elementos.length > 0, elementos, crossOrigin };
        }

        /**
         * ARQ-35 / ADR-024: Consulta ou age dentro de um iframe com ponte cross-origin automática:
         * P1 Same-origin direto (contentDocument + Shadow DOM + XPath) ->
         * P2 Delegação MV3 ao Service Worker (`AUTOMATE_INFRAME_CROSS_ORIGIN` por frameId / allFrames / sendMessage).
         */
        static async consultarOuAgirEmIframeAsync(seletorIframe, seletorInterno, opcoes = {}) {
            const acao = String((opcoes && opcoes.acao) || 'query').trim().toLowerCase();
            const valor = opcoes && opcoes.valor !== undefined ? String(opcoes.valor) : '';
            const atributo = String((opcoes && opcoes.atributo) || 'Text');
            const tipoEvento = String((opcoes && opcoes.tipoEvento) || 'input');
            const raiz = (opcoes && opcoes.raiz) || null;

            /* P1: Same-Origin direto */
            const local = this.consultarEmIframe(seletorIframe, seletorInterno, raiz);
            if (local.ok && local.elementos.length > 0) {
                const el = local.elementos[0];
                let valLocal = null;
                if (acao === 'exists' || acao === 'existe') valLocal = true;
                else if (acao === 'click' || acao === 'pointerclick' || acao === 'clicar') valLocal = this.clicarRealista(el);
                else if (acao === 'fill' || acao === 'preencher') valLocal = this.preencherRealista(el, valor);
                else if (acao === 'dispatch') valLocal = this.dispararEvento(el, tipoEvento, opcoes.opcoesEvento || {});
                else if (acao === 'rect') valLocal = this.obterDomRect(el);
                else if (acao === 'dataset') valLocal = this.lerDataset(el, atributo !== 'Text' ? atributo : '');
                else {
                    const aLow = atributo.toLowerCase();
                    if (aLow === 'value' && 'value' in el) valLocal = String(el.value ?? '');
                    else if (aLow === 'text' || aLow === 'owntext' || aLow === 'own text') valLocal = String(el.innerText || el.textContent || '').trim();
                    else valLocal = String(el.getAttribute(atributo) ?? el[atributo] ?? el.textContent ?? '').trim();
                }
                return { ok: true, crossOrigin: false, estrategia: 'P1_same_origin', qtd: local.elementos.length, valor: valLocal, elementos: local.elementos };
            }

            /* P2: Delegação Cross-Origin via Service Worker (ARQ-35) */
            let filtroFrame = typeof seletorIframe === 'string' ? seletorIframe : '';
            try {
                const frs = typeof seletorIframe === 'string'
                    ? this.consultarProfundo(seletorIframe, raiz, { incluirIframes: false })
                    : (seletorIframe && seletorIframe.nodeType === 1 ? [seletorIframe] : []);
                if (frs.length > 0 && frs[0] && frs[0].src) {
                    filtroFrame = String(frs[0].src);
                }
            } catch (_) { }

            const payloadSw = {
                acao: 'AUTOMATE_INFRAME_CROSS_ORIGIN',
                filtroFrame,
                seletorIframe: typeof seletorIframe === 'string' ? seletorIframe : '',
                seletorInterno: String(seletorInterno || ''),
                acaoFrame: acao,
                valor,
                atributo,
                tipoEvento,
                opcoes: (opcoes && opcoes.opcoesEvento) || {}
            };

            if (opcoes && typeof opcoes.ponteAbas === 'function') {
                try {
                    const rPonte = await opcoes.ponteAbas('AUTOMATE_INFRAME_CROSS_ORIGIN', payloadSw);
                    if (rPonte && rPonte.ok) return rPonte;
                } catch (_) { }
            }
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    const rSw = await new Promise((resolve) => {
                        chrome.runtime.sendMessage(payloadSw, (resp) => {
                            if (chrome.runtime && chrome.runtime.lastError) { resolve(null); return; }
                            resolve(resp || null);
                        });
                    });
                    if (rSw && rSw.ok) return rSw;
                } catch (_) { }
            }

            return { ok: false, crossOrigin: Boolean(local.crossOrigin), estrategia: 'nenhuma', qtd: 0, valor: null, elementos: [] };
        }

        /**
         * Dispara evento sintético moderno (Event, CustomEvent, PointerEvent, MouseEvent,
         * KeyboardEvent, InputEvent, FocusEvent) com `{ bubbles: true, cancelable: true, composed: true }`
         * para atravessar barreiras de Shadow DOM e acionar listeners de React/Angular/Vue.
         */
        static dispararEvento(elemento, tipoEvento, opcoes = {}) {
            if (!elemento || typeof elemento.dispatchEvent !== 'function') return false;
            const tipo = String(tipoEvento || '').trim();
            if (!tipo) return false;
            const win = (elemento.ownerDocument && elemento.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);

            const baseInit = Object.assign({
                bubbles: true,
                cancelable: true,
                composed: true
            }, opcoes || {});

            try {
                let evt = null;
                if (opcoes && Object.prototype.hasOwnProperty.call(opcoes, 'detail') && win && typeof win.CustomEvent === 'function') {
                    evt = new win.CustomEvent(tipo, baseInit);
                } else if (/^pointer/i.test(tipo) && win && typeof win.PointerEvent === 'function') {
                    evt = new win.PointerEvent(tipo, Object.assign({ pointerId: 1, pointerType: 'mouse', isPrimary: true }, baseInit));
                } else if (/^(?:mouse|click|dblclick|contextmenu)/i.test(tipo) && win && typeof win.MouseEvent === 'function') {
                    evt = new win.MouseEvent(tipo, Object.assign({ button: 0, buttons: 1 }, baseInit));
                } else if (/^key/i.test(tipo) && win && typeof win.KeyboardEvent === 'function') {
                    evt = new win.KeyboardEvent(tipo, baseInit);
                } else if (/^(?:before)?input$/i.test(tipo) && win && typeof win.InputEvent === 'function') {
                    evt = new win.InputEvent(tipo, baseInit);
                } else if (/^(?:focus|blur)/i.test(tipo) && win && typeof win.FocusEvent === 'function') {
                    evt = new win.FocusEvent(tipo, baseInit);
                } else if (win && typeof win.Event === 'function') {
                    evt = new win.Event(tipo, baseInit);
                } else if (typeof Event === 'function') {
                    evt = new Event(tipo, baseInit);
                }
                if (!evt) return false;
                return elemento.dispatchEvent(evt);
            } catch (_) {
                return false;
            }
        }

        /**
         * Executa clique realista completo com PointerEvent + MouseEvent + composed: true,
         * calculando coordenadas centrais reais via DOMRect (getBoundingClientRect).
         */
        static clicarRealista(elemento, opcoes = {}) {
            if (!elemento || elemento.nodeType !== 1) return false;
            const rect = typeof elemento.getBoundingClientRect === 'function'
                ? elemento.getBoundingClientRect()
                : { left: 0, top: 0, width: 0, height: 0 };
            const coords = {
                clientX: Math.round(rect.left + (rect.width / 2)),
                clientY: Math.round(rect.top + (rect.height / 2)),
                bubbles: true,
                cancelable: true,
                composed: true
            };

            try {
                if (typeof elemento.focus === 'function' && opcoes.focar !== false) {
                    elemento.focus({ preventScroll: opcoes.preventScroll !== false });
                }
            } catch (_) { }

            this.dispararEvento(elemento, 'pointerover', coords);
            this.dispararEvento(elemento, 'pointerenter', Object.assign({}, coords, { bubbles: false }));
            this.dispararEvento(elemento, 'mouseover', coords);
            this.dispararEvento(elemento, 'pointerdown', Object.assign({}, coords, { buttons: 1 }));
            this.dispararEvento(elemento, 'mousedown', Object.assign({}, coords, { buttons: 1 }));
            this.dispararEvento(elemento, 'pointerup', Object.assign({}, coords, { buttons: 0 }));
            this.dispararEvento(elemento, 'mouseup', Object.assign({}, coords, { buttons: 0 }));

            try {
                if (typeof elemento.click === 'function') {
                    elemento.click();
                    return true;
                }
            } catch (_) { }

            return this.dispararEvento(elemento, 'click', Object.assign({}, coords, { buttons: 0 }));
        }

        /**
         * Preenche campo de entrada ou contentEditable de forma compatível com React, Angular,
         * Vue e Web Components (setter nativo de protótipo + InputEvent/Event com composed: true).
         */
        static preencherRealista(elemento, valor, opcoes = {}) {
            if (!elemento || elemento.nodeType !== 1) return false;
            const valorStr = String(valor ?? '');
            const win = (elemento.ownerDocument && elemento.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);

            try {
                if (typeof elemento.focus === 'function') elemento.focus({ preventScroll: true });
                this.dispararEvento(elemento, 'focus', { bubbles: false, composed: true });

                if (elemento.isContentEditable) {
                    elemento.textContent = valorStr;
                } else {
                    const tagUp = String(elemento.tagName || '').toUpperCase();
                    const proto = win
                        ? (tagUp === 'TEXTAREA' && win.HTMLTextAreaElement ? win.HTMLTextAreaElement.prototype
                            : (tagUp === 'SELECT' && win.HTMLSelectElement ? win.HTMLSelectElement.prototype
                                : (win.HTMLInputElement ? win.HTMLInputElement.prototype : null)))
                        : null;
                    const desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
                    if (desc && typeof desc.set === 'function') desc.set.call(elemento, valorStr);
                    else elemento.value = valorStr;
                    try { elemento.setAttribute('value', valorStr); } catch (_) { }
                }

                this.dispararEvento(elemento, 'beforeinput', { data: valorStr, inputType: 'insertText' });
                this.dispararEvento(elemento, 'input', { data: valorStr, inputType: 'insertText' });
                this.dispararEvento(elemento, 'change', {});
                if (opcoes.dispararBlur !== false) {
                    this.dispararEvento(elemento, 'keyup', { key: 'Unidentified' });
                    this.dispararEvento(elemento, 'blur', { bubbles: false, composed: true });
                }
                return true;
            } catch (_) {
                return false;
            }
        }

        /**
         * Inspeciona DOMRect (getBoundingClientRect), visibilidade computada, presença na viewport
         * e sobreposição real via elementFromPoint (incluindo detecção dentro de ShadowRoot).
         */
        static obterDomRect(elemento) {
            if (!elemento || elemento.nodeType !== 1 || typeof elemento.getBoundingClientRect !== 'function') {
                return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, visivel: false, naViewport: false, sobreposto: false };
            }
            const r = elemento.getBoundingClientRect();
            const doc = elemento.ownerDocument || (typeof document !== 'undefined' ? document : null);
            const win = (doc && doc.defaultView) || (typeof window !== 'undefined' ? window : null);
            const st = (win && typeof win.getComputedStyle === 'function') ? win.getComputedStyle(elemento) : null;

            const visivel = Boolean(
                elemento.isConnected &&
                r.width > 0 &&
                r.height > 0 &&
                (!st || (st.display !== 'none' && st.visibility !== 'hidden' && Number(st.opacity || 1) > 0))
            );
            const vw = (win && win.innerWidth) || (doc && doc.documentElement && doc.documentElement.clientWidth) || 0;
            const vh = (win && win.innerHeight) || (doc && doc.documentElement && doc.documentElement.clientHeight) || 0;
            const naViewport = Boolean(visivel && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw);

            let sobreposto = false;
            let elementoSobreposto = '';
            if (naViewport) {
                try {
                    const cx = Math.min(Math.max(1, r.left + r.width / 2), Math.max(1, vw - 1));
                    const cy = Math.min(Math.max(1, r.top + r.height / 2), Math.max(1, vh - 1));
                    const rootNode = typeof elemento.getRootNode === 'function' ? elemento.getRootNode() : doc;
                    const noTopo = (rootNode && typeof rootNode.elementFromPoint === 'function')
                        ? rootNode.elementFromPoint(cx, cy)
                        : (doc && typeof doc.elementFromPoint === 'function' ? doc.elementFromPoint(cx, cy) : null);
                    if (noTopo && noTopo !== elemento && !elemento.contains(noTopo) && !noTopo.contains(elemento)) {
                        sobreposto = true;
                        elementoSobreposto = String(noTopo.tagName || '').toLowerCase() + (noTopo.id ? ('#' + noTopo.id) : '');
                    }
                } catch (_) { }
            }

            return {
                top: Math.round(r.top),
                left: Math.round(r.left),
                right: Math.round(r.right),
                bottom: Math.round(r.bottom),
                width: Math.round(r.width),
                height: Math.round(r.height),
                x: Math.round(r.x ?? r.left),
                y: Math.round(r.y ?? r.top),
                visivel,
                naViewport,
                sobreposto,
                elementoSobreposto
            };
        }

        /**
         * Lê todos os atributos data-* via elemento.dataset ou uma chave específica.
         */
        static lerDataset(elemento, chave = '') {
            if (!elemento || !elemento.dataset) return chave ? '' : {};
            const k = String(chave || '').trim();
            if (k) {
                const camel = k.replace(/^data-/i, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
                return elemento.dataset[camel] !== undefined ? String(elemento.dataset[camel]) : '';
            }
            return Object.assign({}, elemento.dataset);
        }

        /**
         * Grava atributo data-* via elemento.dataset.
         */
        static definirDataset(elemento, chave, valor) {
            if (!elemento || !elemento.dataset) return false;
            const k = String(chave || '').trim();
            if (!k) return false;
            const camel = k.replace(/^data-/i, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
            elemento.dataset[camel] = String(valor ?? '');
            return true;
        }

        /* =====================================================================
         * METADADOS E RASTREAMENTO DE ELEMENTOS DOM SEM MEMORY LEAK (WeakMap / WeakSet)
         * ===================================================================== */
        static definirMeta(elemento, chave, valor) {
            if (!elemento || typeof elemento !== 'object') return false;
            let bag = _mapaMetaDom.get(elemento);
            if (!bag) {
                bag = Object.create(null);
                _mapaMetaDom.set(elemento, bag);
            }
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
            if (!_mapasVistosPorTag.has(t)) _mapasVistosPorTag.set(t, new WeakSet());
            return _mapasVistosPorTag.get(t);
        }

        static marcarVisto(elemento, tag = '') {
            if (!elemento || typeof elemento !== 'object') return false;
            this._obterWeakSetTag(tag).add(elemento);
            return true;
        }

        static foiVisto(elemento, tag = '') {
            if (!elemento || typeof elemento !== 'object') return false;
            return this._obterWeakSetTag(tag).has(elemento);
        }

        static desmarcarVisto(elemento, tag = '') {
            if (!elemento || typeof elemento !== 'object') return false;
            return this._obterWeakSetTag(tag).delete(elemento);
        }
    }

    return JusGovWebDomModerno;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "web_dom_moderno";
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
            origem: "src/mod-automate/runtime/web-dom-moderno.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
