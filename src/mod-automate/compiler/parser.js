/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/parser.js
- Hash: 3315d4ee09f8cbd5bf4358cef76a176a
- Sign: e0a51c301e01b248c86ddffc71faec9ff4cc99717a56668b7877135a154a9d4d
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/parser.js
 * - Classe Exportada: JusGovMarcaParser (UMD/IIFE)
 * - Responsabilidade: Camada 1 do Compilador Marca - Análise Sintática formal por descida recursiva
 *   construindo a AST canônica com recuperação de erros (panic-mode).
 * - Referências: ADR-012, ARQ-24, ROOT-40, ADR-205, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./lexer.js'), require('./ast.js'));
    } else {
        root.JusGovMarcaParser = factory(root.JusGovMarcaLexer, root.JusGovMarcaAst);
    }
}(typeof self !== 'undefined' ? self : this, function (LexerCls, Ast) {
    'use strict';

    class JusGovMarcaParser {
        static get NULL_OBJECT() {
            return Object.freeze({ analisarCodigo: () => ({ ast: { tipoNo: 'Programa', corpo: [] }, erros: [], totalTokens: 0 }), analisarDocumentoMarkdown: () => ({ ast: { tipoNo: 'Programa', corpo: [] }, erros: [], totalTokens: 0, totalBlocos: 0 }) });
        }
        constructor(opcoes = {}) {
            this._lexer = opcoes.lexer || (typeof LexerCls === 'function' ? new LexerCls() : null);
            this._ast = opcoes.ast || Ast;
        }

        parsear(lexResOuCodigo, arquivo = 'script.marca') { return (lexResOuCodigo && Array.isArray(lexResOuCodigo.tokens)) ? this.analisarCodigo('', { arquivo, _lexResPre: lexResOuCodigo }) : this.analisarCodigo(String(lexResOuCodigo || ''), { arquivo }); }

        analisarCodigo(codigo, opcoes = {}) {
            const arquivo = String(opcoes.arquivo || 'script.marca');
            /* ADR-218: Suporte nativo a Marca v2 Estilo Algoritmo Condensado + Pascal (BEGIN..END / EXPR / IF..ELSEIF..ELIF..ELSE THEN) */
            const NormV2 = (typeof self !== 'undefined' && self.JusGovMarcaNormalizadorSintaxe) || (typeof window !== 'undefined' && window.JusGovMarcaNormalizadorSintaxe) || null;
            const codigoCompilavel = (!opcoes.somenteExpressao && NormV2 && typeof NormV2.desugarMarcaPascal === 'function')
                ? NormV2.desugarMarcaPascal(codigo)
                : codigo;
            const lexRes = (opcoes && opcoes._lexResPre) ? opcoes._lexResPre : this._lexer.tokenizar(codigoCompilavel, opcoes);
            const tokens = lexRes.tokens;
            const erros = lexRes.erros.slice();
            let pos = 0;

            const atual = () => tokens[pos] || tokens[tokens.length - 1];
            const espiar = (k = 1) => tokens[pos + k] || tokens[tokens.length - 1];
            const ehFim = () => atual().tipo === 'EOF';
            const consumir = () => { const tk = atual(); if (!ehFim()) pos++; return tk; };
            const pularQuebras = () => { while (!ehFim() && (atual().tipo === 'NEWLINE' || (atual().tipo === 'PUNCT' && atual().lexema === ';'))) pos++; };
            const consumirSe = (tipo, lexema = null) => {
                const tk = atual();
                if (tk.tipo === tipo && (lexema === null || tk.lexema === lexema)) { pos++; return tk; }
                return null;
            };
            const aceitar = (tipo, lexema = null) => consumirSe(tipo === 'PUNC' ? 'PUNCT' : tipo, lexema);
            const exigir = (tipo, lexema, codigoErr, msg) => {
                const tk = consumirSe(tipo, lexema);
                if (tk) return tk;
                const a = atual();
                erros.push({ severidade: 'erro', fase: 'sintatico', codigo: codigoErr, mensagem: msg + ` (encontrado "${a.lexema || a.tipo}").`, arquivo, linha: a.linha, coluna: a.coluna });
                return null;
            };
            const sincronizar = () => {
                while (!ehFim()) {
                    const tk = atual();
                    if (tk.tipo === 'NEWLINE' || tk.lexema === ';' || tk.lexema === '}') { if (tk.lexema !== '}') pos++; return; }
                    if (tk.tipo === 'KEYWORD' && ['if', 'while', 'for', 'do', 'loop', 'switch', 'match', 'try', 'retry', 'parallel', 'var', 'let', 'const', 'function', 'class', 'defer', 'unset', 'delete', 'signal', 'effect', 'import', 'export', 'return', 'with', 'scope', 'spawn', 'on', 'off'].includes(tk.lexema)) return;
                    pos++;
                }
            };

            const lerListaArgumentos = () => {
                const args = [];
                pularQuebras();
                if (atual().lexema === ')') return args;
                while (!ehFim() && atual().lexema !== ')') {
                    pularQuebras();
                    const tkIni = atual();
                    if (tkIni.tipo === 'OPERATOR' && tkIni.lexema === '...') {
                        pos++; args.push(this._ast.espalhamento(lerExpressao(), tkIni));
                    } else if ((tkIni.tipo === 'IDENT' || tkIni.tipo === 'KEYWORD') && espiar(1).tipo === 'OPERATOR' && espiar(1).lexema === '=') {
                        const nomeArg = tkIni.lexema; pos += 2;
                        args.push(this._ast.argumentoNomeado(nomeArg, lerExpressao(), tkIni));
                    } else {
                        args.push(lerExpressao());
                    }
                    pularQuebras();
                    if (!consumirSe('PUNCT', ',')) break;
                }
                return args;
            };

            /* ADR-226: Helpers unificados (Destructuring, Parâmetros de Função/Método/Lambda e Switch/Match) */
            const lerPadraoDestr = () => {
                const tP = atual();
                if (tP.tipo === 'PUNCT' && tP.lexema === '[') {
                    pos++; const elements = [];
                    while (!ehFim() && atual().lexema !== ']') {
                        if (consumirSe('OPERATOR', '...')) {
                            const rTk = consumir(); elements.push({ kind: 'rest', name: String(rTk.lexema || '_rest') });
                        } else {
                            let elP = lerPadraoDestr();
                            if (consumirSe('OPERATOR', '=')) elP = { kind: 'default', left: elP, right: lerExpressao() };
                            elements.push(elP);
                        }
                        if (!consumirSe('PUNCT', ',')) break;
                    }
                    exigir('PUNCT', ']', 'SIN_DESTR_ARR_FECHA', 'Esperado "]" ao fechar desestruturação de array');
                    return { kind: 'array', elements };
                }
                if (tP.tipo === 'PUNCT' && tP.lexema === '{') {
                    pos++; const properties = [];
                    while (!ehFim() && atual().lexema !== '}') {
                        if (consumirSe('OPERATOR', '...')) {
                            const rTk = consumir(); properties.push({ rest: true, name: String(rTk.lexema || '_rest') });
                        } else {
                            const kTk = consumir();
                            const keyNm = String(kTk.lexema || '').replace(/^\$+_?/, '');
                            let targetP = { kind: 'id', name: String(kTk.lexema || keyNm) };
                            if (consumirSe('PUNCT', ':')) targetP = lerPadraoDestr();
                            if (consumirSe('OPERATOR', '=')) targetP = { kind: 'default', left: targetP, right: lerExpressao() };
                            properties.push({ key: keyNm, target: targetP });
                        }
                        if (!consumirSe('PUNCT', ',')) break;
                    }
                    exigir('PUNCT', '}', 'SIN_DESTR_OBJ_FECHA', 'Esperado "}" ao fechar desestruturação de objeto');
                    return { kind: 'object', properties };
                }
                const idTk = consumir();
                return { kind: 'id', name: String(idTk.lexema || '_anon') };
            };

            const lerListaParametros = (ignorarSelf = false) => {
                const params = [], padroes = [];
                while (!ehFim() && !(atual().tipo === 'PUNCT' && atual().lexema === ')')) {
                    const ehRest = Boolean(consumirSe('OPERATOR', '...'));
                    if (!ehRest && atual().tipo === 'PUNCT' && (atual().lexema === '[' || atual().lexema === '{')) {
                        const pDest = lerPadraoDestr();
                        const defDest = aceitar('OPERATOR', '=') ? lerExpressao() : null;
                        params.push('_destr');
                        padroes.push(defDest ? { kind: 'default', left: pDest, right: defDest } : pDest);
                    } else if (atual().tipo === 'IDENT' || atual().tipo === 'KEYWORD') {
                        const pNm = String(consumir().lexema || '').replace(/^\$/, '');
                        if (aceitar('PUNCT', ':') && !ehFim()) consumir();
                        const defExpr = aceitar('OPERATOR', '=') ? lerExpressao() : null;
                        if (!(ignorarSelf && (pNm === 'self' || pNm === 'this'))) {
                            params.push(pNm);
                            if (ehRest) padroes.push({ kind: 'rest', name: pNm });
                            else if (defExpr) padroes.push({ kind: 'default', left: { kind: 'id', name: pNm }, right: defExpr });
                            else padroes.push({ kind: 'id', name: pNm });
                        }
                    } else consumir();
                    if (!aceitar('PUNCT', ',')) break;
                }
                return { params, padroes };
            };

            const lerSwitchOuMatch = (tkSw, ehExpr = false) => {
                pos++; exigir('PUNCT', '(', 'SIN_SWITCH_ABRE', 'Esperado "(" após "switch/match"');
                const disc = consumirFallbackInlineSeHouver(lerExpressao(), tkSw);
                exigir('PUNCT', ')', 'SIN_SWITCH_FECHA', 'Esperado ")" após expressão do "switch/match"');
                pularQuebras(); exigir('PUNCT', '{', 'SIN_SWITCH_BLOCO', 'Esperado "{" no corpo do "switch/match"');
                const casos = []; pularQuebras();
                const OPS_CASO = ['==', '===', '!=', '!==', '~', '~=', '!~', '!~=', '!*=', '^', '^~', '=~', '!^', '!^=', '$=', '!$=', '~/', '!~/', '<', '<=', '>', '>='];
                while (!ehFim() && atual().lexema !== '}') {
                    if (consumirSe('KEYWORD', 'case') || consumirSe('KEYWORD', 'when')) {
                        let opCaso = '==';
                        if (atual().tipo === 'OPERATOR' && OPS_CASO.includes(atual().lexema)) opCaso = tokens[pos++].lexema;
                        const testes = [lerExpressao()];
                        while (consumirSe('PUNCT', ',')) testes.push(lerExpressao());
                        const guardaCaso = consumirSe('KEYWORD', 'if') ? lerExpressao() : null;
                        exigir('PUNCT', ':', 'SIN_CASE_DOISPONTOS', 'Esperado ":" após cláusula "case/when"');
                        const corpoCaso = []; pularQuebras();
                        while (!ehFim() && atual().lexema !== '}' && !(atual().tipo === 'KEYWORD' && (atual().lexema === 'case' || atual().lexema === 'when' || atual().lexema === 'default'))) {
                            const st = lerInstrucao(); if (st) corpoCaso.push(st); pularQuebras();
                        }
                        casos.push({ tipo: 'case', operador: opCaso, teste: testes[0], testes: testes.length > 1 ? testes : null, guarda: guardaCaso, corpo: corpoCaso });
                    } else if (consumirSe('KEYWORD', 'default')) {
                        exigir('PUNCT', ':', 'SIN_DEFAULT_DOISPONTOS', 'Esperado ":" após "default"');
                        const corpoDef = []; pularQuebras();
                        while (!ehFim() && atual().lexema !== '}') { const st = lerInstrucao(); if (st) corpoDef.push(st); pularQuebras(); }
                        casos.push({ tipo: 'default', teste: null, corpo: corpoDef });
                    } else { sincronizar(); break; }
                }
                exigir('PUNCT', '}', 'SIN_SWITCH_FECHA_BLOCO', 'Esperado "}" ao fim do "switch/match"');
                const noSw = this._ast.switchNo(disc, casos, tkSw);
                if (ehExpr) noSw.ehExpressao = true;
                return noSw;
            };

            const lerPrimaria = () => {
                const tk = atual();
                if (tk.tipo === 'NUMBER' || tk.tipo === 'STRING' || tk.tipo === 'BOOLEAN') { pos++; return this._ast.literal(tk.valor, tk.tipo.toLowerCase(), tk); }
                /* ADR-221: String Interpolada nativa (`$"..."` e `` `...${...}...` ``) -> AST TemplateString */
                if (tk.tipo === 'TEMPLATE') {
                    pos++;
                    const exprNosT = (Array.isArray(tk.exprStrings) ? tk.exprStrings : []).map((sSub) => {
                        const codSubT = (typeof this._lexer.constructor.formatarEspacosOperadores === 'function')
                            ? this._lexer.constructor.formatarEspacosOperadores(String(sSub || ''))
                            : String(sSub || '');
                        const subR = this.analisarCodigo(codSubT, { arquivo, linhaBase: tk.linha, somenteExpressao: true });
                        if (Array.isArray(subR.erros) && subR.erros.length > 0) erros.push(...subR.erros);
                        return (subR.ast && Array.isArray(subR.ast.corpo) && subR.ast.corpo[0]) ? subR.ast.corpo[0] : this._ast.literal('', 'string', tk);
                    });
                    return this._ast.templateString(tk.quasis || [''], exprNosT, tk);
                }
                /* ADR-221 / ADR-226: Expressão condicional `IF cond THEN a [ELSEIF/ELIF cond2 THEN b]* ELSE c` (suporta FALLBACK inline na condição e nos ramos) */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'if') {
                    const lerIfExpr = () => {
                        const tkI = tokens[pos++];
                        const condIfE = consumirFallbackInlineSeHouver(lerExpressao(), tkI);
                        if (atual().tipo === 'IDENT' && String(atual().lexema || '').toLowerCase() === 'then') pos++;
                        const entIfE = consumirFallbackInlineSeHouver(lerExpressao(), tkI);
                        if (atual().tipo === 'IDENT' && /^(?:elseif|elif)$/i.test(String(atual().lexema || ''))) {
                            return this._ast.expressaoCondicional(condIfE, entIfE, lerIfExpr(), tkI);
                        }
                        exigir('KEYWORD', 'else', 'SIN_IF_EXPR_ELSE', 'Esperado "ELSE" na expressão condicional IF..THEN..ELSE');
                        const altIfE = (atual().tipo === 'KEYWORD' && atual().lexema === 'if') ? lerIfExpr() : consumirFallbackInlineSeHouver(lerExpressao(), tkI);
                        return this._ast.expressaoCondicional(condIfE, entIfE, altIfE, tkI);
                    };
                    return lerIfExpr();
                }
                /* ADR-226: MATCH / SWITCH como expressão inline (Rust/Kotlin) */
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'match' || tk.lexema === 'switch') && espiar(1).lexema === '(') {
                    return lerSwitchOuMatch(tk, true);
                }
                /* ADR-226: Lambda assíncrona `ASYNC ($x) => ...` ou `ASYNC $x => ...` */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'async' && ((espiar(1).tipo === 'PUNCT' && espiar(1).lexema === '(') || (espiar(1).tipo === 'IDENT' && espiar(2).lexema === '=>'))) {
                    pos++;
                    const fnAsyncLam = lerPrimaria();
                    if (fnAsyncLam && fnAsyncLam.tipoNo === 'ExpressaoFuncao') fnAsyncLam.assincrono = true;
                    return fnAsyncLam;
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'null') { pos++; return this._ast.literal(null, 'null', tk); }
                /* ADR-181 + ADR-205 (ROOT-40): Permite uso de signal./effect./import./export./type./lock. como objeto de chamada WIT */
                if (tk.tipo === 'KEYWORD' && ['signal', 'effect', 'import', 'export', 'type', 'lock', 'const', 'var'].includes(tk.lexema) && espiar(1).lexema === '.') {
                    pos++; return this._ast.identificador(tk.lexema, tk);
                }
                /* ADR-220: Lambda / Arrow Function `($a, $b) => expr` ou `($a) => { ... }` */
                if (tk.tipo === 'PUNCT' && tk.lexema === '(') {
                    let kA = pos + 1, prA = 0, ehArrowPar = false;
                    while (kA < tokens.length && tokens[kA].tipo !== 'EOF') {
                        const tA = tokens[kA];
                        if (tA.tipo === 'PUNCT' && tA.lexema === '(') prA++;
                        else if (tA.tipo === 'PUNCT' && tA.lexema === ')') {
                            if (prA === 0) {
                                const proxA = tokens[kA + 1];
                                if (proxA && proxA.tipo === 'OPERATOR' && proxA.lexema === '=>') ehArrowPar = true;
                                break;
                            }
                            prA--;
                        }
                        kA++;
                    }
                    if (ehArrowPar) {
                        pos++;
                        const { params: paramsA, padroes: padroesA } = lerListaParametros(false);
                        consumirSe('PUNCT', ')');
                        consumirSe('OPERATOR', '=>');
                        const corpoA = (atual().tipo === 'PUNCT' && atual().lexema === '{')
                            ? lerBloco()
                            : this._ast.bloco([this._ast.retorno(lerExpressao(), tk)], tk);
                        const fnA = this._ast.expressaoFuncao('', paramsA, corpoA, false, tk);
                        fnA.ehArrow = true;
                        fnA.padroesParametros = padroesA;
                        return fnA;
                    }
                    pos++; const expr = consumirFallbackInlineSeHouver(lerExpressao(), tk);
                    exigir('PUNCT', ')', 'SIN_PARENTESE_NAO_FECHADO', 'Esperado ")" para fechar expressão');
                    return expr;
                }
                /* ADR-220: Lista Literal + Spread `...` + List Comprehension Python `[expr FOR $x IN iter IF cond]` */
                if (tk.tipo === 'PUNCT' && tk.lexema === '[') {
                    pos++; const itens = []; let temSpread = false; pularQuebras();
                    if (!ehFim() && atual().lexema !== ']') {
                        if (atual().tipo === 'OPERATOR' && atual().lexema === '...') {
                            pos++; temSpread = true; itens.push(this._ast.espalhamento(lerExpressao(), atual()));
                        } else {
                            const primEl = lerExpressao();
                            pularQuebras();
                            if (consumirSe('KEYWORD', 'for')) {
                                let padComp = null, varCompNm = '_it';
                                if (atual().tipo === 'PUNCT' && (atual().lexema === '[' || atual().lexema === '{')) {
                                    padComp = lerPadraoDestr();
                                } else {
                                    const vCompTk = exigir('IDENT', null, 'SIN_COMP_VAR', 'Esperado variável na list comprehension');
                                    varCompNm = vCompTk ? vCompTk.lexema : '_it';
                                }
                                if (!consumirSe('KEYWORD', 'in') && !consumirSe('KEYWORD', 'of')) consumirSe('PUNCT', ':');
                                const iterComp = lerExpressao();
                                const filtComp = consumirSe('KEYWORD', 'if') ? lerExpressao() : null;
                                pularQuebras();
                                exigir('PUNCT', ']', 'SIN_COLCHETE_NAO_FECHADO', 'Esperado "]" para fechar list comprehension');
                                const noComp = this._ast.literalArray([], tk);
                                noComp.comprehension = { variavel: varCompNm, padrao: padComp, iteravel: iterComp, filtro: filtComp, expr: primEl };
                                return noComp;
                            }
                            itens.push(primEl);
                        }
                        pularQuebras();
                        while (consumirSe('PUNCT', ',')) {
                            pularQuebras();
                            if (atual().lexema === ']') break;
                            if (atual().tipo === 'OPERATOR' && atual().lexema === '...') {
                                pos++; temSpread = true; itens.push(this._ast.espalhamento(lerExpressao(), atual()));
                            } else {
                                itens.push(lerExpressao());
                            }
                            pularQuebras();
                        }
                    }
                    exigir('PUNCT', ']', 'SIN_COLCHETE_NAO_FECHADO', 'Esperado "]" para fechar lista');
                    return temSpread ? this._ast.literalArray(itens, tk) : this._ast.literal(itens, 'list', tk);
                }
                /* ADR-220: Objeto Literal + Spread `{ ...$base, a: 1 }` + Shorthand `{ $x }` + Chave Computada `{ [$k]: $v }` */
                if (tk.tipo === 'PUNCT' && tk.lexema === '{') {
                    pos++; const entradas = []; let temObjAv = false; pularQuebras();
                    while (!ehFim() && atual().lexema !== '}') {
                        if (atual().tipo === 'OPERATOR' && atual().lexema === '...') {
                            pos++; temObjAv = true;
                            entradas.push({ espalhamento: true, argumento: lerExpressao() });
                        } else if (atual().tipo === 'PUNCT' && atual().lexema === '[') {
                            pos++; temObjAv = true;
                            const chExpr = lerExpressao();
                            exigir('PUNCT', ']', 'SIN_OBJ_CHAVE_FECHA', 'Esperado "]" após chave computada');
                            exigir('PUNCT', ':', 'SIN_OBJ_DOISPONTOS', 'Esperado ":" após chave computada');
                            const valObjE = lerExpressao();
                            pularQuebras();
                            /* ADR-226: Dict/Object Comprehension Python `{ [$k]: $v * 2 FOR [$k, $v] IN iter [IF cond] }` */
                            if (entradas.length === 0 && consumirSe('KEYWORD', 'for')) {
                                let padOc = null, varOcNm = '_it';
                                if (atual().tipo === 'PUNCT' && (atual().lexema === '[' || atual().lexema === '{')) padOc = lerPadraoDestr();
                                else { const vOc = exigir('IDENT', null, 'SIN_COMP_VAR', 'Esperado variável na dict comprehension'); varOcNm = vOc ? vOc.lexema : '_it'; }
                                if (!consumirSe('KEYWORD', 'in') && !consumirSe('KEYWORD', 'of')) consumirSe('PUNCT', ':');
                                const iterOc = lerExpressao();
                                const filtOc = consumirSe('KEYWORD', 'if') ? lerExpressao() : null;
                                pularQuebras();
                                exigir('PUNCT', '}', 'SIN_OBJETO_NAO_FECHADO', 'Esperado "}" ao fechar dict comprehension');
                                const noObjC = this._ast.literalObjeto([], tk);
                                noObjC.comprehension = { variavel: varOcNm, padrao: padOc, iteravel: iterOc, filtro: filtOc, chaveExpr: chExpr, valor: valObjE };
                                return noObjC;
                            }
                            entradas.push({ computado: true, chaveExpr: chExpr, valor: valObjE });
                        } else {
                            const kTk = atual(); pos++;
                            const chLit = (kTk.valor !== undefined && kTk.valor !== null) ? kTk.valor : kTk.lexema;
                            if (consumirSe('PUNCT', ':')) {
                                entradas.push({ chave: chLit, valor: lerExpressao() });
                            } else {
                                temObjAv = true;
                                const chLimpa = String(chLit || '').replace(/^\$+_?/, '');
                                entradas.push({ chave: chLimpa, valor: this._ast.identificador(kTk.lexema, kTk) });
                            }
                        }
                        pularQuebras();
                        if (!consumirSe('PUNCT', ',')) break;
                        pularQuebras();
                    }
                    exigir('PUNCT', '}', 'SIN_OBJETO_NAO_FECHADO', 'Esperado "}" para fechar objeto literal');
                    return this._ast.literalObjeto(entradas, tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'new') {
                    consumir();
                    const nmNew = (!ehFim() && (atual().tipo === 'IDENT' || atual().tipo === 'KEYWORD')) ? consumir().lexema : '';
                    const argsNew = [];
                    if (aceitar('PUNCT', '(')) {
                        pularQuebras();
                        while (!ehFim() && !(atual().tipo === 'PUNCT' && atual().lexema === ')')) {
                            argsNew.push(lerExpressao()); pularQuebras();
                            if (!aceitar('PUNCT', ',')) break;
                            pularQuebras();
                        }
                        aceitar('PUNCT', ')');
                    }
                    return this._ast.novaInstancia(nmNew, argsNew, tk);
                }
                if ((tk.tipo === 'KEYWORD' || tk.tipo === 'IDENT') && (tk.lexema === 'this' || tk.lexema === 'self')) {
                    consumir(); return this._ast.referenciaThis(tk);
                }
                if (tk.tipo === 'IDENT' && espiar(1).tipo === 'OPERATOR' && espiar(1).lexema === '=>') {
                    pos += 2;
                    const pNm1 = String(tk.lexema || '').replace(/^\$/, '');
                    const corpo1 = (atual().tipo === 'PUNCT' && atual().lexema === '{')
                        ? lerBloco()
                        : this._ast.bloco([this._ast.retorno(lerExpressao(), tk)], tk);
                    const fn1 = this._ast.expressaoFuncao('', [pNm1], corpo1, false, tk);
                    fn1.ehArrow = true;
                    fn1.padroesParametros = [{ kind: 'id', name: pNm1 }];
                    return fn1;
                }
                if (tk.tipo === 'IDENT' || tk.tipo === 'KEYWORD') { pos++; return this._ast.identificador(tk.lexema, tk); }
                erros.push({ severidade: 'erro', fase: 'sintatico', codigo: 'SIN_EXPRESSAO_ESPERADA', mensagem: `Expressão esperada, mas encontrado "${tk.lexema || tk.tipo}".`, arquivo, linha: tk.linha, coluna: tk.coluna });
                pos++;
                return this._ast.literal(null, 'error', tk);
            };

            const espiarProximoSemQuebra = () => { let k = pos; while (k < tokens.length && tokens[k] && tokens[k].tipo === 'NEWLINE') k++; return k; };

            const lerPosfixa = () => {
                let expr = lerPrimaria();
                while (!ehFim()) {
                    let tk = atual();
                    if (tk.tipo === 'NEWLINE') {
                        const kProx = espiarProximoSemQuebra(), tkP = tokens[kProx];
                        if (tkP && ((tkP.tipo === 'PUNCT' && tkP.lexema === '.') || (tkP.tipo === 'OPERATOR' && tkP.lexema === '?.'))) { pos = kProx; tk = atual(); }
                        else break;
                    }
                    if ((tk.tipo === 'PUNCT' && tk.lexema === '.') || (tk.tipo === 'OPERATOR' && (tk.lexema === '?.' || tk.lexema === '::'))) {
                        const ehOpcional = tk.lexema === '?.'; pos++;
                        const propTk = atual();
                        if (ehOpcional && propTk.tipo === 'PUNCT' && propTk.lexema === '[') {
                            pos++; const idxsO = []; pularQuebras();
                            while (!ehFim() && atual().lexema !== ']') { idxsO.push(lerExpressao()); pularQuebras(); if (!consumirSe('PUNCT', ',')) break; pularQuebras(); }
                            exigir('PUNCT', ']', 'SIN_INDICE_NAO_FECHADO', 'Esperado "]" ao final de acesso indexado opcional');
                            for (let io = 0; io < idxsO.length; io++) expr = this._ast.acessoMembro(expr, idxsO[io], true, tk, true);
                        } else if (ehOpcional && propTk.tipo === 'PUNCT' && propTk.lexema === '(') {
                            pos++; const args = lerListaArgumentos();
                            exigir('PUNCT', ')', 'SIN_CHAMADA_NAO_FECHADA', 'Esperado ")" ao final da chamada opcional');
                            expr = this._ast.chamada(expr, args, false, tk, true);
                        } else if (propTk.tipo === 'IDENT' || propTk.tipo === 'KEYWORD') {
                            pos++; expr = this._ast.acessoMembro(expr, propTk.lexema, false, tk, ehOpcional);
                        } else {
                            erros.push({ severidade: 'erro', fase: 'sintatico', codigo: 'SIN_PROPRIEDADE_ESPERADA', mensagem: 'Esperado nome de propriedade após ".".', arquivo, linha: propTk.linha, coluna: propTk.coluna });
                            break;
                        }
                    } else if (tk.tipo === 'PUNCT' && tk.lexema === '[') {
                        pos++; const idxs = []; pularQuebras();
                        while (!ehFim() && atual().lexema !== ']') { idxs.push(lerExpressao()); pularQuebras(); if (!consumirSe('PUNCT', ',')) break; pularQuebras(); }
                        exigir('PUNCT', ']', 'SIN_INDICE_NAO_FECHADO', 'Esperado "]" ao final de acesso indexado');
                        for (let ii = 0; ii < idxs.length; ii++) expr = this._ast.acessoMembro(expr, idxs[ii], true, tk, false);
                    } else if (tk.tipo === 'PUNCT' && tk.lexema === '(') {
                        pos++; const args = lerListaArgumentos();
                        exigir('PUNCT', ')', 'SIN_CHAMADA_NAO_FECHADA', 'Esperado ")" ao final da chamada de função');
                        expr = this._ast.chamada(expr, args, false, tk, false);
                    } else if (tk.tipo === 'OPERATOR' && (tk.lexema === '++' || tk.lexema === '--')) {
                        pos++; const uPos = this._ast.expressaoUnaria(tk.lexema, expr, tk); uPos.ehPosfixa = true; expr = uPos;
                    } else break;
                }
                return expr;
            };

            const lerUnaria = () => {
                const tk = atual();
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'await') { pos++; return lerUnaria(); }
                const ehPrefCmd = ((tk.tipo === 'PUNCT' && tk.lexema === ':') || (tk.tipo === 'OPERATOR' && ['>', '\\', '&', '^'].includes(tk.lexema)))
                    && tokens[pos + 1] && tokens[pos + 1].tipo === 'IDENT'
                    && tokens[pos + 2] && ((tokens[pos + 2].tipo === 'PUNCT' && (tokens[pos + 2].lexema === '(' || tokens[pos + 2].lexema === '.')) || (tokens[pos + 2].tipo === 'OPERATOR' && tokens[pos + 2].lexema === '?.'));
                if (ehPrefCmd) { pos++; return lerPosfixa(); }
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'not' || tk.lexema === 'nao')) { pos++; return this._ast.expressaoUnaria('!', lerUnaria(), tk); }
                if ((tk.tipo === 'OPERATOR' && (tk.lexema === '!' || tk.lexema === '-' || tk.lexema === '+' || tk.lexema === '++' || tk.lexema === '--' || tk.lexema === '~' || tk.lexema === '^')) || (tk.tipo === 'KEYWORD' && (tk.lexema === 'typeof' || tk.lexema === 'new'))) {
                    pos++; return this._ast.expressaoUnaria(tk.lexema, lerUnaria(), tk);
                }
                return lerPosfixa();
            };

            const OPS_MULTILINHA = new Set(['|', '|>', '->', '??', '?:']);
            const lerBinaria = (lerProximo, ops, kwAliases = null) => {
                let esq = lerProximo();
                const permiteMl = ops.some((o) => OPS_MULTILINHA.has(o));
                while (!ehFim()) {
                    const posAntes = pos;
                    if (permiteMl && atual().tipo === 'NEWLINE') {
                        const kProx = espiarProximoSemQuebra(), tkP = tokens[kProx];
                        if (tkP && ((tkP.tipo === 'OPERATOR' && ops.includes(tkP.lexema)) || (kwAliases && tkP.tipo === 'KEYWORD' && Object.prototype.hasOwnProperty.call(kwAliases, tkP.lexema)))) pos = kProx;
                        else break;
                    }
                    const ehOp = (atual().tipo === 'OPERATOR' && ops.includes(atual().lexema)) || (kwAliases && atual().tipo === 'KEYWORD' && Object.prototype.hasOwnProperty.call(kwAliases, atual().lexema));
                    if (!ehOp) { pos = posAntes; break; }
                    const opTk = atual(); pos++;
                    if (permiteMl) pularQuebras();
                    const opNorm = (opTk.tipo === 'KEYWORD' && kwAliases) ? kwAliases[opTk.lexema] : (opTk.lexema === '<>' ? '!=' : opTk.lexema);
                    esq = this._ast.expressaoBinaria(opNorm, esq, lerProximo(), opTk);
                }
                return esq;
            };

            const lerExpressao = () => {
                /* ADR-226: Exponenciação `**` acima de `*`/`/` e associativa à direita (2 ** 3 ** 2 === 512, 2 * 3 ** 2 === 18) */
                const lerPow = () => {
                    const baseP = lerUnaria();
                    if (!ehFim() && atual().tipo === 'OPERATOR' && atual().lexema === '**') {
                        const tkPow = tokens[pos++];
                        return this._ast.expressaoBinaria('**', baseP, lerPow(), tkPow);
                    }
                    return baseP;
                };
                const lerMult = () => {
                    let esq = lerPow();
                    while (!ehFim()) {
                        const tkM = atual();
                        if (tkM.tipo === 'OPERATOR' && ['*', '/', '%'].includes(tkM.lexema)) {
                            pos++; esq = this._ast.expressaoBinaria(tkM.lexema, esq, lerPow(), tkM); continue;
                        }
                        /* ADR-225: Operadores contextuais Pascal/SQL `DIV` (divisão inteira) e `MOD` (resto) sem colidir com math.div/math.mod */
                        if (tkM.tipo === 'IDENT' && /^(?:div|mod)$/i.test(String(tkM.lexema || ''))) {
                            pos++; esq = this._ast.expressaoBinaria(String(tkM.lexema).toLowerCase(), esq, lerPow(), tkM); continue;
                        }
                        break;
                    }
                    return esq;
                };
                const lerSoma = () => {
                    let esq = lerBinaria(lerMult, ['+', '-', '&']);
                    if (!ehFim() && atual().tipo === 'OPERATOR' && (atual().lexema === '..' || atual().lexema === '..=')) {
                        const rTk = tokens[pos++];
                        const dirR = lerBinaria(lerMult, ['+', '-', '&']);
                        const noR = this._ast.expressaoBinaria(rTk.lexema, esq, dirR, rTk);
                        if (consumirSe('KEYWORD', 'step')) noR.passo = lerMult();
                        return noR;
                    }
                    return esq;
                };
                const lerRel = () => {
                    let esq = lerSoma();
                    while (!ehFim()) {
                        const tkR = atual();
                        /* ADR-226: BETWEEN e NOT BETWEEN sem avaliação dupla de `esq` (via chamada pura logic.between) */
                        if (tkR.tipo === 'KEYWORD' && tkR.lexema === 'between') {
                            pos++;
                            const lo = lerSoma();
                            consumirSe('KEYWORD', 'and');
                            const hi = lerSoma();
                            const fnBtw = this._ast.acessoMembro(this._ast.identificador('logic', tkR), 'between', false, tkR);
                            esq = this._ast.chamada(fnBtw, [esq, lo, hi], false, tkR);
                            continue;
                        }
                        if (tkR.tipo === 'KEYWORD' && (tkR.lexema === 'not' || tkR.lexema === 'nao') && espiar(1).tipo === 'KEYWORD' && espiar(1).lexema === 'between') {
                            pos += 2;
                            const loN = lerSoma();
                            consumirSe('KEYWORD', 'and');
                            const hiN = lerSoma();
                            const fnBtwN = this._ast.acessoMembro(this._ast.identificador('logic', tkR), 'between', false, tkR);
                            esq = this._ast.expressaoUnaria('!', this._ast.chamada(fnBtwN, [esq, loN, hiN], false, tkR), tkR);
                            continue;
                        }
                        if (tkR.tipo === 'KEYWORD' && (tkR.lexema === 'not' || tkR.lexema === 'nao') && espiar(1).tipo === 'KEYWORD' && espiar(1).lexema === 'in') {
                            pos += 2;
                            esq = this._ast.expressaoBinaria('not_in', esq, lerSoma(), tkR);
                            continue;
                        }
                        if (tkR.tipo === 'KEYWORD' && tkR.lexema === 'in') {
                            pos++; esq = this._ast.expressaoBinaria('in', esq, lerSoma(), tkR); continue;
                        }
                        if (tkR.tipo === 'OPERATOR' && ['<', '<=', '>', '>='].includes(tkR.lexema)) {
                            /* ADR-221: Comparação encadeada estilo Python (`0 < $__x <= 100`) */
                            pos++;
                            let prevDir = lerSoma();
                            esq = this._ast.expressaoBinaria(tkR.lexema, esq, prevDir, tkR);
                            while (!ehFim() && atual().tipo === 'OPERATOR' && ['<', '<=', '>', '>='].includes(atual().lexema)) {
                                const tkC = tokens[pos++];
                                const proxDir = lerSoma();
                                esq = this._ast.expressaoBinaria('&&', esq, this._ast.expressaoBinaria(tkC.lexema, prevDir, proxDir, tkC), tkC);
                                prevDir = proxDir;
                            }
                            continue;
                        }
                        break;
                    }
                    return esq;
                };
                const lerIg = () => {
                    let esq = lerRel();
                    while (!ehFim()) {
                        const tkI = atual();
                        if (tkI.tipo === 'KEYWORD' && tkI.lexema === 'is') {
                            pos++;
                            const negIs = Boolean(consumirSe('KEYWORD', 'not') || consumirSe('KEYWORD', 'nao'));
                            esq = this._ast.expressaoBinaria(negIs ? 'is_not' : 'is', esq, lerRel(), tkI);
                            continue;
                        }
                        if (tkI.tipo === 'OPERATOR' && ['===', '!==', '==', '!=', '<>', '~=', '!~=', '!~', '!*=', '^~', '=~', '!^', '!^=', '$=', '!$=', '~/', '!~/'].includes(tkI.lexema)) {
                            pos++; const opN = tkI.lexema === '<>' ? '!=' : tkI.lexema;
                            esq = this._ast.expressaoBinaria(opN, esq, lerRel(), tkI); continue;
                        }
                        break;
                    }
                    return esq;
                };
                const lerAnd = () => lerBinaria(lerIg, ['&&'], { and: '&&' });
                const lerXor = () => lerBinaria(lerAnd, [], { xor: 'xor' });
                const lerOr = () => lerBinaria(lerXor, ['||', '??', '?:'], { or: '||' });
                const lerPipe = () => lerBinaria(lerOr, ['|', '|>', '->']);
                const cond = lerPipe();
                if (!ehFim() && atual().tipo === 'OPERATOR' && atual().lexema === '?') {
                    const tkQ = tokens[pos++];
                    const ent = lerExpressao();
                    exigir('PUNCT', ':', 'SIN_TERNARIO_DOISPONTOS', 'Esperado ":" na expressão ternária');
                    return this._ast.expressaoCondicional(cond, ent, lerExpressao(), tkQ);
                }
                return cond;
            };

            const lerBloco = () => {
                pularQuebras();
                const tkAbre = exigir('PUNCT', '{', 'SIN_BLOCO_ABERTURA', 'Esperado "{" para iniciar bloco');
                const corpo = []; pularQuebras();
                while (!ehFim() && atual().lexema !== '}') { const stmt = lerInstrucao(); if (stmt) corpo.push(stmt); pularQuebras(); }
                exigir('PUNCT', '}', 'SIN_BLOCO_FECHAMENTO', 'Esperado "}" para encerrar bloco');
                return this._ast.bloco(corpo, tkAbre || atual());
            };

            const ehObjetoLiteralNoCursor = () => {
                if (ehFim() || atual().tipo !== 'PUNCT' || atual().lexema !== '{') return false;
                let k = pos + 1;
                while (k < tokens.length && tokens[k] && tokens[k].tipo === 'NEWLINE') k++;
                if (k >= tokens.length) return false;
                const tk1 = tokens[k];
                if (tk1.tipo === 'PUNCT' && tk1.lexema === '}') return true;
                if (tk1.tipo === 'IDENT' || tk1.tipo === 'STRING' || tk1.tipo === 'NUMBER' || tk1.tipo === 'KEYWORD') {
                    let k2 = k + 1;
                    while (k2 < tokens.length && tokens[k2] && tokens[k2].tipo === 'NEWLINE') k2++;
                    if (k2 < tokens.length && tokens[k2] && tokens[k2].tipo === 'PUNCT' && tokens[k2].lexema === ':') return true;
                }
                return false;
            };

            const consumirFallbackInlineSeHouver = (noPrimario, tkRef = null) => {
                if (!noPrimario) return noPrimario;
                const ramosFb = [noPrimario];
                while (!ehFim() && atual().tipo === 'KEYWORD' && (atual().lexema === 'fallback' || atual().lexema === 'failback')) {
                    pos++;
                    if (atual().lexema === '{' && !ehObjetoLiteralNoCursor()) ramosFb.push(lerBloco());
                    else { consumirSe('KEYWORD', 'await'); ramosFb.push(lerExpressao()); }
                }
                return ramosFb.length > 1 ? this._ast.cadeiaFallback(ramosFb, tkRef || atual()) : noPrimario;
            };

            const lerInstrucao = () => {
                pularQuebras();
                if (ehFim()) return null;
                const tk = atual();

                if (tk.tipo === 'KEYWORD' && tk.lexema === 'off') { pos++; return this._ast.instrucaoDesabilitada(lerInstrucao(), tk); }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'signal' && espiar(1).lexema !== '.') {
                    pos++;
                    const nmSigTk = exigir('IDENT', null, 'SIN_SIGNAL_NOME', 'Esperado nome do sinal após "signal"');
                    if (consumirSe('PUNCT', ':')) { const tpSigTk = atual(); if (tpSigTk.tipo === 'IDENT' || tpSigTk.tipo === 'KEYWORD') pos++; }
                    const initSig = consumirSe('OPERATOR', '=') ? consumirFallbackInlineSeHouver(lerExpressao(), tk) : null;
                    return this._ast.sinalDecl(nmSigTk ? nmSigTk.lexema : '_sinal', initSig, tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'effect' && espiar(1).lexema !== '.') {
                    pos++; const depsEf = [];
                    if (consumirSe('PUNCT', '(')) {
                        pularQuebras();
                        while (!ehFim() && atual().lexema !== ')') {
                            const dTk = atual();
                            if (dTk.tipo === 'IDENT' || dTk.tipo === 'STRING') { depsEf.push(String(dTk.tipo === 'STRING' ? dTk.valor : dTk.lexema).trim()); pos++; } else break;
                            pularQuebras(); if (!consumirSe('PUNCT', ',')) break; pularQuebras();
                        }
                        exigir('PUNCT', ')', 'SIN_EFFECT_FECHA', 'Esperado ")" após lista de dependências de "effect"');
                    }
                    return this._ast.efeitoReativo(depsEf, lerBloco(), tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'import' && espiar(1).lexema !== '.') {
                    pos++; const specsImp = []; let padraoImp = '', origemImp = '';
                    if (atual().tipo === 'STRING') { origemImp = String(atual().valor || ''); pos++; }
                    else {
                        if (atual().tipo === 'IDENT') { padraoImp = atual().lexema; pos++; consumirSe('PUNCT', ','); }
                        if (consumirSe('OPERATOR', '*')) { consumirSe('KEYWORD', 'as'); const nsTk = exigir('IDENT', null, 'SIN_IMPORT_NS', 'Esperado apelido após "import * as"'); if (nsTk) specsImp.push({ tipo: 'ImportNamespaceSpecifier', local: nsTk.lexema, importado: '*' }); }
                        else if (consumirSe('PUNCT', '{')) {
                            pularQuebras();
                            while (!ehFim() && atual().lexema !== '}') {
                                const impTk = atual();
                                if (impTk.tipo === 'IDENT' || impTk.tipo === 'KEYWORD') {
                                    pos++; let localNm = impTk.lexema;
                                    if (consumirSe('KEYWORD', 'as')) { const asTk = exigir('IDENT', null, 'SIN_IMPORT_AS', 'Esperado apelido após "as"'); if (asTk) localNm = asTk.lexema; }
                                    specsImp.push({ tipo: 'ImportSpecifier', importado: impTk.lexema, local: localNm });
                                } else break;
                                pularQuebras(); if (!consumirSe('PUNCT', ',')) break; pularQuebras();
                            }
                            exigir('PUNCT', '}', 'SIN_IMPORT_FECHA', 'Esperado "}" ao encerrar lista de importação');
                        }
                        if (consumirSe('KEYWORD', 'from') || (atual().tipo === 'IDENT' && atual().lexema === 'from' && (++pos))) {
                            const origTk = exigir('STRING', null, 'SIN_IMPORT_ORIGEM', 'Esperada string de módulo local após "from"');
                            if (origTk) origemImp = String(origTk.valor || '');
                        }
                    }
                    if (/^(?:https?:|\/\/|data:|blob:|ftp:)/i.test(String(origemImp || '').trim())) {
                        erros.push({ severidade: 'erro', fase: 'seguranca', codigo: 'SEC_IMPORT_REMOTO_PROIBIDO', mensagem: `Importação remota proibida (ROOT-00): "${origemImp}".`, arquivo, linha: tk.linha, coluna: tk.coluna });
                    }
                    return this._ast.importacaoModulo(specsImp, origemImp, padraoImp, tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'export' && espiar(1).lexema !== '.') {
                    pos++;
                    if (consumirSe('KEYWORD', 'default')) {
                        const declPad = (atual().tipo === 'KEYWORD' && ['class', 'function', 'signal', 'var', 'let', 'const'].includes(atual().lexema)) ? lerInstrucao() : lerExpressao();
                        return this._ast.exportacaoPadrao(declPad, tk);
                    }
                    if (consumirSe('PUNCT', '{')) {
                        const specsExp = []; pularQuebras();
                        while (!ehFim() && atual().lexema !== '}') {
                            const eTk = atual();
                            if (eTk.tipo === 'IDENT') {
                                pos++; let exportadoNm = eTk.lexema;
                                if (consumirSe('KEYWORD', 'as')) { const asETk = exigir('IDENT', null, 'SIN_EXPORT_AS', 'Esperado apelido após "as" em export'); if (asETk) exportadoNm = asETk.lexema; }
                                specsExp.push({ local: eTk.lexema, exportado: exportadoNm });
                            } else break;
                            pularQuebras(); if (!consumirSe('PUNCT', ',')) break; pularQuebras();
                        }
                        exigir('PUNCT', '}', 'SIN_EXPORT_FECHA', 'Esperado "}" ao encerrar exportação');
                        return this._ast.exportacaoModulo(null, specsExp, tk);
                    }
                    return this._ast.exportacaoModulo(lerInstrucao(), [], tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'defer') {
                    pos++;
                    const alvoDef = (atual().tipo === 'PUNCT' && atual().lexema === '{') ? lerBloco() : lerInstrucao();
                    return this._ast.fluxoControle('defer', alvoDef, tk);
                }
                /* ADR-221: Multi-alvo automático em UNSET / DELETE (`UNSET $__a, $__b, $__c`) */
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'unset' || tk.lexema === 'delete')) {
                    const cmdDel = tk.lexema; pos++;
                    const alvosDel = [this._ast.fluxoControle(cmdDel, lerExpressao(), tk)];
                    while (consumirSe('PUNCT', ',')) alvosDel.push(this._ast.fluxoControle(cmdDel, lerExpressao(), tk));
                    return alvosDel.length === 1 ? alvosDel[0] : this._ast.bloco(alvosDel, tk);
                }
                /* ADR-221 + FEAT-175: Multi-declaração formal em LOCAL / GLOBAL / SHARED / LET / VAR / CONST */
                const lexDecl = String(tk.lexema || '').toLowerCase();
                const ehDeclEscopo = (lexDecl === 'local' || lexDecl === 'global' || lexDecl === 'shared')
                    && (tk.tipo === 'KEYWORD' || tk.tipo === 'IDENT')
                    && espiar(1).lexema !== '.'
                    && (espiar(1).tipo === 'IDENT' || (espiar(1).tipo === 'PUNCT' && (espiar(1).lexema === '[' || espiar(1).lexema === '{')));
                if ((tk.tipo === 'KEYWORD' && (lexDecl === 'var' || lexDecl === 'let' || lexDecl === 'const') && espiar(1).lexema !== '.') || ehDeclEscopo) {
                    const kindV = lexDecl; const escopoDecl = (lexDecl === 'global' || lexDecl === 'shared') ? lexDecl : 'local'; pos++;
                    const decls = [];
                    while (!ehFim()) {
                        if (atual().tipo === 'PUNCT' && (atual().lexema === '[' || atual().lexema === '{')) {
                            const padD = lerPadraoDestr();
                            const initD = consumirSe('OPERATOR', '=') ? consumirFallbackInlineSeHouver(lerExpressao(), tk) : null;
                            const noD = this._ast.declaracaoVar('_destr', 'auto', initD, escopoDecl, tk);
                            noD.padrao = padD; noD.kind = kindV; noD.constante = (kindV === 'const'); noD.declaracaoExplicita = true;
                            decls.push(noD);
                        } else {
                            const nmTk = exigir('IDENT', null, 'SIN_VAR_NOME', 'Esperado nome da variável após "var/let/const"');
                            let tpDado = 'auto';
                            if (consumirSe('PUNCT', ':')) { const tpTk = atual(); if (tpTk.tipo === 'IDENT' || tpTk.tipo === 'KEYWORD') { tpDado = tpTk.lexema; pos++; } }
                            const init = consumirSe('OPERATOR', '=') ? consumirFallbackInlineSeHouver(lerExpressao(), tk) : null;
                            const noV = this._ast.declaracaoVar(nmTk ? nmTk.lexema : '_anon', tpDado, init, escopoDecl, tk);
                            noV.kind = kindV; noV.constante = (kindV === 'const'); noV.declaracaoExplicita = true;
                            decls.push(noV);
                        }
                        if (!consumirSe('PUNCT', ',')) break;
                    }
                    return decls.length === 1 ? decls[0] : this._ast.bloco(decls, tk);
                }
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'function' || (tk.lexema === 'async' && espiar(1).tipo === 'KEYWORD' && espiar(1).lexema === 'function'))) {
                    const ehAsyncFn = Boolean(consumirSe('KEYWORD', 'async'));
                    consumirSe('KEYWORD', 'function');
                    const nmFn = (!ehFim() && (atual().tipo === 'IDENT' || atual().tipo === 'KEYWORD')) ? consumir().lexema : 'fnAnonima';
                    let paramsFn = [], padroesFn = [];
                    if (aceitar('PUNCT', '(')) {
                        const resPF = lerListaParametros(false);
                        paramsFn = resPF.params; padroesFn = resPF.padroes;
                        aceitar('PUNCT', ')');
                    }
                    if (aceitar('PUNCT', ':') && !ehFim()) consumir();
                    const noFn = this._ast.declaracaoFuncao(nmFn, paramsFn, lerBloco(), ehAsyncFn, tk);
                    noFn.padroesParametros = padroesFn;
                    return noFn;
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'class') {
                    const tkC = consumir();
                    const nmCls = (!ehFim() && (atual().tipo === 'IDENT' || atual().tipo === 'KEYWORD')) ? consumir().lexema : 'ClasseAnonima';
                    let paiCls = '';
                    if (!ehFim() && (atual().lexema === 'extends' || atual().lexema === ':')) { consumir(); if (!ehFim() && atual().tipo === 'IDENT') paiCls = consumir().lexema; }
                    const metodos = [];
                    pularQuebras();
                    if (aceitar('PUNCT', '{')) {
                        pularQuebras();
                        while (!ehFim() && !(atual().tipo === 'PUNCT' && atual().lexema === '}')) {
                            if (aceitar('PUNCT', ';') || aceitar('NEWLINE')) continue;
                            const tkM = atual(); let ehAsyncM = false, ehEstaticoM = false, kindM = 'method';
                            if (atual().tipo === 'IDENT' && String(atual().lexema || '').toLowerCase() === 'static') { ehEstaticoM = true; consumir(); }
                            if (atual().lexema === 'async') { ehAsyncM = true; consumir(); }
                            if (atual().tipo === 'IDENT' && /^(?:get|set)$/i.test(String(atual().lexema || '')) && espiar(1).lexema !== '(') { kindM = String(consumir().lexema).toLowerCase(); }
                            if (atual().lexema === 'function' || atual().lexema === 'def') consumir();
                            if (ehFim() || (atual().tipo === 'PUNCT' && atual().lexema === '}')) break;
                            const nmM = consumir().lexema;
                            let paramsM = [], padroesM = [];
                            if (aceitar('PUNCT', '(')) {
                                const resPM = lerListaParametros(true);
                                paramsM = resPM.params; padroesM = resPM.padroes;
                                aceitar('PUNCT', ')');
                            }
                            if (aceitar('PUNCT', ':') && !ehFim()) consumir();
                            const noMet = this._ast.metodoClasse(nmM, paramsM, lerBloco(), ehAsyncM, tkM);
                            noMet.estatico = ehEstaticoM;
                            noMet.kind = (nmM === 'constructor' || nmM === '__init__') ? 'constructor' : kindM;
                            noMet.padroesParametros = padroesM;
                            metodos.push(noMet);
                            pularQuebras();
                        }
                        aceitar('PUNCT', '}');
                    }
                    return this._ast.declaracaoClasse(nmCls, paiCls, metodos, tkC);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'if') {
                    pos++; exigir('PUNCT', '(', 'SIN_IF_ABRE', 'Esperado "(" após "if"');
                    const cond = consumirFallbackInlineSeHouver(lerExpressao(), tk); exigir('PUNCT', ')', 'SIN_IF_FECHA', 'Esperado ")" após condição do "if"');
                    const cons = lerBloco(); let alt = null; pularQuebras();
                    if (consumirSe('KEYWORD', 'else')) { pularQuebras(); alt = (atual().tipo === 'KEYWORD' && atual().lexema === 'if') ? lerInstrucao() : lerBloco(); }
                    return this._ast.se(cond, cons, alt, tk);
                }
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'region' || tk.lexema === 'block' || tk.lexema === 'group' || tk.lexema === 'code')) {
                    pos++;
                    if (atual().tipo === 'STRING') pos++;
                    else if (atual().lexema === '(') { pos++; lerListaArgumentos(); consumirSe('PUNCT', ')'); }
                    return lerBloco();
                }
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'fallback' || tk.lexema === 'failback')) {
                    pos++; const ramosFb = [lerBloco()]; pularQuebras();
                    while (!ehFim() && atual().tipo === 'KEYWORD' && (atual().lexema === 'or' || atual().lexema === 'else' || atual().lexema === 'fallback' || atual().lexema === 'failback')) {
                        pos++; pularQuebras(); ramosFb.push(atual().lexema === '{' ? lerBloco() : lerInstrucao()); pularQuebras();
                    }
                    return this._ast.cadeiaFallback(ramosFb, tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'do') {
                    pos++; const corpoDo = lerBloco(); pularQuebras();
                    exigir('KEYWORD', 'while', 'SIN_DO_WHILE', 'Esperado "while" após bloco "do"');
                    exigir('PUNCT', '(', 'SIN_DO_ABRE', 'Esperado "(" após "while" do "do..while"');
                    const condDo = consumirFallbackInlineSeHouver(lerExpressao(), tk); exigir('PUNCT', ')', 'SIN_DO_FECHA', 'Esperado ")" após condição do "do..while"');
                    let maxDo = null;
                    if (atual().tipo === 'IDENT' && String(atual().lexema || '').toLowerCase() === 'max' && espiar(1).lexema === '=') { pos += 2; maxDo = lerExpressao(); }
                    return this._ast.fazerEnquanto(condDo, corpoDo, maxDo, tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'while') {
                    pos++; exigir('PUNCT', '(', 'SIN_WHILE_ABRE', 'Esperado "(" após "while"');
                    const cond = consumirFallbackInlineSeHouver(lerExpressao(), tk); exigir('PUNCT', ')', 'SIN_WHILE_FECHA', 'Esperado ")" após condição do "while"');
                    let maxIt = null;
                    if (atual().tipo === 'IDENT' && String(atual().lexema || '').toLowerCase() === 'max' && espiar(1).lexema === '=') { pos += 2; maxIt = lerExpressao(); }
                    return this._ast.enquanto(cond, lerBloco(), maxIt, tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'for') {
                    pos++; exigir('PUNCT', '(', 'SIN_FOR_ABRE', 'Esperado "(" após "for"');
                    /* ADR-219: Detecta FOR estilo C++ de 3 cláusulas (com ';' no topo dos parênteses) vs range-based (IN / OF / ':') */
                    let temPontoVirgulaFor = false;
                    for (let kf = pos, prf = 0; kf < tokens.length; kf++) {
                        const tf = tokens[kf];
                        if (!tf || tf.tipo === 'EOF') break;
                        if (tf.tipo === 'PUNCT' && tf.lexema === '(') prf++;
                        else if (tf.tipo === 'PUNCT' && tf.lexema === ')') { if (prf === 0) break; prf--; }
                        else if (prf === 0 && tf.tipo === 'PUNCT' && tf.lexema === ';') { temPontoVirgulaFor = true; break; }
                    }
                    if (temPontoVirgulaFor) {
                        const lerClausulaForLista = (fimLex) => {
                            const itensF = [];
                            if (atual().lexema === fimLex || ehFim()) return null;
                            while (!ehFim() && atual().lexema !== fimLex) {
                                (consumirSe('KEYWORD', 'var') || consumirSe('KEYWORD', 'let') || consumirSe('KEYWORD', 'const'));
                                const eF = lerExpressao();
                                if (!ehFim() && atual().tipo === 'OPERATOR' && ['=', '+=', '-=', '*=', '/=', '%=', '**=', '&=', '^=', '??=', '||=', '&&='].includes(atual().lexema)) {
                                    const opF = tokens[pos++].lexema;
                                    itensF.push(this._ast.atribuicao(eF, opF, lerExpressao(), tk));
                                } else if (eF) {
                                    itensF.push(eF);
                                }
                                if (!consumirSe('PUNCT', ',')) break;
                            }
                            if (itensF.length === 0) return null;
                            return itensF.length === 1 ? itensF[0] : this._ast.bloco(itensF, tk);
                        };
                        const c1 = lerClausulaForLista(';');
                        exigir('PUNCT', ';', 'SIN_FOR_PV1', 'Esperado ";" após inicializador do "for"');
                        const c2 = lerClausulaForLista(';');
                        exigir('PUNCT', ';', 'SIN_FOR_PV2', 'Esperado ";" após 2ª cláusula do "for"');
                        const c3 = lerClausulaForLista(')');
                        exigir('PUNCT', ')', 'SIN_FOR_FECHA', 'Esperado ")" após cabeçalho do "for"');
                        let maxFor = null;
                        if (atual().tipo === 'IDENT' && String(atual().lexema || '').toLowerCase() === 'max' && espiar(1).lexema === '=') { pos += 2; maxFor = lerExpressao(); }
                        /* ADR-219: Suporta tanto C++ padrão (init; cond; step) quanto variante (init; step; cond) ex.: FOR (i = 0; i++; i > 33 AND y > 20) */
                        const ehNoStep = (no) => {
                            if (!no) return false;
                            if (no.tipoNo === 'Atribuicao' || (no.tipoNo === 'ExpressaoUnaria' && (no.operador === '++' || no.operador === '--'))) return true;
                            if (no.tipoNo === 'Bloco' && Array.isArray(no.corpo) && no.corpo.length > 0) return no.corpo.every(ehNoStep);
                            return false;
                        };
                        const ehNoCond = (no) => Boolean(no && !ehNoStep(no));
                        let condF = c2, stepF = c3;
                        if (ehNoStep(c2) && ehNoCond(c3)) { condF = c3; stepF = c2; }
                        return this._ast.paraClassico(c1, condF, stepF, lerBloco(), maxFor, tk);
                    }
                    (consumirSe('KEYWORD', 'var') || consumirSe('KEYWORD', 'let') || consumirSe('KEYWORD', 'const'));
                    let padFor = null, varNmFor = '_it';
                    if (atual().tipo === 'PUNCT' && (atual().lexema === '[' || atual().lexema === '{')) {
                        padFor = lerPadraoDestr();
                    } else {
                        const varTk = exigir('IDENT', null, 'SIN_FOR_VAR', 'Esperado identificador de iteração no "for"');
                        varNmFor = varTk ? varTk.lexema : '_it';
                    }
                    if (!consumirSe('KEYWORD', 'in') && !consumirSe('KEYWORD', 'of') && !consumirSe('PUNCT', ':')) consumirSe('OPERATOR', '=');
                    const iter = lerExpressao(); exigir('PUNCT', ')', 'SIN_FOR_FECHA', 'Esperado ")" após cabeçalho do "for"');
                    let maxPara = null;
                    if (atual().tipo === 'IDENT' && String(atual().lexema || '').toLowerCase() === 'max' && espiar(1).lexema === '=') { pos += 2; maxPara = lerExpressao(); }
                    const noPara = this._ast.para(varNmFor, iter, lerBloco(), tk);
                    if (padFor) noPara.padrao = padFor;
                    if (maxPara) noPara.maxIteracoes = maxPara;
                    return noPara;
                }
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'switch' || tk.lexema === 'match')) {
                    return lerSwitchOuMatch(tk, false);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'try') {
                    pos++; let rotulo = '', onError = '';
                    if (atual().tipo === 'STRING') rotulo = String(tokens[pos++].valor || '');
                    if (atual().tipo === 'IDENT' && String(atual().lexema || '').toLowerCase() === 'onerror' && espiar(1).lexema === '=') { pos += 2; if (atual().tipo === 'STRING') onError = String(tokens[pos++].valor || ''); }
                    const blTry = lerBloco(); let varCatch = '', blCatch = null, blFin = null; pularQuebras();
                    let padCatch = null;
                    if (consumirSe('KEYWORD', 'catch') || consumirSe('KEYWORD', 'fallback') || consumirSe('KEYWORD', 'failback')) {
                        if (consumirSe('PUNCT', '(')) {
                            if (atual().tipo === 'PUNCT' && (atual().lexema === '{' || atual().lexema === '[')) { padCatch = lerPadraoDestr(); varCatch = '_err'; }
                            else { const vc = consumirSe('IDENT'); varCatch = vc ? vc.lexema : '_err'; }
                            exigir('PUNCT', ')', 'SIN_CATCH_FECHA', 'Esperado ")" após variável do "catch"');
                        } else if (atual().tipo === 'IDENT') {
                            varCatch = consumir().lexema;
                        }
                        blCatch = lerBloco();
                    }
                    pularQuebras();
                    if (consumirSe('KEYWORD', 'finally')) blFin = lerBloco();
                    const noTry = this._ast.tentar(rotulo, onError, blTry, varCatch, blCatch, blFin, tk);
                    if (padCatch) noTry.padraoCatch = padCatch;
                    return noTry;
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'retry') {
                    pos++; let opsR = [];
                    if (consumirSe('PUNCT', '(')) { opsR = lerListaArgumentos(); exigir('PUNCT', ')', 'SIN_RETRY_FECHA', 'Esperado ")" nos parâmetros de "retry"'); }
                    const corpoR = lerBloco(); let varE = '', blFalha = null; pularQuebras();
                    let padErrR = null;
                    if (consumirSe('KEYWORD', 'onfail')) {
                        if (consumirSe('PUNCT', '(')) {
                            if (atual().tipo === 'PUNCT' && (atual().lexema === '{' || atual().lexema === '[')) { padErrR = lerPadraoDestr(); varE = '_err'; }
                            else { const ve = consumirSe('IDENT'); varE = ve ? ve.lexema : '_err'; }
                            exigir('PUNCT', ')', 'SIN_ONFAIL_FECHA', 'Esperado ")" após variável de "onFail"');
                        } else if (atual().tipo === 'IDENT') {
                            varE = consumir().lexema;
                        }
                        blFalha = lerBloco();
                    }
                    const noRet = this._ast.retentar(opsR, corpoR, varE, blFalha, tk);
                    if (padErrR) noRet.padraoErro = padErrR;
                    return noRet;
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'parallel') {
                    pos++; let opsP = [];
                    if (consumirSe('PUNCT', '(')) { opsP = lerListaArgumentos(); exigir('PUNCT', ')', 'SIN_PARALLEL_FECHA', 'Esperado ")" nos parâmetros de "parallel"'); }
                    pularQuebras(); exigir('PUNCT', '{', 'SIN_PARALLEL_ABRE', 'Esperado "{" no corpo de "parallel"');
                    const ramos = []; pularQuebras();
                    while (!ehFim() && atual().lexema !== '}') {
                        if (consumirSe('KEYWORD', 'branch')) ramos.push(lerBloco());
                        else { const st = lerInstrucao(); if (st) ramos.push(this._ast.bloco([st], st.loc)); }
                        pularQuebras();
                    }
                    exigir('PUNCT', '}', 'SIN_PARALLEL_FIM', 'Esperado "}" ao fim de "parallel"');
                    return this._ast.paralelo(opsP, ramos, tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'with') {
                    pos++;
                    if (!ehFim() && String(atual().lexema || '').toLowerCase() === 'timeout') {
                        pos++; let exprMs = this._ast.literal(5000, 'number', tk);
                        if (consumirSe('PUNCT', '(')) { if (!ehFim() && atual().lexema !== ')') exprMs = lerExpressao(); exigir('PUNCT', ')', 'SIN_TIMEOUT_FECHA', 'Esperado ")" em "with timeout"'); }
                        return this._ast.comTimeout(exprMs, lerBloco(), tk);
                    }
                    consumirSe('KEYWORD', 'lock'); let argsL = [];
                    if (consumirSe('PUNCT', '(')) { argsL = lerListaArgumentos(); exigir('PUNCT', ')', 'SIN_LOCK_FECHA', 'Esperado ")" em "with lock"'); }
                    return this._ast.comLock(argsL, lerBloco(), tk);
                }
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'scope' || tk.lexema === 'spawn') && espiar(1).lexema === '(') {
                    const kw = tk.lexema; pos += 2; const argsS = lerListaArgumentos();
                    exigir('PUNCT', ')', 'SIN_ESCOPO_FECHA', `Esperado ")" após parâmetros de "${kw}"`);
                    const corpoS = atual().lexema === '{' ? lerBloco() : this._ast.bloco([], tk);
                    return kw === 'scope' ? this._ast.escopoBloco(argsS, corpoS, tk) : this._ast.spawnBloco(argsS, corpoS, tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'loop') { pos++; const rot = (atual().tipo === 'IDENT') ? tokens[pos++].lexema : ''; return this._ast.loopNo(rot, lerBloco(), tk); }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'on') { pos++; return this._ast.eventoOn(lerExpressao(), lerBloco(), tk); }
                /* ADR-221: Multi-retorno automático estilo Go/Python (`RETURN $__a, $__b` -> tupla `[$__a, $__b]`) */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'return') {
                    pos++;
                    if (ehFim() || atual().tipo === 'NEWLINE' || atual().lexema === ';' || atual().lexema === '}') {
                        return this._ast.retorno(null, tk);
                    }
                    const valsRet = [consumirFallbackInlineSeHouver(lerExpressao(), tk)];
                    while (consumirSe('PUNCT', ',')) valsRet.push(consumirFallbackInlineSeHouver(lerExpressao(), tk));
                    const valRet = valsRet.length === 1 ? valsRet[0] : this._ast.literalArray(valsRet, tk);
                    return this._ast.retorno(valRet, tk);
                }
                if (tk.tipo === 'KEYWORD' && ['break', 'continue', 'throw', 'exit', 'stop'].includes(tk.lexema)) {
                    const cmd = tk.lexema; pos++;
                    const argCtrl = (!ehFim() && atual().tipo !== 'NEWLINE' && atual().lexema !== ';' && atual().lexema !== '}') ? lerExpressao() : null;
                    return this._ast.fluxoControle(cmd, argCtrl, tk);
                }

                let ehAsync = false;
                if (consumirSe('KEYWORD', 'async')) ehAsync = true;
                consumirSe('KEYWORD', 'await');
                const teveCall = Boolean(consumirSe('KEYWORD', 'call'));

                /* ADR-220 / ADR-227: Atribuição por desestruturação direta de ARRAY (`[$a, $b] = ...`) ou OBJETO (`{ a: $x } = ...`) */
                if (atual().tipo === 'PUNCT' && (atual().lexema === '[' || atual().lexema === '{')) {
                    const abreD = atual().lexema, fechaD = abreD === '[' ? ']' : '}';
                    let kD = pos + 1, prD = 0, ehDestrAtrib = false;
                    while (kD < tokens.length && tokens[kD].tipo !== 'EOF') {
                        const tD = tokens[kD];
                        if (tD.tipo === 'PUNCT' && tD.lexema === abreD) prD++;
                        else if (tD.tipo === 'PUNCT' && tD.lexema === fechaD) {
                            if (prD === 0) {
                                const pxD = tokens[kD + 1];
                                if (pxD && pxD.tipo === 'OPERATOR' && pxD.lexema === '=') ehDestrAtrib = true;
                                break;
                            }
                            prD--;
                        }
                        kD++;
                    }
                    if (ehDestrAtrib) {
                        const padAtrib = lerPadraoDestr();
                        pos++;
                        const dirAtrib = consumirFallbackInlineSeHouver(lerExpressao(), tk);
                        const noAt = this._ast.atribuicao(this._ast.identificador('_destr', tk), '=', dirAtrib, tk);
                        noAt.padrao = padAtrib;
                        return noAt;
                    }
                }
                const esq = lerExpressao();
                if (!ehFim() && atual().tipo === 'OPERATOR' && atual().lexema === ':=') {
                    pos++; const exprReativa = lerExpressao(), depsSet = new Set();
                    this._ast.percorrer(exprReativa, (subNo) => { if (subNo && subNo.tipoNo === 'Identificador' && /^(?:\$|&_)/.test(String(subNo.nome || ''))) depsSet.add(String(subNo.nome).slice(1)); });
                    const alvoNm = (esq && esq.tipoNo === 'Identificador') ? String(esq.nome || '').replace(/^\$/, '') : '_reativo';
                    return this._ast.formulaReativa(alvoNm, Array.from(depsSet), exprReativa, '', tk);
                }
                /* ADR-221 / ADR-222: Multi-atribuição/expressão por vírgula (suporta tanto `EXPR $a = 1, $b++` quanto `EXPR $a++, $b++`) */
                const OPS_ATRIB = ['=', '+=', '-=', '&=', '*=', '/=', '%=', '**=', '^=', '??=', '||=', '&&='];
                const lerUmaAtrib = (alvoIni) => {
                    const opAtrib = tokens[pos++].lexema;
                    consumirSe('KEYWORD', 'await');
                    const teveCallDir = Boolean(consumirSe('KEYWORD', 'call'));
                    let dir = lerExpressao();
                    if (teveCallDir && dir && (dir.tipoNo === 'Identificador' || dir.tipoNo === 'AcessoMembro')) dir = this._ast.chamada(dir, [], false, dir.loc);
                    return this._ast.atribuicao(alvoIni, opAtrib, consumirFallbackInlineSeHouver(dir, tk), tk);
                };
                if (!ehFim() && ((atual().tipo === 'OPERATOR' && OPS_ATRIB.includes(atual().lexema)) || (atual().tipo === 'PUNCT' && atual().lexema === ','))) {
                    const listaAtribs = [
                        (atual().tipo === 'OPERATOR' && OPS_ATRIB.includes(atual().lexema)) ? lerUmaAtrib(esq) : esq
                    ];
                    while (consumirSe('PUNCT', ',')) {
                        const proxEsq = lerExpressao();
                        if (!ehFim() && atual().tipo === 'OPERATOR' && OPS_ATRIB.includes(atual().lexema)) {
                            listaAtribs.push(lerUmaAtrib(proxEsq));
                        } else if (proxEsq) {
                            listaAtribs.push(proxEsq);
                        }
                    }
                    return listaAtribs.length === 1 ? listaAtribs[0] : this._ast.bloco(listaAtribs, tk);
                }
                const _ehRefVariavelExpr = (noE) => {
                    let curE = noE;
                    while (curE && curE.tipoNo === 'AcessoMembro') curE = curE.objeto;
                    return Boolean(curE && curE.tipoNo === 'Identificador' && /^(?:\$|&_)/.test(String(curE.nome || '')));
                };
                if (esq && (esq.tipoNo === 'Identificador' || esq.tipoNo === 'AcessoMembro') && (teveCall || (!_ehRefVariavelExpr(esq) && (atual().tipo === 'NEWLINE' || atual().tipo === 'EOF' || atual().lexema === ';' || atual().lexema === '}' || (atual().tipo === 'KEYWORD' && (atual().lexema === 'fallback' || atual().lexema === 'failback')))))) {
                    return consumirFallbackInlineSeHouver(this._ast.chamada(esq, [], ehAsync, tk), tk);
                }
                if (ehAsync && esq && esq.tipoNo === 'Chamada') esq.assincrona = true;
                if (!ehFim() && atual().tipo === 'KEYWORD' && (atual().lexema === 'fallback' || atual().lexema === 'failback')) return consumirFallbackInlineSeHouver(esq, tk);
                if (!ehFim() && atual().lexema === '{') return this._ast.eventoOn(esq, lerBloco(), tk);
                return esq;
            };

            if (opcoes && opcoes.somenteExpressao) {
                pularQuebras();
                const exprSub = ehFim() ? this._ast.literal('', 'string', atual()) : lerExpressao();
                return { ast: this._ast.programa([exprSub], { arquivo }, { linha: Number(opcoes.linhaBase || 1), coluna: 1 }), tokens, erros, totalTokens: lexRes.totalTokens };
            }

            const corpoPrograma = [];
            pularQuebras();
            while (!ehFim()) {
                const posAntes = pos;
                const stmt = lerInstrucao();
                if (stmt) corpoPrograma.push(stmt);
                pularQuebras();
                if (pos === posAntes) {
                    const preso = atual();
                    erros.push({ severidade: 'erro', fase: 'sintatico', codigo: 'SIN_TOKEN_INESPERADO', mensagem: `Token inesperado "${preso.lexema || preso.tipo}" não reconhecido pela gramática Marca.`, arquivo, linha: preso.linha, coluna: preso.coluna });
                    pos++; sincronizar();
                }
            }
            const ast = this._ast.programa(corpoPrograma, { arquivo }, { linha: Number(opcoes.linhaBase || 1), coluna: 1 });
            return { ast, tokens, erros, totalTokens: lexRes.totalTokens };
        }

        analisarDocumentoMarkdown(textoMd, opcoes = {}) {
            const arquivo = String(opcoes.arquivo || 'contexto.md');
            const blocos = this._lexer.extrairBlocosDeMarkdown(textoMd);
            const erros = [], corpoGlobal = [];
            let totalTokens = 0;

            blocos.forEach((bl) => {
                if (String(bl.linguagem || '').toLowerCase() === 'css') return;
                if (bl.blocoNaoFechado) erros.push({ severidade: 'erro', fase: 'lexico', codigo: 'LEX_BLOCO_MD_NAO_FECHADO', mensagem: `Bloco \`\`\`${bl.linguagem} iniciado na linha ${bl.linhaInicial - 1} não foi fechado.`, arquivo, linha: bl.linhaInicial - 1, coluna: 1 });
                let codigoNorm = bl.codigo;
                const NormCls = (typeof self !== 'undefined' && typeof self.JusGovMarcaNormalizadorSintaxe === 'function') ? self.JusGovMarcaNormalizadorSintaxe : ((typeof window !== 'undefined' && typeof window.JusGovMarcaNormalizadorSintaxe === 'function') ? window.JusGovMarcaNormalizadorSintaxe : null);
                if (NormCls && !['marca', 'jg', 'rpa'].includes(String(bl.linguagem || '').toLowerCase())) {
                    codigoNorm = NormCls.normalizarLinhasParaCompilador(bl.codigo, bl.linguagem).linhas.join('\n');
                }
                const res = this.analisarCodigo(codigoNorm, { linhaBase: bl.linhaInicial, arquivo });
                totalTokens += res.totalTokens;
                erros.push(...res.erros);
                if (res.ast && Array.isArray(res.ast.corpo) && res.ast.corpo.length > 0) {
                    const noBlocoRot = this._ast.bloco(res.ast.corpo, { linha: bl.linhaInicial, coluna: 1 });
                    noBlocoRot.ehBlocoMetodoMd = true;
                    noBlocoRot.linguagem = 'marca';
                    corpoGlobal.push(noBlocoRot);
                }
            });
            const ast = this._ast.programa(corpoGlobal, { arquivo, totalBlocos: blocos.length }, { linha: 1, coluna: 1 });
            return { ast, erros, totalTokens, totalBlocos: blocos.length };
        }
    }

    return JusGovMarcaParser;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'parser';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0, _seqSinal = 0;
        const _hashEvento = (txt) => { let h = 0x811c9dc5; const s = String(txt || '').slice(0, 240); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), mensagem: msg, ehAbort: Boolean(ehAbort), eventoUid, eventHash, ts: Date.now() }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') { rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/parser.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
