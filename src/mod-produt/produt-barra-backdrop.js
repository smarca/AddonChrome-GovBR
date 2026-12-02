/* ==========================================================================
 * ARQUIVO: src/mod-produt/produt-barra-backdrop.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: Produtividade - Controlador POO do Backdrop / Screensaver em Tela Cheia
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-produt/produt-barra-backdrop.js
 * - Classe Exportada: ProdutBarraBackdrop (self.JusGovProdutBarraBackdrop) extends BaseModulo
 * - Responsabilidade: Encapsular as folhas de estilo de animação de descanso (#000000 OLED/LED),
 *   retorno_rajada e retorno_trabalho, desacoplando a lógica de screensaver de produt-barra-injecao.js.
 * - Regras / Seções: ENG-00 (POO extends BaseModulo), ARQ-12 (Seção 6.292), FEAT-108 (Seção 6.291)
 * ========================================================================== */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovProdutBarraBackdrop = fabrica(raiz);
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

    const CSS_KEYFRAMES_BACKDROP = [
        '@keyframes jusgov-descanso-fade-lento{0%,100%{opacity:0.22;backdrop-filter:blur(1px)}45%,55%{opacity:1;backdrop-filter:none}}',
        '@keyframes jusgov-retorno-blink-tela{0%,100%{opacity:0.18;background:rgba(22,163,74,0.10);box-shadow:inset 0 0 28px rgba(74,222,128,0.28)}50%{opacity:1;background:rgba(34,197,94,0.36);box-shadow:inset 0 0 115px rgba(74,222,128,0.85)}}',
        '@keyframes jusgov-retorno-rajada{0%,100%{opacity:0.25;background:rgba(22,163,74,0.12);box-shadow:inset 0 0 40px rgba(74,222,128,0.35)}45%{opacity:1;background:rgba(134,239,172,0.50);box-shadow:inset 0 0 145px rgba(255,255,255,0.90)}70%{opacity:0.92;background:rgba(34,197,94,0.44);box-shadow:inset 0 0 120px rgba(74,222,128,0.92)}}'
    ].join('');

    class ProdutBarraBackdrop extends Base {
        static get NULL_OBJECT() {
            return Object.freeze({ obterCssKeyframes: () => '', obterConfiguracaoModo: () => null });
        }

        constructor() {
            super('ProdutBarraBackdrop');
        }

        obterCssKeyframes() {
            return CSS_KEYFRAMES_BACKDROP;
        }

        obterConfiguracaoModo(modo) {
            if (modo === 'descanso_calmo') {
                return { background: '#000000', boxShadow: 'none', animation: 'jusgov-descanso-fade-lento 6.5s ease-in-out infinite' };
            }
            if (modo === 'retorno_rajada') {
                return { backdropFilter: 'none', animation: 'jusgov-retorno-rajada 0.55s ease-in-out infinite' };
            }
            if (modo === 'retorno_trabalho') {
                return { backdropFilter: 'none', animation: 'jusgov-retorno-blink-tela 1.8s ease-in-out infinite' };
            }
            return null;
        }
    }

    Object.freeze(ProdutBarraBackdrop.prototype);
    return ProdutBarraBackdrop;
}));
