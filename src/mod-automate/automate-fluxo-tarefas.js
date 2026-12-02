/* ==========================================================================
 * ARQUIVO: src/mod-automate/automate-fluxo-tarefas.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: Automate - Fachada Genérica de Compatibilidade para Subfluxos Declarativos
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-fluxo-tarefas.js
 * - Classe Exportada: AutomateFluxoTarefas (self.JusGovAutomateFluxoTarefas) extends BaseModulo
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
        raiz.JusGovAutomateFluxoTarefas = fabrica(raiz);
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

    class AutomateFluxoTarefas extends Base {
        constructor() {
            super('AutomateFluxoTarefas');
        }

        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(AutomateFluxoTarefas.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(AutomateFluxoTarefas.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        checkagem(p) { return this.executarSubfluxoPorNome('checkagem', p); }
        getInfoTarefaListagem(p) { return this.executarSubfluxoPorNome('getInfoTarefaListagem', p); }
        setInfoTarefa(p) { return this.executarSubfluxoPorNome('setInfoTarefa', p); }
        getInfoProcessoListagem(p) { return this.executarSubfluxoPorNome('getInfoProcessoListagem', p); }
        getInfoProcessoTarefa(p) { return this.executarSubfluxoPorNome('getInfoProcessoTarefa', p); }
        aguardarNovaTarefa(p) { return this.executarSubfluxoPorNome('aguardarNovaTarefa', p); }
        aguardarNovoProcesso(p) { return this.executarSubfluxoPorNome('aguardarNovoProcesso', p); }
        dialogoCfg(p) { return this.executarSubfluxoPorNome('dialogoCfg', p); }
        dialogoStartTarefa(p) { return this.executarSubfluxoPorNome('dialogoStartTarefa', p); }
        selecionarListaAutos(p) { return this.executarSubfluxoPorNome('selecionarListaAutos', p); }
        prazosFases(p) { return this.executarSubfluxoPorNome('prazosFases', p); }
    }

    return AutomateFluxoTarefas;
}));
