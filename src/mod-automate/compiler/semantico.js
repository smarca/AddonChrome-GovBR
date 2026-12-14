/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/semantico.js
- Hash: 60cb144e4109b973a787596a36c4058e
- Sign: 9021d626b1216764c4b3c43d7c073c71c518ca4f34db8624e340cad6dd5a3a12
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/semantico.js
 * - Classe Exportada: JusGovMarcaSemantico (UMD/IIFE)
 * - Responsabilidade: Camada 1 do Compilador Marca — Análise Semântica formal.
 *   Valida tabela de símbolos hierárquica (global, ctx, local), 8 tipos canônicos,
 *   proibição definitiva de FX(...), proteção de variáveis vinculadas a DOM (somente
 *   leitura), existência de objetos referenciados, detecção de esperas cegas longas
 *   e código inalcançável, emitindo diagnósticos precisos para Studio e Monitor Global.
 * - Referências: ADR-012, ARQ-24, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(
            require('./ast.js'),
            require('./parser.js')
        );
    } else {
        root.JusGovMarcaSemantico = factory(
            root.JusGovMarcaAst,
            root.JusGovMarcaParser
        );
    }
}(typeof self !== 'undefined' ? self : this, function (Ast, ParserCls) {
    'use strict';

    const TIPOS_CANONICOS = new Set([
        'auto', 'any', 'void', 'string', 'number', 'boolean', 'date', 'list', 'record', 'table', 'tabref', 'signal', 'stream', 'error'
    ]);

    /* ADR-050: Assinaturas estáticas padrão da StdLib Marca (podem ser estendidas via definicao-linguagem-marca.json) */
    const ASSINATURAS_STDLIB_PADRAO = Object.freeze({
        wait: { args: ['number'], retorno: 'void' },
        waitms: { args: ['number'], retorno: 'void' },
        sleep: { args: ['number'], retorno: 'void' },
        status: { args: ['string'], retorno: 'void' },
        stop: { args: ['string'], retorno: 'void' },
        isblank: { args: ['any'], retorno: 'boolean' },
        isblankorerror: { args: ['any'], retorno: 'boolean' },
        isempty: { args: ['any'], retorno: 'boolean' },
        contains: { args: ['string', 'string'], retorno: 'boolean' },
        startswith: { args: ['string', 'string'], retorno: 'boolean' },
        endswith: { args: ['string', 'string'], retorno: 'boolean' },
        tonumber: { args: ['any'], retorno: 'number' },
        toint: { args: ['any'], retorno: 'number' },
        tostring: { args: ['any'], retorno: 'string' },
        toboolean: { args: ['any'], retorno: 'boolean' },
        concat: { args: ['any'], variadic: true, retorno: 'string' },
        coalesce: { args: ['any'], variadic: true, retorno: 'auto' },
        'str.trim': { args: ['string'], retorno: 'string' },
        'str.upper': { args: ['string'], retorno: 'string' },
        'str.lower': { args: ['string'], retorno: 'string' },
        'str.split': { args: ['string', 'string'], retorno: 'list' },
        'str.join': { args: ['list', 'string'], retorno: 'string' },
        'str.replace': { args: ['string', 'string', 'string'], retorno: 'string' },
        'str.left': { args: ['string', 'number'], retorno: 'string' },
        'str.right': { args: ['string', 'number'], retorno: 'string' },
        'str.slice': { args: ['string', 'number'], retorno: 'string' },
        'str.indexof': { args: ['string', 'string'], retorno: 'number' },
        'str.startswith': { args: ['string', 'string'], retorno: 'boolean' },
        'str.endswith': { args: ['string', 'string'], retorno: 'boolean' },
        'math.max': { args: ['number'], variadic: true, retorno: 'number' },
        'math.min': { args: ['number'], variadic: true, retorno: 'number' },
        'math.mod': { args: ['number', 'number'], retorno: 'number' },
        'math.int': { args: ['number'], retorno: 'number' },
        'math.abs': { args: ['number'], retorno: 'number' },
        'math.round': { args: ['number'], retorno: 'number' },
        'date.today': { args: [], retorno: 'date' },
        'date.now': { args: [], retorno: 'date' },
        'date.parse': { args: ['string'], retorno: 'date' },
        'date.diff': { args: ['date', 'date', 'string'], retorno: 'number' },
        'date.compare': { args: ['date', 'date'], retorno: 'number' },
        'regex.parse': { args: ['string', 'string'], retorno: 'string' },
        'regex.replace': { args: ['string', 'string', 'string'], retorno: 'string' },
        'regex.match': { args: ['string', 'string'], retorno: 'boolean' },
        'regex.matchall': { args: ['string', 'string'], retorno: 'list' },
        'web.exists': { args: ['any'], retorno: 'boolean' },
        'web.notexists': { args: ['any'], retorno: 'boolean' },
        'web.contains': { args: ['string'], retorno: 'boolean' },
        'web.click': { args: ['any'], retorno: 'boolean' },
        'web.pointerclick': { args: ['any'], retorno: 'boolean' },
        'web.clickfirstvisible': { args: ['any'], retorno: 'boolean' },
        'web.readfirstvisible': { args: ['any'], retorno: 'string' },
        'web.read': { args: ['any'], retorno: 'string' },
        'web.text': { args: ['any'], retorno: 'string' },
        'web.readall': { args: ['any'], retorno: 'list' },
        'web.inframe': { args: ['string', 'string'], retorno: 'record' },
        'tab.read': { args: ['string', 'any'], retorno: 'string' },
        'tab.readall': { args: ['string', 'any'], retorno: 'list' },
        'tab.exists': { args: ['string'], retorno: 'boolean' },
        'tab.open': { args: ['string'], retorno: 'number' },
        'tab.focus': { args: ['string'], retorno: 'boolean' },
        'tab.waitfocus': { args: ['number'], retorno: 'boolean' },
        'tab.waitclose': { args: ['string'], retorno: 'boolean' },
        'dialog.form': { args: ['string'], retorno: 'string' },
        'dialog.message': { args: ['string', 'string'], retorno: 'string' },
        'dialog.input': { args: ['string', 'string'], retorno: 'string' },
        'dialog.select': { args: ['string', 'string'], retorno: 'string' },
        'dom.waitandsync': { args: ['any', 'any'], retorno: 'string' },
        'dom.refreshbindings': { args: ['any'], retorno: 'number' },
        waitforelements: { args: ['any'], retorno: 'boolean' },
        waitforpageload: { args: [], retorno: 'boolean' },
        waitforwindow: { args: ['string'], retorno: 'boolean' },
        'sync.domstable': { args: ['any'], retorno: 'boolean' },
        'sync.netidle': { args: ['number'], retorno: 'boolean' },
        'sync.netwait': { args: ['string'], retorno: 'record' },
        'net.wait': { args: ['string'], retorno: 'record' },
        'sync.routewait': { args: ['string'], retorno: 'record' },
        'route.wait': { args: ['string'], retorno: 'record' },
        'sync.inviewport': { args: ['any'], retorno: 'boolean' },
        'dom.waitvisible': { args: ['any'], retorno: 'boolean' },
        'sync.throttle': { args: ['string', 'number'], retorno: 'boolean' },
        'sync.debounce': { args: ['string', 'number'], retorno: 'boolean' },
        'sync.signal': { args: ['string'], retorno: 'boolean' },
        'sync.waitsignal': { args: ['string'], retorno: 'auto' },
        'sync.barrier': { args: ['string', 'number'], retorno: 'boolean' },
        'sync.latch': { args: ['string', 'number'], retorno: 'boolean' },
        'sync.countdown': { args: ['string'], retorno: 'boolean' },
        'sync.awaitlatch': { args: ['string'], retorno: 'boolean' },
        'sync.queuepush': { args: ['string', 'any'], retorno: 'number' },
        'sync.queuepop': { args: ['string'], retorno: 'auto' },
        'sync.queuesize': { args: ['string'], retorno: 'number' },
        'sync.setstate': { args: ['string', 'any'], retorno: 'boolean' },
        'sync.waitstate': { args: ['string', 'any'], retorno: 'boolean' }
    });

    /**
     * Analisador semântico para AST canônica da Linguagem Marca (.marca).
     */
    class JusGovMarcaSemantico {
        static get NULL_OBJECT() {
            return Object.freeze({ analisarAst: () => ({ valido: true, erros: [], avisos: [], tabelaSimbolos: { global: {}, contexto: {}, local: {} }, resumoAst: { totalNos: 0, contagemPorTipo: {} } }), executarPipelineCamada1: () => ({ valido: true, erros: [], avisos: [], totalTokens: 0, totalBlocos: 0 }) });
        }
        constructor(opcoes = {}) {
            this._ast = opcoes.ast || Ast;
            this._parser = opcoes.parser || (typeof ParserCls === 'function' ? new ParserCls() : null);
        }

        /**
         * Extrai nome achatado de uma expressão de membro (ex.: global.x, obj.Obj_Autos, tab.check).
         */
        _achatamentoCaminho(no) {
            if (!no) return '';
            if (no.tipoNo === 'Identificador') return no.nome;
            if (no.tipoNo === 'AcessoMembro') {
                const base = this._achatamentoCaminho(no.objeto);
                if (no.computado) return `${base}[]`;
                return base ? `${base}.${no.propriedade}` : String(no.propriedade || '');
            }
            return '';
        }

        /**
         * Executa análise semântica sobre a AST gerada pelo Parser.
         * @param {Object} ast
         * @param {{ arquivo?: string, objetosDeclarados?: Set<string>|Array<string>, variaveisDomSomenteLeitura?: Set<string>|Array<string>, textoMdBruto?: string }} [contexto]
         */
        /* ADR-050: Verifica compatibilidade estática de tipos antes da execução */
        _tiposCompativeis(tipoAlvo, tipoValor) {
            const a = String(tipoAlvo || 'auto').toLowerCase();
            const b = String(tipoValor || 'auto').toLowerCase();
            if (!a || !b || a === 'auto' || a === 'any' || b === 'auto' || b === 'any' || b === 'null' || b === 'error') return true;
            if (a === b) return true;
            if (a === 'table' && b === 'list') return true;
            if (a === 'list' && b === 'table') return true;
            return false;
        }

        _inferirTipoExpressaoAst(no, mapaTipos, assinaturas) {
            if (!no || typeof no !== 'object') return 'auto';
            if (no.tipoNo === 'Literal') {
                const tl = String(no.tipoLiteral || 'auto').toLowerCase();
                return tl === 'null' ? 'null' : tl;
            }
            if (no.tipoNo === 'Identificador') {
                const nm = String(no.nome || '').trim().replace(/^(?:\$\$_?|\$_?|&_)|^this\.|^local\.|^global\.|^ctx\./i, '').toLowerCase();
                if (nm === 'page.url' || nm === 'page.title') return 'string';
                return mapaTipos.get(nm) || 'auto';
            }
            if (no.tipoNo === 'AcessoMembro') {
                const cam = this._achatamentoCaminho(no).replace(/^\$/i, '').toLowerCase();
                if (cam === 'page.url' || cam === 'page.title') return 'string';
                if (cam.endsWith('.exists') || cam.endsWith('.checked') || cam.endsWith('.disabled')) return 'boolean';
                if (cam.endsWith('.length') || cam.endsWith('.count')) return 'number';
                return 'auto';
            }
            if (no.tipoNo === 'ExpressaoUnaria') {
                if (no.operador === '!') return 'boolean';
                if (no.operador === 'typeof') return 'string';
                if (no.operador === '-' || no.operador === '+' || no.operador === '++' || no.operador === '--') return 'number';
                return 'auto';
            }
            if (no.tipoNo === 'ExpressaoBinaria') {
                if (no.operador === '->') return this._inferirTipoExpressao(no.esquerda, escopo);
                if (no.operador === '|>' || no.operador === '|') {
                    const Pe = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || null;
                    const fnP = (no.direita && (no.direita.nome || (no.direita.chamado && no.direita.chamado.nome))) || '';
                    if (Pe && fnP && typeof Pe.obterContratoDominio === 'function') {
                        const dom = (Pe.obterContratoDominio(fnP) || {}).contratoTipo;
                        if (dom === 'String' || dom === 'String Advanced' || dom === 'Specialized' || dom === 'Specialized Extended' || dom === 'Security & IDs' || dom === 'Web Text & Markdown' || dom === 'Context Text & Document Cleanup') return 'string';
                        if (dom === 'Number' || dom === 'Math & Stats' || dom === 'Financial & Actuarial') return 'number';
                        if (dom === 'Boolean') return 'boolean';
                        if (dom === 'Array' || dom === 'Array Functional' || dom === 'Batch Financial & Date Parsers') return 'list';
                        if (dom === 'Dictionary' || dom === 'Objects & CSV/Table') return 'record';
                        if (dom === 'DateTime' || dom === 'DateTime Advanced') return 'date';
                        if (dom === 'DOM Advanced' || dom === 'Browser Actions' || dom === 'Events, DOM Observers & Network Hooks' || dom === 'Human-in-the-Loop & UI Prompts' || dom === 'Smart DOM & Visual Locators') return 'objeto';
                    }
                    return 'any';
                }
                const op = String(no.operador || '');
                if (['===', '!==', '==', '!=', '<', '<=', '>', '>=', '&&', '||'].includes(op)) return 'boolean';
                if (['-', '*', '/', '%', '**'].includes(op)) return 'number';
                if (op === '+') {
                    const tE = this._inferirTipoExpressaoAst(no.esquerda, mapaTipos, assinaturas);
                    const tD = this._inferirTipoExpressaoAst(no.direita, mapaTipos, assinaturas);
                    if (tE === 'string' || tD === 'string') return 'string';
                    if (tE === 'number' && tD === 'number') return 'number';
                    return 'auto';
                }
                return 'auto';
            }
            if (no.tipoNo === 'CadeiaFallback') {
                const prim = Array.isArray(no.ramos) && no.ramos[0] ? no.ramos[0] : null;
                return prim ? this._inferirTipoExpressaoAst(prim, mapaTipos, assinaturas) : 'auto';
            }
            if (no.tipoNo === 'Chamada') {
                const fnLow = this._achatamentoCaminho(no.chamado).toLowerCase();
                if (assinaturas[fnLow] && assinaturas[fnLow].retorno) return assinaturas[fnLow].retorno;
                if (fnLow.endsWith('.read') || fnLow.endsWith('.text')) return 'string';
                if (fnLow.endsWith('.click') || fnLow.endsWith('.check') || fnLow.endsWith('.exists') || fnLow.endsWith('.lookup')) return 'boolean';
                return 'auto';
            }
            if (no.tipoNo === 'ChamadaWit') {
                const mLow = String(no.metodo || '').toLowerCase();
                return (assinaturas[mLow] && assinaturas[mLow].retorno) ? assinaturas[mLow].retorno : 'auto';
            }
            if (no.tipoNo === 'Esperar') return this._inferirTipoExpressaoAst(no.argumento, mapaTipos, assinaturas);
            if (no.tipoNo === 'ArgumentoNomeado') return this._inferirTipoExpressaoAst(no.valor, mapaTipos, assinaturas);
            if (no.tipoNo === 'Espalhamento') return this._inferirTipoExpressaoAst(no.argumento, mapaTipos, assinaturas);
            if (no.tipoNo === 'ExpressaoCondicional') {
                const tC = this._inferirTipoExpressaoAst(no.consequente, mapaTipos, assinaturas);
                const tA = this._inferirTipoExpressaoAst(no.alternativo, mapaTipos, assinaturas);
                return tC === tA ? tC : (tC !== 'auto' ? tC : tA);
            }
            if (no.tipoNo === 'LiteralArray') return 'list';
            if (no.tipoNo === 'LiteralObjeto' || no.tipoNo === 'NovaInstancia' || no.tipoNo === 'ReferenciaThis' || no.tipoNo === 'ReferenciaSuper') return 'record';
            if (no.tipoNo === 'TemplateString') return 'string';
            if (no.tipoNo === 'ExpressaoFuncao' || no.tipoNo === 'DeclaracaoFuncao') return 'any';
            return 'auto';
        }

        analisarAst(ast, contexto = {}) {
            const arquivo = String(contexto.arquivo || (ast && ast.metadados && ast.metadados.arquivo) || 'script.marca');
            const erros = [];
            const avisos = [];

            const objetosConhecidos = new Set((Array.isArray(contexto.objetosDeclarados) ? contexto.objetosDeclarados : (contexto.objetosDeclarados instanceof Set ? Array.from(contexto.objetosDeclarados) : [])).map((x) => String(x || '').toLowerCase()));
            const domSomenteLeitura = new Set((Array.isArray(contexto.variaveisDomSomenteLeitura) ? contexto.variaveisDomSomenteLeitura : (contexto.variaveisDomSomenteLeitura instanceof Set ? Array.from(contexto.variaveisDomSomenteLeitura) : [])).map((x) => String(x || '').toLowerCase()));

            const simbolos = {
                global: {},
                contexto: {},
                local: {}
            };
            const assinaturas = Object.assign({}, ASSINATURAS_STDLIB_PADRAO, (contexto.assinaturasStdLib && typeof contexto.assinaturasStdLib === 'object') ? contexto.assinaturasStdLib : {});
            const mapaTipos = new Map();
            if (contexto.tiposVariaveis && typeof contexto.tiposVariaveis === 'object') {
                const entradasTp = contexto.tiposVariaveis instanceof Map ? Array.from(contexto.tiposVariaveis.entries()) : Object.entries(contexto.tiposVariaveis);
                entradasTp.forEach(([k, v]) => {
                    const kn = String(k || '').trim().replace(/^\$/, '').toLowerCase();
                    const vn = String(v || 'auto').trim().toLowerCase();
                    if (kn && TIPOS_CANONICOS.has(vn)) mapaTipos.set(kn, vn);
                });
            }
            const tipoRetornoEsperado = String(contexto.tipoRetornoEsperado || 'auto').trim().toLowerCase();

            const registrarSimbolo = (caminhoBruto, tipoDado, loc) => {
                const c = String(caminhoBruto || '').trim().replace(/^(?:\$\$_?|\$_?|&_)/, '');
                if (!c) return;
                if (c.startsWith('global.')) {
                    simbolos.global[c.slice(7)] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0 };
                } else if (c.startsWith('ctx.') || c.startsWith('contexto.') || c.startsWith('this.')) {
                    const nm = c.replace(/^(?:ctx|contexto|this)\./, '');
                    simbolos.contexto[nm] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0 };
                } else if (c.startsWith('local.') || c.startsWith('_')) {
                    const nm = c.replace(/^local\./, '');
                    simbolos.local[nm] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0 };
                } else {
                    simbolos.contexto[c] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0 };
                }
            };

            const validarListaInstrucoes = (lista) => {
                if (!Array.isArray(lista)) return;
                let encontrouTerminador = false;
                for (let i = 0; i < lista.length; i++) {
                    const st = lista[i];
                    if (!st || typeof st !== 'object') continue;
                    if (encontrouTerminador && st.tipoNo !== 'InstrucaoDesabilitada') {
                        avisos.push({
                            severidade: 'aviso', fase: 'semantico', codigo: 'SEM_CODIGO_INALCANCAVEL',
                            mensagem: 'Instrução inalcançável após comando de encerramento de fluxo (return/break/continue/throw/exit).',
                            arquivo, linha: st.loc ? st.loc.linha : 0, coluna: st.loc ? st.loc.coluna : 0
                        });
                        break;
                    }
                    if (st.tipoNo === 'Retorno' || (st.tipoNo === 'FluxoControle' && ['break', 'continue', 'throw', 'exit', 'stop'].includes(st.comando))) {
                        encontrouTerminador = true;
                    }
                }
            };

            this._ast.percorrer(ast, (no) => {
                const linha = no.loc ? no.loc.linha : 0;
                const coluna = no.loc ? no.loc.coluna : 0;

                if (no.tipoNo === 'Programa' || no.tipoNo === 'Bloco') {
                    validarListaInstrucoes(no.corpo);
                }

                /* 1) Declaração explícita de variável e validação contra os 8 tipos canônicos */
                if (no.tipoNo === 'DeclaracaoVar') {
                    const tp = String(no.tipoDado || 'auto').toLowerCase();
                    if (!TIPOS_CANONICOS.has(tp)) {
                        erros.push({
                            severidade: 'erro', fase: 'semantico', codigo: 'SEM_TIPO_DESCONHECIDO',
                            mensagem: `Tipo "${tp}" não pertence aos tipos canônicos da Linguagem Marca (string, number, boolean, date, list, record, table, tabRef).`,
                            arquivo, linha, coluna
                        });
                    }
                    if (domSomenteLeitura.has(String(no.nome || '').replace(/^\$/, '').toLowerCase())) {
                        erros.push({
                            severidade: 'erro', fase: 'semantico', codigo: 'SEM_DOM_SOMENTE_LEITURA',
                            mensagem: `Variável "${no.nome}" é vinculada a objeto DOM (somente leitura) e não pode ser redeclarada.`,
                            arquivo, linha, coluna
                        });
                    }
                    const nmDecLow = String(no.nome || '').replace(/^\$/, '').toLowerCase();
                    if (no.inicializador && tp !== 'auto' && tp !== 'any') {
                        const tIni = this._inferirTipoExpressaoAst(no.inicializador, mapaTipos, assinaturas);
                        if (!this._tiposCompativeis(tp, tIni)) {
                            erros.push({
                                severidade: 'erro', fase: 'tipagem', codigo: 'SEM_TIPO_INCOMPATIVEL',
                                mensagem: `Erro de tipo na declaração de "$${no.nome}": declarado "${tp}", mas inicializado com "${tIni}".`,
                                arquivo, linha, coluna
                            });
                        }
                    }
                    if (nmDecLow && TIPOS_CANONICOS.has(tp)) mapaTipos.set(nmDecLow, tp);
                    registrarSimbolo(`local.${no.nome}`, tp, no.loc);
                }

                /* 2) Atribuição: checa proteção DOM somente-leitura + verificação estática de tipo pré-execução (ADR-050) */
                if (no.tipoNo === 'Atribuicao') {
                    const caminho = this._achatamentoCaminho(no.alvo);
                    const nomeBase = caminho.replace(/^\$/, '').replace(/^(?:global|ctx|contexto|this|local)\./i, '');
                    const nomeLow = nomeBase.toLowerCase();
                    if (domSomenteLeitura.has(nomeLow)) {
                        erros.push({
                            severidade: 'erro', fase: 'semantico', codigo: 'SEM_DOM_SOMENTE_LEITURA',
                            mensagem: `Atribuição bloqueada: "${nomeBase}" é vinculada a objeto DOM (somente leitura).`,
                            arquivo, linha, coluna
                        });
                    }
                    const tipoDeclarado = mapaTipos.get(nomeLow) || 'auto';
                    const tipoValor = this._inferirTipoExpressaoAst(no.valor, mapaTipos, assinaturas);
                    if (['+=', '-=', '*=', '/=', '&=', '**=', '^=', '%='].includes(no.operador) && tipoDeclarado === 'boolean') {
                        erros.push({
                            severidade: 'erro', fase: 'tipagem', codigo: 'SEM_OPERACAO_TIPO_INVALIDA',
                            mensagem: `Operador "${no.operador}" não pode ser aplicado à variável booleana "$${nomeBase}".`,
                            arquivo, linha, coluna
                        });
                    } else if (!this._tiposCompativeis(tipoDeclarado, tipoValor)) {
                        erros.push({
                            severidade: 'erro', fase: 'tipagem', codigo: 'SEM_TIPO_INCOMPATIVEL',
                            mensagem: `Erro de tipo pré-execução: variável "$${nomeBase}" espera "${tipoDeclarado}", mas recebeu "${tipoValor}".`,
                            arquivo, linha, coluna
                        });
                    }
                    if (!mapaTipos.has(nomeLow) && tipoValor !== 'auto' && tipoValor !== 'null') {
                        mapaTipos.set(nomeLow, tipoValor);
                    }
                    registrarSimbolo(caminho, tipoDeclarado !== 'auto' ? tipoDeclarado : tipoValor, no.loc);
                }

                /* 2b) Operações aritméticas inválidas em tempo de compilação */
                if (no.tipoNo === 'ExpressaoBinaria' && ['-', '*', '/', '%', '**'].includes(no.operador)) {
                    const tE = this._inferirTipoExpressaoAst(no.esquerda, mapaTipos, assinaturas);
                    const tD = this._inferirTipoExpressaoAst(no.direita, mapaTipos, assinaturas);
                    if (tE === 'boolean' || tD === 'boolean' || tE === 'list' || tD === 'list') {
                        erros.push({
                            severidade: 'erro', fase: 'tipagem', codigo: 'SEM_OPERACAO_TIPO_INVALIDA',
                            mensagem: `Operador aritmético "${no.operador}" incompatível com operandos (${tE}, ${tD}).`,
                            arquivo, linha, coluna
                        });
                    }
                }

                /* 2c) Validação estática de tipo de retorno */
                if (no.tipoNo === 'Retorno' && no.valor && tipoRetornoEsperado && tipoRetornoEsperado !== 'auto' && tipoRetornoEsperado !== 'any' && tipoRetornoEsperado !== 'void') {
                    const tRet = this._inferirTipoExpressaoAst(no.valor, mapaTipos, assinaturas);
                    if (!this._tiposCompativeis(tipoRetornoEsperado, tRet)) {
                        erros.push({
                            severidade: 'erro', fase: 'tipagem', codigo: 'SEM_RETORNO_TIPO_INCOMPATIVEL',
                            mensagem: `Tipo de retorno incompatível: rotina espera "${tipoRetornoEsperado}", mas retornou "${tRet}".`,
                            arquivo, linha, coluna
                        });
                    }
                }

                /* 3) Chamadas de função: proíbe FX(...) e alerta esperas cegas longas */
                if (no.tipoNo === 'Chamada') {
                    const nomeFn = this._achatamentoCaminho(no.chamado);
                    if (/^fx$/i.test(nomeFn)) {
                        erros.push({
                            severidade: 'erro', fase: 'semantico', codigo: 'SEM_FX_DESCONTINUADO',
                            mensagem: 'Chamada legada FX(...) foi descontinuada; utilize funções nativas Marca e esperas orientadas a eventos (aguardarElementos, aguardarAberturaJanela, aguardarCarregamentoPagina).',
                            arquivo, linha, coluna
                        });
                    }
                    /* ADR-021: wait(ms) / waitMs(ms) / sleep(ms) em milissegundos são suportados obrigatoriamente sem erro */
                    if (/^(?:wait|waitms|aguardarms|sleep)$/i.test(nomeFn)) {
                        const primeiroArg = Array.isArray(no.argumentos) ? no.argumentos[0] : null;
                        if (primeiroArg && primeiroArg.tipoNo === 'Literal' && Number(primeiroArg.valor) < 0) {
                            erros.push({
                                severidade: 'erro', fase: 'semantico', codigo: 'SEM_WAIT_NEGATIVO',
                                mensagem: `Tempo de espera em milissegundos não pode ser negativo (${primeiroArg.valor}).`,
                                arquivo, linha, coluna
                            });
                        }
                    }
                    const sigFn = assinaturas[String(nomeFn || '').toLowerCase()];
                    if (sigFn && Array.isArray(sigFn.args) && Array.isArray(no.argumentos)) {
                        const posArgs = no.argumentos.filter((a) => a && a.tipoNo !== 'ArgumentoNomeado');
                        for (let ai = 0; ai < Math.min(posArgs.length, sigFn.args.length); ai++) {
                            const tpEsp = sigFn.args[ai];
                            if (!tpEsp || tpEsp === 'any' || tpEsp === 'auto') continue;
                            const tpPass = this._inferirTipoExpressaoAst(posArgs[ai], mapaTipos, assinaturas);
                            if (!this._tiposCompativeis(tpEsp, tpPass)) {
                                erros.push({
                                    severidade: 'erro', fase: 'tipagem', codigo: 'SEM_ARG_TIPO_INVALIDO',
                                    mensagem: `Argumento #${ai + 1} de "${nomeFn}()" espera "${tpEsp}", mas recebeu "${tpPass}".`,
                                    arquivo, linha, coluna
                                });
                            }
                        }
                    }
                }

                /* 4) Referência a objetos DOM (@Objeto ou obj.<Id>): valida existência se tabela de objetos foi fornecida */
                if (no.tipoNo === 'Identificador' && String(no.nome || '').startsWith('@')) {
                    const idObjAt = String(no.nome).replace(/^@_?/, '');
                    if (objetosConhecidos.size > 0 && idObjAt && !objetosConhecidos.has(idObjAt.toLowerCase())) {
                        avisos.push({
                            severidade: 'aviso', fase: 'semantico', codigo: 'SEM_OBJETO_NAO_DECLARADO',
                            mensagem: `Objeto "@${idObjAt}" referenciado no código não foi encontrado na tabela de objetos do contexto.`,
                            arquivo, linha, coluna
                        });
                    }
                }
                if (no.tipoNo === 'AcessoMembro' && no.objeto && no.objeto.tipoNo === 'Identificador' && String(no.objeto.nome || '').toLowerCase() === 'obj' && !no.computado) {
                    const idObj = String(no.propriedade || '');
                    if (objetosConhecidos.size > 0 && idObj && !objetosConhecidos.has(idObj.toLowerCase())) {
                        avisos.push({
                            severidade: 'aviso', fase: 'semantico', codigo: 'SEM_OBJETO_NAO_DECLARADO',
                            mensagem: `Objeto "obj.${idObj}" referenciado no código não foi encontrado na tabela de objetos do contexto.`,
                            arquivo, linha, coluna
                        });
                    }
                }

                /* ADR-099 / ARQ-125: Cobertura semântica integral dos 49 nós AST canônicos */
                switch (no.tipoNo) {
                    case 'Se':
                    case 'Enquanto':
                    case 'FazerEnquanto':
                    case 'ParaClassico':
                    case 'Loop': {
                        if (no.maxIteracoes && no.maxIteracoes.tipoNo === 'Literal' && Number(no.maxIteracoes.valor) <= 0) {
                            avisos.push({ severidade: 'aviso', fase: 'semantico', codigo: 'SEM_MAX_ITERACOES_INVALIDO', mensagem: `Limite de iterações não positivo (${no.maxIteracoes.valor}) em "${no.tipoNo}".`, arquivo, linha, coluna });
                        }
                        if (no.corpo && Array.isArray(no.corpo.corpo)) validarListaInstrucoes(no.corpo.corpo);
                        break;
                    }
                    case 'Para': {
                        const nmIt = String(no.variavel || '').replace(/^\$/, '').trim();
                        if (nmIt) registrarSimbolo(`local.${nmIt}`, 'auto', no.loc);
                        if (no.corpo && Array.isArray(no.corpo.corpo)) validarListaInstrucoes(no.corpo.corpo);
                        break;
                    }
                    case 'Switch': {
                        const csList = Array.isArray(no.casos) ? no.casos : [];
                        if (csList.length === 0) {
                            avisos.push({ severidade: 'aviso', fase: 'semantico', codigo: 'SEM_SWITCH_VAZIO', mensagem: 'Bloco switch sem nenhum caso (case/default).', arquivo, linha, coluna });
                        }
                        csList.forEach((cs) => { if (cs && Array.isArray(cs.corpo)) validarListaInstrucoes(cs.corpo); });
                        break;
                    }
                    case 'Tentar': {
                        if (no.varCatch) {
                            const vcNm = String(no.varCatch).replace(/^\$/, '').trim();
                            if (vcNm) { mapaTipos.set(vcNm.toLowerCase(), 'error'); registrarSimbolo(`local.${vcNm}`, 'error', no.loc); }
                        }
                        if (no.blocoTry && Array.isArray(no.blocoTry.corpo)) validarListaInstrucoes(no.blocoTry.corpo);
                        if (no.blocoCatch && Array.isArray(no.blocoCatch.corpo)) validarListaInstrucoes(no.blocoCatch.corpo);
                        if (no.blocoFinally && Array.isArray(no.blocoFinally.corpo)) validarListaInstrucoes(no.blocoFinally.corpo);
                        break;
                    }
                    case 'Retentar': {
                        if (no.varErro) {
                            const veNm = String(no.varErro).replace(/^\$/, '').trim();
                            if (veNm) { mapaTipos.set(veNm.toLowerCase(), 'error'); registrarSimbolo(`local.${veNm}`, 'error', no.loc); }
                        }
                        if (no.corpo && Array.isArray(no.corpo.corpo)) validarListaInstrucoes(no.corpo.corpo);
                        if (no.blocoFalha && Array.isArray(no.blocoFalha.corpo)) validarListaInstrucoes(no.blocoFalha.corpo);
                        break;
                    }
                    case 'Paralelo': {
                        (Array.isArray(no.ramos) ? no.ramos : []).forEach((rm) => {
                            if (rm && Array.isArray(rm.corpo)) validarListaInstrucoes(rm.corpo);
                        });
                        break;
                    }
                    case 'ComTimeout': {
                        if (no.ms && no.ms.tipoNo === 'Literal' && Number(no.ms.valor) < 0) {
                            erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_TIMEOUT_NEGATIVO', mensagem: `Timeout não pode ser negativo (${no.ms.valor}ms).`, arquivo, linha, coluna });
                        }
                        if (no.corpo && Array.isArray(no.corpo.corpo)) validarListaInstrucoes(no.corpo.corpo);
                        break;
                    }
                    case 'ComLock': {
                        if (!Array.isArray(no.argumentos) || no.argumentos.length === 0) {
                            avisos.push({ severidade: 'aviso', fase: 'semantico', codigo: 'SEM_LOCK_SEM_CHAVE', mensagem: 'Bloco with lock() sem identificador explícito usará chave padrão.', arquivo, linha, coluna });
                        }
                        if (no.corpo && Array.isArray(no.corpo.corpo)) validarListaInstrucoes(no.corpo.corpo);
                        break;
                    }
                    case 'Escopo':
                    case 'Spawn':
                    case 'EventoOn':
                    case 'EfeitoReativo': {
                        if (no.corpo && Array.isArray(no.corpo.corpo)) validarListaInstrucoes(no.corpo.corpo);
                        break;
                    }
                    case 'SinalDecl': {
                        const nmSg = String(no.nome || '').replace(/^\$/, '').trim();
                        if (nmSg) {
                            const tpSg = no.valorInicial ? this._inferirTipoExpressaoAst(no.valorInicial, mapaTipos, assinaturas) : 'signal';
                            mapaTipos.set(nmSg.toLowerCase(), tpSg !== 'auto' ? tpSg : 'signal');
                            registrarSimbolo(nmSg, 'signal', no.loc);
                        }
                        break;
                    }
                    case 'FormulaReativa': {
                        const nmFr = String(no.alvo || '').replace(/^\$/, '').trim();
                        if (nmFr) {
                            if (domSomenteLeitura.has(nmFr.toLowerCase())) {
                                erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_DOM_SOMENTE_LEITURA', mensagem: `Fórmula reativa não pode sobrescrever variável DOM somente leitura "${nmFr}".`, arquivo, linha, coluna });
                            }
                            const tpFr = no.expressao ? this._inferirTipoExpressaoAst(no.expressao, mapaTipos, assinaturas) : 'auto';
                            mapaTipos.set(nmFr.toLowerCase(), tpFr);
                            registrarSimbolo(nmFr, tpFr, no.loc);
                        }
                        break;
                    }
                    case 'DeclaracaoClasse': {
                        if (no.nome) registrarSimbolo(`local.${no.nome}`, 'record', no.loc);
                        break;
                    }
                    case 'MetodoClasse':
                    case 'DeclaracaoFuncao':
                    case 'ExpressaoFuncao': {
                        if (no.nome) registrarSimbolo(`local.${no.nome}`, 'any', no.loc);
                        (Array.isArray(no.parametros) ? no.parametros : []).forEach((pr) => {
                            const nmPr = typeof pr === 'string' ? pr : (pr && pr.nome);
                            if (nmPr) registrarSimbolo(`local.${String(nmPr).replace(/^\$/, '')}`, 'auto', no.loc);
                        });
                        if (no.corpo && Array.isArray(no.corpo.corpo)) validarListaInstrucoes(no.corpo.corpo);
                        break;
                    }
                    case 'ImportacaoModulo': {
                        (Array.isArray(no.especificadores) ? no.especificadores : []).forEach((sp) => {
                            const nmImp = typeof sp === 'string' ? sp : (sp && (sp.local || sp.importado || sp.nome));
                            if (nmImp) registrarSimbolo(`local.${nmImp}`, 'any', no.loc);
                        });
                        if (no.padrao) registrarSimbolo(`local.${no.padrao}`, 'any', no.loc);
                        break;
                    }
                    case 'BlocoCodigo': {
                        if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(String(no.codigo || ''))) {
                            erros.push({ severidade: 'erro', fase: 'seguranca', codigo: 'SEM_CSP_EVAL_PROIBIDO', mensagem: 'Bloco code {} contém eval() ou new Function(), proibidos pela CSP Manifest V3.', arquivo, linha, coluna });
                        }
                        break;
                    }
                    case 'ChamadaWit': {
                        const mWit = String(no.metodo || '').toLowerCase();
                        if (!mWit) {
                            erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_WIT_SEM_METODO', mensagem: 'Chamada WIT sem método definido.', arquivo, linha, coluna });
                        }
                        break;
                    }
                    case 'ExportacaoModulo':
                    case 'ExportacaoPadrao':
                    case 'NovaInstancia':
                    case 'ReferenciaThis':
                    case 'ReferenciaSuper':
                    case 'ArgumentoNomeado':
                    case 'Espalhamento':
                    case 'Esperar':
                    case 'ExpressaoCondicional':
                    case 'LiteralArray':
                    case 'LiteralObjeto':
                    case 'TemplateString':
                    case 'InstrucaoDesabilitada':
                        break;
                    default:
                        break;
                }
            });

            /* 5) Checagem de cabeçalho Markdown (data: DD/MM/AAAA HH:MM:SS e escopo) quando textoMdBruto for passado */
            if (typeof contexto.textoMdBruto === 'string' && contexto.textoMdBruto.trim()) {
                const txt = contexto.textoMdBruto;
                if (!/^\s*(?:-\s*)?data\s*:\s*\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}:\d{2}/im.test(txt)) {
                    avisos.push({
                        severidade: 'aviso', fase: 'semantico', codigo: 'SEM_DATA_AUSENTE',
                        mensagem: 'Cabeçalho sem "- data: DD/MM/AAAA HH:MM:SS"; atualização automática por data ficará inativa.',
                        arquivo, linha: 1, coluna: 1
                    });
                }
            }

            return {
                valido: erros.length === 0,
                erros,
                avisos,
                tabelaSimbolos: simbolos,
                resumoAst: this._ast.resumirAst(ast)
            };
        }

        /**
         * Executa o pipeline completo da Camada 1 (Lexer -> Parser -> AST -> Análise Semântica)
         * sobre código puro ou documento Markdown completo.
         */
        executarPipelineCamada1(fonte, opcoes = {}) {
            const ehMd = Boolean(opcoes.markdown || /```(?:marca|jg|rpa|javascript|js|typescript|ts|python|py|vbscript|vbs|c|cpp|pascal|pascal_oo|csharp|java|power_automate|pad)/i.test(String(fonte || '')));
            const resParse = ehMd
                ? this._parser.analisarDocumentoMarkdown(fonte, opcoes)
                : this._parser.analisarCodigo(fonte, opcoes);

            /* Extrai objetos declarados na tabela Markdown (| Obj_... |) se não informados explicitamente */
            let objetosDeclarados = opcoes.objetosDeclarados || null;
            if (!objetosDeclarados && ehMd) {
                const setObjs = new Set();
                const linhasMdSem = String(fonte || '').split(/\r?\n/);
                let emSecObj = false;
                for (let li = 0; li < linhasMdSem.length; li++) {
                    const lnS = linhasMdSem[li].trim();
                    if (/^##\s+Objetos\s+DOM/i.test(lnS)) { emSecObj = true; continue; }
                    if (emSecObj && /^##\s+/.test(lnS)) { emSecObj = false; continue; }
                    if (emSecObj && lnS.startsWith('|') && !/^\|\s*(?:ID|:---)/i.test(lnS)) {
                        const mCell = lnS.match(/^\|\s*([A-Za-z_][A-Za-z0-9_-]*)\s*\|/);
                        if (mCell && mCell[1]) setObjs.add(mCell[1]);
                    }
                }
                if (setObjs.size > 0) objetosDeclarados = setObjs;
            }

            const resSem = this.analisarAst(resParse.ast, {
                arquivo: opcoes.arquivo || (ehMd ? 'contexto.md' : 'script.marca'),
                objetosDeclarados,
                variaveisDomSomenteLeitura: opcoes.variaveisDomSomenteLeitura,
                tiposVariaveis: opcoes.tiposVariaveis,
                tipoRetornoEsperado: opcoes.tipoRetornoEsperado,
                assinaturasStdLib: opcoes.assinaturasStdLib,
                textoMdBruto: ehMd ? String(fonte || '') : undefined
            });

            const errosTotais = [...resParse.erros, ...resSem.erros];
            return {
                valido: errosTotais.length === 0,
                camada: 'Camada 1 (Lexer -> Parser -> AST -> Semântico)',
                totalTokens: resParse.totalTokens,
                totalBlocos: resParse.totalBlocos || 1,
                ast: resParse.ast,
                resumoAst: resSem.resumoAst,
                tabelaSimbolos: resSem.tabelaSimbolos,
                erros: errosTotais,
                avisos: resSem.avisos
            };
        }
    }

    JusGovMarcaSemantico.TIPOS_CANONICOS = TIPOS_CANONICOS;
    return JusGovMarcaSemantico;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "semantico";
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
            origem: "src/mod-automate/compiler/semantico.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
