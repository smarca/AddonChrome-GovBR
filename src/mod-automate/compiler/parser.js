/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/parser.js
- Hash: 94b7e8ebc5b8aae3ac3b7b21a7a9e908
- Sign: eb8c2fa41ad2b2f52cb8abad9b660601cdf62ae5f220d43842dc77a594ea32b3
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/parser.js
 * - Classe Exportada: JusGovMarcaParser (UMD/IIFE)
 * - Responsabilidade: Camada 1 do Compilador Marca — Análise Sintática formal
 *   por descida recursiva consumindo tokens do Lexer e construindo a AST canônica,
 *   com recuperação de erros (panic-mode) para listar múltiplos erros por análise.
 * - Referências: ADR-012, ARQ-24, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(
            require('./lexer.js'),
            require('./ast.js')
        );
    } else {
        root.JusGovMarcaParser = factory(
            root.JusGovMarcaLexer,
            root.JusGovMarcaAst
        );
    }
}(typeof self !== 'undefined' ? self : this, function (LexerCls, Ast) {
    'use strict';

    /**
     * Parser formal por descida recursiva da Linguagem Marca (.marca).
     */
    class JusGovMarcaParser {
        static get NULL_OBJECT() {
            return Object.freeze({ analisarCodigo: () => ({ ast: { tipoNo: 'Programa', corpo: [] }, erros: [], totalTokens: 0 }), analisarDocumentoMarkdown: () => ({ ast: { tipoNo: 'Programa', corpo: [] }, erros: [], totalTokens: 0, totalBlocos: 0 }) });
        }
        constructor(opcoes = {}) {
            this._lexer = opcoes.lexer || (typeof LexerCls === 'function' ? new LexerCls() : null);
            this._ast = opcoes.ast || Ast;
        }

        /**
         * Analisa código Marca puro e retorna { ast, tokens, erros, totalTokens }.
         */
        analisarCodigo(codigo, opcoes = {}) {
            const arquivo = String(opcoes.arquivo || 'script.marca');
            const lexRes = this._lexer.tokenizar(codigo, opcoes);
            const tokens = lexRes.tokens;
            const erros = lexRes.erros.slice();
            let pos = 0;

            const atual = () => tokens[pos] || tokens[tokens.length - 1];
            const espiar = (k = 1) => tokens[pos + k] || tokens[tokens.length - 1];
            const ehFim = () => atual().tipo === 'EOF';

            const pularQuebras = () => {
                while (!ehFim() && (atual().tipo === 'NEWLINE' || (atual().tipo === 'PUNCT' && atual().lexema === ';'))) {
                    pos++;
                }
            };

            const consumirSe = (tipo, lexema = null) => {
                const tk = atual();
                if (tk.tipo === tipo && (lexema === null || tk.lexema === lexema)) {
                    pos++;
                    return tk;
                }
                return null;
            };

            const exigir = (tipo, lexema, codigoErr, msg) => {
                const tk = consumirSe(tipo, lexema);
                if (tk) return tk;
                const a = atual();
                erros.push({
                    severidade: 'erro', fase: 'sintatico', codigo: codigoErr,
                    mensagem: msg + ` (encontrado "${a.lexema || a.tipo}").`,
                    arquivo, linha: a.linha, coluna: a.coluna
                });
                return null;
            };

            const sincronizar = () => {
                while (!ehFim()) {
                    const tk = atual();
                    if (tk.tipo === 'NEWLINE' || tk.lexema === ';' || tk.lexema === '}') {
                        if (tk.lexema !== '}') pos++;
                        return;
                    }
                    if (tk.tipo === 'KEYWORD' && ['if', 'while', 'for', 'switch', 'try', 'retry', 'parallel', 'var', 'return', 'with', 'scope', 'spawn', 'on'].includes(tk.lexema)) {
                        return;
                    }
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
                    if ((tkIni.tipo === 'IDENT' || tkIni.tipo === 'KEYWORD') && espiar(1).tipo === 'OPERATOR' && espiar(1).lexema === '=') {
                        const nomeArg = tkIni.lexema;
                        pos += 2;
                        const valArg = lerExpressao();
                        args.push(this._ast.argumentoNomeado(nomeArg, valArg, tkIni));
                    } else {
                        args.push(lerExpressao());
                    }
                    pularQuebras();
                    if (!consumirSe('PUNCT', ',')) break;
                }
                return args;
            };

            const lerPrimaria = () => {
                const tk = atual();
                if (tk.tipo === 'NUMBER' || tk.tipo === 'STRING' || tk.tipo === 'BOOLEAN') {
                    pos++;
                    return this._ast.literal(tk.valor, tk.tipo.toLowerCase(), tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'null') {
                    pos++;
                    return this._ast.literal(null, 'null', tk);
                }
                if (tk.tipo === 'PUNCT' && tk.lexema === '(') {
                    pos++;
                    const expr = lerExpressao();
                    exigir('PUNCT', ')', 'SIN_PARENTESE_NAO_FECHADO', 'Esperado ")" para fechar expressão');
                    return expr;
                }
                if (tk.tipo === 'PUNCT' && tk.lexema === '[') {
                    pos++;
                    const itens = [];
                    pularQuebras();
                    while (!ehFim() && atual().lexema !== ']') {
                        itens.push(lerExpressao());
                        pularQuebras();
                        if (!consumirSe('PUNCT', ',')) break;
                        pularQuebras();
                    }
                    exigir('PUNCT', ']', 'SIN_COLCHETE_NAO_FECHADO', 'Esperado "]" para fechar lista');
                    return this._ast.literal(itens, 'list', tk);
                }
                if (tk.tipo === 'PUNCT' && tk.lexema === '{') {
                    pos++;
                    const entradas = [];
                    pularQuebras();
                    while (!ehFim() && atual().lexema !== '}') {
                        const kTk = atual();
                        pos++;
                        if (consumirSe('PUNCT', ':')) {
                            entradas.push({ chave: kTk.valor, valor: lerExpressao() });
                        }
                        pularQuebras();
                        if (!consumirSe('PUNCT', ',')) break;
                        pularQuebras();
                    }
                    exigir('PUNCT', '}', 'SIN_OBJETO_NAO_FECHADO', 'Esperado "}" para fechar objeto literal');
                    return this._ast.literal(entradas, 'record', tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'new') {
                    consumir();
                    const nmNew = (!ehFim() && (atual().tipo === 'IDENT' || atual().tipo === 'KEYWORD')) ? consumir().lexema : '';
                    const argsNew = [];
                    if (aceitar('PUNC', '(')) {
                        while (!ehFim() && !(atual().tipo === 'PUNC' && atual().lexema === ')')) {
                            argsNew.push(lerExpressao());
                            if (!aceitar('PUNC', ',')) break;
                        }
                        aceitar('PUNC', ')');
                    }
                    return this._ast.novaInstancia(nmNew, argsNew, tk);
                }
                if ((tk.tipo === 'KEYWORD' || tk.tipo === 'IDENT') && (tk.lexema === 'this' || tk.lexema === 'self')) {
                    consumir();
                    return this._ast.referenciaThis(tk);
                }
                if (tk.tipo === 'IDENT' || tk.tipo === 'KEYWORD') {
                    pos++;
                    return this._ast.identificador(tk.lexema, tk);
                }
                erros.push({
                    severidade: 'erro', fase: 'sintatico', codigo: 'SIN_EXPRESSAO_ESPERADA',
                    mensagem: `Expressão esperada, mas encontrado "${tk.lexema || tk.tipo}".`,
                    arquivo, linha: tk.linha, coluna: tk.coluna
                });
                pos++;
                return this._ast.literal(null, 'error', tk);
            };

            const lerPosfixa = () => {
                let expr = lerPrimaria();
                while (!ehFim()) {
                    const tk = atual();
                    if ((tk.tipo === 'PUNCT' && tk.lexema === '.') || (tk.tipo === 'OPERATOR' && (tk.lexema === '?.' || tk.lexema === '::'))) {
                        pos++;
                        const propTk = atual();
                        if (propTk.tipo === 'IDENT' || propTk.tipo === 'KEYWORD') {
                            pos++;
                            expr = this._ast.acessoMembro(expr, propTk.lexema, false, tk);
                        } else {
                            erros.push({
                                severidade: 'erro', fase: 'sintatico', codigo: 'SIN_PROPRIEDADE_ESPERADA',
                                mensagem: 'Esperado nome de propriedade após ".".',
                                arquivo, linha: propTk.linha, coluna: propTk.coluna
                            });
                            break;
                        }
                    } else if (tk.tipo === 'PUNCT' && tk.lexema === '[') {
                        pos++;
                        const idxExpr = lerExpressao();
                        exigir('PUNCT', ']', 'SIN_INDICE_NAO_FECHADO', 'Esperado "]" ao final de acesso indexado');
                        expr = this._ast.acessoMembro(expr, idxExpr, true, tk);
                    } else if (tk.tipo === 'PUNCT' && tk.lexema === '(') {
                        pos++;
                        const args = lerListaArgumentos();
                        exigir('PUNCT', ')', 'SIN_CHAMADA_NAO_FECHADA', 'Esperado ")" ao final da chamada de função');
                        expr = this._ast.chamada(expr, args, false, tk);
                    } else if (tk.tipo === 'OPERATOR' && (tk.lexema === '++' || tk.lexema === '--')) {
                        pos++;
                        expr = this._ast.expressaoUnaria(tk.lexema, expr, tk);
                    } else {
                        break;
                    }
                }
                return expr;
            };

            const lerUnaria = () => {
                const tk = atual();
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'await') {
                    pos++;
                    return lerUnaria();
                }
                /* ADR-110: Prefixos opcionais de comando em ternários (:cmd(), >cmd(), \cmd(), &cmd(), ^cmd()) */
                const ehPrefCmd = ((tk.tipo === 'PUNCT' && tk.lexema === ':') || (tk.tipo === 'OPERATOR' && ['>', '\\', '&', '^'].includes(tk.lexema)))
                    && tokens[pos + 1] && tokens[pos + 1].tipo === 'IDENT'
                    && tokens[pos + 2] && ((tokens[pos + 2].tipo === 'PUNCT' && (tokens[pos + 2].lexema === '(' || tokens[pos + 2].lexema === '.')) || (tokens[pos + 2].tipo === 'OPERATOR' && tokens[pos + 2].lexema === '?.'));
                if (ehPrefCmd) {
                    pos++;
                    return lerPosfixa();
                }
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'not' || tk.lexema === 'nao')) {
                    pos++;
                    return this._ast.expressaoUnaria('!', lerUnaria(), tk);
                }
                if ((tk.tipo === 'OPERATOR' && (tk.lexema === '!' || tk.lexema === '-' || tk.lexema === '+' || tk.lexema === '++' || tk.lexema === '--' || tk.lexema === '~' || tk.lexema === '^')) || (tk.tipo === 'KEYWORD' && (tk.lexema === 'typeof' || tk.lexema === 'new'))) {
                    pos++;
                    return this._ast.expressaoUnaria(tk.lexema, lerUnaria(), tk);
                }
                return lerPosfixa();
            };

            const lerBinaria = (lerProximo, ops, kwAliases = null) => {
                let esq = lerProximo();
                while (!ehFim() && (
                    (atual().tipo === 'OPERATOR' && ops.includes(atual().lexema))
                    || (kwAliases && atual().tipo === 'KEYWORD' && Object.prototype.hasOwnProperty.call(kwAliases, atual().lexema))
                )) {
                    const opTk = atual();
                    pos++;
                    const opNorm = (opTk.tipo === 'KEYWORD' && kwAliases) ? kwAliases[opTk.lexema] : (opTk.lexema === '<>' ? '!=' : opTk.lexema);
                    const dir = lerProximo();
                    esq = this._ast.expressaoBinaria(opNorm, esq, dir, opTk);
                }
                return esq;
            };

            const lerExpressao = () => {
                const lerMult = () => lerBinaria(lerUnaria, ['*', '/', '%', '**']);
                const lerSoma = () => lerBinaria(lerMult, ['+', '-', '&', '..']);
                const lerRel = () => lerBinaria(lerSoma, ['<', '<=', '>', '>=']);
                const lerIg = () => lerBinaria(lerRel, ['===', '!==', '==', '!=', '<>', '~=']);
                const lerAnd = () => lerBinaria(lerIg, ['&&'], { and: '&&' });
                const lerOr = () => lerBinaria(lerAnd, ['||', '??', '?:'], { or: '||' });
                const lerPipe = () => lerBinaria(lerOr, ['|', '|>', '->']);
                let cond = lerPipe();
                if (!ehFim() && atual().tipo === 'OPERATOR' && atual().lexema === '?') {
                    const tkQ = tokens[pos++];
                    const ent = lerExpressao();
                    exigir('PUNCT', ':', 'SIN_TERNARIO_DOISPONTOS', 'Esperado ":" na expressão ternária');
                    const sen = lerExpressao();
                    return this._ast.expressaoCondicional(cond, ent, sen, tkQ);
                }
                return cond;
            };

            const lerBloco = () => {
                pularQuebras();
                const tkAbre = exigir('PUNCT', '{', 'SIN_BLOCO_ABERTURA', 'Esperado "{" para iniciar bloco');
                const corpo = [];
                pularQuebras();
                while (!ehFim() && atual().lexema !== '}') {
                    const stmt = lerInstrucao();
                    if (stmt) corpo.push(stmt);
                    pularQuebras();
                }
                exigir('PUNCT', '}', 'SIN_BLOCO_FECHAMENTO', 'Esperado "}" para encerrar bloco');
                return this._ast.bloco(corpo, tkAbre || atual());
            };

            const lerInstrucao = () => {
                pularQuebras();
                if (ehFim()) return null;
                const tk = atual();

                /* off <instrucao> (desabilitada sem apagar) */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'off') {
                    pos++;
                    return this._ast.instrucaoDesabilitada(lerInstrucao(), tk);
                }

                /* var nome[:tipo] = expr */
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'var' || tk.lexema === 'let' || tk.lexema === 'const')) {
                    pos++;
                    const nmTk = exigir('IDENT', null, 'SIN_VAR_NOME', 'Esperado nome da variável após "var"');
                    let tpDado = 'auto';
                    if (consumirSe('PUNCT', ':')) {
                        const tpTk = atual();
                        if (tpTk.tipo === 'IDENT' || tpTk.tipo === 'KEYWORD') {
                            tpDado = tpTk.lexema;
                            pos++;
                        }
                    }
                    let init = null;
                    if (consumirSe('OPERATOR', '=')) init = lerExpressao();
                    return this._ast.declaracaoVar(nmTk ? nmTk.lexema : '_anon', tpDado, init, 'local', tk);
                }

                /* if (cond) { ... } [else if ... | else { ... }] */
                /* ADR-058: Declaração de Classe OO (class Nome [extends Pai] { constructor(...) {} metodo(...) {} }) */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'class') {
                    const tkC = consumir();
                    const nmCls = (!ehFim() && (atual().tipo === 'IDENT' || atual().tipo === 'KEYWORD')) ? consumir().lexema : 'ClasseAnonima';
                    let paiCls = '';
                    if (!ehFim() && (atual().lexema === 'extends' || atual().lexema === ':')) {
                        consumir();
                        if (!ehFim() && atual().tipo === 'IDENT') paiCls = consumir().lexema;
                    }
                    const metodos = [];
                    if (aceitar('PUNC', '{')) {
                        while (!ehFim() && !(atual().tipo === 'PUNC' && atual().lexema === '}')) {
                            if (aceitar('PUNC', ';')) continue;
                            const tkM = atual();
                            let ehAsyncM = false;
                            if (atual().lexema === 'async') { ehAsyncM = true; consumir(); }
                            if (atual().lexema === 'function' || atual().lexema === 'def') consumir();
                            if (ehFim() || (atual().tipo === 'PUNC' && atual().lexema === '}')) break;
                            const nmM = consumir().lexema;
                            const paramsM = [];
                            if (aceitar('PUNC', '(')) {
                                while (!ehFim() && !(atual().tipo === 'PUNC' && atual().lexema === ')')) {
                                    if (atual().tipo === 'IDENT' || atual().tipo === 'KEYWORD') {
                                        const pNm = String(consumir().lexema || '').replace(/^\$/, '');
                                        if (pNm !== 'self' && pNm !== 'this') paramsM.push(pNm);
                                        if (aceitar('PUNC', ':') && !ehFim()) consumir();
                                        if (aceitar('OPERATOR', '=')) lerExpressao();
                                    } else {
                                        consumir();
                                    }
                                    if (!aceitar('PUNC', ',')) break;
                                }
                                aceitar('PUNC', ')');
                            }
                            const corpoM = lerBloco();
                            metodos.push(this._ast.metodoClasse(nmM, paramsM, corpoM, ehAsyncM, tkM));
                        }
                        aceitar('PUNC', '}');
                    }
                    return this._ast.declaracaoClasse(nmCls, paiCls, metodos, tkC);
                }

                if (tk.tipo === 'KEYWORD' && tk.lexema === 'if') {
                    pos++;
                    exigir('PUNCT', '(', 'SIN_IF_ABRE', 'Esperado "(" após "if"');
                    const cond = lerExpressao();
                    exigir('PUNCT', ')', 'SIN_IF_FECHA', 'Esperado ")" após condição do "if"');
                    const cons = lerBloco();
                    let alt = null;
                    pularQuebras();
                    if (consumirSe('KEYWORD', 'else')) {
                        pularQuebras();
                        alt = (atual().tipo === 'KEYWORD' && atual().lexema === 'if') ? lerInstrucao() : lerBloco();
                    }
                    return this._ast.se(cond, cons, alt, tk);
                }

                /* region "..." { ... } | block/group ["..."] { ... } | code { ... } */
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'region' || tk.lexema === 'block' || tk.lexema === 'group' || tk.lexema === 'code')) {
                    pos++;
                    if (atual().tipo === 'STRING') pos++;
                    else if (atual().lexema === '(') { pos++; lerListaArgumentos(); consumirSe('PUNCT', ')'); }
                    return lerBloco();
                }

                /* fallback / failback { ... } or { ... } */
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'fallback' || tk.lexema === 'failback')) {
                    pos++;
                    const ramosFb = [lerBloco()];
                    pularQuebras();
                    while (!ehFim() && atual().tipo === 'KEYWORD' && (atual().lexema === 'or' || atual().lexema === 'else' || atual().lexema === 'fallback' || atual().lexema === 'failback')) {
                        pos++;
                        pularQuebras();
                        ramosFb.push(atual().lexema === '{' ? lerBloco() : lerInstrucao());
                        pularQuebras();
                    }
                    return this._ast.cadeiaFallback(ramosFb, tk);
                }

                /* do { ... } while (cond) [max=N] */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'do') {
                    pos++;
                    const corpoDo = lerBloco();
                    pularQuebras();
                    exigir('KEYWORD', 'while', 'SIN_DO_WHILE', 'Esperado "while" após bloco "do"');
                    exigir('PUNCT', '(', 'SIN_DO_ABRE', 'Esperado "(" após "while" do "do..while"');
                    const condDo = lerExpressao();
                    exigir('PUNCT', ')', 'SIN_DO_FECHA', 'Esperado ")" após condição do "do..while"');
                    let maxDo = null;
                    if (atual().tipo === 'IDENT' && String(atual().lexema || '').toLowerCase() === 'max' && espiar(1).lexema === '=') { pos += 2; maxDo = lerExpressao(); }
                    return this._ast.fazerEnquanto(condDo, corpoDo, maxDo, tk);
                }

                /* while (cond) [max=N] { ... } */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'while') {
                    pos++;
                    exigir('PUNCT', '(', 'SIN_WHILE_ABRE', 'Esperado "(" após "while"');
                    const cond = lerExpressao();
                    exigir('PUNCT', ')', 'SIN_WHILE_FECHA', 'Esperado ")" após condição do "while"');
                    let maxIt = null;
                    if (atual().tipo === 'IDENT' && String(atual().lexema || '').toLowerCase() === 'max' && espiar(1).lexema === '=') {
                        pos += 2;
                        maxIt = lerExpressao();
                    }
                    return this._ast.enquanto(cond, lerBloco(), maxIt, tk);
                }

                /* for ([var] item in|of lista) { ... } */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'for') {
                    pos++;
                    exigir('PUNCT', '(', 'SIN_FOR_ABRE', 'Esperado "(" após "for"');
                    (consumirSe('KEYWORD', 'var') || consumirSe('KEYWORD', 'let') || consumirSe('KEYWORD', 'const'));
                    const varTk = exigir('IDENT', null, 'SIN_FOR_VAR', 'Esperado identificador de iteração no "for"');
                    if (!consumirSe('KEYWORD', 'in') && !consumirSe('KEYWORD', 'of')) {
                        consumirSe('OPERATOR', '=');
                    }
                    const iter = lerExpressao();
                    exigir('PUNCT', ')', 'SIN_FOR_FECHA', 'Esperado ")" após cabeçalho do "for"');
                    return this._ast.para(varTk ? varTk.lexema : '_it', iter, lerBloco(), tk);
                }

                /* switch (expr) { case ...: ... default: ... } */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'switch') {
                    pos++;
                    exigir('PUNCT', '(', 'SIN_SWITCH_ABRE', 'Esperado "(" após "switch"');
                    const disc = lerExpressao();
                    exigir('PUNCT', ')', 'SIN_SWITCH_FECHA', 'Esperado ")" após expressão do "switch"');
                    pularQuebras();
                    exigir('PUNCT', '{', 'SIN_SWITCH_BLOCO', 'Esperado "{" no corpo do "switch"');
                    const casos = [];
                    pularQuebras();
                    while (!ehFim() && atual().lexema !== '}') {
                        if (consumirSe('KEYWORD', 'case')) {
                            let opCaso = '==';
                            if (atual().tipo === 'OPERATOR' && ['==', '!=', '~', '^'].includes(atual().lexema)) {
                                opCaso = tokens[pos++].lexema;
                            }
                            const teste = lerExpressao();
                            exigir('PUNCT', ':', 'SIN_CASE_DOISPONTOS', 'Esperado ":" após cláusula "case"');
                            const corpoCaso = [];
                            pularQuebras();
                            while (!ehFim() && atual().lexema !== '}' && !(atual().tipo === 'KEYWORD' && (atual().lexema === 'case' || atual().lexema === 'default'))) {
                                const st = lerInstrucao();
                                if (st) corpoCaso.push(st);
                                pularQuebras();
                            }
                            casos.push({ tipo: 'case', operador: opCaso, teste, corpo: corpoCaso });
                        } else if (consumirSe('KEYWORD', 'default')) {
                            exigir('PUNCT', ':', 'SIN_DEFAULT_DOISPONTOS', 'Esperado ":" após "default"');
                            const corpoDef = [];
                            pularQuebras();
                            while (!ehFim() && atual().lexema !== '}') {
                                const st = lerInstrucao();
                                if (st) corpoDef.push(st);
                                pularQuebras();
                            }
                            casos.push({ tipo: 'default', teste: null, corpo: corpoDef });
                        } else {
                            sincronizar();
                            break;
                        }
                    }
                    exigir('PUNCT', '}', 'SIN_SWITCH_FECHA_BLOCO', 'Esperado "}" ao fim do "switch"');
                    return this._ast.switchNo(disc, casos, tk);
                }

                /* try ["Nome"] [onError="..."] { ... } [catch (e) { ... }] [finally { ... }] */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'try') {
                    pos++;
                    let rotulo = '';
                    let onError = '';
                    if (atual().tipo === 'STRING') rotulo = String(tokens[pos++].valor || '');
                    if (atual().tipo === 'IDENT' && String(atual().lexema || '').toLowerCase() === 'onerror' && espiar(1).lexema === '=') {
                        pos += 2;
                        if (atual().tipo === 'STRING') onError = String(tokens[pos++].valor || '');
                    }
                    const blTry = lerBloco();
                    let varCatch = '', blCatch = null, blFin = null;
                    pularQuebras();
                    if (consumirSe('KEYWORD', 'catch') || consumirSe('KEYWORD', 'fallback') || consumirSe('KEYWORD', 'failback')) {
                        if (consumirSe('PUNCT', '(')) {
                            const vc = consumirSe('IDENT');
                            varCatch = vc ? vc.lexema : '_err';
                            exigir('PUNCT', ')', 'SIN_CATCH_FECHA', 'Esperado ")" após variável do "catch"');
                        }
                        blCatch = lerBloco();
                    }
                    pularQuebras();
                    if (consumirSe('KEYWORD', 'finally')) {
                        blFin = lerBloco();
                    }
                    return this._ast.tentar(rotulo, onError, blTry, varCatch, blCatch, blFin, tk);
                }

                /* retry(...) { ... } [onFail (e) { ... }] */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'retry') {
                    pos++;
                    let opsR = [];
                    if (consumirSe('PUNCT', '(')) {
                        opsR = lerListaArgumentos();
                        exigir('PUNCT', ')', 'SIN_RETRY_FECHA', 'Esperado ")" nos parâmetros de "retry"');
                    }
                    const corpoR = lerBloco();
                    let varE = '', blFalha = null;
                    pularQuebras();
                    if (consumirSe('KEYWORD', 'onfail')) {
                        if (consumirSe('PUNCT', '(')) {
                            const ve = consumirSe('IDENT');
                            varE = ve ? ve.lexema : '_err';
                            exigir('PUNCT', ')', 'SIN_ONFAIL_FECHA', 'Esperado ")" após variável de "onFail"');
                        }
                        blFalha = lerBloco();
                    }
                    return this._ast.retentar(opsR, corpoR, varE, blFalha, tk);
                }

                /* parallel(...) { branch { ... } ... } */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'parallel') {
                    pos++;
                    let opsP = [];
                    if (consumirSe('PUNCT', '(')) {
                        opsP = lerListaArgumentos();
                        exigir('PUNCT', ')', 'SIN_PARALLEL_FECHA', 'Esperado ")" nos parâmetros de "parallel"');
                    }
                    pularQuebras();
                    exigir('PUNCT', '{', 'SIN_PARALLEL_ABRE', 'Esperado "{" no corpo de "parallel"');
                    const ramos = [];
                    pularQuebras();
                    while (!ehFim() && atual().lexema !== '}') {
                        if (consumirSe('KEYWORD', 'branch')) {
                            ramos.push(lerBloco());
                        } else {
                            const st = lerInstrucao();
                            if (st) ramos.push(this._ast.bloco([st], st.loc));
                        }
                        pularQuebras();
                    }
                    exigir('PUNCT', '}', 'SIN_PARALLEL_FIM', 'Esperado "}" ao fim de "parallel"');
                    return this._ast.paralelo(opsP, ramos, tk);
                }

                /* with timeout(ms) { ... } OU with lock(...) { ... } */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'with') {
                    pos++;
                    if (!ehFim() && String(atual().lexema || '').toLowerCase() === 'timeout') {
                        pos++;
                        let exprMs = this._ast.literal(5000, 'number', tk);
                        if (consumirSe('PUNCT', '(')) {
                            if (!ehFim() && atual().lexema !== ')') exprMs = lerExpressao();
                            exigir('PUNCT', ')', 'SIN_TIMEOUT_FECHA', 'Esperado ")" em "with timeout"');
                        }
                        return this._ast.comTimeout(exprMs, lerBloco(), tk);
                    }
                    consumirSe('KEYWORD', 'lock');
                    let argsL = [];
                    if (consumirSe('PUNCT', '(')) {
                        argsL = lerListaArgumentos();
                        exigir('PUNCT', ')', 'SIN_LOCK_FECHA', 'Esperado ")" em "with lock"');
                    }
                    return this._ast.comLock(argsL, lerBloco(), tk);
                }

                /* scope(...) { ... } / spawn(...) { ... } / loop Nome { ... } / on ... { ... } */
                if (tk.tipo === 'KEYWORD' && (tk.lexema === 'scope' || tk.lexema === 'spawn')) {
                    const kw = tk.lexema;
                    if (espiar(1).lexema === '(') {
                        pos += 2;
                        const argsS = lerListaArgumentos();
                        exigir('PUNCT', ')', 'SIN_ESCOPO_FECHA', `Esperado ")" após parâmetros de "${kw}"`);
                        const corpoS = atual().lexema === '{' ? lerBloco() : this._ast.bloco([], tk);
                        return kw === 'scope' ? this._ast.escopoBloco(argsS, corpoS, tk) : this._ast.spawnBloco(argsS, corpoS, tk);
                    }
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'loop') {
                    pos++;
                    const rot = (atual().tipo === 'IDENT') ? tokens[pos++].lexema : '';
                    return this._ast.loopNo(rot, lerBloco(), tk);
                }
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'on') {
                    pos++;
                    const alvoEv = lerExpressao();
                    return this._ast.eventoOn(alvoEv, lerBloco(), tk);
                }

                /* return / break / continue / throw / exit / stop */
                if (tk.tipo === 'KEYWORD' && tk.lexema === 'return') {
                    pos++;
                    const valRet = (!ehFim() && atual().tipo !== 'NEWLINE' && atual().lexema !== ';' && atual().lexema !== '}') ? lerExpressao() : null;
                    return this._ast.retorno(valRet, tk);
                }
                if (tk.tipo === 'KEYWORD' && ['break', 'continue', 'throw', 'exit', 'stop'].includes(tk.lexema)) {
                    const cmd = tk.lexema;
                    pos++;
                    let argCtrl = null;
                    if (!ehFim() && atual().tipo !== 'NEWLINE' && atual().lexema !== ';' && atual().lexema !== '}') {
                        argCtrl = lerExpressao();
                    }
                    return this._ast.fluxoControle(cmd, argCtrl, tk);
                }

                /* ADR-019: Suporte flexível case-insensitive a async/await/call com ou sem parênteses (CALL func, CALL Func (), Func) */
                let ehAsync = false;
                if (consumirSe('KEYWORD', 'async')) ehAsync = true;
                consumirSe('KEYWORD', 'await');
                const teveCall = Boolean(consumirSe('KEYWORD', 'call'));

                const consumirFallbackInlineSeHouver = (noPrimario) => {
                    if (!noPrimario) return noPrimario;
                    const ramosFb = [noPrimario];
                    while (!ehFim() && atual().tipo === 'KEYWORD' && (atual().lexema === 'fallback' || atual().lexema === 'failback')) {
                        pos++;
                        if (atual().lexema === '{') {
                            ramosFb.push(lerBloco());
                        } else {
                            consumirSe('KEYWORD', 'await');
                            ramosFb.push(lerExpressao());
                        }
                    }
                    return ramosFb.length > 1 ? this._ast.cadeiaFallback(ramosFb, tk) : noPrimario;
                };

                const esq = lerExpressao();
                /* ADR-053 / ROOT-23: Operador `:=` declara fórmula declarativa reativa (Computed Signal / Power Fx) no mesmo estado */
                if (!ehFim() && atual().tipo === 'OPERATOR' && atual().lexema === ':=') {
                    pos++;
                    const exprReativa = lerExpressao();
                    const depsSet = new Set();
                    this._ast.percorrer(exprReativa, (subNo) => {
                        if (subNo && subNo.tipoNo === 'Identificador' && /^(?:\$|&_)/.test(String(subNo.nome || ''))) {
                            depsSet.add(String(subNo.nome).slice(1));
                        }
                    });
                    const alvoNm = (esq && esq.tipoNo === 'Identificador') ? String(esq.nome || '').replace(/^\$/, '') : '_reativo';
                    return this._ast.formulaReativa(alvoNm, Array.from(depsSet), exprReativa, '', tk);
                }
                if (!ehFim() && atual().tipo === 'OPERATOR' && ['=', '+=', '-=', '&=', '*=', '/=', '%=', '**=', '^=', '??=', '||=', '&&='].includes(atual().lexema)) {
                    const opAtrib = tokens[pos++].lexema;
                    consumirSe('KEYWORD', 'await');
                    const teveCallDir = Boolean(consumirSe('KEYWORD', 'call'));
                    let dir = lerExpressao();
                    if (teveCallDir && dir && (dir.tipoNo === 'Identificador' || dir.tipoNo === 'AcessoMembro')) {
                        dir = this._ast.chamada(dir, [], false, dir.loc);
                    }
                    dir = consumirFallbackInlineSeHouver(dir);
                    return this._ast.atribuicao(esq, opAtrib, dir, tk);
                }
                /* Converte CALL func ou identificador/membro isolado em nó de Chamada com 0 args quando não houve () */
                if (esq && (esq.tipoNo === 'Identificador' || esq.tipoNo === 'AcessoMembro') && (teveCall || atual().tipo === 'NEWLINE' || atual().tipo === 'EOF' || atual().lexema === ';' || atual().lexema === '}' || (atual().tipo === 'KEYWORD' && (atual().lexema === 'fallback' || atual().lexema === 'failback')))) {
                    return consumirFallbackInlineSeHouver(this._ast.chamada(esq, [], ehAsync, tk));
                }
                if (ehAsync && esq && esq.tipoNo === 'Chamada') {
                    esq.assincrona = true;
                }
                if (!ehFim() && atual().tipo === 'KEYWORD' && (atual().lexema === 'fallback' || atual().lexema === 'failback')) {
                    return consumirFallbackInlineSeHouver(esq);
                }
                if (!ehFim() && atual().lexema === '{') {
                    const blExtra = lerBloco();
                    return this._ast.eventoOn(esq, blExtra, tk);
                }
                return esq;
            };

            const corpoPrograma = [];
            pularQuebras();
            while (!ehFim()) {
                const posAntes = pos;
                const stmt = lerInstrucao();
                if (stmt) corpoPrograma.push(stmt);
                pularQuebras();
                if (pos === posAntes) {
                    const preso = atual();
                    erros.push({
                        severidade: 'erro', fase: 'sintatico', codigo: 'SIN_TOKEN_INESPERADO',
                        mensagem: `Token inesperado "${preso.lexema || preso.tipo}" não reconhecido pela gramática Marca.`,
                        arquivo, linha: preso.linha, coluna: preso.coluna
                    });
                    pos++;
                    sincronizar();
                }
            }

            const ast = this._ast.programa(corpoPrograma, { arquivo }, { linha: Number(opcoes.linhaBase || 1), coluna: 1 });
            return { ast, tokens, erros, totalTokens: lexRes.totalTokens };
        }

        /**
         * Analisa um documento Markdown (.md) completo contendo 1..N blocos ```marca.
         */
        analisarDocumentoMarkdown(textoMd, opcoes = {}) {
            const arquivo = String(opcoes.arquivo || 'contexto.md');
            const blocos = this._lexer.extrairBlocosDeMarkdown(textoMd);
            const erros = [];
            const corpoGlobal = [];
            let totalTokens = 0;

            blocos.forEach((bl) => {
                if (bl.blocoNaoFechado) {
                    erros.push({
                        severidade: 'erro', fase: 'lexico', codigo: 'LEX_BLOCO_MD_NAO_FECHADO',
                        mensagem: `Bloco \`\`\`${bl.linguagem} iniciado na linha ${bl.linhaInicial - 1} não foi fechado com \`\`\`.`,
                        arquivo, linha: bl.linhaInicial - 1, coluna: 1
                    });
                }
                let codigoNorm = bl.codigo;
                const NormCls = (typeof self !== 'undefined' && typeof self.JusGovMarcaNormalizadorSintaxe === 'function')
                    ? self.JusGovMarcaNormalizadorSintaxe
                    : ((typeof window !== 'undefined' && typeof window.JusGovMarcaNormalizadorSintaxe === 'function') ? window.JusGovMarcaNormalizadorSintaxe : null);
                if (NormCls && ['typescript', 'ts', 'python', 'py', 'java', 'csharp', 'cs', 'c#', 'c', 'pascal', 'pas', 'pascal_oo', 'delphi', 'cpp', 'c++', 'vbscript', 'vbs', 'vba', 'power_automate', 'pad', 'robin', 'power_fx', 'powerfx', 'fx', 'css', 'md', 'json'].includes(String(bl.linguagem || '').toLowerCase())) {
                    codigoNorm = NormCls.normalizarLinhasParaCompilador(bl.codigo, bl.linguagem).linhas.join('\n');
                }
                const res = this.analisarCodigo(codigoNorm, { linhaBase: bl.linhaInicial, arquivo });
                totalTokens += res.totalTokens;
                erros.push(...res.erros);
                /* ADR-051: Cada bloco de método no .md é encapsulado em seu próprio Bloco AST independente,
                 * impedindo que `return` no fim de um método dispare falso positivo SEM_CODIGO_INALCANCAVEL no método seguinte */
                if (res.ast && Array.isArray(res.ast.corpo) && res.ast.corpo.length > 0) {
                    const noBlocoRot = this._ast.bloco(res.ast.corpo, { linha: bl.linhaInicial, coluna: 1 });
                    noBlocoRot.ehBlocoMetodoMd = true;
                    noBlocoRot.linguagem = bl.linguagem || 'marca';
                    corpoGlobal.push(noBlocoRot);
                }
            });

            const ast = this._ast.programa(corpoGlobal, { arquivo, totalBlocos: blocos.length }, { linha: 1, coluna: 1 });
            return { ast, erros, totalTokens, totalBlocos: blocos.length };
        }
    }

    return JusGovMarcaParser;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "parser";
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
            origem: "src/mod-automate/compiler/parser.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
