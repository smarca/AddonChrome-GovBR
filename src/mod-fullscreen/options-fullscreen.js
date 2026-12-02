/* ==========================================================================
 * ARQUIVO: src/mod-fullscreen/options-fullscreen.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: Options UI - Controlador de Configurações do Modo Tela Cheia (F11)
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/options-fullscreen.js
 * - Classe Exportada: JusGovOptionsFullscreen (window.JusGovOptionsFullscreen)
 * - Responsabilidade: Persistir e sincronizar as opções do módulo isolado src/mod-fullscreen/
 *   (Guias, Endereços, Favoritos, Tela Home, Nova Janela, Iniciar Tela Cheia, 3 modos por barra,
 *   posicionamento, ocultação em mídia e atalho Alt+T).
 * - Isolamento: 100% independente.
 * - Regras / Seções: FEAT-109 (Seção 6.293)
 * ========================================================================== */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovOptionsFullscreen = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const CAMPOS = [
        { id: 'optFsModuloAtivo', chave: 'fsModuloAtivo', tipo: 'chk', padrao: true },
        { id: 'optFsComGuias', chave: 'fsComGuias', tipo: 'chk', padrao: true },
        { id: 'optFsComBarraEnderecos', chave: 'fsComBarraEnderecos', tipo: 'chk', padrao: false },
        { id: 'optFsEnderecosPrimeiro', chave: 'fsEnderecosPrimeiro', tipo: 'chk', padrao: false },
        { id: 'optFsComFavoritos', chave: 'fsComFavoritos', tipo: 'chk', padrao: false },
        { id: 'optFsFavoritosEmbaixo', chave: 'fsFavoritosEmbaixo', tipo: 'chk', padrao: false },
        { id: 'optFsTelaHome', chave: 'fsTelaHome', tipo: 'chk', padrao: true },
        { id: 'optFsIniciarTelaCheia', chave: 'fsIniciarTelaCheia', tipo: 'chk', padrao: false },
        { id: 'optFsOcultarEmMidia', chave: 'fsOcultarEmMidia', tipo: 'chk', padrao: true },
        { id: 'optFsOcultarGruposRecolhidos', chave: 'fsOcultarGruposRecolhidos', tipo: 'chk', padrao: false },
        { id: 'optFsNovaJanelaModo', chave: 'fsNovaJanelaModo', tipo: 'val', padrao: 'vazia' },
        { id: 'optFsModoGuias', chave: 'fsModoGuias', tipo: 'val', padrao: 'hover' },
        { id: 'optFsModoEnderecos', chave: 'fsModoEnderecos', tipo: 'val', padrao: 'hover' },
        { id: 'optFsModoFavoritos', chave: 'fsModoFavoritos', tipo: 'val', padrao: 'hover' },
        { id: 'optFsModoNavegacao', chave: 'fsModoNavegacao', tipo: 'val', padrao: 'hover' },
        { id: 'optFsPosicaoBarra', chave: 'fsPosicaoBarra', tipo: 'val', padrao: 'topo' },
        { id: 'optFsAtalhoAlternar', chave: 'fsAtalhoAlternar', tipo: 'val', padrao: 'Alt+T' }
    ];

    class JusGovOptionsFullscreen {
        inicializar() {
            if (typeof document === 'undefined' || !document.getElementById('optFsModuloAtivo')) return false;
            const chaves = CAMPOS.map((c) => c.chave);
            const aplicar = (st) => {
                CAMPOS.forEach((c) => {
                    const el = document.getElementById(c.id);
                    if (!el) return;
                    const val = (st && st[c.chave] !== undefined) ? st[c.chave] : c.padrao;
                    if (c.tipo === 'chk') el.checked = Boolean(val);
                    else el.value = String(val);
                    el.addEventListener('change', () => {
                        const novo = c.tipo === 'chk' ? el.checked : el.value;
                        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                            chrome.storage.local.set({ [c.chave]: novo });
                        }
                    });
                });
            };
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.get(chaves, (st) => aplicar(st || {}));
            } else {
                aplicar({});
            }
            return true;
        }
    }

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        const iniciar = () => {
            if (document.getElementById('optFsModuloAtivo')) {
                window.__jusgovOptionsFullscreen = new JusGovOptionsFullscreen();
                window.__jusgovOptionsFullscreen.inicializar();
            }
        };
        if (typeof window.JusGovAguardarMontagemUI === 'function') window.JusGovAguardarMontagemUI(iniciar); else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true }); else iniciar();
    }

    return JusGovOptionsFullscreen;
}));
