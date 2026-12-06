/* ==========================================================================
 * ARQUIVO: src/lib/lib-ui-tema.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * BIBLIOTECA: JusGovBR Libs - Gerenciador Compartilhado de Temas e Densidade de UI
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-ui-tema.js
 * - Classe Exportada: JusGovLibUiTema (self.JusGovLibUiTema / window.JusGovLibUiTema)
 * - Métodos Públicos: resolverTemaEfetivo, aplicarTema, obterTokensCss, obterCssTokensShadow, observarTema
 * - Padrão Arquitetural: UMD + extends BaseModulo + NULL_OBJECT (ENG-00 / ARQ-17 / ROOT-NIVEL-MENOS-1)
 * ========================================================================== */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovLibUiTema = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const Base = (typeof self !== 'undefined' && typeof self.JusGovBaseModulo === 'function')
        ? self.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'LibUiTema'; } };

    class JusGovLibUiTema extends Base {
        constructor() {
            super('LibUiTema');
        }

        static resolverTemaEfetivo(preferencia = 'auto') {
            const p = String(preferencia || 'auto').trim().toLowerCase();
            if (p === 'escuro' || p === 'dark') return 'escuro';
            if (p === 'claro' || p === 'light') return 'claro';
            try {
                if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
                    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
                }
            } catch (_) { }
            return 'claro';
        }

        static aplicarTema(raizEl, preferencia = 'auto', densidade = 'normal') {
            if (!raizEl || typeof raizEl.setAttribute !== 'function') return 'claro';
            const pref = String(preferencia || 'auto').trim().toLowerCase();
            const efetivo = JusGovLibUiTema.resolverTemaEfetivo(pref);
            if (pref === 'escuro' || pref === 'claro') {
                raizEl.setAttribute('data-tema', pref);
            } else {
                raizEl.removeAttribute('data-tema');
            }
            raizEl.setAttribute('data-tema-efetivo', efetivo);
            raizEl.setAttribute('data-densidade', densidade === 'compacto' ? 'compacto' : 'normal');
            return efetivo;
        }

        static obterTokensCss(temaEfetivo = 'claro', densidade = 'compacto') {
            const esc = temaEfetivo === 'escuro';
            const comp = densidade === 'compacto';
            return {
                colorScheme: esc ? 'dark' : 'light',
                bgPagina: esc ? '#202124' : '#f8f9fa',
                bgSuperficie: esc ? '#292a2d' : '#ffffff',
                bgSubcartao: esc ? '#303134' : '#f1f3f4',
                bgHover: esc ? '#3c4043' : '#e8eaed',
                bgElevado: esc ? '#292a2d' : '#ffffff',
                bgInput: esc ? '#202124' : '#ffffff',
                fg: esc ? '#e8eaed' : '#202124',
                fgSecundario: esc ? '#9aa0a6' : '#5f6368',
                fgSuave: esc ? '#9aa0a6' : '#70757a',
                borda: esc ? '#3c4043' : '#dadce0',
                bordaDestaque: esc ? '#8ab4f8' : '#1a73e8',
                acento: esc ? '#8ab4f8' : '#1a73e8',
                acentoTexto: esc ? '#202124' : '#ffffff',
                acentoFundo: esc ? 'rgba(138, 180, 248, 0.16)' : '#e8f0fe',
                ok: esc ? '#81c995' : '#188038',
                alerta: esc ? '#fdd663' : '#f29900',
                erro: esc ? '#f28b82' : '#d93025',
                sombra: esc ? '0 8px 24px rgba(0, 0, 0, 0.55)' : '0 4px 16px rgba(60, 64, 67, 0.22)',
                padY: comp ? '4px' : '10px',
                padX: comp ? '8px' : '14px',
                fontBase: comp ? '11.5px' : '13px'
            };
        }

        static obterCssTokensShadow(preferencia = 'auto', densidade = 'compacto') {
            const t = JusGovLibUiTema.obterTokensCss(JusGovLibUiTema.resolverTemaEfetivo(preferencia), densidade);
            return `:host { color-scheme: ${t.colorScheme}; --jg-bg: ${t.bgSuperficie}; --jg-bg-elev: ${t.bgElevado}; --jg-fg: ${t.fg}; --jg-fg-muted: ${t.fgSecundario}; --jg-border: ${t.borda}; --jg-accent: ${t.acento}; --jg-ok: ${t.ok}; --jg-warn: ${t.alerta}; --jg-err: ${t.erro}; --jg-shadow: ${t.sombra}; --jg-font: ${t.fontBase}; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: var(--jg-fg); } *, *::before, *::after { scrollbar-width: thin; scrollbar-color: var(--jg-border) transparent; } ::-webkit-scrollbar { width: 5px; height: 5px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: var(--jg-border); border-radius: 999px; } ::-webkit-scrollbar-thumb:hover { background: var(--jg-fg-muted); } ::-webkit-scrollbar-button { display: none !important; width: 0 !important; height: 0 !important; } ::-webkit-scrollbar-corner { background: transparent; }`;
        }

        static observarTema(raizEl, preferencia = 'auto', densidade = 'normal', cb = null) {
            JusGovLibUiTema.aplicarTema(raizEl, preferencia, densidade);
            if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => { };
            const mq = window.matchMedia('(prefers-color-scheme: dark)');
            const aoMudar = () => {
                const ef = JusGovLibUiTema.aplicarTema(raizEl, preferencia, densidade);
                if (typeof cb === 'function') cb(ef);
            };
            try { mq.addEventListener('change', aoMudar); } catch (_) { }
            return () => { try { mq.removeEventListener('change', aoMudar); } catch (_) { } };
        }

        static traduzirEstiloInlineStudio(estilos) {
            if (!estilos || typeof estilos !== 'object') return estilos;
            const mapa = {
                '#020617': 'var(--st-bg-deep)',
                '#060b16': 'var(--st-bg-deep)',
                '#070d19': 'var(--st-bg-deep)',
                '#0b1120': 'var(--st-bg-deep)',
                '#0f172a': 'var(--st-bg-card)',
                '#1e293b': 'var(--st-bg-sub)',
                '#334155': 'var(--st-border)',
                '#475569': 'var(--st-border-strong)',
                '#f8fafc': 'var(--st-fg)',
                '#e2e8f0': 'var(--st-fg-soft)',
                '#cbd5e1': 'var(--st-fg-soft)',
                '#94a3b8': 'var(--st-fg-muted)',
                '#64748b': 'var(--st-fg-dim)',
                '#38bdf8': 'var(--st-cyan)',
                '#60a5fa': 'var(--st-blue)',
                '#34d399': 'var(--st-green)',
                '#6ee7b7': 'var(--st-green-soft)',
                '#fbbf24': 'var(--st-amber)',
                '#fde68a': 'var(--st-amber)',
                '#fca5a5': 'var(--st-red-soft)',
                '#c084fc': 'var(--st-purple)'
            };
            const propsCor = {
                background: 1, backgroundColor: 1, color: 1,
                border: 1, borderColor: 1, borderTop: 1, borderBottom: 1,
                borderLeft: 1, borderRight: 1, outline: 1
            };
            const out = Object.assign({}, estilos);
            const chaves = Object.keys(out);
            for (let i = 0; i < chaves.length; i++) {
                const k = chaves[i];
                if (!propsCor[k]) continue;
                const v = out[k];
                if (typeof v === 'string' && v.includes('#')) {
                    out[k] = v.replace(/#[0-9a-f]{6}\b/gi, (m) => mapa[m.toLowerCase()] || m);
                }
            }
            return out;
        }

        static get NULL_OBJECT() {
            return Object.freeze({
                resolverTemaEfetivo: () => 'claro',
                aplicarTema: () => 'claro',
                obterTokensCss: () => ({}),
                obterCssTokensShadow: () => '',
                observarTema: () => (() => { }),
                traduzirEstiloInlineStudio: (e) => e
            });
        }
    }

    return JusGovLibUiTema;
}));