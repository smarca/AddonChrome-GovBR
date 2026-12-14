/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/web-resilient-engine.js
- Hash: 6cd52eb7071faa8e86a2ea3827e7463c
- Sign: b9a529817a114ca24dcdf3e357394c7a3f6630eb68a6686dac2ce362d98e8b47
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/web-resilient-engine.js
 * - Exportado: self.JusGovWebAjaxGuard, self.JusGovWebResilientLocator, self.JusGovWebResilientActions
 * - Responsabilidade: Motor genérico e agnóstico de domínio (`ROOT-21`) para resiliência e unicidade Web:
 *   (1) `JusGovWebAjaxGuard`: detecta overlays/carregamentos genéricos (`[aria-busy="true"]`,
 *       `busySelectors` configuráveis vindos do `.md`, `dataset.jgAjaxBusy`) em toda a árvore de iframes
 *       e aguarda estabilização silenciosa;
 *   (2) `JusGovWebResilientLocator`: cascata multi-estratégia de 7 níveis (atributos semânticos,
 *       sufixo estável de ID/Name, `nearLabel` em `<label>`/`<td>` vizinho, texto normalizado, CSS,
 *       XPath e Role) atravessando iframes aninhados e Shadow DOM, com pontuação de unicidade,
 *       visibilidade no `ownerDocument.defaultView` (e iframe hospedeiro) e checagem `strictUnique`;
 *   (3) `JusGovWebResilientActions`: primitivas genéricas `locate`, `smartClick` (MouseEvent completo
 *       + `elementFromPoint` + espera AJAX), `smartFill` (setter nativo + `input`/`change`/`blur`),
 *       `smartSelect` e `waitReady` emitindo `DOM.actionTrace`.
 * - Referências: ROOT-00 (CWS MV3), ROOT-21 (Zero Hardcode de Domínio), ROOT-24 (0.0.0-dev), ADR-091, ARQ-122.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        const api = factory();
        root.JusGovWebAjaxGuard = api.JusGovWebAjaxGuard;
        root.JusGovWebResilientLocator = api.JusGovWebResilientLocator;
        root.JusGovWebResilientActions = api.JusGovWebResilientActions;
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* Apenas seletores W3C / frameworks web genéricos; seletores específicos de um portal devem vir do .md via `busySelectors` */
    const DEFAULT_BUSY_SELECTORS = Object.freeze([
        '[aria-busy="true"]',
        '[data-loading="true"]',
        '.cdk-overlay-backdrop',
        '.ui-widget-overlay',
        '.pace-active'
    ]);

    function cssEscapeSeguro(str) {
        if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(String(str));
        return String(str).replace(/([ !"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, '\\$1');
    }

    function normalizarBusySelectors(extras) {
        if (!extras) return DEFAULT_BUSY_SELECTORS;
        const arr = Array.isArray(extras)
            ? extras
            : String(extras).split(/[|,]/).map((s) => s.trim()).filter(Boolean);
        if (arr.length === 0) return DEFAULT_BUSY_SELECTORS;
        return Array.from(new Set(DEFAULT_BUSY_SELECTORS.concat(arr)));
    }

    class JusGovWebAjaxGuard {
        static collectAllDocuments(rootDoc = (typeof document !== 'undefined' ? document : null), acc = []) {
            if (!rootDoc) return acc;
            acc.push(rootDoc);
            const frames = rootDoc.querySelectorAll ? rootDoc.querySelectorAll('iframe, frame') : [];
            for (let i = 0; i < frames.length; i++) {
                const frame = frames[i];
                try {
                    const childDoc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
                    if (childDoc && !acc.includes(childDoc)) {
                        JusGovWebAjaxGuard.collectAllDocuments(childDoc, acc);
                    }
                } catch (_) { /* iframe cross-origin */ }
            }
            return acc;
        }

        static isElementBlocking(el, win = (typeof window !== 'undefined' ? window : null)) {
            if (!el || !el.isConnected || !win || typeof win.getComputedStyle !== 'function') return false;
            const style = win.getComputedStyle(el);
            if (!style || style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) return false;
            const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : { width: 0, height: 0 };
            return rect.width > 0 && rect.height > 0;
        }

        static isTreeBusy(rootDoc = (typeof document !== 'undefined' ? document : null), busySelectors = null) {
            const sels = normalizarBusySelectors(busySelectors);
            const docs = JusGovWebAjaxGuard.collectAllDocuments(rootDoc);
            for (let d = 0; d < docs.length; d++) {
                const doc = docs[d];
                const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
                for (let s = 0; s < sels.length; s++) {
                    let nodes = [];
                    try { nodes = doc.querySelectorAll(sels[s]); } catch (_) { nodes = []; }
                    for (let i = 0; i < nodes.length; i++) {
                        if (JusGovWebAjaxGuard.isElementBlocking(nodes[i], win)) return true;
                    }
                }
                if (doc.documentElement && doc.documentElement.dataset && doc.documentElement.dataset.jgAjaxBusy === '1') {
                    return true;
                }
            }
            return false;
        }

        static async waitUntilReady(observer = null, opcoes = {}) {
            const quietMs = Math.max(50, Number(opcoes.quietMs !== undefined ? opcoes.quietMs : 380));
            const timeout = Math.max(200, Number(opcoes.timeout || 20000));
            const signal = opcoes.signal || null;
            const rootDoc = opcoes.rootDoc || (typeof document !== 'undefined' ? document : null);
            const busySelectors = opcoes.busySelectors || null;
            const start = Date.now();
            let quietSince = null;

            while (Date.now() - start < timeout) {
                if (signal && signal.aborted) {
                    throw Object.assign(new Error('Espera de estabilização web abortada.'), { name: 'AbortError' });
                }
                const netBusy = Boolean(observer && Number(observer.activeRequests || observer._pendentesRede || 0) > 0);
                const domBusy = rootDoc ? JusGovWebAjaxGuard.isTreeBusy(rootDoc, busySelectors) : false;

                if (!netBusy && !domBusy) {
                    if (!quietSince) quietSince = Date.now();
                    if (Date.now() - quietSince >= quietMs) return true;
                } else {
                    quietSince = null;
                }
                await new Promise((r) => setTimeout(r, 75));
            }
            throw new Error(`Timeout (${timeout}ms): página permaneceu ocupada (AJAX ou overlay ativo).`);
        }
    }

    class JusGovWebResilientLocator {
        static normalizeText(str) {
            return String(str || '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();
        }

        static normalizeSpec(spec) {
            if (typeof spec === 'string') {
                const s = spec.trim();
                if (s.startsWith('xpath:')) return { xpath: s.slice(6).trim() };
                if (s.startsWith('css:')) return { css: s.slice(4).trim() };
                if (s.startsWith('text:')) return { text: s.slice(5).trim() };
                if (s.startsWith('/') || s.startsWith('(')) return { xpath: s };
                if (/^[#.\[]/.test(s)) return { css: s };
                return { text: s };
            }
            return Object.assign({}, spec || {});
        }

        static evaluateVisibility(el) {
            if (!el || !el.isConnected) return { visible: false, reason: 'desconectado' };
            const ownerWin = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
            if (!ownerWin || typeof ownerWin.getComputedStyle !== 'function') return { visible: true, reason: 'ok' };
            const style = ownerWin.getComputedStyle(el);
            if (style.display === 'none') return { visible: false, reason: 'display:none' };
            if (style.visibility === 'hidden' || style.visibility === 'collapse') return { visible: false, reason: 'visibility:hidden' };
            if (parseFloat(style.opacity) === 0) return { visible: false, reason: 'opacity:0' };
            const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : { width: 1, height: 1 };
            if (rect.width === 0 || rect.height === 0) return { visible: false, reason: 'dimensao-zero' };
            const frameEl = ownerWin.frameElement;
            if (frameEl) {
                const parentVis = JusGovWebResilientLocator.evaluateVisibility(frameEl);
                if (!parentVis.visible) return { visible: false, reason: `iframe-oculto(${parentVis.reason})` };
            }
            return { visible: true, reason: 'ok' };
        }

        static runStrategiesOnRoot(rootNode, doc, spec, framePath, addCandidate) {
            const normTxt = JusGovWebResilientLocator.normalizeText;

            /* Nível 1: Atributos semânticos explícitos */
            if (spec.text) {
                const norm = normTxt(spec.text);
                const elsAttr = rootNode.querySelectorAll('[aria-label], [title], [alt], [placeholder], [data-testid]');
                for (let i = 0; i < elsAttr.length; i++) {
                    const el = elsAttr[i];
                    const attrs = [
                        el.getAttribute('aria-label'), el.getAttribute('title'),
                        el.getAttribute('alt'), el.getAttribute('placeholder'), el.getAttribute('data-testid')
                    ].filter(Boolean);
                    for (let a = 0; a < attrs.length; a++) {
                        const aNorm = normTxt(attrs[a]);
                        if (aNorm === norm) addCandidate(el, 90, 'attr-exato', framePath);
                        else if (!spec.exactText && aNorm.includes(norm)) addCandidate(el, 55, 'attr-parcial', framePath);
                    }
                }
            }

            /* Nível 2: Sufixo estável de ID / Name (ignora prefixos dinâmicos gerados por frameworks) */
            if (spec.idSuffix) {
                try {
                    const suf = cssEscapeSeguro(spec.idSuffix);
                    rootNode.querySelectorAll(`[id$="${suf}"]`).forEach((el) => addCandidate(el, 110, 'id-suffix', framePath));
                } catch (_) { }
            }
            if (spec.nameSuffix) {
                try {
                    const sufN = cssEscapeSeguro(spec.nameSuffix);
                    rootNode.querySelectorAll(`[name$="${sufN}"]`).forEach((el) => addCandidate(el, 105, 'name-suffix', framePath));
                } catch (_) { }
            }

            /* Nível 3: Associação por <label for="..."> ou célula/container adjacente */
            if (spec.nearLabel) {
                const labelNorm = normTxt(spec.nearLabel);
                rootNode.querySelectorAll('label').forEach((lbl) => {
                    if (normTxt(lbl.textContent).includes(labelNorm)) {
                        const forId = lbl.getAttribute('for');
                        const target = forId ? doc.getElementById(forId) : lbl.querySelector('input, select, textarea');
                        if (target) addCandidate(target, 95, 'label-for', framePath);
                    }
                });
                rootNode.querySelectorAll('td, th, .propertyView, .form-group').forEach((cell) => {
                    if (normTxt(cell.textContent).includes(labelNorm)) {
                        const inside = cell.querySelector('input:not([type="hidden"]), select, textarea');
                        if (inside) addCandidate(inside, 80, 'container-input', framePath);
                        const adj = cell.nextElementSibling && cell.nextElementSibling.querySelector('input:not([type="hidden"]), select, textarea');
                        if (adj) addCandidate(adj, 85, 'td-adjacente-input', framePath);
                    }
                });
            }

            /* Nível 4: Texto visível em botões, links, inputs e abas */
            if (spec.text) {
                const targetText = normTxt(spec.text);
                const clickables = rootNode.querySelectorAll(
                    'button, a, input[type="button"], input[type="submit"], input[type="reset"], [role="button"], [role="tab"], span, div'
                );
                for (let i = 0; i < clickables.length; i++) {
                    const el = clickables[i];
                    if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
                    if (el.children && el.children.length > 6) continue;
                    const rawText = el.tagName === 'INPUT' ? el.value : el.textContent;
                    const elText = normTxt(rawText);
                    if (!elText) continue;
                    if (elText === targetText) addCandidate(el, 100, 'texto-exato', framePath);
                    else if (!spec.exactText && elText.includes(targetText)) {
                        const ratio = Math.min(1, targetText.length / Math.max(1, elText.length));
                        addCandidate(el, Math.round(40 + ratio * 40), 'texto-parcial', framePath);
                    }
                }
            }

            /* Nível 5: Seletor CSS explícito */
            if (spec.css) {
                try { rootNode.querySelectorAll(spec.css).forEach((el) => addCandidate(el, 85, 'css', framePath)); } catch (_) { }
            }

            /* Nível 6: Expressão XPath explícita */
            if (spec.xpath && typeof doc.evaluate === 'function') {
                try {
                    const ctx = (typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot) ? rootNode.host : rootNode;
                    const snap = doc.evaluate(spec.xpath, ctx, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                    for (let i = 0; i < snap.snapshotLength; i++) addCandidate(snap.snapshotItem(i), 85, 'xpath', framePath);
                } catch (_) { }
            }

            /* Nível 7: Papel semântico (Role) */
            if (spec.role) {
                const roleMap = {
                    button: 'button, input[type="button"], input[type="submit"], a.btn, [role="button"]',
                    input: 'input:not([type="hidden"]), textarea',
                    select: 'select, [role="combobox"]',
                    link: 'a[href]',
                    tab: '[role="tab"]'
                };
                const roleSel = roleMap[String(spec.role).toLowerCase()];
                if (roleSel && !spec.text && !spec.nearLabel) {
                    try { rootNode.querySelectorAll(roleSel).forEach((el) => addCandidate(el, 50, `role:${spec.role}`, framePath)); } catch (_) { }
                }
            }
        }

        static findCandidates(rawSpec, rootDoc = (typeof document !== 'undefined' ? document : null)) {
            if (!rootDoc) return [];
            const spec = JusGovWebResilientLocator.normalizeSpec(rawSpec);
            const matches = new Map();

            const addCandidate = (el, points, reason, framePath) => {
                if (!el || el.nodeType !== 1) return;
                const interactive = (el.closest && el.closest('button, a, input, select, textarea, [role="button"], [role="tab"], [onclick]')) || el;
                if (!matches.has(interactive)) {
                    matches.set(interactive, { el: interactive, score: 0, reasons: [], framePath });
                }
                const entry = matches.get(interactive);
                entry.score += points;
                entry.reasons.push(`${reason}(+${points})`);
            };

            const traverseTree = (doc, framePath) => {
                if (!doc || typeof doc.querySelectorAll !== 'function') return;
                const frameAllowed = !spec.withinFrame ||
                    framePath.some((f) => String(f).toLowerCase().includes(String(spec.withinFrame).toLowerCase()));

                if (frameAllowed) {
                    const roots = spec.withinContainer ? Array.from(doc.querySelectorAll(spec.withinContainer)) : [doc];
                    for (let r = 0; r < roots.length; r++) {
                        JusGovWebResilientLocator.runStrategiesOnRoot(roots[r], doc, spec, framePath, addCandidate);
                    }
                }

                const allEls = doc.querySelectorAll('*');
                for (let i = 0; i < allEls.length; i++) {
                    if (allEls[i].shadowRoot) {
                        JusGovWebResilientLocator.runStrategiesOnRoot(allEls[i].shadowRoot, doc, spec, framePath.concat(['shadow']), addCandidate);
                    }
                }

                const frames = doc.querySelectorAll('iframe, frame');
                for (let idx = 0; idx < frames.length; idx++) {
                    const frame = frames[idx];
                    const frameTag = frame.id || frame.name || (frame.src ? String(frame.src).split('/').pop() : '') || `iframe[${idx}]`;
                    try {
                        const childDoc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
                        if (childDoc) traverseTree(childDoc, framePath.concat([frameTag]));
                    } catch (_) { }
                }
            };

            traverseTree(rootDoc, ['top']);

            const scored = Array.from(matches.values()).map((item) => {
                const vis = JusGovWebResilientLocator.evaluateVisibility(item.el);
                if (!vis.visible) {
                    item.score -= 500;
                    item.reasons.push(`oculto:${vis.reason}(-500)`);
                } else {
                    item.score += 100;
                    item.reasons.push('visivel(+100)');
                }
                if (item.el.disabled || (item.el.getAttribute && item.el.getAttribute('aria-disabled') === 'true')) {
                    item.score -= 200;
                    item.reasons.push('desabilitado(-200)');
                }
                return Object.assign({}, item, { visible: vis.visible });
            });

            return scored.sort((a, b) => b.score - a.score);
        }

        static async resolveUnique(rawSpec, opcoes = {}) {
            const observer = opcoes.observer || null;
            const timeout = Math.max(200, Number(opcoes.timeout || 15000));
            const strictUnique = Boolean(opcoes.strictUnique);
            const index = Math.max(0, Number(opcoes.index || 0));
            const signal = opcoes.signal || null;
            const busySelectors = opcoes.busySelectors || null;
            const rootDoc = opcoes.rootDoc || (typeof document !== 'undefined' ? document : null);
            const start = Date.now();
            let lastCandidates = [];

            while (Date.now() - start < timeout) {
                if (signal && signal.aborted) throw Object.assign(new Error('Busca web abortada.'), { name: 'AbortError' });
                if (JusGovWebAjaxGuard.isTreeBusy(rootDoc, busySelectors) || (observer && Number(observer.activeRequests || observer._pendentesRede || 0) > 0)) {
                    await new Promise((r) => setTimeout(r, 90));
                    continue;
                }
                const candidates = JusGovWebResilientLocator.findCandidates(rawSpec, rootDoc);
                lastCandidates = candidates;
                const visibleCandidates = candidates.filter((c) => c.visible && c.score > 0);
                if (visibleCandidates.length > 0) {
                    if (strictUnique && visibleCandidates.length > 1) {
                        const first = visibleCandidates[0], second = visibleCandidates[1];
                        if (Math.abs(first.score - second.score) < 15) {
                            throw new Error(
                                `Ambiguidade detectada (${visibleCandidates.length} elementos equivalentes): ` +
                                `1) <${first.el.tagName}> em [${first.framePath.join('>')}] (${first.reasons.join(', ')}) vs ` +
                                `2) <${second.el.tagName}> em [${second.framePath.join('>')}] (${second.reasons.join(', ')})`
                            );
                        }
                    }
                    return visibleCandidates[index] || visibleCandidates[0];
                }
                await new Promise((r) => setTimeout(r, 110));
            }
            const hiddenCount = lastCandidates.filter((c) => !c.visible).length;
            throw new Error(`Elemento não encontrado após ${timeout}ms: ${JSON.stringify(rawSpec)}. (Candidatos ocultos ignorados: ${hiddenCount})`);
        }
    }

    class JusGovWebResilientActions {
        static get NULL_OBJECT() {
            return Object.freeze({ locate: async () => null, waitReady: async () => true, smartClick: async () => false, smartFill: async () => false, smartSelect: async () => '' });
        }
        constructor(opcoes = {}) {
            this._observer = opcoes.observer || null;
            this._bus = opcoes.bus || null;
            this._busySelectors = opcoes.busySelectors || null;
        }

        async locate(spec, opts = {}) {
            return await JusGovWebResilientLocator.resolveUnique(spec, Object.assign({ observer: this._observer, busySelectors: this._busySelectors }, opts || {}));
        }

        async waitReady(opts = {}) {
            return await JusGovWebAjaxGuard.waitUntilReady(this._observer, Object.assign({ busySelectors: this._busySelectors }, opts || {}));
        }

        async smartClick(spec, opts = {}) {
            const busAt = (opts && opts.bus) || this._bus;
            const t0 = Date.now();
            await this.waitReady(opts);
            const match = await this.locate(spec, opts);
            const el = match.el;
            if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
            const doc = el.ownerDocument || document;
            const win = doc.defaultView || window;
            const rect = el.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const topEl = typeof doc.elementFromPoint === 'function' ? doc.elementFromPoint(cx, cy) : null;
            if (topEl && !el.contains(topEl) && !topEl.contains(el)) {
                await new Promise((r) => setTimeout(r, 220));
            }
            ['mouseover', 'mousedown', 'mouseup', 'click'].forEach((evtType) => {
                el.dispatchEvent(new MouseEvent(evtType, { view: win, bubbles: true, cancelable: true, clientX: cx, clientY: cy }));
            });
            if (busAt && typeof busAt.emit === 'function') {
                busAt.emit('DOM.actionTrace', {
                    action: 'web.smartClick',
                    selector: typeof spec === 'string' ? spec : JSON.stringify(spec),
                    status: 'ok',
                    durationMs: Math.max(0, Date.now() - t0),
                    framePath: match.framePath.join(' > '),
                    score: match.score
                });
            }
            if (opts.waitAfter !== false) {
                await new Promise((r) => setTimeout(r, 120));
                await this.waitReady(opts);
            }
            return true;
        }

        async smartFill(spec, value, opts = {}) {
            const busAt = (opts && opts.bus) || this._bus;
            const t0 = Date.now();
            await this.waitReady(opts);
            const match = await this.locate(spec, opts);
            const el = match.el;
            const win = (el.ownerDocument && el.ownerDocument.defaultView) || window;
            if (typeof el.focus === 'function') el.focus();
            const proto = el.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
            const desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
            if (desc && typeof desc.set === 'function') desc.set.call(el, String(value ?? ''));
            else el.value = String(value ?? '');
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
            if (busAt && typeof busAt.emit === 'function') {
                busAt.emit('DOM.actionTrace', {
                    action: 'web.smartFill',
                    selector: typeof spec === 'string' ? spec : JSON.stringify(spec),
                    status: 'ok',
                    durationMs: Math.max(0, Date.now() - t0),
                    framePath: match.framePath.join(' > '),
                    score: match.score
                });
            }
            if (opts.waitAfter !== false) {
                await new Promise((r) => setTimeout(r, 120));
                await this.waitReady(opts);
            }
            return true;
        }

        async smartSelect(spec, optionText, opts = {}) {
            const match = await this.locate(spec, opts);
            const el = match.el;
            const normTarget = JusGovWebResilientLocator.normalizeText(optionText);
            if (el.tagName === 'SELECT') {
                const opt = Array.from(el.options || []).find((o) =>
                    JusGovWebResilientLocator.normalizeText(o.text).includes(normTarget) || o.value === optionText
                );
                if (!opt) throw new Error(`Opção "${optionText}" não encontrada no select.`);
                el.value = opt.value;
                el.dispatchEvent(new Event('change', { bubbles: true }));
                await this.waitReady(opts);
                return opt.value;
            }
            await this.smartClick(spec, Object.assign({}, opts, { waitAfter: false }));
            await this.smartClick({ text: optionText, role: 'button' }, opts);
            return optionText;
        }
    }

    return Object.freeze({ JusGovWebAjaxGuard, JusGovWebResilientLocator, JusGovWebResilientActions });
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "web_resilient_engine";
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
            origem: "src/mod-automate/runtime/web-resilient-engine.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
