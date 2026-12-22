/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-montador-ui.js
- Hash: 11d2e8bbf182758ad0901a7b7b61753f
- Sign: b8c34a76c55c3579dae93ca2b96606d8cf1e5c2fc93d2bc504f0b6db131bb734
- ============================================================================ */

/*
 * MÓDULO: Biblioteca Compartilhada - Montador Modular de Fragmentos HTML e Gerenciador de Addons Internos
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-montador-ui.js
 * - Classe Exportada: MontadorUI (self.JusGovMontadorUI) extends BaseModulo + helper self.JusGovAguardarMontagemUI(fn)
 * - Métodos Públicos: static obterCatalogoModulos(), obterModulosDesabilitados(), definirModuloHabilitado(id, hab), montarPaginaAtual(doc), renderizarGerenciadorModulos(doc), static aguardarMontagem(fn)
 * - Regras / Seções: ENG-00 (POO extends BaseModulo), ENG-01/02 (Isolamento Total Plug-and-Play), ARQ-14, FEAT-129
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        const exp = fabrica(raiz);
        raiz.JusGovMontadorUI = exp;
        raiz.JusGovAguardarMontagemUI = exp.aguardarMontagem;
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

    const CHAVE_MODULOS_DESABILITADOS = 'modulosDesabilitados';

    const CATALOGO_MODULOS = Object.freeze([
        Object.freeze({ id: 'mod-kernel', pasta: 'src/mod-kernel', nome: 'Núcleo do Sistema, Resiliência & Memória', icone: '🛡️', essencial: true, probe: 'src/mod-kernel/mod-kernel.js' }),
        Object.freeze({ id: 'mod-copia', pasta: 'src/mod-copia', nome: 'Seleção & Cópia Inteligente', icone: '⚡', essencial: false, probe: 'src/mod-copia/mod-copia.js' }),
        Object.freeze({ id: 'mod-colar', pasta: 'src/mod-colar', nome: 'Colagem & Formatação', icone: '📋', essencial: false, probe: 'src/mod-colar/mod-colar.js' }),
        Object.freeze({ id: 'mod-XPath', pasta: 'src/mod-XPath', nome: 'Mapeamento XPath / CSS & Inspetor', icone: '🧭', essencial: false, probe: 'src/mod-XPath/mod-xpath.js' }),
        Object.freeze({ id: 'mod-anti-ampulheta', pasta: 'src/mod-anti-ampulheta', nome: 'Estilos e Temas Personalizados', icone: '🎨', essencial: false, probe: 'src/mod/mod-estilos-temas.js' }),
        Object.freeze({ id: 'mod-input', pasta: 'src/mod-input', nome: 'Teclado, Mouse & Atalho F1', icone: '⌨️', essencial: false, probe: 'src/mod-input/mod-input.js' }),
        Object.freeze({ id: 'mod-navegador', pasta: 'src/mod-navegador', nome: 'Gerenciamento de Guias & Janelas', icone: '🗂️', essencial: false, probe: 'src/mod-navegador/mod-navegador.js' }),
        Object.freeze({ id: 'mod-produt', pasta: 'src/mod-produt', nome: 'Produtividade & Pomodoro Inteligente', icone: '⏱️', essencial: false, probe: 'src/mod-produt/mod-produt.js' }),
        Object.freeze({ id: 'mod-fullscreen', pasta: 'src/mod-fullscreen', nome: 'Modo Tela Cheia (F11 / Quiosque)', icone: '🖥️', essencial: false, probe: 'src/mod-fullscreen/options-fullscreen.js' }),
        Object.freeze({ id: 'mod-manut', pasta: 'src/mod-manut', nome: 'Privacidade & Manutenção de Cache', icone: '🧹', essencial: false, probe: 'src/mod-manut/mod-manut.js' }),
        Object.freeze({ id: 'mod-automate', pasta: 'src/mod-automate', nome: 'Automação de Tarefas por Contextos (Beta)', icone: '🤖', essencial: false, beta: true, probe: 'src/mod-automate/mod-automate.js' })
    ]);

    class MontadorUI extends Base {
        constructor() {
            super('MontadorUI');
            this._desabilitados = {};
            this._disponiveisDisco = {};
        }

        static obterCatalogoModulos() {
            return CATALOGO_MODULOS;
        }

        static montarTextoHtmlCompostoSincrono(htmlCasca, lerTextoSincFn) {
            if (typeof htmlCasca !== 'string' || htmlCasca.indexOf('data-slot-modulo') === -1 || typeof lerTextoSincFn !== 'function') {
                return htmlCasca;
            }
            let atual = htmlCasca;
            const rxSlot = /<div\s+data-slot-modulo="([^"]+)"\s+data-slot-tipo="([^"]+)"\s*><\/div>/g;
            for (let passo = 0; passo < 4; passo++) {
                const matches = Array.from(atual.matchAll(rxSlot));
                if (matches.length === 0) break;
                matches.forEach((m) => {
                    const idMod = m[1];
                    const tipo = m[2];
                    const defMod = CATALOGO_MODULOS.find((c) => c.id === idMod);
                    const arqRel = `${defMod ? defMod.pasta : ('src/' + idMod)}/${tipo}.html`;
                    let htmlFrag = '';
                    try {
                        const bruto = lerTextoSincFn(arqRel);
                        if (typeof bruto === 'string' && bruto.length > 0) {
                            htmlFrag = bruto.replace(/<meta[^>]*>/gi, '');
                        }
                    } catch (_) { htmlFrag = ''; }
                    atual = atual.split(m[0]).join(htmlFrag);
                });
            }
            return atual;
        }

        static async montarTextoHtmlComposto(htmlCasca, resolverUrlFn = null, fetchFn = null) {
            if (typeof htmlCasca !== 'string' || htmlCasca.indexOf('data-slot-modulo') === -1) return htmlCasca;
            const fnFetch = fetchFn || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
            if (!fnFetch) return htmlCasca;
            let atual = htmlCasca;
            const rxSlot = /<div\s+data-slot-modulo="([^"]+)"\s+data-slot-tipo="([^"]+)"\s*><\/div>/g;
            for (let passo = 0; passo < 4; passo++) {
                const matches = Array.from(atual.matchAll(rxSlot));
                if (matches.length === 0) break;
                const resolvidos = await Promise.all(matches.map(async (m) => {
                    const idMod = m[1];
                    const tipo = m[2];
                    const defMod = CATALOGO_MODULOS.find((c) => c.id === idMod);
                    const arqRel = `${defMod ? defMod.pasta : ('src/' + idMod)}/${tipo}.html`;
                    const urlAlvo = typeof resolverUrlFn === 'function' ? resolverUrlFn(arqRel) : ('../' + arqRel);
                    try {
                        const r = await fnFetch(urlAlvo);
                        if (!r || (!r.ok && r.status !== 0)) return { tag: m[0], html: '' };
                        const txt = await r.text();
                        const limpo = String(txt || '').replace(/<meta[^>]*>/gi, '');
                        return { tag: m[0], html: limpo };
                    } catch (_) {
                        return { tag: m[0], html: '' };
                    }
                }));
                resolvidos.forEach((item) => {
                    atual = atual.split(item.tag).join(item.html);
                });
            }
            return atual;
        }

        static aguardarMontagem(fn) {
            if (typeof fn !== 'function') return;
            const disparar = () => {
                const prom = (typeof window !== 'undefined') ? window.__JUSGOV_PROMESSA_MONTAGEM_UI__ : null;
                if (prom && typeof prom.then === 'function') {
                    prom.then(() => fn()).catch(() => fn());
                } else {
                    fn();
                }
            };
            if (typeof document !== 'undefined' && document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', disparar, { once: true });
            } else {
                disparar();
            }
        }

        _resolverUrlRecurso(caminhoRelRaiz) {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
                return chrome.runtime.getURL(caminhoRelRaiz);
            }
            return '../../' + String(caminhoRelRaiz || '').replace(/^\/+/, '');
        }

        async obterModulosDesabilitados() {
            if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.sync) {
                return this._desabilitados;
            }
            return new Promise((resolve) => {
                try {
                    chrome.storage.sync.get([CHAVE_MODULOS_DESABILITADOS], (res) => {
                        if (chrome.runtime && chrome.runtime.lastError) {
                            resolve(this._desabilitados);
                            return;
                        }
                        const obj = (res && res[CHAVE_MODULOS_DESABILITADOS] && typeof res[CHAVE_MODULOS_DESABILITADOS] === 'object')
                            ? { ...res[CHAVE_MODULOS_DESABILITADOS] }
                            : {};
                        this._desabilitados = obj;
                        resolve(obj);
                    });
                } catch (_) {
                    resolve(this._desabilitados);
                }
            });
        }

        async definirModuloHabilitado(idModulo, habilitado) {
            const defAlvo = CATALOGO_MODULOS.find((m) => m && m.id === idModulo);
            const atual = await this.obterModulosDesabilitados();
            if (habilitado || (defAlvo && defAlvo.essencial)) {
                delete atual[idModulo];
            } else {
                atual[idModulo] = true;
            }
            this._desabilitados = atual;
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
                await new Promise((resolve) => {
                    chrome.storage.sync.set({ [CHAVE_MODULOS_DESABILITADOS]: atual }, () => {
                        if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('interface_usuario', { acao: 'modulosHabilitadosAtualizados', modulosDesabilitados: atual }).catch(() => { });
                        }
                        resolve();
                    });
                });
            }
            return atual;
        }

        async _verificarExistenciaModuloDisco(mod) {
            if (!mod || !mod.probe) return false;
            if (Object.prototype.hasOwnProperty.call(this._disponiveisDisco, mod.id)) {
                return this._disponiveisDisco[mod.id];
            }
            try {
                const resp = await fetch(this._resolverUrlRecurso(mod.probe), { cache: 'no-store' });
                const existe = Boolean(resp && resp.ok);
                this._disponiveisDisco[mod.id] = existe;
                return existe;
            } catch (_) {
                this._disponiveisDisco[mod.id] = false;
                return false;
            }
        }

        async _buscarFragmentoTexto(caminhoRelRaiz) {
            try {
                const resp = await fetch(this._resolverUrlRecurso(caminhoRelRaiz), { cache: 'no-store' });
                if (!resp || !resp.ok) return null;
                return await resp.text();
            } catch (_) {
                return null;
            }
        }

        _injetarHtmlNoSlot(doc, slotEl, htmlBruto) {
            if (!doc || !slotEl || !slotEl.parentNode || typeof htmlBruto !== 'string') {
                if (slotEl && slotEl.parentNode) slotEl.parentNode.removeChild(slotEl);
                return false;
            }
            const tpl = doc.createElement('template');
            tpl.innerHTML = htmlBruto;
            // Remove tags <meta> exigidas apenas pelo validador estatico ENG-05
            const metas = tpl.content.querySelectorAll('meta');
            for (let i = 0; i < metas.length; i++) {
                if (metas[i].parentNode) metas[i].parentNode.removeChild(metas[i]);
            }
            slotEl.replaceWith(tpl.content);
            return true;
        }

        async montarPaginaAtual(docOpcional = null) {
            const doc = docOpcional || (typeof document !== 'undefined' ? document : null);
            if (!doc) return false;
            if (doc.readyState === 'loading') {
                await new Promise((r) => doc.addEventListener('DOMContentLoaded', r, { once: true }));
            }

            const desabilitados = await this.obterModulosDesabilitados();

            // Passo 1: Resolver slots HTML (inclusive slots aninhados como mod-XPath dentro de mod-copia)
            for (let passo = 0; passo < 4; passo++) {
                const slots = Array.from(doc.querySelectorAll('[data-slot-modulo]'));
                if (slots.length === 0) break;
                await Promise.all(slots.map(async (slot) => {
                    const idMod = String(slot.getAttribute('data-slot-modulo') || '').trim();
                    const tipo = String(slot.getAttribute('data-slot-tipo') || 'opcoes').trim();
                    const defMod = CATALOGO_MODULOS.find((m) => m.id === idMod);
                    const pasta = defMod ? defMod.pasta : ('src/' + idMod);

                    if (desabilitados[idMod] === true && !(defMod && defMod.essencial)) {
                        if (slot.parentNode) slot.parentNode.removeChild(slot);
                        return;
                    }
                    const arqRel = `${pasta}/${tipo}.html`;
                    const html = await this._buscarFragmentoTexto(arqRel);
                    if (html === null) {
                        if (slot.parentNode) slot.parentNode.removeChild(slot);
                        return;
                    }
                    this._disponiveisDisco[idMod] = true;
                    this._injetarHtmlNoSlot(doc, slot, html);
                }));
            }

            // Passo 2: Verificar existencia de todos os modulos no disco em paralelo
            await Promise.all(CATALOGO_MODULOS.map((m) => this._verificarExistenciaModuloDisco(m)));

            // Passo 3: Carregar sequencialmente scripts <script data-modulo-src="..."> apenas de modulos existentes e habilitados
            const scriptsMod = Array.from(doc.querySelectorAll('script[data-modulo-src]'));
            for (let i = 0; i < scriptsMod.length; i++) {
                const tagPlaceholder = scriptsMod[i];
                const idMod = String(tagPlaceholder.getAttribute('data-modulo-id') || '').trim();
                const srcRel = String(tagPlaceholder.getAttribute('data-modulo-src') || '').trim();
                const defSc = CATALOGO_MODULOS.find((m) => m && m.id === idMod);
                const desabEfet = desabilitados[idMod] === true && !(defSc && defSc.essencial);
                if (!srcRel || desabEfet || this._disponiveisDisco[idMod] === false) {
                    if (tagPlaceholder.parentNode) tagPlaceholder.parentNode.removeChild(tagPlaceholder);
                    continue;
                }
                await new Promise((resolve) => {
                    const sc = doc.createElement('script');
                    sc.src = srcRel;
                    sc.onload = () => resolve(true);
                    sc.onerror = () => resolve(false);
                    if (tagPlaceholder.parentNode) {
                        tagPlaceholder.parentNode.replaceChild(sc, tagPlaceholder);
                    } else {
                        (doc.body || doc.head || doc.documentElement).appendChild(sc);
                        resolve(true);
                    }
                });
            }

            // Ajusta elementos satelites caso um modulo esteja ausente no disco ou desabilitado (ex: botao Beta ou icone Automate no popup)
            for (let i = 0; i < CATALOGO_MODULOS.length; i++) {
                const m = CATALOGO_MODULOS[i];
                const existe = await this._verificarExistenciaModuloDisco(m);
                const ativoMod = existe && desabilitados[m.id] !== true;
                if (m.id === 'mod-automate' && !ativoMod) {
                    const icPop = doc.getElementById('btnIconeAutomateDesativado');
                    if (icPop && icPop.parentNode) icPop.parentNode.removeChild(icPop);
                    const btnBetaTab = doc.querySelector('[data-aba="abaBeta"]');
                    if (btnBetaTab) btnBetaTab.style.display = 'none';
                }
            }

            const slotGerenciador = doc.getElementById('slotGerenciadorModulos');
            if (slotGerenciador) {
                this.renderizarGerenciadorModulos(doc, slotGerenciador);
            }
            return true;
        }

        renderizarGerenciadorModulos(doc, container) {
            if (!doc || !container) return;
            container.replaceChildren();
            const details = doc.createElement('details');
            details.style.cssText = 'margin-bottom: 14px; border: 1px solid var(--borda-suave, #cbd5e1); border-radius: 8px; background: var(--fundo-cartao, #ffffff); overflow: hidden;';

            const summary = doc.createElement('summary');
            summary.style.cssText = 'padding: 9px 14px; font-size: 12.5px; font-weight: 700; color: var(--texto-principal, #0f172a); cursor: pointer; display: flex; align-items: center; justify-content: space-between; user-select: none;';
            const ativosCount = CATALOGO_MODULOS.filter((m) => this._disponiveisDisco[m.id] !== false && this._desabilitados[m.id] !== true).length;
            summary.textContent = `🧩 Módulos / Addons Internos Instalados (${ativosCount}/${CATALOGO_MODULOS.length} ativos)`;
            details.appendChild(summary);

            const grade = doc.createElement('div');
            grade.style.cssText = 'padding: 10px 14px 12px 14px; border-top: 1px solid var(--borda-suave, #e2e8f0); display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 8px;';

            CATALOGO_MODULOS.forEach((m) => {
                const noDisco = this._disponiveisDisco[m.id] !== false;
                const hab = noDisco && this._desabilitados[m.id] !== true;
                const item = doc.createElement('label');
                item.style.cssText = `display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; border-radius: 6px; border: 1px solid ${hab ? '#cbd5e1' : '#e2e8f0'}; background: ${noDisco ? '#f8fafc' : '#f1f5f9'}; opacity: ${noDisco ? '1' : '0.6'}; cursor: ${noDisco ? 'pointer' : 'not-allowed'}; font-size: 11.5px;`;

                const txt = doc.createElement('span');
                txt.style.cssText = 'color: #0f172a; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;';
                txt.textContent = `${m.icone} ${m.nome}${noDisco ? '' : ' (ausente)'}`;
                txt.title = noDisco ? `Pasta: ${m.pasta}` : `Pasta ${m.pasta} não encontrada no disco`;

                const chk = doc.createElement('input');
                chk.type = 'checkbox';
                chk.checked = m.essencial ? true : hab;
                chk.disabled = !noDisco || Boolean(m.essencial);
                if (m.essencial) txt.title = `${txt.title} (módulo essencial do núcleo)`;
                chk.addEventListener('change', async () => {
                    await this.definirModuloHabilitado(m.id, chk.checked);
                    if (typeof window !== 'undefined' && window.location && typeof window.location.reload === 'function') {
                        window.location.reload();
                    }
                });

                item.append(txt, chk);
                grade.appendChild(item);
            });

            details.appendChild(grade);
            container.appendChild(details);
        }
    }

    if (typeof window !== 'undefined' && typeof document !== 'undefined' && !window.__TESTE_HEADLESS__) {
        const temSlots = () => Boolean(document.querySelector('[data-slot-modulo], #slotGerenciadorModulos'));
        const dispararAuto = () => {
            if (!temSlots()) return null;
            const inst = new MontadorUI();
            window.__jusgovMontadorUI = inst;
            return inst.montarPaginaAtual(document);
        };
        if (document.readyState === 'loading') {
            window.__JUSGOV_PROMESSA_MONTAGEM_UI__ = new Promise((resolve) => {
                document.addEventListener('DOMContentLoaded', () => {
                    Promise.resolve(dispararAuto()).then(resolve).catch(() => resolve(false));
                }, { once: true });
            });
        } else if (temSlots()) {
            window.__JUSGOV_PROMESSA_MONTAGEM_UI__ = Promise.resolve(dispararAuto());
        }
    }

    Object.freeze(MontadorUI.prototype);
    return Object.freeze(MontadorUI);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_montador_ui";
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
            origem: "src/lib/lib-montador-ui.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
