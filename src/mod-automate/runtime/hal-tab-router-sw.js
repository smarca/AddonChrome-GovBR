/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/hal-tab-router-sw.js
- Hash: 03580e5beaa6ecbcdaf34c0c5a89f850
- Sign: c1713cf18cb52b51f317e115bced670253c0bb46cfbe2456a57461dd08ae7751
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/hal-tab-router-sw.js
 * - Classe Exportada: HalTabRouterSw (self.JusGovHalTabRouterSw) extends BaseModulo
 * - Responsabilidade: Roteador exclusivo de abas/janelas no Service Worker para HAL_TAB_EXEC
 *   (38 primitivas tab.*, window.* e waitForWindow sobre chrome.tabs + delegação DOM via HAL_EXEC_FRAME).
 * - Referências: ARQ-142, ADR-181 (Onda 1 / Parte 1.3a), ENG-00, ENG-03, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        if (root && typeof root.JusGovHalTabRouterSw === 'function') return;
        root.JusGovHalTabRouterSw = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const BasePai = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'HalTabRouterSw'; } inicializar() { return true; } destruir() { return true; } };

    const NULL_TAB_ROUTER = Object.freeze({
        tratarMensagemTab: async () => ({ ok: false, erro: 'hal_tab_router_indisponivel' })
    });

    class HalTabRouterSw extends BasePai {
        #deps;
        constructor(deps = {}) { super('HalTabRouterSw'); this.#deps = (deps && typeof deps === 'object') ? deps : {}; }
        static get NULL_OBJECT() { return NULL_TAB_ROUTER; }

        #api(nome) { const fn = this.#deps && this.#deps[nome]; return typeof fn === 'function' ? fn() : fn; }
        #depFn(nome) { const fn = this.#deps && this.#deps[nome]; return typeof fn === 'function' ? fn : null; }
        #chrome() { return this.#api('obterChrome') || (typeof chrome !== 'undefined' ? chrome : null); }

        #resolverTabBase(msg, sender) {
            if (msg.tabOrigemId && Number(msg.tabOrigemId) > 0) return Number(msg.tabOrigemId);
            if (msg.tabAlvoId && Number(msg.tabAlvoId) > 0) return Number(msg.tabAlvoId);
            const sessoes = this.#api('obterSessoes');
            if (msg.sessaoId && sessoes && sessoes.has(msg.sessaoId)) {
                const s = sessoes.get(msg.sessaoId);
                const t = Number((s && (s.tabOrigemId || s.tabMestreId)) || 0);
                if (t > 0) return t;
            }
            return Number((sender && sender.tab && sender.tab.id) || 0);
        }

        #urlCasa(url, padrao) {
            if (!padrao) return true;
            const u = String(url || ''), p = String(padrao || '').trim();
            if (!p || p === '*') return true;
            if (BasePai && typeof BasePai.testarUrlNativo === 'function') return BasePai.testarUrlNativo(u, p);
            return u.toLowerCase().includes(p.replace(/\*/g, '').toLowerCase());
        }

        #filtrarAbas(abas, opts = {}, tabBase = 0) {
            const p = opts || {}, descFn = this.#deps && this.#deps.obterDescendentes;
            const descSet = new Set((typeof descFn === 'function' && tabBase > 0) ? (descFn(tabBase) || []).map((d) => Number(d.tabId || d)) : []);
            const rotas = Array.isArray(p.rotas) ? p.rotas.filter(Boolean) : [];
            return (abas || []).filter((a) => {
                if (!a || !a.id) return false;
                if (p.tabId && Number(p.tabId) > 0) return a.id === Number(p.tabId);
                if (p.apenasFilhas && tabBase > 0 && a.id !== tabBase && a.openerTabId !== tabBase && !descSet.has(a.id)) return false;
                const u = String(a.url || a.pendingUrl || '');
                if (p.padraoUrl && !this.#urlCasa(u, p.padraoUrl)) return false;
                if (rotas.length > 0 && !rotas.some((r) => this.#urlCasa(u, r))) return false;
                if (p.titulo && !String(a.title || '').toLowerCase().includes(String(p.titulo).toLowerCase())) return false;
                return true;
            });
        }

        #aguardarEventoAba(ch, tipoEv, predicado, timeoutMs) {
            return new Promise((resolve) => {
                let fim = false;
                const evObj = ch && ch.tabs && ch.tabs[tipoEv];
                if (!evObj || typeof evObj.addListener !== 'function') { resolve(null); return; }
                const done = (val) => { if (fim) return; fim = true; clearTimeout(tm); try { evObj.removeListener(onEv); } catch (_) { } resolve(val); };
                const onEv = (...a) => { try { const r = predicado(...a); if (r) done(r); } catch (_) { } };
                evObj.addListener(onEv);
                const tm = setTimeout(() => done(null), Math.max(100, Number(timeoutMs) || 10000));
            });
        }

        async #execDomAba(tabId, operacao, args, sender, subtela) {
            const fnHal = this.#deps && this.#deps.executarHalFrame;
            if (typeof fnHal !== 'function') return { ok: false, erro: 'hal_frame_indisponivel' };
            return await fnHal({ acao: 'HAL_EXEC_FRAME', tabId, operacao, args, subtela }, sender);
        }

        async tratarMensagemTab(msg = {}, sender = null) {
            const hidratar = this.#depFn('garantirHidratacao');
            if (typeof hidratar === 'function') { try { await hidratar(); } catch (_) { } }
            const ch = this.#chrome();
            if (!ch || !ch.tabs) return { ok: false, erro: 'chrome_tabs_indisponivel' };

            const op = String(msg.operacao || '').trim();
            const p = (msg.params && typeof msg.params === 'object') ? msg.params : msg;
            const tabBase = this.#resolverTabBase(msg, sender);

            if (op === 'tab.open') {
                const url = String(p.url || 'about:blank').trim();
                const tab = await ch.tabs.create({ url, active: Boolean(p.ativa) });
                const tid = (tab && tab.id) || 0;
                const esp = Number(p.aguardarCargaMs || 0);
                if (tid && esp > 0 && tab.status !== 'complete') {
                    await this.#aguardarEventoAba(ch, 'onUpdated', (idU, inf) => (idU === tid && inf && inf.status === 'complete') ? true : null, esp);
                }
                return { ok: Boolean(tid), resultado: tid, tabId: tid };
            }

            if (op === 'tab.close' || op === 'window.close') {
                const todas = await ch.tabs.query({});
                const alvos = this.#filtrarAbas(todas, Object.assign({}, p, { apenasFilhas: p.apenasFilhas !== false }), tabBase).filter((a) => a.id !== tabBase);
                let fechadas = 0;
                for (let i = 0; i < alvos.length; i++) {
                    try { await ch.tabs.remove(alvos[i].id); fechadas++; } catch (_) { }
                }
                return { ok: true, resultado: fechadas, fechadas };
            }

            if (op === 'tab.focus' || op === 'tab.switchPrevious') {
                const todas = await ch.tabs.query(op === 'tab.switchPrevious' ? { currentWindow: true } : {});
                let alvo = null;
                if (op === 'tab.switchPrevious' && todas.length > 1) {
                    const idx = todas.findIndex((a) => a && a.active);
                    alvo = todas[idx > 0 ? idx - 1 : todas.length - 1];
                } else {
                    alvo = this.#filtrarAbas(todas, p, tabBase)[0] || null;
                }
                if (!alvo || !alvo.id) return { ok: true, resultado: false };
                await ch.tabs.update(alvo.id, { active: true });
                if (alvo.windowId && ch.windows && typeof ch.windows.update === 'function') { try { await ch.windows.update(alvo.windowId, { focused: true }); } catch (_) { } }
                return { ok: true, resultado: true, tabId: alvo.id, url: alvo.url || '' };
            }

            if (op === 'tab.waitClose') {
                const todas = await ch.tabs.query({});
                const alvos = new Set(this.#filtrarAbas(todas, p, tabBase).map((a) => a.id));
                if (alvos.size === 0) return { ok: true, resultado: true, jaEstavaFechada: true };
                const ok = await this.#aguardarEventoAba(ch, 'onRemoved', (tidRm) => { alvos.delete(tidRm); return alvos.size === 0 ? true : null; }, p.timeoutMs || 30000);
                return { ok: true, resultado: Boolean(ok) };
            }

            if (op === 'tab.waitFocus') {
                const atv = (await ch.tabs.query({ active: true, currentWindow: true }))[0];
                if (atv && (!p.padraoUrl || this.#urlCasa(atv.url, p.padraoUrl))) return { ok: true, resultado: true, tabId: atv.id };
                const hit = await this.#aguardarEventoAba(ch, 'onActivated', (inf) => (inf && inf.tabId) ? inf.tabId : null, p.timeoutMs || 60000);
                return { ok: true, resultado: Boolean(hit), tabId: hit || 0 };
            }

            if (op === 'waitForWindow') {
                const filtro = p.filtro || p.padraoUrl || '';
                const ex = this.#filtrarAbas(await ch.tabs.query({}), { padraoUrl: filtro }, 0)[0];
                if (ex) return { ok: true, resultado: true, tabId: ex.id };
                const hit = await this.#aguardarEventoAba(ch, 'onUpdated', (tid, inf, tab) => (tab && this.#urlCasa(tab.url || tab.pendingUrl, filtro)) ? tid : null, p.timeoutMs || 15000);
                return { ok: true, resultado: Boolean(hit), tabId: hit || 0 };
            }

            /* Avalia todas as abas candidatas e aguarda carga completa quando solicitado ou quando a aba esta em carregamento */
            let todas = await ch.tabs.query({});
            let cands = this.#filtrarAbas(todas, p, tabBase);
            let cand = cands[0] || null;
            const waitTabMs = Number(p.aguardarCargaMs || 0);
            const tInicioTab = Date.now();
            const precisaAguardarCarga = (op === 'tab.verify' || op === 'window.verify' || op === 'tab.read' || op === 'tab.readAll')
                && ((waitTabMs > 0 && (!cand || cand.status !== 'complete' || !cand.url || cand.url === 'about:blank'))
                    || (cand && (cand.status === 'loading' || cand.url === 'about:blank') && waitTabMs >= 0));
            if (precisaAguardarCarga) {
                const msEsp = waitTabMs > 0 ? waitTabMs : 3500;
                const hitW = await this.#aguardarEventoAba(ch, 'onUpdated', (tid, inf, tab) => (inf && inf.status === 'complete' && tab && tab.url && tab.url !== 'about:blank' && this.#filtrarAbas([tab], p, tabBase).length > 0) ? tab : null, msEsp);
                todas = await ch.tabs.query({});
                cands = this.#filtrarAbas(todas, p, tabBase);
                cand = hitW || cands[cands.length - 1] || cands[0] || null;
            }
            if (op === 'tab.exists' || op === 'window.exists') return { ok: true, resultado: Boolean(cand), tabId: cand ? cand.id : 0 };
            if (op === 'tab.isBlank' || op === 'window.isBlank') {
                const blank = Boolean(cand && (!cand.url || cand.url === 'about:blank'));
                return { ok: true, resultado: Boolean(cand && blank), tabId: cand ? cand.id : 0 };
            }
            if (op === 'tab.title' || op === 'tab.url' || op === 'tab.status' || op === 'tab.prop') {
                const prop = op === 'tab.prop' ? String(p.prop || 'url').toLowerCase() : op.split('.')[1];
                const val = cand ? String(cand[prop] || '') : '';
                return { ok: true, resultado: val, tabId: cand ? cand.id : 0 };
            }
            if (op === 'tab.waitLoaded' || op === 'tab.waitReady' || op === 'window.waitLoaded') {
                if (cand && cand.status === 'complete' && (p.exigirNaoBranco === false || (cand.url && cand.url !== 'about:blank'))) {
                    return { ok: true, resultado: true, tabId: cand.id };
                }
                const hit = await this.#aguardarEventoAba(ch, 'onUpdated', (tid, inf, tab) => {
                    if (!inf || inf.status !== 'complete' || !tab) return null;
                    if (cand && tid !== cand.id) return null;
                    if (!cand && !this.#urlCasa(tab.url, p.padraoUrl)) return null;
                    if (p.exigirNaoBranco !== false && (!tab.url || tab.url === 'about:blank')) return null;
                    return tid;
                }, p.timeoutMs || 12000);
                return { ok: true, resultado: Boolean(hit), tabId: hit || 0 };
            }
            if (op === 'tab.waitChanged') {
                if (!cand) return { ok: true, resultado: { ok: false, changed: false, url: '', title: '', status: 'missing' } };
                const prop = String(p.prop || 'any').toLowerCase(), u0 = cand.url || '', t0 = cand.title || '', s0 = cand.status || '';
                const tabEv = await this.#aguardarEventoAba(ch, 'onUpdated', (tid, inf, tab) => {
                    if (tid !== cand.id || !tab) return null;
                    if (prop === 'url' && tab.url !== u0) return tab;
                    if ((prop === 'title' || prop === 'titulo') && tab.title !== t0) return tab;
                    if (prop === 'status' && tab.status !== s0) return tab;
                    if (prop === 'any' && (tab.url !== u0 || tab.title !== t0 || tab.status !== s0)) return tab;
                    return null;
                }, p.timeoutMs || 10000);
                const fTab = tabEv || cand;
                return { ok: true, resultado: { ok: Boolean(tabEv), changed: Boolean(tabEv), url: fTab.url || '', title: fTab.title || '', status: fTab.status || '' } };
            }

            if (!cand) return { ok: true, resultado: (op === 'tab.read' || op === 'tab.readObject') ? '' : (op === 'tab.readAll' ? [] : { ok: false, exists: false }) };

            if (op === 'tab.read' || op === 'tab.readObject' || op === 'tab.readAll') {
                const rDom = await this.#execDomAba(cand.id, op === 'tab.readAll' ? 'web.readAll' : 'web.read', [p.objetoVerificar || p.objeto, p.atributo || 'Text'], sender, p.subtela);
                let outR = (rDom && rDom.ok) ? rDom.resultado : (op === 'tab.readAll' ? [] : '');
                const rxR = String(p.regexExtrair || p.regex || '');
                if (op !== 'tab.readAll' && rxR && typeof outR === 'string') { try { const mR = outR.match(new RegExp(rxR, 'i')); outR = mR ? String(mR[1] !== undefined ? mR[1] : mR[0]) : ''; } catch (_) { } }
                return { ok: true, resultado: outR, tabId: cand.id };
            }
            if (op === 'tab.hasObject' || op === 'window.hasObject' || op === 'tab.waitObject' || op === 'window.waitObject') {
                const opDom = op.includes('wait') ? 'web.wait' : 'web.exists';
                const rDom = await this.#execDomAba(cand.id, opDom, [p.objetoVerificar || p.objeto, p.timeoutMs || 10000], sender, p.subtela);
                return { ok: true, resultado: Boolean(rDom && rDom.ok && rDom.resultado), tabId: cand.id };
            }
            if (op === 'tab.searchText') {
                const rDom = await this.#execDomAba(cand.id, 'web.contains', [String(p.textoProcurar || ''), p.objetoVerificar || 'body'], sender, p.subtela);
                const okTxt = Boolean(rDom && rDom.ok && rDom.resultado);
                return { ok: true, resultado: { ok: okTxt, matched: okTxt, url: cand.url || '', title: cand.title || '' }, tabId: cand.id };
            }
            if (op === 'tab.state' || op === 'window.state' || op === 'tab.verify' || op === 'window.verify' || op === 'tab.check' || op === 'tab.action') {
                const rxEff = String(p.regexExtrair || p.regex || '');
                const modoCmp = String(p.modoMatch || p.mode || p.modo || 'contains').toLowerCase();
                const espCmp = String(p.textoEsperado || p.expected || '').trim().toLowerCase();
                const avaliarAba = async (abaAlvo, esperarObjMs = 0) => {
                    let hasObjA = false, txtA = '';
                    if (p.objetoVerificar) {
                        if (esperarObjMs > 0) {
                            const rW = await this.#execDomAba(abaAlvo.id, 'web.wait', [p.objetoVerificar, esperarObjMs], sender, p.subtela);
                            hasObjA = Boolean(rW && rW.ok && rW.resultado);
                        } else {
                            const rE = await this.#execDomAba(abaAlvo.id, 'web.exists', [p.objetoVerificar], sender, p.subtela);
                            hasObjA = Boolean(rE && rE.ok && rE.resultado);
                        }
                        if (hasObjA) {
                            const rL = await this.#execDomAba(abaAlvo.id, 'web.read', [p.objetoVerificar, 'Text'], sender, p.subtela);
                            txtA = String((rL && rL.resultado) || '');
                        }
                    }
                    let txtExt = txtA;
                    if (rxEff) { try { const mRx = txtA.match(new RegExp(rxEff, 'i')); txtExt = mRx ? String(mRx[1] !== undefined ? mRx[1] : mRx[0]) : ''; } catch (_) { } }
                    const valCmp = txtExt.trim().toLowerCase();
                    const mat = modoCmp === 'always' ? true : (!espCmp ? Boolean(!rxEff || txtExt !== '') : ((modoCmp === 'equal' || modoCmp === 'igual') ? valCmp === espCmp : ((modoCmp === 'notequal' || modoCmp === 'diferente') ? valCmp !== espCmp : (modoCmp === 'notcontains' ? !valCmp.includes(espCmp) : valCmp.includes(espCmp)))));
                    const isBlankA = !abaAlvo.url || abaAlvo.url === 'about:blank';
                    const loadedA = abaAlvo.status === 'complete';
                    const openingA = Boolean(!loadedA && isBlankA);
                    const loadingA = Boolean(!loadedA && !isBlankA);
                    const mismatchA = Boolean(espCmp && hasObjA && !mat);
                    const okA = Boolean(loadedA && !isBlankA && (!p.objetoVerificar || hasObjA) && mat);
                    const phaseA = okA ? 'ready' : (mismatchA ? 'error' : (openingA ? 'opening' : (loadingA ? 'loading' : (isBlankA ? 'blank' : 'loaded'))));
                    return { aba: abaAlvo, ok: okA, opened: true, opening: openingA, loading: loadingA, loaded: loadedA, phase: phaseA, hasObject: hasObjA, matched: mat, mismatch: mismatchA, isBlank: isBlankA, extractedText: txtExt };
                };

                /* tab.action itera sobre TODAS as abas correspondentes e aguarda o AJAX concluir antes de fechar a aba */
                if (op === 'tab.action') {
                    const ac = String(p.acaoNaAba || 'clickAndClose').toLowerCase();
                    const listaAbas = (Array.isArray(cands) && cands.length > 0) ? cands : [cand];
                    let ultimaAv = null, qtdAcoes = 0;
                    for (let idxA = 0; idxA < listaAbas.length; idxA++) {
                        const ab = listaAbas[idxA];
                        const av = await avaliarAba(ab, 0);
                        ultimaAv = av;
                        if (p.executarAcao !== false && av.matched) {
                            let clicou = false;
                            if (p.objetoAcao && (ac.includes('clicar') || ac.includes('click'))) {
                                const rExAc = await this.#execDomAba(ab.id, 'web.exists', [p.objetoAcao], sender, p.subtela);
                                if (rExAc && rExAc.ok && rExAc.resultado) {
                                    const rClk = await this.#execDomAba(ab.id, 'web.click', [p.objetoAcao], sender, p.subtela);
                                    clicou = Boolean(rClk && rClk.ok && rClk.resultado);
                                    /* Aguarda o banner/botao desaparecer (confirmacao do AJAX JSF/RichFaces) antes de fechar a aba */
                                    if (clicou && (ac.includes('fechar') || ac.includes('close'))) {
                                        await this.#execDomAba(ab.id, 'web.waitGone', [p.objetoAcao, 3500], sender, p.subtela);
                                        await new Promise((r) => setTimeout(r, 350));
                                    }
                                }
                            }
                            if (p.objetoAcao && (ac.includes('preencher') || ac.includes('fill'))) {
                                await this.#execDomAba(ab.id, 'web.fill', [p.objetoAcao, p.textoPreencher || ''], sender, p.subtela);
                            }
                            if ((ac.includes('fechar') || ac.includes('close')) && ab.id !== tabBase) {
                                try { await ch.tabs.remove(ab.id); } catch (_) { }
                            }
                            qtdAcoes++;
                        }
                    }
                    const refAv = ultimaAv || { aba: cand, ok: false, hasObject: false, matched: false, mismatch: false, isBlank: false, loaded: true, extractedText: '' };
                    return { ok: true, resultado: { ok: qtdAcoes > 0 || refAv.ok, exists: true, opened: true, loaded: refAv.loaded, isBlank: refAv.isBlank, hasObject: refAv.hasObject, matched: qtdAcoes > 0 || refAv.matched, mismatch: refAv.mismatch, extractedText: refAv.extractedText, count: qtdAcoes, url: refAv.aba.url || '', title: refAv.aba.title || '' }, tabId: refAv.aba.id };
                }

                /* tab.verify / tab.check / tab.state: avalia todas as abas candidatas e aguarda o objeto DOM montar antes de falhar */
                const listaVer = (Array.isArray(cands) && cands.length > 0) ? cands : [cand];
                const restanteMs = Math.max(0, (waitTabMs > 0 ? waitTabMs : 2500) - (Date.now() - tInicioTab));
                let melhorAv = null;
                for (let iv = listaVer.length - 1; iv >= 0; iv--) {
                    const abV = listaVer[iv];
                    const espDom = (op === 'tab.verify' || op === 'window.verify') && abV.status === 'complete' && abV.url && abV.url !== 'about:blank' ? Math.min(3500, Math.max(600, restanteMs)) : 0;
                    const avV = await avaliarAba(abV, espDom);
                    if (avV.ok) { melhorAv = avV; break; }
                    if (!melhorAv || (avV.hasObject && !melhorAv.hasObject)) melhorAv = avV;
                }
                const avF = melhorAv || await avaliarAba(cand, 0);
                if (op === 'tab.check') return { ok: true, resultado: Boolean(avF.aba && (!p.objetoVerificar || avF.hasObject) && avF.matched), tabId: avF.aba.id };
                return { ok: true, resultado: { ok: avF.ok, exists: true, opened: true, loaded: avF.loaded, isBlank: avF.isBlank, hasObject: avF.hasObject, matched: avF.matched, mismatch: avF.mismatch, extractedText: avF.extractedText, url: avF.aba.url || '', title: avF.aba.title || '' }, tabId: avF.aba.id };
            }
            if (op === 'tab.watch' || op === 'tab.bind' || op === 'tab.on') {
                return { ok: true, resultado: Boolean(cand), tabId: cand.id };
            }
            return { ok: false, erro: 'operacao_tab_desconhecida', operacao: op };
        }
    }

    return HalTabRouterSw;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'hal_tab_router_sw';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/hal-tab-router-sw.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));