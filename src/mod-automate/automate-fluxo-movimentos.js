/* ==========================================================================
 * ARQUIVO: src/mod-automate/automate-fluxo-movimentos.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: Automate - Fachada Genérica de Compatibilidade para Subfluxos Declarativos
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-fluxo-movimentos.js
 * - Classe Exportada: AutomateFluxoMovimentos (self.JusGovAutomateFluxoMovimentos) extends BaseModulo
 * - Responsabilidade: Delegar 100% das chamadas legadas diretamente para as rotinas declarativas
 *   carregadas do pacote Markdown Estruturado (.md) / AST sem conter nenhuma regra específica de site.
 * - Regras / Seções: ENG-00 (POO extends BaseModulo), IA-04 (Motor JS 100% genérico), TB-15
 * ========================================================================== */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovAutomateFluxoMovimentos = fabrica(raiz);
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

    class AutomateFluxoMovimentos extends Base {
        constructor() {
            super('AutomateFluxoMovimentos');
        }

        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(AutomateFluxoMovimentos.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(AutomateFluxoMovimentos.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        autosDocsAbrir(p) { return this.executarSubfluxoPorNome('autosDocsAbrir', p); }
        autosDocsFechar(p) { return this.executarSubfluxoPorNome('autosDocsFechar', p); }
        autosDocsFecharTodos(p) { return this.executarSubfluxoPorNome('autosDocsFecharTodos', p); }
        etiquetaTarefas(p) { return this.executarSubfluxoPorNome('etiquetaTarefas', p); }
        tarefaModAuto(p) { return this.executarSubfluxoPorNome('tarefaModAuto', p); }
        dialogoAcaoHistorico(p) { return this.executarSubfluxoPorNome('dialogoAcaoHistorico', p); }
        dialogoAcao(p) { return this.executarSubfluxoPorNome('dialogoAcao', p); }
        encaminharBnt(p) { return this.executarSubfluxoPorNome('encaminharBnt', p); }
        movimentarMenuEncaminhar(p) { return this.executarSubfluxoPorNome('movimentarMenuEncaminhar', p); }
        movimentarChk(p) { return this.executarSubfluxoPorNome('movimentarChk', p); }
        listagemChk(p) { return this.executarSubfluxoPorNome('listagemChk', p); }
        dialogoLoop(p) { return this.executarSubfluxoPorNome('dialogoLoop', p); }
    }

    return AutomateFluxoMovimentos;
}));
