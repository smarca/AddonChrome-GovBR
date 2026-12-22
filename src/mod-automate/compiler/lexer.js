/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/lexer.js
- Hash: d35594afe3490ceddfbdc07e2c423b41
- Sign: ceb7b14361eb17816f687a7eccb82c1e4b5e88590a217e8534ed96f709692382
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/lexer.js
 * - Classe Exportada: JusGovMarcaLexer (UMD/IIFE)
 * - Responsabilidade: Camada 1 do Compilador Marca - Análise Léxica (Scanner).
 *   Converte blocos .marca (ou cercados ```marca em .md) em fluxo determinístico de tokens tipados.
 * - Referências: ADR-012, ARQ-24, ROOT-38, ROOT-40, ADR-205, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaLexer = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PALAVRAS_CHAVE = new Set([
        'and', 'as', 'assert', 'async', 'await', 'between', 'block', 'branch', 'break', 'call', 'case',
        'catch', 'class', 'code', 'const', 'constructor', 'continue', 'default', 'defer', 'delete', 'do',
        'effect', 'else', 'enum', 'exit', 'export', 'extends', 'failback', 'fallback',
        'false', 'finally', 'for', 'from', 'function', 'group', 'guard', 'if', 'implements',
        'import', 'in', 'interface', 'let', 'lock', 'loop', 'match', 'nao', 'new',
        'not', 'null', 'of', 'off', 'on', 'onfail', 'or', 'parallel', 'region',
        'retry', 'return', 'scope', 'signal', 'spawn', 'stop', 'struct', 'super', 'swap',
        'switch', 'this', 'throw', 'true', 'try', 'type', 'typeof', 'var', 'void',
        'is', 'step', 'unless', 'unset', 'until', 'when', 'while', 'with', 'xor'
    ]);

    const OPERADORES_DUPLOS = new Set([
        '===', '!==', '!~=', '!~/', '!$=', '!^=', '!*=', '...', '..=', '??=', '||=', '&&=', ':=', '?.', '??', '?:', '<>', '~=', '^~', '=~', '$=', '~/', '**', '==', '!=', '!~', '!^', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '&=', '^=', '..', '>>', '=>', '::', '++', '--', '|>', '->'
    ]);

    const OPERADORES_SIMPLES = new Set([
        '=', '!', '<', '>', '+', '-', '*', '/', '%', '~', '^', '?', '&', '|', '\\'
    ]);

    const PONTUACAO = new Set(['(', ')', '{', '}', '[', ']', ',', '.', ':', ';']);

    class JusGovMarcaLexer {
        static get NULL_OBJECT() {
            return Object.freeze({ extrairBlocosDeMarkdown: () => [], tokenizar: () => ({ tokens: [], erros: [] }) });
        }

        extrairBlocosDeMarkdown(textoMd) {
            const txt = String(textoMd || '');
            const linhas = txt.split(/\r?\n/);
            const blocos = [];
            let dentro = false, linhaInicio = 0, buf = [], rotulo = '';
            for (let i = 0; i < linhas.length; i++) {
                const ln = linhas[i], trim = ln.trim();
                if (!dentro) {
                    const mAbre = trim.match(/^```(marca|jg|rpa|javascript|js|typescript|ts|code|python|py|java|csharp|cs|c#|c|cpp|c\+\+|pascal_oo|delphi|pascal|pas|vbscript|vbs|vba|pad|robin|power_fx|fx|css|md|markdown|json)?\s*$/i);
                    if (mAbre && mAbre[1]) { dentro = true; linhaInicio = i + 2; rotulo = mAbre[1].toLowerCase(); buf = []; }
                } else {
                    if (/^```\s*$/.test(trim)) {
                        blocos.push({ linguagem: rotulo, linhaInicial: linhaInicio, codigo: buf.join('\n') });
                        dentro = false; buf = [];
                    } else {
                        buf.push(ln);
                    }
                }
            }
            if (dentro) blocos.push({ linguagem: rotulo, linhaInicial: linhaInicio, codigo: buf.join('\n'), blocoNaoFechado: true });
            return blocos;
        }

        tokenizar(fonte, opcoes = {}) {
            const src = String(fonte || ''), n = src.length;
            const arquivo = String(opcoes.arquivo || 'script.marca');
            const incluirComentarios = Boolean(opcoes.incluirComentarios);
            const tokens = [], erros = [];
            let i = 0, linha = Number(opcoes.linhaBase || 1), coluna = 1;

            const avancar = () => { const ch = src[i++]; if (ch === '\n') { linha++; coluna = 1; } else { coluna++; } return ch; };
            const espiar = (desloc = 0) => (i + desloc < n ? src[i + desloc] : '');
            const lerEscape = (lexRef) => {
                if (i >= n) return '';
                const esc = avancar(); lexRef.lex += esc;
                if (esc === 'n') return '\n'; if (esc === 't') return '\t'; if (esc === 'r') return '\r';
                if (esc === 'b') return '\b'; if (esc === 'f') return '\f'; if (esc === 'v') return '\v'; if (esc === '0') return '\0';
                if (esc === 'x' && i + 2 <= n && /^[0-9a-fA-F]{2}$/.test(src.slice(i, i + 2))) { const hx = avancar() + avancar(); lexRef.lex += hx; return String.fromCharCode(parseInt(hx, 16)); }
                if (esc === 'u') {
                    if (espiar(0) === '{') {
                        lexRef.lex += avancar(); let cp = '';
                        while (i < n && espiar(0) !== '}' && cp.length < 8) { const cH = avancar(); lexRef.lex += cH; cp += cH; }
                        if (espiar(0) === '}') lexRef.lex += avancar();
                        const numCp = parseInt(cp, 16);
                        if (Number.isFinite(numCp) && numCp >= 0 && numCp <= 0x10FFFF) return String.fromCodePoint(numCp);
                    } else if (i + 4 <= n && /^[0-9a-fA-F]{4}$/.test(src.slice(i, i + 4))) {
                        const hu = avancar() + avancar() + avancar() + avancar(); lexRef.lex += hu; return String.fromCharCode(parseInt(hu, 16));
                    }
                }
                return esc;
            };

            let emInicioLinha = true;
            while (i < n) {
                const ch = espiar(0);
                if (ch === ' ' || ch === '\t' || ch === '\r') { avancar(); continue; }
                if (ch === '\n') {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    avancar();
                    emInicioLinha = true;
                    tokens.push({ tipo: 'NEWLINE', lexema: '\n', valor: '\n', linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }
                /* ADR-228: Comentário // (início de linha ou inline) exige espaço após // (exceto linha vazia //) */
                if (ch === '/' && espiar(1) === '/') {
                    const lnIni = linha, colIni = coluna, offIni = i; let lex = '';
                    while (i < n && espiar(0) !== '\n') lex += avancar();
                    const aposSl = lex.slice(2);
                    if (aposSl.length > 0 && aposSl[0] !== ' ' && aposSl[0] !== '\t') {
                        erros.push({ severidade: 'erro', fase: 'lexico', codigo: 'LEX_COMENTARIO_SEM_ESPACO', mensagem: 'Comentário "//" exige espaço após o marcador (ex.: "// texto").', arquivo, linha: lnIni, coluna: colIni });
                    }
                    if (incluirComentarios) tokens.push({ tipo: 'COMMENT', estilo: '//', lexema: lex, valor: aposSl.trim(), linha: lnIni, coluna: colIni, offset: offIni });
                    emInicioLinha = false;
                    continue;
                }
                if (ch === '/' && espiar(1) === '*') {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    let lex = avancar() + avancar(), fechado = false;
                    while (i < n) {
                        if (espiar(0) === '*' && espiar(1) === '/') { lex += avancar() + avancar(); fechado = true; break; }
                        lex += avancar();
                    }
                    if (!fechado) erros.push({ severidade: 'erro', fase: 'lexico', codigo: 'LEX_COMENTARIO_NAO_FECHADO', mensagem: 'Comentário de bloco "/*" iniciado sem fechamento "*/".', arquivo, linha: lnIni, coluna: colIni });
                    else if (incluirComentarios) tokens.push({ tipo: 'COMMENT', estilo: '/*', lexema: lex, valor: lex.slice(2, -2).trim(), linha: lnIni, coluna: colIni, offset: offIni });
                    emInicioLinha = false;
                    continue;
                }
                /* ADR-228: Comentário # no início da linha exige espaço após # e protege sigilos #_Janela, ##_Tabela e #{...} */
                if (emInicioLinha && ch === '#') {
                    const p1H = espiar(1);
                    const ehSigiloHash = p1H === '_' || p1H === '{' || (p1H === '#' && espiar(2) === '_');
                    if (!ehSigiloHash) {
                        const lnIni = linha, colIni = coluna, offIni = i; let lex = '';
                        while (i < n && espiar(0) !== '\n') lex += avancar();
                        const aposH = lex.slice(1);
                        if (aposH.length > 0 && aposH[0] !== ' ' && aposH[0] !== '\t') {
                            erros.push({ severidade: 'erro', fase: 'lexico', codigo: 'LEX_COMENTARIO_SEM_ESPACO', mensagem: 'Comentário "#" exige espaço após o marcador (ex.: "# texto"). Para sigilos use "#_Janela" ou "##_Tabela".', arquivo, linha: lnIni, coluna: colIni });
                        }
                        if (incluirComentarios) tokens.push({ tipo: 'COMMENT', estilo: '#', lexema: lex, valor: aposH.trim(), linha: lnIni, coluna: colIni, offset: offIni });
                        emInicioLinha = false;
                        continue;
                    }
                }
                /* ADR-228: Comentário REM no início da linha (case-insensitive, exige espaço ou fim de linha) */
                if (emInicioLinha && /^rem(?=[ \t\r\n]|$)/i.test(src.slice(i, i + 4))) {
                    const lnIni = linha, colIni = coluna, offIni = i; let lex = '';
                    while (i < n && espiar(0) !== '\n') lex += avancar();
                    if (incluirComentarios) tokens.push({ tipo: 'COMMENT', estilo: 'REM', lexema: lex, valor: lex.slice(3).trim(), linha: lnIni, coluna: colIni, offset: offIni });
                    emInicioLinha = false;
                    continue;
                }
                emInicioLinha = false;
                /* ADR-221: String Interpolada C#/Python ($"Olá {$__x}!") e Template Literal (`Olá ${$__x}!`) */
                const ehInterpDollar = (ch === '$' && (espiar(1) === '"' || espiar(1) === "'"));
                if (ehInterpDollar || ch === '`' || ch === '"' || ch === "'") {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    const lexRef = { lex: ehInterpDollar ? (avancar() + avancar()) : avancar() };
                    const aspa = ehInterpDollar ? lexRef.lex[1] : ch;
                    const permiteInterp = ehInterpDollar || aspa === '`';
                    const quasis = []; const exprStrings = [];
                    let val = '', fechada = false, temInterp = false;
                    while (i < n) {
                        const c = espiar(0);
                        if (aspa !== '`' && c === '\n') break;
                        if (c === '\\') { lexRef.lex += avancar(); val += lerEscape(lexRef); continue; }
                        if (c === aspa) { lexRef.lex += avancar(); fechada = true; break; }
                        if (ehInterpDollar && c === '{' && espiar(1) === '{') { lexRef.lex += avancar() + avancar(); val += '{'; continue; }
                        if (ehInterpDollar && c === '}' && espiar(1) === '}') { lexRef.lex += avancar() + avancar(); val += '}'; continue; }
                        /* ADR-229: Aceita `${ expr }` tanto em template `` `...` `` quanto em `$"..."` / `$'...'` (além de `{ expr }`) */
                        const abreDollarChave = c === '$' && espiar(1) === '{';
                        if (permiteInterp && (abreDollarChave || (ehInterpDollar && c === '{'))) {
                            temInterp = true;
                            quasis.push(val); val = '';
                            lexRef.lex += abreDollarChave ? (avancar() + avancar()) : avancar();
                            let subE = '', profE = 1, qE = null, escE = false;
                            while (i < n && profE > 0) {
                                const ce = avancar(); lexRef.lex += ce;
                                if (qE) {
                                    subE += ce;
                                    if (escE) escE = false;
                                    else if (ce === '\\') escE = true;
                                    else if (ce === qE) qE = null;
                                    continue;
                                }
                                if (ce === '"' || ce === "'" || ce === '`') { qE = ce; subE += ce; continue; }
                                if (ce === '{') { profE++; subE += ce; continue; }
                                if (ce === '}') { profE--; if (profE > 0) subE += ce; continue; }
                                subE += ce;
                            }
                            exprStrings.push(subE.trim());
                            continue;
                        }
                        const lido = avancar(); lexRef.lex += lido; val += lido;
                    }
                    if (!fechada) erros.push({ severidade: 'erro', fase: 'lexico', codigo: 'LEX_STRING_NAO_FECHADA', mensagem: `String iniciada com ${aspa} não foi fechada.`, arquivo, linha: lnIni, coluna: colIni });
                    if (temInterp) {
                        quasis.push(val);
                        tokens.push({ tipo: 'TEMPLATE', lexema: lexRef.lex, valor: val, quasis, exprStrings, linha: lnIni, coluna: colIni, offset: offIni });
                    } else {
                        tokens.push({ tipo: 'STRING', lexema: lexRef.lex, valor: val, linha: lnIni, coluna: colIni, offset: offIni });
                    }
                    continue;
                }
                /* ADR-221 / ADR-226: Números modernos (hex 0xFF, bin 0b1010, oct 0o755, científico 1.5e-3, separador 1_000) e durações (ms/s/m/h/d) */
                if (ch >= '0' && ch <= '9') {
                    const lnIni = linha, colIni = coluna, offIni = i; let lex = '', numVal = 0;
                    const pfx2 = (ch === '0' ? (ch + espiar(1)).toLowerCase() : '');
                    if (pfx2 === '0x' && /[0-9a-fA-F]/.test(espiar(2))) {
                        lex += avancar() + avancar();
                        while (i < n && (/[0-9a-fA-F]/.test(espiar(0)) || (espiar(0) === '_' && /[0-9a-fA-F]/.test(espiar(1))))) lex += avancar();
                        numVal = parseInt(lex.slice(2).replace(/_/g, ''), 16);
                    } else if (pfx2 === '0b' && /[01]/.test(espiar(2))) {
                        lex += avancar() + avancar();
                        while (i < n && (/[01]/.test(espiar(0)) || (espiar(0) === '_' && /[01]/.test(espiar(1))))) lex += avancar();
                        numVal = parseInt(lex.slice(2).replace(/_/g, ''), 2);
                    } else if (pfx2 === '0o' && /[0-7]/.test(espiar(2))) {
                        lex += avancar() + avancar();
                        while (i < n && (/[0-7]/.test(espiar(0)) || (espiar(0) === '_' && /[0-7]/.test(espiar(1))))) lex += avancar();
                        numVal = parseInt(lex.slice(2).replace(/_/g, ''), 8);
                    } else {
                        while (i < n && ((espiar(0) >= '0' && espiar(0) <= '9') || (espiar(0) === '_' && espiar(1) >= '0' && espiar(1) <= '9'))) lex += avancar();
                        if (espiar(0) === '.' && espiar(1) >= '0' && espiar(1) <= '9') {
                            lex += avancar();
                            while (i < n && ((espiar(0) >= '0' && espiar(0) <= '9') || (espiar(0) === '_' && espiar(1) >= '0' && espiar(1) <= '9'))) lex += avancar();
                        }
                        if ((espiar(0) === 'e' || espiar(0) === 'E') && (/[0-9]/.test(espiar(1)) || ((espiar(1) === '+' || espiar(1) === '-') && /[0-9]/.test(espiar(2))))) {
                            lex += avancar();
                            if (espiar(0) === '+' || espiar(0) === '-') lex += avancar();
                            while (i < n && ((espiar(0) >= '0' && espiar(0) <= '9') || (espiar(0) === '_' && espiar(1) >= '0' && espiar(1) <= '9'))) lex += avancar();
                        }
                        numVal = Number(lex.replace(/_/g, ''));
                        const u2 = espiar(0) + espiar(1), u1 = espiar(0);
                        const idChar = (c) => /[A-Za-z0-9_$]/.test(c || '');
                        if (u2.toLowerCase() === 'ms' && !idChar(espiar(2))) { lex += avancar() + avancar(); }
                        else if ((u1 === 's' || u1 === 'S') && !idChar(espiar(1))) { lex += avancar(); numVal = Math.round(numVal * 1000); }
                        else if ((u1 === 'm' || u1 === 'M') && !idChar(espiar(1))) { lex += avancar(); numVal = Math.round(numVal * 60000); }
                        else if ((u1 === 'h' || u1 === 'H') && !idChar(espiar(1))) { lex += avancar(); numVal = Math.round(numVal * 3600000); }
                        else if ((u1 === 'd' || u1 === 'D') && !idChar(espiar(1))) { lex += avancar(); numVal = Math.round(numVal * 86400000); }
                    }
                    tokens.push({ tipo: 'NUMBER', lexema: lex, valor: numVal, linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }
                if ((ch === '$' || ch === '@' || ch === '#' || ch === '%' || ch === '&') && espiar(1) === '{') {
                    const lnIniB = linha, colIniB = coluna, offIniB = i, sigB = avancar();
                    avancar();
                    let corpoB = '', profB = 1, qB = null, escB = false;
                    while (i < n && profB > 0) {
                        const cb = avancar();
                        if (qB) { corpoB += cb; if (escB) escB = false; else if (cb === '\\') escB = true; else if (cb === qB) qB = null; continue; }
                        if (cb === '"' || cb === "'" || cb === '`') { qB = cb; corpoB += cb; continue; }
                        if (cb === '{') { profB++; corpoB += cb; continue; }
                        if (cb === '}') { profB--; if (profB > 0) corpoB += cb; continue; }
                        corpoB += cb;
                    }
                    if (profB > 0) {
                        erros.push({ severidade: 'erro', fase: 'lexico', codigo: 'LEX_CHAVE_NAO_FECHADA', mensagem: `Expressão "${sigB}{...}" iniciada sem fechamento "}".`, arquivo, linha: lnIniB, coluna: colIniB });
                    }
                    const trimB = corpoB.trim();
                    /* ADR-229 / ADR-230: `${ expr }` composta (ou TRUE/FALSE/NULL) compila como `(expr)`; sigilos legados `${Var}`, `#{##_Tab}`, `@{@@_Dlg}` preservados */
                    const ehLitKwB = sigB === '$' && /^(?:true|false|null)$/i.test(trimB);
                    const mSigLeg = ehLitKwB ? null : trimB.match(/^(\$\$?|@@?|##?|%|&)?([A-Za-z_À-ÿ][A-Za-z0-9_ºª]*)$/);
                    if (sigB === '$' && !mSigLeg) {
                        if (trimB) {
                            const subLex = this.tokenizar(trimB, Object.assign({}, opcoes, { linhaBase: lnIniB }));
                            if (Array.isArray(subLex.erros) && subLex.erros.length > 0) erros.push(...subLex.erros);
                            tokens.push({ tipo: 'PUNCT', lexema: '(', valor: '(', linha: lnIniB, coluna: colIniB, offset: offIniB });
                            (subLex.tokens || []).forEach((tkSub) => { if (tkSub && tkSub.tipo !== 'EOF' && tkSub.tipo !== 'NEWLINE') tokens.push(tkSub); });
                            tokens.push({ tipo: 'PUNCT', lexema: ')', valor: ')', linha, coluna, offset: i });
                        }
                        continue;
                    }
                    const limpoB = mSigLeg ? ((mSigLeg[1] && mSigLeg[1].length >= 2 ? mSigLeg[1] : sigB) + mSigLeg[2]) : (sigB + trimB.replace(new RegExp('^\\' + sigB + '+'), ''));
                    tokens.push({ tipo: 'IDENT', lexema: limpoB, valor: limpoB, linha: lnIniB, coluna: colIniB, offset: offIniB });
                    continue;
                }
                const ehSigDuplo = (ch === '$' || ch === '@' || ch === '#') && espiar(1) === ch && /[A-Za-z_À-ÿ]/.test(espiar(2));
                const ehSigConst = ch === '&' && espiar(1) === '_' && /[A-Za-z_À-ÿ]/.test(espiar(2));
                if (ehSigDuplo || ehSigConst || (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || (ch === '$' && espiar(1) !== '=') || ((ch === '@' || ch === '#' || ch === '%') && /[A-Za-z_À-ÿ]/.test(espiar(1))) || ch.charCodeAt(0) > 127) {
                    const lnIni = linha, colIni = coluna, offIni = i; let lex = '';
                    if (ehSigDuplo) { lex += avancar(); lex += avancar(); }
                    else if (ehSigConst || ch === '@' || ch === '#' || ch === '%' || ch === '$') { lex += avancar(); }
                    while (i < n) {
                        const c = espiar(0);
                        const ehId = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c === '_' || c === '$' || c.charCodeAt(0) > 127;
                        if (ehId) { lex += avancar(); continue; }
                        if ((c === '-' || c === '/') && /[A-Za-zÀ-ÿ0-9_]/.test(espiar(1)) && /[A-Za-zÀ-ÿ0-9_]/.test(lex[lex.length - 1] || '')) { lex += avancar(); continue; }
                        break;
                    }
                    const lexLow = lex.toLowerCase();
                    if (lexLow === 'true' || lexLow === 'false') tokens.push({ tipo: 'BOOLEAN', lexema: lexLow, valor: lexLow === 'true', linha: lnIni, coluna: colIni, offset: offIni });
                    else if (PALAVRAS_CHAVE.has(lexLow)) tokens.push({ tipo: 'KEYWORD', lexema: lexLow, valor: lexLow, linha: lnIni, coluna: colIni, offset: offIni });
                    else tokens.push({ tipo: 'IDENT', lexema: lex, valor: lex, linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }

                const registrarOperador = (opLex, tam) => {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    const chAnt = offIni > 0 ? src[offIni - 1] : ' ';
                    const espacoAntes = /\s/.test(chAnt) || offIni === 0;
                    for (let k = 0; k < tam; k++) avancar();
                    const chDep = i < n ? src[i] : ' ';
                    const espacoDepois = /\s/.test(chDep) || i >= n;
                    const tokAnt = tokens.length > 0 ? tokens[tokens.length - 1] : null;
                    const ehUnarioOuEspecial = opLex === '!' || opLex === '~' || opLex === '++' || opLex === '--' || opLex === '...' || opLex === '..' || opLex === '..=' || opLex === '::' || opLex === '?.' || opLex === '=>' || (opLex === '^' && tokAnt && tokAnt.tipo === 'KEYWORD' && (tokAnt.lexema === 'case' || tokAnt.lexema === 'when'));
                    const ehSinalUnario = (opLex === '-' || opLex === '+') && (!tokAnt || tokAnt.tipo === 'OPERATOR' || tokAnt.tipo === 'KEYWORD' || (tokAnt.tipo === 'PUNCT' && ['(', '[', '{', ',', ';', ':', '?'].includes(tokAnt.lexema)));
                    if (!ehUnarioOuEspecial && !ehSinalUnario && (!espacoAntes || !espacoDepois)) {
                        erros.push({ severidade: 'erro', fase: 'lexico', codigo: 'LEX_OPERADOR_SEM_ESPACO', mensagem: `Operador "${opLex}" exige espaço antes e depois (ex.: a ${opLex} b).`, arquivo, linha: lnIni, coluna: colIni });
                    }
                    tokens.push({ tipo: 'OPERATOR', lexema: opLex, valor: opLex, linha: lnIni, coluna: colIni, offset: offIni, espacoAntes, espacoDepois });
                };

                const tri = ch + espiar(1) + espiar(2);
                if (tri === '===' || tri === '!==' || tri === '!~=' || tri === '!~/' || tri === '!$=' || tri === '!^=' || tri === '!*=' || tri === '...' || tri === '..=' || tri === '??=' || tri === '||=' || tri === '&&=' || tri === '**=') { registrarOperador(tri, 3); continue; }
                const par = ch + espiar(1);
                if (OPERADORES_DUPLOS.has(par)) { registrarOperador(par, 2); continue; }
                if (OPERADORES_SIMPLES.has(ch)) { registrarOperador(ch, 1); continue; }
                if (PONTUACAO.has(ch)) { const lnIni = linha, colIni = coluna, offIni = i; avancar(); tokens.push({ tipo: 'PUNCT', lexema: ch, valor: ch, linha: lnIni, coluna: colIni, offset: offIni }); continue; }
                const lnIni = linha, colIni = coluna, invalido = avancar();
                erros.push({ severidade: 'erro', fase: 'lexico', codigo: 'LEX_CARACTERE_INVALIDO', mensagem: `Caractere inesperado "${invalido}" fora de string ou comentário.`, arquivo, linha: lnIni, coluna: colIni });
            }
            tokens.push({ tipo: 'EOF', lexema: '', valor: null, linha, coluna, offset: i });
            return { tokens, erros, totalTokens: tokens.length - 1 };
        }
    }

    JusGovMarcaLexer.formatarEspacosOperadores = function formatarEspacosOperadores(codigo) {
        const src = String(codigo || '');
        if (!src) return '';
        let out = '', i = 0, aspa = '', esc = false;
        const n = src.length;
        const ops3 = new Set(['===', '!==', '!~=', '!~/', '!$=', '!^=', '!*=', '??=', '||=', '&&=', '**=']);
        const ops2 = new Set(['==', '!=', '<>', '~=', '!~', '!^', '^~', '=~', '$=', '~/', '<=', '>=', '&&', '||', '??', '|>', '->', '+=', '-=', '*=', '/=', '%=', '&=', '^=', '**']);
        const ops1 = new Set(['+', '-', '*', '/', '%', '=', '<', '>']);
        let emIniFmt = true;
        while (i < n) {
            const ch = src[i];
            if (aspa) { out += ch; if (esc) { esc = false; i++; continue; } if (ch === '\\') { esc = true; i++; continue; } if (ch === aspa) aspa = ''; i++; continue; }
            if (ch === '\n') { out += ch; emIniFmt = true; i++; continue; }
            if (ch === ' ' || ch === '\t' || ch === '\r') { out += ch; i++; continue; }
            if (ch === '$' && (src[i + 1] === '"' || src[i + 1] === "'")) { aspa = src[i + 1]; out += ch + aspa; emIniFmt = false; i += 2; continue; }
            if (ch === '"' || ch === "'" || ch === '`') { aspa = ch; out += ch; emIniFmt = false; i++; continue; }
            if (ch === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') out += src[i++]; emIniFmt = false; continue; }
            if (ch === '/' && src[i + 1] === '*') { out += '/*'; i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) out += src[i++]; if (i < n) { out += '*/'; i += 2; } emIniFmt = false; continue; }
            if (emIniFmt && ch === '#' && !(src[i + 1] === '_' || src[i + 1] === '{' || (src[i + 1] === '#' && src[i + 2] === '_'))) { while (i < n && src[i] !== '\n') out += src[i++]; emIniFmt = false; continue; }
            if (emIniFmt && /^rem(?=[ \t\r\n]|$)/i.test(src.slice(i, i + 4))) { while (i < n && src[i] !== '\n') out += src[i++]; emIniFmt = false; continue; }
            emIniFmt = false;
            const tri = src.slice(i, i + 3), par = src.slice(i, i + 2);
            if (tri === '...' || tri === '..=' || par === '..' || par === '::' || par === '++' || par === '--' || par === '?.' || par === '=>') { const ehTri = (tri === '...' || tri === '..='); out += (ehTri ? tri : par); i += (ehTri ? 3 : 2); continue; }
            /* ADR-231: Preserva sinal de expoente científico (`1.5e+3`, `1.5e-3`) */
            if ((ch === '+' || ch === '-') && i + 1 < n && /[0-9]/.test(src[i + 1]) && /\d(?:_[0-9]+)*(?:\.\d(?:_[0-9]+)*)?[eE]$/.test(out)) {
                out += ch; i++; continue;
            }
            if ((ch === '-' || ch === '/') && i > 0 && i + 1 < n && /[A-Za-zÀ-ÿ0-9_]/.test(src[i - 1]) && /[A-Za-zÀ-ÿ0-9_]/.test(src[i + 1])) {
                if (/((?:\$\$|\$__|&_|\@_|@@_|#_|##_|%_|\$|@|#|%|&)?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_-]*)$/.test(out)) { out += ch; i++; continue; }
            }
            let opMatch = ops3.has(tri) ? tri : (ops2.has(par) ? par : (ops1.has(ch) ? ch : ''));
            if (opMatch) {
                const trimOut = out.trimEnd(), ultCh = trimOut ? trimOut[trimOut.length - 1] : '';
                const ehUnario = (opMatch === '-' || opMatch === '+') && (!ultCh || '([,;:?=&|<>+-*/%!'.includes(ultCh) || trimOut.endsWith('..'));
                if (ehUnario) { out += opMatch; }
                else {
                    if (out.length > 0 && !/\s$/.test(out)) out += ' ';
                    out += opMatch;
                    const prox = src[i + opMatch.length] || '';
                    if (prox && !/\s/.test(prox)) out += ' ';
                }
                i += opMatch.length;
                continue;
            }
            out += ch; i++;
        }
        return out.replace(/[ \t]{2,}/g, (m, off, full) => (off === 0 || full[off - 1] === '\n') ? m : ' ');
    };
    /* ADR-233 (Fase 3): Motor Único de Realce de Sintaxe Marca v2.5 (comentários //, #, REM, bloco, OFF, ${ ... }, sigilos, domínios, operadores) */
    const KWS_REALCE_MARCA = new Set([
        ...PALAVRAS_CHAVE,
        'begin', 'end', 'then', 'elseif', 'elif', 'expr', 'times', 'every', 'measure', 'repeat',
        'inc', 'dec', 'clamp', 'toggle', 'zero', 'empty', 'push', 'pop', 'shift', 'unshift',
        'coalesce', 'concat', 'join', 'default', 'require', 'silent', 'skip', 'next', 'div', 'mod',
        'click', 'fill', 'read', 'wait', 'status', 'print', 'log', 'dialog', 'unlock', 'timeout',
        'static', 'get', 'set', 'max', 'se', 'entao', 'então', 'senao', 'senão', 'senaose', 'senãose',
        'inicio', 'início', 'fim', 'enquanto', 'para', 'funcao', 'função', 'retornar', 'local',
        'constante', 'esperar', 'parar', 'chamar', 'dialogo', 'diálogo', 'tentar', 'capturar',
        'finalmente', 'escolher', 'caso', 'padrao', 'padrão', 'trava', 'destrava', 'nao', 'não', 'fazer'
    ]);
    const BOOLS_REALCE = new Set(['true', 'false', 'null', 'verdadeiro', 'falso', 'nulo']);
    const DOMINIOS_REALCE = new Set([
        'text', 'str', 'math', 'type', 'logic', 'bool', 'list', 'array', 'obj', 'reflect', 'flow',
        'web', 'dom', 'ui', 'tab', 'window', 'date', 'calendar', 'db', 'prefs', 'file', 'dialog',
        'trigger', 'crypto', 'mask', 'currency', 'number', 'sync', 'global', 'lock', 'env', 'var', 'const', 'g'
    ]);

    JusGovMarcaLexer.segmentarParaRealce = function segmentarParaRealce(codigo) {
        const src = String(codigo ?? '');
        const segs = [];
        const pushSeg = (tipo, texto) => {
            if (!texto) return;
            if (segs.length > 0 && segs[segs.length - 1].tipo === tipo) segs[segs.length - 1].texto += texto;
            else segs.push({ tipo, texto });
        };
        const n = src.length;
        let i = 0, emIni = true;
        while (i < n) {
            const ch = src[i];
            if (ch === '\n') { pushSeg('plain', ch); emIni = true; i++; continue; }
            if (ch === ' ' || ch === '\t' || ch === '\r') {
                let j = i + 1;
                while (j < n && (src[j] === ' ' || src[j] === '\t' || src[j] === '\r')) j++;
                pushSeg('plain', src.slice(i, j));
                i = j; continue;
            }
            /* Comentários de barra (exigem espaço) e bloco multilinha */
            if (ch === '/' && src[i + 1] === '/') {
                let j = i + 2;
                while (j < n && src[j] !== '\n') j++;
                const rawC = src.slice(i, j), aposC = rawC.slice(2);
                const semEsp = aposC.length > 0 && aposC[0] !== ' ' && aposC[0] !== '\t';
                pushSeg(semEsp ? 'comment-err' : 'comment', rawC);
                i = j; emIni = false; continue;
            }
            if (ch === '/' && src[i + 1] === '*') {
                let j = i + 2;
                while (j + 1 < n && !(src[j] === '*' && src[j + 1] === '/')) j++;
                j = (j + 1 < n) ? (j + 2) : n;
                pushSeg('comment', src.slice(i, j));
                i = j; emIni = false; continue;
            }
            /* Comentário # no início da linha (protege #_Janela, ##_Tabela e #{...}; exige espaço) */
            if (emIni && ch === '#') {
                const p1 = src[i + 1] || '';
                const ehSigH = p1 === '_' || p1 === '{' || (p1 === '#' && src[i + 2] === '_');
                if (!ehSigH) {
                    let j = i + 1;
                    while (j < n && src[j] !== '\n') j++;
                    const rawH = src.slice(i, j), aposH = rawH.slice(1);
                    const semEspH = aposH.length > 0 && aposH[0] !== ' ' && aposH[0] !== '\t';
                    pushSeg(semEspH ? 'comment-err' : 'comment', rawH);
                    i = j; emIni = false; continue;
                }
            }
            /* Comentário REM no início da linha (case-insensitive) */
            if (emIni && /^rem(?=[ \t\r\n]|$)/i.test(src.slice(i, i + 4))) {
                let j = i + 3;
                while (j < n && src[j] !== '\n') j++;
                pushSeg('comment', src.slice(i, j));
                i = j; emIni = false; continue;
            }
            /* Prefixo OFF no início da linha */
            if (emIni && /^off(?=[ \t])/i.test(src.slice(i, i + 4))) {
                pushSeg('off', src.slice(i, i + 3));
                i += 3; emIni = false; continue;
            }
            emIni = false;

            /* Strings & Interpolações $"..." / `...` com realce interno de ${ ... } e { ... } */
            const ehDolS = ch === '$' && (src[i + 1] === '"' || src[i + 1] === "'");
            if (ehDolS || ch === '"' || ch === "'" || ch === '`') {
                const aspa = ehDolS ? src[i + 1] : ch;
                const interp = ehDolS || aspa === '`';
                let segStr = ehDolS ? src.slice(i, i + 2) : ch;
                i += ehDolS ? 2 : 1;
                while (i < n) {
                    const c = src[i];
                    if (aspa !== '`' && c === '\n') break;
                    if (c === '\\' && i + 1 < n) { segStr += src.slice(i, i + 2); i += 2; continue; }
                    if (c === aspa) { segStr += c; i++; break; }
                    if (ehDolS && ((c === '{' && src[i + 1] === '{') || (c === '}' && src[i + 1] === '}'))) { segStr += src.slice(i, i + 2); i += 2; continue; }
                    const abreI = (interp && c === '$' && src[i + 1] === '{') ? 2 : ((ehDolS && c === '{') ? 1 : 0);
                    if (abreI > 0) {
                        pushSeg('string', segStr); segStr = '';
                        pushSeg('interp-delim', src.slice(i, i + abreI));
                        i += abreI;
                        let sub = '', prof = 1, qI = null, escI = false;
                        while (i < n && prof > 0) {
                            const ci = src[i++];
                            if (qI) { sub += ci; if (escI) escI = false; else if (ci === '\\') escI = true; else if (ci === qI) qI = null; continue; }
                            if (ci === '"' || ci === "'" || ci === '`') { qI = ci; sub += ci; continue; }
                            if (ci === '{') { prof++; sub += ci; continue; }
                            if (ci === '}') { prof--; if (prof > 0) sub += ci; continue; }
                            sub += ci;
                        }
                        if (sub) segmentarParaRealce(sub).forEach((s2) => pushSeg(s2.tipo, s2.texto));
                        if (prof === 0) pushSeg('interp-delim', '}');
                        continue;
                    }
                    segStr += c; i++;
                }
                pushSeg('string', segStr);
                continue;
            }

            /* Expressão agrupada `${ expr }` fora de string */
            if (ch === '$' && src[i + 1] === '{') {
                pushSeg('interp-delim', '${');
                i += 2;
                let subD = '', profD = 1, qD = null, escD = false;
                while (i < n && profD > 0) {
                    const cd = src[i++];
                    if (qD) { subD += cd; if (escD) escD = false; else if (cd === '\\') escD = true; else if (cd === qD) qD = null; continue; }
                    if (cd === '"' || cd === "'" || cd === '`') { qD = cd; subD += cd; continue; }
                    if (cd === '{') { profD++; subD += cd; continue; }
                    if (cd === '}') { profD--; if (profD > 0) subD += cd; continue; }
                    subD += cd;
                }
                if (subD) segmentarParaRealce(subD).forEach((s2) => pushSeg(s2.tipo, s2.texto));
                if (profD === 0) pushSeg('interp-delim', '}');
                continue;
            }

            /* Números modernos (0xFF, 0b1010, 0o755, 1_000, 1.5e-3) e durações (500ms, 2s, 1.5m, 1h, 1d) */
            if (ch >= '0' && ch <= '9') {
                const mNum = src.slice(i).match(/^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d[\d_]*)?(?:ms|[smhd](?![A-Za-z0-9_$]))?)/i);
                if (mNum) { pushSeg('number', mNum[0]); i += mNum[0].length; continue; }
            }

            /* Sigilos canônicos ($_ / $__ / $$_ / &_ / @_ / #_ / ##_ / %_ / @@_) */
            const mSig = src.slice(i).match(/^(?:\$\$|\$__|&_|\$|@@|@|##|#|%)[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_-]*/);
            if (mSig) {
                const tkS = mSig[0];
                const tpS = tkS.startsWith('@_') || (tkS.startsWith('@') && !tkS.startsWith('@@')) ? 'sigil-obj'
                    : (tkS.startsWith('#') ? 'sigil-win' : (tkS.startsWith('%') || tkS.startsWith('@@') ? 'sigil-evt' : 'sigil-var'));
                pushSeg(tpS, tkS);
                i += tkS.length; continue;
            }

            /* G.GET / G.SET / G.LER / G.GRAVAR */
            const mGlob = src.slice(i).match(/^G\.(?:GET|SET|LER|GRAVAR)\b/i);
            if (mGlob) { pushSeg('keyword', mGlob[0]); i += mGlob[0].length; continue; }

            /* Identificadores, Palavras-chave, Domínios e Chamadas */
            if (/[A-Za-zÀ-ÿ_]/.test(ch)) {
                let j = i + 1;
                while (j < n && /[A-Za-zÀ-ÿ0-9_]/.test(src[j])) j++;
                const pal = src.slice(i, j), low = pal.toLowerCase();
                const proxCh = src[j] || '';
                if (BOOLS_REALCE.has(low)) pushSeg('boolean', pal);
                else if (proxCh === '.' && DOMINIOS_REALCE.has(low)) pushSeg('domain', pal);
                else if (KWS_REALCE_MARCA.has(low) && proxCh !== '.') pushSeg('keyword', pal);
                else if (proxCh === '(') pushSeg('func', pal);
                else pushSeg('plain', pal);
                i = j; continue;
            }

            /* Operadores */
            const tri = src.slice(i, i + 3), par = src.slice(i, i + 2);
            if (['===', '!==', '!~=', '!~/', '!$=', '!^=', '!*=', '...', '..=', '??=', '||=', '&&=', '**='].includes(tri)) { pushSeg('operator', tri); i += 3; continue; }
            if (OPERADORES_DUPLOS.has(par)) { pushSeg('operator', par); i += 2; continue; }
            if (OPERADORES_SIMPLES.has(ch)) { pushSeg('operator', ch); i++; continue; }
            pushSeg('plain', ch);
            i++;
        }
        return segs;
    };

    const MAPA_CLS_REALCE = Object.freeze({
        comment: 'mk-com', 'comment-err': 'mk-com-err', off: 'mk-off', string: 'mk-str',
        'interp-delim': 'mk-interp', 'sigil-var': 'mk-var', 'sigil-obj': 'mk-obj',
        'sigil-win': 'mk-win', 'sigil-evt': 'mk-evt', keyword: 'mk-kw', boolean: 'mk-bool',
        number: 'mk-num', domain: 'mk-dom', operator: 'mk-op', func: 'mk-fn'
    });

    /* Renderização 100% DOM nativa (zero innerHTML, CSP-safe MV3) compartilhada entre Studio e SidePanel */
    JusGovMarcaLexer.renderizarRealceDom = function renderizarRealceDom(containerEl, codigo, garantirQuebraFinal = false) {
        if (!containerEl || typeof document === 'undefined') return false;
        const txt = String(codigo ?? '');
        const segs = JusGovMarcaLexer.segmentarParaRealce(txt);
        const frag = document.createDocumentFragment();
        for (let s = 0; s < segs.length; s++) {
            const seg = segs[s];
            const cls = MAPA_CLS_REALCE[seg.tipo];
            if (!cls) {
                frag.appendChild(document.createTextNode(seg.texto));
            } else {
                const sp = document.createElement('span');
                sp.className = cls;
                sp.textContent = seg.texto;
                frag.appendChild(sp);
            }
        }
        if (garantirQuebraFinal && (txt === '' || txt.endsWith('\n'))) {
            frag.appendChild(document.createTextNode(' '));
        }
        containerEl.textContent = '';
        containerEl.appendChild(frag);
        return true;
    };

    JusGovMarcaLexer.PALAVRAS_CHAVE = PALAVRAS_CHAVE;
    return JusGovMarcaLexer;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'lexer';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/lexer.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
