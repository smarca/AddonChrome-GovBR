/* ==========================================================================
 * ARQUIVO: src/lib/lib-ui-componentes.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * BIBLIOTECA: JusGovBR Libs - Fábrica Compartilhada de Overlays, Posicionamento e Arraste
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-ui-componentes.js
 * - Classe Exportada: JusGovLibUiComponentes (self.JusGovLibUiComponentes / window.JusGovLibUiComponentes)
 * - Métodos Públicos: criarHostTopLayer, posicionarCentroEvitandoCursor, habilitarArraste
 * - Padrão Arquitetural: UMD + extends BaseModulo + NULL_OBJECT (ENG-00 / ARQ-17 / ROOT-NIVEL-MENOS-1)
 * ========================================================================== */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovLibUiComponentes = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const Base = (typeof self !== 'undefined' && typeof self.JusGovBaseModulo === 'function')
        ? self.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'LibUiComponentes'; } };

    class JusGovLibUiComponentes extends Base {
        constructor() {
            super('LibUiComponentes');
        }

        static criarHostTopLayer(opcoes = {}) {
            const doc = opcoes.doc || (typeof document !== 'undefined' ? document : null);
            if (!doc || !doc.body) return null;
            const id = String(opcoes.id || 'jusgov-ui-top-layer-host');
            let host = doc.getElementById(id);
            if (!host) {
                host = doc.createElement('div');
                host.id = id;
                host.setAttribute('data-jusgov-ignore', 'true');
                if (typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype) {
                    host.setAttribute('popover', 'manual');
                }
                host.style.cssText = 'position: fixed !important; inset: 0 !important; pointer-events: none !important; background: transparent !important; border: none !important; margin: 0 !important; padding: 0 !important; z-index: 2147483647 !important; overflow: visible !important;';
                doc.body.appendChild(host);
            }
            const shadow = host.shadowRoot || host.attachShadow({ mode: opcoes.mode || 'open' });
            const temaLib = (typeof self !== 'undefined' && self.JusGovLibUiTema) ? self.JusGovLibUiTema : null;
            const cssTokens = temaLib ? temaLib.obterCssTokensShadow(opcoes.tema || 'auto', opcoes.densidade || 'compacto') : '';
            let stEl = shadow.getElementById('jg-ui-tokens-style');
            if (!stEl) {
                stEl = doc.createElement('style');
                stEl.id = 'jg-ui-tokens-style';
                shadow.appendChild(stEl);
            }
            stEl.textContent = cssTokens + '\n' + String(opcoes.cssExtra || '');
            if (typeof host.showPopover === 'function') {
                try { if (!host.matches || !host.matches(':popover-open')) host.showPopover(); } catch (_) { }
            }
            return { host, shadow };
        }

        static posicionarCentroEvitandoCursor(largura, altura, cursorX, cursorY, vw, vh, margem = 10) {
            const w = Math.max(120, Number(largura) || 360);
            const h = Math.max(60, Number(altura) || 180);
            const maxW = Math.max(320, Number(vw) || 1024);
            const maxH = Math.max(240, Number(vh) || 768);
            const m = Math.max(4, Number(margem) || 10);
            let left = Math.round((maxW - w) / 2);
            let top = Math.round((maxH - h) / 2);

            const temCursor = Number.isFinite(cursorX) && Number.isFinite(cursorY) && cursorX >= 0 && cursorY >= 0;
            const folga = 24;
            if (temCursor && cursorX >= left - folga && cursorX <= left + w + folga && cursorY >= top - folga && cursorY <= top + h + folga) {
                const espDir = maxW - (cursorX + folga) - m;
                const espEsq = (cursorX - folga) - m;
                const espBaixo = maxH - (cursorY + folga) - m;
                const espCima = (cursorY - folga) - m;
                if (espDir >= w) left = Math.round(cursorX + folga);
                else if (espEsq >= w) left = Math.round(cursorX - folga - w);
                else if (espBaixo >= h) top = Math.round(cursorY + folga);
                else if (espCima >= h) top = Math.round(cursorY - folga - h);
                else left = espDir >= espEsq ? (maxW - w - m) : m;
            }
            left = Math.max(m, Math.min(left, maxW - w - m));
            top = Math.max(m, Math.min(top, maxH - h - m));
            return { left, top };
        }

        static habilitarArraste(alcaEl, alvoEl, opcoes = {}) {
            if (!alcaEl || !alvoEl) return () => { };
            const doc = opcoes.doc || alcaEl.ownerDocument || document;
            const win = opcoes.win || (doc && doc.defaultView) || window;
            const usarImp = opcoes.usarImportant !== false;
            let arrastando = false;
            let offX = 0;
            let offY = 0;

            const definirPos = (x, y) => {
                if (usarImp) {
                    alvoEl.style.setProperty('left', `${Math.round(x)}px`, 'important');
                    alvoEl.style.setProperty('top', `${Math.round(y)}px`, 'important');
                } else {
                    alvoEl.style.left = `${Math.round(x)}px`;
                    alvoEl.style.top = `${Math.round(y)}px`;
                }
            };

            const aoMover = (ev) => {
                if (!arrastando) return;
                const rect = alvoEl.getBoundingClientRect();
                const vw = Math.max(win.innerWidth || 0, 320);
                const vh = Math.max(win.innerHeight || 0, 240);
                const nx = Math.max(6, Math.min(ev.clientX - offX, vw - (rect.width || 200) - 6));
                const ny = Math.max(6, Math.min(ev.clientY - offY, vh - (rect.height || 80) - 6));
                definirPos(nx, ny);
                if (typeof opcoes.onMover === 'function') opcoes.onMover({ left: Math.round(nx), top: Math.round(ny) });
            };

            const aoSoltar = () => {
                if (!arrastando) return;
                arrastando = false;
                doc.removeEventListener('mousemove', aoMover, true);
                doc.removeEventListener('mouseup', aoSoltar, true);
                if (typeof opcoes.onFim === 'function') {
                    const r = alvoEl.getBoundingClientRect();
                    opcoes.onFim({ left: Math.round(r.left), top: Math.round(r.top) });
                }
            };

            const aoBaixar = (ev) => {
                if (ev.button !== 0) return;
                ev.preventDefault();
                ev.stopPropagation();
                const r = alvoEl.getBoundingClientRect();
                offX = ev.clientX - r.left;
                offY = ev.clientY - r.top;
                arrastando = true;
                doc.addEventListener('mousemove', aoMover, true);
                doc.addEventListener('mouseup', aoSoltar, true);
            };

            alcaEl.addEventListener('mousedown', aoBaixar);
            return () => {
                alcaEl.removeEventListener('mousedown', aoBaixar);
                doc.removeEventListener('mousemove', aoMover, true);
                doc.removeEventListener('mouseup', aoSoltar, true);
            };
        }

        static get NULL_OBJECT() {
            return Object.freeze({
                criarHostTopLayer: () => null,
                posicionarCentroEvitandoCursor: () => ({ left: 10, top: 10 }),
                habilitarArraste: () => (() => { })
            });
        }
    }

    return JusGovLibUiComponentes;
}));