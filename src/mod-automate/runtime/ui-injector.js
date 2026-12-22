/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/ui-injector.js
- Hash: 3f4fb8c8ef4d2fff5c6cf100ff0bb740
- Sign: 0bd3b2dcd9c885199e3e5f1363680d3cc136daabcb84334fc7ff5e7e1b17289e
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/ui-injector.js
 * - Classe Exportada: UiInjector (self.JusGovUiInjector / self.JusGovInstanciaUiInjector) extends BaseModulo
 * - Responsabilidade: Modificação in-place 0ms orientada a eventos em páginas/SPAs usando exclusivamente
 *   APIs nativas modernas do Chromium 159+: Closed Shadow DOM (via lib-ui-componentes.js), Constructable
 *   Stylesheets (adoptedStyleSheets), Popover API (popover="auto"/"manual"), CSS Anchor Positioning
 *   (anchor-name / position-anchor), Invoker Commands (commandfor / command), Element.prototype.moveBefore(),
 *   WeakSet anti-duplicação em ui.enhanceEach e MutationObserver resiliente a re-render SPA em ui.mount.
 * - Segurança (ROOT-00 / ENG-07): Zero innerHTML com dados dinâmicos (construção 100% via DOM API segura
 *   e sanitização de atributos/tags bloqueando script, iframe, atributos on* e protocolo javascript:).
 * - Referências: ARQ-142, ADR-181 (Onda 2 / Parte 2.1), ADR-185, ROOT-00, ENG-00, ENG-03, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        /* ENG-03: Guarda de idempotência preservando registros de montagem e WeakSet em re-injeções */
        if (root && typeof root.JusGovUiInjector === 'function') return;
        const Cls = factory(root);
        root.JusGovUiInjector = Cls;
        if (typeof document !== 'undefined' && !root.JusGovInstanciaUiInjector) {
            try { root.JusGovInstanciaUiInjector = new Cls(); } catch (_) { }
        }
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const BasePai = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'UiInjector'; } inicializar() { return true; } destruir() { return true; } };

    const TAGS_PERMITIDAS = new Set([
        'div', 'span', 'button', 'a', 'label', 'input', 'select', 'option', 'textarea',
        'p', 'strong', 'em', 'small', 'code', 'pre', 'ul', 'ol', 'li', 'hr', 'br',
        'h1', 'h2', 'h3', 'h4', 'section', 'header', 'footer', 'nav', 'article', 'dialog'
    ]);
    const ATTRS_BLOQUEADOS = /^(?:on[a-z]+|srcdoc|formaction)$/i;
    const RX_PROTO_PERIGOSO = /^\s*(?:javascript|vbscript|data\s*:\s*text\/html):/i;

    const NULL_UI_INJECTOR = Object.freeze({
        montar: () => ({ ok: false, motivo: 'ui_injector_indisponivel' }),
        desmontar: () => false,
        aprimorarCada: () => ({ ok: false, processados: 0 }),
        pararAprimoramento: () => false,
        exibirPopover: () => ({ ok: false, motivo: 'ui_injector_indisponivel' }),
        fecharPopover: () => false,
        moverAntesDe: () => false,
        limparTudo: () => 0,
        executarAcaoUi: async () => ({ ok: false, motivo: 'ui_injector_indisponivel' })
    });

    /* Classe UiInjector: motor 0ms de modificação in-place nativo (Shadow DOM, Popover, Anchor, Invoker, moveBefore) */
    class UiInjector extends BasePai {
        #montagens = new Map(); #aprimoramentos = new Map(); #popovers = new Map(); #sombrasPorHost = new WeakMap(); #seqId = 0; #vidaCtrl = null;
        constructor() { super('UiInjector'); if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && typeof AbortController === 'function') { this.#vidaCtrl = new AbortController(); window.addEventListener('pagehide', () => this.destruir(), { once: true, signal: this.#vidaCtrl.signal }); } }

        static get NULL_OBJECT() { return NULL_UI_INJECTOR; }

        /* Resolve Driver BrowserHAL ativo para seletores compostos, Shadow DOM e handles */
        #obterHal() {
            if (!root) return null;
            if (root.JusGovInstanciaBrowserHal) return root.JusGovInstanciaBrowserHal;
            if (typeof root.JusGovBrowserHalDriver === 'function') {
                root.JusGovInstanciaBrowserHal = new root.JusGovBrowserHalDriver();
                return root.JusGovInstanciaBrowserHal;
            }
            return null;
        }

        /* Resolve primeiro elemento via BrowserHAL ou querySelector nativo */
        #resolverEl(alvo, raiz = null) {
            if (!alvo) return null;
            if (typeof alvo === 'object' && alvo.nodeType === 1) return alvo.isConnected ? alvo : null;
            const hal = this.#obterHal();
            if (hal && typeof hal.resolverElemento === 'function') return hal.resolverElemento(alvo, raiz);
            const doc = raiz || (typeof document !== 'undefined' ? document : null);
            if (typeof alvo === 'string' && doc && typeof doc.querySelector === 'function') {
                try { return doc.querySelector(alvo); } catch (_) { return null; }
            }
            return null;
        }

        /* Resolve todos os elementos correspondentes via BrowserHAL ou querySelectorAll nativo */
        #resolverTodos(alvo, raiz = null) {
            if (!alvo) return [];
            if (typeof alvo === 'object' && alvo.nodeType === 1) return alvo.isConnected ? [alvo] : [];
            const hal = this.#obterHal();
            if (hal && typeof hal.localizarTodos === 'function') return hal.localizarTodos(alvo, raiz) || [];
            const doc = raiz || (typeof document !== 'undefined' ? document : null);
            if (typeof alvo === 'string' && doc && typeof doc.querySelectorAll === 'function') {
                try { return Array.from(doc.querySelectorAll(alvo)); } catch (_) { return []; }
            }
            return [];
        }

        /* Constrói nó DOM seguro (zero innerHTML não sanitizado - ROOT-00 / ENG-07) com suporte a Invoker Commands */
        #criarNoSeguro(spec, docRef) {
            const doc = docRef || (typeof document !== 'undefined' ? document : null);
            if (!doc) return null;
            if (typeof spec === 'string' || typeof spec === 'number') {
                const sp = doc.createElement('span');
                sp.textContent = String(spec);
                return sp;
            }
            if (!spec || typeof spec !== 'object') return doc.createElement('div');
            const tagBruta = String(spec.tag || 'div').trim().toLowerCase();
            const tag = TAGS_PERMITIDAS.has(tagBruta) ? tagBruta : 'div';
            const el = doc.createElement(tag);
            if (spec.id) el.id = String(spec.id).replace(/[^A-Za-z0-9_:-]/g, '');
            if (spec.classe || spec.className) el.className = String(spec.classe || spec.className);
            if (spec.texto !== undefined || spec.text !== undefined) {
                el.textContent = String(spec.texto !== undefined ? spec.texto : spec.text);
            }
            if (spec.titulo || spec.title) el.title = String(spec.titulo || spec.title);
            /* Invoker Commands nativos Chromium 159+ (commandfor / command) sem listener manual */
            if (spec.commandfor) el.setAttribute('commandfor', String(spec.commandfor));
            if (spec.command) el.setAttribute('command', String(spec.command));
            if (spec.popovertarget) el.setAttribute('popovertarget', String(spec.popovertarget));
            if (spec.popovertargetaction) el.setAttribute('popovertargetaction', String(spec.popovertargetaction));
            if (spec.atributos && typeof spec.atributos === 'object') {
                Object.keys(spec.atributos).forEach((k) => {
                    const kn = String(k || '').trim();
                    const v = String(spec.atributos[k] ?? '');
                    if (!kn || ATTRS_BLOQUEADOS.test(kn) || RX_PROTO_PERIGOSO.test(v)) return;
                    try { el.setAttribute(kn, v); } catch (_) { }
                });
            }
            if (spec.estilo && typeof spec.estilo === 'object') this.#aplicarEstiloSeguro(el, spec.estilo);
            if (spec.dataset && typeof spec.dataset === 'object') {
                Object.keys(spec.dataset).forEach((dk) => {
                    try { el.dataset[dk] = String(spec.dataset[dk] ?? ''); } catch (_) { }
                });
            }
            if (Array.isArray(spec.filhos || spec.children)) {
                (spec.filhos || spec.children).forEach((f) => {
                    const noF = this.#criarNoSeguro(f, doc);
                    if (noF) el.appendChild(noF);
                });
            }
            /* Despacho opcional de ação Marca/evento via CustomEvent ao clicar */
            if (spec.aoClicarEvento || spec.acaoEvento) {
                const nmEv = String(spec.aoClicarEvento || spec.acaoEvento);
                el.addEventListener('click', (ev) => {
                    try {
                        if (spec.impedirPadrao) ev.preventDefault();
                        if (spec.pararPropagacao) ev.stopPropagation();
                        const detalhe = { acao: 'HAL_BINDINGS_UPDATE', evento: nmEv, valor: spec.valorEvento !== undefined ? spec.valorEvento : (el.textContent || ''), ts: Date.now() };
                        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            const envRt = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                            envRt('ui_injector', detalhe, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                        }
                    } catch (_) { }
                });
            }
            return el;
        }

        /* Aplica estilos inline seguros suportando camelCase, kebab-case e custom properties (--*) */
        #aplicarEstiloSeguro(el, mapa) {
            if (!el || !el.style || !mapa || typeof mapa !== 'object') return;
            Object.keys(mapa).forEach((p) => {
                const v = String(mapa[p] ?? '');
                if (!p || /(?:javascript|vbscript)\s*:|expression\s*\(/i.test(v)) return;
                try { if (p.includes('-')) el.style.setProperty(p, v); else el.style[p] = v; } catch (_) { }
            });
        }

        /* Aplica folha CSS via Constructable Stylesheets (adoptedStyleSheets) com cache por ShadowRoot */
        #aplicarCssShadow(shadow, cssTexto) {
            if (!shadow || !cssTexto) return;
            try {
                if (typeof CSSStyleSheet === 'function' && Array.isArray(shadow.adoptedStyleSheets)) {
                    if (!shadow.__jgUiSheet) shadow.__jgUiSheet = new CSSStyleSheet();
                    shadow.__jgUiSheet.replaceSync(String(cssTexto));
                    if (!shadow.adoptedStyleSheets.includes(shadow.__jgUiSheet)) {
                        shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, shadow.__jgUiSheet];
                    }
                    return;
                }
            } catch (_) { }
            let st = shadow.querySelector('style[data-jg-ui-style="1"]');
            if (!st && shadow.ownerDocument) {
                st = shadow.ownerDocument.createElement('style');
                st.setAttribute('data-jg-ui-style', '1');
                shadow.appendChild(st);
            }
            if (st) st.textContent = String(cssTexto);
        }

        /* ui.mount: monta componente isolado em Shadow DOM (fechado) ancorado ao alvo e resiliente a re-render SPA */
        montar(chaveBruta, alvo, spec = {}, opcoes = {}) {
            if (typeof document === 'undefined') return { ok: false, motivo: 'sem_dom' };
            const chave = String(chaveBruta || `ui_${++this.#seqId}`).trim();
            const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            const pos = String(opts.posicao || opts.position || 'append').toLowerCase();
            const modoShadow = opts.shadow === false ? false : (opts.mode || 'closed');
            const cssExtra = String(opts.css || (spec && spec.css) || '');
            const idHost = `jusgov-ui-mount-${chave.replace(/[^A-Za-z0-9_-]/g, '_')}`;

            const aplicarMontagem = () => {
                const paiAlvo = alvo ? this.#resolverEl(alvo) : (document.documentElement || document.body);
                if (!paiAlvo) return false;
                let host = document.getElementById(idHost);
                if (host && host.isConnected) {
                    if (pos === 'before' && host.nextSibling === paiAlvo) return true;
                    if (pos === 'after' && host.previousSibling === paiAlvo) return true;
                    if ((pos === 'append' || pos === 'prepend') && host.parentNode === paiAlvo) return true;
                }
                if (!host) {
                    host = document.createElement('div');
                    host.id = idHost;
                    host.setAttribute('data-jusgov-ignore', 'true');
                    host.setAttribute('data-jg-ui-mount', chave);
                    if (opts.display) host.style.display = String(opts.display);
                }
                let container = host;
                let shAtivo = null;
                if (modoShadow) {
                    shAtivo = this.#sombrasPorHost.get(host) || host.shadowRoot || null;
                    if (!shAtivo) {
                        try { shAtivo = host.attachShadow({ mode: modoShadow === 'open' ? 'open' : 'closed' }); }
                        catch (_) {
                            const novoH = document.createElement('div');
                            novoH.id = idHost; novoH.setAttribute('data-jusgov-ignore', 'true'); novoH.setAttribute('data-jg-ui-mount', chave);
                            if (opts.display) novoH.style.display = String(opts.display);
                            if (host.parentNode) host.parentNode.removeChild(host);
                            host = novoH;
                            shAtivo = host.attachShadow({ mode: modoShadow === 'open' ? 'open' : 'closed' });
                        }
                        this.#sombrasPorHost.set(host, shAtivo);
                    }
                    container = shAtivo;
                }
                const noCont = this.#criarNoSeguro(spec, document);
                if (noCont) container.replaceChildren(noCont);
                if (shAtivo && cssExtra) this.#aplicarCssShadow(shAtivo, cssExtra);
                if (pos === 'before' && paiAlvo.parentNode && paiAlvo.parentNode.nodeType === 1) paiAlvo.parentNode.insertBefore(host, paiAlvo);
                else if (pos === 'after' && paiAlvo.parentNode && paiAlvo.parentNode.nodeType === 1) paiAlvo.parentNode.insertBefore(host, paiAlvo.nextSibling);
                else if (pos === 'prepend') paiAlvo.insertBefore(host, paiAlvo.firstChild);
                else paiAlvo.appendChild(host);
                return true;
            };

            this.desmontar(chave);
            const montado = aplicarMontagem();
            if (!montado && alvo && opts.aguardarAusente !== true) {
                return { ok: false, chave, idHost, montado: false, motivo: 'alvo_nao_encontrado' };
            }
            let obs = null;
            if (opts.persistirSpa !== false && typeof MutationObserver === 'function' && document.documentElement) {
                let agendado = false;
                obs = new MutationObserver(() => {
                    if (agendado) return;
                    const hAt = document.getElementById(idHost);
                    if (hAt && hAt.isConnected) return;
                    agendado = true;
                    queueMicrotask(() => {
                        agendado = false;
                        if (this.#montagens.has(chave)) aplicarMontagem();
                    });
                });
                obs.observe(document.documentElement, { childList: true, subtree: true });
            }
            this.#montagens.set(chave, { idHost, obs });
            return { ok: montado || Boolean(obs), chave, idHost, montado };
        }

        /* ui.unmount: remove componente montado e desconecta MutationObserver SPA */
        desmontar(chaveBruta) {
            const chave = String(chaveBruta || '').trim();
            const reg = this.#montagens.get(chave);
            if (!reg) return false;
            try { if (reg.obs) reg.obs.disconnect(); } catch (_) { }
            try { const h = (typeof document !== 'undefined') ? document.getElementById(reg.idHost) : null; if (h && h.parentNode) h.parentNode.removeChild(h); } catch (_) { }
            this.#montagens.delete(chave);
            return true;
        }

        /* ui.enhanceEach: aprimora cada item correspondente 1 única vez (WeakSet) e reage a novos itens SPA */
        aprimorarCada(chaveBruta, seletorAlvo, spec = {}, opcoes = {}) {
            if (typeof document === 'undefined' || !seletorAlvo) return { ok: false, processados: 0 };
            const chave = String(chaveBruta || `enh_${++this.#seqId}`).trim();
            const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            const vistos = new WeakSet();
            const pos = String(opts.posicao || opts.position || 'append').toLowerCase();
            let totalProc = 0;

            const processarExistentes = () => {
                const itens = this.#resolverTodos(seletorAlvo);
                let novos = 0;
                for (let i = 0; i < itens.length; i++) {
                    const el = itens[i];
                    if (!el || vistos.has(el)) continue;
                    vistos.add(el);
                    if (opts.adicionarClasse) String(opts.adicionarClasse).split(/\s+/).filter(Boolean).forEach((c) => el.classList.add(c));
                    if (opts.estilo && typeof opts.estilo === 'object') this.#aplicarEstiloSeguro(el, opts.estilo);
                    if (spec && typeof spec === 'object' && Object.keys(spec).length > 0) {
                        const no = this.#criarNoSeguro(spec, document);
                        if (no) {
                            no.setAttribute('data-jusgov-ignore', 'true'); no.setAttribute('data-jg-ui-enh', chave);
                            if (pos === 'prepend') el.insertBefore(no, el.firstChild);
                            else if (pos === 'before' && el.parentNode && el.parentNode.nodeType === 1) el.parentNode.insertBefore(no, el);
                            else if (pos === 'after' && el.parentNode && el.parentNode.nodeType === 1) el.parentNode.insertBefore(no, el.nextSibling);
                            else el.appendChild(no);
                        }
                    }
                    novos++;
                    totalProc++;
                }
                return novos;
            };

            this.pararAprimoramento(chave);
            processarExistentes();
            if (totalProc === 0 && opts.aguardarAusente !== true) {
                return { ok: false, chave, processados: 0, motivo: 'nenhum_item_encontrado' };
            }
            let obs = null;
            if (opts.observarNovos !== false && typeof MutationObserver === 'function' && document.documentElement) {
                let pend = false;
                obs = new MutationObserver(() => {
                    if (pend) return;
                    pend = true;
                    queueMicrotask(() => {
                        pend = false;
                        if (this.#aprimoramentos.has(chave)) processarExistentes();
                    });
                });
                obs.observe(document.documentElement, { childList: true, subtree: true });
            }
            this.#aprimoramentos.set(chave, { obs, vistos });
            return { ok: true, chave, processados: totalProc };
        }

        /* ui.unenhance: encerra observação de ui.enhanceEach e remove nós inseridos pela chave */
        pararAprimoramento(chaveBruta) {
            const chave = String(chaveBruta || '').trim();
            const reg = this.#aprimoramentos.get(chave);
            if (!reg) return false;
            try { if (reg.obs) reg.obs.disconnect(); } catch (_) { }
            try { if (typeof document !== 'undefined') { const chEsc = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(chave) : chave.replace(/["\\]/g, '\\$&'); document.querySelectorAll(`[data-jg-ui-enh="${chEsc}"]`).forEach((n) => n.remove()); } } catch (_) { }
            this.#aprimoramentos.delete(chave);
            return true;
        }

        /* ui.popover: Top-Layer nativo (Popover API + CSS Anchor Positioning + Invoker Commands + lib-ui-componentes) */
        exibirPopover(chaveBruta, ancoraAlvo, spec = {}, opcoes = {}) {
            if (typeof document === 'undefined') return { ok: false, motivo: 'sem_dom' };
            const chave = String(chaveBruta || `pop_${++this.#seqId}`).trim();
            const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            const elAncora = ancoraAlvo ? this.#resolverEl(ancoraAlvo) : null;
            const idPop = `jusgov-ui-popover-${chave.replace(/[^A-Za-z0-9_-]/g, '_')}`;
            const nomeAnchor = `--jg-anchor-${chave.replace(/[^A-Za-z0-9_-]/g, '_')}`;

            /* Reusa JusGovLibUiComponentes (Top-Layer raiz HTML) quando não ancorado por CSS Anchor no documento */
            const uiComp = root && root.JusGovLibUiComponentes;
            this.fecharPopover(chave);

            let popEl = null;
            const usarAnchorNativo = Boolean(elAncora && typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('anchor-name', '--a'));
            if (usarAnchorNativo) {
                elAncora.style.setProperty('anchor-name', nomeAnchor);
                popEl = document.createElement('div');
                popEl.id = idPop;
                popEl.setAttribute('data-jusgov-ignore', 'true');
                popEl.setAttribute('popover', opts.autoFechar === false ? 'manual' : 'auto');
                popEl.style.cssText = `position:fixed;position-anchor:${nomeAnchor};top:anchor(bottom);left:anchor(left);margin:4px 0 0 0;padding:8px 10px;border-radius:8px;border:1px solid var(--borda-padrao,#dadce0);background:var(--fundo-cartao,#ffffff);color:var(--texto-principal,#202124);box-shadow:0 8px 24px rgba(0,0,0,0.22);color-scheme:light dark;max-width:360px;font:12px/1.35 system-ui,sans-serif;`;
                const cont = this.#criarNoSeguro(spec, document);
                if (cont) popEl.appendChild(cont);
                if (opts.vincularInvoker !== false && /^(BUTTON|INPUT)$/i.test(elAncora.tagName || '')) {
                    elAncora.setAttribute('commandfor', idPop);
                    elAncora.setAttribute('command', 'toggle-popover');
                }
                (document.documentElement || document.body).appendChild(popEl);
                try { if (typeof popEl.showPopover === 'function') popEl.showPopover(); } catch (_) { }
            } else if (uiComp && typeof uiComp.criarHostTopLayer === 'function') {
                const topObj = uiComp.criarHostTopLayer({ id: idPop, doc: document, mode: 'closed', cssExtra: String(opts.css || '') });
                if (!topObj || !topObj.shadow) return { ok: false, motivo: 'falha_top_layer' };
                const card = document.createElement('div');
                card.style.cssText = 'position:fixed;pointer-events:auto;padding:8px 10px;border-radius:8px;border:1px solid var(--borda-padrao,#dadce0);background:var(--fundo-cartao,#ffffff);color:var(--texto-principal,#202124);box-shadow:0 8px 24px rgba(0,0,0,0.22);max-width:360px;font:12px/1.35 system-ui,sans-serif;';
                if (elAncora && typeof elAncora.getBoundingClientRect === 'function') {
                    const r = elAncora.getBoundingClientRect();
                    card.style.left = `${Math.max(8, Math.round(r.left))}px`;
                    card.style.top = `${Math.max(8, Math.round(r.bottom + 4))}px`;
                } else {
                    card.style.left = '16px';
                    card.style.top = '16px';
                }
                const cont = this.#criarNoSeguro(spec, document);
                if (cont) card.appendChild(cont);
                topObj.shadow.replaceChildren(card);
                try { if (topObj.host && typeof topObj.host.showPopover === 'function') topObj.host.showPopover(); } catch (_) { }
                popEl = topObj.host;
            }
            if (!popEl) return { ok: false, motivo: 'popover_indisponivel' };
            const invokerVinculado = Boolean(usarAnchorNativo && opts.vincularInvoker !== false && /^(BUTTON|INPUT)$/i.test((elAncora && elAncora.tagName) || ''));
            this.#popovers.set(chave, { el: popEl, idPop, ancora: elAncora, nomeAnchor, usaAnchorNativo: usarAnchorNativo, invokerVinculado });
            if (!invokerVinculado && opts.autoFechar !== false && typeof popEl.addEventListener === 'function') {
                popEl.addEventListener('toggle', (ev) => { if (ev && ev.newState === 'closed') this.fecharPopover(chave); });
            }
            return { ok: true, chave, idPop, usaAnchorNativo: usarAnchorNativo };
        }

        /* ui.closePopover: fecha e remove popover nativo pela chave restaurando estado da ancora */
        fecharPopover(chaveBruta) {
            const chave = String(chaveBruta || '').trim();
            const reg = this.#popovers.get(chave);
            if (!reg) return false;
            try { if (reg.el && typeof reg.el.hidePopover === 'function') reg.el.hidePopover(); } catch (_) { }
            try { if (reg.el && reg.el.parentNode) reg.el.parentNode.removeChild(reg.el); } catch (_) { }
            try {
                if (reg.ancora && reg.usaAnchorNativo) {
                    if (reg.ancora.style && reg.ancora.style.getPropertyValue('anchor-name') === reg.nomeAnchor) reg.ancora.style.removeProperty('anchor-name');
                    if (reg.invokerVinculado && reg.ancora.getAttribute('commandfor') === reg.idPop) { reg.ancora.removeAttribute('commandfor'); reg.ancora.removeAttribute('command'); }
                }
            } catch (_) { }
            this.#popovers.delete(chave);
            return true;
        }

        /* ui.moveBefore: move nó preservando estado (foco/iframe/video/seleção) via Element.prototype.moveBefore() nativo */
        moverAntesDe(alvo, novoPaiAlvo, referenciaFilho = null) {
            const el = this.#resolverEl(alvo);
            const pai = this.#resolverEl(novoPaiAlvo);
            if (!el || !pai) return false;
            const ref = referenciaFilho ? this.#resolverEl(referenciaFilho, pai) : null;
            try { if (typeof pai.moveBefore === 'function') pai.moveBefore(el, ref || null); else pai.insertBefore(el, ref || null); return true; } catch (_) { return false; }
        }

        /* Limpa todas as montagens, aprimoramentos e popovers ativos deste frame */
        limparTudo() {
            let qtd = 0;
            [...this.#montagens.keys()].forEach((k) => { if (this.desmontar(k)) qtd++; });
            [...this.#aprimoramentos.keys()].forEach((k) => { if (this.pararAprimoramento(k)) qtd++; });
            [...this.#popovers.keys()].forEach((k) => { if (this.fecharPopover(k)) qtd++; });
            return qtd;
        }

        /* Despachante unificado para HAL_LOCAL_EXEC (ui.*) */
        async executarAcaoUi(operacao, args = []) {
            const op = String(operacao || '').trim();
            const a = Array.isArray(args) ? args : [];
            if (op === 'ui.mount') return this.montar(a[0], a[1], a[2], a[3]);
            if (op === 'ui.unmount') return this.desmontar(a[0]);
            if (op === 'ui.enhanceEach') return this.aprimorarCada(a[0], a[1], a[2], a[3]);
            if (op === 'ui.unenhance') return this.pararAprimoramento(a[0]);
            if (op === 'ui.popover') return this.exibirPopover(a[0], a[1], a[2], a[3]);
            if (op === 'ui.closePopover') return this.fecharPopover(a[0]);
            if (op === 'ui.moveBefore') return this.moverAntesDe(a[0], a[1], a[2]);
            if (op === 'ui.clearAll') return this.limparTudo();
            return { ok: false, motivo: 'operacao_ui_desconhecida', operacao: op };
        }

        destruir() { try { if (this.#vidaCtrl) { this.#vidaCtrl.abort(); this.#vidaCtrl = null; } } catch (_) { } this.limparTudo(); return super.destruir ? super.destruir() : true; }
    }

    return UiInjector;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'ui_injector';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/ui-injector.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
