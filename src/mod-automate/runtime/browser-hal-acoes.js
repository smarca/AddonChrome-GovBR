/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/browser-hal-acoes.js
- Hash: 48c8931747429472b87425d535fbea19
- Sign: 2c8babe2b2b6c6ced893d0fa73d9f3fc1dd9871ddd2ba713a11cd2918f9bf80c
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/browser-hal-acoes.js
 * - Classe Exportada: BrowserHalAcoes (self.JusGovBrowserHalAcoes + self.JusGovInstanciaBrowserHalAcoes) extends BaseModulo
 * - Responsabilidade: Ações realistas de interação DOM (37/37 web.* incl. web.inFrame, web.clickMatching,
 *   web.clickText com suporte literal+regex, web.ensureOpen/ensureClosed, web.waitChange, web.contains,
 *   web.waitForElements/web.waitForPageLoad/web.waitReady com busySelectors + dom.meta/markSeen/isSeen/waitVisible
 *   + sync.domStable/inViewport), escrita ENG-11 via execCommand('insertText') e esperas nativas sem polling.
 * - Referências: ARQ-142, ADR-181, ADR-205, ROOT-00, ENG-00, ENG-11, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else {
        if (root && typeof root.JusGovBrowserHalAcoes === 'function' && root.JusGovInstanciaBrowserHalAcoes) return;
        const Cls = factory(root);
        root.JusGovBrowserHalAcoes = Cls;
        if (!root.JusGovInstanciaBrowserHalAcoes) { try { root.JusGovInstanciaBrowserHalAcoes = new Cls(); } catch (_) { } }
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';
    const BasePai = (root && typeof root.JusGovBaseModulo === 'function') ? root.JusGovBaseModulo : class BaseFallback { constructor(n) { this._nome = n || 'BrowserHalAcoes'; } inicializar() { return true; } destruir() { return true; } };
    const NULL_HAL_ACOES = Object.freeze({ clicar: async () => false, digitar: async () => false, selecionarOpcao: async () => false, aguardarElemento: async () => false, aguardarEstabilidadeDom: async () => true, executarAcao: async () => ({ ok: false, motivo: 'null_object' }) });
    const _norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const _sinalTimeout = (ms, sigExt = null) => {
        if (BasePai && typeof BasePai.criarSinalTimeout === 'function') return BasePai.criarSinalTimeout(ms, sigExt);
        const tempo = Math.max(50, Number(ms) || 5000);
        if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
            try { const st = AbortSignal.timeout(tempo); return (sigExt && typeof AbortSignal.any === 'function') ? AbortSignal.any([st, sigExt]) : st; } catch (_) { }
        }
        return sigExt || null;
    };
    /* Rola apenas o container rolavel mais proximo dentro do proprio frame, evitando deslocar iframes/casca externa (ex.: PJe .principal) */
    function _rolarContidoNoFrame(el, opts = {}) {
        if (!el || typeof el.scrollIntoView !== 'function') return;
        try {
            if (typeof el.getBoundingClientRect === 'function') {
                const r = el.getBoundingClientRect();
                const win = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                const vw = (win && win.innerWidth) || 0, vh = (win && win.innerHeight) || 0;
                if (vw > 0 && vh > 0 && r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= vh && r.left >= 0 && r.right <= vw) return;
            }
            el.scrollIntoView({ container: 'nearest', block: opts.block || 'nearest', inline: opts.inline || 'nearest', behavior: opts.behavior || 'instant' });
        } catch (_) {
            try { el.scrollIntoView({ block: opts.block || 'nearest', inline: opts.inline || 'nearest', behavior: opts.behavior || 'instant' }); } catch (_2) { }
        }
    }
    const _compilarRx = (p) => { if (!p) return null; if (p instanceof RegExp) return p; const s = String(p).trim(); if (!s) return null; try { return new RegExp(s, 'i'); } catch (_) { return null; } };

    class BrowserHalAcoes extends BasePai {
        #vistos = new WeakMap();
        #meta = new WeakMap();
        constructor() { super('BrowserHalAcoes'); }
        static get NULL_OBJECT() { return NULL_HAL_ACOES; }
        #hal() {
            if (root && root.JusGovInstanciaBrowserHal) return root.JusGovInstanciaBrowserHal;
            if (root && typeof root.JusGovBrowserHalDriver === 'function') { root.JusGovInstanciaBrowserHal = new root.JusGovBrowserHalDriver(); return root.JusGovInstanciaBrowserHal; }
            return null;
        }
        #el(alvo, raiz = null) {
            const h = this.#hal();
            if (h && typeof h.resolverElemento === 'function') return h.resolverElemento(alvo, raiz);
            if (alvo && typeof alvo === 'object' && alvo.nodeType === 1) return alvo;
            if (typeof alvo === 'string' && typeof document !== 'undefined') { try { return document.querySelector(alvo); } catch (_) { } }
            return null;
        }
        #todos(alvo, raiz = null) { const h = this.#hal(); if (h && typeof h.localizarTodos === 'function') return h.localizarTodos(alvo, raiz); const u = this.#el(alvo, raiz); return u ? [u] : []; }
        #visivel(el) {
            if (!el || el.nodeType !== 1 || el.isConnected === false) return false;
            if (BasePai && typeof BasePai.elementoVisivelNativo === 'function') return BasePai.elementoVisivelNativo(el);
            if (typeof el.checkVisibility === 'function') { try { return Boolean(el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })); } catch (_) { } }
            try { const r = el.getBoundingClientRect(); return Boolean(r && (r.width > 0 || r.height > 0)); } catch (_) { return true; }
        }
        #lerTextoOuAtributo(el, attr = '') {
            if (!el) return '';
            const a = String(attr || '').trim(), al = a.toLowerCase(), alSemEsp = al.replace(/\s+/g, '');
            if (!a || al === 'text' || al === 'innertext') return String(el.innerText !== undefined ? el.innerText : (el.textContent || '')).trim();
            if (alSemEsp === 'owntext') { let own = ''; for (let i = 0; i < (el.childNodes || []).length; i++) if (el.childNodes[i].nodeType === 3) own += String(el.childNodes[i].nodeValue || ''); return own.replace(/\s+/g, ' ').trim(); }
            if (al === 'value') return String('value' in el && el.value !== undefined ? el.value : (el.textContent || '')).trim();
            if (al === 'html' || al === 'innerhtml') return String(el.innerHTML || '');
            if (al === 'title') {
                const tAttr = (el.getAttribute && (el.getAttribute('title') || el.getAttribute('aria-label') || el.getAttribute('data-original-title') || el.getAttribute('ng-reflect-tooltip') || el.getAttribute('tooltip'))) || '';
                const paiTxt = (el.parentElement && (el.parentElement.innerText || el.parentElement.textContent)) || '';
                const tL = String(tAttr).trim(), pL = String(paiTxt).trim();
                if (tL && pL && !_norm(tL).includes(_norm(pL))) return `${tL} ${pL}`;
                return tL || pL;
            }
            const h = this.#hal();
            return h ? String(h.obterAtributo(el, a) ?? '') : String((el.getAttribute && el.getAttribute(a)) || '');
        }
        #observarDomAte(predicado, timeoutMs, opcoesObs, sigExt = null, raiz = null) {
            const v0 = predicado();
            if (v0) return Promise.resolve(v0);
            const docRaiz = raiz || (typeof document !== 'undefined' ? (document.documentElement || document) : null);
            if (!docRaiz || typeof MutationObserver !== 'function') return Promise.resolve(false);
            const sig = _sinalTimeout(timeoutMs, sigExt);
            return new Promise((resolve) => {
                let fim = false;
                const concluir = (val) => { if (fim) return; fim = true; try { obs.disconnect(); } catch (_) { } if (sig && typeof sig.removeEventListener === 'function') sig.removeEventListener('abort', aoAbortar); resolve(val); };
                const aoAbortar = () => concluir(predicado());
                const obs = new MutationObserver(() => { const v = predicado(); if (v) concluir(v); });
                try { obs.observe(docRaiz, opcoesObs || { childList: true, subtree: true, attributes: true }); } catch (_) { concluir(false); return; }
                if (sig && typeof sig.addEventListener === 'function') { if (sig.aborted) { aoAbortar(); return; } sig.addEventListener('abort', aoAbortar, { once: true }); }
            });
        }
        #aplicarTexto(el, texto, limpar = true) {
            const val = String(texto ?? ''), tag = String(el.tagName || '').toUpperCase(), doc = el.ownerDocument || (typeof document !== 'undefined' ? document : null);
            try { if (typeof el.focus === 'function') el.focus({ preventScroll: true }); } catch (_) { }
            if (tag === 'INPUT' || tag === 'TEXTAREA') {
                if (limpar && typeof el.select === 'function') { try { el.select(); } catch (_) { } }
                let okExec = false;
                if (doc && typeof doc.execCommand === 'function') { try { okExec = Boolean(doc.execCommand('insertText', false, val)); } catch (_) { } }
                if (!okExec || (limpar && String(el.value || '') !== val)) {
                    const proto = tag === 'TEXTAREA' ? (typeof HTMLTextAreaElement !== 'undefined' ? HTMLTextAreaElement.prototype : null) : (typeof HTMLInputElement !== 'undefined' ? HTMLInputElement.prototype : null);
                    const desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
                    const nv = limpar ? val : (String(el.value || '') + val);
                    if (desc && typeof desc.set === 'function') desc.set.call(el, nv); else el.value = nv;
                }
            } else if (el.isContentEditable) {
                let okCe = false;
                if (doc && typeof doc.execCommand === 'function') { try { if (limpar) doc.execCommand('selectAll', false, null); okCe = Boolean(doc.execCommand('insertText', false, val)); } catch (_) { } }
                if (!okCe) el.textContent = limpar ? val : (String(el.textContent || '') + val);
            } else return false;
            try { el.dispatchEvent(new Event('input', { bubbles: true, composed: true })); } catch (_) { }
            try { el.dispatchEvent(new Event('change', { bubbles: true, composed: true })); } catch (_) { }
            try { el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, composed: true, key: 'Unidentified' })); } catch (_) { }
            return true;
        }
        /* Aguarda pagina/frame concluir carregamento inicial (DOMContentLoaded) sem polling */
        async #aguardarPaginaPronta(timeoutMs = 3000) {
            if (typeof document === 'undefined' || document.readyState !== 'loading') return true;
            return new Promise((resolve) => {
                let fim = false;
                const done = () => { if (fim) return; fim = true; clearTimeout(tm); resolve(true); };
                const tm = setTimeout(done, Math.max(200, Number(timeoutMs) || 3000));
                try { document.addEventListener('DOMContentLoaded', done, { once: true }); } catch (_) { done(); }
            });
        }
        async #resolverOuAguardarEl(alvo, opcoes = {}, raiz = null) {
            let el = this.#el(alvo, raiz);
            if (el) return el;
            const espMs = (opcoes && opcoes.aguardarMs !== undefined) ? Number(opcoes.aguardarMs) : 2000;
            if (espMs <= 0) return null;
            await this.#aguardarPaginaPronta(Math.min(espMs, 2500));
            el = this.#el(alvo, raiz);
            if (el) return el;
            const achou = await this.aguardarElemento(alvo, espMs, { visivel: Boolean(opcoes && opcoes.visivel) }, raiz);
            return achou ? this.#el(alvo, raiz) : null;
        }
        async clicar(alvo, opcoes = {}, raiz = null) {
            const el = await this.#resolverOuAguardarEl(alvo, opcoes, raiz);
            if (!el) return false;
            if (!opcoes || opcoes.rolar !== false) { _rolarContidoNoFrame(el); }
            const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : { left: 0, top: 0, width: 1, height: 1 };
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            let alvoCl = el;
            try { const doc = el.ownerDocument || (typeof document !== 'undefined' ? document : null); if (doc && typeof doc.elementFromPoint === 'function' && r.width > 0 && r.height > 0) { const hit = doc.elementFromPoint(cx, cy); if (hit && el.contains(hit)) alvoCl = hit; } } catch (_) { }
            const btn = Number((opcoes && opcoes.button) || 0);
            const ev = { bubbles: true, cancelable: true, composed: true, button: btn, buttons: btn === 0 ? 1 : 2, clientX: cx, clientY: cy };
            try {
                if (typeof PointerEvent === 'function') { alvoCl.dispatchEvent(new PointerEvent('pointerdown', ev)); alvoCl.dispatchEvent(new PointerEvent('pointerup', ev)); }
                alvoCl.dispatchEvent(new MouseEvent('mousedown', ev)); alvoCl.dispatchEvent(new MouseEvent('mouseup', ev));
                if (btn === 0 && typeof el.click === 'function') el.click(); else alvoCl.dispatchEvent(new MouseEvent(btn === 2 ? 'contextmenu' : 'click', ev));
                if (opcoes && opcoes.duplo) alvoCl.dispatchEvent(new MouseEvent('dblclick', ev));
                return true;
            } catch (_) { try { if (typeof el.click === 'function') { el.click(); return true; } } catch (_e2) { } return false; }
        }
        async clicarPrimeiroVisivel(alvo, opcoes = {}, raiz = null) { const vis = this.#todos(alvo, raiz).find((el) => this.#visivel(el)); return vis ? this.clicar(vis, opcoes) : false; }
        async clicarCorrespondentes(alvo, regexStr, opcoes = {}, raiz = null) {
            const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            const attr = String(opts.attr || opts.atributo || 'Text');
            const rxBruto = Array.isArray(regexStr) ? regexStr.filter(Boolean).join('|') : String(regexStr ?? '');
            const rxInc = _compilarRx(rxBruto), rxIncNorm = _compilarRx(_norm(rxBruto));
            const excBruto = Array.isArray(opts.excludeRegex || opts.excluirRegex)
                ? (opts.excludeRegex || opts.excluirRegex).filter(Boolean).join('|')
                : String(opts.excludeRegex || opts.excluirRegex || '').trim();
            /* Protecao: nome literal com colchetes (ex: "[Silmar TMP]") usa substring "contem" em vez de classe regex [...] */
            const excEhRegex = Boolean(excBruto && /(?:\||\.\*|\.\+|\\d|\\s|\^|\$)/.test(excBruto));
            const rxExc = excEhRegex ? _compilarRx(excBruto) : null;
            const rxExcNorm = excEhRegex ? _compilarRx(_norm(excBruto)) : null;
            const excLit = _norm(excBruto), excLitSemColch = _norm(excBruto.replace(/^\[|\]$/g, ''));
            const delayMs = Math.max(120, Number(opts.delayMs || opts.atrasoMs || 0)), limite = Math.max(1, Number(opts.limite || opts.max || 50)), agLit = _norm(rxBruto);
            const clicadosSet = new WeakSet();
            let clicados = 0;
            for (let passo = 0; passo < limite; passo++) {
                const prox = this.#todos(alvo, raiz).find((el) => {
                    if (clicadosSet.has(el)) return false;
                    const visOk = this.#visivel(el) || (el.parentElement && this.#visivel(el.parentElement));
                    if (!visOk) return false;
                    const txt = this.#lerTextoOuAtributo(el, attr);
                    if (!txt) return false;
                    const txtN = _norm(txt);
                    if (excEhRegex) {
                        if ((rxExc && rxExc.test(txt)) || (rxExcNorm && rxExcNorm.test(txtN))) return false;
                    } else if (excLit && (txtN.includes(excLit) || (excLitSemColch && txtN.includes(excLitSemColch)))) {
                        return false;
                    }
                    return (rxInc && rxInc.test(txt)) || (rxIncNorm && rxIncNorm.test(txtN)) || (agLit && txtN.includes(agLit));
                });
                if (!prox) break;
                clicadosSet.add(prox);
                if (!(await this.clicar(prox))) break;
                clicados++;
                if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
            }
            return clicados;
        }
        /* ADR-205: Suporta busca literal normalizada (contem, incl. [Texto]) E regex; clica no botao interno se o alvo for <tr>/<li> */
        async clicarPorTexto(alvo, textoAlvo, opcoes = {}, raiz = null) {
            const rawAlvo = String(textoAlvo || '').trim();
            const ag = _norm(rawAlvo), agSemColch = _norm(rawAlvo.replace(/^\[|\]$/g, '')), ex = Boolean(opcoes && opcoes.exato), lista = this.#todos(alvo, raiz);
            const usaRx = Boolean(opcoes && opcoes.regex) || /(?:\.\*|\.\+|\\d|\\s|\^|\$|\|)/.test(rawAlvo);
            const rx = usaRx ? _compilarRx(rawAlvo) : null;
            const rxNorm = usaRx ? _compilarRx(_norm(rawAlvo)) : null;
            const resolverAlvoClique = (el) => {
                if (!el || typeof el.querySelector !== 'function') return el;
                const tag = String(el.tagName || '').toUpperCase();
                if (tag === 'TR' || tag === 'LI' || tag === 'DIV') {
                    const btnInt = el.querySelector('button.botao-selecionar, button:not([disabled]), a, input[type="button"], input[type="checkbox"], [role="button"]');
                    if (btnInt) return btnInt;
                }
                return el;
            };
            for (let i = 0; i < lista.length; i++) {
                const bruto = this.#lerTextoOuAtributo(lista[i], 'Text');
                const t = _norm(bruto);
                const casouLit = ex ? (t === ag || (agSemColch && t === agSemColch)) : (t.includes(ag) || (agSemColch && t.includes(agSemColch)));
                if (casouLit || (rx && rx.test(bruto)) || (rxNorm && rxNorm.test(t))) {
                    return this.clicar(resolverAlvoClique(lista[i]), opcoes);
                }
            }
            return false;
        }
        async digitar(alvo, texto, opcoes = {}, raiz = null) { const el = await this.#resolverOuAguardarEl(alvo, opcoes, raiz); return el ? this.#aplicarTexto(el, texto, !(opcoes && (opcoes.anexar === true || opcoes.limpar === false))) : false; }
        async selecionarOpcao(alvo, valorOuTexto, raiz = null) {
            const el = await this.#resolverOuAguardarEl(alvo, {}, raiz);
            if (!el) return false;
            const ag = _norm(valorOuTexto), raw = String(valorOuTexto ?? '');
            if (String(el.tagName || '').toUpperCase() === 'SELECT' && el.options) {
                for (let i = 0; i < el.options.length; i++) {
                    const o = el.options[i];
                    if (String(o.value) === raw || _norm(o.textContent) === ag || _norm(o.textContent).includes(ag)) {
                        el.selectedIndex = i; el.value = o.value; try { el.dispatchEvent(new Event('change', { bubbles: true, composed: true })); } catch (_) { } return true;
                    }
                }
                return false;
            }
            return this.clicarPorTexto(alvo, valorOuTexto, {}, raiz);
        }
        pressionarTecla(alvo, tecla, opcoes = {}, raiz = null) {
            const el = alvo ? this.#el(alvo, raiz) : (typeof document !== 'undefined' ? (document.activeElement || document.body) : null);
            if (!el) return false;
            const k = String(tecla || ''), ev = { key: k, code: (opcoes && opcoes.code) || k, ctrlKey: Boolean(opcoes && opcoes.ctrl), altKey: Boolean(opcoes && opcoes.alt), shiftKey: Boolean(opcoes && opcoes.shift), metaKey: Boolean(opcoes && opcoes.meta), bubbles: true, cancelable: true, composed: true };
            try { el.dispatchEvent(new KeyboardEvent('keydown', ev)); el.dispatchEvent(new KeyboardEvent('keypress', ev)); el.dispatchEvent(new KeyboardEvent('keyup', ev)); return true; } catch (_) { return false; }
        }
        async aguardarElemento(alvo, timeoutMs = 8000, opcoes = {}, raiz = null) { const vis = Boolean(opcoes && opcoes.visivel); return Boolean(await this.#observarDomAte(() => { const el = this.#el(alvo, raiz); return Boolean(el && (!vis || this.#visivel(el))); }, timeoutMs, { childList: true, subtree: true, attributes: vis }, opcoes && opcoes.signal, raiz)); }
        async aguardarDesaparecer(alvo, timeoutMs = 8000, opcoes = {}, raiz = null) { return Boolean(await this.#observarDomAte(() => { const el = this.#el(alvo, raiz); return !el || !this.#visivel(el); }, timeoutMs, { childList: true, subtree: true, attributes: true }, opcoes && opcoes.signal, raiz)); }
        /* ADR-236: Retorna envelope truthy { mudou: true, valor } para detectar corretamente mudança para string vazia "" */
        async aguardarMudanca(alvo, timeoutMs = 8000, attr = 'Text', raiz = null) {
            const base = this.#lerTextoOuAtributo(this.#el(alvo, raiz), attr);
            const res = await this.#observarDomAte(() => { const atual = this.#lerTextoOuAtributo(this.#el(alvo, raiz), attr); return (atual !== base) ? { mudou: true, valor: atual } : false; }, timeoutMs, { childList: true, subtree: true, characterData: true, attributes: true }, null, raiz);
            return (res && res.mudou) ? res.valor : this.#lerTextoOuAtributo(this.#el(alvo, raiz), attr);
        }
        async aguardarVisivel(alvo, timeoutMs = 8000, opcoes = {}, raiz = null) {
            if (!(await this.aguardarElemento(alvo, timeoutMs, { visivel: true, signal: opcoes && opcoes.signal }, raiz))) return false;
            const el = this.#el(alvo, raiz);
            if (!el) return false;
            if (!opcoes || !opcoes.viewport || typeof IntersectionObserver !== 'function') return this.#visivel(el);
            const sig = _sinalTimeout(timeoutMs, opcoes && opcoes.signal);
            return new Promise((resolve) => {
                let fim = false;
                const concluir = (ok) => { if (fim) return; fim = true; try { io.disconnect(); } catch (_) { } if (sig && typeof sig.removeEventListener === 'function') sig.removeEventListener('abort', aoAbortar); resolve(ok); };
                const aoAbortar = () => concluir(false);
                const io = new IntersectionObserver((ents) => { if (ents.some((e) => e.isIntersecting && e.intersectionRatio > 0)) concluir(true); }, { threshold: [0.01] });
                try { io.observe(el); } catch (_) { concluir(this.#visivel(el)); return; }
                if (sig && typeof sig.addEventListener === 'function') { if (sig.aborted) { aoAbortar(); return; } sig.addEventListener('abort', aoAbortar, { once: true }); }
            });
        }
        async aguardarEstabilidadeDom(janelaSilencioMs = 350, timeoutMs = 8000, alvo = null, raiz = null) {
            const sil = Math.max(50, Number(janelaSilencioMs) || 350);
            const no = alvo ? this.#el(alvo, raiz) : (raiz || (typeof document !== 'undefined' ? (document.body || document.documentElement) : null));
            if (!no || typeof MutationObserver !== 'function') return new Promise((r) => setTimeout(() => r(true), sil));
            const sig = _sinalTimeout(timeoutMs);
            return new Promise((resolve) => {
                let fim = false, tmr = null;
                const concluir = (ok) => { if (fim) return; fim = true; if (tmr) clearTimeout(tmr); try { obs.disconnect(); } catch (_) { } if (sig && typeof sig.removeEventListener === 'function') sig.removeEventListener('abort', aoAbortar); resolve(ok); };
                const rearma = () => { if (tmr) clearTimeout(tmr); tmr = setTimeout(() => concluir(true), sil); };
                const aoAbortar = () => concluir(false);
                const obs = new MutationObserver(() => rearma());
                try { obs.observe(no, { childList: true, subtree: true, attributes: true, characterData: true }); rearma(); } catch (_) { concluir(true); return; }
                if (sig && typeof sig.addEventListener === 'function') { if (sig.aborted) { aoAbortar(); return; } sig.addEventListener('abort', aoAbortar, { once: true }); }
            });
        }
        async aguardarProntoComBusy(silencioMs = 200, timeoutMs = 8000, busySelectors = '', raiz = null) {
            const sels = String(busySelectors || '').split('|').map((s) => s.trim()).filter(Boolean);
            if (sels.length > 0) {
                const cssUnido = sels.join(', ');
                await this.#observarDomAte(() => {
                    try {
                        const doc = raiz || (typeof document !== 'undefined' ? document : null);
                        if (!doc || typeof doc.querySelectorAll !== 'function') return true;
                        const ativos = Array.from(doc.querySelectorAll(cssUnido));
                        return ativos.every((el) => !this.#visivel(el));
                    } catch (_) { return true; }
                }, Math.min(Number(timeoutMs) || 8000, 15000), { childList: true, subtree: true, attributes: true }, null, raiz);
            }
            return this.aguardarEstabilidadeDom(silencioMs, timeoutMs, null, raiz);
        }
        async executarEmIframeLocal(seletorIframe, seletorInterno, acaoFrame = 'query', valor = '') {
            const ifr = this.#el(seletorIframe);
            if (!ifr) return { ok: false, qtd: 0, motivo: 'iframe_nao_encontrado' };
            let docIfr = null;
            try { docIfr = ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document) || null; } catch (_) { return { ok: false, qtd: 0, crossOrigin: true }; }
            if (!docIfr) return { ok: false, qtd: 0, crossOrigin: true };
            const els = this.#todos(seletorInterno, docIfr);
            if (els.length === 0) return { ok: false, qtd: 0 };
            const ac = String(acaoFrame || 'query').toLowerCase();
            let res = null;
            if (ac === 'exists' || ac === 'existe') res = true;
            else if (ac === 'click' || ac === 'pointerclick') res = await this.clicar(els[0]);
            else if (ac === 'fill' || ac === 'type') res = await this.digitar(els[0], valor);
            else res = this.#lerTextoOuAtributo(els[0], 'Text');
            return { ok: true, qtd: els.length, valor: res };
        }
        /* Destaca visualmente elementos no DOM com borda pulsante amarela e aviso na raiz HTML */
        destacarElementos(alvos, opcoes = {}, raiz = null) {
            try {
                const lista = Array.isArray(alvos)
                    ? alvos.filter((el) => el && el.nodeType === 1)
                    : this.#todos(alvos, raiz).filter((el) => el && el.nodeType === 1);
                if (lista.length === 0) return { ok: false, encontrado: false, qtd: 0 };
                const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
                const duracaoMs = Math.max(800, Math.min(15000, Number(opts.duracaoMs) || 3800));
                const rotulo = String(opts.rotulo || 'Elemento').trim();
                const docAlvo = lista[0].ownerDocument || (typeof document !== 'undefined' ? document : null);
                if (!docAlvo) return { ok: false, encontrado: false, qtd: 0 };
                try {
                    if (typeof window !== 'undefined' && typeof window.__JUSGOV_LIMPAR_DESTAQUE_ATIVO__ === 'function') {
                        window.__JUSGOV_LIMPAR_DESTAQUE_ATIVO__();
                    }
                } catch (_) { }
                _rolarContidoNoFrame(lista[0], { block: 'center', inline: 'nearest', behavior: 'smooth' });
                const idEstilo = 'jusgov-studio-highlight-style';
                if (!docAlvo.getElementById(idEstilo)) {
                    const st = docAlvo.createElement('style');
                    st.id = idEstilo;
                    st.setAttribute('data-jusgov-ignore', 'true');
                    st.textContent = '@keyframes jusgov-studio-amarelo-fade{0%,100%{outline-color:rgba(245,158,11,0.22);box-shadow:0 0 0 2px rgba(245,158,11,0.18)}50%{outline-color:#facc15;box-shadow:0 0 0 5px rgba(250,204,21,0.92)}} .jusgov-studio-amarelo-pulso{animation:jusgov-studio-amarelo-fade 0.95s ease-in-out infinite !important;}';
                    (docAlvo.head || docAlvo.documentElement).appendChild(st);
                }
                const restauracoes = [];
                lista.slice(0, 50).forEach((no) => {
                    try {
                        const prevOutline = no.style.outline, prevOffset = no.style.outlineOffset, prevShadow = no.style.boxShadow;
                        const tagNo = (no.tagName || '').toLowerCase();
                        const ehRaizDoc = (tagNo === 'body' || tagNo === 'html');
                        no.style.outline = '3px solid #f59e0b';
                        no.style.outlineOffset = ehRaizDoc ? '-3px' : '2px';
                        no.style.boxShadow = ehRaizDoc ? 'inset 0 0 0 4px rgba(245,158,11,0.65)' : '0 0 0 4px rgba(245,158,11,0.55)';
                        if (no.classList) no.classList.add('jusgov-studio-amarelo-pulso');
                        restauracoes.push(() => {
                            try {
                                if (no.classList) no.classList.remove('jusgov-studio-amarelo-pulso');
                                no.style.outline = prevOutline; no.style.outlineOffset = prevOffset; no.style.boxShadow = prevShadow;
                            } catch (_) { }
                        });
                    } catch (_) { }
                });
                let badge = null;
                try {
                    const prevB = docAlvo.getElementById('jusgov-studio-highlight-badge');
                    if (prevB) prevB.remove();
                    if (docAlvo.documentElement) {
                        badge = docAlvo.createElement('div');
                        badge.id = 'jusgov-studio-highlight-badge';
                        badge.setAttribute('data-jusgov-ignore', 'true');
                        badge.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;background:rgba(15,23,42,0.96);color:#fef3c7;border:1.5px solid #f59e0b;border-radius:999px;padding:7px 16px;font:600 12px/1.3 "Segoe UI",system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.45);pointer-events:auto;cursor:pointer;';
                        badge.textContent = '👁️ ' + rotulo + ' · ' + lista.length + ' elemento(s) destacado(s) (clique ou ESC para fechar)';
                        docAlvo.documentElement.appendChild(badge);
                    }
                } catch (_) { }
                let encerrado = false, timerLimpar = null;
                const limpar = () => {
                    if (encerrado) return;
                    encerrado = true;
                    if (timerLimpar) clearTimeout(timerLimpar);
                    restauracoes.forEach((fn) => { try { fn(); } catch (_) { } });
                    try { if (badge && badge.parentNode) badge.remove(); } catch (_) { }
                    try { docAlvo.removeEventListener('keydown', aoEsc, true); } catch (_) { }
                    try { docAlvo.removeEventListener('mousedown', aoClique, true); } catch (_) { }
                    try { if (typeof window !== 'undefined' && window.__JUSGOV_LIMPAR_DESTAQUE_ATIVO__ === limpar) window.__JUSGOV_LIMPAR_DESTAQUE_ATIVO__ = null; } catch (_) { }
                };
                const aoEsc = (ev) => { if (ev && ev.key === 'Escape') limpar(); };
                const aoClique = () => limpar();
                if (badge) badge.addEventListener('click', (ev) => { ev.stopPropagation(); limpar(); });
                try {
                    docAlvo.addEventListener('keydown', aoEsc, true);
                    setTimeout(() => { if (!encerrado) docAlvo.addEventListener('mousedown', aoClique, true); }, 250);
                } catch (_) { }
                timerLimpar = setTimeout(limpar, duracaoMs);
                try { if (typeof window !== 'undefined') window.__JUSGOV_LIMPAR_DESTAQUE_ATIVO__ = limpar; } catch (_) { }
                return { ok: true, encontrado: true, qtd: lista.length };
            } catch (e) {
                return { ok: false, encontrado: false, qtd: 0, erro: String(e) };
            }
        }
        async executarAcao(operacao, args = [], raiz = null) {
            const op = String(operacao || '').trim(), a = Array.isArray(args) ? args : [], h = this.#hal();
            switch (op) {
                case 'web.exists': case 'dom.exists': return Boolean(this.#el(a[0], raiz));
                case 'web.notExists': return !this.#el(a[0], raiz);
                case 'web.isVisible': case 'dom.isVisible': return this.#visivel(this.#el(a[0], raiz));
                case 'web.isEnabled': case 'dom.isEnabled': { const el = this.#el(a[0], raiz); return Boolean(el && !el.disabled && el.getAttribute('aria-disabled') !== 'true'); }
                case 'web.click': case 'web.pointerClick': case 'web.smartClick': case 'web.clickDownload': case 'web.clickLink': case 'dom.click': return this.clicar(a[0], a[1], raiz);
                case 'web.dblclick': return this.clicar(a[0], Object.assign({}, a[1], { duplo: true }), raiz);
                case 'web.rightClick': return this.clicar(a[0], Object.assign({}, a[1], { button: 2 }), raiz);
                case 'web.check': case 'web.clickIfUnchecked': { const el = this.#el(a[0], raiz); if (!el) return false; return (el.checked || el.getAttribute('aria-checked') === 'true') ? true : this.clicar(el); }
                case 'web.clickFirstVisible': return this.clicarPrimeiroVisivel(a[0], a[1], raiz);
                case 'web.clickMatching': return this.clicarCorrespondentes(a[0], a[1], a[2], raiz);
                case 'web.clickText': return this.clicarPorTexto(a[0], a[1], a[2], raiz);
                case 'web.type': case 'web.fill': case 'web.smartFill': case 'web.setValue': case 'dom.fill': return this.digitar(a[0], a[1], a[2], raiz);
                case 'web.select': case 'web.selectOption': case 'web.smartSelect': return this.selecionarOpcao(a[0], a[1], raiz);
                case 'web.read': case 'web.getText': case 'dom.text': {
                    if (Number(a[2]) > 0) await this.aguardarElemento(a[0], Number(a[2]), { visivel: Boolean(a[3]) }, raiz);
                    if (Number(a[4]) > 0) await this.aguardarEstabilidadeDom(Number(a[4]), Math.max(1500, Number(a[2]) || 4000), a[0], raiz);
                    const el = a[3] ? this.#todos(a[0], raiz).find((e) => this.#visivel(e)) : this.#el(a[0], raiz);
                    return el ? this.#lerTextoOuAtributo(el, a[1] || 'Text') : '';
                }
                case 'web.getValue': case 'dom.value': return this.#lerTextoOuAtributo(this.#el(a[0], raiz), 'value');
                case 'web.readAll': return this.#todos(a[0], raiz).map((el) => this.#lerTextoOuAtributo(el, a[1] || 'Text'));
                case 'web.readFirstVisible': { const v = this.#todos(a[0], raiz).find((el) => this.#visivel(el)); return v ? this.#lerTextoOuAtributo(v, a[1] || 'Text') : ''; }
                case 'web.contains': case 'web.has': {
                    const lista = a[1] ? this.#todos(a[1], raiz) : (typeof document !== 'undefined' && document.body ? [document.body] : []);
                    const ag = _norm(a[0]), agSemColch = _norm(String(a[0] || '').trim().replace(/^\[|\]$/g, ''));
                    return Boolean((ag || agSemColch) && lista.some((el) => {
                        const t = _norm(this.#lerTextoOuAtributo(el, 'Text'));
                        return (ag && t.includes(ag)) || (agSemColch && t.includes(agSemColch));
                    }));
                }
                                case 'web.notContains': case 'web.notHas': {
                    const lista = a[1] ? this.#todos(a[1], raiz) : (typeof document !== 'undefined' && document.body ? [document.body] : []);
                    const ag = _norm(a[0]), agSemColch = _norm(String(a[0] || '').trim().replace(/^\[|\]$/g, ''));
                    return !Boolean((ag || agSemColch) && lista.some((el) => {
                        const t = _norm(this.#lerTextoOuAtributo(el, 'Text'));
                        return (ag && t.includes(ag)) || (agSemColch && t.includes(agSemColch));
                    }));
                }
                case 'web.hasClass': case 'web.notHasClass': {
                    const el = this.#el(a[0], raiz);
                    const clsAlvo = String(a[1] ?? '').trim().toLowerCase();
                    const modoC = String(a[2] || 'contains').toLowerCase();
                    let okC = false;
                    if (el && clsAlvo) {
                        const rawC = String((el.getAttribute && el.getAttribute('class')) || el.className || '');
                        const toks = rawC.split(/\s+/).map((x) => x.toLowerCase()).filter(Boolean);
                        if (modoC === 'equals' || modoC === 'igual' || modoC === '=') okC = toks.includes(clsAlvo);
                        else if (modoC === 'startswith' || modoC === 'comeca' || modoC === '^=') okC = toks.some((t) => t.startsWith(clsAlvo));
                        else if (modoC === 'endswith' || modoC === 'termina' || modoC === '$=') okC = toks.some((t) => t.endsWith(clsAlvo));
                        else if (modoC === 'regex' || modoC === '@=') { try { okC = new RegExp(String(a[1] ?? ''), 'i').test(rawC); } catch (_) { okC = false; } }
                        else okC = rawC.toLowerCase().includes(clsAlvo);
                    }
                    return op === 'web.notHasClass' ? !okC : okC;
                }
                case 'web.hasAttr': case 'web.notHasAttr': {
                    const el = this.#el(a[0], raiz);
                    const nomeA = String(a[1] ?? '').trim();
                    let okA = false;
                    if (el && nomeA && el.hasAttribute && el.hasAttribute(nomeA)) {
                        if (a[2] === undefined || a[2] === null || a[2] === '') okA = true;
                        else {
                            const vAt = String(el.getAttribute(nomeA) ?? ''), vAl = String(a[2]), opA = String(a[3] || '=').toLowerCase();
                            if (opA === '!=' || opA === 'notequals') okA = vAt !== vAl;
                            else if (opA === '*=' || opA === 'contains') okA = vAt.toLowerCase().includes(vAl.toLowerCase());
                            else if (opA === '!*=' || opA === 'notcontains') okA = !vAt.toLowerCase().includes(vAl.toLowerCase());
                            else if (opA === '^=' || opA === 'startswith') okA = vAt.toLowerCase().startsWith(vAl.toLowerCase());
                            else if (opA === '$=' || opA === 'endswith') okA = vAt.toLowerCase().endsWith(vAl.toLowerCase());
                            else if (opA === '@=' || opA === 'regex') { try { okA = new RegExp(vAl, 'i').test(vAt); } catch (_) { okA = false; } }
                            else okA = vAt === vAl;
                        }
                    }
                    return op === 'web.notHasAttr' ? !okA : okA;
                }
                                case 'web.hasId': case 'web.notHasId': {
                    const el = this.#el(a[0], raiz);
                    const idAlvo = String(a[1] ?? '').trim().toLowerCase();
                    const modoI = String(a[2] || 'equals').toLowerCase();
                    let okI = false;
                    if (el && idAlvo) {
                        const rawI = String(el.id || (el.getAttribute && el.getAttribute('id')) || '');
                        const iLow = rawI.toLowerCase();
                        if (modoI === 'contains' || modoI === 'contem' || modoI === '*=') okI = iLow.includes(idAlvo);
                        else if (modoI === 'startswith' || modoI === 'comeca' || modoI === '^=') okI = iLow.startsWith(idAlvo);
                        else if (modoI === 'endswith' || modoI === 'termina' || modoI === '$=') okI = iLow.endsWith(idAlvo);
                        else if (modoI === 'regex' || modoI === '@=') { try { okI = new RegExp(String(a[1] ?? ''), 'i').test(rawI); } catch (_) { okI = false; } }
                        else okI = iLow === idAlvo;
                    }
                    return op === 'web.notHasId' ? !okI : okI;
                }
                case 'web.hasText': case 'web.notHasText': {
                    const el = this.#el(a[0], raiz);
                    const txtAlvo = _norm(a[1]);
                    const modoT = String(a[2] || 'contains').toLowerCase();
                    let okT = false;
                    if (el && txtAlvo) {
                        const rawT = this.#lerTextoOuAtributo(el, 'Text');
                        const tN = _norm(rawT);
                        if (modoT === 'equals' || modoT === 'igual' || modoT === '=') okT = tN === txtAlvo;
                        else if (modoT === 'startswith' || modoT === 'comeca' || modoT === '^=') okT = tN.startsWith(txtAlvo);
                        else if (modoT === 'endswith' || modoT === 'termina' || modoT === '$=') okT = tN.endsWith(txtAlvo);
                        else if (modoT === 'regex' || modoT === '@=') { try { okT = new RegExp(String(a[1] ?? ''), 'i').test(rawT); } catch (_) { okT = false; } }
                        else okT = tN.includes(txtAlvo);
                    }
                    return op === 'web.notHasText' ? !okT : okT;
                }
                case 'web.ensureOpen': { const ind = this.#el(a[1], raiz); if (ind && this.#visivel(ind)) return true; if (!(await this.clicar(a[0], {}, raiz))) return false; return a[1] ? this.aguardarElemento(a[1], Number(a[2]) || 4000, { visivel: true }, raiz) : true; }
                case 'web.ensureClosed': { const ind = this.#el(a[1], raiz); if (!ind || !this.#visivel(ind)) return true; if (!(await this.clicar(a[0], {}, raiz))) return false; return a[1] ? this.aguardarDesaparecer(a[1], Number(a[2]) || 4000, {}, raiz) : true; }
                case 'web.inFrame': return this.executarEmIframeLocal(a[0], a[1], a[2], a[3]);
                case 'web.focus': { const el = this.#el(a[0], raiz); if (!el || typeof el.focus !== 'function') return false; try { el.focus({ preventScroll: true }); return true; } catch (_) { return false; } }
                case 'web.blur': { const el = this.#el(a[0], raiz); if (!el || typeof el.blur !== 'function') return false; try { el.blur(); return true; } catch (_) { return false; } }
                case 'web.hover': { const el = this.#el(a[0], raiz); if (!el) return false; try { el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, composed: true })); el.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true, composed: true })); return true; } catch (_) { return false; } }
                case 'web.pressKey': case 'web.key': case 'web.sendKeys': return this.pressionarTecla(a[1] || null, a[0], a[2], raiz);
                case 'web.dispatch': { const el = this.#el(a[0], raiz); if (!el) return false; try { return el.dispatchEvent(new Event(String(a[1] || 'input'), Object.assign({ bubbles: true, composed: true }, a[2] || {}))); } catch (_) { return false; } }
                case 'web.highlight': case 'dom.highlight': return this.destacarElementos(a[0], a[1], raiz);
                case 'web.scrollTo': case 'web.scrollIntoView': { const el = this.#el(a[0], raiz); if (!el || typeof el.scrollIntoView !== 'function') return false; _rolarContidoNoFrame(el, { block: 'nearest', behavior: 'instant' }); return true; }
                case 'web.locate': case 'web.shadow': { const el = this.#el(a[0], raiz); return el && h ? h.adquirirHandle(el) : null; }
                case 'web.shadowAll': return this.#todos(a[0], raiz).map((el) => (h ? h.adquirirHandle(el) : null)).filter(Boolean);
                case 'web.rect': return h ? h.obterRetanguloLocal(a[0], raiz) : null;
                case 'web.isObscured': { const el = this.#el(a[0], raiz); if (!el || typeof document === 'undefined' || typeof document.elementFromPoint !== 'function') return false; const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(hit && hit !== el && !el.contains(hit)); }
                case 'web.dataset': { const el = this.#el(a[0], raiz); if (!el || !el.dataset) return a[1] ? '' : {}; return a[1] ? String(el.dataset[a[1]] || '') : Object.assign({}, el.dataset); }
                case 'web.setDataset': { const el = this.#el(a[0], raiz); if (!el || !el.dataset || !a[1]) return false; el.dataset[String(a[1])] = String(a[2] ?? ''); return true; }
                case 'web.wait': case 'web.waitFor': case 'dom.wait': return this.aguardarElemento(a[0], a[1], a[2], raiz);
                case 'web.waitGone': case 'web.waitDisappear': case 'dom.waitGone': return this.aguardarDesaparecer(a[0], a[1], a[2], raiz);
                case 'web.waitChange': return this.aguardarMudanca(a[0], a[1] || 8000, a[2] || 'Text', raiz);
                case 'web.waitText': case 'web.waitContent': case 'dom.waitText': {
                    const agWait = _norm(a[0]), agWaitSemColch = _norm(String(a[0] || '').trim().replace(/^\[|\]$/g, ''));
                    return Boolean(await this.#observarDomAte(() => {
                        const elsW = a[1] ? this.#todos(a[1], raiz) : (typeof document !== 'undefined' && document.body ? [document.body] : []);
                        return elsW.some((elW) => {
                            const tW = _norm(this.#lerTextoOuAtributo(elW, 'Text'));
                            return (agWait && tW.includes(agWait)) || (agWaitSemColch && tW.includes(agWaitSemColch));
                        });
                    }, a[2] || 8000, { childList: true, subtree: true, characterData: true }, null, raiz));
                }
                case 'waitForElements': case 'web.waitForElements': { const ok = await this.aguardarElemento(a[0], Number(a[3]) || 8000, { visivel: Boolean(a[2]) }, raiz); if (ok && Number(a[1]) > 0) await this.aguardarEstabilidadeDom(Number(a[1]), 4000, a[0], raiz); return ok; }
                case 'waitForPageLoad': case 'web.waitForPageLoad': case 'web.waitReady': return this.aguardarProntoComBusy(Number(a[0]) || 200, Number(a[1]) || 8000, a[2] || '', raiz);
                case 'sync.domStable': { const primNum = typeof a[0] === 'number' || (typeof a[0] === 'string' && /^\d+$/.test(a[0].trim())); return primNum ? this.aguardarEstabilidadeDom(a[0], a[1], a[2], raiz) : this.aguardarEstabilidadeDom(a[1] || 250, a[2] || 8000, a[0], raiz); }
                case 'dom.waitVisible': return this.aguardarVisivel(a[0], a[1], a[2], raiz);
                case 'sync.inViewport': return this.aguardarVisivel(a[0], a[1] || 5000, Object.assign({}, a[2], { viewport: true }), raiz);
                case 'dom.metaSet': { const el = this.#el(a[0], raiz); if (!el || !a[1]) return false; let b = this.#meta.get(el); if (!b) { b = Object.create(null); this.#meta.set(el, b); } b[String(a[1])] = a[2]; return true; }
                case 'dom.metaGet': { const el = this.#el(a[0], raiz); const b = el ? this.#meta.get(el) : null; return (b && b[String(a[1])] !== undefined) ? b[String(a[1])] : ''; }
                case 'dom.metaDelete': { const el = this.#el(a[0], raiz); const b = el ? this.#meta.get(el) : null; return b ? delete b[String(a[1])] : false; }
                case 'dom.markSeen': { const el = this.#el(a[0], raiz); if (!el) return false; let s = this.#vistos.get(el); if (!s) { s = new Set(); this.#vistos.set(el, s); } s.add(String(a[1] || 'padrao')); return true; }
                case 'dom.isSeen': { const el = this.#el(a[0], raiz); const s = el ? this.#vistos.get(el) : null; return Boolean(s && s.has(String(a[1] || 'padrao'))); }
                default: if (h && typeof h[op] === 'function') return h[op].apply(h, a); return { ok: false, motivo: 'operacao_hal_nao_suportada', operacao: op };
            }
        }
    }
    return BrowserHalAcoes;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'browser_hal_acoes';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/browser-hal-acoes.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
