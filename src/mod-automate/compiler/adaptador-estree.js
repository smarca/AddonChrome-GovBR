/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/adaptador-estree.js
- Hash: cb0a8884c81d67660670b3063d20be64
- Sign: cc16fdb6b5c8a047b9fec5bccda4b3994395c974aaa13308134d37569edd882e
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/adaptador-estree.js
 * - Classe Exportada: JusGovMarcaAdaptadorEstree (self.JusGovMarcaAdaptadorEstree)
 * - Métodos Públicos: ehAstExterna, normalizar, normalizeESTree, normalizeParam, obterTabelaNosSuportados
 * - Responsabilidade: Adaptador/Normalizador universal que converte ASTs ESTree (Parser JS Local,
 *   Acorn ou Meriyah) e ASTs no esquema JSON canônico curto para a AST Normalizada do motor
 *   JusGovMarcaInterpretadorAst — com suporte completo a Destructuring (`ObjectPattern`,
 *   `ArrayPattern`, `AssignmentPattern`), Rest/Spread (`RestElement`, `SpreadElement`),
 *   `TemplateLiteral` (`TemplateString`), POO (`ClassDecl`, `Super`, `NewExpr`) e Módulos ES.
 * - Referências: ROOT-00, ROOT-24 (versão 0.0.0-dev), ADR-079, ADR-080, ARQ-109, ARQ-110.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaAdaptadorEstree = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NOS_SUPORTADOS = Object.freeze([
        'Program', 'Block', 'BlockStatement', 'ExpressionStatement', 'EmptyStatement',
        'Literal', 'Id', 'Identifier', 'ThisExpression', 'Super',
        'VarDecl', 'VariableDeclaration', 'Assign', 'AssignmentExpression', 'UpdateExpression',
        'Member', 'MemberExpression', 'Call', 'CallExpression', 'NewExpr', 'NewExpression',
        'FuncDecl', 'FuncExpr', 'FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression',
        'ClassDecl', 'ClassDeclaration', 'ClassExpression',
        'Import', 'ImportDeclaration', 'Export', 'ExportNamedDeclaration', 'ExportDefault', 'ExportDefaultDeclaration',
        'Await', 'AwaitExpression', 'If', 'IfStatement', 'ConditionalExpression',
        'While', 'WhileStatement', 'DoWhileStatement', 'For', 'ForStatement', 'ForOfStatement',
        'Break', 'BreakStatement', 'Continue', 'ContinueStatement', 'Return', 'ReturnStatement',
        'Throw', 'ThrowStatement', 'Try', 'TryStatement',
        'Binary', 'BinaryExpression', 'LogicalExpression', 'Unary', 'UnaryExpression',
        'ArrayExpr', 'ArrayExpression', 'ObjectExpr', 'ObjectExpression',
        'Template', 'TemplateLiteral', 'Spread', 'SpreadElement',
        'ObjectPattern', 'ArrayPattern', 'AssignmentPattern', 'RestElement'
    ]);

    function extrairLoc(node) {
        if (!node || !node.loc || typeof node.loc !== 'object') return undefined;
        if (node.loc.start && typeof node.loc.start === 'object') {
            return {
                linha: Number(node.loc.start.line || 0),
                coluna: Number(node.loc.start.column || 0)
            };
        }
        return {
            linha: Number(node.loc.line !== undefined ? node.loc.line : (node.loc.linha || 0)),
            coluna: Number(node.loc.col !== undefined ? node.loc.col : (node.loc.coluna || 0))
        };
    }

    function extrairChavePropriedade(keyNode) {
        if (keyNode === null || keyNode === undefined) return '';
        if (typeof keyNode === 'string' || typeof keyNode === 'number') return String(keyNode);
        if (keyNode.type === 'Identifier' || keyNode.type === 'Id') return String(keyNode.name || '');
        if (keyNode.type === 'Literal') return String(keyNode.value ?? '');
        return String(keyNode.name || keyNode.value || '');
    }

    class JusGovMarcaAdaptadorEstree {
        static get NULL_OBJECT() {
            return Object.freeze({ ehAstExterna: () => false, normalizar: (a) => a });
        }
        static ehAstExterna(no) {
            return Boolean(no && typeof no === 'object' && typeof no.type === 'string' && !no.tipoNo);
        }

        static obterTabelaNosSuportados() {
            return NOS_SUPORTADOS;
        }

        static normalizeESTree(node) {
            return JusGovMarcaAdaptadorEstree.normalizar(node);
        }

        /* ADR-080: Normaliza qualquer padrão de parâmetro ou declaração (id, rest, default, object, array) */
        static normalizeParam(p) {
            if (p === null || p === undefined) return null;
            if (typeof p === 'string') return { kind: 'id', name: p };
            if (p.kind && ['id', 'rest', 'default', 'object', 'array'].includes(p.kind)) {
                if (p.kind === 'default') {
                    return {
                        kind: 'default',
                        left: JusGovMarcaAdaptadorEstree.normalizeParam(p.left),
                        right: JusGovMarcaAdaptadorEstree.normalizar(p.right)
                    };
                }
                if (p.kind === 'object') {
                    return {
                        kind: 'object',
                        properties: (Array.isArray(p.properties) ? p.properties : []).map((pr) =>
                            pr && pr.rest
                                ? { rest: true, name: String(pr.name || '') }
                                : { key: String((pr && pr.key) || ''), target: JusGovMarcaAdaptadorEstree.normalizeParam(pr && pr.target) }
                        )
                    };
                }
                if (p.kind === 'array') {
                    return {
                        kind: 'array',
                        elements: (Array.isArray(p.elements) ? p.elements : []).map((el) => (el ? JusGovMarcaAdaptadorEstree.normalizeParam(el) : null))
                    };
                }
                return { kind: p.kind, name: String(p.name || '') };
            }
            if (p.type === 'Identifier' || p.type === 'Id') return { kind: 'id', name: String(p.name || '') };
            if (p.type === 'RestElement') {
                const nmR = (p.argument && (p.argument.name || p.argument.nome)) ? String(p.argument.name || p.argument.nome) : '';
                return { kind: 'rest', name: nmR };
            }
            if (p.type === 'AssignmentPattern') {
                return {
                    kind: 'default',
                    left: JusGovMarcaAdaptadorEstree.normalizeParam(p.left),
                    right: JusGovMarcaAdaptadorEstree.normalizar(p.right)
                };
            }
            if (p.type === 'ObjectPattern') {
                return {
                    kind: 'object',
                    properties: (Array.isArray(p.properties) ? p.properties : []).map((prop) =>
                        prop && prop.type === 'RestElement'
                            ? { rest: true, name: String((prop.argument && prop.argument.name) || '') }
                            : { key: extrairChavePropriedade(prop && prop.key), target: JusGovMarcaAdaptadorEstree.normalizeParam(prop && prop.value) }
                    )
                };
            }
            if (p.type === 'ArrayPattern') {
                return {
                    kind: 'array',
                    elements: (Array.isArray(p.elements) ? p.elements : []).map((el) => (el ? JusGovMarcaAdaptadorEstree.normalizeParam(el) : null))
                };
            }
            throw Object.assign(new SyntaxError(`Padrão de parâmetro não suportado: ${String(p.type || p.kind || '?')}`), { codigo: 'ESTREE_PADRAO_NAO_SUPORTADO' });
        }

        static normalizar(node) {
            if (!node || typeof node !== 'object') return null;
            if (node.tipoNo) return node;
            const loc = extrairLoc(node);
            const norm = (n) => JusGovMarcaAdaptadorEstree.normalizar(n);
            const normPat = (p) => JusGovMarcaAdaptadorEstree.normalizeParam(p);

            switch (node.type) {
                case 'Program':
                    return {
                        tipoNo: 'Programa',
                        corpo: (Array.isArray(node.body) ? node.body : []).map(norm).filter(Boolean),
                        loc
                    };

                case 'Block':
                case 'BlockStatement':
                    return {
                        tipoNo: 'Bloco',
                        escopoProprio: true,
                        corpo: (Array.isArray(node.body) ? node.body : []).map(norm).filter(Boolean),
                        loc
                    };

                case 'ExpressionStatement':
                    return norm(node.expression);

                case 'EmptyStatement':
                    return { tipoNo: 'InstrucaoDesabilitada', loc };

                case 'Literal':
                    return { tipoNo: 'Literal', valor: node.value, loc };

                case 'Template':
                case 'TemplateLiteral': {
                    const quasis = (Array.isArray(node.quasis) ? node.quasis : []).map((q) =>
                        typeof q === 'string' ? q : String((q && q.value && (q.value.cooked ?? q.value.raw)) ?? '')
                    );
                    const expressoes = (Array.isArray(node.expressions) ? node.expressions : []).map(norm);
                    return {
                        tipoNo: 'TemplateString',
                        quasis,
                        expressoes,
                        loc
                    };
                }

                case 'Spread':
                case 'SpreadElement':
                    return {
                        tipoNo: 'Espalhamento',
                        argumento: norm(node.argument),
                        loc
                    };

                case 'Id':
                case 'Identifier':
                    if (node.name === 'this') return { tipoNo: 'ReferenciaThis', loc };
                    if (node.name === 'super') return { tipoNo: 'ReferenciaSuper', loc };
                    return { tipoNo: 'Identificador', nome: String(node.name || ''), loc };

                case 'ThisExpression':
                    return { tipoNo: 'ReferenciaThis', loc };

                case 'Super':
                    return { tipoNo: 'ReferenciaSuper', loc };

                case 'VarDecl': {
                    const pat = node.pattern ? normPat(node.pattern) : { kind: 'id', name: String(node.name || '') };
                    return {
                        tipoNo: 'DeclaracaoVar',
                        kind: String(node.kind || 'let'),
                        constante: String(node.kind || '') === 'const',
                        escopoLexico: true,
                        nome: pat && pat.kind === 'id' ? pat.name : String(node.name || ''),
                        padrao: pat,
                        inicializador: node.init ? norm(node.init) : null,
                        loc
                    };
                }

                case 'VariableDeclaration': {
                    const kind = String(node.kind || 'let');
                    const decls = (Array.isArray(node.declarations) ? node.declarations : []).map((d) => {
                        const pat = normPat(d && d.id);
                        return {
                            tipoNo: 'DeclaracaoVar',
                            kind,
                            constante: kind === 'const',
                            escopoLexico: true,
                            nome: pat && pat.kind === 'id' ? pat.name : '',
                            padrao: pat,
                            inicializador: (d && d.init) ? norm(d.init) : null,
                            loc: extrairLoc(d) || loc
                        };
                    });
                    if (decls.length === 0) return { tipoNo: 'InstrucaoDesabilitada', loc };
                    return decls.length === 1 ? decls[0] : { tipoNo: 'Bloco', escopoProprio: false, corpo: decls, loc };
                }

                case 'Assign':
                case 'AssignmentExpression':
                    return {
                        tipoNo: 'Atribuicao',
                        operador: String(node.op || node.operator || '='),
                        alvo: norm(node.target || node.left),
                        valor: norm(node.value || node.right),
                        loc
                    };

                case 'UpdateExpression': {
                    const opBin = node.operator === '++' ? '+' : '-';
                    const argN = norm(node.argument);
                    return {
                        tipoNo: 'Atribuicao',
                        operador: '=',
                        alvo: argN,
                        valor: {
                            tipoNo: 'ExpressaoBinaria',
                            operador: opBin,
                            esquerda: argN,
                            direita: { tipoNo: 'Literal', valor: 1, loc },
                            loc
                        },
                        loc
                    };
                }

                case 'Member':
                case 'MemberExpression': {
                    const computado = Boolean(node.computed);
                    const propBruta = node.property;
                    const propNorm = computado
                        ? (typeof propBruta === 'string' ? { tipoNo: 'Literal', valor: propBruta, loc } : norm(propBruta))
                        : extrairChavePropriedade(propBruta);
                    return {
                        tipoNo: 'AcessoMembro',
                        objeto: norm(node.object),
                        propriedade: propNorm,
                        computado,
                        loc
                    };
                }

                case 'Call':
                case 'CallExpression':
                    return {
                        tipoNo: 'Chamada',
                        chamado: norm(node.callee),
                        argumentos: (Array.isArray(node.args || node.arguments) ? (node.args || node.arguments) : []).map(norm),
                        loc
                    };

                case 'NewExpr':
                case 'NewExpression': {
                    const calN = norm(node.callee);
                    return {
                        tipoNo: 'NovaInstancia',
                        chamado: calN,
                        classeNome: (calN && calN.tipoNo === 'Identificador') ? calN.nome : '',
                        argumentos: (Array.isArray(node.args || node.arguments) ? (node.args || node.arguments) : []).map(norm),
                        loc
                    };
                }

                case 'FuncDecl':
                case 'FuncExpr':
                case 'FunctionDeclaration':
                case 'FunctionExpression':
                case 'ArrowFunctionExpression': {
                    const ehDecl = node.type === 'FuncDecl' || node.type === 'FunctionDeclaration';
                    const ehArrow = Boolean(node.isArrow || node.type === 'ArrowFunctionExpression');
                    const corpoBruto = node.body;
                    const ehBloco = corpoBruto && (corpoBruto.type === 'Block' || corpoBruto.type === 'BlockStatement' || corpoBruto.tipoNo === 'Bloco');
                    const corpoNorm = ehBloco
                        ? norm(corpoBruto)
                        : { tipoNo: 'Bloco', escopoProprio: true, corpo: [{ tipoNo: 'Retorno', valor: norm(corpoBruto), loc }], loc };
                    const nomeFn = node.name || (node.id && node.id.name) || null;
                    const padroesParams = (Array.isArray(node.params) ? node.params : []).map(normPat);
                    return {
                        tipoNo: ehDecl ? 'DeclaracaoFuncao' : 'ExpressaoFuncao',
                        nome: nomeFn ? String(nomeFn) : null,
                        parametros: padroesParams.map((pp) => (pp && pp.kind === 'id' ? pp.name : '')),
                        padroesParametros: padroesParams,
                        corpo: corpoNorm,
                        assincrona: node.async !== false,
                        ehArrow,
                        loc
                    };
                }

                case 'ClassDecl':
                case 'ClassDeclaration':
                case 'ClassExpression': {
                    const nomeCls = node.name || (node.id && node.id.name) || null;
                    const superExpr = node.superClass ? norm(node.superClass) : null;
                    const listaMetRaw = Array.isArray(node.methods)
                        ? node.methods
                        : (node.body && Array.isArray(node.body.body)
                            ? node.body.body.filter((m) => m && m.type === 'MethodDefinition')
                            : []);
                    const metodos = listaMetRaw.map((m) => {
                        const chaveM = extrairChavePropriedade(m.key);
                        const fnNode = norm(m.fn || m.value);
                        return {
                            tipoNo: 'MetodoClasse',
                            nome: chaveM,
                            kind: String(m.kind || (chaveM === 'constructor' ? 'constructor' : 'method')),
                            estatico: Boolean(m.static),
                            parametros: (fnNode && Array.isArray(fnNode.parametros)) ? fnNode.parametros : [],
                            padroesParametros: (fnNode && Array.isArray(fnNode.padroesParametros)) ? fnNode.padroesParametros : [],
                            corpo: (fnNode && fnNode.corpo) ? fnNode.corpo : { tipoNo: 'Bloco', corpo: [] },
                            loc: extrairLoc(m) || (fnNode && fnNode.loc) || loc
                        };
                    });
                    return {
                        tipoNo: 'DeclaracaoClasse',
                        nome: nomeCls ? String(nomeCls) : null,
                        classePai: (superExpr && superExpr.tipoNo === 'Identificador') ? superExpr.nome : '',
                        superExpressao: superExpr,
                        metodos,
                        loc
                    };
                }

                case 'Import':
                case 'ImportDeclaration': {
                    const fonte = typeof node.source === 'string' ? node.source : String((node.source && node.source.value) || '');
                    const especificadores = (Array.isArray(node.specifiers) ? node.specifiers : []).map((s) => ({
                        tipo: String(s.type || 'ImportSpecifier'),
                        importado: s.type === 'ImportDefaultSpecifier'
                            ? 'default'
                            : String(typeof s.imported === 'string' ? s.imported : ((s.imported && s.imported.name) || 'default')),
                        local: String(typeof s.local === 'string' ? s.local : ((s.local && s.local.name) || ''))
                    }));
                    return {
                        tipoNo: 'ImportacaoModulo',
                        origem: fonte,
                        especificadores,
                        loc
                    };
                }

                case 'Export':
                case 'ExportNamedDeclaration':
                    return {
                        tipoNo: 'ExportacaoModulo',
                        declaracao: node.declaration ? norm(node.declaration) : null,
                        especificadores: (Array.isArray(node.specifiers) ? node.specifiers : []).map((s) => ({
                            local: String(typeof s.local === 'string' ? s.local : ((s.local && s.local.name) || '')),
                            exportado: String(typeof s.exported === 'string' ? s.exported : ((s.exported && s.exported.name) || ''))
                        })),
                        loc
                    };

                case 'ExportDefault':
                case 'ExportDefaultDeclaration':
                    return {
                        tipoNo: 'ExportacaoPadrao',
                        declaracao: norm(node.declaration),
                        loc
                    };

                case 'Await':
                case 'AwaitExpression':
                    return { tipoNo: 'Esperar', argumento: norm(node.argument), loc };

                case 'If':
                case 'IfStatement':
                    return {
                        tipoNo: 'Se',
                        condicao: norm(node.test),
                        consequente: norm(node.consequent),
                        alternativo: node.alternate ? norm(node.alternate) : null,
                        loc
                    };

                case 'ConditionalExpression':
                    return {
                        tipoNo: 'ExpressaoCondicional',
                        condicao: norm(node.test),
                        consequente: norm(node.consequent),
                        alternativo: norm(node.alternate),
                        loc
                    };

                case 'While':
                case 'WhileStatement':
                    return { tipoNo: 'Enquanto', condicao: norm(node.test), corpo: norm(node.body), loc };

                case 'DoWhileStatement':
                    return { tipoNo: 'FazerEnquanto', condicao: norm(node.test), corpo: norm(node.body), loc };

                case 'For':
                case 'ForStatement':
                    return {
                        tipoNo: 'ParaClassico',
                        inicializador: node.init ? norm(node.init) : null,
                        condicao: node.test ? norm(node.test) : null,
                        atualizacao: node.update ? norm(node.update) : null,
                        corpo: norm(node.body),
                        loc
                    };

                case 'ForOfStatement': {
                    let patIter = null;
                    let varNome = '_it';
                    if (node.left && node.left.type === 'VariableDeclaration' && node.left.declarations && node.left.declarations[0]) {
                        patIter = normPat(node.left.declarations[0].id);
                        varNome = (patIter && patIter.kind === 'id') ? patIter.name : '_it';
                    } else if (node.left) {
                        patIter = normPat(node.left);
                        varNome = (patIter && patIter.kind === 'id') ? patIter.name : '_it';
                    }
                    return {
                        tipoNo: 'Para',
                        variavel: varNome,
                        padrao: patIter,
                        iteravel: norm(node.right),
                        corpo: norm(node.body),
                        loc
                    };
                }

                case 'Break':
                case 'BreakStatement':
                    return { tipoNo: 'FluxoControle', comando: 'break', loc };

                case 'Continue':
                case 'ContinueStatement':
                    return { tipoNo: 'FluxoControle', comando: 'continue', loc };

                case 'Return':
                case 'ReturnStatement':
                    return { tipoNo: 'Retorno', valor: node.argument ? norm(node.argument) : null, loc };

                case 'Throw':
                case 'ThrowStatement':
                    return { tipoNo: 'FluxoControle', comando: 'throw', alvo: norm(node.argument), loc };

                case 'Try':
                case 'TryStatement':
                    return {
                        tipoNo: 'Tentar',
                        blocoTry: norm(node.block),
                        blocoCatch: node.handler ? norm(node.handler.body) : null,
                        varCatch: (node.handler && node.handler.param) ? extrairChavePropriedade(node.handler.param) : '_err',
                        blocoFinally: node.finalizer ? norm(node.finalizer) : null,
                        loc
                    };

                case 'Binary':
                case 'BinaryExpression':
                case 'LogicalExpression':
                    return {
                        tipoNo: 'ExpressaoBinaria',
                        operador: String(node.op || node.operator || '+'),
                        esquerda: norm(node.left),
                        direita: norm(node.right),
                        loc
                    };

                case 'Unary':
                case 'UnaryExpression':
                    return {
                        tipoNo: 'ExpressaoUnaria',
                        operador: String(node.op || node.operator || '!'),
                        argumento: norm(node.argument),
                        loc
                    };

                case 'ArrayExpr':
                case 'ArrayExpression':
                    return {
                        tipoNo: 'LiteralArray',
                        elementos: (Array.isArray(node.elements) ? node.elements : []).map((el) => (el ? norm(el) : { tipoNo: 'Literal', valor: undefined, loc })),
                        loc
                    };

                case 'ObjectExpr':
                case 'ObjectExpression':
                    return {
                        tipoNo: 'LiteralObjeto',
                        propriedades: (Array.isArray(node.properties) ? node.properties : []).map((p) => {
                            if (p && (p.type === 'SpreadElement' || p.type === 'Spread')) {
                                return { espalhamento: true, argumento: norm(p.argument) };
                            }
                            return {
                                chave: extrairChavePropriedade(p && p.key),
                                computado: Boolean(p && p.computed),
                                chaveExpr: (p && p.computed) ? norm(p.key) : null,
                                valor: norm(p && p.value)
                            };
                        }),
                        loc
                    };

                default:
                    throw Object.assign(new SyntaxError(`Nó ESTree/AST não mapeado: ${String(node.type || '?')}`), { codigo: 'ESTREE_NO_NAO_SUPORTADO' });
            }
        }
    }

    return JusGovMarcaAdaptadorEstree;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "adaptador_estree";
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
            origem: "src/mod-automate/compiler/adaptador-estree.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
