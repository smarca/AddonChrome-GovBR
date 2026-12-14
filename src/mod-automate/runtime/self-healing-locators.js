/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/self-healing-locators.js
- Hash: aecd6eedf35dbfff13c8484b10a365e0
- Sign: 4fa4da211b0f6c0afe5cb7028179f87f3ee808d8362b436282e69a83900b6fc9
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/self-healing-locators.js
 * - Classe Exportada: JusGovAutomateSelfHealing (UMD/IIFE)
 * - Responsabilidade: Camada 4 — Auto-Cura Determinística de Seletores (Self-Healing
 *   Locators) baseada em acessibilidade (ARIA role/label), data-testid, atributos
 *   semânticos estáveis e texto próprio. Recupera falhas de seletores frágeis após
 *   atualizações de portais (ex.: PJe/Angular) e sugere seletor resiliente ao Monitor/Studio.
 * - Referências: ADR-014, ARQ-27.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateSelfHealing = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PESOS_ATRIBUTOS = Object.freeze({
        dataTestId: 40,
        ariaLabel: 30,
        role: 15,
        name: 22,
        title: 18,
        ownText: 20,
        tag: 10
    });

    /**
     * Localizador resiliente com pontuação semântica determinística (zero IA externa).
     */
    class JusGovAutomateSelfHealing {
        static get NULL_OBJECT() { return Object.freeze({ tentarCurarSeletor: () => null, registrarAssinatura: () => false }); }
        constructor(opcoes = {}) {
            this._limiarConfianca = Number(opcoes.limiarConfianca || 45);
            this._aoCurar = typeof opcoes.aoCurar === 'function' ? opcoes.aoCurar : null;
        }

        /**
         * Captura impressão digital semântica leve de um elemento saudável para futura auto-cura.
         */
        capturarAssinaturaSemantica(el) {
            if (!el || el.nodeType !== 1) return null;
            const textoProprio = Array.from(el.childNodes || [])
                .filter((n) => n && n.nodeType === 3)
                .map((n) => String(n.nodeValue || '').trim())
                .join(' ')
                .trim()
                .slice(0, 80);
            return {
                tag: String(el.tagName || '').toLowerCase(),
                dataTestId: el.getAttribute('data-testid') || el.getAttribute('data-test') || '',
                ariaLabel: el.getAttribute('aria-label') || '',
                role: el.getAttribute('role') || '',
                name: el.getAttribute('name') || '',
                title: el.getAttribute('title') || '',
                ownText: textoProprio || String(el.textContent || '').trim().slice(0, 80)
            };
        }

        /**
         * Gera seletor CSS resiliente priorizando atributos de acessibilidade e teste estáveis.
         */
        sugerirSeletorResiliente(el) {
            if (!el || el.nodeType !== 1) return '';
            const tag = String(el.tagName || '*').toLowerCase();
            const esc = (v) => String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
            const testId = el.getAttribute('data-testid') || el.getAttribute('data-test');
            if (testId) return `${tag}[data-testid="${esc(testId)}"]`;
            const aria = el.getAttribute('aria-label');
            if (aria) return `${tag}[aria-label="${esc(aria)}"]`;
            const name = el.getAttribute('name');
            if (name) return `${tag}[name="${esc(name)}"]`;
            const title = el.getAttribute('title');
            if (title) return `${tag}[title="${esc(title)}"]`;
            if (el.id && !/\d{4,}/.test(el.id)) return `#${el.id}`;
            const role = el.getAttribute('role');
            if (role) return `${tag}[role="${esc(role)}"]`;
            return tag;
        }

        /**
         * Resolve um objeto DOM tentando primeiro o seletor primário; em caso de falha, aciona
         * busca semântica ponderada no documento e reporta o seletor degradado para atualização.
         */
        localizarComAutoCura(doc, seletorPrimario, assinaturaEsperada = null, meta = {}) {
            if (!doc || typeof doc.querySelector !== 'function') {
                return { elemento: null, curado: false, pontuacao: 0, seletorSugerido: '' };
            }

            /* 1) Caminho rápido: seletor primário válido */
            if (seletorPrimario) {
                try {
                    const direto = (seletorPrimario.startsWith('/') || seletorPrimario.startsWith('('))
                        ? doc.evaluate(seletorPrimario, doc, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue
                        : doc.querySelector(seletorPrimario);
                    if (direto) {
                        return { elemento: direto, curado: false, pontuacao: 100, seletorSugerido: seletorPrimario };
                    }
                } catch (_) { }
            }

            /* 2) Fallback de Auto-Cura Semântica (ARIA + data-testid + texto próprio) */
            if (!assinaturaEsperada || typeof assinaturaEsperada !== 'object') {
                return { elemento: null, curado: false, pontuacao: 0, seletorSugerido: '' };
            }

            const tagAlvo = String(assinaturaEsperada.tag || '*').toLowerCase();
            const selBuscaSh = tagAlvo === '*' ? 'button, a, input, select, textarea, [role], [aria-label], [data-testid]' : tagAlvo;
            const WebDomSh = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
            const candidatos = (WebDomSh && typeof WebDomSh.consultarProfundo === 'function'
                ? WebDomSh.consultarProfundo(selBuscaSh, doc, { incluirShadow: true, incluirIframes: false, somentePrimeiraRaiz: false })
                : Array.from(doc.querySelectorAll(selBuscaSh))).slice(0, 280);
            let melhorEl = null;
            let melhorNota = 0;

            const norm = (s) => String(s || '').trim().toLowerCase();
            const esp = {
                tag: norm(assinaturaEsperada.tag),
                dataTestId: norm(assinaturaEsperada.dataTestId),
                ariaLabel: norm(assinaturaEsperada.ariaLabel),
                role: norm(assinaturaEsperada.role),
                name: norm(assinaturaEsperada.name),
                title: norm(assinaturaEsperada.title),
                ownText: norm(assinaturaEsperada.ownText)
            };

            for (let i = 0; i < candidatos.length; i++) {
                const cand = candidatos[i];
                const sig = this.capturarAssinaturaSemantica(cand);
                if (!sig) continue;
                let nota = 0;
                if (esp.tag && norm(sig.tag) === esp.tag) nota += PESOS_ATRIBUTOS.tag;
                if (esp.dataTestId && norm(sig.dataTestId) === esp.dataTestId) nota += PESOS_ATRIBUTOS.dataTestId;
                if (esp.ariaLabel && norm(sig.ariaLabel) === esp.ariaLabel) nota += PESOS_ATRIBUTOS.ariaLabel;
                if (esp.role && norm(sig.role) === esp.role) nota += PESOS_ATRIBUTOS.role;
                if (esp.name && norm(sig.name) === esp.name) nota += PESOS_ATRIBUTOS.name;
                if (esp.title && norm(sig.title) === esp.title) nota += PESOS_ATRIBUTOS.title;
                if (esp.ownText && norm(sig.ownText) === esp.ownText) nota += PESOS_ATRIBUTOS.ownText;
                else if (esp.ownText && norm(sig.ownText).includes(esp.ownText)) nota += Math.round(PESOS_ATRIBUTOS.ownText * 0.6);

                if (nota > melhorNota) {
                    melhorNota = nota;
                    melhorEl = cand;
                }
            }

            if (melhorEl && melhorNota >= this._limiarConfianca) {
                const sugerido = this.sugerirSeletorResiliente(melhorEl);
                const payloadAlerta = {
                    contextoId: meta.contextoId || '',
                    objetoId: meta.objetoId || '',
                    seletorOriginal: seletorPrimario || '',
                    seletorSugerido: sugerido,
                    pontuacao: melhorNota,
                    estrategia: 'aria_semantica'
                };
                if (this._aoCurar) {
                    try { this._aoCurar(payloadAlerta); } catch (_) { }
                }
                return { elemento: melhorEl, curado: true, pontuacao: melhorNota, seletorSugerido: sugerido };
            }

            return { elemento: null, curado: false, pontuacao: melhorNota, seletorSugerido: '' };
        }
    }

    return JusGovAutomateSelfHealing;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "self_healing_locators";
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
            origem: "src/mod-automate/runtime/self-healing-locators.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
