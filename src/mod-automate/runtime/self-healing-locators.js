/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/self-healing-locators.js
- Hash: c4581ee70d58720d7b36e210f3e9e1d5
- Sign: 3ae5c5e8bbd41c014ede2fd0b8f859d52689406445375e3022cfc97468055e30
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/self-healing-locators.js
 * - Classe Exportada: JusGovAutomateSelfHealing (UMD/IIFE)
 * - Responsabilidade: Camada 4 - Auto-Cura Determinística de Seletores (Self-Healing Locators)
 *   baseada em acessibilidade (ARIA role/label), data-testid, atributos semânticos, CSS.escape
 *   nativo para IDs JSF/PJe com ":", desempate por checkVisibility() e registro de assinaturas.
 * - Referências: ADR-014, ARQ-27, ROOT-22, ROOT-38, ADR-206.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovAutomateSelfHealing = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PESOS_ATRIBUTOS = Object.freeze({
        dataTestId: 40, ariaLabel: 30, role: 15, name: 22, title: 18, ownText: 20, tag: 10
    });

    const NULL_SELF_HEALING = Object.freeze({
        capturarAssinaturaSemantica: () => null,
        sugerirSeletorResiliente: () => '',
        registrarAssinatura: () => false,
        tentarCurarSeletor: () => ({ elemento: null, curado: false, pontuacao: 0, seletorSugerido: '' }),
        localizarComAutoCura: () => ({ elemento: null, curado: false, pontuacao: 0, seletorSugerido: '' }),
        destruir: () => true
    });

    function _escaparIdCss(id) {
        const s = String(id || '');
        if (!s) return '';
        if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(s);
        return s.replace(/([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, '\\$1');
    }

    function _ehVisivel(el) {
        if (!el || el.nodeType !== 1 || el.isConnected === false) return false;
        if (typeof el.checkVisibility === 'function') { try { return Boolean(el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })); } catch (_) { } }
        try { const r = el.getBoundingClientRect(); return Boolean(r && (r.width > 0 || r.height > 0)); } catch (_) { return true; }
    }

    class JusGovAutomateSelfHealing {
        static get NULL_OBJECT() { return NULL_SELF_HEALING; }

        constructor(opcoes = {}) {
            this._limiarConfianca = Number(opcoes.limiarConfianca || 45);
            this._aoCurar = typeof opcoes.aoCurar === 'function' ? opcoes.aoCurar : null;
            this._assinaturasPorChave = new Map();
        }

        capturarAssinaturaSemantica(el) {
            if (!el || el.nodeType !== 1) return null;
            const textoProprio = Array.from(el.childNodes || [])
                .filter((n) => n && n.nodeType === 3)
                .map((n) => String(n.nodeValue || '').trim())
                .join(' ').trim().slice(0, 80);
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

        registrarAssinatura(chave, elOuSig) {
            const k = String(chave || '').trim();
            if (!k || !elOuSig) return false;
            const sig = (elOuSig.nodeType === 1) ? this.capturarAssinaturaSemantica(elOuSig) : elOuSig;
            if (!sig || typeof sig !== 'object') return false;
            if (this._assinaturasPorChave.size >= 500 && !this._assinaturasPorChave.has(k)) {
                const k0 = this._assinaturasPorChave.keys().next().value;
                if (k0 !== undefined) this._assinaturasPorChave.delete(k0);
            }
            this._assinaturasPorChave.set(k, sig);
            return true;
        }

        sugerirSeletorResiliente(el) {
            if (!el || el.nodeType !== 1) return '';
            const tag = String(el.tagName || '*').toLowerCase();
            const esc = (v) => String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
            /* ADR-238: Preserva o nome exato do atributo (data-testid vs data-test) para que o seletor sugerido case com o elemento */
            const attrTestId = el.getAttribute('data-testid');
            if (attrTestId) return `${tag}[data-testid="${esc(attrTestId)}"]`;
            const attrTest = el.getAttribute('data-test');
            if (attrTest) return `${tag}[data-test="${esc(attrTest)}"]`;
            const aria = el.getAttribute('aria-label');
            if (aria) return `${tag}[aria-label="${esc(aria)}"]`;
            const name = el.getAttribute('name');
            if (name) return `${tag}[name="${esc(name)}"]`;
            const title = el.getAttribute('title');
            if (title) return `${tag}[title="${esc(title)}"]`;
            if (el.id && !/\d{4,}/.test(el.id)) return `#${_escaparIdCss(el.id)}`;
            const role = el.getAttribute('role');
            if (role) return `${tag}[role="${esc(role)}"]`;
            return tag;
        }

        tentarCurarSeletor(doc, seletorPrimario, chaveOuSig = null, meta = {}) {
            const sig = (typeof chaveOuSig === 'string') ? (this._assinaturasPorChave.get(chaveOuSig) || null) : chaveOuSig;
            return this.localizarComAutoCura(doc, seletorPrimario, sig, meta);
        }

        localizarComAutoCura(doc, seletorPrimario, assinaturaEsperada = null, meta = {}) {
            if (!doc || typeof doc.querySelector !== 'function') {
                return { elemento: null, curado: false, pontuacao: 0, seletorSugerido: '' };
            }
            if (seletorPrimario) {
                try {
                    const direto = (seletorPrimario.startsWith('/') || seletorPrimario.startsWith('('))
                        ? doc.evaluate(seletorPrimario, doc, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue
                        : doc.querySelector(seletorPrimario);
                    if (direto) return { elemento: direto, curado: false, pontuacao: 100, seletorSugerido: seletorPrimario };
                } catch (_) { }
            }
            const sigEsp = (typeof assinaturaEsperada === 'string') ? (this._assinaturasPorChave.get(assinaturaEsperada) || null) : assinaturaEsperada;
            if (!sigEsp || typeof sigEsp !== 'object') return { elemento: null, curado: false, pontuacao: 0, seletorSugerido: '' };

            const tagAlvo = String(sigEsp.tag || '*').toLowerCase();
            const selBuscaSh = tagAlvo === '*' ? 'button, a, input, select, textarea, [role], [aria-label], [data-testid]' : tagAlvo;
            const WebDomSh = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
            const candidatos = (WebDomSh && typeof WebDomSh.consultarProfundo === 'function'
                ? WebDomSh.consultarProfundo(selBuscaSh, doc, { incluirShadow: true, incluirIframes: false, somentePrimeiraRaiz: false })
                : Array.from(doc.querySelectorAll(selBuscaSh))).slice(0, 280);

            let melhorEl = null, melhorNota = 0, melhorVis = false;
            const norm = (s) => String(s || '').trim().toLowerCase();
            const esp = { tag: norm(sigEsp.tag), dataTestId: norm(sigEsp.dataTestId), ariaLabel: norm(sigEsp.ariaLabel), role: norm(sigEsp.role), name: norm(sigEsp.name), title: norm(sigEsp.title), ownText: norm(sigEsp.ownText) };

            for (let i = 0; i < candidatos.length; i++) {
                const cand = candidatos[i], sig = this.capturarAssinaturaSemantica(cand);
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

                const vis = _ehVisivel(cand);
                if (nota > melhorNota || (nota === melhorNota && nota > 0 && vis && !melhorVis)) {
                    melhorNota = nota; melhorEl = cand; melhorVis = vis;
                }
            }

            if (melhorEl && melhorNota >= this._limiarConfianca) {
                const sugerido = this.sugerirSeletorResiliente(melhorEl);
                if (this._aoCurar) {
                    try { this._aoCurar({ contextoId: meta.contextoId || '', objetoId: meta.objetoId || '', seletorOriginal: seletorPrimario || '', seletorSugerido: sugerido, pontuacao: melhorNota, estrategia: 'aria_semantica' }); } catch (_) { }
                }
                return { elemento: melhorEl, curado: true, pontuacao: melhorNota, seletorSugerido: sugerido };
            }
            return { elemento: null, curado: false, pontuacao: melhorNota, seletorSugerido: '' };
        }

        destruir() {
            this._assinaturasPorChave.clear();
            this._aoCurar = null;
            return true;
        }
    }

    return JusGovAutomateSelfHealing;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'self_healing_locators';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/self-healing-locators.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
