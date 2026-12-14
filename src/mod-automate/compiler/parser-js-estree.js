/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/parser-js-estree.js
- Hash: 924946779f47f8a5087994510812f429
- Sign: 7afeba2b7627e8d6fd3e68ecee0fa9322a7245907052483af6aa1183e5abd182
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/parser-js-estree.js
 * - Classe Exportada: JusGovMarcaParserJsEstree (self.JusGovMarcaParserJsEstree)
 * - Métodos Públicos: tokenizar, analisar, parse
 * - Responsabilidade: Parser JavaScript moderno local e leve que converte código-fonte `.js`
 *   real diretamente em árvore ESTree (sem Acorn/Meriyah externos e sem `eval`), com suporte a:
 *   `import`/`export`/`export default`, `class`/`extends`/`super`/`static`/`get`/`set`,
 *   `function`/`async`/arrow functions, destructuring (`ObjectPattern`, `ArrayPattern`,
 *   `AssignmentPattern`, `RestElement`), `SpreadElement` (`...`), `TemplateLiteral`,
 *   `for (init; test; update)`, `for..of`, `while`, `do..while`, `if/else`, `try/catch/finally`,
 *   `throw`, `return`, `break`, `continue`, `new`, `await`, `typeof`, ternário `? :`,
 *   `++`/`--`, atribuições compostas e literais de array/objeto.
 * - Referências: ROOT-00 (CWS MV3), ROOT-24 (versão 0.0.0-dev), ADR-080, ARQ-110.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaParserJsEstree = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PALAVRAS_CHAVE = new Set([
        'let', 'const', 'var', 'function', 'async', 'await', 'class', 'extends',
        'super', 'static', 'new', 'return', 'if', 'else', 'while', 'do', 'for',
        'of', 'break', 'continue', 'try', 'catch', 'finally', 'throw', 'import',
        'export', 'default', 'from', 'as', 'true', 'false', 'null', 'undefined',
        'typeof', 'this'
    ]);

    const OP_MULTI = [
        '...', '===', '!==', '=>', '<=', '>=', '&&', '||', '??', '?.',
        '**', '++', '--', '+=', '-=', '*=', '/=', '==', '!='
    ];

    function locDe(tok) {
        const ln = (tok && tok.linha) || 1;
        const col = (tok && tok.coluna) || 0;
        return { start: { line: ln, column: col }, end: { line: ln, column: col } };
    }

    function tokenizarJs(codigoRaw) {
        const src = String(codigoRaw || '');
        const n = src.length;
        const tokens = [];
        let i = 0;
        let linha = 1;
        let col = 0;
        const pilhaTemplate = [];

        const avancar = () => {
            const ch = src[i++];
            if (ch === '\n') { linha++; col = 0; }
            else col++;
            return ch;
        };

        const lerEscape = () => {
            if (i >= n) return '';
            const c = avancar();
            if (c === 'n') return '\n';
            if (c === 'r') return '\r';
            if (c === 't') return '\t';
            if (c === 'b') return '\b';
            if (c === 'f') return '\f';
            if (c === 'u' && i + 4 <= n) {
                const hex = src.slice(i, i + 4);
                if (/^[0-9a-fA-F]{4}$/.test(hex)) {
                    for (let k = 0; k < 4; k++) avancar();
                    return String.fromCharCode(parseInt(hex, 16));
                }
            }
            return c;
        };

        const lerSegmentoTemplate = (ehInicio) => {
            const ln0 = linha, col0 = col;
            let buf = '';
            while (i < n) {
                const ch = src[i];
                if (ch === '`') {
                    avancar();
                    tokens.push({ tipo: ehInicio ? 'TEMPLATE_FULL' : 'TEMPLATE_TAIL', valor: buf, linha: ln0, coluna: col0 });
                    return;
                }
                if (ch === '$' && i + 1 < n && src[i + 1] === '{') {
                    avancar(); avancar();
                    tokens.push({ tipo: ehInicio ? 'TEMPLATE_HEAD' : 'TEMPLATE_MIDDLE', valor: buf, linha: ln0, coluna: col0 });
                    pilhaTemplate.push(0);
                    return;
                }
                if (ch === '\\') { avancar(); buf += lerEscape(); continue; }
                buf += avancar();
            }
            throw Object.assign(new SyntaxError(`Template literal não fechado na linha ${ln0}.`), { linha: ln0 });
        };

        while (i < n) {
            const ch = src[i];
            if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') { avancar(); continue; }
            if (ch === '/' && i + 1 < n && src[i + 1] === '/') {
                while (i < n && src[i] !== '\n') avancar();
                continue;
            }
            if (ch === '/' && i + 1 < n && src[i + 1] === '*') {
                avancar(); avancar();
                while (i + 1 < n && !(src[i] === '*' && src[i + 1] === '/')) avancar();
                if (i + 1 < n) { avancar(); avancar(); }
                continue;
            }
            const ln0 = linha, col0 = col;

            if (ch === '`') {
                avancar();
                lerSegmentoTemplate(true);
                continue;
            }

            if (ch === '}' && pilhaTemplate.length > 0) {
                const prof = pilhaTemplate[pilhaTemplate.length - 1];
                if (prof === 0) {
                    avancar();
                    pilhaTemplate.pop();
                    lerSegmentoTemplate(false);
                    continue;
                }
                pilhaTemplate[pilhaTemplate.length - 1] = prof - 1;
                avancar();
                tokens.push({ tipo: 'PUNCT', valor: '}', linha: ln0, coluna: col0 });
                continue;
            }
            if (ch === '{' && pilhaTemplate.length > 0) {
                pilhaTemplate[pilhaTemplate.length - 1]++;
            }

            if (ch === '"' || ch === "'") {
                const aspa = avancar();
                let str = '';
                let fechou = false;
                while (i < n) {
                    const c = src[i];
                    if (c === '\\') { avancar(); str += lerEscape(); continue; }
                    if (c === aspa) { avancar(); fechou = true; break; }
                    if (c === '\n') break;
                    str += avancar();
                }
                if (!fechou) throw Object.assign(new SyntaxError(`String não fechada na linha ${ln0}.`), { linha: ln0 });
                tokens.push({ tipo: 'STRING', valor: str, linha: ln0, coluna: col0 });
                continue;
            }

            if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < n && src[i + 1] >= '0' && src[i + 1] <= '9')) {
                let numStr = '';
                if (ch === '0' && i + 1 < n && (src[i + 1] === 'x' || src[i + 1] === 'X')) {
                    numStr += avancar() + avancar();
                    while (i < n && /[0-9a-fA-F]/.test(src[i])) numStr += avancar();
                    tokens.push({ tipo: 'NUMBER', valor: parseInt(numStr, 16), linha: ln0, coluna: col0 });
                } else {
                    let temPonto = false;
                    while (i < n && ((src[i] >= '0' && src[i] <= '9') || (!temPonto && src[i] === '.'))) {
                        if (src[i] === '.') temPonto = true;
                        numStr += avancar();
                    }
                    tokens.push({ tipo: 'NUMBER', valor: Number(numStr), linha: ln0, coluna: col0 });
                }
                continue;
            }

            if (/[A-Za-z_$\u00C0-\u024F]/.test(ch)) {
                let id = '';
                while (i < n && /[A-Za-z0-9_$\u00C0-\u024F]/.test(src[i])) id += avancar();
                tokens.push({ tipo: PALAVRAS_CHAVE.has(id) ? 'KW' : 'ID', valor: id, linha: ln0, coluna: col0 });
                continue;
            }

            let opHit = '';
            for (let oi = 0; oi < OP_MULTI.length; oi++) {
                if (src.startsWith(OP_MULTI[oi], i)) { opHit = OP_MULTI[oi]; break; }
            }
            if (opHit) {
                for (let k = 0; k < opHit.length; k++) avancar();
                tokens.push({ tipo: 'PUNCT', valor: opHit, linha: ln0, coluna: col0 });
                continue;
            }

            tokens.push({ tipo: 'PUNCT', valor: avancar(), linha: ln0, coluna: col0 });
        }

        tokens.push({ tipo: 'EOF', valor: '', linha, coluna: col });
        return tokens;
    }

    class JusGovMarcaParserJsEstree {
        static get NULL_OBJECT() { return Object.freeze({ parse: () => ({ type: 'Program', body: [] }) }); }
        static tokenizar(codigo) {
            return tokenizarJs(codigo);
        }

        static parse(codigo, opcoes = {}) {
            return new JusGovMarcaParserJsEstree().analisar(codigo, opcoes);
        }

        analisar(codigo, opcoes = {}) {
            const tokens = tokenizarJs(codigo);
            let pos = 0;

            const peek = (off = 0) => tokens[Math.min(tokens.length - 1, pos + off)];
            const next = () => tokens[Math.min(tokens.length - 1, pos++)];
            const eh = (tipo, val) => {
                const t = peek();
                if (t.tipo !== tipo) return false;
                return val === undefined ? true : t.valor === val;
            };
            const comer = (tipo, val) => {
                if (eh(tipo, val)) return next();
                return null;
            };
            const esperar = (tipo, val) => {
                const t = peek();
                if (t.tipo === tipo && (val === undefined || t.valor === val)) return next();
                throw Object.assign(
                    new SyntaxError(`Esperado "${val !== undefined ? val : tipo}" e encontrado "${t.valor || t.tipo}" na linha ${t.linha}.`),
                    { linha: t.linha, codigo: 'JS_ESTREE_PARSE_ERRO' }
                );
            };
            const consumirPontoVirgulaOpcional = () => { comer('PUNCT', ';'); };
            const lerNomeIdentOuKw = () => {
                const t = peek();
                if (t.tipo === 'ID' || t.tipo === 'KW') return next().valor;
                throw Object.assign(new SyntaxError(`Identificador esperado na linha ${t.linha}.`), { linha: t.linha });
            };

            /* ======================== PADRÕES (DESTRUCTURING / REST / DEFAULT) ======================== */
            const parsePattern = (permitirDefault = true) => {
                const t0 = peek();
                let alvo = null;
                if (eh('PUNCT', '...')) {
                    const tR = next();
                    const arg = parsePattern(false);
                    return { type: 'RestElement', argument: arg, loc: locDe(tR) };
                }
                if (eh('PUNCT', '{')) {
                    const tOb = next();
                    const props = [];
                    while (!eh('PUNCT', '}') && !eh('EOF')) {
                        if (eh('PUNCT', '...')) {
                            const tRest = next();
                            const idRest = esperar('ID');
                            props.push({ type: 'RestElement', argument: { type: 'Identifier', name: idRest.valor, loc: locDe(idRest) }, loc: locDe(tRest) });
                        } else {
                            const tK = peek();
                            let keyNode;
                            if (tK.tipo === 'STRING' || tK.tipo === 'NUMBER') {
                                next();
                                keyNode = { type: 'Literal', value: tK.valor, loc: locDe(tK) };
                            } else {
                                const nmK = lerNomeIdentOuKw();
                                keyNode = { type: 'Identifier', name: nmK, loc: locDe(tK) };
                            }
                            let valPat;
                            if (comer('PUNCT', ':')) {
                                valPat = parsePattern(true);
                            } else {
                                const idSh = { type: 'Identifier', name: String(keyNode.name || keyNode.value), loc: keyNode.loc };
                                if (comer('PUNCT', '=')) {
                                    valPat = { type: 'AssignmentPattern', left: idSh, right: parseAssignment(), loc: idSh.loc };
                                } else {
                                    valPat = idSh;
                                }
                            }
                            props.push({ type: 'Property', key: keyNode, value: valPat, shorthand: false, computed: false, loc: locDe(tK) });
                        }
                        if (!comer('PUNCT', ',')) break;
                    }
                    esperar('PUNCT', '}');
                    alvo = { type: 'ObjectPattern', properties: props, loc: locDe(tOb) };
                } else if (eh('PUNCT', '[')) {
                    const tAr = next();
                    const els = [];
                    while (!eh('PUNCT', ']') && !eh('EOF')) {
                        if (eh('PUNCT', ',')) {
                            els.push(null);
                            next();
                            continue;
                        }
                        els.push(parsePattern(true));
                        if (!comer('PUNCT', ',')) break;
                    }
                    esperar('PUNCT', ']');
                    alvo = { type: 'ArrayPattern', elements: els, loc: locDe(tAr) };
                } else {
                    const idT = esperar('ID');
                    alvo = { type: 'Identifier', name: idT.valor, loc: locDe(idT) };
                }

                if (permitirDefault && comer('PUNCT', '=')) {
                    return { type: 'AssignmentPattern', left: alvo, right: parseAssignment(), loc: locDe(t0) };
                }
                return alvo;
            };

            const parseListaParams = () => {
                esperar('PUNCT', '(');
                const params = [];
                while (!eh('PUNCT', ')') && !eh('EOF')) {
                    params.push(parsePattern(true));
                    if (!comer('PUNCT', ',')) break;
                }
                esperar('PUNCT', ')');
                return params;
            };

            /* ======================== DECLARAÇÕES & COMANDOS ======================== */
            const parseBlock = () => {
                const t0 = esperar('PUNCT', '{');
                const body = [];
                while (!eh('PUNCT', '}') && !eh('EOF')) {
                    body.push(parseStatement());
                }
                esperar('PUNCT', '}');
                return { type: 'BlockStatement', body, loc: locDe(t0) };
            };

            const parseVarDecl = (exigirPontoVirgula = true) => {
                const tK = next(); // let | const | var
                const kind = tK.valor;
                const declarations = [];
                while (true) {
                    const tD = peek();
                    const idPat = parsePattern(false);
                    let init = null;
                    if (comer('PUNCT', '=')) init = parseAssignment();
                    declarations.push({ type: 'VariableDeclarator', id: idPat, init, loc: locDe(tD) });
                    if (!comer('PUNCT', ',')) break;
                }
                if (exigirPontoVirgula) consumirPontoVirgulaOpcional();
                return { type: 'VariableDeclaration', kind, declarations, loc: locDe(tK) };
            };

            const parseFunction = (ehExpr, ehAsync) => {
                const t0 = esperar('KW', 'function');
                let idNode = null;
                if (peek().tipo === 'ID') {
                    const tNm = next();
                    idNode = { type: 'Identifier', name: tNm.valor, loc: locDe(tNm) };
                }
                const params = parseListaParams();
                const body = parseBlock();
                return {
                    type: ehExpr ? 'FunctionExpression' : 'FunctionDeclaration',
                    id: idNode,
                    params,
                    body,
                    async: Boolean(ehAsync),
                    loc: locDe(t0)
                };
            };

            const parseClass = (ehExpr) => {
                const t0 = esperar('KW', 'class');
                let idNode = null;
                if (peek().tipo === 'ID') {
                    const tNm = next();
                    idNode = { type: 'Identifier', name: tNm.valor, loc: locDe(tNm) };
                }
                let superClass = null;
                if (comer('KW', 'extends')) {
                    superClass = parsePostfix();
                }
                esperar('PUNCT', '{');
                const bodyMets = [];
                while (!eh('PUNCT', '}') && !eh('EOF')) {
                    if (comer('PUNCT', ';')) continue;
                    const tM = peek();
                    let isStatic = false;
                    let isAsync = false;
                    let kind = 'method';
                    if (eh('KW', 'static') && peek(1).valor !== '(') { next(); isStatic = true; }
                    if (eh('KW', 'async') && peek(1).valor !== '(') { next(); isAsync = true; }
                    if ((peek().valor === 'get' || peek().valor === 'set') && peek(1).valor !== '(') {
                        kind = next().valor;
                    }
                    const tK = peek();
                    let keyNode;
                    if (tK.tipo === 'STRING' || tK.tipo === 'NUMBER') {
                        next();
                        keyNode = { type: 'Literal', value: tK.valor, loc: locDe(tK) };
                    } else {
                        const nmM = lerNomeIdentOuKw();
                        keyNode = { type: 'Identifier', name: nmM, loc: locDe(tK) };
                    }
                    if (keyNode.name === 'constructor' && !isStatic) kind = 'constructor';
                    const params = parseListaParams();
                    const corpoM = parseBlock();
                    bodyMets.push({
                        type: 'MethodDefinition',
                        key: keyNode,
                        kind,
                        static: isStatic,
                        computed: false,
                        value: { type: 'FunctionExpression', id: null, params, body: corpoM, async: isAsync, loc: locDe(tM) },
                        loc: locDe(tM)
                    });
                }
                esperar('PUNCT', '}');
                return {
                    type: ehExpr ? 'ClassExpression' : 'ClassDeclaration',
                    id: idNode,
                    superClass,
                    body: { type: 'ClassBody', body: bodyMets, loc: locDe(t0) },
                    loc: locDe(t0)
                };
            };

            const parseImport = () => {
                const t0 = esperar('KW', 'import');
                const specifiers = [];
                if (peek().tipo === 'STRING') {
                    const tS = next();
                    consumirPontoVirgulaOpcional();
                    return { type: 'ImportDeclaration', specifiers, source: { type: 'Literal', value: tS.valor, loc: locDe(tS) }, loc: locDe(t0) };
                }
                if (peek().tipo === 'ID') {
                    const tDef = next();
                    specifiers.push({ type: 'ImportDefaultSpecifier', local: { type: 'Identifier', name: tDef.valor, loc: locDe(tDef) } });
                    comer('PUNCT', ',');
                }
                if (comer('PUNCT', '*')) {
                    esperar('KW', 'as');
                    const tNs = esperar('ID');
                    specifiers.push({ type: 'ImportNamespaceSpecifier', local: { type: 'Identifier', name: tNs.valor, loc: locDe(tNs) } });
                } else if (comer('PUNCT', '{')) {
                    while (!eh('PUNCT', '}') && !eh('EOF')) {
                        const tImp = peek();
                        const nmImp = lerNomeIdentOuKw();
                        let nmLoc = nmImp;
                        if (comer('KW', 'as')) nmLoc = esperar('ID').valor;
                        specifiers.push({
                            type: 'ImportSpecifier',
                            imported: { type: 'Identifier', name: nmImp, loc: locDe(tImp) },
                            local: { type: 'Identifier', name: nmLoc, loc: locDe(tImp) }
                        });
                        if (!comer('PUNCT', ',')) break;
                    }
                    esperar('PUNCT', '}');
                }
                esperar('KW', 'from');
                const tSrc = esperar('STRING');
                consumirPontoVirgulaOpcional();
                return { type: 'ImportDeclaration', specifiers, source: { type: 'Literal', value: tSrc.valor, loc: locDe(tSrc) }, loc: locDe(t0) };
            };

            const parseExport = () => {
                const t0 = esperar('KW', 'export');
                if (comer('KW', 'default')) {
                    let decl;
                    if (eh('KW', 'class')) decl = parseClass(false);
                    else if (eh('KW', 'function')) decl = parseFunction(false, false);
                    else if (eh('KW', 'async') && peek(1).valor === 'function') { next(); decl = parseFunction(false, true); }
                    else { decl = parseAssignment(); consumirPontoVirgulaOpcional(); }
                    return { type: 'ExportDefaultDeclaration', declaration: decl, loc: locDe(t0) };
                }
                if (comer('PUNCT', '{')) {
                    const specs = [];
                    while (!eh('PUNCT', '}') && !eh('EOF')) {
                        const tL = esperar('ID');
                        let nmExp = tL.valor;
                        if (comer('KW', 'as')) nmExp = lerNomeIdentOuKw();
                        specs.push({
                            type: 'ExportSpecifier',
                            local: { type: 'Identifier', name: tL.valor, loc: locDe(tL) },
                            exported: { type: 'Identifier', name: nmExp, loc: locDe(tL) }
                        });
                        if (!comer('PUNCT', ',')) break;
                    }
                    esperar('PUNCT', '}');
                    consumirPontoVirgulaOpcional();
                    return { type: 'ExportNamedDeclaration', declaration: null, specifiers: specs, loc: locDe(t0) };
                }
                let declaration = null;
                if (eh('KW', 'let') || eh('KW', 'const') || eh('KW', 'var')) declaration = parseVarDecl(true);
                else if (eh('KW', 'class')) declaration = parseClass(false);
                else if (eh('KW', 'function')) declaration = parseFunction(false, false);
                else if (eh('KW', 'async') && peek(1).valor === 'function') { next(); declaration = parseFunction(false, true); }
                else throw Object.assign(new SyntaxError(`Exportação inválida na linha ${t0.linha}.`), { linha: t0.linha });
                return { type: 'ExportNamedDeclaration', declaration, specifiers: [], loc: locDe(t0) };
            };

            const parseStatement = () => {
                const t = peek();
                if (eh('PUNCT', ';')) { next(); return { type: 'EmptyStatement', loc: locDe(t) }; }
                if (eh('PUNCT', '{')) return parseBlock();
                if (eh('KW', 'import')) return parseImport();
                if (eh('KW', 'export')) return parseExport();
                if (eh('KW', 'let') || eh('KW', 'const') || eh('KW', 'var')) return parseVarDecl(true);
                if (eh('KW', 'class')) return parseClass(false);
                if (eh('KW', 'function')) return parseFunction(false, false);
                if (eh('KW', 'async') && peek(1).tipo === 'KW' && peek(1).valor === 'function') { next(); return parseFunction(false, true); }

                if (eh('KW', 'if')) {
                    const t0 = next();
                    esperar('PUNCT', '(');
                    const test = parseExpression();
                    esperar('PUNCT', ')');
                    const consequent = parseStatement();
                    const alternate = comer('KW', 'else') ? parseStatement() : null;
                    return { type: 'IfStatement', test, consequent, alternate, loc: locDe(t0) };
                }
                if (eh('KW', 'while')) {
                    const t0 = next();
                    esperar('PUNCT', '(');
                    const test = parseExpression();
                    esperar('PUNCT', ')');
                    const body = parseStatement();
                    return { type: 'WhileStatement', test, body, loc: locDe(t0) };
                }
                if (eh('KW', 'do')) {
                    const t0 = next();
                    const body = parseStatement();
                    esperar('KW', 'while');
                    esperar('PUNCT', '(');
                    const test = parseExpression();
                    esperar('PUNCT', ')');
                    consumirPontoVirgulaOpcional();
                    return { type: 'DoWhileStatement', body, test, loc: locDe(t0) };
                }
                if (eh('KW', 'for')) {
                    const t0 = next();
                    esperar('PUNCT', '(');
                    let init = null;
                    if (!eh('PUNCT', ';')) {
                        if (eh('KW', 'let') || eh('KW', 'const') || eh('KW', 'var')) {
                            init = parseVarDecl(false);
                            if (comer('KW', 'of')) {
                                const right = parseExpression();
                                esperar('PUNCT', ')');
                                return { type: 'ForOfStatement', left: init, right, body: parseStatement(), loc: locDe(t0) };
                            }
                        } else {
                            init = parseExpression();
                            if (comer('KW', 'of')) {
                                const right = parseExpression();
                                esperar('PUNCT', ')');
                                return { type: 'ForOfStatement', left: init, right, body: parseStatement(), loc: locDe(t0) };
                            }
                        }
                    }
                    esperar('PUNCT', ';');
                    const test = eh('PUNCT', ';') ? null : parseExpression();
                    esperar('PUNCT', ';');
                    const update = eh('PUNCT', ')') ? null : parseExpression();
                    esperar('PUNCT', ')');
                    const body = parseStatement();
                    return { type: 'ForStatement', init, test, update, body, loc: locDe(t0) };
                }
                if (eh('KW', 'try')) {
                    const t0 = next();
                    const block = parseBlock();
                    let handler = null;
                    if (comer('KW', 'catch')) {
                        let param = null;
                        if (comer('PUNCT', '(')) {
                            const idE = esperar('ID');
                            param = { type: 'Identifier', name: idE.valor, loc: locDe(idE) };
                            esperar('PUNCT', ')');
                        }
                        handler = { type: 'CatchClause', param, body: parseBlock(), loc: locDe(t0) };
                    }
                    const finalizer = comer('KW', 'finally') ? parseBlock() : null;
                    return { type: 'TryStatement', block, handler, finalizer, loc: locDe(t0) };
                }
                if (eh('KW', 'return')) {
                    const t0 = next();
                    let argument = null;
                    if (!eh('PUNCT', ';') && !eh('PUNCT', '}') && !eh('EOF') && peek().linha === t0.linha) {
                        argument = parseExpression();
                    }
                    consumirPontoVirgulaOpcional();
                    return { type: 'ReturnStatement', argument, loc: locDe(t0) };
                }
                if (eh('KW', 'throw')) {
                    const t0 = next();
                    const argument = parseExpression();
                    consumirPontoVirgulaOpcional();
                    return { type: 'ThrowStatement', argument, loc: locDe(t0) };
                }
                if (eh('KW', 'break')) {
                    const t0 = next();
                    consumirPontoVirgulaOpcional();
                    return { type: 'BreakStatement', loc: locDe(t0) };
                }
                if (eh('KW', 'continue')) {
                    const t0 = next();
                    consumirPontoVirgulaOpcional();
                    return { type: 'ContinueStatement', loc: locDe(t0) };
                }
                const expr = parseExpression();
                consumirPontoVirgulaOpcional();
                return { type: 'ExpressionStatement', expression: expr, loc: expr.loc || locDe(t) };
            };

            /* ======================== EXPRESSÕES & PRECEDÊNCIA ======================== */
            const parseExpression = () => parseAssignment();

            const tentarParseArrow = () => {
                const salvo = pos;
                const t0 = peek();
                let ehAsync = false;
                if (eh('KW', 'async')) { ehAsync = true; next(); }
                try {
                    let params = null;
                    if (peek().tipo === 'ID' && peek(1).tipo === 'PUNCT' && peek(1).valor === '=>') {
                        const tId = next();
                        params = [{ type: 'Identifier', name: tId.valor, loc: locDe(tId) }];
                    } else if (eh('PUNCT', '(')) {
                        params = parseListaParams();
                    } else {
                        pos = salvo;
                        return null;
                    }
                    if (!comer('PUNCT', '=>')) {
                        pos = salvo;
                        return null;
                    }
                    const body = eh('PUNCT', '{') ? parseBlock() : parseAssignment();
                    return { type: 'ArrowFunctionExpression', id: null, params, body, async: ehAsync, loc: locDe(t0) };
                } catch (_) {
                    pos = salvo;
                    return null;
                }
            };

            const parseAssignment = () => {
                const arrow = tentarParseArrow();
                if (arrow) return arrow;
                const left = parseConditional();
                const tOp = peek();
                if (tOp.tipo === 'PUNCT' && ['=', '+=', '-=', '*=', '/='].includes(tOp.valor)) {
                    next();
                    const right = parseAssignment();
                    return { type: 'AssignmentExpression', operator: tOp.valor, left, right, loc: left.loc || locDe(tOp) };
                }
                return left;
            };

            const parseConditional = () => {
                const test = parseNullishOr();
                if (comer('PUNCT', '?')) {
                    const consequent = parseAssignment();
                    esperar('PUNCT', ':');
                    const alternate = parseAssignment();
                    return { type: 'ConditionalExpression', test, consequent, alternate, loc: test.loc };
                }
                return test;
            };

            const parseNullishOr = () => {
                let left = parseAnd();
                while (eh('PUNCT', '||') || eh('PUNCT', '??')) {
                    const op = next().valor;
                    left = { type: 'LogicalExpression', operator: op, left, right: parseAnd(), loc: left.loc };
                }
                return left;
            };

            const parseAnd = () => {
                let left = parseEquality();
                while (eh('PUNCT', '&&')) {
                    const op = next().valor;
                    left = { type: 'LogicalExpression', operator: op, left, right: parseEquality(), loc: left.loc };
                }
                return left;
            };

            const parseEquality = () => {
                let left = parseRelational();
                while (eh('PUNCT', '===') || eh('PUNCT', '!==') || eh('PUNCT', '==') || eh('PUNCT', '!=')) {
                    const op = next().valor;
                    left = { type: 'BinaryExpression', operator: op, left, right: parseRelational(), loc: left.loc };
                }
                return left;
            };

            const parseRelational = () => {
                let left = parseAdditive();
                while (eh('PUNCT', '<') || eh('PUNCT', '<=') || eh('PUNCT', '>') || eh('PUNCT', '>=')) {
                    const op = next().valor;
                    left = { type: 'BinaryExpression', operator: op, left, right: parseAdditive(), loc: left.loc };
                }
                return left;
            };

            const parseAdditive = () => {
                let left = parseMultiplicative();
                while (eh('PUNCT', '+') || eh('PUNCT', '-')) {
                    const op = next().valor;
                    left = { type: 'BinaryExpression', operator: op, left, right: parseMultiplicative(), loc: left.loc };
                }
                return left;
            };

            const parseMultiplicative = () => {
                let left = parseUnary();
                while (eh('PUNCT', '*') || eh('PUNCT', '/') || eh('PUNCT', '%') || eh('PUNCT', '**')) {
                    const op = next().valor;
                    left = { type: 'BinaryExpression', operator: op, left, right: parseUnary(), loc: left.loc };
                }
                return left;
            };

            const parseUnary = () => {
                const t = peek();
                if (eh('KW', 'await')) { next(); return { type: 'AwaitExpression', argument: parseUnary(), loc: locDe(t) }; }
                if (eh('KW', 'typeof') || eh('PUNCT', '!') || eh('PUNCT', '-') || eh('PUNCT', '+')) {
                    const op = next().valor;
                    return { type: 'UnaryExpression', operator: op, prefix: true, argument: parseUnary(), loc: locDe(t) };
                }
                if (eh('PUNCT', '++') || eh('PUNCT', '--')) {
                    const op = next().valor;
                    return { type: 'UpdateExpression', operator: op, prefix: true, argument: parseUnary(), loc: locDe(t) };
                }
                return parsePostfix();
            };

            const parseArgsChamada = () => {
                esperar('PUNCT', '(');
                const args = [];
                while (!eh('PUNCT', ')') && !eh('EOF')) {
                    if (eh('PUNCT', '...')) {
                        const tS = next();
                        args.push({ type: 'SpreadElement', argument: parseAssignment(), loc: locDe(tS) });
                    } else {
                        args.push(parseAssignment());
                    }
                    if (!comer('PUNCT', ',')) break;
                }
                esperar('PUNCT', ')');
                return args;
            };

            const parsePostfix = () => {
                let expr = parsePrimary();
                while (true) {
                    if (eh('PUNCT', '.') || eh('PUNCT', '?.')) {
                        const tDot = next();
                        if (tDot.valor === '?.' && eh('PUNCT', '[')) {
                            next();
                            const prop = parseExpression();
                            esperar('PUNCT', ']');
                            expr = { type: 'MemberExpression', object: expr, property: prop, computed: true, optional: true, loc: expr.loc };
                            continue;
                        }
                        if (tDot.valor === '?.' && eh('PUNCT', '(')) {
                            expr = { type: 'CallExpression', callee: expr, arguments: parseArgsChamada(), optional: true, loc: expr.loc };
                            continue;
                        }
                        const tP = peek();
                        const nmP = lerNomeIdentOuKw();
                        expr = { type: 'MemberExpression', object: expr, property: { type: 'Identifier', name: nmP, loc: locDe(tP) }, computed: false, optional: tDot.valor === '?.', loc: expr.loc };
                    } else if (comer('PUNCT', '[')) {
                        const prop = parseExpression();
                        esperar('PUNCT', ']');
                        expr = { type: 'MemberExpression', object: expr, property: prop, computed: true, loc: expr.loc };
                    } else if (eh('PUNCT', '(')) {
                        expr = { type: 'CallExpression', callee: expr, arguments: parseArgsChamada(), loc: expr.loc };
                    } else if ((eh('PUNCT', '++') || eh('PUNCT', '--')) && peek().linha === (expr.loc ? expr.loc.start.line : peek().linha)) {
                        const opU = next().valor;
                        expr = { type: 'UpdateExpression', operator: opU, prefix: false, argument: expr, loc: expr.loc };
                    } else {
                        break;
                    }
                }
                return expr;
            };

            const parsePrimary = () => {
                const t = peek();
                if (t.tipo === 'NUMBER' || t.tipo === 'STRING') { next(); return { type: 'Literal', value: t.valor, loc: locDe(t) }; }
                if (eh('KW', 'true')) { next(); return { type: 'Literal', value: true, loc: locDe(t) }; }
                if (eh('KW', 'false')) { next(); return { type: 'Literal', value: false, loc: locDe(t) }; }
                if (eh('KW', 'null')) { next(); return { type: 'Literal', value: null, loc: locDe(t) }; }
                if (eh('KW', 'undefined')) { next(); return { type: 'Literal', value: undefined, loc: locDe(t) }; }
                if (eh('KW', 'this')) { next(); return { type: 'ThisExpression', loc: locDe(t) }; }
                if (eh('KW', 'super')) { next(); return { type: 'Super', loc: locDe(t) }; }
                if (eh('KW', 'new')) {
                    const tN = next();
                    let callee = parsePrimary();
                    while (eh('PUNCT', '.') || eh('PUNCT', '[')) {
                        if (comer('PUNCT', '.')) {
                            const tP = peek();
                            callee = { type: 'MemberExpression', object: callee, property: { type: 'Identifier', name: lerNomeIdentOuKw(), loc: locDe(tP) }, computed: false, loc: callee.loc };
                        } else if (comer('PUNCT', '[')) {
                            const pr = parseExpression();
                            esperar('PUNCT', ']');
                            callee = { type: 'MemberExpression', object: callee, property: pr, computed: true, loc: callee.loc };
                        }
                    }
                    const args = eh('PUNCT', '(') ? parseArgsChamada() : [];
                    return { type: 'NewExpression', callee, arguments: args, loc: locDe(tN) };
                }
                if (eh('KW', 'function')) return parseFunction(true, false);
                if (eh('KW', 'async') && peek(1).valor === 'function') { next(); return parseFunction(true, true); }
                if (eh('KW', 'class')) return parseClass(true);

                if (t.tipo === 'TEMPLATE_FULL') {
                    next();
                    return { type: 'TemplateLiteral', quasis: [{ type: 'TemplateElement', value: { cooked: t.valor, raw: t.valor }, tail: true }], expressions: [], loc: locDe(t) };
                }
                if (t.tipo === 'TEMPLATE_HEAD') {
                    next();
                    const quasis = [{ type: 'TemplateElement', value: { cooked: t.valor, raw: t.valor }, tail: false }];
                    const expressions = [];
                    while (true) {
                        expressions.push(parseExpression());
                        const tSeg = peek();
                        if (tSeg.tipo === 'TEMPLATE_MIDDLE') {
                            next();
                            quasis.push({ type: 'TemplateElement', value: { cooked: tSeg.valor, raw: tSeg.valor }, tail: false });
                        } else if (tSeg.tipo === 'TEMPLATE_TAIL') {
                            next();
                            quasis.push({ type: 'TemplateElement', value: { cooked: tSeg.valor, raw: tSeg.valor }, tail: true });
                            break;
                        } else {
                            throw Object.assign(new SyntaxError(`Esperado fechamento de template literal na linha ${tSeg.linha}.`), { linha: tSeg.linha });
                        }
                    }
                    return { type: 'TemplateLiteral', quasis, expressions, loc: locDe(t) };
                }

                if (eh('PUNCT', '[')) {
                    const tA = next();
                    const elements = [];
                    while (!eh('PUNCT', ']') && !eh('EOF')) {
                        if (eh('PUNCT', ',')) { elements.push(null); next(); continue; }
                        if (eh('PUNCT', '...')) {
                            const tS = next();
                            elements.push({ type: 'SpreadElement', argument: parseAssignment(), loc: locDe(tS) });
                        } else {
                            elements.push(parseAssignment());
                        }
                        if (!comer('PUNCT', ',')) break;
                    }
                    esperar('PUNCT', ']');
                    return { type: 'ArrayExpression', elements, loc: locDe(tA) };
                }

                if (eh('PUNCT', '{')) {
                    const tO = next();
                    const properties = [];
                    while (!eh('PUNCT', '}') && !eh('EOF')) {
                        if (eh('PUNCT', '...')) {
                            const tS = next();
                            properties.push({ type: 'SpreadElement', argument: parseAssignment(), loc: locDe(tS) });
                        } else {
                            const tK = peek();
                            let computed = false;
                            let keyNode;
                            if (comer('PUNCT', '[')) {
                                computed = true;
                                keyNode = parseExpression();
                                esperar('PUNCT', ']');
                            } else if (tK.tipo === 'STRING' || tK.tipo === 'NUMBER') {
                                next();
                                keyNode = { type: 'Literal', value: tK.valor, loc: locDe(tK) };
                            } else {
                                const nmK = lerNomeIdentOuKw();
                                keyNode = { type: 'Identifier', name: nmK, loc: locDe(tK) };
                            }
                            let valNode;
                            if (comer('PUNCT', ':')) {
                                valNode = parseAssignment();
                            } else if (eh('PUNCT', '(')) {
                                const mParams = parseListaParams();
                                const mBody = parseBlock();
                                valNode = { type: 'FunctionExpression', id: null, params: mParams, body: mBody, async: false, loc: locDe(tK) };
                            } else {
                                valNode = { type: 'Identifier', name: String(keyNode.name || keyNode.value), loc: keyNode.loc };
                            }
                            properties.push({ type: 'Property', key: keyNode, value: valNode, computed, loc: locDe(tK) });
                        }
                        if (!comer('PUNCT', ',')) break;
                    }
                    esperar('PUNCT', '}');
                    return { type: 'ObjectExpression', properties, loc: locDe(tO) };
                }

                if (comer('PUNCT', '(')) {
                    const inner = parseExpression();
                    esperar('PUNCT', ')');
                    return inner;
                }

                if (t.tipo === 'ID' || t.tipo === 'KW') {
                    next();
                    return { type: 'Identifier', name: t.valor, loc: locDe(t) };
                }

                throw Object.assign(new SyntaxError(`Token inesperado "${t.valor || t.tipo}" na linha ${t.linha}.`), { linha: t.linha, codigo: 'JS_ESTREE_PARSE_ERRO' });
            };

            const tIni = peek();
            const body = [];
            while (!eh('EOF')) {
                body.push(parseStatement());
            }
            return {
                type: 'Program',
                sourceType: String(opcoes.sourceType || 'module'),
                body,
                loc: locDe(tIni)
            };
        }
    }

    return JusGovMarcaParserJsEstree;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "parser_js_estree";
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
            origem: "src/mod-automate/compiler/parser-js-estree.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
