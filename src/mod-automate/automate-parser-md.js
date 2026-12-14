/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-parser-md.js
- Hash: 0ad1fbabf9ebbf7be3c0ab166fdae621
- Sign: bc67a063acb1ca74dfed2d1675fc823807a00759a9d58d56f977f25d533a7ed9
- ============================================================================ */

/*
 * MÓDULO: mod-automate - Compilador/Serializador Bidirecional Markdown OO (.md <-> AST) e Pseudolinguagem jg
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-parser-md.js
 * - ADR-020..025 (Sigilos $, @, #, %, (), CALL_PATH, FALLBACK_CHAIN/inline fallback, TAB_READ, Concat/String -) | Classe Exportada: JusGovAutomateParserMd (self.JusGovAutomateParserMd / window.JusGovAutomateParserMd) extends BaseModulo
 * - Responsabilidade: Compilar pacotes Literate RPA em Markdown Estruturado (.md) com pseudolinguagem legivel
 *   OO + Procedural + Web (blocos ```jg e retrocompatibilidade ```rpa), tabelas nomeadas (## Tabela: id),
 *   telas/dialogos compactos declarativos (## Telas e Dialogos Compactos) e avaliador de expressoes seguro sem eval.
 * - Isolamento: 100% genérico e independente; zero regras específicas de sites.
 * - Regras / Seções: ENG-00 (POO extends BaseModulo), TB-15 (docs/15_LINGUAGEM_AUTOMACAO_MD_OO.md)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovAutomateParserMd = fabrica(raiz);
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

    function dividirLinhaTabelaMd(linha) {
        const limpo = String(linha || '').trim().replace(/^\|/, '').replace(/\|$/, '');
        const cols = [];
        let atual = '';
        for (let i = 0; i < limpo.length; i++) {
            const ch = limpo[i];
            if (ch === '\\' && i + 1 < limpo.length && limpo[i + 1] === '|') {
                atual += '|';
                i++;
            } else if (ch === '|') {
                cols.push(atual.trim());
                atual = '';
            } else {
                atual += ch;
            }
        }
        cols.push(atual.trim());
        return cols;
    }

    function escaparCelulaMd(val) {
        if (val === undefined || val === null) return '';
        return String(val).replace(/\r?\n/g, '\\n').replace(/\|/g, '\\|');
    }

    function desescaparCelulaMd(txt) {
        return String(txt || '').replace(/\\n/g, '\n');
    }

    function converterValorTipado(str, tipoForcado = '') {
        const t = String(tipoForcado || '').toLowerCase();
        const s = desescaparCelulaMd(str);
        if (t === 'boolean') return s === 'true' || s === '1' || s === 'sim';
        if (t === 'number') { const n = Number(s); return Number.isFinite(n) ? n : 0; }
        if (t === 'json') { try { return JSON.parse(s); } catch (_) { return s; } }
        if (t === 'string') return s === '-' ? '' : s;
        if (s === 'true') return true;
        if (s === 'false') return false;
        if (s !== '' && /^-?\d+(\.\d+)?$/.test(s)) return Number(s);
        return s;
    }

    function dividirArgsChamada(str) {
        const partes = [];
        let atual = '';
        let aspas = '';
        let prof = 0;
        for (let i = 0; i < str.length; i++) {
            const c = str[i];
            if (aspas) {
                if (c === '\\' && i + 1 < str.length) { atual += c + str[i + 1]; i++; continue; }
                if (c === aspas) aspas = '';
                atual += c;
                continue;
            }
            if (c === '"' || c === "'") { aspas = c; atual += c; continue; }
            if (c === '(' || c === '[' || c === '{') { prof++; atual += c; continue; }
            if (c === ')' || c === ']' || c === '}') { prof = Math.max(0, prof - 1); atual += c; continue; }
            if (c === ',' && prof === 0) {
                partes.push(atual.trim());
                atual = '';
            } else {
                atual += c;
            }
        }
        if (atual.trim()) partes.push(atual.trim());
        return partes;
    }

    /* ADR-087 / ROOT-27: Aceita sempre ${Var}, ${$Var}, @{Obj}, #{Jan}, %{Evt} na entrada e remove {} ao normalizar/importar/serializar */
    /* ADR-110: Decodificador universal de escapes em strings (\n, \t, \r, \b, \f, \v, \0, \\, \", \', \xHH, \uXXXX, \u{...}) */
    function decodificarEscapesTexto(str) {
        const s = String(str ?? '');
        if (!s || s.indexOf('\\') === -1) return s;
        return s.replace(/\\(?:u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|([ntr0bfv\\"']))/g, (m, uBr, u4, x2, ch) => {
            if (uBr) { const cp = parseInt(uBr, 16); return (Number.isFinite(cp) && cp <= 0x10FFFF) ? String.fromCodePoint(cp) : m; }
            if (u4) return String.fromCharCode(parseInt(u4, 16));
            if (x2) return String.fromCharCode(parseInt(x2, 16));
            if (ch === 'n') return '\n';
            if (ch === 't') return '\t';
            if (ch === 'r') return '\r';
            if (ch === 'b') return '\b';
            if (ch === 'f') return '\f';
            if (ch === 'v') return '\v';
            if (ch === '0') return '\0';
            return ch;
        });
    }

    function removerChavesSigilosMarca(texto) {
        const s = String(texto ?? '');
        if (!s || (s.indexOf('${') === -1 && s.indexOf('@{') === -1 && s.indexOf('#{') === -1 && s.indexOf('%{') === -1 && s.indexOf('&{') === -1)) {
            return s;
        }
        return s.replace(/([$@#%&])\{\s*\1?_?([A-Za-z_][A-Za-z0-9_.\-ºª]*)\s*\}/g, '$1_$2');
    }

    function limparLiteralOuRef(tok) {
        const s = removerChavesSigilosMarca(String(tok || '').trim());
        if (!s) return '';
        /* String literal simples (sem concatenacao externa fora das aspas) */
        const ehStrSimples = (q) => {
            if (!s.startsWith(q) || !s.endsWith(q) || s.length < 2) return false;
            let esc = false;
            for (let i = 1; i < s.length - 1; i++) {
                if (esc) { esc = false; continue; }
                if (s[i] === '\\') { esc = true; continue; }
                if (s[i] === q) return false;
            }
            return true;
        };
        if (ehStrSimples('"') || ehStrSimples("'")) {
            return removerChavesSigilosMarca(decodificarEscapesTexto(desescaparCelulaMd(s.slice(1, -1))));
        }
        /* ADR-030 / ROOT-27: Sigilos canônicos sem {} (@Objeto, #Janela, %Evento, $Variavel) e expressões puras */
        /* ADR-103 / ROOT-29: Suporte canônico <sigilo>_<UID> ($_, $__, &_, $$_, @_, #_, %_, @@_, ##_) e retrocompatibilidade sem _ */
        if (s.startsWith('@@')) return s.replace(/^@@_?/, '').trim();
        if (s.startsWith('##')) return s.replace(/^##_?/, '').trim();
        if (s.startsWith('$$') && /^\$\$_?[A-Za-z_][A-Za-z0-9_.\-ºª]*$/.test(s)) return s;
        if (s.startsWith('&_') && /^&_[A-Za-z_][A-Za-z0-9_.\-ºª]*$/.test(s)) return s;
        if (s.startsWith('@')) return s.replace(/^@_?/, '').trim();
        if (s.startsWith('#')) return '#_' + s.replace(/^#_?/, '').trim();
        if (s.startsWith('%')) return s.replace(/^%_?/, '').trim();
        if (s.startsWith('obj.')) return s.slice(4).trim();
        if (/^<[^>]+>$/.test(s)) return s;
        if (s.startsWith('${') && s.endsWith('}')) return removerChavesSigilosMarca(s.slice(2, -1).trim());
        if (s.startsWith('$') && /^\$_?[A-Za-z_][A-Za-z0-9_.\-ºª]*$/.test(s)) return s;
        if (s.startsWith('this.')) return '$' + s.slice(5).trim();
        if (s.startsWith('global.')) return s.slice(7).trim();
        /* Expressão ou chamada de função pura como argumento (ex.: Concat("Pronto: ", $_Proc)) sem envolver em ${} */
        if (/^(?:concat|concatenar|str\.|regex\.|math\.|date\.|mask\.|bool\.|crypto\.|env\.|const\.|coalesce|toString|toNumber|toInt|trim|upper|lower)\b/i.test(s) || (s.includes('(') && s.endsWith(')')) || (/["']\s*[+-]\s*/.test(s))) {
            return removerChavesSigilosMarca(s);
        }
        return converterValorTipado(s);
    }

    function parsearChamadaJg(textoArgs) {
        const partes = dividirArgsChamada(textoArgs);
        const pos = [];
        const kw = {};
        partes.forEach((p) => {
            const mKw = p.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
            if (mKw) kw[mKw[1]] = limparLiteralOuRef(mKw[2]);
            else pos.push(limparLiteralOuRef(p));
        });
        return { pos, kw, brutos: partes };
    }

    function parsearArgumentosLinhaRpa(resto) {
        const args = {};
        const posicionais = [];
        const txt = String(resto || '').trim();
        if (!txt) return { args, posicionais };
        let i = 0;
        while (i < txt.length) {
            while (i < txt.length && /\s/.test(txt[i])) i++;
            if (i >= txt.length) break;
            let chave = '';
            const inicio = i;
            while (i < txt.length && /[A-Za-z0-9_.]/.test(txt[i])) { chave += txt[i]; i++; }
            if (chave && txt[i] === '=') {
                i++;
                let val = '';
                if (txt.slice(i, i + 3) === 'fx"' || txt.slice(i, i + 3) === "fx'") {
                    const q = txt[i + 2];
                    i += 3;
                    while (i < txt.length && txt[i] !== q) {
                        if (txt[i] === '\\' && i + 1 < txt.length) { val += txt[i + 1]; i += 2; }
                        else { val += txt[i]; i++; }
                    }
                    i++;
                    args[chave] = 'fx:' + val;
                } else if (txt[i] === '"' || txt[i] === "'") {
                    const q = txt[i];
                    i++;
                    while (i < txt.length && txt[i] !== q) {
                        if (txt[i] === '\\' && i + 1 < txt.length) { val += txt[i + 1]; i += 2; }
                        else { val += txt[i]; i++; }
                    }
                    i++;
                    args[chave] = desescaparCelulaMd(val);
                } else {
                    while (i < txt.length && !/\s/.test(txt[i])) { val += txt[i]; i++; }
                    args[chave] = converterValorTipado(val);
                }
            } else {
                i = inicio;
                let tok = '';
                if (txt[i] === '"' || txt[i] === "'") {
                    const q = txt[i];
                    i++;
                    while (i < txt.length && txt[i] !== q) {
                        if (txt[i] === '\\' && i + 1 < txt.length) { tok += txt[i + 1]; i += 2; }
                        else { tok += txt[i]; i++; }
                    }
                    i++;
                } else {
                    while (i < txt.length && !/\s/.test(txt[i])) { tok += txt[i]; i++; }
                }
                posicionais.push(tok);
            }
        }
        return { args, posicionais };
    }

    function formatarStrJg(v) {
        if (v === null) return 'null';
        if (typeof v === 'boolean' || typeof v === 'number') return String(v);
        if (Array.isArray(v) || (typeof v === 'object' && v !== null)) {
            try { return JSON.stringify(v); } catch (_) { return '[]'; }
        }
        const limpo = removerChavesSigilosMarca(String(v === undefined ? '' : v));
        /* ROOT-27: Referência pura de variável ($Var) ou chamada de função pura Marca sem aspas nem {} */
        if (/^\$[A-Za-z_][A-Za-z0-9_.\-ºª]*$/.test(limpo)) return limpo;
        if (/^(?:Concat|Concatenar|coalesce|isBlank|str\.[A-Za-z_]+|math\.[A-Za-z_]+|date\.[A-Za-z_]+|mask\.[A-Za-z_]+|bool\.[A-Za-z_]+|crypto\.[A-Za-z_]+|regex\.[A-Za-z_]+|env\.[A-Za-z_]+|const\.[A-Za-z_]+)\s*\([\s\S]*\)$/i.test(limpo)) {
            return limpo;
        }
        const s = limpo.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n');
        return '"' + s + '"';
    }

    class JusGovAutomateParserMd extends Base {
        static get NULL_OBJECT() {
            return Object.freeze({
                compilarMarkdownParaDados: () => null,
                serializarDadosParaMarkdown: () => '',
                avaliarExpressaoDeclarativa: () => null
            });
        }

        constructor() {
            super('JusGovAutomateParserMd');
        }

        // =====================================================================
        // 1. AVALIADOR SEGURO DE EXPRESSOES (OO + PROCEDURAL, ZERO EVAL)
        // =====================================================================
        avaliarExpressaoDeclarativa(expressaoBruta, resolverVariavel, resolverFuncaoWeb = null) {
            const lerVar = typeof resolverVariavel === 'function' ? resolverVariavel : (() => undefined);
            let expr = String(expressaoBruta === undefined || expressaoBruta === null ? '' : expressaoBruta).trim();
            if (expr.startsWith('fx:')) expr = expr.slice(3).trim();
            if (expr.startsWith('=')) expr = expr.slice(1).trim();
            if (!expr) return '';

            const tokens = this._tokenizarExpressao(expr);
            let pos = 0;
            const espiar = () => tokens[pos] || null;
            const consumir = () => tokens[pos++] || null;

            const parseTernario = () => {
                let cond = parseNullishElvis();
                if (espiar() && espiar().v === '?') {
                    consumir();
                    const ent = parseTernario();
                    if (espiar() && espiar().v === ':') consumir();
                    const sen = parseTernario();
                    return cond ? ent : sen;
                }
                return cond;
            };
            const parseNullishElvis = () => {
                let esq = parseOu();
                while (espiar() && (espiar().v === '??' || espiar().v === '?:')) {
                    const opNE = consumir().v;
                    const dir = parseOu();
                    esq = opNE === '?:' ? (esq ? esq : dir) : ((esq !== null && esq !== undefined) ? esq : dir);
                }
                return esq;
            };
            const parseOu = () => {
                let esq = parseXor();
                while (espiar() && (espiar().vUpper === 'OR' || espiar().v === '||')) {
                    consumir();
                    const dir = parseXor();
                    esq = Boolean(esq) || Boolean(dir);
                }
                return esq;
            };
            const parseXor = () => {
                let esq = parseE();
                while (espiar() && espiar().vUpper === 'XOR') {
                    consumir();
                    const dir = parseE();
                    esq = Boolean(esq) !== Boolean(dir);
                }
                return esq;
            };

            const parseE = () => {
                let esq = parseComp();
                while (espiar() && (espiar().vUpper === 'AND' || espiar().v === '&&')) {
                    consumir();
                    const dir = parseComp();
                    esq = Boolean(esq) && Boolean(dir);
                }
                return esq;
            };

            const convNumFlex = (v) => {
                if (typeof v === 'number') return v;
                const s = String(v ?? '').trim();
                if (!s) return NaN;
                const sLimpo = (s.includes(',') && s.includes('.')) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.');
                return /^-?\d+(?:\.\d+)?$/.test(sLimpo) ? Number(sLimpo) : NaN;
            };
            const compOrd = (a, b, fnCmp) => {
                const nA = convNumFlex(a), nB = convNumFlex(b);
                if (Number.isFinite(nA) && Number.isFinite(nB)) return fnCmp(nA, nB);
                const dA = this._parsearDataJg(a), dB = this._parsearDataJg(b);
                if (dA && dB) return fnCmp(dA.getTime(), dB.getTime());
                return fnCmp(Number(a), Number(b));
            };
            const parseComp = () => {
                let esq = parseSoma();
                while (espiar() && (['=', '==', '===', '<>', '!=', '!==', '>', '<', '>=', '<=', '~=', '^=', '$=', '~/'].includes(espiar().v) || ['EQ', 'NE', 'GT', 'LT', 'GE', 'LE', 'CONTAINS', 'STARTSWITH', 'ENDSWITH', 'MATCHES', 'IN'].includes(espiar().vUpper))) {
                    const tkOp = consumir();
                    const op = tkOp.vUpper || tkOp.v;
                    const dir = parseSoma();
                    if (op === '=' || op === '==' || op === '===' || op === 'EQ') {
                        const nA = convNumFlex(esq), nB = convNumFlex(dir);
                        esq = (Number.isFinite(nA) && Number.isFinite(nB)) ? (nA === nB) : (String(esq ?? '') === String(dir ?? '') || esq === dir);
                    }
                    else if (op === '<>' || op === '!=' || op === '!==' || op === 'NE') {
                        const nA = convNumFlex(esq), nB = convNumFlex(dir);
                        esq = (Number.isFinite(nA) && Number.isFinite(nB)) ? (nA !== nB) : (String(esq ?? '') !== String(dir ?? '') && esq !== dir);
                    }
                    else if (op === '>' || op === 'GT') esq = compOrd(esq, dir, (x, y) => x > y);
                    else if (op === '<' || op === 'LT') esq = compOrd(esq, dir, (x, y) => x < y);
                    else if (op === '>=' || op === 'GE') esq = compOrd(esq, dir, (x, y) => x >= y);
                    else if (op === '<=' || op === 'LE') esq = compOrd(esq, dir, (x, y) => x <= y);
                    else if (op === '~=' || op === 'CONTAINS') esq = String(esq ?? '').toLowerCase().includes(String(dir ?? '').toLowerCase());
                    else if (op === '^=' || op === 'STARTSWITH') esq = String(esq ?? '').toLowerCase().startsWith(String(dir ?? '').toLowerCase());
                    else if (op === '$=' || op === 'ENDSWITH') esq = String(esq ?? '').toLowerCase().endsWith(String(dir ?? '').toLowerCase());
                    else if (op === '~/' || op === 'MATCHES') { try { esq = new RegExp(String(dir ?? ''), 'i').test(String(esq ?? '')); } catch (_) { esq = false; } }
                    else if (op === 'IN') { esq = Array.isArray(dir) ? dir.some((x) => String(x) === String(esq ?? '')) : String(dir ?? '').toLowerCase().includes(String(esq ?? '').toLowerCase()); }
                }
                return esq;
            };

            const parseSoma = () => {
                let esq = parseMult();
                while (espiar() && (espiar().v === '+' || espiar().v === '-' || espiar().v === '&')) {
                    const op = consumir().v;
                    const dir = parseMult();
                    if (op === '&') esq = String(esq ?? '') + String(dir ?? '');
                    else if (op === '+') {
                        const n1 = Number(esq); const n2 = Number(dir);
                        esq = (Number.isFinite(n1) && Number.isFinite(n2) && typeof esq !== 'string' && typeof dir !== 'string') ? (n1 + n2) : (String(esq ?? '') + String(dir ?? ''));
                    } else {
                        /* ADR-025: Subtração de strings ("123abcde456" - "abcde" - "6" = "12345") */
                        if ((typeof esq === 'string' && typeof dir === 'string') || (typeof esq === 'string' && (esq.trim() === '' || Number.isNaN(Number(esq))))) {
                            const rem = String(dir ?? '');
                            esq = rem ? esq.split(rem).join('') : esq;
                        } else {
                            esq = (Number(esq) || 0) - (Number(dir) || 0);
                        }
                    }
                }
                return esq;
            };

            const parseMult = () => {
                let esq = parseUnario();
                while (espiar() && (espiar().v === '*' || espiar().v === '/' || espiar().v === '%')) {
                    const op = consumir().v;
                    const dir = parseUnario();
                    if (op === '*') esq = (Number(esq) || 0) * (Number(dir) || 0);
                    else if (op === '/') { const d = Number(dir); esq = d ? ((Number(esq) || 0) / d) : 0; }
                    else esq = (Number(esq) || 0) % (Number(dir) || 1);
                }
                return esq;
            };

            const parseUnario = () => {
                const tk = espiar();
                if (tk && (tk.v === '!' || tk.vUpper === 'NOT')) { consumir(); return !parseUnario(); }
                if (tk && tk.v === '-') { consumir(); const vU = parseUnario(); const nU = convNumFlex(vU); return -(Number.isFinite(nU) ? nU : (Number(vU) || 0)); }
                if (tk && tk.v === '+') { consumir(); const vP = parseUnario(); const nP = convNumFlex(vP); return +(Number.isFinite(nP) ? nP : (Number(vP) || 0)); }
                return parsePrimario();
            };

            const parsePrimario = () => {
                const tk = consumir();
                if (!tk) return null;
                if (tk.tipo === 'num') return tk.val;
                if (tk.tipo === 'str') return tk.val;
                if (tk.v === '(') {
                    const r = parseOu();
                    if (espiar() && espiar().v === ')') consumir();
                    return r;
                }
                if (tk.tipo === 'id') {
                    if (tk.vUpper === 'TRUE') return true;
                    if (tk.vUpper === 'FALSE') return false;
                    if (tk.vUpper === 'NULL') return null;
                    if (espiar() && espiar().v === '(') {
                        consumir();
                        const fnArgs = [];
                        if (!espiar() || espiar().v !== ')') {
                            fnArgs.push(parseOu());
                            while (espiar() && (espiar().v === ',' || espiar().v === ';')) {
                                consumir();
                                fnArgs.push(parseOu());
                            }
                        }
                        if (espiar() && espiar().v === ')') consumir();
                        if (typeof resolverFuncaoWeb === 'function') {
                            const rWeb = resolverFuncaoWeb(tk.vUpper, fnArgs);
                            if (rWeb !== undefined) return rWeb;
                        }
                        return this._executarFuncaoFx(tk.vUpper, fnArgs);
                    }
                    if (tk.v.startsWith('obj.')) return tk.v.slice(4);
                    const exprId = tk.v.replace(/^\$|^this\.|^local\./i, '').replace(/^\[@|\]$/g, '');
                    if (exprId.includes('[') || exprId.includes('.')) {
                        return this._resolverCaminhoMultidimensional(exprId, lerVar);
                    }
                    return lerVar(exprId);
                }
                return null;
            };

            try {
                return parseTernario();
            } catch (_) {
                return '';
            }
        }

        _parsearDataJg(val) {
            if (val instanceof Date && !Number.isNaN(val.getTime())) return val;
            if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
                const dn = new Date(val);
                return Number.isNaN(dn.getTime()) ? null : dn;
            }
            const s = String(val ?? '').trim();
            if (!s) return null;
            const sLow = s.toLowerCase();
            if (sLow === 'hoje' || sLow === 'today') { const hj = new Date(); return new Date(hj.getFullYear(), hj.getMonth(), hj.getDate()); }
            if (sLow === 'agora' || sLow === 'now') return new Date();
            const mBr = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
            if (mBr) {
                let ano = Number(mBr[3]); if (ano < 100) ano += 2000;
                const d = new Date(ano, Number(mBr[2]) - 1, Number(mBr[1]), Number(mBr[4] || 0), Number(mBr[5] || 0), Number(mBr[6] || 0));
                return Number.isNaN(d.getTime()) ? null : d;
            }
            const mHora = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
            if (mHora) {
                const hj = new Date();
                return new Date(hj.getFullYear(), hj.getMonth(), hj.getDate(), Number(mHora[1]), Number(mHora[2]), Number(mHora[3] || 0));
            }
            if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
                const dIso = new Date(s.length === 10 ? (s + 'T00:00:00') : s);
                return Number.isNaN(dIso.getTime()) ? null : dIso;
            }
            return null;
        }

        _executarFuncaoFx(nomeUpper, args) {
            const a0 = args[0];
            const a1 = args[1];
            const nomeNorm = String(nomeUpper || '').replace(/^(STR|MATH)\./, '');
            switch (nomeUpper) {
                case 'ISERROR': return Boolean(a0 && typeof a0 === 'object' && (a0 instanceof Error || a0.__isError === true || a0.code));
                case 'TOSTRING': return String(a0 ?? '');
                case 'TONUMBER': return Number(String(a0 ?? '0').replace(',', '.')) || 0;
                case 'TOINT': return Math.trunc(Number(String(a0 ?? '0').replace(',', '.')) || 0);
                case 'TOBOOLEAN': return a0 === true || a0 === 1 || String(a0).toLowerCase() === 'true' || String(a0) === '1';
                case 'STR.LEFT': case 'LEFT': return String(a0 ?? '').slice(0, Math.max(0, Number(a1) || 0));
                case 'STR.RIGHT': case 'RIGHT': { const sr = String(a0 ?? ''); const nr = Math.max(0, Number(a1) || 0); return nr ? sr.slice(-nr) : ''; }
                case 'REGEX.ESCAPE': case 'REGEXESCAPE': return String(a0 ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                case 'REGEX.PARSE': { try { const m = String(a0 ?? '').match(new RegExp(String(a1 ?? ''), args[3] ? 'i' : '')); const g = Number(args[2] || 0); return m ? (m[g] !== undefined ? m[g] : '') : ''; } catch (_) { return ''; } }
                case 'REGEX.TEST': { try { return new RegExp(String(a0 ?? ''), String(args[2] || '')).test(String(a1 ?? '')); } catch (_) { return false; } }
                case 'REGEX.MATCH': { try { return new RegExp(String(a1 ?? ''), args[2] ? 'i' : '').test(String(a0 ?? '')); } catch (_) { return false; } }
                case 'REGEX.MATCHALL': { try { const rx = new RegExp(String(a1 ?? ''), args[2] ? 'gi' : 'g'); return Array.from(String(a0 ?? '').matchAll(rx), (m) => m[0]); } catch (_) { return []; } }
                case 'REGEX.REPLACE': { try { const fl = args[3] ? 'gi' : 'g'; return String(a0 ?? '').replace(new RegExp(String(a1 ?? ''), fl), String(args[2] ?? '')); } catch (_) { return String(a0 ?? ''); } }
                case 'DATE.TODAY': { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
                case 'DATE.NOW': return new Date();
                case 'DATE.PARSE': return this._parsearDataJg(a0);
                case 'DATE.DIFF': {
                    const d1 = this._parsearDataJg(a0), d2 = this._parsearDataJg(a1);
                    if (!d1 || !d2) return null;
                    const diffMs = d2.getTime() - d1.getTime();
                    const u = String(args[2] || 'days').toLowerCase();
                    if (u.startsWith('sec')) return Math.trunc(diffMs / 1000);
                    if (u.startsWith('min')) return Math.trunc(diffMs / 60000);
                    if (u.startsWith('hour') || u.startsWith('hor')) return Math.trunc(diffMs / 3600000);
                    return Math.trunc(diffMs / 86400000);
                }
                case 'DATE.COMPARE': {
                    const d1 = this._parsearDataJg(a0), d2 = this._parsearDataJg(a1);
                    if (!d1 && !d2) return 0;
                    if (!d1) return -1;
                    if (!d2) return 1;
                    return d1.getTime() < d2.getTime() ? -1 : (d1.getTime() > d2.getTime() ? 1 : 0);
                }
                default: break;
            }
            switch (nomeNorm) {
                case 'ISBLANK':
                case 'ISBLANKORERROR':
                case 'ISEMPTY':
                    return a0 === undefined || a0 === null || String(a0).trim() === '' || (Array.isArray(a0) && a0.length === 0);
                case 'CONCAT':
                case 'CONCATENAR': {
                    const flatConcat = (arr) => arr.reduce((acc, it) => acc + (Array.isArray(it) ? flatConcat(it) : (it === undefined || it === null ? '' : String(it))), '');
                    return flatConcat(args);
                }
                case 'REMOVE':
                case 'SUBTRACT':
                case 'REMOVER':
                case 'REMOVERTEXTO': {
                    let sBase = String(a0 ?? '');
                    for (let ri = 1; ri < args.length; ri++) {
                        const rem = String(args[ri] ?? '');
                        if (rem) sBase = sBase.split(rem).join('');
                    }
                    return sBase;
                }
                case 'TRIM': return String(a0 ?? '').trim();
                case 'UPPER': return String(a0 ?? '').toUpperCase();
                case 'LOWER': return String(a0 ?? '').toLowerCase();
                case 'LEN': return Array.isArray(a0) ? a0.length : String(a0 ?? '').length;
                case 'CONTAINS': return String(a0 ?? '').toLowerCase().includes(String(a1 ?? '').toLowerCase());
                case 'STARTSWITH': return String(a0 ?? '').toLowerCase().startsWith(String(a1 ?? '').toLowerCase());
                case 'ENDSWITH': return String(a0 ?? '').toLowerCase().endsWith(String(a1 ?? '').toLowerCase());
                case 'SUM': return args.reduce((acc, v) => acc + (Number(v) || 0), 0);
                case 'MIN': return Math.min(...args.map((v) => Number(v) || 0));
                case 'MAX': return Math.max(...args.map((v) => Number(v) || 0));
                case 'TRUNC':
                case 'INT': return Math.trunc(Number(a0) || 0);
                case 'ROUND': return Math.round(Number(a0) || 0);
                case 'NUMBER':
                case 'VALUE': return Number(a0) || 0;
                case 'TEXT': return String(a0 ?? '');
                case 'IF': return Boolean(a0) ? a1 : args[2];
                case 'COALESCE': {
                    for (let i = 0; i < args.length; i++) {
                        if (args[i] !== undefined && args[i] !== null && String(args[i]) !== '') return args[i];
                    }
                    return '';
                }
                case 'SWITCH': {
                    const alvo = a0;
                    for (let i = 1; i + 1 < args.length; i += 2) {
                        if (String(alvo ?? '') === String(args[i] ?? '') || alvo === args[i]) return args[i + 1];
                    }
                    return (args.length % 2 === 0) ? args[args.length - 1] : '';
                }
                case 'SUBSTR': return String(a0 ?? '').substr(Number(a1) || 0, args[2] !== undefined ? Number(args[2]) : undefined);
                case 'SLICE': return Array.isArray(a0) ? a0.slice(Number(a1) || 0, args[2] !== undefined ? Number(args[2]) : undefined) : String(a0 ?? '').slice(Number(a1) || 0, args[2] !== undefined ? Number(args[2]) : undefined);
                case 'REPLACE': return String(a0 ?? '').split(String(a1 ?? '')).join(String(args[2] ?? ''));
                case 'REPLACEREGEX': { try { return String(a0 ?? '').replace(new RegExp(String(a1 ?? ''), String(args[3] || 'g')), String(args[2] ?? '')); } catch (_) { return String(a0 ?? ''); } }
                case 'SPLIT': return String(a0 ?? '').split(String(a1 ?? ','));
                case 'JOIN': return (Array.isArray(a0) ? a0 : [a0]).join(String(a1 ?? ', '));
                case 'PADLEFT': return String(a0 ?? '').padStart(Number(a1) || 0, String(args[2] ?? '0'));
                case 'PADRIGHT': return String(a0 ?? '').padEnd(Number(a1) || 0, String(args[2] ?? ' '));
                case 'INDEXOF': return String(a0 ?? '').indexOf(String(a1 ?? ''));
                case 'CHARAT': return String(a0 ?? '').charAt(Number(a1) || 0);
                case 'TITLECASE': return String(a0 ?? '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
                case 'ONLYDIGITS': return String(a0 ?? '').replace(/\D+/g, '');
                case 'NORMALIZESPACES': return String(a0 ?? '').replace(/\s+/g, ' ').trim();
                case 'REGEXMATCH': { try { return new RegExp(String(a1 ?? ''), String(args[2] || 'i')).test(String(a0 ?? '')); } catch (_) { return false; } }
                case 'REGEXEXTRACT': { try { const m = String(a0 ?? '').match(new RegExp(String(a1 ?? ''), 'i')); return m ? (m[Number(args[2]) || 1] || m[0] || '') : ''; } catch (_) { return ''; } }
                case 'FORMAT': return String(a0 ?? '').replace(/\{(\d+)\}/g, (_, n) => String(args[Number(n) + 1] ?? ''));
                case 'ABS':
                case 'MODULO': return Math.abs(Number(String(a0 ?? '0').replace(',', '.')) || 0);
                case 'NEG':
                case 'INVERTER_SINAL': return -(Number(String(a0 ?? '0').replace(',', '.')) || 0);
                case 'INC': return (Number(String(a0 ?? '0').replace(',', '.')) || 0) + (a1 !== undefined ? (Number(String(a1).replace(',', '.')) || 0) : 1);
                case 'DEC': return (Number(String(a0 ?? '0').replace(',', '.')) || 0) - (a1 !== undefined ? (Number(String(a1).replace(',', '.')) || 0) : 1);
                case 'DATE.ADDDAYS': case 'ADDDAYS': case 'SOMAR_DIAS': {
                    const d = this._parsearDataJg(a0); if (!d) return '';
                    const nd = new Date(d.getTime()); nd.setDate(nd.getDate() + (Number(a1) || 0));
                    const p2 = (x) => String(x).padStart(2, '0');
                    const base = `${p2(nd.getDate())}/${p2(nd.getMonth() + 1)}/${nd.getFullYear()}`;
                    return /:\d{2}/.test(String(a0 || '')) ? `${base} ${p2(nd.getHours())}:${p2(nd.getMinutes())}:${p2(nd.getSeconds())}` : base;
                }
                case 'DATE.ADDHOURS': case 'ADDHOURS': case 'SOMAR_HORAS': {
                    const d = this._parsearDataJg(a0); if (!d) return '';
                    const nd = new Date(d.getTime() + (Number(a1) || 0) * 3600000);
                    const p2 = (x) => String(x).padStart(2, '0');
                    return /^\d{1,2}:\d{2}/.test(String(a0 || '').trim()) ? `${p2(nd.getHours())}:${p2(nd.getMinutes())}` : `${p2(nd.getDate())}/${p2(nd.getMonth() + 1)}/${nd.getFullYear()} ${p2(nd.getHours())}:${p2(nd.getMinutes())}:${p2(nd.getSeconds())}`;
                }
                case 'DATE.ADDMINUTES': case 'ADDMINUTES': case 'SOMAR_MINUTOS': {
                    const d = this._parsearDataJg(a0); if (!d) return '';
                    const nd = new Date(d.getTime() + (Number(a1) || 0) * 60000);
                    const p2 = (x) => String(x).padStart(2, '0');
                    return /^\d{1,2}:\d{2}/.test(String(a0 || '').trim()) ? `${p2(nd.getHours())}:${p2(nd.getMinutes())}` : `${p2(nd.getDate())}/${p2(nd.getMonth() + 1)}/${nd.getFullYear()} ${p2(nd.getHours())}:${p2(nd.getMinutes())}:${p2(nd.getSeconds())}`;
                }
                case 'FLOOR': return Math.floor(Number(a0) || 0);
                case 'CEIL': return Math.ceil(Number(a0) || 0);
                case 'AVG': return args.length ? (args.reduce((acc, v) => acc + (Number(v) || 0), 0) / args.length) : 0;
                case 'POW': return Math.pow(Number(a0) || 0, Number(a1) || 1);
                case 'SQRT': return Math.sqrt(Math.max(0, Number(a0) || 0));
                case 'MOD': return (Number(a0) || 0) % (Number(a1) || 1);
                case 'CLAMP': return Math.min(Math.max(Number(a0) || 0, Number(a1) || 0), Number(args[2]) || 0);
                case 'TOFIXED': return Number(a0 || 0).toFixed(Math.max(0, Math.min(10, Number(a1) || 2)));
                case 'RANDOM': { const mn = Number(a0) || 0; const mx = Number(a1 ?? 1); return mn + Math.random() * (mx - mn); }
                case 'PARSEINT': return parseInt(String(a0 ?? '0'), Number(a1) || 10) || 0;
                case 'PARSEFLOAT': return parseFloat(String(a0 ?? '0').replace(',', '.')) || 0;
                case 'BETWEEN': return Number(a0) >= Number(a1) && Number(a0) <= Number(args[2]);
                case 'IN': return args.slice(1).some((x) => String(x) === String(a0 ?? ''));
                case 'LIST': return args;
                default: {
                    const StdFx = (typeof self !== 'undefined' && self.JusGovMarcaStdlibCryptoAmbiente) || (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente) || null;
                    if (StdFx && typeof StdFx.obterMapaFuncoesStdlib === 'function') {
                        if (!this._mapaStdlibFxCache) this._mapaStdlibFxCache = StdFx.obterMapaFuncoesStdlib();
                        const fnStd = this._mapaStdlibFxCache.get(String(nomeUpper || '').toLowerCase());
                        if (typeof fnStd === 'function') {
                            try {
                                const rStd = fnStd(args);
                                if (rStd && typeof rStd.then === 'function') return '';
                                return rStd;
                            } catch (_) { return ''; }
                        }
                    }
                    return null;
                }
            }
        }

        _resolverCaminhoMultidimensional(exprId, lerVar) {
            const tokens = [];
            let cur = '';
            for (let i = 0; i < exprId.length; i++) {
                const ch = exprId[i];
                if (ch === '.') {
                    if (cur) { tokens.push({ tipo: 'prop', val: cur }); cur = ''; }
                } else if (ch === '[') {
                    if (cur) { tokens.push({ tipo: 'prop', val: cur }); cur = ''; }
                    let dentro = ''; i++;
                    while (i < exprId.length && exprId[i] !== ']') { dentro += exprId[i]; i++; }
                    tokens.push({ tipo: 'idx', val: dentro.trim() });
                } else {
                    cur += ch;
                }
            }
            if (cur) tokens.push({ tipo: 'prop', val: cur });
            if (tokens.length === 0) return undefined;
            let atual = lerVar(tokens[0].val);
            for (let t = 1; t < tokens.length; t++) {
                if (atual === undefined || atual === null) return undefined;
                const tk = tokens[t];
                let chave = tk.val;
                if (tk.tipo === 'idx') {
                    if ((chave.startsWith('"') && chave.endsWith('"')) || (chave.startsWith("'") && chave.endsWith("'"))) {
                        chave = chave.slice(1, -1);
                    } else if (!/^-?\d+$/.test(chave)) {
                        const vIdx = lerVar(chave.replace(/^this\./, ''));
                        if (vIdx !== undefined) chave = vIdx;
                    }
                }
                if (Array.isArray(atual)) {
                    if (/^-?\d+$/.test(String(chave))) {
                        const n = Number(chave);
                        atual = atual[n < 0 ? atual.length + n : n];
                    } else {
                        const achouLinha = atual.find((r) => r && typeof r === 'object' && (String(r._id || r.id || r.Chave || r.Tarefa_Cadastrada || Object.values(r)[0] || '') === String(chave)));
                        atual = achouLinha;
                    }
                } else if (typeof atual === 'object') {
                    if (atual.__matrizNomeada && atual.dados) {
                        atual = atual.dados[String(chave)];
                    } else {
                        atual = atual[String(chave)];
                    }
                } else {
                    return undefined;
                }
            }
            return atual;
        }

        _tokenizarExpressao(expr) {
            const out = [];
            let i = 0;
            let nivelParen = 0;
            while (i < expr.length) {
                const c = expr[i];
                if (/\s/.test(c)) { i++; continue; }
                if (c === '"' || c === "'") {
                    const q = c; i++; let s = '';
                    while (i < expr.length && expr[i] !== q) {
                        if (expr[i] === '\\' && i + 1 < expr.length) {
                            const nx = expr[i + 1];
                            if (nx === 'n') { s += '\n'; i += 2; }
                            else if (nx === 't') { s += '\t'; i += 2; }
                            else if (nx === 'r') { s += '\r'; i += 2; }
                            else if (nx === 'b') { s += '\b'; i += 2; }
                            else if (nx === 'f') { s += '\f'; i += 2; }
                            else if (nx === 'v') { s += '\v'; i += 2; }
                            else if (nx === '0') { s += '\0'; i += 2; }
                            else if (nx === 'x' && /^[0-9a-fA-F]{2}$/.test(expr.slice(i + 2, i + 4))) { s += String.fromCharCode(parseInt(expr.slice(i + 2, i + 4), 16)); i += 4; }
                            else if (nx === 'u' && /^[0-9a-fA-F]{4}$/.test(expr.slice(i + 2, i + 6))) { s += String.fromCharCode(parseInt(expr.slice(i + 2, i + 6), 16)); i += 6; }
                            else { s += nx; i += 2; }
                        } else { s += expr[i]; i++; }
                    }
                    i++;
                    out.push({ tipo: 'str', val: s, v: s, vUpper: s.toUpperCase() });
                    continue;
                }
                if (/[0-9]/.test(c)) {
                    let n = '';
                    while (i < expr.length && /[0-9.]/.test(expr[i])) { n += expr[i]; i++; }
                    if (nivelParen === 0 && expr[i] === ',' && i + 1 < expr.length && /[0-9]/.test(expr[i + 1]) && !n.includes('.')) {
                        n += '.'; i++;
                        while (i < expr.length && /[0-9]/.test(expr[i])) { n += expr[i]; i++; }
                    }
                    out.push({ tipo: 'num', val: Number(n), v: n, vUpper: n });
                    continue;
                }
                if (c === '(') nivelParen++;
                else if (c === ')' && nivelParen > 0) nivelParen--;
                const par3 = expr.slice(i, i + 3);
                if (par3 === '===' || par3 === '!==') {
                    out.push({ tipo: 'op', v: par3, vUpper: par3 });
                    i += 3;
                    continue;
                }
                const par2 = expr.slice(i, i + 2);
                if (['<>', '!=', '>=', '<=', '==', '&&', '||', '??', '?:', '?.', '~=', '^=', '$=', '~/'].includes(par2)) {
                    out.push({ tipo: 'op', v: par2, vUpper: par2 });
                    i += 2;
                    continue;
                }
                /* ADR-103 / ROOT-29: Sigilos &_ (constante) e %_ (evento) têm precedência sobre operadores & e % */
                if ((c === '&' || c === '%') && expr[i + 1] === '_' && i + 2 < expr.length && /[A-Za-z_À-ÿ]/.test(expr[i + 2])) {
                    let idSig = c + '_';
                    i += 2;
                    while (i < expr.length) {
                        const chIdS = expr[i];
                        if (chIdS === '-' && /[A-Za-z0-9_]/.test(idSig[idSig.length - 1]) && i + 1 < expr.length && /[A-Za-z_]/.test(expr[i + 1])) {
                            idSig += chIdS; i++; continue;
                        }
                        if (/[\s()+\-*/%=><!,;&"']/.test(chIdS)) break;
                        idSig += chIdS; i++;
                    }
                    out.push({ tipo: 'id', v: idSig, vUpper: idSig.toUpperCase() });
                    continue;
                }
                if ('()+-*/%=><!,;&?:'.includes(c)) {
                    out.push({ tipo: 'op', v: c, vUpper: c });
                    i++;
                    continue;
                }
                if (c === '$' && expr[i + 1] === '{') {
                    let idBr = '';
                    i += 2;
                    while (i < expr.length && expr[i] !== '}') { idBr += expr[i]; i++; }
                    if (expr[i] === '}') i++;
                    const idL = idBr.trim().replace(/^this\./, '');
                    if (idL) out.push({ tipo: 'id', v: idL, vUpper: idL.toUpperCase() });
                    continue;
                }
                if (c === '[' && expr[i + 1] === '@') {
                    let id = '';
                    i += 2;
                    while (i < expr.length && expr[i] !== ']') { id += expr[i]; i++; }
                    if (expr[i] === ']') i++;
                    out.push({ tipo: 'id', v: id.trim(), vUpper: id.trim().toUpperCase() });
                    continue;
                }
                let id = '';
                while (i < expr.length) {
                    const chId = expr[i];
                    if (chId === '-' && id.length > 0 && /[A-Za-z0-9_]/.test(id[id.length - 1]) && i + 1 < expr.length && /[A-Za-z_]/.test(expr[i + 1])) {
                        id += chId; i++; continue;
                    }
                    if (/[\s()+\-*/%=><!,;&?:"'?]/.test(chId)) { if (chId === '?' && expr[i + 1] === '.') { id += '?.'; i += 2; continue; } break; }
                    if (chId === '[') {
                        while (i < expr.length && expr[i] !== ']') { id += expr[i]; i++; }
                        if (i < expr.length && expr[i] === ']') { id += expr[i]; i++; }
                        continue;
                    }
                    id += chId; i++;
                }
                if (id) out.push({ tipo: 'id', v: id, vUpper: id.toUpperCase() });
                else i++;
            }
            return out;
        }

        // =====================================================================
        // 2. COMPILADOR MARKDOWN (.md) -> AST JSON COMPLETA
        // =====================================================================
        compilarMarkdownParaDados(textoMd) {
            const textoSemCabMd = String(textoMd || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/^\s*(?:<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/)\s*/g, '');
            const linhas = textoSemCabMd.split('\n');
            const errosMdGlobal = [];
            const dados = {
                meta: { versaoEsquema: '0.0.0-dev', formatoFonte: 'markdown_marca_dev', modulo: 'mod-automate', canal: 'beta' },
                variaveisPadrao: {},
                variaveisGlobaisPreDefinidas: [],
                contextos: [],
                fluxosDeclarativos: {},
                diagnosticoParser: { ok: true, totalErros: 0, erros: errosMdGlobal }
            };

            let ctxAtual = null;
            let secaoH2 = '';
            let secaoH3 = '';
            let tabelaIdAtual = '';
            let telaIdAtual = '';
            let cmdAtual = null;
            let emBlocoCodigo = false;
            let linguagemBloco = 'jg';
            let linhasCodigo = [];
            let bufferTabela = [];

            const processarTabelaPendente = () => {
                if (bufferTabela.length < 2) { bufferTabela = []; return; }
                const cabecalho = dividirLinhaTabelaMd(bufferTabela[0]);
                const cabLower = cabecalho.map((h) => h.toLowerCase());
                const linhasDados = bufferTabela.slice(2).filter((l) => l.trim().startsWith('|'));
                bufferTabela = [];
                if (!ctxAtual && !secaoH2.includes('globais')) return;

                if (ctxAtual && (secaoH2 === 'contratos de parametros' || secaoH2.includes('contratos de parametro') || secaoH2.includes('contratos de parâmetro'))) {
                    if (!Array.isArray(ctxAtual.contratosParametros)) ctxAtual.contratosParametros = [];
                    linhasDados.forEach((lnCt) => {
                        const c = dividirLinhaTabelaMd(lnCt);
                        const escopoCt = String(c[0] || 'contexto').trim().toLowerCase();
                        const alvoCt = removerChavesSigilosMarca(desescaparCelulaMd(c[1] || 'global')).trim();
                        const clausulaCt = desescaparCelulaMd(c[2] || '').trim();
                        if (!clausulaCt) return;
                        const sevCt = String(c[3] || 'erro').trim().toLowerCase();
                        const descCt = desescaparCelulaMd(c[4] || '').trim();
                        ctxAtual.contratosParametros.push({ escopo: escopoCt, alvo: alvoCt || 'global', clausula: clausulaCt, severidade: sevCt === 'aviso' ? 'aviso' : 'erro', descricao: descCt });
                    });
                    return;
                }
                if (ctxAtual && (secaoH2 === 'constantes imutaveis' || secaoH2.includes('constantes imutaveis') || secaoH2 === 'constantes')) {
                    if (!ctxAtual.constantesContexto || typeof ctxAtual.constantesContexto !== 'object') ctxAtual.constantesContexto = {};
                    linhasDados.forEach((lnC) => {
                        const c = dividirLinhaTabelaMd(lnC);
                        const nmC = removerChavesSigilosMarca(c[0] || '').replace(/^(?:&_?|\$_?|C_)/i, '').trim();
                        if (!nmC) return;
                        const tpC = String(c[1] || 'string').trim().toLowerCase();
                        const vlC = c[2] === '-' ? '' : converterValorTipado(removerChavesSigilosMarca(desescaparCelulaMd(c[2] || '')), tpC);
                        ctxAtual.constantesContexto[nmC] = { nome: nmC, tipo: tpC, valor: vlC, descricao: desescaparCelulaMd(c[3] || '') };
                    });
                    return;
                }
                if (secaoH2.includes('globais compartilhadas')) {
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (!c[0]) return;
                        dados.variaveisGlobaisPreDefinidas.push({
                            nome: c[0], tipo: c[1] || 'string', valorPadrao: converterValorTipado(c[2], c[1]),
                            descricao: c[5] || '',
                            semaforo: { ativo: true, modo: c[3] || 'rwlock', maxPermissoes: Math.max(1, Number(c[4]) || 1), tempoBloqueioSeg: 15, esperaSeg: -1 }
                        });
                    });
                    return;
                }
                if (!ctxAtual) return;

                if (telaIdAtual) {
                    const tela = ctxAtual.telasDialogo[telaIdAtual];
                    if (tela) {
                        linhasDados.forEach((ln) => {
                            const c = dividirLinhaTabelaMd(ln);
                            if (!c[0]) return;
                            tela.campos.push({
                                variavel: c[0],
                                tipo: (c[1] || 'text').toLowerCase(),
                                rotulo: c[2] || c[0],
                                opcoes: (c[3] && c[3] !== '-') ? c[3].split(',').map((s) => s.trim()).filter(Boolean) : [],
                                grupo: (c[4] && c[4] !== '-') ? c[4] : ''
                            });
                        });
                    }
                    return;
                }

                if (tabelaIdAtual) {
                    const arrTab = [];
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (!c[0]) return;
                        const rowObj = {};
                        cabecalho.forEach((colNome, iCol) => {
                            const bruto = c[iCol] !== undefined ? c[iCol] : '';
                            rowObj[colNome] = bruto === '-' ? '' : converterValorTipado(bruto);
                        });
                        arrTab.push(rowObj);
                    });
                    ctxAtual[tabelaIdAtual] = arrTab;
                    if (!ctxAtual.matrizes) ctxAtual.matrizes = {};
                    ctxAtual.matrizes[tabelaIdAtual] = arrTab;
                    return;
                }

                if (secaoH2.includes('parametros de inicializa') || secaoH2.includes('parâmetros de inicializa')) {
                    if (!ctxAtual.parametrosInicializacao) ctxAtual.parametrosInicializacao = { dialogoInicialId: '', modoPadrao: 'Perguntar', minimizarAoIniciar: true, variaveisIniciais: {} };
                    if (!ctxAtual.parametrosInicializacao.variaveisIniciais) ctxAtual.parametrosInicializacao.variaveisIniciais = {};
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (!c[0]) return;
                        const kVar = c[0].replace(/^this\./, '').trim();
                        const valBruto = c.length >= 3 ? c[2] : (c[1] !== undefined ? c[1] : '');
                        ctxAtual.parametrosInicializacao.variaveisIniciais[kVar] = valBruto === '-' ? '' : removerChavesSigilosMarca(desescaparCelulaMd(valBruto));
                    });
                } else if (secaoH2.includes('estado inicial') || secaoH2.includes('variaveis padrao') || secaoH2.includes('propriedades')) {
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (!c[0]) return;
                        const val = converterValorTipado(c[2], c[1]);
                        dados.variaveisPadrao[c[0]] = val;
                        ctxAtual.estadoInicial.variaveis[c[0]] = val;
                    });
                } else if (secaoH2.includes('variaveis internas') || secaoH2.includes('semaforo')) {
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (!c[0]) return;
                        const esp = Number(c[4]);
                        const esperaSeg = Number.isFinite(esp) ? esp : 1;
                        ctxAtual.variaveisInternasSemaforo.push({
                            nome: c[0], tipo: c[1] || 'string', valorPadrao: c[1] === 'boolean' ? false : '',
                            descricao: c[5] || '',
                            semaforo: { ativo: true, modo: c[2] || 'rwlock', maxPermissoes: Math.max(1, Number(c[3]) || 1), esperaSeg, timeoutMs: esperaSeg < 0 ? -1 : esperaSeg * 1000, leaseMs: 15000 }
                        });
                    });
                } else if (secaoH2.includes('apelido')) {
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (c[0] && c[1]) ctxAtual.variaveisGlobaisAssociadas.push({ apelido: c[0], globalNome: c[1] });
                    });
                } else if (secaoH2.includes('subtelas') && !secaoH3) {
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (!c[0]) return;
                        ctxAtual.subtelas.push({
                            id: c[0], tipoContainer: c[1] || 'janela',
                            paiSubtelaId: (c[2] && c[2] !== '-') ? c[2] : undefined,
                            nome: c[3] || c[0],
                            rotas: (c[4] || '').split(',').map((s) => s.trim()).filter((s) => s && s !== '-'),
                            excluirRotas: (c[5] && c[5] !== '-') ? c[5].split(',').map((s) => s.trim()).filter(Boolean) : undefined,
                            estadosSubtela: [], subframesRegioes: []
                        });
                    });
                } else if (secaoH3.includes('estados declarativos')) {
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        const st = ctxAtual.subtelas.find((s) => s.id === c[0]);
                        if (st && c[1]) {
                            st.estadosSubtela.push({
                                id: c[1], nome: c[1], variavel: c[2] || c[1], fonte: c[3] || 'objeto_dom',
                                objeto: c[4] !== '-' ? c[4] : '', regex: c[5] !== '-' ? c[5] : '', grupo: Number(c[6]) || 1
                            });
                        }
                    });
                } else if (secaoH3.includes('subframes') || secaoH3.includes('regioes')) {
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        const st = ctxAtual.subtelas.find((s) => s.id === c[0]);
                        if (st && c[1]) {
                            st.subframesRegioes.push({ id: c[1], tipo: c[2] || 'div', nome: c[3] || c[1], seletor: c[4] || '' });
                        }
                    });
                } else if (secaoH2.includes('vinculos de variaveis') || secaoH2.includes('variaveis vinculadas')) {
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (!c[0] || !c[1]) return;
                        ctxAtual.variaveisVinculadasDom.push({
                            variavel: c[0],
                            objeto: c[1],
                            indice: (c[2] && c[2] !== '-') ? c[2] : '',
                            propriedade: c[3] || 'text',
                            eventos: c[4] || 'auto',
                            aoMudarRotina: (c[5] && c[5] !== '-') ? c[5] : '',
                            regex: (c[6] && c[6] !== '-') ? desescaparCelulaMd(c[6]) : ''
                        });
                    });
                } else if (secaoH2 === 'eventos' || secaoH2.includes('eventos de janelas') || secaoH2.includes('eventos reativos')) {
                    if (!Array.isArray(ctxAtual.eventos)) ctxAtual.eventos = [];
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (!c[0]) return;
                        const catNorm = String(c[2] || 'janela').trim().toLowerCase();
                        const alvoTipo = catNorm === 'objeto' ? 'objeto' : (catNorm || 'janela');
                        const alvoBruto = (c[3] && c[3] !== '-') ? c[3].trim() : '';
                        const evPai = (c[8] && c[8] !== '-') ? c[8].trim() : '';
                        const evObj = {
                            id: c[0],
                            ativo: String(c[1] || 'true').toLowerCase() !== 'false',
                            alvoTipo,
                            objetoId: alvoTipo === 'objeto' ? alvoBruto : '',
                            subtelaId: alvoTipo !== 'objeto' ? alvoBruto : '',
                            tipoEvento: c[4] || 'abertura',
                            modoExecucao: (c[5] || 'sequencial').toLowerCase(),
                            comandos: (c[6] && c[6] !== '-') ? c[6].split(',').map((s) => s.trim()).filter(Boolean) : [],
                            executarUmaVezPor: (c[7] && c[7] !== '-') ? desescaparCelulaMd(c[7]) : '',
                            eventoPaiId: evPai
                        };
                        const ixEv = ctxAtual.eventos.findIndex((e) => e && e.id === evObj.id);
                        if (ixEv >= 0) ctxAtual.eventos[ixEv] = evObj;
                        else ctxAtual.eventos.push(evObj);
                    });
                } else if (secaoH2.includes('objetos dom')) {
                    const temPrioridade = cabLower.length >= 5 && cabLower[1] === 'prioridade';
                    const iSub = temPrioridade ? 2 : 1;
                    const iTip = temPrioridade ? 3 : 2;
                    const iSel = temPrioridade ? 4 : 3;
                    const iDesc = temPrioridade ? 5 : 4;
                    const iCard = temPrioridade ? 6 : 5;
                    const iIdx = temPrioridade ? 7 : 6;
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (!c[0]) return;
                        const idObj = c[0];
                        const tipoBruto = String(c[iTip] || 'CSS').toUpperCase();
                        const tipo = tipoBruto.includes('XPATH') ? 'XPATH' : (tipoBruto.includes('TEXT') ? 'TEXT' : 'CSS');
                        const prio = temPrioridade ? (Number(c[1]) || undefined) : undefined;
                        if (!ctxAtual.repositorioObjetos[idObj]) {
                            ctxAtual.repositorioObjetos[idObj] = {
                                contextoId: ctxAtual.id, subtelaId: (c[iSub] && c[iSub] !== '-') ? c[iSub] : '',
                                descricao: (c[iDesc] && c[iDesc] !== '-') ? c[iDesc] : idObj,
                                cardinalidade: (c[iCard] && c[iCard] !== '-') ? c[iCard] : 'unico',
                                indicePadrao: (c[iIdx] && c[iIdx] !== '-') ? c[iIdx] : '',
                                seletores: []
                            };
                        }
                        if (c[iSel]) {
                            const exprLimpa = desescaparCelulaMd(c[iSel]);
                            const selsArr = ctxAtual.repositorioObjetos[idObj].seletores;
                            if (!selsArr.some((s) => s.tipo === tipo && s.expressao === exprLimpa)) {
                                const descSel = { tipo, expressao: exprLimpa };
                                if (prio !== undefined) descSel.prioridade = prio;
                                selsArr.push(descSel);
                            }
                        }
                    });
                }
            };

            for (let idx = 0; idx < linhas.length; idx++) {
                const ln = linhas[idx];
                const trim = ln.trim();

                if (emBlocoCodigo) {
                    if (trim.startsWith('```') || trim.endsWith('```')) {
                        const antesFence = trim.startsWith('```') ? '' : trim.slice(0, trim.lastIndexOf('```')).trim();
                        if (antesFence) linhasCodigo.push(antesFence);
                        emBlocoCodigo = false;
                        if (cmdAtual) {
                            try {
                                cmdAtual.passos = linguagemBloco === 'rpa'
                                    ? this.compilarBlocoRpaParaPassos(linhasCodigo)
                                    : this.compilarBlocoJgParaPassos(linhasCodigo, linguagemBloco);
                                if (Array.isArray(cmdAtual.passos && cmdAtual.passos.__errosParser) && cmdAtual.passos.__errosParser.length > 0) {
                                    cmdAtual._errosParser = cmdAtual.passos.__errosParser.map((ep) => Object.assign({
                                        contextoId: (ctxAtual && ctxAtual.id) || '',
                                        alvoTipo: 'comando',
                                        alvoId: cmdAtual.id,
                                        alvoNome: cmdAtual.nome || cmdAtual.id
                                    }, ep));
                                    errosMdGlobal.push(...cmdAtual._errosParser);
                                    if (ctxAtual) {
                                        if (!ctxAtual.diagnosticoParser) ctxAtual.diagnosticoParser = { ok: true, totalErros: 0, erros: [] };
                                        ctxAtual.diagnosticoParser.erros.push(...cmdAtual._errosParser);
                                        ctxAtual.diagnosticoParser.totalErros = ctxAtual.diagnosticoParser.erros.length;
                                        ctxAtual.diagnosticoParser.ok = false;
                                    }
                                }
                            } catch (errCompCmd) {
                                const itemErr = {
                                    severidade: 'erro', fase: 'parser', codigo: 'EXCECAO_COMPILACAO_ROTINA',
                                    contextoId: (ctxAtual && ctxAtual.id) || '',
                                    alvoTipo: 'comando', alvoId: cmdAtual.id, alvoNome: cmdAtual.nome || cmdAtual.id,
                                    linha: 1, mensagem: `Falha ao compilar rotina "${cmdAtual.nome || cmdAtual.id}": ${String((errCompCmd && errCompCmd.message) || errCompCmd)}`
                                };
                                cmdAtual._errosParser = [itemErr];
                                cmdAtual.passos = [{ acao: 'PARSER_ERROR', linha: 1, motivo: itemErr.mensagem, codigoBruto: linhasCodigo.slice(0, 2).join(' ') }];
                                errosMdGlobal.push(itemErr);
                                if (ctxAtual) {
                                    if (!ctxAtual.diagnosticoParser) ctxAtual.diagnosticoParser = { ok: true, totalErros: 0, erros: [] };
                                    ctxAtual.diagnosticoParser.erros.push(itemErr);
                                    ctxAtual.diagnosticoParser.totalErros = ctxAtual.diagnosticoParser.erros.length;
                                    ctxAtual.diagnosticoParser.ok = false;
                                }
                            }
                        }
                        linhasCodigo = [];
                    } else {
                        linhasCodigo.push(ln);
                    }
                    continue;
                }

                if (trim.startsWith('|')) {
                    bufferTabela.push(trim);
                    continue;
                } else if (bufferTabela.length > 0) {
                    processarTabelaPendente();
                }

                const mFenceAbrir = trim.match(/^```(javascript|js|typescript|ts|code|python|py|java|csharp|cs|c#|marca|jg|rpa|pascal|pas|cpp|c\+\+|vbscript|vbs)?\s*$/i);
                if (mFenceAbrir && (mFenceAbrir[1] || (cmdAtual && trim === '```'))) {
                    emBlocoCodigo = true;
                    linguagemBloco = String(mFenceAbrir[1] || 'javascript').toLowerCase();
                    linhasCodigo = [];
                    continue;
                }

                if (trim.startsWith('# Contexto:') || trim.startsWith('# Classe:')) {
                    const resto = trim.replace(/^#\s*(Contexto|Classe):/i, '').trim();
                    const pHifen = resto.indexOf(' - ');
                    const idCtx = (pHifen >= 0 ? resto.slice(0, pHifen) : resto).trim();
                    const nomeCtx = (pHifen >= 0 ? resto.slice(pHifen + 3) : idCtx).trim();
                    ctxAtual = {
                        id: idCtx, nome: nomeCtx, canal: 'beta', habilitado: true, sempreAtivo: false, isolamento: 'fechado_poo',
                        urlsBase: [], dominiosAutoAtivacao: [],
                        estadoInicial: { configuracao: {}, sessao: {}, variaveis: {} },
                        parametrosInicializacao: { dialogoInicialId: '', modoPadrao: 'Perguntar', minimizarAoIniciar: true, variaveisIniciais: {} },
                        variaveisInternasSemaforo: [], variaveisGlobaisAssociadas: [],
                        telasDialogo: {},
                        matrizes: {}, variaveisVinculadasDom: [],
                        subtelas: [], repositorioObjetos: {}, matrizes: {}, comandosInternos: [], eventos: []
                    };
                    dados.contextos.push(ctxAtual);
                    cmdAtual = null; secaoH2 = ''; secaoH3 = ''; tabelaIdAtual = ''; telaIdAtual = '';
                    continue;
                }

                if (trim.startsWith('## ')) {
                    secaoH2 = trim.slice(3).trim().toLowerCase();
                    secaoH3 = '';
                    tabelaIdAtual = '';
                    telaIdAtual = '';

                    const mTab = trim.match(/^##\s+Tabela:\s*([A-Za-z0-9_]+)/i);
                    if (mTab && ctxAtual) {
                        tabelaIdAtual = mTab[1].trim();
                        cmdAtual = null;
                        continue;
                    }

                    const mRot = trim.match(/^##\s+(?:Rotina|M[eé]todo)\s+(Prim[aá]ri[ao]|Intern[ao]|P[uú]blic[ao]|Privad[ao]):\s*([^\s-]+)\s*(?:-\s*(.*))?$/i);
                    if (mRot && ctxAtual) {
                        const mod = mRot[1].toLowerCase();
                        const ehInt = mod.startsWith('intern') || mod.startsWith('privad');
                        cmdAtual = {
                            contextoId: ctxAtual.id,
                            id: mRot[2].trim(),
                            nome: (mRot[3] || mRot[2]).trim(),
                            origem: 'interno',
                            tipoRotina: ehInt ? 'interna' : 'primaria',
                            ativo: true,
                            gatilho: ehInt ? 'manual' : 'ao_selecionar_processo',
                            subtelaId: (ctxAtual.subtelas[0] && ctxAtual.subtelas[0].id) || 'tela_principal',
                            urlsAlvo: [],
                            passos: []
                        };
                        const ixDupCmd = ctxAtual.comandosInternos.findIndex((x) => x && x.id === cmdAtual.id);
                        if (ixDupCmd >= 0) ctxAtual.comandosInternos[ixDupCmd] = cmdAtual;
                        else ctxAtual.comandosInternos.push(cmdAtual);
                    } else {
                        cmdAtual = null;
                    }
                    continue;
                }

                if (trim.startsWith('### ')) {
                    secaoH3 = trim.slice(4).trim().toLowerCase();
                    const mTela = trim.match(/^###\s+Tela:\s*([A-Za-z0-9_]+)\s*(?:-\s*(.*))?$/i);
                    if (mTela && ctxAtual) {
                        telaIdAtual = mTela[1].trim();
                        ctxAtual.telasDialogo[telaIdAtual] = {
                            id: telaIdAtual,
                            titulo: (mTela[2] || telaIdAtual).trim(),
                            compacta: true,
                            botoes: ['OK', 'Cancel'],
                            campos: []
                        };
                    } else {
                        telaIdAtual = '';
                    }
                    continue;
                }

                if (trim.startsWith('- ') && trim.includes(':')) {
                    const p2 = trim.indexOf(':');
                    const chv = trim.slice(2, p2).trim();
                    const vlr = trim.slice(p2 + 1).trim();
                    if (telaIdAtual && ctxAtual && ctxAtual.telasDialogo[telaIdAtual]) {
                        const tl = ctxAtual.telasDialogo[telaIdAtual];
                        if (chv === 'titulo') tl.titulo = vlr;
                        else if (chv === 'compacta') tl.compacta = (vlr !== 'false');
                        else if (chv === 'botoes') tl.botoes = vlr.split('|').map((s) => s.trim()).filter(Boolean);
                    } else if (cmdAtual) {
                        if (chv === 'subtela') cmdAtual.subtelaId = vlr;
                        else if (chv === 'gatilho') cmdAtual.gatilho = vlr;
                        else if (chv === 'ativo') cmdAtual.ativo = (vlr !== 'false');
                        else if (chv === 'concorrencia') cmdAtual.execucaoParalela = (vlr === 'paralela');
                        else if (chv === 'rotas' || chv === 'urlsAlvo') cmdAtual.urlsAlvo = vlr.split('|').map((x) => x.trim()).filter(Boolean);
                        else if (chv === 'quandoTarefa') cmdAtual.quandoTarefa = vlr;
                        else if (chv === 'quandoMovimento') cmdAtual.quandoMovimento = vlr;
                        else if (chv === 'quandoObjetoExiste') cmdAtual.quandoObjetoExiste = vlr;
                        else if (chv === 'quandoObjetoAusente') cmdAtual.quandoObjetoAusente = vlr;
                        else if (chv === 'quandoTextoPagina') cmdAtual.quandoTextoPagina = vlr;
                        else if (chv === 'quandoNaoTextoPagina') cmdAtual.quandoNaoTextoPagina = vlr;
                        else if (chv === 'quandoTituloPagina') cmdAtual.quandoTituloPagina = vlr;
                        else if (chv === 'quandoObjetoNumero') cmdAtual.quandoObjetoNumero = vlr;
                        else if (chv === 'quandoFrame') cmdAtual.quandoFrame = vlr;
                        else if (chv === 'quandoObjetoEvento') cmdAtual.quandoObjetoEvento = vlr;
                        else if (chv === 'executarUmaVezPor') cmdAtual.executarUmaVezPor = removerChavesSigilosMarca(vlr);
                        else if (chv === 'descricao') { cmdAtual.descricao = vlr; if (!cmdAtual.nome || cmdAtual.nome === cmdAtual.id) cmdAtual.nome = vlr; }
                        else if (chv === 'parametrosEntrada' || chv === 'entrada') cmdAtual.parametrosEntrada = vlr;
                        else if (chv === 'retornoSaida' || chv === 'saida') cmdAtual.retornoSaida = vlr;
                        else if (chv === 'contrato' || chv === 'clausulaContrato') cmdAtual.contrato = vlr;
                        else if (chv === 'variaveisLocais' || chv === 'locais') {
                            try {
                                if (vlr.trim().startsWith('[')) {
                                    cmdAtual.variaveisLocais = JSON.parse(vlr);
                                } else {
                                    cmdAtual.variaveisLocais = vlr.split(',').map((it) => {
                                        const m = it.trim().match(/^([A-Za-z0-9_$-]+)(?::([A-Za-z]+))?(?:\s*=\s*(.*))?$/);
                                        if (!m) return null;
                                        const tp = (m[2] || 'string').toLowerCase();
                                        let vl = m[3] !== undefined ? m[3].trim() : '';
                                        try { if (vl.startsWith('"') || vl.startsWith('[') || vl.startsWith('{') || vl === 'true' || vl === 'false') vl = JSON.parse(vl); } catch (_) { }
                                        if (tp === 'number') vl = Number(vl) || 0;
                                        else if (tp === 'boolean') vl = (vl === true || vl === 'true' || vl === '1');
                                        return { nome: m[1], tipo: tp, valor: vl };
                                    }).filter(Boolean);
                                }
                            } catch (_) { cmdAtual.variaveisLocais = []; }
                        }
                        else if (chv === 'tipoRotina') cmdAtual.tipoRotina = vlr;
                    } else if (ctxAtual && (secaoH2.includes('parametros de inicializa') || secaoH2.includes('parâmetros de inicializa'))) {
                        if (!ctxAtual.parametrosInicializacao) ctxAtual.parametrosInicializacao = { dialogoInicialId: '', modoPadrao: 'Perguntar', minimizarAoIniciar: true, variaveisIniciais: {} };
                        if (chv === 'dialogoInicialId') ctxAtual.parametrosInicializacao.dialogoInicialId = (vlr === '-' ? '' : vlr);
                        else if (chv === 'modoPadrao') ctxAtual.parametrosInicializacao.modoPadrao = vlr || 'Perguntar';
                        else if (chv === 'minimizarAoIniciar') ctxAtual.parametrosInicializacao.minimizarAoIniciar = (vlr !== 'false');
                    } else if (ctxAtual && !secaoH2) {
                        if (chv === 'canal') ctxAtual.canal = vlr;
                        else if (chv === 'habilitado') ctxAtual.habilitado = (vlr !== 'false');
                        else if (chv === 'configuracaoInicial') ctxAtual.configuracaoInicial = vlr;
                        else if (chv === 'urlsBase') ctxAtual.urlsBase = vlr.split('|').map((x) => x.trim()).filter(Boolean);
                        else if (chv === 'dominiosAutoAtivacao') ctxAtual.dominiosAutoAtivacao = vlr.split('|').map((x) => x.trim()).filter(Boolean);
                        else if (chv === 'data' || chv === 'dataModificacao') ctxAtual.dataModificacao = vlr.trim();
                        else if (chv === 'linguagemPadrao' || chv === 'linguagem') ctxAtual.linguagemPadrao = vlr.trim();
                        else if (chv === 'escopoExecucao' || chv === 'escopo') ctxAtual.escopoExecucao = (vlr.trim() === 'guia_mestre' || vlr.trim().toLowerCase() === 'local') ? 'guia_mestre' : 'global_browser';
                        else if (chv === 'permitirExecucoesParalelas') ctxAtual.permitirExecucoesParalelas = (vlr.trim() === 'true');
                        else if (chv === 'sempreAtivo') ctxAtual.sempreAtivo = (vlr.trim() === 'true');
                        else if (chv === 'modoPartida' || chv === 'partida') ctxAtual.modoPartida = (vlr.trim() === 'auto_url' || vlr.trim().toLowerCase() === 'auto') ? 'auto_url' : 'manual_guia';
                    }
                }
            }
            if (bufferTabela.length > 0) processarTabelaPendente();

            dados.contextos.forEach((c) => {
                c.comandosInternos.forEach((cmd) => {
                    if (!cmd.urlsAlvo || cmd.urlsAlvo.length === 0) {
                        const st = c.subtelas.find((s) => s.id === cmd.subtelaId);
                        cmd.urlsAlvo = (st && st.rotas && st.rotas.length > 0) ? st.rotas.slice() : c.urlsBase.slice();
                    }
                });
            });
            if (emBlocoCodigo && cmdAtual) {
                const errFence = {
                    severidade: 'erro', fase: 'parser', codigo: 'BLOCO_CODIGO_NAO_FECHADO',
                    contextoId: (ctxAtual && ctxAtual.id) || '', alvoTipo: 'comando', alvoId: cmdAtual.id, alvoNome: cmdAtual.nome || cmdAtual.id,
                    linha: linhas.length, mensagem: `Bloco de código da rotina "${cmdAtual.nome || cmdAtual.id}" não foi fechado.`
                };
                errosMdGlobal.push(errFence);
                cmdAtual._errosParser = (cmdAtual._errosParser || []).concat([errFence]);
                if (ctxAtual) {
                    if (!ctxAtual.diagnosticoParser) ctxAtual.diagnosticoParser = { ok: true, totalErros: 0, erros: [] };
                    ctxAtual.diagnosticoParser.erros.push(errFence);
                    ctxAtual.diagnosticoParser.totalErros = ctxAtual.diagnosticoParser.erros.length;
                    ctxAtual.diagnosticoParser.ok = false;
                }
            }
            dados.diagnosticoParser.totalErros = errosMdGlobal.length;
            dados.diagnosticoParser.ok = errosMdGlobal.length === 0;
            this.ultimosErrosParser = errosMdGlobal.slice();
            return dados;
        }

        // =====================================================================
        // 3. COMPILADOR PSEUDOLINGUAGEM LEGIVEL OO + PROCEDURAL + WEB (```jg)
        // =====================================================================
        compilarBlocoJgParaPassos(linhas, dialetoHint = '') {
            /* ADR-015: Normalização transparente multi-dialeto (JavaScript OO, Pascal, C++, VBScript, Marca) */
            const NormCls = (typeof self !== 'undefined' && typeof self.JusGovMarcaNormalizadorSintaxe === 'function')
                ? self.JusGovMarcaNormalizadorSintaxe
                : ((typeof window !== 'undefined' && typeof window.JusGovMarcaNormalizadorSintaxe === 'function') ? window.JusGovMarcaNormalizadorSintaxe : null);
            if (NormCls && typeof NormCls.normalizarLinhasParaCompilador === 'function') {
                linhas = NormCls.normalizarLinhasParaCompilador(linhas, dialetoHint).linhas;
            }
            const raizLista = [];
            const errosBloco = [];
            const registrarErroParser = (codigo, linhaNum, mensagem, trecho = '') => {
                errosBloco.push({ severidade: 'erro', fase: 'parser', codigo, linha: linhaNum, coluna: 1, mensagem, trecho: String(trecho || '').slice(0, 120) });
            };
            const pilha = [{ tipo: 'RAIZ', lista: raizLista, linhaAbertura: 0 }];
            const listaAtual = () => pilha[pilha.length - 1].lista;

            const extrairComentarioInline = (txtLinha) => {
                let emAspas = null;
                let esc = false;
                for (let k = 0; k < txtLinha.length - 1; k++) {
                    const ch = txtLinha[k];
                    if (esc) { esc = false; continue; }
                    if (ch === '\\') { esc = true; continue; }
                    if (emAspas) {
                        if (ch === emAspas) emAspas = null;
                        continue;
                    }
                    if (ch === '"' || ch === "'") { emAspas = ch; continue; }
                    if (ch === '/' && txtLinha[k + 1] === '/') {
                        if (k > 0 && txtLinha[k - 1] === ':') continue;
                        return { codigo: txtLinha.slice(0, k).trim(), comentario: txtLinha.slice(k + 2).trim() };
                    }
                }
                return { codigo: txtLinha, comentario: '' };
            };

            for (let i = 0; i < linhas.length; i++) {
                let raw = String(linhas[i] || '').trim();
                if (!raw) continue;

                if (raw.startsWith('/*')) {
                    const linhasBloco = [];
                    let linhaAtual = raw.slice(2);
                    const idxFimMesma = linhaAtual.indexOf('*/');
                    if (idxFimMesma >= 0) {
                        linhasBloco.push(linhaAtual.slice(0, idxFimMesma).trim());
                    } else {
                        if (linhaAtual.trim()) linhasBloco.push(linhaAtual.trim());
                        while (i + 1 < linhas.length) {
                            i++;
                            const prox = String(linhas[i] || '');
                            const idxF = prox.indexOf('*/');
                            if (idxF >= 0) {
                                const antesF = prox.slice(0, idxF).trim();
                                if (antesF) linhasBloco.push(antesF);
                                break;
                            }
                            linhasBloco.push(prox.replace(/^\s*\*\s?/, '').trimEnd());
                        }
                    }
                    listaAtual().push({ acao: 'COMMENT', modo: 'bloco', texto: linhasBloco.join('\n').trim() });
                    continue;
                }

                if (raw.startsWith('//') || raw.startsWith('#')) {
                    listaAtual().push({ acao: 'COMMENT', modo: 'linha', texto: raw.replace(/^(\/\/|#)\s*/, '') });
                    continue;
                }
                const { codigo: rawSemComent, comentario: comentarioInline } = extrairComentarioInline(raw);
                raw = rawSemComent;
                if (!raw) continue;
                const _listaAntesPasso = listaAtual();
                const _lenAntesPasso = _listaAntesPasso.length;
                const _anexarComent = () => {
                    if (comentarioInline && _listaAntesPasso.length > _lenAntesPasso) {
                        const ult = _listaAntesPasso[_listaAntesPasso.length - 1];
                        if (ult && typeof ult === 'object' && ult.acao !== 'COMMENT' && !ult.comentario) ult.comentario = comentarioInline;
                    }
                };
                if (/^begin;?$/i.test(raw)) continue;

                // Fechamento Pascal OO / Estruturado: END, END IF, END WHILE, END CASE, END;
                if (/^end(?:\s+(?:if|while|case|switch|for|try|region|block|group))?;?$/i.test(raw)) {
                    const fechadoEnd = pilha.length > 1 ? pilha.pop() : null;
                    if (fechadoEnd && fechadoEnd.tipo === 'CASE' && pilha.length > 1 && pilha[pilha.length - 1].tipo === 'SWITCH') {
                        pilha.pop();
                    } else if (fechadoEnd && fechadoEnd.tipo === 'LOCK_SCOPE' && fechadoEnd.releasePasso) {
                        listaAtual().push(fechadoEnd.releasePasso);
                    }
                    continue;
                }

                // Continuacao Pascal OO / JS sem chave anterior: ELSEIF / ELIF / ELSE IF / ELSE
                const mElifSolto = raw.match(/^(?:else\s*if|elif|sen[aã]o\s+se)\s*\(?(.+?)\)?(?:\s+(?:then|ent[aã]o))?\s*(?:\{|begin)?$/i);
                if (mElifSolto) {
                    const topo = pilha[pilha.length - 1];
                    if (topo && topo.noIf) {
                        const subIf = { acao: 'IF_CONDITION', fx: mElifSolto[1].trim(), condicao: { fx: mElifSolto[1].trim() }, entao: [], senao: [] };
                        topo.noIf.senao.push(subIf);
                        topo.noIf = subIf;
                        topo.lista = subIf.entao;
                    }
                    continue;
                }
                if (/^(?:else|sen[aã]o)\s*(?:\{|begin|:)?$/i.test(raw)) {
                    const topo = pilha[pilha.length - 1];
                    if (topo && topo.noIf) {
                        topo.lista = topo.noIf.senao;
                    } else if (topo && (topo.noSwitch || (pilha[pilha.length - 2] && pilha[pilha.length - 2].noSwitch))) {
                        const noSwE = topo.noSwitch || pilha[pilha.length - 2].noSwitch;
                        if (topo.tipo === 'CASE') pilha.pop();
                        const itemDef = { tipo: 'padrao', passos: [] };
                        noSwE.casos.push(itemDef);
                        pilha.push({ tipo: 'CASE', lista: itemDef.passos, noSwitch: noSwE, temChavePropria: raw.endsWith('{'), linhaAbertura: i + 1 });
                    }
                    continue;
                }

                // Fechamento de bloco com continuacao: } else if (...) { | } else { | } catch (e) { | } branch {
                if (raw.startsWith('}')) {
                    const restoFecha = raw.slice(1).trim();
                    /* Continuação de cadeia fallback { ... } or { ... } ou try { ... } fallback { ... } */
                    const mFbNext = restoFecha.match(/^(?:or|else|fallback|failback)\s*(?:\{|$)/i);
                    if (mFbNext) {
                        const topoFb = pilha[pilha.length - 1];
                        if (topoFb && topoFb.tipo === 'FALLBACK_BRANCH' && topoFb.noFb) {
                            pilha.pop();
                            const novoRamo = [];
                            topoFb.noFb.ramos.push(novoRamo);
                            pilha.push({ tipo: 'FALLBACK_BRANCH', lista: novoRamo, noFb: topoFb.noFb });
                            continue;
                        }
                        if (topoFb && topoFb.tipo === 'TRY' && topoFb.noTry && /^fallback|failback/i.test(restoFecha)) {
                            pilha.pop();
                            pilha.push({ tipo: 'CATCH', lista: topoFb.noTry.capturar, noTry: topoFb.noTry });
                            continue;
                        }
                    }
                    const mDoEnd = restoFecha.match(/^while\s*\((.+)\)(?:\s+max\s*=\s*(\d+))?;?$/i);
                    if (mDoEnd) {
                        const topoDo = pilha[pilha.length - 1];
                        if (topoDo && topoDo.tipo === 'DO_WHILE' && topoDo.noDo) {
                            topoDo.noDo.fx = mDoEnd[1].trim();
                            topoDo.noDo.condicao = { fx: mDoEnd[1].trim() };
                            if (mDoEnd[2]) topoDo.noDo.maxIteracoes = Number(mDoEnd[2]);
                            pilha.pop();
                            continue;
                        }
                    }
                    if (/^(?:else\s+if|sen[aã]o\s+se)\s*\((.+)\)\s*(?:ent[aã]o\s*)?\{?$/i.test(restoFecha)) {
                        const mElif = restoFecha.match(/^(?:else\s+if|sen[aã]o\s+se)\s*\((.+)\)\s*(?:ent[aã]o\s*)?\{?$/i);
                        const topo = pilha[pilha.length - 1];
                        if (topo && topo.noIf) {
                            const subIf = { acao: 'IF_CONDITION', fx: mElif[1].trim(), condicao: { fx: mElif[1].trim() }, entao: [], senao: [] };
                            topo.noIf.senao.push(subIf);
                            topo.noIf = subIf;
                            topo.lista = subIf.entao;
                        }
                        continue;
                    }
                    if (/^(?:else|sen[aã]o)\s*\{?$/i.test(restoFecha)) {
                        const topo = pilha[pilha.length - 1];
                        if (topo && topo.noIf) topo.lista = topo.noIf.senao;
                        continue;
                    }
                    if (/^catch\s*(?:\(\s*\$?([A-Za-z0-9_-]+)\s*\))?\s*\{?$/i.test(restoFecha)) {
                        const mCt = restoFecha.match(/^catch\s*(?:\(\s*\$?([A-Za-z0-9_-]+)\s*\))?\s*\{?$/i);
                        const topo = pilha[pilha.length - 1];
                        if (topo && topo.noTry) {
                            if (mCt[1]) topo.noTry.variavelErro = mCt[1];
                            topo.lista = topo.noTry.capturar;
                        }
                        continue;
                    }
                    if (pilha.length <= 1) {
                        registrarErroParser('CHAVE_FECHAMENTO_ORFA', i + 1, 'Chave "}" inesperada sem bloco aberto correspondente.', raw);
                        continue;
                    }
                    const fechado = pilha.pop();
                    if (fechado && fechado.tipo === 'LOCK_SCOPE' && fechado.releasePasso) {
                        listaAtual().push(fechado.releasePasso);
                    }
                    /* ADR-065 / BUG-162: Em JS/Marca `case ...:` nao abre `{` proprio; o `}` final fecha o CASE e tambem o SWITCH pai */
                    if (fechado && fechado.tipo === 'CASE' && !fechado.temChavePropria && pilha.length > 1 && pilha[pilha.length - 1].tipo === 'SWITCH') {
                        pilha.pop();
                    }
                    continue;
                }

                let desabilitado = false;
                if (/^(?:off|disable)\s+/i.test(raw)) {
                    desabilitado = true;
                    raw = raw.replace(/^(?:off|disable)\s+/i, '').trim();
                }

                // Blocos estruturados
                const mRegion = raw.match(/^region\s+["']([^"']+)["']\s*\{?$/i);
                if (mRegion) {
                    const no = { acao: 'REGION', nome: mRegion[1], passos: [] };
                    if (desabilitado) no.desabilitado = true;
                    if (comentarioInline) no.comentario = comentarioInline;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'REGION', lista: no.passos });
                    continue;
                }

                const mGroup = raw.match(/^(?:block|group)(?:\s+["']([^"']*)["'])?\s*\{?$/i);
                if (mGroup) {
                    const no = { acao: 'GROUP', nome: String(mGroup[1] || 'Bloco').trim(), passos: [] };
                    if (desabilitado) no.desabilitado = true;
                    if (comentarioInline) no.comentario = comentarioInline;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'GROUP', lista: no.passos });
                    continue;
                }

                const mLock = raw.match(/^with\s+lock\s*\(([^)]+)\)\s*\{?$/i);
                if (mLock) {
                    const { pos, kw } = parsearChamadaJg(mLock[1]);
                    const varLock = String(pos[0] || kw.variavel || '').replace(/^\$\{|\}$|^\$/g, '');
                    const escopoLock = varLock.startsWith('g_') || kw.escopo === 'global' ? 'global' : 'interno';
                    const modoLock = String(pos[1] || kw.modo || kw.tipoAcesso || 'exclusive');
                    const acq = { acao: 'SEMAPHORE_ACQUIRE', escopo: escopoLock, variavel: varLock, tipoAcesso: modoLock };
                    const rel = { acao: 'SEMAPHORE_RELEASE', escopo: escopoLock, variavel: varLock };
                    if (desabilitado) { acq.desabilitado = true; rel.desabilitado = true; }
                    listaAtual().push(acq);
                    pilha.push({ tipo: 'LOCK_SCOPE', lista: listaAtual(), releasePasso: rel });
                    continue;
                }

                const mIf = raw.match(/^(?:if\s*\((.+)\)\s*(?:then)?|if\s+(.+?)\s+then|se\s+\(?(.+?)\)?\s+ent[aã]o)\s*(?:\{|begin)?$/i);
                if (mIf) {
                    const condTxt = String(mIf[1] || mIf[2] || mIf[3] || '').trim();
                    let no;
                    const mWebObj = condTxt.match(/^(!)?\s*(?:web\.exists\s*\(\s*(?:@_?|obj\.)?([A-Za-z0-9_\[\].ºª-]+)\s*\)|@_?([A-Za-z0-9_\[\].ºª-]+)\.exists)$/i);
                    if (mWebObj) no = { acao: 'IF_CONDITION', condicao: { operador: mWebObj[1] ? 'naoExisteElemento' : 'existeElemento', objeto: mWebObj[2] || mWebObj[3] }, entao: [], senao: [] };
                    else no = { acao: 'IF_CONDITION', fx: condTxt, condicao: { fx: condTxt }, entao: [], senao: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);                    pilha.push({ tipo: 'IF', lista: no.entao, noIf: no });
                    continue;
                }

                const mSw = raw.match(/^(?:switch\s*\((.+)\)|case\s+\(?(.+?)\)?\s+of)\s*(?:\{|begin)?$/i);
                if (mSw) {
                    const exprSw = limparLiteralOuRef(mSw[1] || mSw[2]);
                    const no = { acao: 'SWITCH', expressao: String(exprSw), casos: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'SWITCH', lista: [], noSwitch: no, linhaAbertura: i + 1 });
                    continue;
                }

                const mCase = raw.match(/^(?:(?:case|when)\s+(?:(==|~|\^)\s*)?["']([^"']*)["']|(?:case|when)\s+(contains|startsWith|isEmpty)\s*\(([^)]*)\)|default)\s*:\s*\{?$/i);
                if (mCase) {
                    const topo = pilha[pilha.length - 1];
                    const noSw = topo && (topo.noSwitch || (pilha[pilha.length - 2] && pilha[pilha.length - 2].noSwitch));
                    if (noSw) {
                        if (topo.tipo === 'CASE') pilha.pop();
                        const ehDefault = raw.toLowerCase().startsWith('default');
                        let itemCaso;
                        if (ehDefault) {
                            itemCaso = { tipo: 'padrao', passos: [] };
                        } else if (mCase[3]) {
                            const fnC = mCase[3].toLowerCase();
                            const pC = mCase[4] ? parsearChamadaJg(mCase[4]) : { pos: [], kw: {} };
                            const opC = fnC === 'contains' ? 'contem' : (fnC === 'startswith' ? 'comecacom' : 'vazio');
                            itemCaso = { tipo: opC, valor: pC.pos[0] || '', passos: [] };
                        } else {
                            const opC = mCase[1] === '~' ? 'contem' : (mCase[1] === '^' ? 'comecacom' : 'igual');
                            itemCaso = { tipo: opC, valor: mCase[2], passos: [] };
                        }
                        noSw.casos.push(itemCaso);
                        pilha.push({ tipo: 'CASE', lista: itemCaso.passos, noSwitch: noSw, temChavePropria: raw.endsWith('{'), linhaAbertura: i + 1 });
                    }
                    continue;
                }

                if (/^code(?:\s*\(\s*["']?([^"')]+)["']?\s*\))?\s*\{$/i.test(raw)) {
                    const mCd = raw.match(/^code(?:\s*\(\s*["']?([^"')]+)["']?\s*\))?\s*\{$/i);
                    const linhasCode = [];
                    let profCd = 1;
                    while (i + 1 < linhas.length && profCd > 0) {
                        i++;
                        const lCd = String(linhas[i] || '');
                        const tCd = lCd.trim();
                        profCd += (tCd.match(/\{/g) || []).length - (tCd.match(/\}/g) || []).length;
                        if (profCd <= 0) break;
                        linhasCode.push(lCd);
                    }
                    const noCd = { acao: 'CODE_BLOCK', linguagem: (mCd && mCd[1]) ? mCd[1].trim() : 'ts', codigo: linhasCode.join('\n') };
                    if (desabilitado) noCd.desabilitado = true;
                    if (comentarioInline) noCd.comentario = comentarioInline;
                    listaAtual().push(noCd);
                    continue;
                }
                /* ADR-024: Bloco estruturado em cadeia `fallback { ... } or { ... }` (também aceita `failback`) */
                const mFbAbre = raw.match(/^(?:fallback|failback)(?:\s*\(([^)]*)\))?\s*\{$/i);
                if (mFbAbre) {
                    const pFb = mFbAbre[1] ? parsearChamadaJg(mFbAbre[1]) : { pos: [], kw: {} };
                    const noFb = { acao: 'FALLBACK_CHAIN', politica: String(pFb.kw.politica || pFb.kw.on || pFb.pos[0] || 'erro_ou_vazio'), ramos: [[]], variavelDestino: '' };
                    if (desabilitado) noFb.desabilitado = true;
                    if (comentarioInline) noFb.comentario = comentarioInline;
                    listaAtual().push(noFb);
                    pilha.push({ tipo: 'FALLBACK_BRANCH', lista: noFb.ramos[0], noFb });
                    continue;
                }

                /* ADR-024: Qualquer instrução seguida de bloco multi-linha `instrucao fallback { ... }` */
                const mInstFbBloco = raw.match(/^(.+?)\s+(?:fallback|failback)\s*\{$/i);
                if (mInstFbBloco) {
                    const passoBase = this._compilarInstrucaoLinhaJg(mInstFbBloco[1].trim());
                    if (passoBase) {
                        const passosFb = [];
                        passoBase.fallback = { tipo: 'bloco', passos: passosFb };
                        if (desabilitado) passoBase.desabilitado = true;
                        if (comentarioInline) passoBase.comentario = comentarioInline;
                        listaAtual().push(passoBase);
                        pilha.push({ tipo: 'INLINE_FALLBACK_BLOCO', lista: passosFb });
                        continue;
                    }
                }

                if (/^do\s*\{$/i.test(raw)) {
                    const noDo = { acao: 'LOOP_DO_WHILE', fx: 'false', condicao: { fx: 'false' }, maxIteracoes: 100, passos: [] };
                    if (desabilitado) noDo.desabilitado = true;
                    if (comentarioInline) noDo.comentario = comentarioInline;
                    listaAtual().push(noDo);
                    pilha.push({ tipo: 'DO_WHILE', lista: noDo.passos, noDo });
                    continue;
                }
                const mWhile = raw.match(/^(?:while\s*\((.+)\)(?:\s+do)?|while\s+(.+?)\s+do)(?:\s+max\s*=\s*(\d+))?\s*(?:\{|begin)?$/i);
                if (mWhile) {
                    const condWh = String(mWhile[1] || mWhile[2] || '').trim();
                    const no = { acao: 'LOOP_WHILE', fx: condWh, condicao: { fx: condWh }, maxIteracoes: Number(mWhile[3]) || 100, passos: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'LOOP', lista: no.passos });
                    continue;
                }

                const mLoopLab = raw.match(/^loop\s+([A-Za-z0-9_]+)\s*\{?$/i);
                if (mLoopLab) {
                    const no = { acao: 'LOOP_WHILE', label: mLoopLab[1], fx: 'true', condicao: { fx: 'true' }, maxIteracoes: 500, passos: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'LOOP', lista: no.passos });
                    continue;
                }

                const mRetry = raw.match(/^retry\s*\(([^)]*)\)\s*\{?$/i);
                if (mRetry) {
                    const pR = parsearChamadaJg(mRetry[1]);
                    const no = { acao: 'RETRY_BLOCK', vezes: Number(pR.kw.times || pR.kw.vezes || pR.pos[0]) || 3, esperaMs: Number(pR.kw.waitMs || pR.kw.esperaMs || pR.pos[1]) || 1000, backoff: String(pR.kw.backoff || 'linear'), maxEsperaMs: Number(pR.kw.maxWaitMs || pR.kw.maxEsperaMs) || 5000, passos: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'LOOP', lista: no.passos });
                    continue;
                }

                const mTabOn = raw.match(/^tab\.on\s*\(([^)]+)\)\s*\{?$/i);
                if (mTabOn) {
                    const no = { acao: 'TAB_SCOPE', tabRef: mTabOn[1].trim().replace(/^this\./, ''), passos: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'LOOP', lista: no.passos });
                    continue;
                }

                const mOnce = raw.match(/^oncePerKey\s*\(([^)]+)\)\s*\{?$/i);
                if (mOnce) {
                    const no = { acao: 'ONCE_PER_KEY', chave: limparLiteralOuRef(mOnce[1].trim()), passos: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'LOOP', lista: no.passos });
                    continue;
                }

                const mForEach = raw.match(/^for\s*\(\s*(?:(?:var|let|const)\s+)?\$?([A-Za-z0-9_-]+)\s+(?:of|in)\s+(.+?)\s*\)\s*\{?$/i);
                if (mForEach) {
                    const alvoL = mForEach[2].trim();
                    const ehSimples = /^(?:\$|(?:this\.))?[A-Za-z0-9_-]+$/.test(alvoL);
                    const no = ehSimples
                        ? { acao: 'LOOP_FOREACH', variavelItem: mForEach[1], variavelLista: alvoL.replace(/^(?:\$|this\.)/i, ''), passos: [] }
                        : { acao: 'LOOP_FOREACH', variavelItem: mForEach[1], expressaoLista: alvoL, passos: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'LOOP', lista: no.passos });
                    continue;
                }

                const mForRange = raw.match(/^for\s*\(\s*\$?([A-Za-z0-9_-]+)\s*=\s*([^\s.]+)\.\.([^\s)]+)\s*\)\s*\{?$/i);
                if (mForRange) {
                    const no = { acao: 'LOOP_RANGE', variavelIndice: mForRange[1], de: mForRange[2], ate: mForRange[3], passo: 1, passos: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'LOOP', lista: no.passos });
                    continue;
                }

                const mTry = raw.match(/^try(?:\s+["']([^"']+)["'])?(?:\s+onError\s*=\s*["']?([a-z]+)["']?)?\s*\{?$/i);
                if (mTry) {
                    const no = { acao: 'ERROR_BLOCK', nome: mTry[1] || 'Bloco', modoErro: mTry[2] || 'continue', variavelErro: 'v_LastError', tentar: [], capturar: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'TRY', lista: no.tentar, noTry: no });
                    continue;
                }

                const mPar = raw.match(/^parallel(?:\s*\(([^)]*)\))?\s*\{?$/i);
                if (mPar) {
                    const p = mPar[1] ? parsearChamadaJg(mPar[1]) : { pos: [], kw: {} };
                    const no = { acao: 'PARALLEL', modo: p.kw.mode || p.kw.modo || p.pos[0] || 'allSettled', timeoutRamoMs: Number(p.kw.timeoutMs) || 20000, ramos: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'PARALLEL', lista: [], noParallel: no });
                    continue;
                }

                const mBranch = raw.match(/^branch\s*\{?$/i);
                if (mBranch) {
                    const topo = pilha[pilha.length - 1];
                    const noPar = topo && (topo.noParallel || (pilha[pilha.length - 2] && pilha[pilha.length - 2].noParallel));
                    if (noPar) {
                        const ramo = [];
                        noPar.ramos.push(ramo);
                        pilha.push({ tipo: 'BRANCH', lista: ramo, noParallel: noPar });
                    }
                    continue;
                }

                // Instrucoes de linha unica (com opcional "let x = ..." ou "this.x = ...")
                let passo = null;
                try {
                    passo = this._compilarInstrucaoLinhaJg(raw);
                } catch (errLn) {
                    registrarErroParser('EXCECAO_LINHA_PARSER', i + 1, `Erro ao interpretar linha ${i + 1}: ${String((errLn && errLn.message) || errLn)}`, raw);
                    passo = { acao: 'PARSER_ERROR', linha: i + 1, codigoBruto: raw, motivo: String((errLn && errLn.message) || errLn) };
                }
                if (passo) {
                    if (passo.__passosEncadeados && Array.isArray(passo.__passosEncadeados)) {
                        passo.__passosEncadeados.forEach((pCh) => {
                            if (!pCh) return;
                            if (desabilitado) pCh.desabilitado = true;
                            listaAtual().push(pCh);
                        });
                    } else {
                        if (desabilitado) passo.desabilitado = true;
                        if (passo.acao === 'PARSER_ERROR') {
                            registrarErroParser('LINHA_NAO_RECONHECIDA', i + 1, passo.motivo || `Instrução não reconhecida pelo parser na linha ${i + 1}.`, raw);
                        }
                        listaAtual().push(passo);
                    }
                } else {
                    const msgUnk = `Linha ${i + 1} não reconhecida pelo parser: "${raw.slice(0, 80)}"`;
                    registrarErroParser('LINHA_NAO_RECONHECIDA', i + 1, msgUnk, raw);
                    listaAtual().push({ acao: 'PARSER_ERROR', linha: i + 1, codigoBruto: raw, motivo: msgUnk });
                }
            }
            if (pilha.length > 1) {
                for (let pk = 1; pk < pilha.length; pk++) {
                    const blAb = pilha[pk];
                    registrarErroParser('BLOCO_NAO_FECHADO', blAb.linhaAbertura || linhas.length, `Bloco "${blAb.tipo}" aberto sem fechamento "}" correspondente.`);
                }
            }
            if (errosBloco.length > 0) {
                try { Object.defineProperty(raizLista, '__errosParser', { value: errosBloco, enumerable: false, configurable: true }); } catch (_) { raizLista.__errosParser = errosBloco; }
            }
            this.ultimosErrosParser = errosBloco.slice();
            return raizLista;
        }

        _dividirClausulasFallbackForaStrings(linha) {
            const s = String(linha || '');
            const partes = [];
            let buf = '';
            let aspa = null, esc = false, profPar = 0, profCol = 0, profChv = 0;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (aspa) {
                    buf += c;
                    if (esc) { esc = false; continue; }
                    if (c === '\\') { esc = true; continue; }
                    if (c === aspa) aspa = null;
                    continue;
                }
                if (c === '"' || c === "'" || c === '`') { aspa = c; buf += c; continue; }
                if (c === '(') { profPar++; buf += c; continue; }
                if (c === ')') { profPar = Math.max(0, profPar - 1); buf += c; continue; }
                if (c === '[') { profCol++; buf += c; continue; }
                if (c === ']') { profCol = Math.max(0, profCol - 1); buf += c; continue; }
                if (c === '{') { profChv++; buf += c; continue; }
                if (c === '}') { profChv = Math.max(0, profChv - 1); buf += c; continue; }

                if (profPar === 0 && profCol === 0 && profChv === 0 && /\s/.test(c)) {
                    const resto = s.slice(i);
                    const mKw = resto.match(/^\s+(?:fallback|failback)\s+/i);
                    if (mKw) {
                        partes.push(buf.trim());
                        buf = '';
                        i += mKw[0].length - 1;
                        continue;
                    }
                }
                buf += c;
            }
            if (buf.trim()) partes.push(buf.trim());
            return partes;
        }

        _compilarClausulaFallbackSpec(txtRaw) {
            const t = String(txtRaw || '').replace(/;\s*$/, '').replace(/^await\s+/i, '').trim();
            if (!t) return { tipo: 'valor', valor: null };
            const tLow = t.toLowerCase();
            if (tLow === 'null' || tLow === 'nulo') return { tipo: 'valor', valor: null };
            if (tLow === 'undefined') return { tipo: 'valor', valor: undefined };
            if (tLow === 'true') return { tipo: 'valor', valor: true };
            if (tLow === 'false') return { tipo: 'valor', valor: false };
            if (/^-?\d+(?:\.\d+)?$/.test(t)) return { tipo: 'valor', valor: Number(t) };
            if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
                return { tipo: 'valor', valor: t.slice(1, -1) };
            }
            /* ADR-065: Literais JSON de lista/objeto vazio ou constante (ex.: fallback [] ou fallback {}) */
            if ((t.startsWith('[') && t.endsWith(']')) || t === '{}') {
                try { return { tipo: 'valor', valor: JSON.parse(t) }; } catch (_) { return { tipo: 'expressao', expressao: t }; }
            }
            /* ADR-065: Referência direta de variável ($var ou identificador simples) -> expressão sem acionar PARSER_ERROR */
            if (/^(?:\$\$_?|\$_?|&_)[A-Za-z_][A-Za-z0-9_-]*$/.test(t) || /^[A-Za-z_][A-Za-z0-9_]*$/.test(t)) {
                return { tipo: 'expressao', expressao: t };
            }
            /* Bloco inline `{ cmd1; cmd2; }` */
            if (t.startsWith('{') && t.endsWith('}')) {
                const corpo = t.slice(1, -1).trim();
                const comandos = corpo ? corpo.split(';').map((x) => x.trim()).filter(Boolean) : [];
                const passosBloco = comandos.map((c) => this._compilarInstrucaoLinhaJg(c)).filter(Boolean);
                return { tipo: 'bloco', passos: passosBloco };
            }
            /* Chamada de função, instrução completa ou expressão (jamais empacota PARSER_ERROR como passo!) */
            const passoFb = this._compilarInstrucaoLinhaJg(t);
            if (passoFb && passoFb.acao && !['SET_VAR', 'EVAL_EXPRESSION', 'PARSER_ERROR'].includes(passoFb.acao)) {
                return { tipo: 'passo', passo: passoFb };
            }
            return { tipo: 'expressao', expressao: t };
        }

        _compilarInstrucaoLinhaJg(raw) {
            /* ADR-024: Suporte universal a cláusulas inline encadeadas `instrucao fallback ramo1 fallback ramo2` (aceita fallback e failback) */
            const partesFb = this._dividirClausulasFallbackForaStrings(raw);
            if (partesFb.length > 1) {
                const passoPrim = this._compilarInstrucaoLinhaJg(partesFb[0]);
                if (passoPrim) {
                    const specs = partesFb.slice(1).map((p) => this._compilarClausulaFallbackSpec(p));
                    passoPrim.fallback = specs.length === 1 ? specs[0] : { tipo: 'cadeia', itens: specs };
                    return passoPrim;
                }
            }

            /* ADR-019: Linguagem 100% case-insensitive e flexível (com ou sem parênteses, espaços opcionais antes de (), CALL func / CALL Func ()) */
            if (/^break(?:\s+[A-Za-z0-9_]+)?;?$/i.test(raw)) return { acao: 'BREAK' };
            if (/^continue(?:\s+[A-Za-z0-9_]+)?;?$/i.test(raw)) return { acao: 'CONTINUE' };
            if (/^(?:this\.)?checkStop(?:\s*\(\s*\))?;?$/i.test(raw)) return { acao: 'IF_STOP_REQUESTED' };
            const mThrow = raw.match(/^throw\s+(.+?);?$/i);
            if (mThrow) return { acao: 'THROW_ERROR', mensagem: limparLiteralOuRef(mThrow[1].trim()) };
            const mRet = raw.match(/^return(?:\s+(.+))?;?$/i);
            if (mRet) return { acao: 'RETURN', valor: mRet[1] ? limparLiteralOuRef(mRet[1]) : undefined };
            const mStop = raw.match(/^(?:this\.)?(?:stop|exit)(?:\s*\((.*)\)|\s+(.+))?;?$/i);
            if (mStop) {
                const argStop = mStop[1] !== undefined ? mStop[1] : (mStop[2] || '');
                const p = argStop ? parsearChamadaJg(argStop) : { pos: [], kw: {} };
                return { acao: 'STOP_FLOW', mensagem: p.pos[1] || p.pos[0] || p.kw.mensagem || 'Fluxo encerrado' };
            }
            /* Comandos rápidos sem parênteses: status "texto" | wait 300 */
            const mStatusBare = raw.match(/^(?:this\.)?status\s+(?!\()(.+?);?$/i);
            if (mStatusBare) return { acao: 'SET_STATUS', substatus: limparLiteralOuRef(mStatusBare[1].trim()) };
            const mWaitBare = raw.match(/^(?:this\.)?(?:wait|waitMs|aguardar|aguardarMs|sleep)\s+(?!\()(.+?);?$/i);
            if (mWaitBare) { const msRaw = mWaitBare[1].trim(); const nMs = Number(msRaw); return { acao: 'WAIT_MS', ms: Number.isFinite(nMs) ? nMs : msRaw }; }

            // Incremento/Decremento: this.x += 1 ou x -= 1
            const mIncDec = raw.match(/^(?:\$\$_?|\$_?|(?:this\.))?([A-Za-z0-9_-]+)\s*(\+=|-=)\s*(.+);?$/i);
            if (mIncDec) {
                return { acao: mIncDec[2] === '+=' ? 'VAR_INC' : 'VAR_DEC', variavel: mIncDec[1], valor: limparLiteralOuRef(mIncDec[3]) };
            }

            // Sintaxe natural PT/EN de associacao Variavel <-> Objeto DOM/Eventos
            const mNatBind = raw.match(/^(?:vari[aá]vel|var|bind)\s+(?:this\.)?([A-Za-z0-9_]+)\s+(?:recebe|<-|:=)\s+(?:(texto|text|n[uú]mero|numero|number|valor|value|existe|exists|quantidade|count|t[ií]tulo|titulo|title)\s+(?:do\s+item|de|do\s+objeto|da\s+p[aá]gina)?\s*)?(.+?)(?:\s+(?:em|on|ao)\s+([A-Za-z0-9_,]+))?;?$/i);
            if (mNatBind) {
                const propMapa = { texto: 'Text', text: 'Text', numero: 'number', 'número': 'number', number: 'number', valor: 'value', value: 'value', existe: 'exists', exists: 'exists', quantidade: 'count', count: 'count', titulo: 'pagetitle', 'título': 'pagetitle', title: 'pagetitle' };
                const propBruta = String(mNatBind[2] || 'texto').toLowerCase();
                const alvoLimpo = limparLiteralOuRef(mNatBind[3].trim());
                return { acao: 'BIND_VAR_DOM', variavel: mNatBind[1], objeto: propMapa[propBruta] === 'pagetitle' ? '__page__' : alvoLimpo, propriedade: propMapa[propBruta] || 'Text', eventos: mNatBind[4] || 'auto' };
            }
            const mNatClick = raw.match(/^(?:click|clicar(?:\s+em)?)\s+(?!\()(.+?);?$/i);
            if (mNatClick) {
                return { acao: 'CLICK', objeto: limparLiteralOuRef(mNatClick[1].trim()) };
            }

            // Suporte a ++, --, inc(var), dec(var) e operadores compostos (+=, -=, *=, /=)
            let varDest = '';
            let exprDir = raw.replace(/;$/, '').trim();
            const mIncDecPos = exprDir.match(/^(?:\$\$_?|\$_?|(?:this\.))?([A-Za-z_][A-Za-z0-9_-]*)\s*(\+\+|--)$/i);
            if (mIncDecPos) {
                const nmV = mIncDecPos[1];
                return { acao: 'EVAL_EXPRESSION', variavel: nmV, expressao: `${nmV} ${mIncDecPos[2] === '++' ? '+' : '-'} 1` };
            }
            const mIncDecFn = exprDir.match(/^(inc|dec)\(\s*(?:this\.)?([A-Za-z_][A-Za-z0-9_-]*)(?:\s*,\s*(.+))?\s*\)$/i);
            if (mIncDecFn) {
                const nmV = mIncDecFn[2];
                const opS = mIncDecFn[1].toLowerCase() === 'inc' ? '+' : '-';
                const passoD = mIncDecFn[3] ? mIncDecFn[3].trim() : '1';
                return { acao: 'EVAL_EXPRESSION', variavel: nmV, expressao: `${nmV} ${opS} (${passoD})` };
            }
            const mCompAtrib = exprDir.match(/^(?:\$\$_?|\$_?|(?:this\.))?([A-Za-z_][A-Za-z0-9_-]*)\s*([+\-*/])=\s*(.+)$/i);
            if (mCompAtrib) {
                const nmV = mCompAtrib[1];
                return { acao: 'EVAL_EXPRESSION', variavel: nmV, expressao: `${nmV} ${mCompAtrib[2]} (${mCompAtrib[3].trim()})` };
            }
            // Captura opcional de destino: let x = chamada(...) ou this.x = chamada(...)
            const mAtrib = exprDir.match(/^(?:(?:let|const|set|var)\s+)?(?:\$\$_?|\$_?|&_?|(?:this\.))?((?:(?:global|ctx|contexto|local)\.)?[A-Za-z0-9_-]+)\s*:?=(?!=)\s*(.+)$/i);
            if (mAtrib) {
                varDest = mAtrib[1];
                exprDir = mAtrib[2].trim();
            }

            // Chamadas de metodos OO/Web/Tab/Dialog/Clipboard/Regex/Table/List/Global
            /* Suporta prefixo CALL opcional antes de qualquer chamada (ex.: CALL Func (), CALL Func(a, b), CALL this.Func ()) */
            const mCallPrefComArgs = exprDir.match(/^call\s+(?:this\.)?([A-Za-z0-9_.:-]+)\s*\((.*)\)$/i);
            if (mCallPrefComArgs) {
                const { pos: posC, kw: kwC } = parsearChamadaJg(mCallPrefComArgs[2]);
                const argsObjC = Object.assign({}, kwC);
                if (posC.length > 0) argsObjC.__argsPosicionais = posC;
                return { acao: 'CALL_SUBFLOW', subfluxo: mCallPrefComArgs[1], argumentos: Object.keys(argsObjC).length > 0 ? argsObjC : undefined, variavelDestino: varDest || undefined, execucaoParalela: kwC.paralelo === true };
            }
            /* ADR-021: Valida parênteses balanceados para impedir que `Z() = H()` ou `Z() === H()` seja confundido com uma única chamada */
            const _ehChamadaUnicaBalanceada = (txt) => {
                const idxAb = txt.indexOf('(');
                if (idxAb < 0 || !txt.endsWith(')')) return false;
                let prof = 0, aspa = null, esc = false;
                for (let k = idxAb; k < txt.length; k++) {
                    const ch = txt[k];
                    if (aspa) { if (esc) { esc = false; continue; } if (ch === '\\') { esc = true; continue; } if (ch === aspa) aspa = null; continue; }
                    if (ch === '"' || ch === "'" || ch === '`') { aspa = ch; continue; }
                    if (ch === '(') prof++;
                    else if (ch === ')') { prof--; if (prof === 0 && k < txt.length - 1) return false; }
                }
                return prof === 0;
            };
            /* ADR-110: Ternário de comando ($ativo ? :clicar() : :ignorar(), ($x > 10 ? >cmd1() : >cmd2()), $ok ? \cmd1() : \cmd2(), ^cmd(), &cmd()) -> IF_CONDITION */
            const tentarParseTernarioComando = (txtOrig) => {
                let sT = String(txtOrig || '').trim();
                while (sT.startsWith('(') && sT.endsWith(')')) {
                    let pB = 0, okWrap = true, qW = null, escW = false;
                    for (let k = 0; k < sT.length; k++) {
                        const cW = sT[k];
                        if (qW) { if (escW) { escW = false; continue; } if (cW === '\\') { escW = true; continue; } if (cW === qW) qW = null; continue; }
                        if (cW === '"' || cW === "'" || cW === '`') { qW = cW; continue; }
                        if (cW === '(') pB++;
                        else if (cW === ')') { pB--; if (pB === 0 && k < sT.length - 1) { okWrap = false; break; } }
                    }
                    if (!okWrap) break;
                    sT = sT.slice(1, -1).trim();
                }
                if (sT.indexOf('?') === -1 || sT.indexOf(':') === -1) return null;
                let idxQ = -1, idxCol = -1, prof = 0, depthQ = 0, qS = null, escS = false;
                for (let k = 0; k < sT.length; k++) {
                    const cS = sT[k];
                    if (qS) { if (escS) { escS = false; continue; } if (cS === '\\') { escS = true; continue; } if (cS === qS) qS = null; continue; }
                    if (cS === '"' || cS === "'" || cS === '`') { qS = cS; continue; }
                    if (cS === '(' || cS === '[' || cS === '{') { prof++; continue; }
                    if (cS === ')' || cS === ']' || cS === '}') { prof = Math.max(0, prof - 1); continue; }
                    if (prof !== 0) continue;
                    if (cS === '?' && sT[k + 1] !== '?' && sT[k + 1] !== '.' && sT[k + 1] !== ':') {
                        if (idxQ < 0) idxQ = k;
                        else depthQ++;
                    } else if (cS === ':' && idxQ >= 0) {
                        const antesC = sT.slice(idxQ + 1, k).trim();
                        if (!antesC) continue;
                        if (depthQ === 0) { idxCol = k; break; }
                        depthQ--;
                    }
                }
                if (idxQ <= 0 || idxCol <= idxQ) return null;
                const condStr = sT.slice(0, idxQ).trim();
                const entBruto = sT.slice(idxQ + 1, idxCol).trim();
                const senBruto = sT.slice(idxCol + 1).trim();
                const ehCmdRamo = (r) => /^(?:[:>\\^&]\s*)?(?:await\s+)?(?:[@#%$]?[A-Za-z_][A-Za-z0-9_.:@#%$\[\]-]*\s*\()/.test(r);
                const temPrefRamo = (r) => /^[:>\\^&]\s*[@#%$A-Za-z_]/.test(r);
                if (!(temPrefRamo(entBruto) || temPrefRamo(senBruto) || (ehCmdRamo(entBruto) && ehCmdRamo(senBruto) && !varDest))) return null;
                const compRamo = (r) => {
                    const limpoR = r.replace(/^[:>\\^&]\s*/, '').trim();
                    const pR = this._compilarInstrucaoLinhaJg(varDest ? `${varDest} = ${limpoR}` : limpoR);
                    if (!pR) return [];
                    return pR.__passosEncadeados ? pR.__passosEncadeados : [pR];
                };
                return { acao: 'IF_CONDITION', fx: condStr, condicao: { fx: condStr }, entao: compRamo(entBruto), senao: compRamo(senBruto) };
            };
            const passoTernCmd = tentarParseTernarioComando(exprDir);
            if (passoTernCmd) return passoTernCmd;

            /* ADR-108 / ARQ-130: Comandos encadeados (@_botao.esperar(3000).clicar(), #_Tela.@_botao.wait(2000).click()) */
            if (!_ehChamadaUnicaBalanceada(exprDir) && exprDir.endsWith(')') && exprDir.includes(').')) {
                const dividirCadeiaChamadas = (txt) => {
                    const mBase = txt.match(/^([@#$%]?[A-Za-z0-9_.:@#$%\[\]-]+?)\.([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
                    if (!mBase) return null;
                    const receptor = mBase[1], passosStr = [];
                    let posC = receptor.length;
                    while (posC < txt.length) {
                        if (txt[posC] !== '.') return null;
                        posC++;
                        const mMet = txt.slice(posC).match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
                        if (!mMet) return null;
                        const idxAbM = posC + mMet[0].length - 1;
                        let prof = 0, aspa = null, esc = false, idxFimM = -1;
                        for (let k = idxAbM; k < txt.length; k++) {
                            const ch = txt[k];
                            if (aspa) { if (esc) { esc = false; continue; } if (ch === '\\') { esc = true; continue; } if (ch === aspa) aspa = null; continue; }
                            if (ch === '"' || ch === "'" || ch === '`') { aspa = ch; continue; }
                            if (ch === '(') prof++;
                            else if (ch === ')') { prof--; if (prof === 0) { idxFimM = k; break; } }
                        }
                        if (idxFimM < 0) return null;
                        passosStr.push({ metodo: mMet[1], args: txt.slice(idxAbM + 1, idxFimM) });
                        posC = idxFimM + 1;
                        while (posC < txt.length && /\s/.test(txt[posC])) posC++;
                    }
                    return passosStr.length >= 2 ? { receptor, passosStr } : null;
                };
                const cadeia = dividirCadeiaChamadas(exprDir);
                if (cadeia) {
                    const listaEnc = [];
                    cadeia.passosStr.forEach((stC, idxC) => {
                        const ehUlt = idxC === cadeia.passosStr.length - 1;
                        const pItem = this._compilarInstrucaoLinhaJg(`${ehUlt && varDest ? (varDest + ' = ') : ''}${cadeia.receptor}.${stC.metodo}(${stC.args})`);
                        if (pItem && pItem.acao !== 'PARSER_ERROR') listaEnc.push(pItem);
                    });
                    if (listaEnc.length === cadeia.passosStr.length) return { __passosEncadeados: listaEnc };
                }
            }

            const exprSemPrefCmd = exprDir.replace(/^[:>\\^&]\s*(?=[@#%$A-Za-z_][A-Za-z0-9_.:@#%$\[\]-]*\s*\()/, '');
            const mCall = _ehChamadaUnicaBalanceada(exprSemPrefCmd) ? exprSemPrefCmd.match(/^([@#$%]?[A-Za-z0-9_.:@#$%\[\]-]+)\s*\((.*)\)$/) : null;
            if (mCall) {
                const fn = mCall[1];
                const fnLow = fn.toLowerCase();
                const { pos, kw } = parsearChamadaJg(mCall[2]);

                if (fnLow === 'msgbox' || fnLow === 'alert') return { acao: 'MSGBOX', mensagem: pos[0] !== undefined ? pos[0] : (kw.mensagem ?? kw.texto ?? ''), variavelDestino: varDest || kw.dest || undefined, confirmar: Boolean(varDest || kw.confirmar) };
                if (fnLow === 'dispararevento' || fnLow === 'event.trigger' || fnLow === 'evento') return { acao: 'CALL_EVENT', evento: pos[0] || kw.evento || kw.event || '', variavelDestino: varDest || kw.dest || undefined };
                if ((fnLow === 'clicar' || fnLow === 'click') && (pos[0] || kw.objeto || kw.target)) return { acao: 'CLICK', objeto: String(pos[0] || kw.objeto || kw.target).replace(/^@_?|^obj\./i, ''), variavelResultado: varDest || kw.dest || kw.destino };
                if ((fnLow === 'preencher' || fnLow === 'fill') && (pos[0] || kw.objeto || kw.target)) return { acao: 'POPULATE_TEXT', objeto: String(pos[0] || kw.objeto || kw.target).replace(/^@_?|^obj\./i, ''), texto: pos[1] !== undefined ? pos[1] : (kw.text ?? kw.texto ?? '') };
                if ((fnLow === 'marcar' || fnLow === 'check') && (pos[0] || kw.objeto || kw.target)) return { acao: 'CLICK_IF_UNCHECKED', objeto: String(pos[0] || kw.objeto || kw.target).replace(/^@_?|^obj\./i, ''), variavelResultado: varDest || kw.dest || kw.destino };
                if ((fnLow === 'ler' || fnLow === 'read') && (pos[0] || kw.objeto || kw.target)) return { acao: 'GET_ELEMENT_DETAIL', objeto: String(pos[0] || kw.objeto || kw.target).replace(/^@_?|^obj\./i, ''), atributo: pos[1] || kw.attr || 'Own Text', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'hover' && (pos[0] || kw.objeto || kw.target)) return { acao: 'HOVER_ELEMENT', objeto: String(pos[0] || kw.objeto || kw.target).replace(/^@_?|^obj\./i, '') };
                if (/\.(?:click|clicar)$/i.test(fn) && fnLow !== 'web.click') {
                    const segsClk = fn.replace(/\.(?:click|clicar)$/i, '').split('.');
                    const ultAlvoClk = (segsClk[segsClk.length - 1] || '').replace(/^@_?|^obj\./i, '');
                    return { acao: 'CLICK', objeto: ultAlvoClk, variavelResultado: varDest || kw.dest || kw.destino };
                }
                if (fnLow === 'status') return { acao: 'SET_STATUS', substatus: pos[0] || kw.substatus || '', status: kw.status };
                /* ADR-021: Espera obrigatória em milissegundos (aceita número literal ou variável/expressão $ms) */
                if (fnLow === 'wait' || fnLow === 'waitms' || fnLow === 'aguardar' || fnLow === 'aguardarms' || fnLow === 'sleep') {
                    const msBruto = pos[0] !== undefined ? pos[0] : (kw.ms ?? 250);
                    const nMs = Number(msBruto);
                    return { acao: 'WAIT_MS', ms: (typeof msBruto === 'number' || (String(msBruto).trim() !== '' && Number.isFinite(nMs))) ? nMs : String(msBruto) };
                }
                /* ADR-021: Existência/Inexistência de Objetos, Guias/Abas e Janelas/Subtelas */
                const limparRefObj = (v) => String(v || '').trim().replace(/^@_?/, '').replace(/^obj\./i, '');
                if (fnLow === 'web.notexists' || fnLow === 'naoexiste') {
                    return { acao: 'EVAL_EXPRESSION', variavel: varDest || '', expressao: `!web.exists(@_${limparRefObj(pos[0] || kw.objeto || kw.target)})` };
                }
                if (fnLow === 'existe') {
                    return { acao: 'GET_ELEMENT_DETAIL', objeto: limparRefObj(pos[0] || kw.objeto || kw.target), atributo: 'exists', variavelDestino: varDest || kw.dest || kw.destino };
                }
                if (fnLow === 'tab.exists') {
                    return { acao: 'TAB_EXISTS', padraoUrl: pos[0] || kw.url || kw.padrao || kw.filtro || '', variavelDestino: varDest || kw.dest || kw.destino };
                }
                if (fnLow === 'window.exists' || fnLow === 'subscreen.exists' || fnLow === 'subtela.exists') {
                    return { acao: 'WINDOW_EXISTS', alvo: String(pos[0] || kw.id || kw.url || kw.janela || '').replace(/^#_?/, ''), variavelDestino: varDest || kw.dest || kw.destino };
                }
                if (fnLow === 'subscreen.read' || fnLow === 'subtela.read') return { acao: 'READ_SUBTELA_STATES', subtelaId: pos[0] || kw.id || '' };
                if (fnLow === 'web.click' || fnLow === 'web.press') return { acao: 'CLICK', objeto: limparRefObj(pos[0] || kw.target || kw.objeto), variavelResultado: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.check') return { acao: 'CLICK_IF_UNCHECKED', objeto: pos[0] || kw.target || kw.objeto, variavelResultado: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.fill') return { acao: 'POPULATE_TEXT', objeto: pos[0] || kw.target || kw.objeto, texto: pos[1] !== undefined ? pos[1] : (kw.text ?? kw.texto ?? '') };
                if (fnLow === 'bind' || fnLow === 'web.bind') return { acao: 'BIND_VAR_DOM', variavel: varDest || String(pos[0] || kw.var || kw.variavel || '').replace(/^\$\{|\}$|^this\./g, ''), objeto: varDest ? (pos[0] || kw.target || kw.objeto) : (pos[1] || kw.target || kw.objeto), propriedade: (varDest ? pos[1] : pos[2]) || kw.prop || kw.propriedade || kw.attr || kw.atributo || 'Text', eventos: kw.event || kw.events || kw.evento || kw.eventos || kw.on || 'auto', aoMudarSubfluxo: kw.routine || kw.onChange || kw.rotina || kw.aoMudar || '', regex: kw.regex || '' };
                if (fnLow === 'web.read') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: pos[1] || kw.attr || kw.atributo || 'Own Text', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.text') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: 'Text', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.number') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: 'number', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.count') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: 'count', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.hasnumber') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: 'hasnumber', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.exists') return { acao: 'GET_ELEMENT_DETAIL', objeto: limparRefObj(pos[0] || kw.target || kw.objeto), atributo: 'exists', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.title') return { acao: 'GET_ELEMENT_DETAIL', objeto: '__page__', atributo: 'pagetitle', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.readall') return { acao: 'WEB_READ_ALL', objeto: pos[0] || kw.target || kw.objeto, atributo: pos[1] || kw.attr || kw.atributo || 'Own Text', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.clickmatching') return { acao: 'WEB_CLICK_MATCHING', objeto: pos[0] || kw.target || kw.objeto, atributo: kw.attr || kw.atributo || 'title', regex: pos[1] || kw.regex || '', excluirRegex: kw.excludeRegex || kw.excluirRegex || '', delayMs: Number(kw.delayMs) || 120, limite: (kw.limit !== undefined || kw.limite !== undefined) ? Number(kw.limit ?? kw.limite) : undefined, ignoreCase: kw.ignoreCase !== undefined ? (String(kw.ignoreCase).toLowerCase() !== 'false') : true, variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.hover') return { acao: 'HOVER_ELEMENT', objeto: pos[0] || kw.target || kw.objeto };
                if (fnLow === 'web.clicktext') return { acao: 'CLICK_LINK', objetoMenu: pos[0] || kw.menu, texto: pos[1] || kw.text || kw.texto || '', modo: kw.mode || kw.modo || 'cascata' };
                if (fnLow === 'web.wait') return { acao: 'WAIT_ELEMENT', objeto: pos[0] || kw.target || kw.objeto, timeoutMs: Number(pos[1] || kw.timeoutMs) || 10000 };
                if (fnLow === 'web.waitgone') return { acao: 'WAIT_NOT_ELEMENT', objeto: pos[0] || kw.target || kw.objeto, timeoutMs: Number(pos[1] || kw.timeoutMs) || 12000 };
                if (fnLow === 'web.waitchange') return { acao: 'DOM_WAIT_CHANGE', objeto: pos[0] || kw.target || kw.objeto, timeoutMs: Number(pos[1] || kw.timeoutMs) || 10000, atributo: pos[2] || kw.attr || kw.atributo || 'Own Text', variavelResultado: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.ensureopen') return { acao: 'UI_ENSURE_OPEN', objeto: pos[0] || kw.target || kw.objeto, indicador: pos[1] || kw.indicator || kw.indicador || '', timeoutMs: Number(pos[2] || kw.timeoutMs) || 5000, variavelResultado: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.ensureclosed') return { acao: 'UI_ENSURE_CLOSED', objeto: pos[0] || kw.target || kw.objeto, indicador: pos[1] || kw.indicator || kw.indicador || '', timeoutMs: Number(pos[2] || kw.timeoutMs) || 5000, variavelResultado: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.waitcontent') return { acao: 'WAIT_WEB_CONTENT', objeto: kw.target || kw.objeto, texto: pos[0] || kw.text || kw.texto, timeoutMs: Number(kw.timeoutMs) || 10000 };
                if (fnLow === 'web.contains') return { acao: 'IF_WEB_CONTAINS', texto: pos[0] || kw.text || kw.texto, objeto: kw.target || kw.objeto, regex: kw.regex, variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.sendkeys') return { acao: 'SEND_KEYS', tecla: pos[0] || kw.key || kw.tecla || 'Enter', objeto: kw.target || kw.objeto };
                if (fnLow === 'web.navigate') return { acao: 'NAVIGATE_URL', url: pos[0] || kw.url || '' };

                const normModoTab = (m, def) => {
                    const s = String(m || def || '').trim().toLowerCase();
                    if (s === 'equal' || s === 'equals') return 'igual';
                    if (s === 'notequal' || s === 'not_equal' || s === 'different') return 'diferente';
                    if (s === 'always') return 'sempre';
                    return s || def;
                };
                const normAcaoTab = (a) => {
                    const s = String(a || '').trim().toLowerCase();
                    if (s === 'clickandclose' || s === 'click_and_close') return 'clicar_e_fechar';
                    if (s === 'fill') return 'preencher';
                    if (s === 'close') return 'fechar';
                    return s || 'clicar_e_fechar';
                };
                /* Esperas orientadas a eventos (Linguagem Marca v2) */
                /* ADR-015: Autômatos/Statecharts (FSM), JSON Schema, Signals Reativos (FRP) e Programação Funcional (PF) */
                /* ADR-016: Primitivas Web Modernas (Shadow DOM, Iframe, PointerEvent/CustomEvent, DOMRect, Dataset, WeakMap/WeakSet) */
                /* ADR-020: Observadores Reativos por Objeto (Zero-Polling, auto-refresh de variáveis) */
                if (fnLow === 'dom.watchobject' || fnLow === 'web.watch' || fnLow === 'observarobjeto') {
                    return {
                        acao: 'DOM_WATCH_OBJECT',
                        objeto: String(pos[0] || kw.objeto || kw.alvo || '').replace(/^@_?|^obj\./i, ''),
                        variavel: String(kw.var || kw.variavel || pos[1] || '').replace(/^\$\{|\}$|^\$|^this\./ig, ''),
                        propriedade: String(kw.prop || kw.propriedade || pos[2] || 'Text'),
                        regex: String(kw.regex || ''),
                        signal: String(kw.signal || ''),
                        onAppear: String(kw.onAppear || kw.aoAparecer || ''),
                        onRefresh: String(kw.onRefresh || kw.aoAtualizar || ''),
                        onDisappear: String(kw.onDisappear || kw.aoSumir || ''),
                        once: String(kw.once || kw.umaVez || 'false').toLowerCase() === 'true',
                        variavelDestino: varDest || ''
                    };
                }
                if (fnLow === 'dom.waitandsync' || fnLow === 'aguardareatualizar') {
                    return {
                        acao: 'DOM_WAIT_AND_SYNC',
                        objeto: String(pos[0] || kw.objeto || kw.alvo || '').replace(/^@_?|^obj\./i, ''),
                        variavel: String(pos[1] || kw.var || kw.variavel || varDest || '').replace(/^\$\{|\}$|^\$|^this\./ig, ''),
                        propriedade: String(pos[2] || kw.prop || kw.propriedade || 'Text'),
                        timeoutMs: Number(pos[3] ?? kw.timeoutMs ?? kw.timeout ?? 15000),
                        regex: String(kw.regex || ''),
                        exigirNaoVazio: String(kw.exigirNaoVazio || kw.nonEmpty || 'false').toLowerCase() === 'true',
                        manterObservando: String(kw.manterObservando || kw.keepWatching || 'true').toLowerCase() !== 'false',
                        variavelDestino: varDest || ''
                    };
                }
                if (fnLow === 'dom.refreshbindings' || fnLow === 'atualizarvinculos') {
                    return { acao: 'DOM_REFRESH_BINDINGS', objeto: String(pos[0] || kw.objeto || '').replace(/^obj\./i, ''), variavelDestino: varDest || '' };
                }
                if (fnLow === 'dom.unwatchobject' || fnLow === 'dom.unwatchall') {
                    return { acao: 'DOM_UNWATCH_OBJECT', todos: fnLow === 'dom.unwatchall', obsId: String(pos[0] || kw.id || '') };
                }
                if (fnLow === 'web.shadow' || fnLow === 'web.shadowall') {
                    return { acao: 'WEB_SHADOW', host: pos[0] || kw.host || '', seletor: pos[1] || kw.seletor || '', todos: fnLow === 'web.shadowall', variavelDestino: varDest || '' };
                }
                /* ADR-024 / ARQ-35: web.inFrame completo (same-origin + cross-origin por frameId/allFrames/sendMessage) */
                if (fnLow === 'web.inframe') {
                    const pInFr = {
                        acao: 'WEB_IN_FRAME',
                        iframe: pos[0] || kw.iframe || kw.frame || '',
                        seletor: pos[1] || kw.seletor || kw.sel || '',
                        acaoFrame: String(pos[2] || kw.acao || kw.action || 'query'),
                        valor: pos[3] !== undefined ? pos[3] : (kw.valor ?? kw.value ?? ''),
                        atributo: String(kw.attr || kw.atributo || 'Text'),
                        tipoEvento: String(kw.tipo || kw.event || 'input'),
                        variavelDestino: varDest || kw.dest || ''
                    };
                    if (kw.fallback !== undefined || kw.failback !== undefined) pInFr.fallback = this._compilarClausulaFallbackSpec(kw.fallback !== undefined ? kw.fallback : kw.failback);
                    return pInFr;
                }
                /* ADR-024: tab.read — lê texto/valor de objeto em aba externa diretamente para variável */
                if (fnLow === 'tab.read') {
                    const pTabR = {
                        acao: 'TAB_READ',
                        padraoUrl: pos[0] || kw.url || '',
                        objetoVerificar: String(pos[1] || kw.target || kw.objeto || '').replace(/^@_?/, '').replace(/^obj\./i, ''),
                        regexExtrair: kw.regex || pos[2] || '',
                        aguardarCargaMs: (() => { const wRaw = kw.waitMs ?? kw.aguardarCargaMs ?? pos[3] ?? 0; const nW = Number(wRaw); return (typeof wRaw === 'number' || (String(wRaw).trim() !== '' && Number.isFinite(nW))) ? nW : String(wRaw); })(),
                        apenasFilhas: String(kw.onlyChildren ?? kw.apenasFilhas ?? 'false').toLowerCase() === 'true',
                        variavelDestino: varDest || kw.dest || kw.destino || ''
                    };
                    if (kw.fallback !== undefined || kw.failback !== undefined) pTabR.fallback = this._compilarClausulaFallbackSpec(kw.fallback !== undefined ? kw.fallback : kw.failback);
                    return pTabR;
                }
                if (fnLow === 'web.pointerclick') {
                    return { acao: 'WEB_POINTER_CLICK', objeto: String(pos[0] || kw.objeto || '').replace(/^obj\./i, ''), variavelDestino: varDest || '' };
                }
                if (fnLow === 'web.dispatch') {
                    return { acao: 'WEB_DISPATCH', objeto: String(pos[0] || kw.objeto || '').replace(/^obj\./i, ''), tipoEvento: pos[1] || kw.tipo || 'input', opcoes: pos[2] || kw.opcoes || '{}', variavelDestino: varDest || '' };
                }
                if (fnLow === 'web.rect' || fnLow === 'web.isvisible' || fnLow === 'web.isobscured') {
                    return { acao: 'WEB_RECT', modo: fnLow === 'web.isvisible' ? 'visivel' : (fnLow === 'web.isobscured' ? 'sobreposto' : 'rect'), objeto: String(pos[0] || kw.objeto || '').replace(/^obj\./i, ''), variavelDestino: varDest || '' };
                }
                if (fnLow === 'web.dataset' || fnLow === 'web.setdataset') {
                    return { acao: 'WEB_DATASET', escrita: fnLow === 'web.setdataset', objeto: String(pos[0] || kw.objeto || '').replace(/^obj\./i, ''), chave: pos[1] || kw.chave || '', valor: pos[2] ?? kw.valor ?? '', variavelDestino: varDest || '' };
                }
                if (fnLow === 'dom.metaset' || fnLow === 'dom.metaget' || fnLow === 'dom.markseen' || fnLow === 'dom.isseen') {
                    return { acao: 'DOM_WEAK_META', operacao: fnLow.slice(4), objeto: String(pos[0] || kw.objeto || '').replace(/^obj\./i, ''), chave: pos[1] || kw.chave || kw.tag || '', valor: pos[2] ?? kw.valor ?? '', variavelDestino: varDest || '' };
                }
                if (fnLow === 'fsm.define') {
                    return { acao: 'FSM_DEFINE', maquinaId: pos[0] || kw.id || 'padrao', definicao: pos[1] || kw.definicao || '{}', variavelDestino: varDest || '' };
                }
                if (fnLow === 'fsm.transition') {
                    return { acao: 'FSM_TRANSITION', maquinaId: pos[0] || kw.id || 'padrao', evento: pos[1] || kw.evento || '', payload: pos[2] || kw.payload || '', variavelDestino: varDest || '' };
                }
                if (fnLow === 'fsm.state') {
                    return { acao: 'FSM_STATE', maquinaId: pos[0] || kw.id || 'padrao', variavelDestino: varDest || '' };
                }
                if (fnLow === 'signal.create' || fnLow === 'signal.set') {
                    return { acao: 'SIGNAL_SET', nome: pos[0] || kw.nome || '', valor: pos[1] ?? kw.valor ?? '', apenasCriar: fnLow === 'signal.create', variavelDestino: varDest || '' };
                }
                if (fnLow === 'signal.get') {
                    return { acao: 'SIGNAL_GET', nome: pos[0] || kw.nome || '', variavelDestino: varDest || '' };
                }
                if (fnLow === 'schema.validate') {
                    return { acao: 'SCHEMA_VALIDATE', dados: pos[0] || kw.dados || '', esquema: pos[1] || kw.esquema || '{}', variavelDestino: varDest || '' };
                }
                if (fnLow === 'fn.filter' || fnLow === 'fn.map' || fnLow === 'fn.reduce' || fnLow === 'fn.unique' || fnLow === 'fn.sortby' || fnLow === 'fn.freeze') {
                    return { acao: 'FN_TRANSFORM', operacao: fnLow.slice(3), entrada: pos[0] || kw.lista || '', argumento: pos[1] ?? kw.criterio ?? kw.chave ?? '', extra: pos[2] ?? kw.inicial ?? '', variavelDestino: varDest || '' };
                }
                if (fnLow === 'waitforelements' || fnLow === 'aguardarelementos' || fnLow === 'wait.elements') {
                    return {
                        acao: 'AGUARDAR_ELEMENTOS',
                        alvo: String(pos[0] || kw.elementos || kw.seletor || kw.objeto || '').replace(/^@_?|^obj\./i, ''),
                        todos: String(kw.todos || kw.all || 'false').toLowerCase() === 'true',
                        apenasVisiveis: String(kw.visibleOnly || kw.apenasVisiveis || kw.visible || 'false').toLowerCase() === 'true',
                        timeoutMs: Number(kw.timeoutMs ?? kw.timeout ?? 15000),
                        estabilizacaoMs: Number(kw.stabilizeMs ?? kw.estabilizacaoMs ?? kw.estabilizacao ?? 250),
                        variavelDestino: varDest || kw.dest || ''
                    };
                }
                if (fnLow === 'waitforwindow' || fnLow === 'aguardaraberturajanela' || fnLow === 'wait.window') {
                    return {
                        acao: 'AGUARDAR_ABERTURA_JANELA',
                        filtro: pos[0] || kw.filter || kw.filtro || kw.url || kw.title || kw.titulo || '',
                        timeoutMs: Number(kw.timeoutMs ?? kw.timeout ?? 15000),
                        variavelDestino: varDest || kw.dest || ''
                    };
                }
                if (fnLow === 'waitforpageload' || fnLow === 'aguardarcarregamentopagina' || fnLow === 'wait.pageload') {
                    return {
                        acao: 'AGUARDAR_CARREGAMENTO_PAGINA',
                        janela: pos[0] || kw.janela || kw.window || 'atual',
                        timeoutMs: Number(kw.timeoutMs ?? kw.timeout ?? 20000),
                        estabilizacaoMs: Number(kw.stabilizeMs ?? kw.estabilizacaoMs ?? kw.estabilizacao ?? 200),
                        variavelDestino: varDest || kw.dest || ''
                    };
                }
                const limparRefVar = (v) => String(v || '').trim().replace(/^\$\{|\}$|^\$\$_?|^\$_?|^&_?|^this\.|^local\.|^global\./ig, '').trim();
                function numOuVar(val, padrao) {
                    if (val === undefined || val === null || val === '') return padrao;
                    if (typeof val === 'number' && Number.isFinite(val)) return val;
                    const sN = String(val).trim();
                    if (!sN) return padrao;
                    if (sN.startsWith('$') || sN.startsWith('&_')) return sN;
                    const nN = Number(sN);
                    return Number.isFinite(nN) ? nN : sN;
                }
                /* ADR-051: Suite Moderna de Sincronização Web (sync.domStable, sync.netIdle, sync.signal/waitSignal, sync.barrier, sync.latch/countDown/awaitLatch, sync.throttle/debounce, sync.queuePush/Pop/Size, sync.setState/waitState) */
                if (fnLow === 'sync.domstable') return { acao: 'SYNC_DOM_STABLE', objeto: limparRefObj(pos[0] || kw.target || kw.objeto || ''), quietMs: Number(pos[1] ?? kw.quietMs ?? 250), timeoutMs: Number(pos[2] ?? kw.timeoutMs ?? 10000), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                if (fnLow === 'sync.netidle') return { acao: 'SYNC_NET_IDLE', quietMs: Number(pos[0] ?? kw.quietMs ?? 300), timeoutMs: numOuVar(pos[1] ?? kw.timeoutMs, 10000), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                if (fnLow === 'sync.netwait' || fnLow === 'net.wait') return { acao: 'SYNC_NET_WAIT', padraoUrl: pos[0] || kw.url || kw.pattern || '*', timeoutMs: Number(pos[1] ?? kw.timeoutMs ?? 15000), aceitarRecenteMs: Number(kw.recentMs ?? 0), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                if (fnLow === 'sync.routewait' || fnLow === 'route.wait') return { acao: 'SYNC_ROUTE_WAIT', padraoUrl: pos[0] || kw.url || kw.pattern || '*', timeoutMs: Number(pos[1] ?? kw.timeoutMs ?? 15000), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                if (fnLow === 'sync.inviewport' || fnLow === 'dom.waitvisible') return { acao: 'SYNC_IN_VIEWPORT', objeto: limparRefObj(pos[0] || kw.target || kw.objeto || ''), threshold: Number(pos[1] ?? kw.threshold ?? 0.1), timeoutMs: Number(pos[2] ?? kw.timeoutMs ?? 10000), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                if (fnLow === 'sync.throttle' || fnLow === 'sync.debounce') return { acao: 'SYNC_RATE_LIMIT', modo: fnLow === 'sync.debounce' ? 'debounce' : 'throttle', chave: pos[0] || kw.key || kw.chave || 'default', ms: Number(pos[1] ?? kw.intervalMs ?? kw.waitMs ?? kw.ms ?? 300), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                if (fnLow === 'sync.signal') return { acao: 'SYNC_SIGNAL', nome: pos[0] || kw.name || kw.nome || '', payload: pos[1] !== undefined ? pos[1] : (kw.payload ?? ''), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                if (fnLow === 'sync.waitsignal') return { acao: 'SYNC_WAIT_SIGNAL', nome: pos[0] || kw.name || kw.nome || '', timeoutMs: Number(pos[1] ?? kw.timeoutMs ?? 15000), aceitarRecenteMs: Number(kw.recentMs ?? 3000), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                if (fnLow === 'sync.barrier') return { acao: 'SYNC_BARRIER', nome: pos[0] || kw.name || kw.nome || '', parties: Number(pos[1] ?? kw.parties ?? kw.count ?? 2), timeoutMs: Number(pos[2] ?? kw.timeoutMs ?? 15000), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                if (fnLow === 'sync.latch' || fnLow === 'sync.countdown' || fnLow === 'sync.awaitlatch') {
                    const subL = fnLow === 'sync.latch' ? 'init' : (fnLow === 'sync.countdown' ? 'countdown' : 'await');
                    return { acao: 'SYNC_LATCH', subOp: subL, nome: pos[0] || kw.name || kw.nome || '', count: Number(pos[1] ?? kw.count ?? 1), timeoutMs: Number(pos[1] ?? kw.timeoutMs ?? 15000), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                }
                if (fnLow === 'sync.queuepush' || fnLow === 'sync.queuepop' || fnLow === 'sync.queuesize') {
                    const subQ = fnLow === 'sync.queuepush' ? 'push' : (fnLow === 'sync.queuepop' ? 'pop' : 'size');
                    return { acao: 'SYNC_QUEUE', subOp: subQ, nome: pos[0] || kw.name || kw.nome || '', item: subQ === 'push' ? (pos[1] !== undefined ? pos[1] : (kw.item ?? '')) : '', timeoutMs: Number(pos[1] ?? kw.timeoutMs ?? 15000), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                }
                if (fnLow === 'sync.setstate' || fnLow === 'sync.waitstate') {
                    return { acao: 'SYNC_WAIT_STATE', subOp: fnLow === 'sync.setstate' ? 'set' : 'wait', chave: pos[0] || kw.key || kw.chave || '', valor: pos[1] !== undefined ? pos[1] : (kw.value ?? kw.expected ?? ''), timeoutMs: Number(pos[2] ?? kw.timeoutMs ?? 15000), variavelDestino: limparRefVar(varDest || kw.dest || '') };
                }
                if (fnLow === 'tab.check') { const wTc = kw.waitMs ?? kw.aguardarCargaMs ?? 0; const nWTc = Number(wTc); const pTc = { acao: 'TAB_CHECK_MATCH', padraoUrl: pos[0] || kw.url || '', objetoVerificar: String(pos[1] || kw.target || kw.objeto || '').replace(/^@_?/, '').replace(/^obj\./i, ''), regexExtrair: kw.regex || '', textoEsperado: kw.expected !== undefined ? kw.expected : (kw.esperado !== undefined ? kw.esperado : (kw.equals ?? '')), modoMatch: normModoTab(kw.mode || kw.modo, 'igual'), aguardarCargaMs: (typeof wTc === 'number' || (String(wTc).trim() !== '' && Number.isFinite(nWTc))) ? nWTc : String(wTc), apenasFilhas: String(kw.onlyChildren ?? kw.apenasFilhas ?? 'false').toLowerCase() === 'true', variavelTexto: String(kw.saveTo || kw.salvarEm || kw.varTexto || '').replace(/^\$/, ''), variavelDestino: varDest || kw.dest || kw.destino }; if (kw.fallback !== undefined || kw.failback !== undefined) pTc.fallback = this._compilarClausulaFallbackSpec(kw.fallback !== undefined ? kw.fallback : kw.failback); return pTc; }
                if (fnLow === 'tab.action') {
                    const pTa = { acao: 'TAB_ACTION_MATCH', padraoUrl: pos[0] || kw.url || '', objetoVerificar: limparRefObj(kw.target || kw.objeto || ''), regexExtrair: kw.regex || '', textoEsperado: kw.expected !== undefined ? kw.expected : (kw.esperado !== undefined ? kw.esperado : (kw.equals ?? '')), modoMatch: normModoTab(kw.mode || kw.modo, 'diferente'), acaoNaAba: normAcaoTab(kw.action || kw.acao), objetoAcao: limparRefObj(kw.actionTarget || kw.objetoAcao || ''), variavelExecutarAcao: limparRefVar(kw.ifVar || kw.seVar || ''), apenasFilhas: String(kw.onlyChildren ?? kw.apenasFilhas ?? 'false').toLowerCase() === 'true', textoPreencher: kw.text !== undefined ? kw.text : (kw.texto || '') };
                    if (kw.fallback !== undefined || kw.failback !== undefined) pTa.fallback = this._compilarClausulaFallbackSpec(kw.fallback !== undefined ? kw.fallback : kw.failback);
                    return pTa;
                }
                if (fnLow === 'tab.focus' || fnLow === 'tab.switchprevious') {
                    return { acao: 'TAB_FOCUS', padraoUrl: pos[0] || kw.url || '', titulo: kw.title || kw.titulo || '', modo: fnLow === 'tab.switchprevious' ? 'anterior' : (kw.mode || kw.modo || 'url'), variavelDestino: varDest || kw.dest || '' };
                }
                if (fnLow === 'tab.readall') {
                    const pTra = { acao: 'TAB_READ_ALL', padraoUrl: pos[0] || kw.url || '', objetoVerificar: limparRefObj(pos[1] || kw.target || kw.objeto || ''), regexExtrair: kw.regex || pos[2] || '', aguardarCargaMs: Number(kw.waitMs ?? kw.aguardarCargaMs ?? pos[3] ?? 0) || 0, variavelDestino: varDest || kw.dest || kw.destino || '' };
                    if (kw.fallback !== undefined || kw.failback !== undefined) pTra.fallback = this._compilarClausulaFallbackSpec(kw.fallback !== undefined ? kw.fallback : kw.failback);
                    return pTra;
                }
            if (fnLow === 'tab.state' || fnLow === 'window.state' || fnLow === 'subscreen.state' || fnLow === 'subtela.state') {
                return { acao: 'TAB_STATE', padraoUrl: pos[0] || kw.url || kw.window || kw.alvo || '', frameSeletor: String(kw.frame || kw.iframe || ''), objetoVerificar: limparRefObj(pos[1] || kw.target || kw.objeto || ''), regexExtrair: kw.regex || '', apenasFilhas: String(kw.onlyChildren ?? kw.apenasFilhas ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || kw.saveTo || kw.dest || '' };
            }
            if (fnLow === 'tab.waitloaded' || fnLow === 'tab.waitready' || fnLow === 'window.waitloaded' || fnLow === 'window.waitready') {
                return { acao: 'TAB_WAIT_LOADED', padraoUrl: pos[0] || kw.url || kw.window || kw.alvo || '', frameSeletor: String(kw.frame || kw.iframe || ''), timeoutMs: numOuVar(pos[1] ?? kw.timeoutMs ?? kw.waitMs, 12000), exigirNaoBranco: String(pos[2] ?? kw.requireNonBlank ?? kw.exigirNaoBranco ?? 'true').toLowerCase() !== 'false', apenasFilhas: String(kw.onlyChildren ?? kw.apenasFilhas ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || kw.saveTo || kw.dest || '' };
            }
            if (fnLow === 'tab.isblank' || fnLow === 'window.isblank') {
                return { acao: 'TAB_IS_BLANK', padraoUrl: pos[0] || kw.url || kw.window || kw.alvo || '', frameSeletor: String(kw.frame || kw.iframe || ''), apenasFilhas: String(kw.onlyChildren ?? kw.apenasFilhas ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || kw.saveTo || kw.dest || '' };
            }
            if (fnLow === 'tab.hasobject' || fnLow === 'window.hasobject') {
                return { acao: 'TAB_HAS_OBJECT', padraoUrl: pos[0] || kw.url || kw.window || kw.alvo || '', frameSeletor: String(kw.frame || kw.iframe || ''), objetoVerificar: limparRefObj(pos[1] || kw.target || kw.objeto || ''), apenasFilhas: String(kw.onlyChildren ?? kw.apenasFilhas ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || kw.saveTo || kw.dest || '' };
            }
            if (fnLow === 'tab.waitobject' || fnLow === 'window.waitobject') {
                return { acao: 'TAB_WAIT_OBJECT', padraoUrl: pos[0] || kw.url || kw.window || kw.alvo || '', frameSeletor: String(kw.frame || kw.iframe || ''), objetoVerificar: limparRefObj(pos[1] || kw.target || kw.objeto || ''), timeoutMs: numOuVar(pos[2] ?? kw.timeoutMs ?? kw.waitMs, 10000), apenasFilhas: String(kw.onlyChildren ?? kw.apenasFilhas ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || kw.saveTo || kw.dest || '' };
            }
            if (fnLow === 'tab.verify' || fnLow === 'window.verify') {
                return { acao: 'TAB_VERIFY', padraoUrl: pos[0] || kw.url || kw.window || kw.alvo || '', frameSeletor: String(kw.frame || kw.iframe || ''), objetoVerificar: limparRefObj(pos[1] || kw.target || kw.objeto || ''), textoEsperado: kw.expected ?? kw.esperado ?? pos[2] ?? '', regexExtrair: kw.regex || '', aguardarCargaMs: numOuVar(kw.waitMs ?? kw.timeoutMs ?? pos[3], 8000), exigirNaoBranco: String(kw.requireNonBlank ?? 'true').toLowerCase() !== 'false', apenasFilhas: String(kw.onlyChildren ?? kw.apenasFilhas ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || kw.saveTo || kw.dest || '' };
            }
            if (fnLow === 'tab.close' || fnLow === 'window.close') {
                return { acao: 'TAB_CLOSE', padraoUrl: pos[0] || kw.url || kw.window || kw.alvo || '', apenasFilhas: String(kw.onlyChildren ?? kw.apenasFilhas ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || '' };
            }
            if (fnLow === 'tab.open') {
                    return { acao: 'TAB_OPEN', url: pos[0] || kw.url || '', ativa: String(kw.active ?? kw.ativa ?? pos[1] ?? 'false').toLowerCase() === 'true', aguardarCargaMs: Number(kw.waitMs ?? kw.aguardarCargaMs ?? pos[2] ?? 0) || 0, variavelDestino: varDest || kw.dest || '' };
                }
                if (fnLow === 'tab.waitclose') {
                    return { acao: 'TAB_WAIT_CLOSE', padraoUrl: pos[0] || kw.url || '', timeoutMs: Number(pos[1] || kw.timeoutMs) || 30000, variavelDestino: varDest || kw.dest || '' };
                }
                if (fnLow === 'tab.waitfocus' || fnLow === 'window.waitfocus' || fnLow === 'web.waitfocus') {
                    return { acao: 'TAB_WAIT_FOCUS', timeoutMs: Number(pos[0] || kw.timeoutMs) || 60000, variavelDestino: varDest || kw.dest || '' };
                }
                if (fnLow === 'web.clickfirstvisible') {
                    return { acao: 'WEB_CLICK_FIRST_VISIBLE', objeto: limparRefObj(pos[0] || kw.target || kw.objeto || ''), variavelResultado: varDest || kw.dest || kw.destino || '' };
                }
                if (fnLow === 'web.readfirstvisible') {
                    return { acao: 'WEB_READ_FIRST_VISIBLE', objeto: limparRefObj(pos[0] || kw.target || kw.objeto || ''), atributo: pos[1] || kw.attr || kw.atributo || 'Text', variavelDestino: varDest || kw.dest || kw.destino || '' };
                }

                if (fnLow === 'regex.parse') return { acao: 'REGEX_PARSE', variavelFonte: String(pos[0] || kw.source || kw.fonte || '').replace(/^\$\{|\}$|^\$/g, ''), padrao: pos[1] || kw.pattern || kw.padrao || '', grupo: Number(pos[2] ?? kw.group ?? kw.grupo ?? 1), variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'regex.replace') return { acao: 'REGEX_REPLACE', variavelFonte: String(pos[0] || kw.source || kw.fonte || '').replace(/^\$\{|\}$|^\$/g, ''), padrao: pos[1] || kw.pattern || kw.padrao || '', substituto: pos[2] !== undefined ? pos[2] : (kw.with ?? kw.por ?? ''), variavelDestino: varDest || kw.dest || kw.destino };

                if (fnLow === 'dialog.message') return { acao: 'DIALOG_MESSAGE', titulo: pos[0] || kw.title || kw.titulo || '', mensagem: pos[1] || kw.message || kw.mensagem || '', botoes: kw.buttons || kw.botoes || 'OK', timeoutSeg: Number(kw.timeout) || 30, botaoDestino: limparRefVar(varDest || kw.button || kw.botao || '') };
                if (fnLow === 'dialog.input') return { acao: 'DIALOG_INPUT', titulo: pos[0] || kw.title || kw.titulo || '', mensagem: pos[1] || kw.message || kw.mensagem || '', valorPadrao: kw.default ?? kw.padrao ?? '', variavelDestino: limparRefVar(varDest || kw.dest || kw.destino || ''), botaoDestino: limparRefVar(kw.button || kw.botao || '') };
                if (fnLow === 'dialog.select') return { acao: 'DIALOG_SELECT_LIST', titulo: pos[0] || kw.title || kw.titulo || '', mensagem: pos[1] || kw.message || kw.mensagem || '', itensVar: limparRefVar(kw.items || kw.itens || ''), opcoesFixas: kw.fixed || kw.fixas || '', botoes: kw.buttons || kw.botoes || '', acaoFechar: kw.onClose || kw.aoFechar || '', itemDestino: limparRefVar(varDest || kw.dest || kw.destino || ''), botaoDestino: limparRefVar(kw.button || kw.botao || '') };
                if (fnLow === 'dialog.form') return { acao: 'DIALOG_FORM', telaId: pos[0] || kw.screen || kw.tela || '', botaoDestino: limparRefVar(varDest || kw.button || kw.botao || '') };
                if (fnLow === 'dialog.date') return { acao: 'DIALOG_DATE', titulo: pos[0] || kw.title || kw.titulo || 'Date', mensagem: pos[1] || kw.message || kw.mensagem || '', valorPadrao: kw.default || kw.padrao || '', variavelDestino: limparRefVar(varDest || kw.dest || kw.destino || ''), botaoDestino: limparRefVar(kw.button || kw.botao || '') };

                if (fnLow === 'clipboard.get') return { acao: 'CLIPBOARD_GET', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'clipboard.set') return { acao: 'CLIPBOARD_SET', texto: pos[0] !== undefined ? pos[0] : (kw.text ?? kw.texto ?? '') };
                if (fnLow === 'clipboard.clear') return { acao: 'CLIPBOARD_CLEAR' };

                if (fnLow === 'global.get') return { acao: 'GLOBAL_GET', variavel: limparRefVar(pos[0] || kw.var || kw.variavel || ''), variavelDestino: limparRefVar(varDest || kw.dest || kw.destino || '') };
                if (fnLow === 'global.set') {
                    const opG = String(kw.op || 'set').toLowerCase();
                    const opNorm = (opG === 'ifdifferent' || opG === 'if_different') ? 'se_diferente' : (opG === 'set' ? 'definir' : opG);
                    return { acao: 'GLOBAL_SET', variavel: limparRefVar(pos[0] || kw.var || kw.variavel || ''), valor: pos[1] !== undefined ? pos[1] : (kw.value ?? kw.valor), operacaoEscrita: opNorm };
                }

                if (fnLow === 'lock.acquire' || fnLow === 'semaphore.acquire') return { acao: 'SEMAPHORE_ACQUIRE', variavel: String(pos[0] || kw.variavel || '').replace(/^\$\{|\}$|^\$/g, ''), tipoAcesso: String(pos[1] || kw.modo || 'exclusive'), escopo: String(kw.escopo || (String(pos[0] || '').includes('g_') ? 'global' : 'interno')) };
                if (fnLow === 'lock.release' || fnLow === 'semaphore.release') return { acao: 'SEMAPHORE_RELEASE', variavel: String(pos[0] || kw.variavel || '').replace(/^\$\{|\}$|^\$/g, ''), escopo: String(kw.escopo || (String(pos[0] || '').includes('g_') ? 'global' : 'interno')) };
                if (fnLow === 'lock.delegate' || fnLow === 'semaphore.delegate') return { acao: 'SEMAPHORE_DELEGATE', variavel: String(pos[0] || kw.variavel || '').replace(/^\$\{|\}$|^\$/g, ''), destinatario: pos[1] || kw.destinatario || '' };
                if (fnLow === 'lock.revoke' || fnLow === 'semaphore.revoke') return { acao: 'SEMAPHORE_REVOKE', variavel: String(pos[0] || kw.variavel || '').replace(/^\$\{|\}$|^\$/g, ''), tokenDelegado: pos[1] || kw.token || '' };
                if (fnLow === 'json.parse') return { acao: 'JSON_PARSE', texto: pos[0] ?? kw.texto ?? '', variavelDestino: varDest || kw.dest || '' };
                if (fnLow === 'json.stringify') return { acao: 'JSON_STRINGIFY', variavel: String(pos[0] || kw.variavel || '').replace(/^\$\{|\}$|^\$/g, ''), variavelDestino: varDest || kw.dest || '' };
                if (fnLow === 'list.remove') return { acao: 'LIST_REMOVE', variavel: String(pos[0] || '').replace(/^\$\{|\}$|^\$/g, ''), item: pos[1] };
                if (fnLow === 'list.sort') return { acao: 'LIST_SORT', variavel: String(pos[0] || '').replace(/^\$\{|\}$|^\$/g, '') };
                if (fnLow === 'list.filter') return { acao: 'LIST_FILTER', variavel: String(pos[0] || '').replace(/^\$\{|\}$|^\$/g, ''), termo: pos[1] || '', variavelDestino: varDest || kw.dest || '' };
                if (fnLow === 'list.create') return { acao: 'LIST_CREATE', variavel: varDest || pos[0] };
                if (fnLow === 'list.add') return { acao: 'LIST_ADD', variavel: String(pos[0] || '').replace(/^\$\{|\}$/g, ''), item: pos[1] };
                if (fnLow === 'list.unique') return { acao: 'LIST_UNIQUE', variavel: String(pos[0] || varDest || '').replace(/^\$\{|\}$/g, '') };
                if (fnLow === 'list.merge') return { acao: 'LIST_MERGE', listaA: String(pos[0] || '').replace(/^\$\{|\}$/g, ''), listaB: String(pos[1] || '').replace(/^\$\{|\}$/g, ''), variavelDestino: varDest };
                if (fnLow === 'list.clear') return { acao: 'LIST_CLEAR', variavel: limparRefVar(pos[0] || kw.var || '') };
                if (fnLow === 'list.reverse') return { acao: 'LIST_REVERSE', variavel: limparRefVar(pos[0] || kw.var || '') };
                if (fnLow === 'list.shuffle') return { acao: 'LIST_SHUFFLE', variavel: limparRefVar(pos[0] || kw.var || '') };
                if (fnLow === 'list.common') return { acao: 'LIST_COMMON', listaA: limparRefVar(pos[0] || ''), listaB: limparRefVar(pos[1] || ''), variavelDestino: varDest || kw.dest || '' };
                if (fnLow === 'list.subtract') return { acao: 'LIST_SUBTRACT', listaA: limparRefVar(pos[0] || ''), listaB: limparRefVar(pos[1] || ''), variavelDestino: varDest || kw.dest || '' };
                if (fnLow === 'const.set' || fnLow === 'const.define') return { acao: 'CONST_SET', variavel: limparRefVar(pos[0] || kw.name || kw.nome || ''), valor: pos[1] !== undefined ? pos[1] : (kw.value ?? kw.valor ?? '') };
                if (fnLow === 'var.destroy' || fnLow === 'unset' || fnLow === 'destroy' || fnLow === 'destruir') return { acao: 'VAR_DESTROY', variavel: limparRefVar(pos[0] || kw.var || kw.nome || ''), variavelDestino: varDest || '' };
                if (fnLow === 'web.smartclick') return { acao: 'WEB_SMART_CLICK', objeto: limparRefObj(pos[0] || kw.target || kw.text || ''), withinFrame: kw.frame || kw.withinFrame || '', busySelectors: kw.busySelectors || '', strictUnique: String(kw.strictUnique || 'false').toLowerCase() === 'true', timeoutMs: Number(kw.timeoutMs || 15000), variavelResultado: varDest || '' };
                if (fnLow === 'web.smartfill') return { acao: 'WEB_SMART_FILL', objeto: limparRefObj(pos[0] || kw.target || kw.nearLabel || ''), texto: pos[1] !== undefined ? pos[1] : (kw.value ?? kw.text ?? ''), withinFrame: kw.frame || kw.withinFrame || '', busySelectors: kw.busySelectors || '', timeoutMs: Number(kw.timeoutMs || 15000), variavelResultado: varDest || '' };
                if (fnLow === 'web.smartselect') return { acao: 'WEB_SMART_SELECT', objeto: limparRefObj(pos[0] || kw.target || ''), opcao: pos[1] !== undefined ? pos[1] : (kw.option || kw.text || ''), withinFrame: kw.frame || kw.withinFrame || '', busySelectors: kw.busySelectors || '', timeoutMs: Number(kw.timeoutMs || 15000), variavelDestino: varDest || '' };
                if (fnLow === 'web.locate') return { acao: 'WEB_LOCATE', objeto: limparRefObj(pos[0] || kw.target || ''), withinFrame: kw.frame || kw.withinFrame || '', busySelectors: kw.busySelectors || '', strictUnique: String(kw.strictUnique || 'false').toLowerCase() === 'true', timeoutMs: Number(kw.timeoutMs || 15000), variavelDestino: varDest || '' };
                if (fnLow === 'web.waitready') return { acao: 'WEB_WAIT_READY', timeoutMs: numOuVar(pos[0] ?? kw.timeoutMs, 20000), busySelectors: kw.busySelectors || '', variavelDestino: varDest || '' };
                if (fnLow === 'event.emit') return { acao: 'EVENT_EMIT', evento: pos[0] || kw.name || kw.evento || '', payload: pos[1] ?? kw.payload ?? {} };
                if (fnLow === 'event.wait') return { acao: 'EVENT_WAIT', evento: pos[0] || kw.name || kw.evento || '', timeoutMs: Number(pos[1] ?? kw.timeoutMs ?? 15000), variavelResultado: varDest || '' };
                if (fnLow === 'scope.cancel') return { acao: 'SCOPE_CANCEL', padrao: pos[0] || kw.pattern || '*' };
                if (fnLow === 'net.afteraction') return { acao: 'NET_AFTER_ACTION', urlMatch: pos[0] || kw.url || '*', objeto: limparRefObj(pos[1] || kw.target || ''), timeoutMs: Number(pos[2] ?? kw.timeoutMs ?? 5000), variavelResultado: varDest || '' };
                if (fnLow === 'web.clickdownload') return { acao: 'CLICK_DOWNLOAD', objeto: limparRefObj(pos[0] || kw.target || ''), texto: pos[1] || kw.text || '' };
                if (fnLow === 'error.last' || fnLow === 'getlasterror') return { acao: 'GET_LAST_ERROR', variavelDestino: varDest || kw.dest || '' };
                if (fnLow === 'date.offset') return { acao: 'COMPUTE_DATE_OFFSET', dataBase: pos[0] || kw.base || '', dias: Number(pos[1] ?? kw.days ?? kw.dias ?? 0), variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow.startsWith('browser.')) {
                    return { acao: 'BROWSER_ACTION', metodo: fnLow.slice(8), alvo: pos[0] || kw.target || kw.objeto || kw.url || kw.key || '', valor: pos[1] !== undefined ? pos[1] : (kw.value ?? kw.val ?? ''), variavelDestino: varDest || kw.dest || kw.destino || '' };
                }
                if (fnLow === 'matrix.create') return { acao: 'MATRIX_OP', op: 'create', nome: varDest || pos[0] || kw.name || 'matrix', dimensoes: pos[1] || kw.dims || '', valores: kw.data || '' };
                if (fnLow === 'matrix.set') return { acao: 'MATRIX_OP', op: 'set', nome: String(pos[0] || kw.name || '').replace(/^this\./, ''), chaves: pos.slice(1, -1), valor: pos[pos.length - 1] };
                if (fnLow === 'matrix.get') return { acao: 'MATRIX_OP', op: 'get', nome: String(pos[0] || kw.name || '').replace(/^this\./, ''), chaves: pos.slice(1), variavelDestino: varDest || kw.dest || '' };

                const mTab = fn.match(/^(?:table\.|##_?)([A-Za-z0-9_-]+)\.lookup$/i);
                if (mTab) {
                    const opT = String(kw.operator || kw.operador || kw.op || 'equal').toLowerCase();
                    const opTNorm = opT === 'contains' ? 'contem' : (opT === 'equal' ? 'igual' : (opT === 'startswith' ? 'comecacom' : opT));
                    return { acao: 'TABLE_LOOKUP', tabela: mTab[1], colunaBusca: pos[0] || kw.column || kw.coluna || '', valorBusca: pos[1] || kw.value || kw.valor || '', operador: opTNorm, destinoEncontrada: varDest || kw.found || kw.encontrada || '', mapearColunas: kw.map || kw.mapear || '' };
                }
                const mTabAdd = fn.match(/^(?:table\.|##_?)([A-Za-z0-9_-]+)\.add$/i);
                if (mTabAdd) {
                    return { acao: 'TABLE_ADD', tabela: mTabAdd[1], registro: Object.assign({}, kw), dadosJson: pos[0] || '' };
                }

                /* ADR-025 / ADR-042: TODAS as funções puras (str.*, math.*, date.*, regex.match/escape e aliases sem prefixo) -> EVAL_EXPRESSION */
                if (
                    /^(?:str|math|date)\./i.test(fnLow) ||
                    fnLow === 'regex.match' || fnLow === 'regex.matchall' || fnLow === 'regex.escape' ||
                    ['concat', 'concatenar', 'removertexto', 'remover', 'trim', 'upper', 'lower', 'coalesce', 'isblank', 'isblankorerror', 'isempty', 'tostring', 'tonumber', 'toint', 'toboolean', 'contains', 'startswith', 'endswith', 'indexof', 'slice', 'split', 'join', 'replace', 'left', 'right', 'regexescape'].includes(fnLow)
                ) {
                    return { acao: 'EVAL_EXPRESSION', variavel: varDest || '', expressao: exprDir };
                }
                // Chamada de método/função do próprio contexto (this. é 100% opcional): metodo(), this.metodo() ou call metodo()
                if (/^this\./i.test(fn) || fnLow === 'call' || !fn.includes('.')) {
                    const nomeSub = fnLow === 'call' ? String(pos[0] || '') : fn.replace(/^this\./i, '');
                    const argsPass = fnLow === 'call' ? pos.slice(1) : pos;
                    const argumentosObj = Object.assign({}, kw);
                    if (argsPass.length > 0) argumentosObj.__argsPosicionais = argsPass;
                    return { acao: 'CALL_SUBFLOW', subfluxo: nomeSub, argumentos: Object.keys(argumentosObj).length > 0 ? argumentosObj : undefined, variavelDestino: varDest || undefined, execucaoParalela: kw.paralelo === true };
                }

                /* ADR-023: Caminho Hierárquico Pontuado Multi-Nível: abc.x.y(args)
                 * Endereça páginas/contextos, janelas (#Win), objetos (@Obj), eventos (%Evt) e variáveis ($Var). */
                if (fn.includes('.')) {
                    const segs = fn.split('.').map((s) => s.trim()).filter(Boolean);
                    const ult = segs[segs.length - 1] || '';
                    const ultLow = ult.toLowerCase();
                    const penult = segs[segs.length - 2] || '';
                    const argumentosObj = Object.assign({}, kw);
                    if (pos.length > 0) argumentosObj.__argsPosicionais = pos;

                    /* Atalho direto para eventos: %Evt.trigger() ou Ctx.%Evt.trigger() */
                    if (penult.startsWith('%') && (ultLow === 'trigger' || ultLow === 'fire' || ultLow === 'emit' || ultLow === 'disparar')) {
                        return { acao: 'CALL_EVENT', evento: penult.replace(/^%_?/, ''), variavelDestino: varDest || undefined };
                    }
                    /* Atalho direto para janelas: #Win.exists() / #Win.read() */
                    if (penult.startsWith('#') && segs.length === 2) {
                        const winIdD = penult.replace(/^#_?/, '');
                        if (ultLow === 'exists' || ultLow === 'existe') return { acao: 'WINDOW_EXISTS', alvo: winIdD, variavelDestino: varDest || undefined };
                        if (ultLow === 'read' || ultLow === 'ler') return { acao: 'READ_SUBTELA_STATES', subtelaId: winIdD };
                        if (ultLow === 'state' || ultLow === 'estado') return { acao: 'TAB_STATE', padraoUrl: '#_' + winIdD, frameSeletor: String(kw.frame || kw.iframe || ''), objetoVerificar: limparRefObj(pos[0] || kw.target || ''), regexExtrair: kw.regex || '', apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        if (ultLow === 'waitloaded' || ultLow === 'waitready') return { acao: 'TAB_WAIT_LOADED', padraoUrl: '#_' + winIdD, frameSeletor: String(kw.frame || kw.iframe || ''), timeoutMs: numOuVar(pos[0] ?? kw.timeoutMs, 12000), exigirNaoBranco: String(pos[1] ?? kw.requireNonBlank ?? 'true').toLowerCase() !== 'false', apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        if (ultLow === 'isblank') return { acao: 'TAB_IS_BLANK', padraoUrl: '#_' + winIdD, frameSeletor: String(kw.frame || kw.iframe || ''), apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        if (ultLow === 'hasobject') return { acao: 'TAB_HAS_OBJECT', padraoUrl: '#_' + winIdD, frameSeletor: String(kw.frame || kw.iframe || ''), objetoVerificar: limparRefObj(pos[0] || kw.target || ''), apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        if (ultLow === 'waitobject') return { acao: 'TAB_WAIT_OBJECT', padraoUrl: '#_' + winIdD, frameSeletor: String(kw.frame || kw.iframe || ''), objetoVerificar: limparRefObj(pos[0] || kw.target || ''), timeoutMs: numOuVar(pos[1] ?? kw.timeoutMs, 10000), apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        if (ultLow === 'verify') return { acao: 'TAB_VERIFY', padraoUrl: '#_' + winIdD, frameSeletor: String(kw.frame || kw.iframe || ''), objetoVerificar: limparRefObj(pos[0] || kw.target || ''), textoEsperado: kw.expected ?? pos[1] ?? '', regexExtrair: kw.regex || '', aguardarCargaMs: numOuVar(kw.waitMs ?? kw.timeoutMs ?? pos[2], 8000), apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        if (ultLow === 'close') return { acao: 'TAB_CLOSE', padraoUrl: '#_' + winIdD, apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        if (ultLow === 'title' || ultLow === 'titulo' || ultLow === 'url' || ultLow === 'status') {
                            return { acao: 'TAB_PROP', padraoUrl: '#_' + winIdD, prop: ultLow === 'titulo' ? 'title' : ultLow, aguardarMs: numOuVar(pos[0] ?? kw.waitMs ?? kw.timeoutMs, 0), valorPadrao: kw.default ?? kw.padrao, apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        }
                        if (ultLow === 'searchtext' || ultLow === 'buscartexto') {
                            return { acao: 'TAB_SEARCH_TEXT', padraoUrl: '#_' + winIdD, textoProcurar: pos[0] ?? kw.text ?? kw.texto ?? '', regexExtrair: kw.regex || '', frameSeletor: String(kw.frame || kw.iframe || ''), aguardarMs: numOuVar(pos[1] ?? kw.waitMs ?? kw.timeoutMs, 0), apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        }
                        if (ultLow === 'readobject' || ultLow === 'lerobjeto') {
                            return { acao: 'TAB_READ', padraoUrl: '#_' + winIdD, objetoVerificar: limparRefObj(pos[0] || kw.target || ''), atributo: String(pos[1] || kw.attr || 'Text'), frameSeletor: String(kw.frame || kw.iframe || ''), aguardarMs: numOuVar(pos[2] ?? kw.waitMs ?? kw.timeoutMs, 0), valorPadrao: kw.default ?? kw.padrao, apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        }
                        if (ultLow === 'waitchanged' || ultLow === 'aguardarmudanca') {
                            return { acao: 'TAB_WAIT_CHANGED', padraoUrl: '#_' + winIdD, prop: String(pos[0] || kw.prop || 'any'), timeoutMs: numOuVar(pos[1] ?? kw.timeoutMs ?? kw.waitMs, 10000), apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false', variavelDestino: varDest || undefined };
                        }
                        if (ultLow === 'watch' || ultLow === 'observar' || ultLow === 'on' || ultLow === 'bindevent' || ultLow === 'bind') {
                            return {
                                acao: 'TAB_WATCH',
                                padraoUrl: '#_' + winIdD,
                                condicao: String(kw.condicao || kw.condition || kw.when || (ultLow === 'on' || ultLow === 'bindevent' ? (pos[0] || 'loaded') : 'changed')),
                                evento: String(kw.evento || kw.event || kw.onEvent || (ultLow === 'on' || ultLow === 'bindevent' ? (pos[1] || '') : '')).replace(/^%_?/, ''),
                                variavel: String(kw.var || kw.variavel || (ultLow === 'bind' ? (pos[0] || '') : (ultLow === 'watch' || ultLow === 'observar' ? (pos[0] || '') : '')) || varDest || '').replace(/^(?:\$\$_?|\$_?|&_)/, ''),
                                prop: String(kw.prop || (ultLow === 'bind' ? (pos[1] || 'url') : 'url')),
                                objetoVerificar: limparRefObj(kw.target || kw.objeto || ''),
                                textoProcurar: String(kw.text || kw.texto || ''),
                                css: String(kw.css || kw.seletor || ''),
                                xpath: String(kw.xpath || ''),
                                tema: String(kw.tema || kw.theme || ''),
                                timeoutMs: numOuVar(kw.timeoutMs ?? kw.waitMs, 30000),
                                once: String(kw.once ?? 'false').toLowerCase() === 'true',
                                apenasFilhas: String(kw.onlyChildren ?? 'true').toLowerCase() !== 'false',
                                variavelDestino: varDest || undefined
                            };
                        }
                    }
                    /* Atalho direto para objeto DOM local: @Obj.click() / @Obj.fill("x") / @Obj.read() / @Obj.wait() / @Obj.exists() */
                    if (penult.startsWith('@') && segs.length >= 2) {
                        const objIdD = penult.replace(/^@_?/, '');
                        if (ultLow === 'click' || ultLow === 'clicar') return { acao: 'CLICK', objeto: objIdD, variavelResultado: varDest || undefined };
                        if (ultLow === 'pointerclick') return { acao: 'WEB_POINTER_CLICK', objeto: objIdD, variavelDestino: varDest || undefined };
                        if (ultLow === 'check' || ultLow === 'marcar') return { acao: 'CLICK_IF_UNCHECKED', objeto: objIdD, variavelResultado: varDest || undefined };
                        if (ultLow === 'fill' || ultLow === 'preencher' || ultLow === 'type') return { acao: 'POPULATE_TEXT', objeto: objIdD, texto: pos[0] !== undefined ? pos[0] : (kw.text ?? kw.texto ?? '') };
                        if (ultLow === 'read' || ultLow === 'ler' || ultLow === 'text' || ultLow === 'value' || ultLow === 'attr' || ultLow === 'exists' || ultLow === 'count' || ultLow === 'number') {
                            const attrM = (ultLow === 'read' || ultLow === 'ler' || ultLow === 'attr') ? (pos[0] || kw.attr || 'Own Text') : (ultLow === 'text' ? 'Text' : ultLow);
                            return {
                                acao: 'GET_ELEMENT_DETAIL',
                                objeto: objIdD,
                                atributo: attrM,
                                aguardarMs: numOuVar(kw.waitMs ?? kw.timeoutMs ?? (ultLow === 'text' || ultLow === 'value' || ultLow === 'exists' || ultLow === 'count' || ultLow === 'number' ? pos[0] : pos[1]), 0),
                                apenasVisiveis: String(kw.visible ?? kw.onlyVisible ?? 'false').toLowerCase() === 'true',
                                estabilizacaoMs: numOuVar(kw.stableMs ?? kw.estabilizacaoMs, 0),
                                regex: kw.regex || undefined,
                                valorPadrao: kw.default ?? kw.padrao,
                                variavelDestino: varDest || undefined
                            };
                        }
                        if (ultLow === 'readall') return { acao: 'WEB_READ_ALL', objeto: objIdD, atributo: pos[0] || 'Own Text', variavelDestino: varDest || undefined };
                        if (ultLow === 'wait' || ultLow === 'aguardar' || ultLow === 'esperar') return { acao: 'WAIT_ELEMENT', objeto: objIdD, timeoutMs: Number(pos[0] || kw.timeoutMs) || 10000 };
                        if (ultLow === 'waitgone') return { acao: 'WAIT_NOT_ELEMENT', objeto: objIdD, timeoutMs: Number(pos[0] || kw.timeoutMs) || 12000 };
                        if (ultLow === 'waitchange') return { acao: 'DOM_WAIT_CHANGE', objeto: objIdD, timeoutMs: Number(pos[0] || kw.timeoutMs) || 10000, variavelDestino: varDest || undefined };
                        if (ultLow === 'hover') return { acao: 'HOVER_ELEMENT', objeto: objIdD };
                        if (ultLow === 'sendkeys') return { acao: 'SEND_KEYS', tecla: pos[0] || 'Enter', objeto: objIdD };
                        if (ultLow === 'dispatch') return { acao: 'WEB_DISPATCH', objeto: objIdD, tipoEvento: pos[0] || 'input', opcoes: pos[1] || '{}', variavelDestino: varDest || undefined };
                        if (ultLow === 'rect' || ultLow === 'isvisible' || ultLow === 'isobscured') return { acao: 'WEB_RECT', modo: ultLow === 'isvisible' ? 'visivel' : (ultLow === 'isobscured' ? 'sobreposto' : 'rect'), objeto: objIdD, variavelDestino: varDest || undefined };
                        if (ultLow === 'dataset' || ultLow === 'setdataset') return { acao: 'WEB_DATASET', escrita: ultLow === 'setdataset', objeto: objIdD, chave: pos[0] || '', valor: pos[1] ?? '', variavelDestino: varDest || undefined };
                        if (ultLow === 'watch' || ultLow === 'onappear' || ultLow === 'ondisappear' || ultLow === 'on' || ultLow === 'bindevent' || ultLow === 'bind') {
                            const condW = String(kw.condicao || kw.condition || kw.when || (ultLow === 'onappear' ? 'appear' : (ultLow === 'ondisappear' ? 'disappear' : ((ultLow === 'on' || ultLow === 'bindevent') ? (pos[0] || 'exists') : 'exists'))));
                            const evtW = String(kw.evento || kw.event || kw.onEvent || ((ultLow === 'on' || ultLow === 'bindevent') ? (pos[1] || '') : '')).replace(/^%_?/, '');
                            const varW = String(kw.var || kw.variavel || (ultLow === 'bind' || ultLow === 'watch' ? (pos[0] || '') : '') || varDest || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                            const propW = String(kw.prop || (ultLow === 'bind' || ultLow === 'watch' ? (pos[1] || 'Text') : 'Text'));
                            return {
                                acao: 'DOM_WATCH_OBJECT',
                                objeto: objIdD,
                                condicao: condW,
                                evento: evtW,
                                variavel: varW,
                                propriedade: propW,
                                css: String(kw.css || kw.seletor || ''),
                                xpath: String(kw.xpath || ''),
                                tema: String(kw.tema || kw.theme || ''),
                                once: String(kw.once ?? 'false').toLowerCase() === 'true',
                                onRefresh: String(kw.onRefresh || ''),
                                variavelDestino: varDest || undefined
                            };
                        }
                        if (ultLow === 'state' || ultLow === 'estado' || ultLow === 'isloading' || ultLow === 'hastheme' || ultLow === 'matchescss' || ultLow === 'matchesxpath') {
                            return {
                                acao: 'DOM_OBJECT_STATE',
                                objeto: objIdD,
                                modo: ultLow,
                                css: String(kw.css || (ultLow === 'matchescss' ? (pos[0] || '') : '')),
                                xpath: String(kw.xpath || (ultLow === 'matchesxpath' ? (pos[0] || '') : '')),
                                tema: String(kw.tema || kw.theme || (ultLow === 'hastheme' ? (pos[0] || '') : '')),
                                aguardarMs: numOuVar(kw.waitMs ?? kw.timeoutMs, 0),
                                variavelDestino: varDest || undefined
                            };
                        }
                        if (ultLow === 'waitandsync') return { acao: 'DOM_WAIT_AND_SYNC', objeto: objIdD, variavel: String(pos[0] || kw.var || varDest || '').replace(/^(?:\$\$_?|\$_?|&_)/, ''), propriedade: String(pos[1] || kw.prop || 'Text'), timeoutMs: Number(pos[2] || kw.timeoutMs || 15000), variavelDestino: varDest || undefined };
                    }

                    /* Cadeia hierárquica geral `abc.x.y(args)` (página/contexto, janela, objeto, variável, rotina) */
                    return {
                        acao: 'CALL_PATH',
                        caminho: fn,
                        segmentos: segs,
                        argumentos: Object.keys(argumentosObj).length > 0 ? argumentosObj : undefined,
                        variavelDestino: varDest || undefined
                    };
                }
            }

            const mCallEv = exprDir.match(/^CALL_EVENT\s+["']?([A-Za-z0-9_.:-]+)["']?(?:\(\))?$/i);
            if (mCallEv) {
                return { acao: 'CALL_EVENT', evento: mCallEv[1], variavelDestino: varDest || undefined };
            }

            /* ADR-019: CALL flexível (CALL func, CALL Func (), CALL func arg1, arg2, CALL this.Func) */
            const mCallKw = exprDir.match(/^call\s+(?:this\.)?([A-Za-z0-9_.:-]+)(?:\s*\((.*)\)|\s+(.+))?$/i);
            if (mCallKw) {
                const restoArgs = mCallKw[2] !== undefined ? mCallKw[2] : (mCallKw[3] || '');
                let argsObjKw;
                if (restoArgs && restoArgs.trim()) {
                    const { pos: posKw, kw: kwKw } = parsearChamadaJg(restoArgs);
                    argsObjKw = Object.assign({}, kwKw);
                    if (posKw.length > 0) argsObjKw.__argsPosicionais = posKw;
                }
                return { acao: 'CALL_SUBFLOW', subfluxo: mCallKw[1], argumentos: argsObjKw, variavelDestino: varDest || undefined };
            }

            if (varDest) {
                const exprLow = exprDir.toLowerCase();
                const ehStringSimples = (exprDir.startsWith('"') && exprDir.endsWith('"') && !exprDir.slice(1, -1).includes('"'))
                    || (exprDir.startsWith("'") && exprDir.endsWith("'") && !exprDir.slice(1, -1).includes("'"));
                const ehPrimitivo = exprLow === 'true' || exprLow === 'false' || exprLow === 'null' || /^-?\d+(\.\d+)?$/.test(exprDir);
                const ehIdentVar = /^(?:\$|(?:this\.))?[A-Za-z_][A-Za-z0-9_.\-ºª]*$/i.test(exprDir);
                if (ehStringSimples || ehPrimitivo) {
                    return { acao: 'SET_VAR', variavel: varDest, valor: limparLiteralOuRef(exprDir) };
                }
                if (ehIdentVar) {
                    const nmLimpoV = removerChavesSigilosMarca(exprDir).replace(/^(?:\$|this\.)/i, '');
                    return { acao: 'SET_VAR', variavel: varDest, valor: '$' + nmLimpoV };
                }
                return { acao: 'EVAL_EXPRESSION', variavel: varDest, expressao: exprDir };
            }

            /* Chamada de rotina/método sem parênteses e sem CALL (ex.: MinhaRotina ou this.MinhaRotina ou Ctx::Rotina) */
            const mBareFn = exprDir.match(/^(?:this\.)?([A-Za-z_][A-Za-z0-9_:-]*)$/i);
            if (mBareFn && !/^(?:else|end|endif|endwhile|begin|try|catch|finally|default|pass|branch|do)$/i.test(mBareFn[1])) {
                return { acao: 'CALL_SUBFLOW', subfluxo: mBareFn[1] };
            }

            // Fallback: linha estilo rpa legado (somente se ação for reconhecida pelo motor; caso contrário sinaliza PARSER_ERROR explícito)
            const rpaPassos = this.compilarBlocoRpaParaPassos([raw]);
            const candRpa = rpaPassos[0] || null;
            const AudCls = (typeof self !== 'undefined' && self.JusGovMarcaAuditorParserProfundo) || (typeof window !== 'undefined' && window.JusGovMarcaAuditorParserProfundo) || null;
            const acoesOk = (AudCls && AudCls.ACOES_MOTOR_CONHECIDAS) ? AudCls.ACOES_MOTOR_CONHECIDAS : null;
            if (candRpa && candRpa.acao && (!acoesOk || acoesOk.has(String(candRpa.acao).toUpperCase()))) {
                return candRpa;
            }
            return { acao: 'PARSER_ERROR', codigoBruto: raw, motivo: `Sintaxe ou comando não reconhecido pelo parser: "${String(raw || '').slice(0, 90)}"` };
        }

        // Mantem retrocompatibilidade com blocos ```rpa antigos
        compilarBlocoRpaParaPassos(linhas) {
            const raizLista = [];
            const pilha = [{ tipo: 'RAIZ', lista: raizLista }];
            const listaAtual = () => pilha[pilha.length - 1].lista;
            for (let i = 0; i < linhas.length; i++) {
                let raw = String(linhas[i] || '').trim();
                if (!raw) continue;
                if (raw.startsWith('#')) { listaAtual().push({ acao: 'COMMENT', texto: raw.slice(1).trim() }); continue; }
                let desabilitado = false;
                if (/^DISABLE\s+/i.test(raw)) { desabilitado = true; raw = raw.replace(/^DISABLE\s+/i, '').trim(); }
                const mTok = raw.match(/^([A-Za-z0-9_]+)(?:\s+(.*))?$/);
                if (!mTok) continue;
                const cmd = mTok[1].toUpperCase();
                const resto = (mTok[2] || '').trim();
                if (cmd === 'END' || cmd === 'ENDREGION') { if (pilha.length > 1) pilha.pop(); continue; }
                if (cmd === 'ELSE') { const t = pilha[pilha.length - 1]; if (t && t.noIf) t.lista = t.noIf.senao; continue; }
                const parsed = parsearArgumentosLinhaRpa(resto);
                if (cmd === 'IF' || cmd === 'IF_CONDITION') {
                    const no = parsed.args.fx ? { acao: 'IF_CONDITION', fx: String(parsed.args.fx).replace(/^fx:/, ''), condicao: { fx: String(parsed.args.fx).replace(/^fx:/, '') }, entao: [], senao: [] } : { acao: 'IF_CONDITION', condicao: parsed.args, entao: [], senao: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no); pilha.push({ tipo: 'IF', lista: no.entao, noIf: no }); continue;
                }
                const passo = cmd === 'CALL' ? Object.assign({ acao: 'CALL_SUBFLOW', subfluxo: parsed.posicionais[0] || '' }, parsed.args) : Object.assign({ acao: cmd }, parsed.args);
                if (desabilitado) passo.desabilitado = true;
                listaAtual().push(passo);
            }
            return raizLista;
        }

        // =====================================================================
        // 4. SERIALIZADOR AST JSON -> MARKDOWN ESTRUTURADO OO (```jg)
        // =====================================================================
        serializarDadosParaMarkdown(dados) {
            const out = [];
            const globais = Array.isArray(dados && dados.variaveisGlobaisPreDefinidas) ? dados.variaveisGlobaisPreDefinidas : [];
            if (globais.length > 0) {
                out.push('## Globais Compartilhadas');
                out.push('| Nome | Tipo | Valor Inicial | Semaforo | Permissoes | Descricao |');
                out.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
                globais.forEach((g) => {
                    const s = g.semaforo || {};
                    out.push(`| ${escaparCelulaMd(g.nome)} | ${escaparCelulaMd(g.tipo || 'string')} | ${escaparCelulaMd(g.valorPadrao ?? '-')} | ${escaparCelulaMd(s.modo || 'rwlock')} | ${s.maxPermissoes || 1} | ${escaparCelulaMd(g.descricao || '')} |`);
                });
                out.push('');
            }

            const contextos = Array.isArray(dados && dados.contextos) ? dados.contextos : [];
            contextos.forEach((ctx) => {
                out.push(`# Contexto: ${ctx.id} - ${ctx.nome || ctx.id}`);
                out.push('');
                if (ctx.dataModificacao) out.push(`- data: ${ctx.dataModificacao}`);
                out.push(`- linguagemPadrao: ${ctx.linguagemPadrao || 'marca'}`);
                out.push(`- canal: ${ctx.canal || 'beta'}`);
                out.push(`- habilitado: ${ctx.habilitado !== false}`);
                out.push(`- urlsBase: ${(ctx.urlsBase || []).join(' | ')}`);
                out.push(`- escopoExecucao: ${ctx.escopoExecucao === 'guia_mestre' ? 'guia_mestre' : 'global_browser'}`);
                out.push(`- permitirExecucoesParalelas: ${ctx.permitirExecucoesParalelas === true}`);
                if (ctx.sempreAtivo !== undefined) out.push(`- sempreAtivo: ${ctx.sempreAtivo === true}`);
                out.push(`- modoPartida: ${ctx.modoPartida === 'auto_url' ? 'auto_url' : 'manual_guia'}`);
                out.push(`- dominiosAutoAtivacao: ${(ctx.dominiosAutoAtivacao || []).join(' | ')}`);
                out.push('');

                const pInit = ctx.parametrosInicializacao && typeof ctx.parametrosInicializacao === 'object' ? ctx.parametrosInicializacao : null;
                const varsInitObj = (pInit && pInit.variaveisIniciais && typeof pInit.variaveisIniciais === 'object') ? pInit.variaveisIniciais : {};
                const chavesInit = Object.keys(varsInitObj);
                if (pInit && (pInit.dialogoInicialId || pInit.modoPadrao || chavesInit.length > 0)) {
                    out.push('## Parametros de Inicializacao');
                    if (pInit.dialogoInicialId) out.push(`- dialogoInicialId: ${pInit.dialogoInicialId}`);
                    out.push(`- modoPadrao: ${pInit.modoPadrao || 'Perguntar'}`);
                    out.push(`- minimizarAoIniciar: ${pInit.minimizarAoIniciar !== false}`);
                    if (chavesInit.length > 0) {
                        out.push('');
                        out.push('| Variavel | Valor Inicial |');
                        out.push('| :--- | :--- |');
                        chavesInit.forEach((kI) => {
                            const vI = varsInitObj[kI];
                            out.push(`| ${escaparCelulaMd(kI)} | ${escaparCelulaMd(vI === '' ? '-' : String(vI ?? '-'))} |`);
                        });
                    }
                    out.push('');
                }

                const contratosCtx = Array.isArray(ctx.contratosParametros) ? ctx.contratosParametros.filter((ct) => ct && ct.clausula) : [];
                if (contratosCtx.length > 0) {
                    out.push('## Contratos de Parametros');
                    out.push('| Escopo | Alvo | Clausula | Severidade | Descricao |');
                    out.push('| :--- | :--- | :--- | :--- | :--- |');
                    contratosCtx.forEach((ct) => {
                        out.push(`| ${escaparCelulaMd(ct.escopo || 'contexto')} | ${escaparCelulaMd(ct.alvo || 'global')} | ${escaparCelulaMd(ct.clausula || '')} | ${escaparCelulaMd(ct.severidade || 'erro')} | ${escaparCelulaMd(ct.descricao || '')} |`);
                    });
                    out.push('');
                }

                const constsCtx = (ctx.constantesContexto && typeof ctx.constantesContexto === 'object') ? Object.values(ctx.constantesContexto) : [];
                if (constsCtx.length > 0) {
                    out.push('## Constantes Imutaveis');
                    out.push('| Nome | Tipo | Valor | Descricao |');
                    out.push('| :--- | :--- | :--- | :--- |');
                    constsCtx.forEach((ct) => {
                        if (!ct || !ct.nome) return;
                        const vOut = (ct.valor === '' || ct.valor === undefined || ct.valor === null) ? '-' : (typeof ct.valor === 'object' ? JSON.stringify(ct.valor) : String(ct.valor));
                        out.push(`| ${escaparCelulaMd(ct.nome)} | ${escaparCelulaMd(ct.tipo || typeof ct.valor)} | ${escaparCelulaMd(vOut)} | ${escaparCelulaMd(ct.descricao || '')} |`);
                    });
                    out.push('');
                }

                const varsPad = Object.assign({}, dados.variaveisPadrao || {}, (ctx.estadoInicial && ctx.estadoInicial.variaveis) || {});
                const chavesVar = Object.keys(varsPad);
                if (chavesVar.length > 0) {
                    out.push('## Propriedades e Estado Inicial');
                    out.push('| Variavel | Tipo | Valor Inicial |');
                    out.push('| :--- | :--- | :--- |');
                    chavesVar.forEach((k) => {
                        const v = varsPad[k];
                        const tp = typeof v === 'boolean' ? 'boolean' : (typeof v === 'number' ? 'number' : (typeof v === 'object' && v !== null ? 'json' : 'string'));
                        const vStr = tp === 'json' ? JSON.stringify(v) : (v === '' ? '-' : String(v ?? '-'));
                        out.push(`| ${escaparCelulaMd(k)} | ${tp} | ${escaparCelulaMd(vStr)} |`);
                    });
                    out.push('');
                }

                const intSem = Array.isArray(ctx.variaveisInternasSemaforo) ? ctx.variaveisInternasSemaforo : [];
                if (intSem.length > 0) {
                    out.push('## Variaveis Internas com Semaforo');
                    out.push('| Nome | Tipo | Semaforo | Permissoes | EsperaSeg | Descricao |');
                    out.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
                    intSem.forEach((v) => {
                        const s = v.semaforo || {};
                        out.push(`| ${escaparCelulaMd(v.nome)} | ${v.tipo || 'string'} | ${s.modo || 'rwlock'} | ${s.maxPermissoes || 1} | ${s.esperaSeg ?? 1} | ${escaparCelulaMd(v.descricao || '')} |`);
                    });
                    out.push('');
                }

                const bindsDom = Array.isArray(ctx.variaveisVinculadasDom) ? ctx.variaveisVinculadasDom : [];
                if (bindsDom.length > 0) {
                    out.push('## Vinculos de Variaveis DOM');
                    out.push('| Variavel | Objeto | Indice | Propriedade | Eventos | AoMudarRotina | Regex |');
                    out.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
                    bindsDom.forEach((b) => out.push(`| ${escaparCelulaMd(b.variavel)} | ${escaparCelulaMd(b.objeto)} | ${escaparCelulaMd(b.indice || '-')} | ${escaparCelulaMd(b.propriedade || 'text')} | ${escaparCelulaMd(b.eventos || 'auto')} | ${escaparCelulaMd(b.aoMudarRotina || '-')} | ${escaparCelulaMd(b.regex || '-')} |`));
                    out.push('');
                }

                const assocs = Array.isArray(ctx.variaveisGlobaisAssociadas) ? ctx.variaveisGlobaisAssociadas : [];
                if (assocs.length > 0) {
                    out.push('## Globais Associadas por Apelido');
                    out.push('| Apelido Local | Global Origem |');
                    out.push('| :--- | :--- |');
                    assocs.forEach((a) => out.push(`| ${escaparCelulaMd(a.apelido)} | ${escaparCelulaMd(a.globalNome)} |`));
                    out.push('');
                }

                const telas = ctx.telasDialogo && typeof ctx.telasDialogo === 'object' ? Object.values(ctx.telasDialogo) : [];
                if (telas.length > 0) {
                    out.push('## Telas e Dialogos Compactos');
                    out.push('');
                    telas.forEach((tl) => {
                        out.push(`### Tela: ${tl.id} - ${tl.titulo || tl.id}`);
                        out.push(`- compacta: ${tl.compacta !== false}`);
                        out.push(`- botoes: ${(tl.botoes || ['OK', 'Cancel']).join(' | ')}`);
                        out.push('| Variavel | Tipo | Rotulo | Opcoes | Grupo |');
                        out.push('| :--- | :--- | :--- | :--- | :--- |');
                        (tl.campos || []).forEach((cp) => {
                            out.push(`| ${cp.variavel} | ${cp.tipo || 'text'} | ${escaparCelulaMd(cp.rotulo || cp.variavel)} | ${escaparCelulaMd((cp.opcoes || []).join(', ') || '-')} | ${escaparCelulaMd(cp.grupo || '-')} |`);
                        });
                        out.push('');
                    });
                }

                const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
                if (subtelas.length > 0) {
                    out.push('## Subtelas, Subframes & Estados');
                    out.push('| ID | Tipo | Pai | Nome | Rotas | Excluir Rotas |');
                    out.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
                    subtelas.forEach((st) => {
                        out.push(`| ${st.id} | ${st.tipoContainer || 'janela'} | ${st.paiSubtelaId || '-'} | ${escaparCelulaMd(st.nome || st.id)} | ${escaparCelulaMd((st.rotas || []).join(', '))} | ${escaparCelulaMd((st.excluirRotas || []).join(', ') || '-')} |`);
                    });
                    out.push('');

                    const todosEst = [];
                    const todasReg = [];
                    subtelas.forEach((st) => {
                        (st.estadosSubtela || []).forEach((e) => todosEst.push(Object.assign({ _st: st.id }, e)));
                        (st.subframesRegioes || []).forEach((r) => todasReg.push(Object.assign({ _st: st.id }, r)));
                    });
                    if (todosEst.length > 0) {
                        out.push('### Estados Declarativos das Subtelas');
                        out.push('| Subtela | ID Estado | Variavel | Fonte | Objeto | Regex | Grupo |');
                        out.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
                        todosEst.forEach((e) => out.push(`| ${e._st} | ${e.id} | ${e.variavel || e.id} | ${e.fonte || 'objeto_dom'} | ${e.objeto || '-'} | ${escaparCelulaMd(e.regex || '-')} | ${e.grupo || 1} |`));
                        out.push('');
                    }
                    if (todasReg.length > 0) {
                        out.push('### Subframes & Regioes');
                        out.push('| Subtela | ID Regiao | Tipo | Nome | Seletor |');
                        out.push('| :--- | :--- | :--- | :--- | :--- |');
                        todasReg.forEach((r) => out.push(`| ${r._st} | ${r.id} | ${r.tipo || 'div'} | ${escaparCelulaMd(r.nome || r.id)} | ${escaparCelulaMd(r.seletor || '')} |`));
                        out.push('');
                    }
                }

                const objs = ctx.repositorioObjetos || {};
                const objIds = Object.keys(objs);
                if (objIds.length > 0) {
                    out.push('## Objetos DOM');
                    out.push('| ID | Subtela | Tipo | Seletor | Descricao |');
                    out.push('| :--- | :--- | :--- | :--- | :--- |');
                    objIds.forEach((id) => {
                        const o = objs[id] || {};
                        const sels = Array.isArray(o.seletores) && o.seletores.length > 0 ? o.seletores : [];
                        sels.forEach((s) => {
                            const tpU = String(s.tipo || 'CSS').toUpperCase(); const tp = tpU.includes('XPATH') ? 'XPATH' : (tpU.includes('TEXT') ? 'TEXT' : 'CSS');
                            out.push(`| ${id} | ${o.subtelaId || 'tela_principal'} | ${tp} | ${escaparCelulaMd(s.expressao || '')} | ${escaparCelulaMd(o.descricao || id)} |`);
                        });
                    });
                    out.push('');
                }

                const todasMatrizes = Object.assign({}, (ctx.matrizes && typeof ctx.matrizes === 'object') ? ctx.matrizes : {});

                Object.keys(todasMatrizes).forEach((idMat) => {
                    const linhasMat = Array.isArray(todasMatrizes[idMat]) ? todasMatrizes[idMat] : [];
                    if (linhasMat.length === 0) return;
                    const colsMat = Object.keys(linhasMat[0]);
                    if (colsMat.length === 0) return;
                    out.push(`## Tabela: ${idMat}`);
                    out.push('| ' + colsMat.map((c) => escaparCelulaMd(c)).join(' | ') + ' |');
                    out.push('| ' + colsMat.map(() => ':---').join(' | ') + ' |');
                    linhasMat.forEach((r) => {
                        out.push('| ' + colsMat.map((c) => { const v = r[c]; return escaparCelulaMd(v === '' || v === undefined || v === null ? '-' : v); }).join(' | ') + ' |');
                    });
                    out.push('');
                });

                const evsCtx = Array.isArray(ctx.eventos) ? ctx.eventos : [];
                if (evsCtx.length > 0) {
                    out.push('## Eventos');
                    out.push('| ID | Ativo | Categoria | Alvo | TipoEvento | Modo | Comandos | Executar1xPor | EventoPai |');
                    out.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
                    evsCtx.forEach((ev) => {
                        if (!ev || !ev.id) return;
                        const catOut = ev.alvoTipo || ev.categoriaAlvo || 'janela';
                        const alvoOut = catOut === 'objeto' ? (ev.objetoId || ev.alvoId || '-') : (ev.subtelaId || ev.alvoId || '-');
                        const paiOut = ev.eventoPaiId || ev.eventoPai || '-';
                        out.push(`| ${escaparCelulaMd(ev.id)} | ${ev.ativo !== false} | ${escaparCelulaMd(catOut)} | ${escaparCelulaMd(alvoOut)} | ${escaparCelulaMd(ev.tipoEvento || 'abertura')} | ${escaparCelulaMd(ev.modoExecucao || 'sequencial')} | ${escaparCelulaMd((ev.comandos || []).join(', ') || '-')} | ${escaparCelulaMd(ev.executarUmaVezPor || '-')} | ${escaparCelulaMd(paiOut)} |`);
                    });
                    out.push('');
                }

                const cmdsRaw = Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : [];
                const cmdsMap = new Map();
                cmdsRaw.forEach((cm) => { if (cm && cm.id) cmdsMap.set(cm.id, cm); });
                const cmds = Array.from(cmdsMap.values());
                cmds.forEach((cmd) => {
                    const ehInt = cmd.tipoRotina === 'interna';
                    out.push(`## Metodo ${ehInt ? 'Interno' : 'Primario'}: ${cmd.id} - ${cmd.nome || cmd.id}`);
                    out.push(`- subtela: ${cmd.subtelaId || 'tela_principal'}`);
                    out.push(`- gatilho: ${cmd.gatilho || 'manual'}`);
                    out.push(`- ativo: ${cmd.ativo !== false}`);
                    out.push(`- concorrencia: ${cmd.execucaoParalela ? 'paralela' : 'sequencial'}`);
                    if (Array.isArray(cmd.urlsAlvo) && cmd.urlsAlvo.length > 0) out.push(`- rotas: ${cmd.urlsAlvo.join(' | ')}`);
                    if (cmd.quandoTarefa) out.push(`- quandoTarefa: ${cmd.quandoTarefa}`);
                    if (cmd.quandoMovimento) out.push(`- quandoMovimento: ${cmd.quandoMovimento}`);
                    if (cmd.quandoObjetoExiste) out.push(`- quandoObjetoExiste: ${cmd.quandoObjetoExiste}`);
                    if (cmd.quandoObjetoAusente) out.push(`- quandoObjetoAusente: ${cmd.quandoObjetoAusente}`);
                    if (cmd.quandoTextoPagina) out.push(`- quandoTextoPagina: ${cmd.quandoTextoPagina}`);
                    if (cmd.quandoNaoTextoPagina) out.push(`- quandoNaoTextoPagina: ${cmd.quandoNaoTextoPagina}`);
                    if (cmd.quandoTituloPagina) out.push(`- quandoTituloPagina: ${cmd.quandoTituloPagina}`);
                    if (cmd.quandoObjetoNumero) out.push(`- quandoObjetoNumero: ${cmd.quandoObjetoNumero}`);
                    if (cmd.quandoFrame) out.push(`- quandoFrame: ${cmd.quandoFrame}`);
                    if (cmd.quandoObjetoEvento) out.push(`- quandoObjetoEvento: ${cmd.quandoObjetoEvento}`);
                    if (cmd.executarUmaVezPor) out.push(`- executarUmaVezPor: ${cmd.executarUmaVezPor}`);
                    if (cmd.parametrosEntrada) out.push(`- parametrosEntrada: ${cmd.parametrosEntrada}`);
                    if (cmd.retornoSaida) out.push(`- retornoSaida: ${cmd.retornoSaida}`);
                    if (cmd.contrato) out.push(`- contrato: ${cmd.contrato}`);
                    if (Array.isArray(cmd.variaveisLocais) && cmd.variaveisLocais.length > 0) {
                        const locTxt = cmd.variaveisLocais.filter((v) => v && v.nome).map((v) => `${v.nome}:${v.tipo || 'string'}=${JSON.stringify(v.valor ?? '')}`).join(', ');
                        if (locTxt) out.push(`- variaveisLocais: ${locTxt}`);
                    }
                    if (cmd.descricao && cmd.descricao !== cmd.nome) out.push(`- descricao: ${cmd.descricao}`);
                    out.push('');
                    out.push('```marca');
                    out.push(...this.serializarPassosParaMarca(cmd.passos || [], 0, cmd));
                    out.push('```');
                    out.push('');
                });
            });
            return out.join('\n');
        }

        serializarPassosParaRpa(passos, nivel = 0) {
            return this.serializarPassosParaJg(passos, nivel);
        }

        serializarPassosParaJg(passos, nivel = 0) {
            const pad = '  '.repeat(nivel);
            const linhas = [];
            (passos || []).forEach((p) => {
                if (!p || typeof p !== 'object') return;
                const _idxIni = linhas.length;
                const _emitir = () => {
                const pref = (p.desabilitado || p.desativado) ? 'off ' : '';
                const ac = String(p.acao || '').toUpperCase();

                const fmtAlvoObj = (ob) => {
                    const s = String(ob || '').trim().replace(/^@_?/, '').replace(/^obj\./i, '');
                    return /^[A-Za-z_][A-Za-z0-9_\[\].ºª-]*$/.test(s) ? `@_${s}` : formatarStrJg(s);
                };

                if (ac === 'PARSER_ERROR') { linhas.push(`${pad}${p.codigoBruto || ('// PARSER_ERROR: ' + (p.motivo || ''))}`); return; }
                if (ac === 'COMMENT') {
                    const txtC = String(p.texto || '');
                    if (p.modo === 'bloco' || txtC.includes('\n')) {
                        const partesC = txtC.split(/\r?\n/);
                        if (partesC.length <= 1) {
                            linhas.push(`${pad}/* ${txtC.trim()} */`);
                        } else {
                            linhas.push(`${pad}/* ${partesC[0]}`);
                            for (let ci = 1; ci < partesC.length; ci++) {
                                linhas.push(`${pad}   ${partesC[ci]}${ci === partesC.length - 1 ? ' */' : ''}`);
                            }
                        }
                    } else {
                        linhas.push(`${pad}// ${txtC}`);
                    }
                    return;
                }
                if (ac === 'GROUP') {
                    const nomeG = String(p.nome || '').trim();
                    linhas.push(`${pad}${pref}block${nomeG ? ' ' + formatarStrJg(nomeG) : ''} {`);
                    linhas.push(...this.serializarPassosParaJg(p.passos || [], nivel + 1));
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'REGION') {
                    linhas.push(`${pad}${pref}region ${formatarStrJg(p.nome || 'Regiao')} {`);
                    linhas.push(...this.serializarPassosParaJg(p.passos || [], nivel + 1));
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'IF_CONDITION') {
                    const cIf = p.condicao || {};
                    const fx = p.fx || cIf.fx;
                    let condStr = fx;
                    if (!condStr) {
                        const opIf = String(cIf.operador || 'igual');
                        const esqIf = cIf.variavel || cIf.esquerdo || cIf.esquerda || '';
                        const dirIf = cIf.direitaVariavel ? cIf.direitaVariavel : formatarStrJg(cIf.direita !== undefined ? cIf.direita : (cIf.direito ?? ''));
                        if (opIf === 'existeElemento') condStr = `web.exists(@_${String(cIf.objeto || '').replace(/^@_?/, '').replace(/^obj\./i, '')})`;
                        else if (opIf === 'naoExisteElemento') condStr = `!web.exists(@_${String(cIf.objeto || '').replace(/^@_?/, '').replace(/^obj\./i, '')})`;
                        else if (opIf === 'truthy' || opIf === 'nao_vazio') condStr = `!isBlank(${esqIf || 'false'})`;
                        else if (opIf === 'falsy' || opIf === 'vazio') condStr = `isBlank(${esqIf || '""'})`;
                        else if (opIf === 'diferente' || opIf === '!=') condStr = `${esqIf} != ${dirIf}`;
                        else if (opIf === 'contem') condStr = `contains(${esqIf}, ${dirIf})`;
                        else if (opIf === 'maior' || opIf === '>') condStr = `${esqIf} > ${dirIf}`;
                        else if (opIf === 'menor' || opIf === '<') condStr = `${esqIf} < ${dirIf}`;
                        else if (opIf === 'maiorigual' || opIf === '>=') condStr = `${esqIf} >= ${dirIf}`;
                        else if (opIf === 'menorigual' || opIf === '<=') condStr = `${esqIf} <= ${dirIf}`;
                        else condStr = `${esqIf || 'true'} == ${dirIf}`;
                    }
                    linhas.push(`${pad}${pref}if (${condStr}) {`);
                    linhas.push(...this.serializarPassosParaJg(p.entao || [], nivel + 1));
                    if (Array.isArray(p.senao) && p.senao.length > 0) {
                        linhas.push(`${pad}} else {`);
                        linhas.push(...this.serializarPassosParaJg(p.senao, nivel + 1));
                    }
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'SWITCH') {
                    const exprSwRaw = String(p.expressao || '').trim();
                    const exprSwFmt = /^\$[A-Za-z_][A-Za-z0-9_-]*$/.test(exprSwRaw)
                        ? exprSwRaw
                        : (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(exprSwRaw) ? ('$' + exprSwRaw) : formatarStrJg(exprSwRaw));
                    linhas.push(`${pad}${pref}switch (${exprSwFmt}) {`);
                    (p.casos || []).forEach((cs) => {
                        if (cs.tipo === 'padrao') linhas.push(`${pad}  default:`);
                        else linhas.push(`${pad}  case ${cs.tipo === 'contem' ? '~' : (cs.tipo === 'comecacom' ? '^' : '')}${formatarStrJg(cs.valor ?? '')}:`);
                        linhas.push(...this.serializarPassosParaJg(cs.passos || [], nivel + 2));
                    });
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'LOOP_DO_WHILE') {
                    linhas.push(`${pad}${pref}do {`);
                    linhas.push(...this.serializarPassosParaJg(p.passos || [], nivel + 1));
                    linhas.push(`${pad}} while (${p.fx || 'false'})${p.maxIteracoes && Number(p.maxIteracoes) !== 100 ? ' max=' + p.maxIteracoes : ''}`);
                    return;
                }
                if (ac === 'CODE_BLOCK') {
                    linhas.push(`${pad}${pref}code {`);
                    String(p.codigo || '').split(/\r?\n/).forEach((lC) => linhas.push(`${pad}  ${lC}`));
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'LOOP_WHILE') {
                    linhas.push(`${pad}${pref}while (${p.fx || 'true'}) max=${p.maxIteracoes || 100} {`);
                    linhas.push(...this.serializarPassosParaJg(p.passos || [], nivel + 1));
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'LOOP_FOREACH') {
                    const itNmF = String(p.variavelItem || 'item').replace(/^\$/, '');
                    linhas.push(`${pad}${pref}for ($${itNmF} of ${p.expressaoLista || (p.variavelLista ? '$' + String(p.variavelLista).replace(/^\$/, '') : (p.lista || 'lista'))}) {`);
                    linhas.push(...this.serializarPassosParaJg(p.passos || [], nivel + 1));
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'LOOP_RANGE') {
                    linhas.push(`${pad}${pref}for (${p.variavelIndice || 'i'} = ${p.de ?? 0}..${p.ate ?? 10}) {`);
                    linhas.push(...this.serializarPassosParaJg(p.passos || [], nivel + 1));
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'TRY_CATCH' || ac === 'ERROR_BLOCK') {
                    linhas.push(`${pad}${pref}try ${formatarStrJg(p.nome || 'Bloco')} onError=${formatarStrJg(p.modoErro || 'continue')} {`);
                    linhas.push(...this.serializarPassosParaJg(p.tentar || [], nivel + 1));
                    if (Array.isArray(p.capturar) && p.capturar.length > 0) {
                        linhas.push(`${pad}} catch ($${String(p.variavelErro || 'v_LastError').replace(/^\$/, '')}) {`);
                        linhas.push(...this.serializarPassosParaJg(p.capturar, nivel + 1));
                    }
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'RETRY_BLOCK') {
                    linhas.push(`${pad}${pref}retry(times=${p.vezes || 3}, waitMs=${p.esperaMs || 1000}, backoff=${formatarStrJg(p.backoff || 'linear')}, maxWaitMs=${p.maxEsperaMs || 5000}) {`);
                    linhas.push(...this.serializarPassosParaJg(p.passos || [], nivel + 1));
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'ONCE_PER_KEY') {
                    linhas.push(`${pad}${pref}oncePerKey(${formatarStrJg(p.chave || '')}) {`);
                    linhas.push(...this.serializarPassosParaJg(p.passos || [], nivel + 1));
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'TAB_SCOPE') {
                    linhas.push(`${pad}${pref}tab.on(${p.tabRef || 'tab'}) {`);
                    linhas.push(...this.serializarPassosParaJg(p.passos || [], nivel + 1));
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'IF_WEB_CONTAINS') {
                    const dpWc = p.variavelDestino ? `$${String(p.variavelDestino).replace(/^\$/, '')} = ` : '';
                    const tgtWc = p.objeto ? `, target=${fmtAlvoObj(p.objeto)}` : '';
                    const rxWc = p.regex ? `, regex=${formatarStrJg(p.regex)}` : '';
                    linhas.push(`${pad}${pref}${dpWc}web.contains(${formatarStrJg(p.texto || '')}${tgtWc}${rxWc})`);
                    return;
                }
                if (ac === 'PARALLEL') {
                    linhas.push(`${pad}${pref}parallel(mode=${formatarStrJg(p.modo || 'allSettled')}) {`);
                    (p.ramos || []).forEach((rm) => {
                        linhas.push(`${pad}  branch {`);
                        linhas.push(...this.serializarPassosParaJg(Array.isArray(rm) ? rm : (rm.passos || []), nivel + 2));
                        linhas.push(`${pad}  }`);
                    });
                    linhas.push(`${pad}}`);
                    return;
                }

                const fmtVarSig = (v) => {
                    const rawV = String(v || '').trim();
                    if (rawV.startsWith('&_') || rawV.startsWith('$$_')) return rawV;
                    const s = rawV.replace(/^(?:\$\$_?|\$_?)/, '');
                    return s ? `$_${s}` : '';
                };
                const destRaw = p.variavelDestino || p.variavelResultado || p.itemDestino || p.botaoDestino;
                const destPref = destRaw ? `${fmtVarSig(destRaw)} = ` : '';
                const enModoTab = (m) => ({ igual: 'equal', diferente: 'notEqual', sempre: 'always' }[m] || m || 'equal');
                const enAcaoTab = (a) => ({ clicar_e_fechar: 'clickAndClose', preencher: 'fill', fechar: 'close' }[a] || a || 'clickAndClose');
                const enOpTab = (o) => ({ contem: 'contains', igual: 'equal', comecacom: 'startsWith' }[o] || o || 'equal');
                const enOpGlob = (o) => ({ se_diferente: 'ifDifferent', definir: 'set' }[o] || o || 'set');
                if (ac === 'SET_VAR') { linhas.push(`${pad}${pref}${fmtVarSig(p.variavel)} = ${formatarStrJg(p.valor)}`); return; }
                if (ac === 'EVAL_EXPRESSION') { linhas.push(`${pad}${pref}${p.variavel ? fmtVarSig(p.variavel) + ' = ' : ''}${p.expressao || ''}`); return; }
                if (ac === 'VAR_INC') { linhas.push(`${pad}${pref}${fmtVarSig(p.variavel)} += ${p.valor ?? 1}`); return; }
                if (ac === 'VAR_DEC') { linhas.push(`${pad}${pref}${fmtVarSig(p.variavel)} -= ${p.valor ?? 1}`); return; }
                if (ac === 'CALL_PATH') {
                    const argsCp = (p.argumentos && Array.isArray(p.argumentos.__argsPosicionais)) ? p.argumentos.__argsPosicionais.map((a) => formatarStrJg(a)).join(', ') : '';
                    linhas.push(`${pad}${pref}${destPref}${p.caminho || (Array.isArray(p.segmentos) ? p.segmentos.join('.') : '')}(${argsCp})`);
                    return;
                }
                if (ac === 'CALL_SUBFLOW') { const argsSub = (p.argumentos && Array.isArray(p.argumentos.__argsPosicionais)) ? p.argumentos.__argsPosicionais.map((a) => formatarStrJg(a)).join(', ') : ''; linhas.push(`${pad}${pref}${p.variavelDestino ? `${fmtVarSig(p.variavelDestino)} = ` : ''}${p.subfluxo}(${argsSub})`); return; }
                if (ac === 'CALL_EVENT') { linhas.push(`${pad}${pref}${p.variavelDestino ? `${p.variavelDestino} = ` : ''}event.trigger(${formatarStrJg(p.evento || '')})`); return; }
                if (ac === 'SET_STATUS') { linhas.push(`${pad}${pref}status(${formatarStrJg(p.substatus || p.status || '')})`); return; }
                if (ac === 'WAIT_MS') { linhas.push(`${pad}${pref}wait(${p.ms || 250})`); return; }

                if (ac === 'BIND_VAR_DOM') { linhas.push(`${pad}${pref}bind(${p.variavel}, ${p.objeto === '__page__' ? '"__page__"' : fmtAlvoObj(p.objeto)}, ${formatarStrJg(p.propriedade || 'Text')}, event=${formatarStrJg(p.eventos || 'auto')}${p.aoMudarSubfluxo ? `, routine=${formatarStrJg(p.aoMudarSubfluxo)}` : ''}${p.regex ? `, regex=${formatarStrJg(p.regex)}` : ''})`); return; }
                if (ac === 'CLICK') { linhas.push(`${pad}${pref}${p.variavelResultado ? `${fmtVarSig(p.variavelResultado)} = ` : ''}web.click(${fmtAlvoObj(p.objeto)})`); return; }
                if (ac === 'CLICK_IF_UNCHECKED') { linhas.push(`${pad}${pref}${p.variavelResultado ? `${fmtVarSig(p.variavelResultado)} = ` : ''}web.check(${fmtAlvoObj(p.objeto)})`); return; }
                if (ac === 'POPULATE_TEXT') { linhas.push(`${pad}${pref}web.fill(${fmtAlvoObj(p.objeto)}, ${formatarStrJg(p.texto ?? '')})`); return; }
                if (ac === 'GET_ELEMENT_DETAIL') { linhas.push(`${pad}${pref}${destPref}web.read(${fmtAlvoObj(p.objeto)}, ${formatarStrJg(p.atributo || 'Own Text')})`); return; }
                if (ac === 'WEB_READ_ALL') { linhas.push(`${pad}${pref}${destPref}web.readAll(${fmtAlvoObj(p.objeto)}, ${formatarStrJg(p.atributo || 'Own Text')})`); return; }
                if (ac === 'WEB_CLICK_MATCHING') { linhas.push(`${pad}${pref}${destPref}web.clickMatching(${fmtAlvoObj(p.objeto)}, ${formatarStrJg(p.regex || '')}, attr=${formatarStrJg(p.atributo || 'title')}${p.excluirRegex ? `, excludeRegex=${formatarStrJg(p.excluirRegex)}` : ''}${p.delayMs !== undefined && Number(p.delayMs) !== 120 ? `, delayMs=${Number(p.delayMs)}` : ''}${typeof p.limite === 'number' ? `, limit=${p.limite}` : ''}${p.ignoreCase === false ? ', ignoreCase=false' : ''})`); return; }
                if (ac === 'WAIT_ELEMENT') { linhas.push(`${pad}${pref}web.wait(${fmtAlvoObj(p.objeto)}, ${p.timeoutMs || 10000})`); return; }
                if (ac === 'WAIT_NOT_ELEMENT') { linhas.push(`${pad}${pref}web.waitGone(${fmtAlvoObj(p.objeto)}, ${p.timeoutMs || 12000})`); return; }
                if (ac === 'DOM_WAIT_CHANGE') { linhas.push(`${pad}${pref}${destPref}web.waitChange(${fmtAlvoObj(p.objeto)}, ${p.timeoutMs || 10000}${p.atributo && p.atributo !== 'Own Text' ? `, attr=${formatarStrJg(p.atributo)}` : ''})`); return; }
                if (ac === 'UI_ENSURE_OPEN') { linhas.push(`${pad}${pref}${destPref}web.ensureOpen(${fmtAlvoObj(p.objeto)}, ${fmtAlvoObj(p.indicador || '')}, ${p.timeoutMs || 5000})`); return; }
                if (ac === 'UI_ENSURE_CLOSED') { linhas.push(`${pad}${pref}${destPref}web.ensureClosed(${fmtAlvoObj(p.objeto)}, ${fmtAlvoObj(p.indicador || '')}, ${p.timeoutMs || 5000})`); return; }
                if (ac === 'CLICK_LINK') { linhas.push(`${pad}${pref}web.clickText(${fmtAlvoObj(p.objetoMenu)}, ${formatarStrJg(p.texto || '')}${p.modo && p.modo !== 'cascata' ? `, mode=${formatarStrJg(p.modo)}` : ''})`); return; }
                if (ac === 'READ_SUBTELA_STATES') { linhas.push(`${pad}${pref}subscreen.read(${formatarStrJg(p.subtelaId || '')})`); return; }
                if (ac === 'TABLE_LOOKUP') { linhas.push(`${pad}${pref}${p.destinoEncontrada ? `${fmtVarSig(p.destinoEncontrada)} = ` : ''}table.${p.tabela || 'tabelaDados'}.lookup(${formatarStrJg(p.colunaBusca || '')}, ${formatarStrJg(p.valorBusca || '')}, operator=${formatarStrJg(enOpTab(p.operador))}, map=${formatarStrJg(p.mapearColunas || '')})`); return; }
                if (ac === 'REGEX_PARSE') { linhas.push(`${pad}${pref}${destPref}regex.parse(${fmtVarSig(p.variavelFonte)}, ${formatarStrJg(p.padrao || '')}, ${p.grupo ?? 1})`); return; }
                if (ac === 'REGEX_REPLACE') { linhas.push(`${pad}${pref}${destPref}regex.replace(${fmtVarSig(p.variavelFonte)}, ${formatarStrJg(p.padrao || '')}, ${formatarStrJg(p.substituto ?? '')})`); return; }
                if (ac === 'DOM_WATCH_OBJECT') { linhas.push(`${pad}${pref}${destPref}dom.watchObject(${fmtAlvoObj(p.objeto)}, var=${p.variavel ? fmtVarSig(p.variavel) : '""'}, prop=${formatarStrJg(p.propriedade || 'Text')}${p.regex ? `, regex=${formatarStrJg(p.regex)}` : ''}${p.onRefresh ? `, onRefresh=${formatarStrJg(p.onRefresh)}` : ''}${p.once ? ', once=true' : ''})`); return; }
                if (ac === 'DOM_WAIT_AND_SYNC') { linhas.push(`${pad}${pref}${destPref}dom.waitAndSync(${fmtAlvoObj(p.objeto)}, ${p.variavel ? fmtVarSig(p.variavel) : '""'}, ${formatarStrJg(p.propriedade || 'Text')}, ${Number(p.timeoutMs || 15000)})`); return; }
                if (ac === 'DOM_REFRESH_BINDINGS') { linhas.push(`${pad}${pref}${destPref}dom.refreshBindings(${p.objeto ? fmtAlvoObj(p.objeto) : ''})`); return; }
                if (ac === 'DOM_UNWATCH_OBJECT') { linhas.push(`${pad}${pref}${p.todos ? 'dom.unwatchAll()' : `dom.unwatchObject(${formatarStrJg(p.obsId || '')})`}`); return; }
                if (ac === 'WEB_SHADOW') { linhas.push(`${pad}${pref}${destPref}${p.todos ? 'web.shadowAll' : 'web.shadow'}(${formatarStrJg(p.host || '')}, ${formatarStrJg(p.seletor || '')})`); return; }
                if (ac === 'WEB_IN_FRAME') { linhas.push(`${pad}${pref}${destPref}web.inFrame(${formatarStrJg(p.iframe || '')}, ${formatarStrJg(p.seletor || '')}${p.acaoFrame && p.acaoFrame !== 'query' ? `, ${formatarStrJg(p.acaoFrame)}` : ''})`); return; }
                if (ac === 'WEB_POINTER_CLICK') { linhas.push(`${pad}${pref}${destPref}web.pointerClick(${fmtAlvoObj(p.objeto)})`); return; }
                if (ac === 'WEB_DISPATCH') { linhas.push(`${pad}${pref}${destPref}web.dispatch(${fmtAlvoObj(p.objeto)}, ${formatarStrJg(p.tipoEvento || 'input')}, ${typeof p.opcoes === 'string' ? p.opcoes : JSON.stringify(p.opcoes || {})})`); return; }
                if (ac === 'WEB_RECT') { const fnR = p.modo === 'visivel' ? 'web.isVisible' : (p.modo === 'sobreposto' ? 'web.isObscured' : 'web.rect'); linhas.push(`${pad}${pref}${destPref}${fnR}(${fmtAlvoObj(p.objeto)})`); return; }
                if (ac === 'WEB_DATASET') { linhas.push(`${pad}${pref}${destPref}${p.escrita ? `web.setDataset(${fmtAlvoObj(p.objeto)}, ${formatarStrJg(p.chave || '')}, ${formatarStrJg(p.valor ?? '')})` : `web.dataset(${fmtAlvoObj(p.objeto)}${p.chave ? ', ' + formatarStrJg(p.chave) : ''})`}`); return; }
                if (ac === 'DOM_WEAK_META') { const opW = p.operacao || 'isseen'; const mapaW = { metaset: 'metaSet', metaget: 'metaGet', markseen: 'markSeen', isseen: 'isSeen' }; linhas.push(`${pad}${pref}${destPref}dom.${mapaW[opW] || opW}(${fmtAlvoObj(p.objeto)}${p.chave ? ', ' + formatarStrJg(p.chave) : ''}${opW === 'metaset' ? ', ' + formatarStrJg(p.valor ?? '') : ''})`); return; }
                if (ac === 'FSM_DEFINE') { linhas.push(`${pad}${pref}${destPref}fsm.define(${formatarStrJg(p.maquinaId || 'padrao')}, ${p.definicao || '{}'})`); return; }
                if (ac === 'FSM_TRANSITION') { linhas.push(`${pad}${pref}${destPref}fsm.transition(${formatarStrJg(p.maquinaId || 'padrao')}, ${formatarStrJg(p.evento || '')})`); return; }
                if (ac === 'FSM_STATE') { linhas.push(`${pad}${pref}${destPref}fsm.state(${formatarStrJg(p.maquinaId || 'padrao')})`); return; }
                if (ac === 'SIGNAL_SET') { linhas.push(`${pad}${pref}${destPref}${p.apenasCriar ? 'signal.create' : 'signal.set'}(${formatarStrJg(p.nome || '')}, ${formatarStrJg(p.valor ?? '')})`); return; }
                if (ac === 'SIGNAL_GET') { linhas.push(`${pad}${pref}${destPref}signal.get(${formatarStrJg(p.nome || '')})`); return; }
                if (ac === 'SCHEMA_VALIDATE') { linhas.push(`${pad}${pref}${destPref}schema.validate(${p.dados || '{}'}, ${p.esquema || '{}'})`); return; }
                if (ac === 'FN_TRANSFORM') { linhas.push(`${pad}${pref}${destPref}fn.${p.operacao || 'filter'}(${p.entrada || '[]'}, ${formatarStrJg(p.argumento ?? '')})`); return; }
                if (ac === 'AGUARDAR_ELEMENTOS') { linhas.push(`${pad}${pref}${destPref}waitForElements(${fmtAlvoObj(p.alvo || '')}, stabilizeMs=${Number(p.estabilizacaoMs ?? 250)}, visibleOnly=${Boolean(p.apenasVisiveis)})`); return; }
                if (ac === 'AGUARDAR_ABERTURA_JANELA') { linhas.push(`${pad}${pref}${destPref}waitForWindow(${formatarStrJg(p.filtro || '')}, timeoutMs=${Number(p.timeoutMs ?? 15000)})`); return; }
                if (ac === 'AGUARDAR_CARREGAMENTO_PAGINA') { linhas.push(`${pad}${pref}${destPref}waitForPageLoad(stabilizeMs=${Number(p.estabilizacaoMs ?? 200)})`); return; }
                if (ac === 'FALLBACK_CHAIN') {
                    const rms = Array.isArray(p.ramos) ? p.ramos : [];
                    rms.forEach((rm, idxR) => {
                        linhas.push(idxR === 0 ? `${pad}${pref}fallback {` : `${pad}} or {`);
                        linhas.push(...this.serializarPassosParaJg(rm || [], nivel + 1));
                    });
                    linhas.push(`${pad}}`);
                    return;
                }
                if (ac === 'TAB_READ') {
                    linhas.push(`${pad}${pref}${destPref}tab.read(${formatarStrJg(p.padraoUrl || '')}, ${fmtAlvoObj(p.objetoVerificar || '')}${p.regexExtrair ? `, regex=${formatarStrJg(p.regexExtrair)}` : ''}${(p.aguardarCargaMs !== undefined && p.aguardarCargaMs !== '' && String(p.aguardarCargaMs) !== '0') ? `, waitMs=${Number.isFinite(Number(p.aguardarCargaMs)) ? Number(p.aguardarCargaMs) : formatarStrJg(p.aguardarCargaMs)}` : ''}${p.apenasFilhas ? ', onlyChildren=true' : ''})`);
                    return;
                }
                if (ac === 'TAB_EXISTS') { linhas.push(`${pad}${pref}${destPref}tab.exists(${formatarStrJg(p.padraoUrl || '')})`); return; }
                if (ac === 'WINDOW_EXISTS') { linhas.push(`${pad}${pref}${destPref}window.exists(${formatarStrJg(p.alvo || '')})`); return; }
                if (ac === 'SYNC_DOM_STABLE') { linhas.push(`${pad}${pref}${destPref}sync.domStable(${p.objeto ? fmtAlvoObj(p.objeto) : '""'}, ${Number(p.quietMs ?? 250)}, ${Number(p.timeoutMs ?? 10000)})`); return; }
                if (ac === 'SYNC_NET_IDLE') { linhas.push(`${pad}${pref}${destPref}sync.netIdle(${Number(p.quietMs ?? 300)}, ${Number(p.timeoutMs ?? 10000)})`); return; }
                if (ac === 'SYNC_NET_WAIT') { linhas.push(`${pad}${pref}${destPref}sync.netWait(${formatarStrJg(p.padraoUrl || '*')}, ${Number(p.timeoutMs ?? 15000)})`); return; }
                if (ac === 'SYNC_ROUTE_WAIT') { linhas.push(`${pad}${pref}${destPref}sync.routeWait(${formatarStrJg(p.padraoUrl || '*')}, ${Number(p.timeoutMs ?? 15000)})`); return; }
                if (ac === 'SYNC_IN_VIEWPORT') { linhas.push(`${pad}${pref}${destPref}sync.inViewport(${fmtAlvoObj(p.objeto || '')}, ${Number(p.threshold ?? 0.1)}, ${Number(p.timeoutMs ?? 10000)})`); return; }
                if (ac === 'SYNC_RATE_LIMIT') { linhas.push(`${pad}${pref}${destPref}sync.${p.modo === 'debounce' ? 'debounce' : 'throttle'}(${formatarStrJg(p.chave || 'default')}, ${Number(p.ms ?? 300)})`); return; }
                if (ac === 'SYNC_SIGNAL') { linhas.push(`${pad}${pref}${destPref}sync.signal(${formatarStrJg(p.nome || '')}${p.payload !== undefined && p.payload !== '' ? ', ' + formatarStrJg(p.payload) : ''})`); return; }
                if (ac === 'SYNC_WAIT_SIGNAL') { linhas.push(`${pad}${pref}${destPref}sync.waitSignal(${formatarStrJg(p.nome || '')}, ${Number(p.timeoutMs ?? 15000)})`); return; }
                if (ac === 'SYNC_BARRIER') { linhas.push(`${pad}${pref}${destPref}sync.barrier(${formatarStrJg(p.nome || '')}, ${Number(p.parties ?? 2)}, ${Number(p.timeoutMs ?? 15000)})`); return; }
                if (ac === 'SYNC_LATCH') { const fnL = p.subOp === 'init' ? 'latch' : (p.subOp === 'countdown' ? 'countDown' : 'awaitLatch'); linhas.push(`${pad}${pref}${destPref}sync.${fnL}(${formatarStrJg(p.nome || '')}${p.subOp === 'init' ? ', ' + Number(p.count ?? 1) : (p.subOp === 'await' ? ', ' + Number(p.timeoutMs ?? 15000) : '')})`); return; }
                if (ac === 'SYNC_QUEUE') { const fnQ = p.subOp === 'push' ? 'queuePush' : (p.subOp === 'pop' ? 'queuePop' : 'queueSize'); linhas.push(`${pad}${pref}${destPref}sync.${fnQ}(${formatarStrJg(p.nome || '')}${p.subOp === 'push' ? ', ' + formatarStrJg(p.item ?? '') : (p.subOp === 'pop' ? ', ' + Number(p.timeoutMs ?? 15000) : '')})`); return; }
                if (ac === 'SYNC_WAIT_STATE') { linhas.push(`${pad}${pref}${destPref}sync.${p.subOp === 'set' ? 'setState' : 'waitState'}(${formatarStrJg(p.chave || '')}, ${formatarStrJg(p.valor ?? '')}${p.subOp !== 'set' ? ', ' + Number(p.timeoutMs ?? 15000) : ''})`); return; }
                if (ac === 'TAB_CHECK_MATCH') { linhas.push(`${pad}${pref}${destPref}tab.check(${formatarStrJg(p.padraoUrl || '')}, ${fmtAlvoObj(p.objetoVerificar || '')}, regex=${formatarStrJg(p.regexExtrair || '')}, expected=${formatarStrJg(p.textoEsperado || '')}, mode=${formatarStrJg(enModoTab(p.modoMatch || 'igual'))}${(p.aguardarCargaMs !== undefined && p.aguardarCargaMs !== '' && String(p.aguardarCargaMs) !== '0') ? `, waitMs=${Number.isFinite(Number(p.aguardarCargaMs)) ? Number(p.aguardarCargaMs) : formatarStrJg(p.aguardarCargaMs)}` : ''}${p.variavelTexto ? `, saveTo=${fmtVarSig(p.variavelTexto)}` : ''}${p.apenasFilhas ? ', onlyChildren=true' : ''})`); return; }
                if (ac === 'TAB_READ_ALL') { linhas.push(`${pad}${pref}${destPref}tab.readAll(${formatarStrJg(p.padraoUrl || '')}, ${fmtAlvoObj(p.objetoVerificar || '')}${p.regexExtrair ? `, regex=${formatarStrJg(p.regexExtrair)}` : ''}${Number(p.aguardarCargaMs) > 0 ? `, waitMs=${Number(p.aguardarCargaMs)}` : ''})`); return; }
                const fmtAlvoGuia = (u) => {
                    const sU = String(u || '').trim();
                    if (/^#_?[A-Za-z_][A-Za-z0-9_-]*$/.test(sU)) return '#_' + sU.replace(/^#_?/, '');
                    return formatarStrJg(sU);
                };
                const frArg = p.frameSeletor ? `, frame=${formatarStrJg(p.frameSeletor)}` : '';
                if (ac === 'TAB_STATE') { linhas.push(`${pad}${pref}${destPref}tab.state(${fmtAlvoGuia(p.padraoUrl || '')}${p.objetoVerificar ? ', ' + fmtAlvoObj(p.objetoVerificar) : ''}${p.regexExtrair ? ', regex=' + formatarStrJg(p.regexExtrair) : ''}${frArg}${p.apenasFilhas === false ? ', onlyChildren=false' : ''})`); return; }
                if (ac === 'TAB_WAIT_LOADED') { linhas.push(`${pad}${pref}${destPref}tab.waitLoaded(${fmtAlvoGuia(p.padraoUrl || '')}, ${typeof p.timeoutMs === 'string' && /^(?:\$|&_)/.test(p.timeoutMs) ? p.timeoutMs : Number(p.timeoutMs ?? 12000)}${p.exigirNaoBranco === false ? ', requireNonBlank=false' : ''}${frArg}${p.apenasFilhas === false ? ', onlyChildren=false' : ''})`); return; }
                if (ac === 'TAB_IS_BLANK') { linhas.push(`${pad}${pref}${destPref}tab.isBlank(${fmtAlvoGuia(p.padraoUrl || '')}${frArg}${p.apenasFilhas === false ? ', onlyChildren=false' : ''})`); return; }
                if (ac === 'TAB_HAS_OBJECT') { linhas.push(`${pad}${pref}${destPref}tab.hasObject(${fmtAlvoGuia(p.padraoUrl || '')}, ${fmtAlvoObj(p.objetoVerificar || '')}${frArg}${p.apenasFilhas === false ? ', onlyChildren=false' : ''})`); return; }
                if (ac === 'TAB_WAIT_OBJECT') { linhas.push(`${pad}${pref}${destPref}tab.waitObject(${fmtAlvoGuia(p.padraoUrl || '')}, ${fmtAlvoObj(p.objetoVerificar || '')}, ${typeof p.timeoutMs === 'string' && /^(?:\$|&_)/.test(p.timeoutMs) ? p.timeoutMs : Number(p.timeoutMs ?? 10000)}${frArg}${p.apenasFilhas === false ? ', onlyChildren=false' : ''})`); return; }
                if (ac === 'TAB_VERIFY') { linhas.push(`${pad}${pref}${destPref}tab.verify(${fmtAlvoGuia(p.padraoUrl || '')}, ${fmtAlvoObj(p.objetoVerificar || '')}, expected=${formatarStrJg(p.textoEsperado ?? '')}${p.regexExtrair ? ', regex=' + formatarStrJg(p.regexExtrair) : ''}${frArg}, waitMs=${typeof p.aguardarCargaMs === 'string' && /^(?:\$|&_)/.test(p.aguardarCargaMs) ? p.aguardarCargaMs : Number(p.aguardarCargaMs ?? 8000)}${p.apenasFilhas === false ? ', onlyChildren=false' : ', onlyChildren=true'})`); return; }
                if (ac === 'TAB_CLOSE') { linhas.push(`${pad}${pref}${destPref}tab.close(${fmtAlvoGuia(p.padraoUrl || '')}${p.apenasFilhas === false ? ', onlyChildren=false' : ', onlyChildren=true'})`); return; }
                if (ac === 'TAB_OPEN') { linhas.push(`${pad}${pref}${destPref}tab.open(${formatarStrJg(p.url || '')}, active=${Boolean(p.ativa)}${Number(p.aguardarCargaMs) > 0 ? `, waitMs=${Number(p.aguardarCargaMs)}` : ''})`); return; }
                if (ac === 'TAB_WAIT_CLOSE') { linhas.push(`${pad}${pref}${destPref}tab.waitClose(${formatarStrJg(p.padraoUrl || '')}, ${Number(p.timeoutMs || 30000)})`); return; }
                if (ac === 'TAB_FOCUS') { linhas.push(`${pad}${pref}${destPref}${p.modo === 'anterior' ? 'tab.switchPrevious()' : `tab.focus(${formatarStrJg(p.padraoUrl || '')})`}`); return; }
                if (ac === 'TAB_WAIT_FOCUS') { linhas.push(`${pad}${pref}${destPref}tab.waitFocus(${Number(p.timeoutMs || 60000)})`); return; }
                if (ac === 'WEB_CLICK_FIRST_VISIBLE') { linhas.push(`${pad}${pref}${destPref}web.clickFirstVisible(${fmtAlvoObj(p.objeto || '')})`); return; }
                if (ac === 'WEB_READ_FIRST_VISIBLE') { linhas.push(`${pad}${pref}${destPref}web.readFirstVisible(${fmtAlvoObj(p.objeto || '')}, ${formatarStrJg(p.atributo || 'Text')})`); return; }
                if (ac === 'TABLE_ADD') {
                    const regK = p.registro && typeof p.registro === 'object' ? Object.keys(p.registro).map((k) => `${k}=${formatarStrJg(p.registro[k])}`).join(', ') : '';
                    linhas.push(`${pad}${pref}table.${p.tabela || 'tabela'}.add(${regK || formatarStrJg(p.dadosJson || '{}')})`);
                    return;
                }
                if (ac === 'TAB_ACTION_MATCH') { linhas.push(`${pad}${pref}tab.action(${formatarStrJg(p.padraoUrl || '')}, target=${p.objetoVerificar ? fmtAlvoObj(p.objetoVerificar) : '""'}, regex=${formatarStrJg(p.regexExtrair || '')}, expected=${formatarStrJg(p.textoEsperado || '')}, mode=${formatarStrJg(enModoTab(p.modoMatch || 'diferente'))}, action=${formatarStrJg(enAcaoTab(p.acaoNaAba || 'clicar_e_fechar'))}, actionTarget=${p.objetoAcao ? fmtAlvoObj(p.objetoAcao) : '""'}, ifVar=${p.variavelExecutarAcao ? fmtVarSig(p.variavelExecutarAcao) : '""'}, text=${formatarStrJg(p.textoPreencher || '')}${p.apenasFilhas ? ', onlyChildren=true' : ''})`); return; }
                if (ac === 'DIALOG_FORM') { linhas.push(`${pad}${pref}${p.botaoDestino ? `${fmtVarSig(p.botaoDestino)} = ` : ''}dialog.form(${formatarStrJg(p.telaId || '')})`); return; }
                if (ac === 'DIALOG_SELECT_LIST') { linhas.push(`${pad}${pref}${p.itemDestino ? `${fmtVarSig(p.itemDestino)} = ` : ''}dialog.select(${formatarStrJg(p.titulo || '')}, ${formatarStrJg(p.mensagem || '')}, items=${p.itensVar ? fmtVarSig(p.itensVar) : '""'}, fixed=${formatarStrJg(p.opcoesFixas || '')}${p.botoes ? ', buttons=' + formatarStrJg(p.botoes) : ''}${p.acaoFechar ? ', onClose=' + formatarStrJg(p.acaoFechar) : ''}, button=${p.botaoDestino ? fmtVarSig(p.botaoDestino) : '""'})`); return; }
                if (ac === 'DIALOG_MESSAGE') { linhas.push(`${pad}${pref}${p.botaoDestino ? `${fmtVarSig(p.botaoDestino)} = ` : ''}dialog.message(${formatarStrJg(p.titulo || '')}, ${formatarStrJg(p.mensagem || '')}, buttons=${formatarStrJg(p.botoes || 'OK')}, timeout=${p.timeoutSeg || 30})`); return; }
                if (ac === 'DIALOG_INPUT') { linhas.push(`${pad}${pref}${p.variavelDestino ? `${fmtVarSig(p.variavelDestino)} = ` : ''}dialog.input(${formatarStrJg(p.titulo || '')}, ${formatarStrJg(p.mensagem || '')}, default=${formatarStrJg(p.valorPadrao || '')}, button=${p.botaoDestino ? fmtVarSig(p.botaoDestino) : '""'})`); return; }
                if (ac === 'CLIPBOARD_GET') { linhas.push(`${pad}${pref}${destPref}clipboard.get()`); return; }
                if (ac === 'CLIPBOARD_SET') { linhas.push(`${pad}${pref}clipboard.set(${formatarStrJg(p.texto || '')})`); return; }
                if (ac === 'CLIPBOARD_CLEAR') { linhas.push(`${pad}${pref}clipboard.clear()`); return; }
                if (ac === 'GLOBAL_SET') { linhas.push(`${pad}${pref}global.set(${p.variavel ? fmtVarSig(p.variavel) : '""'}, ${formatarStrJg(p.valor ?? '')}, op=${formatarStrJg(enOpGlob(p.operacaoEscrita || 'definir'))})`); return; }
                if (ac === 'GLOBAL_GET') { linhas.push(`${pad}${pref}${destPref}global.get(${p.variavel ? fmtVarSig(p.variavel) : '""'})`); return; }
                if (ac === 'RETURN') { linhas.push(`${pad}${pref}return${p.valor !== undefined ? ' ' + formatarStrJg(p.valor) : ''}`); return; }
                if (ac === 'BREAK') { linhas.push(`${pad}${pref}break`); return; }
                if (ac === 'CONTINUE') { linhas.push(`${pad}${pref}continue`); return; }
                if (ac === 'IF_STOP_REQUESTED') { linhas.push(`${pad}${pref}checkStop()`); return; }
                if (ac === 'STOP_FLOW') { linhas.push(`${pad}${pref}stop(${formatarStrJg(p.mensagem || '')})`); return; }
                if (ac === 'THROW_ERROR') { linhas.push(`${pad}${pref}throw ${formatarStrJg(p.mensagem || 'Erro')}`); return; }
                if (ac === 'MSGBOX') { linhas.push(`${pad}${pref}${destPref}msgbox(${formatarStrJg(p.mensagem || p.texto || '')})`); return; }
                if (ac === 'SEMAPHORE_ACQUIRE') { linhas.push(`${pad}${pref}lock.acquire(${formatarStrJg(p.variavel || '')}, ${formatarStrJg(p.tipoAcesso || 'exclusive')})`); return; }
                if (ac === 'SEMAPHORE_RELEASE') { linhas.push(`${pad}${pref}lock.release(${formatarStrJg(p.variavel || '')})`); return; }
                if (ac === 'SEMAPHORE_DELEGATE') { linhas.push(`${pad}${pref}lock.delegate(${formatarStrJg(p.variavel || '')}, ${formatarStrJg(p.destinatario || '')})`); return; }
                if (ac === 'SEMAPHORE_REVOKE') { linhas.push(`${pad}${pref}lock.revoke(${formatarStrJg(p.variavel || '')}, ${formatarStrJg(p.tokenDelegado || '')})`); return; }
                if (ac === 'LIST_CREATE') { linhas.push(`${pad}${pref}${p.variavel ? fmtVarSig(p.variavel) + ' = ' : ''}list.create()`); return; }
                if (ac === 'LIST_ADD') { linhas.push(`${pad}${pref}list.add(${fmtVarSig(p.variavel || '')}, ${formatarStrJg(p.item ?? '')})`); return; }
                if (ac === 'LIST_REMOVE') { linhas.push(`${pad}${pref}list.remove(${fmtVarSig(p.variavel || '')}, ${formatarStrJg(p.item ?? '')})`); return; }
                if (ac === 'LIST_SORT') { linhas.push(`${pad}${pref}list.sort(${fmtVarSig(p.variavel || '')})`); return; }
                if (ac === 'LIST_UNIQUE') { linhas.push(`${pad}${pref}list.unique(${fmtVarSig(p.variavel || '')})`); return; }
                if (ac === 'LIST_FILTER') { linhas.push(`${pad}${pref}${destPref}list.filter(${fmtVarSig(p.variavel || '')}, ${formatarStrJg(p.termo || '')})`); return; }
                if (ac === 'LIST_MERGE') { linhas.push(`${pad}${pref}${destPref}list.merge(${fmtVarSig(p.listaA || '')}, ${fmtVarSig(p.listaB || '')})`); return; }
                if (ac === 'LIST_CLEAR') { linhas.push(`${pad}${pref}list.clear(${fmtVarSig(p.variavel || '')})`); return; }
                if (ac === 'LIST_REVERSE') { linhas.push(`${pad}${pref}list.reverse(${fmtVarSig(p.variavel || '')})`); return; }
                if (ac === 'LIST_SHUFFLE') { linhas.push(`${pad}${pref}list.shuffle(${fmtVarSig(p.variavel || '')})`); return; }
                if (ac === 'LIST_COMMON') { linhas.push(`${pad}${pref}${destPref}list.common(${fmtVarSig(p.listaA || '')}, ${fmtVarSig(p.listaB || '')})`); return; }
                if (ac === 'LIST_SUBTRACT') { linhas.push(`${pad}${pref}${destPref}list.subtract(${fmtVarSig(p.listaA || '')}, ${fmtVarSig(p.listaB || '')})`); return; }
                if (ac === 'CONST_SET') { linhas.push(`${pad}${pref}const.set(${formatarStrJg(p.variavel || p.nome || '')}, ${formatarStrJg(p.valor ?? '')})`); return; }
                if (ac === 'VAR_DESTROY') { linhas.push(`${pad}${pref}${destPref}var.destroy(${formatarStrJg(p.variavel || p.nome || '')})`); return; }
                if (ac === 'WEB_SMART_CLICK') { linhas.push(`${pad}${pref}${destPref}web.smartClick(${formatarStrJg(p.objeto || '')}${p.withinFrame ? ', frame=' + formatarStrJg(p.withinFrame) : ''}${p.strictUnique ? ', strictUnique=true' : ''}${p.busySelectors ? ', busySelectors=' + formatarStrJg(p.busySelectors) : ''})`); return; }
                if (ac === 'WEB_SMART_FILL') { linhas.push(`${pad}${pref}${destPref}web.smartFill(${formatarStrJg(p.objeto || '')}, ${formatarStrJg(p.texto ?? '')}${p.withinFrame ? ', frame=' + formatarStrJg(p.withinFrame) : ''}${p.busySelectors ? ', busySelectors=' + formatarStrJg(p.busySelectors) : ''})`); return; }
                if (ac === 'WEB_SMART_SELECT') { linhas.push(`${pad}${pref}${destPref}web.smartSelect(${formatarStrJg(p.objeto || '')}, ${formatarStrJg(p.opcao || '')}${p.withinFrame ? ', frame=' + formatarStrJg(p.withinFrame) : ''}${p.busySelectors ? ', busySelectors=' + formatarStrJg(p.busySelectors) : ''})`); return; }
                if (ac === 'WEB_LOCATE') { linhas.push(`${pad}${pref}${destPref}web.locate(${formatarStrJg(p.objeto || '')}${p.withinFrame ? ', frame=' + formatarStrJg(p.withinFrame) : ''}${p.busySelectors ? ', busySelectors=' + formatarStrJg(p.busySelectors) : ''})`); return; }
                if (ac === 'WEB_WAIT_READY') { linhas.push(`${pad}${pref}${destPref}web.waitReady(${typeof p.timeoutMs === 'string' && /^(?:\$|&_)/.test(p.timeoutMs) ? p.timeoutMs : Number(p.timeoutMs ?? 20000)}${p.busySelectors ? ', busySelectors=' + formatarStrJg(p.busySelectors) : ''})`); return; }
                if (ac === 'EVENT_EMIT') { linhas.push(`${pad}${pref}event.emit(${formatarStrJg(p.evento || '')}${p.payload !== undefined ? ', ' + formatarStrJg(p.payload) : ''})`); return; }
                if (ac === 'EVENT_WAIT') { linhas.push(`${pad}${pref}${destPref}event.wait(${formatarStrJg(p.evento || '')}, ${Number(p.timeoutMs || 15000)})`); return; }
                if (ac === 'SCOPE_CANCEL') { linhas.push(`${pad}${pref}scope.cancel(${formatarStrJg(p.padrao || '*')})`); return; }
                if (ac === 'NET_AFTER_ACTION') { linhas.push(`${pad}${pref}${destPref}net.afterAction(${formatarStrJg(p.urlMatch || '*')}, ${p.objeto ? fmtAlvoObj(p.objeto) : '""'}, ${Number(p.timeoutMs || 5000)})`); return; }
                if (ac === 'CLICK_DOWNLOAD') { linhas.push(`${pad}${pref}web.clickDownload(${p.objeto ? fmtAlvoObj(p.objeto) : '""'}${p.texto ? ', ' + formatarStrJg(p.texto) : ''})`); return; }
                if (ac === 'GET_LAST_ERROR') { linhas.push(`${pad}${pref}${destPref}error.last()`); return; }
                if (ac === 'WEB_CLICK_TEXT') { linhas.push(`${pad}${pref}${destPref}web.clickText(${fmtAlvoObj(p.objeto || '')}, ${formatarStrJg(p.texto || '')})`); return; }
                if (ac === 'JSON_PARSE') { linhas.push(`${pad}${pref}${destPref}json.parse(${formatarStrJg(p.texto ?? '')})`); return; }
                if (ac === 'JSON_STRINGIFY') { linhas.push(`${pad}${pref}${destPref}json.stringify(${fmtVarSig(p.variavel || '')})`); return; }
                if (ac === 'COMPUTE_DATE_OFFSET') { linhas.push(`${pad}${pref}${destPref}date.offset(${formatarStrJg(p.dataBase || '')}, ${Number(p.dias ?? 0)})`); return; }
                if (ac === 'DIALOG_DATE') { linhas.push(`${pad}${pref}${destPref}dialog.date(${formatarStrJg(p.titulo || 'Data')}, ${formatarStrJg(p.mensagem || '')}, default=${formatarStrJg(p.valorPadrao || '')})`); return; }
                if (ac === 'WAIT_WEB_CONTENT') { linhas.push(`${pad}${pref}web.waitContent(${formatarStrJg(p.texto || '')}${p.objeto ? `, target=${fmtAlvoObj(p.objeto)}` : ''}, timeoutMs=${typeof p.timeoutMs === 'string' && /^(?:\$|&_)/.test(p.timeoutMs) ? p.timeoutMs : Number(p.timeoutMs ?? 10000)})`); return; }
                if (ac === 'SEND_KEYS') { linhas.push(`${pad}${pref}web.sendKeys(${formatarStrJg(p.tecla || 'Enter')}${p.objeto ? `, target=${fmtAlvoObj(p.objeto)}` : ''})`); return; }
                if (ac === 'HOVER_ELEMENT') { linhas.push(`${pad}${pref}web.hover(${fmtAlvoObj(p.objeto || '')})`); return; }
                if (ac === 'NAVIGATE_URL') { linhas.push(`${pad}${pref}web.navigate(${formatarStrJg(p.url || '')})`); return; }
                if (ac === 'BROWSER_ACTION') { linhas.push(`${pad}${pref}${destPref}browser.${p.metodo || 'focus'}(${p.alvo !== undefined ? formatarStrJg(p.alvo) : ''}${p.valor !== undefined && p.valor !== '' ? ', ' + formatarStrJg(p.valor) : ''})`); return; }
                if (ac === 'MATRIX_OP') { linhas.push(`${pad}${pref}${destPref}matrix.${p.op || 'get'}(${formatarStrJg(p.nome || 'matrix')})`); return; }
                if (ac === 'DISPATCH_ACTION') { linhas.push(`${pad}${pref}web.dispatch(${fmtAlvoObj(p.objeto || '')}, ${formatarStrJg(p.tipoEvento || 'input')})`); return; }
                linhas.push(`${pad}${pref}// ${ac}`);
                };
                _emitir();
                /* ADR-035: Preserva cláusula inline p.fallback no round-trip sem perder contingência */
                const fbSpec = p.fallback !== undefined ? p.fallback : p.failback;
                if (fbSpec && typeof fbSpec === 'object' && linhas.length > _idxIni && !['FALLBACK_CHAIN', 'COMMENT', 'PARSER_ERROR'].includes(String(p.acao || '').toUpperCase())) {
                    const fmtFbItem = (it) => {
                        if (!it || typeof it !== 'object') return '';
                        if (it.tipo === 'valor') return formatarStrJg(it.valor);
                        if (it.tipo === 'expressao') return String(it.expressao || 'null');
                        if (it.tipo === 'passo' && it.passo) {
                            const sP = this.serializarPassosParaJg([it.passo], 0);
                            return sP.length === 1 ? sP[0].trim() : '';
                        }
                        return '';
                    };
                    if (fbSpec.tipo === 'cadeia' && Array.isArray(fbSpec.itens)) {
                        const sufs = fbSpec.itens.map(fmtFbItem).filter(Boolean);
                        if (sufs.length > 0) linhas[linhas.length - 1] += sufs.map((s) => ` fallback ${s}`).join('');
                    } else if (fbSpec.tipo !== 'bloco') {
                        const sf = fmtFbItem(fbSpec);
                        if (sf) linhas[linhas.length - 1] += ` fallback ${sf}`;
                    }
                }
                if (p.comentario && String(p.acao || '').toUpperCase() !== 'COMMENT' && linhas.length > _idxIni) {
                    const txtCInline = String(p.comentario).replace(/\r?\n/g, ' ').trim();
                    if (txtCInline) linhas[_idxIni] = `${linhas[_idxIni]} // ${txtCInline}`;
                }
            });
            return linhas;
        }

        /**
         * Frente 7: Extrai metadados canonicos do cabecalho Markdown (data: DD/MM/AAAA HH:MM:SS e escopo: global|local).
         * @param {string} textoMd
         * @returns {{ dataModificacao: string, escopoExecucao: string }}
         */
        /**
         * ADR-015: Serializador oficial no padrão JavaScript OO (gerado pelo Studio e salvo em .md).
         */
        /* ADR-050: Serializador canônico oficial da pseudolinguagem Marca (en, sigilos $Var/@Obj/#Win/%Evt) */
        serializarPassosParaMarca(passos, nivel = 0, cmdMeta = null) {
            const linhasBase = this.serializarPassosParaJg(passos, nivel);
            const NormCls = (typeof self !== 'undefined' && typeof self.JusGovMarcaNormalizadorSintaxe === 'function')
                ? self.JusGovMarcaNormalizadorSintaxe
                : ((typeof window !== 'undefined' && typeof window.JusGovMarcaNormalizadorSintaxe === 'function') ? window.JusGovMarcaNormalizadorSintaxe : null);
            if (!NormCls) return linhasBase;
            const locais = new Set();
            if (cmdMeta && Array.isArray(cmdMeta.variaveisLocais)) {
                cmdMeta.variaveisLocais.forEach((v) => { if (v && v.nome) locais.add(v.nome); });
            }
            const fnFmt = typeof NormCls.formatarBlocoParaMarca === 'function' ? NormCls.formatarBlocoParaMarca.bind(NormCls) : NormCls.formatarBlocoParaJavaScriptOO.bind(NormCls);
            return fnFmt(linhasBase.join('\n'), { variaveisLocais: locais }).split('\n');
        }

        serializarPassosParaJavaScriptOO(passos, nivel = 0, cmdMeta = null) {
            return this.serializarPassosParaMarca(passos, nivel, cmdMeta);
        }

        extrairCabecalhoDataEEscopo(textoMd) {
            const txt = String(textoMd || '');
            const mData = txt.match(/^\s*(?:-\s*)?data\s*:\s*(\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}:\d{2})/im);
            const mEsc = txt.match(/^\s*(?:-\s*)?escopo\s*:\s*(global|local)\b/im);
            return {
                dataModificacao: mData ? mData[1].trim() : '',
                escopoExecucao: mEsc ? mEsc[1].toLowerCase() : 'local'
            };
        }

        /**
         * Frente 7: Validador detalhado de sintaxe Marca (.md/.marca) para acionamento na importacao, compilacao e salvamento.
         * Verifica comandos legados (FX), balanceamento de chaves/parenteses, formato de data e blocos obrigatorios.
         * @param {string} textoMd
         * @returns {{ valido: boolean, erros: Array<Object>, avisos: Array<Object>, metadados: Object }}
         */
        validarSintaxeCompleta(textoMd, opcoes = {}) {
            const txt = String(textoMd || '');
            const meta = this.extrairCabecalhoDataEEscopo(txt);

            /* ARQ-24: Executa o pipeline formal da Camada 1 (Lexer -> Parser -> AST -> Semântico) quando carregado */
            const SemCls = (typeof self !== 'undefined' && typeof self.JusGovMarcaSemantico === 'function')
                ? self.JusGovMarcaSemantico
                : ((typeof window !== 'undefined' && typeof window.JusGovMarcaSemantico === 'function') ? window.JusGovMarcaSemantico : null);
            if (SemCls) {
                try {
                    const sem = new SemCls();
                    const resC1 = sem.executarPipelineCamada1(txt, Object.assign({ markdown: true }, opcoes || {}));
                    return Object.assign({}, resC1, { metadados: meta });
                } catch (_) { }
            }

            /* Fallback leve caso chamado sem scripts da Camada 1 */
            const linhas = txt.split(/\r?\n/);
            const erros = [];
            const avisos = [];
            if (!meta.dataModificacao) {
                avisos.push({ fase: 'semantico', linha: 1, coluna: 1, codigo: 'DATA_AUSENTE', mensagem: 'Cabeçalho sem "data: DD/MM/AAAA HH:MM:SS"; controle automático de atualização por data ficará inativo.' });
            }
            let saldoChaves = 0;
            linhas.forEach((linha, idx) => {
                const n = idx + 1;
                const trim = linha.trim();
                if (!trim || trim.startsWith('//') || trim.startsWith('#')) return;
                if (/\bFX\s*\(/i.test(trim) || /^FX\b/.test(trim)) {
                    erros.push({ fase: 'semantico', linha: n, coluna: 1, codigo: 'FX_DESCONTINUADO', mensagem: 'Uso legado de FX detectado; substitua por funções nativas e esperas orientadas a eventos (aguardarElementos/aguardarCarregamentoPagina).' });
                }
                const abre = (trim.match(/\{/g) || []).length;
                const fecha = (trim.match(/\}/g) || []).length;
                saldoChaves += (abre - fecha);
                if (saldoChaves < 0) {
                    erros.push({ fase: 'sintatico', linha: n, coluna: 1, codigo: 'CHAVE_DESBALANCEADA', mensagem: 'Chave de fechamento "}" inesperada sem abertura correspondente.' });
                    saldoChaves = 0;
                }
                if (/\bsleep\s*\(\s*\d{4,}/i.test(trim)) {
                    avisos.push({ fase: 'semantico', linha: n, coluna: 1, codigo: 'ESPERA_CEGA', mensagem: 'Espera fixa longa detectada; prefira aguardarElementos(), aguardarAberturaJanela() ou aguardarCarregamentoPagina().' });
                }
            });
            if (saldoChaves > 0) {
                erros.push({ fase: 'sintatico', linha: linhas.length, coluna: 1, codigo: 'BLOCO_ABERTO', mensagem: `Existem ${saldoChaves} bloco(s) "{" não fechados ao final do script.` });
            }
            return { valido: erros.length === 0, camada: 'Fallback', erros, avisos, metadados: meta };
        }
    }

    Object.freeze(JusGovAutomateParserMd.prototype);
    return JusGovAutomateParserMd;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_parser_md";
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
            origem: "src/mod-automate/automate-parser-md.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
