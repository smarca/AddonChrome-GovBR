/* ==========================================================================
 * ARQUIVO: src/mod-automate/automate-parser-md.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: mod-automate - Compilador/Serializador Bidirecional Markdown OO (.md <-> AST) e Pseudolinguagem jg
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-parser-md.js
 * - Classe Exportada: JusGovAutomateParserMd (self.JusGovAutomateParserMd / window.JusGovAutomateParserMd) extends BaseModulo
 * - Responsabilidade: Compilar pacotes Literate RPA em Markdown Estruturado (.md) com pseudolinguagem legivel
 *   OO + Procedural + Web (blocos ```jg e retrocompatibilidade ```rpa), tabelas nomeadas (## Tabela: id),
 *   telas/dialogos compactos declarativos (## Telas e Dialogos Compactos) e avaliador de expressoes seguro sem eval.
 * - Isolamento: 100% genérico e independente; zero regras específicas de sites.
 * - Regras / Seções: ENG-00 (POO extends BaseModulo), TB-15 (docs/15_LINGUAGEM_AUTOMACAO_MD_OO.md)
 * ========================================================================== */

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

    function limparLiteralOuRef(tok) {
        const s = String(tok || '').trim();
        if (!s) return '';
        if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
            return desescaparCelulaMd(s.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
        }
        if (s.startsWith('obj.')) return s.slice(4).trim();
        if (/^<[^>]+>$/.test(s)) return s;
        if (s.startsWith('this.')) return '${' + s.slice(5).trim() + '}';
        if (s.startsWith('global.')) return s.slice(7).trim();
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
        if (typeof v === 'boolean' || typeof v === 'number') return String(v);
        const s = String(v === undefined || v === null ? '' : v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n');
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
                        esq = (Number(esq) || 0) - (Number(dir) || 0);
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
                    const exprId = tk.v.replace(/^this\./, '').replace(/^\[@|\]$/g, '');
                    if (exprId.includes('[') || exprId.includes('.')) {
                        return this._resolverCaminhoMultidimensional(exprId, lerVar);
                    }
                    return lerVar(exprId);
                }
                return null;
            };

            try {
                return parseOu();
            } catch (_) {
                return '';
            }
        }

        _parsearDataJg(val) {
            if (val instanceof Date && !Number.isNaN(val.getTime())) return val;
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
                default:
                    return null;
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
                        if (expr[i] === '\\' && i + 1 < expr.length) { s += expr[i + 1]; i += 2; }
                        else { s += expr[i]; i++; }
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
                if (['<>', '!=', '>=', '<=', '==', '&&', '||', '~=', '^=', '$=', '~/'].includes(par2)) {
                    out.push({ tipo: 'op', v: par2, vUpper: par2 });
                    i += 2;
                    continue;
                }
                if ('()+-*/%=><!,;&'.includes(c)) {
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
                    if (/[\s()+\-*/%=><!,;&"']/.test(chId)) break;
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
            const linhas = String(textoMd || '').replace(/\r\n/g, '\n').split('\n');
            const dados = {
                meta: { versaoEsquema: '3.0.0', formatoFonte: 'markdown_jg_oo_v3', modulo: 'mod-automate', canal: 'beta' },
                variaveisPadrao: {},
                variaveisGlobaisPreDefinidas: [],
                contextos: [],
                fluxosDeclarativos: {}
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
                        ctxAtual.parametrosInicializacao.variaveisIniciais[kVar] = valBruto === '-' ? '' : desescaparCelulaMd(valBruto);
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
                } else if (secaoH2.includes('matriz tarefas') || cabLower[0] === 'tarefa_cadastrada') {
                    linhasDados.forEach((ln) => {
                        const c = dividirLinhaTabelaMd(ln);
                        if (!c[0]) return;
                        ctxAtual.tabelaMenuMovimentos.push({
                            Tarefa_Cadastrada: c[0],
                            Movimento_Selecionado: c[1] === '-' ? '' : c[1],
                            VisualizarAutos: c[2] === 'true',
                            EtiquetaTarefaTp1: c[3] === 'true',
                            EtiquetaTarefaTp2: c[4] === 'true',
                            Historico: c[5] !== 'false'
                        });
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
                            cmdAtual.passos = linguagemBloco === 'rpa'
                                ? this.compilarBlocoRpaParaPassos(linhasCodigo)
                                : this.compilarBlocoJgParaPassos(linhasCodigo);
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

                if (trim.startsWith('```marca') || trim.startsWith('```jg') || trim.startsWith('```js') || trim.startsWith('```rpa') || (cmdAtual && trim === '```')) {
                    emBlocoCodigo = true;
                    linguagemBloco = trim.startsWith('```rpa') ? 'rpa' : 'jg';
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
                        subtelas: [], repositorioObjetos: {}, tabelaMenuMovimentos: [], comandosInternos: [], eventos: []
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
                            subtelaId: (ctxAtual.subtelas[0] && ctxAtual.subtelas[0].id) || 'painel_tarefas',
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
                        else if (chv === 'executarUmaVezPor') cmdAtual.executarUmaVezPor = vlr;
                        else if (chv === 'descricao') { cmdAtual.descricao = vlr; if (!cmdAtual.nome || cmdAtual.nome === cmdAtual.id) cmdAtual.nome = vlr; }
                        else if (chv === 'parametrosEntrada' || chv === 'entrada') cmdAtual.parametrosEntrada = vlr;
                        else if (chv === 'retornoSaida' || chv === 'saida') cmdAtual.retornoSaida = vlr;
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
                        else if (chv === 'escopoExecucao') ctxAtual.escopoExecucao = vlr.trim() === 'guia_mestre' ? 'guia_mestre' : 'global_browser';
                        else if (chv === 'permitirExecucoesParalelas') ctxAtual.permitirExecucoesParalelas = (vlr.trim() === 'true');
                        else if (chv === 'sempreAtivo') ctxAtual.sempreAtivo = (vlr.trim() === 'true');
                        else if (chv === 'modoPartida') ctxAtual.modoPartida = vlr.trim() === 'auto_url' ? 'auto_url' : 'manual_guia';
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
            return dados;
        }

        // =====================================================================
        // 3. COMPILADOR PSEUDOLINGUAGEM LEGIVEL OO + PROCEDURAL + WEB (```jg)
        // =====================================================================
        compilarBlocoJgParaPassos(linhas) {
            const raizLista = [];
            const pilha = [{ tipo: 'RAIZ', lista: raizLista }];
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
                        pilha.push({ tipo: 'CASE', lista: itemDef.passos, noSwitch: noSwE });
                    }
                    continue;
                }

                // Fechamento de bloco com continuacao: } else if (...) { | } else { | } catch (e) { | } branch {
                if (raw.startsWith('}')) {
                    const restoFecha = raw.slice(1).trim();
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
                    if (/^catch\s*(?:\(([A-Za-z0-9_]+)\))?\s*\{?$/i.test(restoFecha)) {
                        const mCt = restoFecha.match(/^catch\s*(?:\(([A-Za-z0-9_]+)\))?\s*\{?$/i);
                        const topo = pilha[pilha.length - 1];
                        if (topo && topo.noTry) {
                            if (mCt[1]) topo.noTry.variavelErro = mCt[1];
                            topo.lista = topo.noTry.capturar;
                        }
                        continue;
                    }
                    const fechado = pilha.length > 1 ? pilha.pop() : null;
                    if (fechado && fechado.tipo === 'LOCK_SCOPE' && fechado.releasePasso) {
                        listaAtual().push(fechado.releasePasso);
                    }
                    if (fechado && fechado.tipo === 'CASE') {
                        // continua dentro do switch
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
                    const varLock = String(pos[0] || kw.variavel || '').replace(/^\$\{|\}$/g, '');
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
                    const mWebObj = condTxt.match(/^(!)?\s*web\.exists\s*\(\s*(?:obj\.)?([A-Za-z0-9_\[\].ºª-]+)\s*\)$/i);
                    if (mWebObj) no = { acao: 'IF_CONDITION', condicao: { operador: mWebObj[1] ? 'naoExisteElemento' : 'existeElemento', objeto: mWebObj[2] }, entao: [], senao: [] };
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
                    pilha.push({ tipo: 'SWITCH', lista: [], noSwitch: no });
                    continue;
                }

                const mCase = raw.match(/^(?:(?:case|when)\s+(?:(==|~|\^)\s*)?["']([^"']*)["']|(?:case|when)\s+(contains|startsWith|isEmpty)\s*\(([^)]*)\)|default)\s*:$/i);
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
                        pilha.push({ tipo: 'CASE', lista: itemCaso.passos, noSwitch: noSw });
                    }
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

                const mForEach = raw.match(/^for\s*\(\s*(?:(?:var|let|const)\s+)?([A-Za-z0-9_]+)\s+(?:of|in)\s+(.+?)\s*\)\s*\{?$/i);
                if (mForEach) {
                    const alvoL = mForEach[2].trim();
                    const ehSimples = /^(?:this\.)?[A-Za-z0-9_]+$/.test(alvoL);
                    const no = ehSimples
                        ? { acao: 'LOOP_FOREACH', variavelItem: mForEach[1], variavelLista: alvoL.replace(/^this\./, ''), passos: [] }
                        : { acao: 'LOOP_FOREACH', variavelItem: mForEach[1], expressaoLista: alvoL, passos: [] };
                    if (desabilitado) no.desabilitado = true;
                    listaAtual().push(no);
                    pilha.push({ tipo: 'LOOP', lista: no.passos });
                    continue;
                }

                const mForRange = raw.match(/^for\s*\(\s*([A-Za-z0-9_]+)\s*=\s*([^\s.]+)\.\.([^\s)]+)\s*\)\s*\{?$/i);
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
                const passo = this._compilarInstrucaoLinhaJg(raw);
                if (passo) {
                    if (desabilitado) passo.desabilitado = true;
                    listaAtual().push(passo);
                }
            }
            return raizLista;
        }

        _compilarInstrucaoLinhaJg(raw) {
            if (/^break(?:\s+[A-Za-z0-9_]+)?;?$/i.test(raw)) return { acao: 'BREAK' };
            if (/^continue(?:\s+[A-Za-z0-9_]+)?;?$/i.test(raw)) return { acao: 'CONTINUE' };
            if (/^checkStop\(\);?$/i.test(raw)) return { acao: 'IF_STOP_REQUESTED' };
            const mThrow = raw.match(/^throw\s+(.+?);?$/i);
            if (mThrow) return { acao: 'THROW_ERROR', mensagem: limparLiteralOuRef(mThrow[1].trim()) };
            const mRet = raw.match(/^return(?:\s+(.+))?;?$/i);
            if (mRet) return { acao: 'RETURN', valor: mRet[1] ? limparLiteralOuRef(mRet[1]) : undefined };
            const mStop = raw.match(/^(?:stop|exit)\((.*)\);?$/i);
            if (mStop) { const p = parsearChamadaJg(mStop[1]); return { acao: 'STOP_FLOW', mensagem: p.pos[1] || p.pos[0] || p.kw.mensagem || 'Fluxo encerrado' }; }

            // Incremento/Decremento: this.x += 1 ou x -= 1
            const mIncDec = raw.match(/^(?:this\.)?([A-Za-z0-9_]+)\s*(\+=|-=)\s*(.+);?$/);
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
            const mIncDecPos = exprDir.match(/^(?:this\.)?([A-Za-z_][A-Za-z0-9_-]*)\s*(\+\+|--)$/);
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
            const mCompAtrib = exprDir.match(/^(?:this\.)?([A-Za-z_][A-Za-z0-9_-]*)\s*([+\-*/])=\s*(.+)$/);
            if (mCompAtrib) {
                const nmV = mCompAtrib[1];
                return { acao: 'EVAL_EXPRESSION', variavel: nmV, expressao: `${nmV} ${mCompAtrib[2]} (${mCompAtrib[3].trim()})` };
            }
            // Captura opcional de destino: let x = chamada(...) ou this.x = chamada(...)
            const mAtrib = exprDir.match(/^(?:(?:let|set|var)\s+)?(?:this\.)?([A-Za-z0-9_-]+)\s*:?=\s*(.+)$/);
            if (mAtrib) {
                varDest = mAtrib[1];
                exprDir = mAtrib[2].trim();
            }

            // Chamadas de metodos OO/Web/Tab/Dialog/Clipboard/Regex/Table/List/Global
            const mCall = exprDir.match(/^([A-Za-z0-9_.]+)\s*\((.*)\)$/);
            if (mCall) {
                const fn = mCall[1];
                const fnLow = fn.toLowerCase();
                const { pos, kw } = parsearChamadaJg(mCall[2]);

                if (fnLow === 'msgbox' || fnLow === 'alert') return { acao: 'MSGBOX', mensagem: pos[0] !== undefined ? pos[0] : (kw.mensagem ?? kw.texto ?? ''), variavelDestino: varDest || kw.dest || undefined, confirmar: Boolean(varDest || kw.confirmar) };
                if (fnLow === 'dispararevento' || fnLow === 'event.trigger' || fnLow === 'evento') return { acao: 'CALL_EVENT', evento: pos[0] || kw.evento || kw.event || '', variavelDestino: varDest || kw.dest || undefined };
                if (/\.click$/i.test(fn) && fnLow !== 'web.click') {
                    const alvoObjClick = fn.replace(/\.click$/i, '').replace(/^obj\./i, '');
                    return { acao: 'CLICK', objeto: alvoObjClick, variavelResultado: varDest || kw.dest || kw.destino };
                }
                if (fnLow === 'status') return { acao: 'SET_STATUS', substatus: pos[0] || kw.substatus || '', status: kw.status };
                if (fnLow === 'wait') return { acao: 'WAIT_MS', ms: Number(pos[0] || kw.ms) || 250 };
                if (fnLow === 'subscreen.read' || fnLow === 'subtela.read') return { acao: 'READ_SUBTELA_STATES', subtelaId: pos[0] || kw.id || '' };
                if (fnLow === 'web.click' || fnLow === 'web.press') return { acao: 'CLICK', objeto: pos[0] || kw.target || kw.objeto, variavelResultado: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.check') return { acao: 'CLICK_IF_UNCHECKED', objeto: pos[0] || kw.target || kw.objeto, variavelResultado: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.fill') return { acao: 'POPULATE_TEXT', objeto: pos[0] || kw.target || kw.objeto, texto: pos[1] !== undefined ? pos[1] : (kw.text ?? kw.texto ?? '') };
                if (fnLow === 'bind' || fnLow === 'web.bind') return { acao: 'BIND_VAR_DOM', variavel: varDest || String(pos[0] || kw.var || kw.variavel || '').replace(/^\$\{|\}$|^this\./g, ''), objeto: varDest ? (pos[0] || kw.target || kw.objeto) : (pos[1] || kw.target || kw.objeto), propriedade: (varDest ? pos[1] : pos[2]) || kw.prop || kw.propriedade || kw.attr || kw.atributo || 'Text', eventos: kw.event || kw.events || kw.evento || kw.eventos || kw.on || 'auto', aoMudarSubfluxo: kw.routine || kw.onChange || kw.rotina || kw.aoMudar || '', regex: kw.regex || '' };
                if (fnLow === 'web.read') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: pos[1] || kw.attr || kw.atributo || 'Own Text', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.text') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: 'Text', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.number') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: 'number', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.count') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: 'count', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.hasnumber') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: 'hasnumber', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'web.exists') return { acao: 'GET_ELEMENT_DETAIL', objeto: pos[0] || kw.target || kw.objeto, atributo: 'exists', variavelDestino: varDest || kw.dest || kw.destino };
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
                if (fnLow === 'tab.check') return { acao: 'TAB_CHECK_MATCH', padraoUrl: pos[0] || kw.url || '', objetoVerificar: pos[1] || kw.target || kw.objeto || '', regexExtrair: kw.regex || '', textoEsperado: kw.expected !== undefined ? kw.expected : (kw.esperado !== undefined ? kw.esperado : (kw.equals ?? '')), modoMatch: normModoTab(kw.mode || kw.modo, 'igual'), aguardarCargaMs: Number(kw.waitMs ?? kw.aguardarCargaMs ?? 0) || 0, variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'tab.action') return { acao: 'TAB_ACTION_MATCH', padraoUrl: pos[0] || kw.url || '', objetoVerificar: kw.target || kw.objeto || '', regexExtrair: kw.regex || '', textoEsperado: kw.expected !== undefined ? kw.expected : (kw.esperado !== undefined ? kw.esperado : (kw.equals ?? '')), modoMatch: normModoTab(kw.mode || kw.modo, 'diferente'), acaoNaAba: normAcaoTab(kw.action || kw.acao), objetoAcao: kw.actionTarget || kw.objetoAcao || '', variavelExecutarAcao: kw.ifVar || kw.seVar || '', textoPreencher: kw.text !== undefined ? kw.text : (kw.texto || '') };

                if (fnLow === 'regex.parse') return { acao: 'REGEX_PARSE', variavelFonte: String(pos[0] || kw.source || kw.fonte || '').replace(/^\$\{|\}$/g, ''), padrao: pos[1] || kw.pattern || kw.padrao || '', grupo: Number(pos[2] ?? kw.group ?? kw.grupo ?? 1), variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'regex.replace') return { acao: 'REGEX_REPLACE', variavelFonte: String(pos[0] || kw.source || kw.fonte || '').replace(/^\$\{|\}$/g, ''), padrao: pos[1] || kw.pattern || kw.padrao || '', substituto: pos[2] !== undefined ? pos[2] : (kw.with ?? kw.por ?? ''), variavelDestino: varDest || kw.dest || kw.destino };

                if (fnLow === 'dialog.message') return { acao: 'DIALOG_MESSAGE', titulo: pos[0] || kw.title || kw.titulo || '', mensagem: pos[1] || kw.message || kw.mensagem || '', botoes: kw.buttons || kw.botoes || 'OK', timeoutSeg: Number(kw.timeout) || 30, botaoDestino: varDest || kw.button || kw.botao };
                if (fnLow === 'dialog.input') return { acao: 'DIALOG_INPUT', titulo: pos[0] || kw.title || kw.titulo || '', mensagem: pos[1] || kw.message || kw.mensagem || '', valorPadrao: kw.default ?? kw.padrao ?? '', variavelDestino: varDest || kw.dest || kw.destino, botaoDestino: kw.button || kw.botao || '' };
                if (fnLow === 'dialog.select') return { acao: 'DIALOG_SELECT_LIST', titulo: pos[0] || kw.title || kw.titulo || '', mensagem: pos[1] || kw.message || kw.mensagem || '', itensVar: kw.items || kw.itens || '', opcoesFixas: kw.fixed || kw.fixas || '', itemDestino: varDest || kw.dest || kw.destino, botaoDestino: kw.button || kw.botao || '' };
                if (fnLow === 'dialog.form') return { acao: 'DIALOG_FORM', telaId: pos[0] || kw.screen || kw.tela || '', botaoDestino: varDest || kw.button || kw.botao || '' };
                if (fnLow === 'dialog.date') return { acao: 'DIALOG_DATE', titulo: pos[0] || kw.title || kw.titulo || 'Date', mensagem: pos[1] || kw.message || kw.mensagem || '', valorPadrao: kw.default || kw.padrao || '', variavelDestino: varDest || kw.dest || kw.destino, botaoDestino: kw.button || kw.botao || '' };

                if (fnLow === 'clipboard.get') return { acao: 'CLIPBOARD_GET', variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'clipboard.set') return { acao: 'CLIPBOARD_SET', texto: pos[0] !== undefined ? pos[0] : (kw.text ?? kw.texto ?? '') };
                if (fnLow === 'clipboard.clear') return { acao: 'CLIPBOARD_CLEAR' };

                if (fnLow === 'global.get') return { acao: 'GLOBAL_GET', variavel: pos[0] || kw.var || kw.variavel, variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow === 'global.set') {
                    const opG = String(kw.op || 'set').toLowerCase();
                    const opNorm = (opG === 'ifdifferent' || opG === 'if_different') ? 'se_diferente' : (opG === 'set' ? 'definir' : opG);
                    return { acao: 'GLOBAL_SET', variavel: pos[0] || kw.var || kw.variavel, valor: pos[1] !== undefined ? pos[1] : (kw.value ?? kw.valor), operacaoEscrita: opNorm };
                }

                if (fnLow === 'list.create') return { acao: 'LIST_CREATE', variavel: varDest || pos[0] };
                if (fnLow === 'list.add') return { acao: 'LIST_ADD', variavel: String(pos[0] || '').replace(/^\$\{|\}$/g, ''), item: pos[1] };
                if (fnLow === 'list.unique') return { acao: 'LIST_UNIQUE', variavel: String(pos[0] || varDest || '').replace(/^\$\{|\}$/g, '') };
                if (fnLow === 'list.merge') return { acao: 'LIST_MERGE', listaA: String(pos[0] || '').replace(/^\$\{|\}$/g, ''), listaB: String(pos[1] || '').replace(/^\$\{|\}$/g, ''), variavelDestino: varDest };
                if (fnLow === 'date.offset') return { acao: 'COMPUTE_DATE_OFFSET', dataBase: pos[0] || kw.base || '', dias: Number(pos[1] ?? kw.days ?? kw.dias ?? 0), variavelDestino: varDest || kw.dest || kw.destino };
                if (fnLow.startsWith('browser.')) {
                    return { acao: 'BROWSER_ACTION', metodo: fnLow.slice(8), alvo: pos[0] || kw.target || kw.objeto || kw.url || kw.key || '', valor: pos[1] !== undefined ? pos[1] : (kw.value ?? kw.val ?? ''), variavelDestino: varDest || kw.dest || kw.destino || '' };
                }
                if (fnLow === 'matrix.create') return { acao: 'MATRIX_OP', op: 'create', nome: varDest || pos[0] || kw.name || 'matrix', dimensoes: pos[1] || kw.dims || '', valores: kw.data || '' };
                if (fnLow === 'matrix.set') return { acao: 'MATRIX_OP', op: 'set', nome: String(pos[0] || kw.name || '').replace(/^this\./, ''), chaves: pos.slice(1, -1), valor: pos[pos.length - 1] };
                if (fnLow === 'matrix.get') return { acao: 'MATRIX_OP', op: 'get', nome: String(pos[0] || kw.name || '').replace(/^this\./, ''), chaves: pos.slice(1), variavelDestino: varDest || kw.dest || '' };

                const mTab = fn.match(/^table\.([A-Za-z0-9_]+)\.lookup$/i);
                if (mTab) {
                    const opT = String(kw.operator || kw.operador || kw.op || 'equal').toLowerCase();
                    const opTNorm = opT === 'contains' ? 'contem' : (opT === 'equal' ? 'igual' : (opT === 'startswith' ? 'comecacom' : opT));
                    return { acao: 'TABLE_LOOKUP', tabela: mTab[1], colunaBusca: pos[0] || kw.column || kw.coluna || '', valorBusca: pos[1] || kw.value || kw.valor || '', operador: opTNorm, destinoEncontrada: varDest || kw.found || kw.encontrada || '', mapearColunas: kw.map || kw.mapear || '' };
                }

                // Chamada de metodo da propria classe/contexto: metodo(), this.metodo() ou call metodo()
                if (fn.startsWith('this.') || fnLow === 'call' || (!fn.includes('.') && !varDest)) {
                    const nomeSub = fnLow === 'call' ? String(pos[0] || '') : (fn.startsWith('this.') ? fn.slice(5) : fn);
                    const argsPass = fnLow === 'call' ? pos.slice(1) : pos;
                    const argumentosObj = Object.assign({}, kw);
                    if (argsPass.length > 0) argumentosObj.__argsPosicionais = argsPass;
                    return { acao: 'CALL_SUBFLOW', subfluxo: nomeSub, argumentos: Object.keys(argumentosObj).length > 0 ? argumentosObj : undefined, variavelDestino: varDest || undefined, execucaoParalela: kw.paralelo === true };
                }
            }

            const mCallEv = exprDir.match(/^CALL_EVENT\s+["']?([A-Za-z0-9_.:-]+)["']?(?:\(\))?$/i);
            if (mCallEv) {
                return { acao: 'CALL_EVENT', evento: mCallEv[1], variavelDestino: varDest || undefined };
            }

            const mCallKw = exprDir.match(/^call\s+([A-Za-z0-9_.:-]+)(?:\(\))?$/i);
            if (mCallKw) {
                return { acao: 'CALL_SUBFLOW', subfluxo: mCallKw[1], variavelDestino: varDest || undefined };
            }

            if (varDest) {
                // Se for literal simples ou string interpolada, SET_VAR; se for expressao com operador/funcao, EVAL_EXPRESSION
                const ehStringSimples = (exprDir.startsWith('"') && exprDir.endsWith('"') && !exprDir.slice(1, -1).includes('"'))
                    || (exprDir.startsWith("'") && exprDir.endsWith("'") && !exprDir.slice(1, -1).includes("'"));
                const ehPrimitivo = exprDir === 'true' || exprDir === 'false' || /^-?\d+(\.\d+)?$/.test(exprDir);
                const ehIdentVar = /^(?:this\.)?[A-Za-z_][A-Za-z0-9_.\-ºª]*$/.test(exprDir);
                if (ehStringSimples || ehPrimitivo) {
                    return { acao: 'SET_VAR', variavel: varDest, valor: limparLiteralOuRef(exprDir) };
                }
                if (ehIdentVar) {
                    return { acao: 'SET_VAR', variavel: varDest, valor: exprDir.replace(/^this\./, '') };
                }
                return { acao: 'EVAL_EXPRESSION', variavel: varDest, expressao: exprDir };
            }

            // Fallback: linha estilo rpa legado
            const rpaPassos = this.compilarBlocoRpaParaPassos([raw]);
            return rpaPassos[0] || null;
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
                            out.push(`| ${id} | ${o.subtelaId || 'painel_tarefas'} | ${tp} | ${escaparCelulaMd(s.expressao || '')} | ${escaparCelulaMd(o.descricao || id)} |`);
                        });
                    });
                    out.push('');
                }

                const todasMatrizes = Object.assign({}, (ctx.matrizes && typeof ctx.matrizes === 'object') ? ctx.matrizes : {});
                if (Array.isArray(ctx.tabelaMenuMovimentos) && ctx.tabelaMenuMovimentos.length > 0 && !todasMatrizes.tabelaMenuMovimentos) {
                    todasMatrizes.tabelaMenuMovimentos = ctx.tabelaMenuMovimentos;
                }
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
                    out.push(`- subtela: ${cmd.subtelaId || 'painel_tarefas'}`);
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
                    if (Array.isArray(cmd.variaveisLocais) && cmd.variaveisLocais.length > 0) {
                        const locTxt = cmd.variaveisLocais.filter((v) => v && v.nome).map((v) => `${v.nome}:${v.tipo || 'string'}=${JSON.stringify(v.valor ?? '')}`).join(', ');
                        if (locTxt) out.push(`- variaveisLocais: ${locTxt}`);
                    }
                    if (cmd.descricao && cmd.descricao !== cmd.nome) out.push(`- descricao: ${cmd.descricao}`);
                    out.push('');
                    out.push('```marca');
                    out.push(...this.serializarPassosParaJg(cmd.passos || [], 0));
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
                        if (opIf === 'existeElemento') condStr = `web.exists(obj.${cIf.objeto})`;
                        else if (opIf === 'naoExisteElemento') condStr = `!web.exists(obj.${cIf.objeto})`;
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
                    linhas.push(`${pad}${pref}switch (${formatarStrJg(p.expressao || '')}) {`);
                    (p.casos || []).forEach((cs) => {
                        if (cs.tipo === 'padrao') linhas.push(`${pad}  default:`);
                        else linhas.push(`${pad}  case ${cs.tipo === 'contem' ? '~' : (cs.tipo === 'comecacom' ? '^' : '')}${formatarStrJg(cs.valor ?? '')}:`);
                        linhas.push(...this.serializarPassosParaJg(cs.passos || [], nivel + 2));
                    });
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
                    linhas.push(`${pad}${pref}for (${p.variavelItem || 'item'} of ${p.expressaoLista || p.variavelLista || p.lista || 'lista'}) {`);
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
                        linhas.push(`${pad}} catch (${p.variavelErro || 'v_LastError'}) {`);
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
                    const dpWc = p.variavelDestino ? `${p.variavelDestino} = ` : '';
                    const tgtWc = p.objeto ? `, target=obj.${p.objeto}` : '';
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

                const destPref = (p.variavelDestino || p.variavelResultado || p.itemDestino || p.botaoDestino) ? `${p.variavelDestino || p.variavelResultado || p.itemDestino || p.botaoDestino} = ` : '';
                const enModoTab = (m) => ({ igual: 'equal', diferente: 'notEqual', sempre: 'always' }[m] || m || 'equal');
                const enAcaoTab = (a) => ({ clicar_e_fechar: 'clickAndClose', preencher: 'fill', fechar: 'close' }[a] || a || 'clickAndClose');
                const enOpTab = (o) => ({ contem: 'contains', igual: 'equal', comecacom: 'startsWith' }[o] || o || 'equal');
                const enOpGlob = (o) => ({ se_diferente: 'ifDifferent', definir: 'set' }[o] || o || 'set');
                if (ac === 'SET_VAR') { linhas.push(`${pad}${pref}${p.variavel} = ${formatarStrJg(p.valor)}`); return; }
                if (ac === 'EVAL_EXPRESSION') { linhas.push(`${pad}${pref}${p.variavel} = ${p.expressao || ''}`); return; }
                if (ac === 'VAR_INC') { linhas.push(`${pad}${pref}${p.variavel} += ${p.valor ?? 1}`); return; }
                if (ac === 'VAR_DEC') { linhas.push(`${pad}${pref}${p.variavel} -= ${p.valor ?? 1}`); return; }
                if (ac === 'CALL_SUBFLOW') { linhas.push(`${pad}${pref}${p.variavelDestino ? `${p.variavelDestino} = call ` : ''}${p.subfluxo}()`); return; }
                if (ac === 'CALL_EVENT') { linhas.push(`${pad}${pref}${p.variavelDestino ? `${p.variavelDestino} = ` : ''}event.trigger(${formatarStrJg(p.evento || '')})`); return; }
                if (ac === 'SET_STATUS') { linhas.push(`${pad}${pref}status(${formatarStrJg(p.substatus || p.status || '')})`); return; }
                if (ac === 'WAIT_MS') { linhas.push(`${pad}${pref}wait(${p.ms || 250})`); return; }
                const fmtAlvoObj = (ob) => { const s = String(ob || ''); return (/^[A-Za-z_][A-Za-z0-9_\[\].ºª-]*$/.test(s) && !s.startsWith('obj.')) ? `obj.${s}` : formatarStrJg(s); };
                if (ac === 'BIND_VAR_DOM') { linhas.push(`${pad}${pref}bind(${p.variavel}, ${p.objeto === '__page__' ? '"__page__"' : fmtAlvoObj(p.objeto)}, ${formatarStrJg(p.propriedade || 'Text')}, event=${formatarStrJg(p.eventos || 'auto')}${p.aoMudarSubfluxo ? `, routine=${formatarStrJg(p.aoMudarSubfluxo)}` : ''}${p.regex ? `, regex=${formatarStrJg(p.regex)}` : ''})`); return; }
                if (ac === 'CLICK') { linhas.push(`${pad}${pref}${p.variavelResultado ? `${p.variavelResultado} = ` : ''}web.click(${fmtAlvoObj(p.objeto)})`); return; }
                if (ac === 'CLICK_IF_UNCHECKED') { linhas.push(`${pad}${pref}${p.variavelResultado ? `${p.variavelResultado} = ` : ''}web.check(obj.${p.objeto})`); return; }
                if (ac === 'POPULATE_TEXT') { linhas.push(`${pad}${pref}web.fill(obj.${p.objeto}, ${formatarStrJg(p.texto ?? '')})`); return; }
                if (ac === 'GET_ELEMENT_DETAIL') { linhas.push(`${pad}${pref}${destPref}web.read(obj.${p.objeto}, ${formatarStrJg(p.atributo || 'Own Text')})`); return; }
                if (ac === 'WEB_READ_ALL') { linhas.push(`${pad}${pref}${destPref}web.readAll(obj.${p.objeto}, ${formatarStrJg(p.atributo || 'Own Text')})`); return; }
                if (ac === 'WEB_CLICK_MATCHING') { linhas.push(`${pad}${pref}${destPref}web.clickMatching(obj.${p.objeto}, ${formatarStrJg(p.regex || '')}, attr=${formatarStrJg(p.atributo || 'title')}${p.excluirRegex ? `, excludeRegex=${formatarStrJg(p.excluirRegex)}` : ''}${p.delayMs !== undefined && Number(p.delayMs) !== 120 ? `, delayMs=${Number(p.delayMs)}` : ''}${typeof p.limite === 'number' ? `, limit=${p.limite}` : ''}${p.ignoreCase === false ? ', ignoreCase=false' : ''})`); return; }
                if (ac === 'WAIT_ELEMENT') { linhas.push(`${pad}${pref}web.wait(obj.${p.objeto}, ${p.timeoutMs || 10000})`); return; }
                if (ac === 'WAIT_NOT_ELEMENT') { linhas.push(`${pad}${pref}web.waitGone(obj.${p.objeto}, ${p.timeoutMs || 12000})`); return; }
                if (ac === 'DOM_WAIT_CHANGE') { linhas.push(`${pad}${pref}${destPref}web.waitChange(obj.${p.objeto}, ${p.timeoutMs || 10000}${p.atributo && p.atributo !== 'Own Text' ? `, attr=${formatarStrJg(p.atributo)}` : ''})`); return; }
                if (ac === 'UI_ENSURE_OPEN') { linhas.push(`${pad}${pref}${destPref}web.ensureOpen(obj.${p.objeto}, obj.${p.indicador || ''}, ${p.timeoutMs || 5000})`); return; }
                if (ac === 'UI_ENSURE_CLOSED') { linhas.push(`${pad}${pref}${destPref}web.ensureClosed(obj.${p.objeto}, obj.${p.indicador || ''}, ${p.timeoutMs || 5000})`); return; }
                if (ac === 'CLICK_LINK') { linhas.push(`${pad}${pref}web.clickText(obj.${p.objetoMenu}, ${formatarStrJg(p.texto || '')}${p.modo && p.modo !== 'cascata' ? `, mode=${formatarStrJg(p.modo)}` : ''})`); return; }
                if (ac === 'READ_SUBTELA_STATES') { linhas.push(`${pad}${pref}subscreen.read(${formatarStrJg(p.subtelaId || '')})`); return; }
                if (ac === 'TABLE_LOOKUP') { linhas.push(`${pad}${pref}${p.destinoEncontrada ? `${p.destinoEncontrada} = ` : ''}table.${p.tabela || 'tabelaMenuMovimentos'}.lookup(${formatarStrJg(p.colunaBusca || '')}, ${formatarStrJg(p.valorBusca || '')}, operator=${formatarStrJg(enOpTab(p.operador))}, map=${formatarStrJg(p.mapearColunas || '')})`); return; }
                if (ac === 'REGEX_PARSE') { linhas.push(`${pad}${pref}${destPref}regex.parse(${p.variavelFonte}, ${formatarStrJg(p.padrao || '')}, ${p.grupo ?? 1})`); return; }
                if (ac === 'REGEX_REPLACE') { linhas.push(`${pad}${pref}${destPref}regex.replace(${p.variavelFonte}, ${formatarStrJg(p.padrao || '')}, ${formatarStrJg(p.substituto ?? '')})`); return; }
                if (ac === 'TAB_CHECK_MATCH') { linhas.push(`${pad}${pref}${destPref}tab.check(${formatarStrJg(p.padraoUrl || '')}, obj.${p.objetoVerificar || ''}, regex=${formatarStrJg(p.regexExtrair || '')}, expected=${formatarStrJg(p.textoEsperado || '')}, mode=${formatarStrJg(enModoTab(p.modoMatch || 'igual'))}${Number(p.aguardarCargaMs) > 0 ? `, waitMs=${Number(p.aguardarCargaMs)}` : ''})`); return; }
                if (ac === 'TAB_ACTION_MATCH') { linhas.push(`${pad}${pref}tab.action(${formatarStrJg(p.padraoUrl || '')}, target=${formatarStrJg(p.objetoVerificar || '')}, regex=${formatarStrJg(p.regexExtrair || '')}, expected=${formatarStrJg(p.textoEsperado || '')}, mode=${formatarStrJg(enModoTab(p.modoMatch || 'diferente'))}, action=${formatarStrJg(enAcaoTab(p.acaoNaAba || 'clicar_e_fechar'))}, actionTarget=${formatarStrJg(p.objetoAcao || '')}, ifVar=${formatarStrJg(p.variavelExecutarAcao || '')}, text=${formatarStrJg(p.textoPreencher || '')})`); return; }
                if (ac === 'DIALOG_FORM') { linhas.push(`${pad}${pref}${p.botaoDestino ? `${p.botaoDestino} = ` : ''}dialog.form(${formatarStrJg(p.telaId || '')})`); return; }
                if (ac === 'DIALOG_SELECT_LIST') { linhas.push(`${pad}${pref}${p.itemDestino ? `${p.itemDestino} = ` : ''}dialog.select(${formatarStrJg(p.titulo || '')}, ${formatarStrJg(p.mensagem || '')}, items=${formatarStrJg(p.itensVar || '')}, fixed=${formatarStrJg(p.opcoesFixas || '')}, button=${formatarStrJg(p.botaoDestino || '')})`); return; }
                if (ac === 'DIALOG_MESSAGE') { linhas.push(`${pad}${pref}${p.botaoDestino ? `${p.botaoDestino} = ` : ''}dialog.message(${formatarStrJg(p.titulo || '')}, ${formatarStrJg(p.mensagem || '')}, buttons=${formatarStrJg(p.botoes || 'OK')}, timeout=${p.timeoutSeg || 30})`); return; }
                if (ac === 'DIALOG_INPUT') { linhas.push(`${pad}${pref}${p.variavelDestino ? `${p.variavelDestino} = ` : ''}dialog.input(${formatarStrJg(p.titulo || '')}, ${formatarStrJg(p.mensagem || '')}, default=${formatarStrJg(p.valorPadrao || '')}, button=${formatarStrJg(p.botaoDestino || '')})`); return; }
                if (ac === 'CLIPBOARD_GET') { linhas.push(`${pad}${pref}${destPref}clipboard.get()`); return; }
                if (ac === 'CLIPBOARD_SET') { linhas.push(`${pad}${pref}clipboard.set(${formatarStrJg(p.texto || '')})`); return; }
                if (ac === 'CLIPBOARD_CLEAR') { linhas.push(`${pad}${pref}clipboard.clear()`); return; }
                if (ac === 'GLOBAL_SET') { linhas.push(`${pad}${pref}global.set(${formatarStrJg(p.variavel || '')}, ${formatarStrJg(p.valor ?? '')}, op=${formatarStrJg(enOpGlob(p.operacaoEscrita || 'definir'))})`); return; }
                if (ac === 'GLOBAL_GET') { linhas.push(`${pad}${pref}${destPref}global.get(${formatarStrJg(p.variavel || '')})`); return; }
                if (ac === 'RETURN') { linhas.push(`${pad}${pref}return${p.valor !== undefined ? ' ' + formatarStrJg(p.valor) : ''}`); return; }
                if (ac === 'BREAK') { linhas.push(`${pad}${pref}break`); return; }
                if (ac === 'CONTINUE') { linhas.push(`${pad}${pref}continue`); return; }
                if (ac === 'IF_STOP_REQUESTED') { linhas.push(`${pad}${pref}checkStop()`); return; }
                if (ac === 'STOP_FLOW') { linhas.push(`${pad}${pref}stop(${formatarStrJg(p.mensagem || '')})`); return; }
                linhas.push(`${pad}${pref}${ac} ${JSON.stringify(p)}`);
                };
                _emitir();
                if (p.comentario && String(p.acao || '').toUpperCase() !== 'COMMENT' && linhas.length > _idxIni) {
                    const txtCInline = String(p.comentario).replace(/\r?\n/g, ' ').trim();
                    if (txtCInline) linhas[_idxIni] = `${linhas[_idxIni]} // ${txtCInline}`;
                }
            });
            return linhas;
        }
    }

    Object.freeze(JusGovAutomateParserMd.prototype);
    return JusGovAutomateParserMd;
}));
