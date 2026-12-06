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
                bgPagina: esc ? '#0f172a' : '#f1f5f9',
                bgSuperficie: esc ? '#1e293b' : '#ffffff',
                bgElevado: esc ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.98)',
                bgInput: esc ? '#0b1120' : '#ffffff',
                fg: esc ? '#f8fafc' : '#0f172a',
                fgSecundario: esc ? '#cbd5e1' : '#475569',
                fgSuave: esc ? '#94a3b8' : '#64748b',
                borda: esc ? '#334155' : '#cbd5e1',
                bordaDestaque: esc ? '#38bdf8' : '#1a73e8',
                acento: esc ? '#38bdf8' : '#1a73e8',
                ok: '#10b981',
                alerta: '#f59e0b',
                erro: '#ef4444',
                sombra: esc ? '0 10px 28px rgba(0, 0, 0, 0.55)' : '0 8px 24px rgba(15, 23, 42, 0.16)',
                padY: comp ? '5px' : '10px',
                padX: comp ? '8px' : '14px',
                fontBase: comp ? '11.5px' : '13px'
            };
        }

        static obterCssTokensShadow(preferencia = 'auto', densidade = 'compacto') {
            const t = JusGovLibUiTema.obterTokensCss(JusGovLibUiTema.resolverTemaEfetivo(preferencia), densidade);
            return `:host { --jg-bg: ${t.bgSuperficie}; --jg-bg-elev: ${t.bgElevado}; --jg-fg: ${t.fg}; --jg-fg-muted: ${t.fgSecundario}; --jg-border: ${t.borda}; --jg-accent: ${t.acento}; --jg-ok: ${t.ok}; --jg-warn: ${t.alerta}; --jg-err: ${t.erro}; --jg-shadow: ${t.sombra}; --jg-font: ${t.fontBase}; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: var(--jg-fg); }`;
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

        static get NULL_OBJECT() {
            return Object.freeze({
                resolverTemaEfetivo: () => 'claro',
                aplicarTema: () => 'claro',
                obterTokensCss: () => ({}),
                obterCssTokensShadow: () => '',
                observarTema: () => (() => { })
            });
        }
    }

    return JusGovLibUiTema;
}));