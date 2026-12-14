/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/avaliador-jsts.js
- Hash: ef4c89a26077e9fceff746cfa2ec81d9
- Sign: 7470333994cd8084a9f6f3cc09483d7bcd9c68768602aa173edba6a0acabba56
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/avaliador-jsts.js
 * - Classe Exportada: JusGovJsTsAvaliador (UMD/IIFE)
 * - Responsabilidade: Avaliador/Interpretador nativo seguro (100% MV3-safe,
 *   ZERO eval e ZERO new Function) para expressões e blocos `code` em
 *   JavaScript / TypeScript avançado dentro de variáveis, objetos, if, while,
 *   do..while, for e switch do módulo de automação.
 * - Referências: ADR-012, ADR-015, ADR-018, ARQ-38, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovJsTsAvaliador = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PROPS_BLOQUEADAS = new Set(['__proto__', 'constructor', 'prototype', '__defineGetter__', '__defineSetter__']);
    const RX_TS_TIPO_INLINE = /(?<=[\w$?]\s*):\s*(?:readonly\s+)?(?:string|number|boolean|any|unknown|void|never|null|undefined|object|Date|RegExp|Array|Record|Map|Set|Promise|Partial|Required|Readonly|Pick|Omit|[A-Z][A-Za-z0-9_]*)(?:<[^>{}()=;]+>)?(?:\[\])*(?:\s*\|\s*(?:string|number|boolean|any|unknown|void|null|undefined|object|Date|RegExp|[A-Z][A-Za-z0-9_]*(?:<[^>{}()=;]+>)?(?:\[\])*))*(?=\s*(?:=|,|\)|;|$|\n|\{))/g;

    class JusGovJsTsAvaliador {
        static get NULL_OBJECT() { return Object.freeze({ avaliarExpressao: () => undefined, executarBloco: () => ({ ok: true, resultado: undefined }) }); }
        static requerAvaliadorAvancado(expr) {
            const s = String(expr || '');
            return /\?\.|\?\?|=>|`|===|!==|@[A-Za-z_]|#[A-Za-z_]|(?<![<>!=])=(?!=)|["']\s*-\s*|\s-\s*["']|\b(?:concat|concatenar|removertexto|str\.concat|str\.remove|str\.subtract)\s*\(|\btypeof\b|\bas\s+[A-Za-z]|\.\.\.|\?[^?:]+:|\b(?:Array|Object|JSON|Math|Number|String|Boolean|Date)\./i.test(s);
        }

        static removerAnotacoesTypeScript(codigo) {
            const src = String(codigo || '');
            const linhas = src.split(/\r?\n/);
            const limpas = [];
            let pulandoInterface = 0;

            for (let i = 0; i < linhas.length; i++) {
                const ln = linhas[i];
                const trim = ln.trim();
                if (pulandoInterface > 0) {
                    pulandoInterface += (trim.match(/\{/g) || []).length - (trim.match(/\}/g) || []).length;
                    if (pulandoInterface < 0) pulandoInterface = 0;
                    continue;
                }
                if (/^(?:export\s+)?interface\s+[A-Za-z_]\w*/.test(trim)) {
                    pulandoInterface = (trim.match(/\{/g) || []).length - (trim.match(/\}/g) || []).length;
                    if (pulandoInterface <= 0 && !trim.includes('{')) pulandoInterface = 0;
                    continue;
                }
                if (/^(?:export\s+)?type\s+[A-Za-z_]\w*(?:<[^>]+>)?\s*=/.test(trim)) continue;

                limpas.push(this._transformarForaStrings(ln, (seg) => {
                    let t = seg;
                    t = t.replace(/\b(?:public|private|protected|readonly)\s+/g, '');
                    t = t.replace(/\s+as\s+(?:const|string|number|boolean|any|unknown|object|Record<[^>]+>|Array<[^>]+>|[A-Z][A-Za-z0-9_]*(?:<[^>]+>)?(?:\[\])*)\b/g, '');
                    t = t.replace(RX_TS_TIPO_INLINE, '');
                    t = t.replace(/([A-Za-z_$][\w$]*)\?(?=\s*(?:=|,|\)))/g, '$1');
                    return t;
                }));
            }
            return limpas.join('\n');
        }

        static _transformarForaStrings(linha, fn) {
            const s = String(linha || '');
            let out = '';
            let buf = '';
            let aspa = null;
            let esc = false;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (aspa) {
                    out += c;
                    if (esc) { esc = false; continue; }
                    if (c === '\\') { esc = true; continue; }
                    if (c === aspa) aspa = null;
                    continue;
                }
                if (c === '"' || c === "'" || c === '`') {
                    if (buf) { out += fn(buf); buf = ''; }
                    aspa = c;
                    out += c;
                    continue;
                }
                buf += c;
            }
            if (buf) out += fn(buf);
            return out;
        }

        static tokenizar(codigo) {
            const src = this.removerAnotacoesTypeScript(codigo);
            const n = src.length;
            const tokens = [];
            let i = 0;
            let prevTipo = '';

            while (i < n) {
                const c = src[i];
                if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { i++; continue; }
                if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
                if (c === '/' && src[i + 1] === '*') { i += 2; while (i + 1 < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }

                if (c === '`') {
                    i++;
                    const partes = [];
                    let lit = '';
                    while (i < n && src[i] !== '`') {
                        if (src[i] === '\\' && i + 1 < n) {
                            const esc = src[++i];
                            lit += esc === 'n' ? '\n' : (esc === 't' ? '\t' : (esc === 'r' ? '\r' : (esc === 'b' ? '\b' : (esc === 'f' ? '\f' : (esc === 'v' ? '\v' : (esc === '0' ? '\0' : esc))))));
                            i++;
                            continue;
                        }
                        if (src[i] === '$' && src[i + 1] === '{') {
                            if (lit) { partes.push({ tipo: 'str', valor: lit }); lit = ''; }
                            i += 2;
                            let prof = 1;
                            let sub = '';
                            while (i < n && prof > 0) {
                                if (src[i] === '{') prof++;
                                else if (src[i] === '}') { prof--; if (prof === 0) { i++; break; } }
                                sub += src[i++];
                            }
                            partes.push({ tipo: 'expr', valor: sub });
                            continue;
                        }
                        lit += src[i++];
                    }
                    if (lit) partes.push({ tipo: 'str', valor: lit });
                    if (src[i] === '`') i++;
                    tokens.push({ tipo: 'TEMPLATE', valor: partes });
                    prevTipo = 'TEMPLATE';
                    continue;
                }

                if (c === '"' || c === "'") {
                    const q = c;
                    i++;
                    let val = '';
                    while (i < n && src[i] !== q) {
                        if (src[i] === '\\' && i + 1 < n) {
                            const esc = src[++i];
                            val += esc === 'n' ? '\n' : (esc === 't' ? '\t' : (esc === 'r' ? '\r' : (esc === 'b' ? '\b' : (esc === 'f' ? '\f' : (esc === 'v' ? '\v' : (esc === '0' ? '\0' : esc))))));
                            i++;
                            continue;
                        }
                        val += src[i++];
                    }
                    if (src[i] === q) i++;
                    tokens.push({ tipo: 'STRING', valor: val });
                    prevTipo = 'STRING';
                    continue;
                }

                if (c === '/' && (prevTipo === '' || prevTipo === 'OP' || prevTipo === 'PUNCT_OPEN')) {
                    let j = i + 1;
                    let emCls = false;
                    let achou = false;
                    while (j < n && src[j] !== '\n') {
                        if (src[j] === '\\') { j += 2; continue; }
                        if (src[j] === '[') emCls = true;
                        else if (src[j] === ']') emCls = false;
                        else if (src[j] === '/' && !emCls) { achou = true; break; }
                        j++;
                    }
                    if (achou) {
                        const padrao = src.slice(i + 1, j);
                        let k = j + 1;
                        while (k < n && /[gimsuy]/.test(src[k])) k++;
                        const flags = src.slice(j + 1, k);
                        i = k;
                        tokens.push({ tipo: 'REGEX', valor: { padrao, flags } });
                        prevTipo = 'REGEX';
                        continue;
                    }
                }

                if ((c >= '0' && c <= '9') || (c === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) {
                    let num = '';
                    while (i < n && ((src[i] >= '0' && src[i] <= '9') || src[i] === '.' || src[i] === '_')) {
                        if (src[i] !== '_') num += src[i];
                        i++;
                    }
                    tokens.push({ tipo: 'NUMBER', valor: Number(num) });
                    prevTipo = 'NUMBER';
                    continue;
                }

                const tri = src.slice(i, i + 3);
                if (['===', '!==', '...', '??=', '||=', '&&='].includes(tri)) {
                    tokens.push({ tipo: 'OP', valor: tri });
                    i += 3;
                    prevTipo = 'OP';
                    continue;
                }

                const duo = src.slice(i, i + 2);
                if (['?.', '??', '?:', '<>', '~=', '=>', '==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '&=', '*=', '/=', '%=', '^=', '**=', '**', '++', '--'].includes(duo)) {
                    tokens.push({ tipo: 'OP', valor: duo });
                    i += 2;
                    prevTipo = 'OP';
                    continue;
                }

                const ehConstAv = c === '&' && src[i + 1] === '_' && /[A-Za-z_À-ÿ]/.test(src[i + 2] || '');
                if (ehConstAv || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_' || c === '$' || ((c === '@' || c === '#' || c === '%') && /[A-Za-z_]/.test(src[i + 1] || '')) || c.charCodeAt(0) > 127) {
                    let id = '';
                    if (ehConstAv || c === '@' || c === '#' || c === '%' || c === '$') { id += src[i++]; }
                    while (i < n) {
                        const ch = src[i];
                        const okId = (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9') || ch === '_' || ch === '$' || ch.charCodeAt(0) > 127;
                        if (okId) { id += ch; i++; continue; }
                        /* Equalizacao ROOT-28/ROOT-29: alinha suporte a hifen interno para todos os sigilos incluindo &_ */
                        if (ch === '-' && /[A-Za-z0-9_]/.test(src[i + 1] || '') && /[A-Za-z0-9_]/.test(id[id.length - 1] || '') && (/^[$@#%&]/.test(id) || /^(?:Var_|Obj_|Win_|Evt_|Cmd_|v_|c_|g_|t_|s_|al_|_)/i.test(id))) {
                            id += ch; i++; continue;
                        }
                        break;
                    }
                    tokens.push({ tipo: 'IDENT', valor: id });
                    prevTipo = ['return', 'typeof', 'in', 'of', 'new', 'await'].includes(id) ? 'OP' : 'IDENT';
                    continue;
                }

                if ('()[]{}:;,'.includes(c)) {
                    tokens.push({ tipo: 'PUNCT', valor: c });
                    prevTipo = '([{:,;'.includes(c) ? 'PUNCT_OPEN' : 'PUNCT_CLOSE';
                    i++;
                    continue;
                }
                if ('=+-*/%<>!?.'.includes(c)) {
                    tokens.push({ tipo: 'OP', valor: c });
                    prevTipo = 'OP';
                    i++;
                    continue;
                }
                i++;
            }
            tokens.push({ tipo: 'EOF', valor: '' });
            return tokens;
        }

        static avaliarExpressao(expressao, env = {}) {
            const tokens = this.tokenizar(expressao);
            let pos = 0;
            const atual = () => tokens[pos] || tokens[tokens.length - 1];
            const espiar = (k = 1) => tokens[pos + k] || tokens[tokens.length - 1];
            const consumir = (tipo, valor = null) => {
                const tk = atual();
                if (tk.tipo === tipo && (valor === null || (tipo === 'IDENT' ? String(tk.valor).toLowerCase() === String(valor).toLowerCase() : tk.valor === valor))) { pos++; return tk; }
                return null;
            };

            const obterPropSeguraCI = (obj, chave) => {
                if (obj === null || obj === undefined) return undefined;
                const k = String(chave ?? '');
                if (PROPS_BLOQUEADAS.has(k.toLowerCase())) return undefined;
                if (k in Object(obj)) return obj[k];
                const low = k.toLowerCase();
                if (typeof obj === 'object') {
                    const ks = Object.keys(obj);
                    for (let ki = 0; ki < ks.length; ki++) {
                        if (ks[ki].toLowerCase() === low) return obj[ks[ki]];
                    }
                }
                return undefined;
            };

            const resolverId = (nome, escopoExtra = null) => {
                const nmBruto = String(nome || '');
                /* Sigilos: @Objeto e #Janela delegam direto ao resolvedor do motor; $Variavel remove '$' mantendo compatibilidade */
                if (nmBruto.startsWith('@') || nmBruto.startsWith('#') || nmBruto.startsWith('%')) {
                    return typeof env.resolverVar === 'function' ? env.resolverVar(nmBruto) : nmBruto;
                }
                const nmSemSig = nmBruto.replace(/^(?:\$\$_?|\$_?|&_)/, '');
                nome = nmSemSig;
                const nmLow = nmSemSig.toLowerCase();
                if (escopoExtra) {
                    const vEx = obterPropSeguraCI(escopoExtra, nome);
                    if (vEx !== undefined) return vEx;
                }
                if (nmLow === 'true') return true;
                if (nmLow === 'false') return false;
                if (nmLow === 'null') return null;
                if (nmLow === 'undefined') return undefined;
                if (nmLow === 'nan') return NaN;
                if (nmLow === 'infinity') return Infinity;
                if (nmLow === 'math') return Math;
                if (nmLow === 'json') return JSON;
                if (nmLow === 'array') return Array;
                if (nmLow === 'object') return Object;
                if (nmLow === 'number') return Number;
                if (nmLow === 'string') return String;
                if (nmLow === 'boolean') return Boolean;
                if (nmLow === 'date') return Date;
                if (nmLow === 'regexp') return RegExp;
                if (nmLow === 'parseint') return parseInt;
                if (nmLow === 'parsefloat') return parseFloat;
                if (nmLow === 'isnan') return isNaN;
                if (nmLow === 'isfinite') return isFinite;
                if (nmLow === 'this') return env.contextoThis || env.locais || {};
                if (env.locais) {
                    const vLoc = obterPropSeguraCI(env.locais, nome);
                    if (vLoc !== undefined) return vLoc;
                }
                if (typeof env.resolverVar === 'function') return env.resolverVar(nome);
                return undefined;
            };

            const tentarLerArrow = (escopoExtra) => {
                const salva = pos;
                const params = [];
                if (atual().tipo === 'IDENT' && espiar(1).tipo === 'OP' && espiar(1).valor === '=>') {
                    params.push(atual().valor);
                    pos += 2;
                } else if (atual().tipo === 'PUNCT' && atual().valor === '(') {
                    pos++;
                    let valido = true;
                    while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ')')) {
                        if (atual().tipo === 'IDENT') {
                            params.push(atual().valor);
                            pos++;
                            if (consumir('OP', '=')) {
                                let pP = 0;
                                while (atual().tipo !== 'EOF' && !(pP === 0 && atual().tipo === 'PUNCT' && (atual().valor === ',' || atual().valor === ')'))) {
                                    if (atual().valor === '(' || atual().valor === '[') pP++;
                                    else if (atual().valor === ')' || atual().valor === ']') pP--;
                                    pos++;
                                }
                            }
                            if (!consumir('PUNCT', ',')) break;
                        } else {
                            valido = false;
                            break;
                        }
                    }
                    if (!valido || !consumir('PUNCT', ')') || !consumir('OP', '=>')) {
                        pos = salva;
                        return null;
                    }
                } else {
                    return null;
                }

                const inicioCorpo = pos;
                let prof = 0;
                const ehBloco = atual().tipo === 'PUNCT' && atual().valor === '{';
                if (ehBloco) {
                    prof = 1;
                    pos++;
                    while (atual().tipo !== 'EOF' && prof > 0) {
                        if (atual().valor === '{') prof++;
                        else if (atual().valor === '}') prof--;
                        pos++;
                    }
                } else {
                    while (atual().tipo !== 'EOF') {
                        const v = atual().valor;
                        if (prof === 0 && (v === ',' || v === ')' || v === ']' || v === '}' || v === ';')) break;
                        if (v === '(' || v === '[' || v === '{') prof++;
                        else if (v === ')' || v === ']' || v === '}') prof--;
                        pos++;
                    }
                }
                const tokensCorpo = tokens.slice(inicioCorpo, pos);
                return (...argsFn) => {
                    const subEscopo = Object.assign({}, escopoExtra || {});
                    params.forEach((pNm, idx) => { subEscopo[pNm] = argsFn[idx]; });
                    if (ehBloco) {
                        const idxRet = tokensCorpo.findIndex((t) => t.tipo === 'IDENT' && t.valor === 'return');
                        const sliceRet = idxRet >= 0 ? tokensCorpo.slice(idxRet + 1, tokensCorpo.length - 1) : tokensCorpo.slice(1, -1);
                        return this._avaliarTokensSlice(sliceRet, env, subEscopo);
                    }
                    return this._avaliarTokensSlice(tokensCorpo, env, subEscopo);
                };
            };

            const lerPrimaria = (escopoExtra) => {
                const arrow = tentarLerArrow(escopoExtra);
                if (arrow) return arrow;

                const tk = atual();
                if (tk.tipo === 'NUMBER' || tk.tipo === 'STRING') { pos++; return tk.valor; }
                if (tk.tipo === 'REGEX') { pos++; return new RegExp(tk.valor.padrao, tk.valor.flags); }
                if (tk.tipo === 'TEMPLATE') {
                    pos++;
                    return tk.valor.map((p) => {
                        if (p.tipo === 'str') return p.valor;
                        const v = this.avaliarExpressao(p.valor, Object.assign({}, env, { locais: Object.assign({}, env.locais || {}, escopoExtra || {}) }));
                        return v === undefined || v === null ? '' : String(v);
                    }).join('');
                }
                if (consumir('PUNCT', '(')) {
                    const v = lerTernario(escopoExtra);
                    consumir('PUNCT', ')');
                    return v;
                }
                if (consumir('PUNCT', '[')) {
                    const arr = [];
                    while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ']')) {
                        if (consumir('OP', '...')) {
                            const sp = lerTernario(escopoExtra);
                            if (Array.isArray(sp)) arr.push(...sp);
                        } else {
                            arr.push(lerTernario(escopoExtra));
                        }
                        if (!consumir('PUNCT', ',')) break;
                    }
                    consumir('PUNCT', ']');
                    return arr;
                }
                if (consumir('PUNCT', '{')) {
                    const obj = {};
                    while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === '}')) {
                        if (consumir('OP', '...')) {
                            const sp = lerTernario(escopoExtra);
                            if (sp && typeof sp === 'object') Object.assign(obj, sp);
                        } else {
                            const kTk = atual();
                            pos++;
                            const chave = String(kTk.valor);
                            if (consumir('PUNCT', ':')) {
                                if (!PROPS_BLOQUEADAS.has(chave)) obj[chave] = lerTernario(escopoExtra);
                                else lerTernario(escopoExtra);
                            } else if (kTk.tipo === 'IDENT' && !PROPS_BLOQUEADAS.has(chave)) {
                                obj[chave] = resolverId(chave, escopoExtra);
                            }
                        }
                        if (!consumir('PUNCT', ',')) break;
                    }
                    consumir('PUNCT', '}');
                    return obj;
                }
                if (tk.tipo === 'IDENT') {
                    if (tk.valor === 'new') {
                        pos++;
                        const clsTk = atual();
                        pos++;
                        const args = [];
                        if (consumir('PUNCT', '(')) {
                            while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ')')) {
                                args.push(lerTernario(escopoExtra));
                                if (!consumir('PUNCT', ',')) break;
                            }
                            consumir('PUNCT', ')');
                        }
                        if (clsTk.valor === 'Date') return new Date(...args);
                        if (clsTk.valor === 'RegExp') return new RegExp(...args);
                        if (clsTk.valor === 'Set') return new Set(...args);
                        if (clsTk.valor === 'Map') return new Map(...args);
                        return null;
                    }
                    pos++;
                    return resolverId(tk.valor, escopoExtra);
                }
                return undefined;
            };

            const lerPosfixa = (escopoExtra) => {
                let nomeQual = atual().tipo === 'IDENT' ? atual().valor : '';
                let val = lerPrimaria(escopoExtra);
                let objPai = null;

                while (atual().tipo !== 'EOF') {
                    if (consumir('OP', '?.')) {
                        if (consumir('PUNCT', '[')) {
                            const idx = lerTernario(escopoExtra);
                            consumir('PUNCT', ']');
                            objPai = val;
                            val = (val !== null && val !== undefined && !PROPS_BLOQUEADAS.has(String(idx))) ? val[idx] : undefined;
                            nomeQual = '';
                        } else if (consumir('PUNCT', '(')) {
                            const args = [];
                            while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ')')) {
                                args.push(lerTernario(escopoExtra));
                                if (!consumir('PUNCT', ',')) break;
                            }
                            consumir('PUNCT', ')');
                            val = (typeof val === 'function') ? val.apply(objPai, args) : undefined;
                            objPai = null;
                            nomeQual = '';
                        } else {
                            const propTk = atual();
                            pos++;
                            objPai = val;
                            const pNm = String(propTk.valor);
                            val = obterPropSeguraCI(val, pNm);
                            nomeQual = nomeQual ? `${nomeQual}.${pNm}` : '';
                        }
                    } else if (consumir('OP', '.')) {
                        const propTk = atual();
                        pos++;
                        objPai = val;
                        const pNm = String(propTk.valor);
                        if (String(nomeQual || '').toLowerCase() === 'this') {
                            nomeQual = pNm;
                            val = resolverId(pNm, escopoExtra);
                            objPai = null;
                        } else {
                            val = obterPropSeguraCI(val, pNm);
                            nomeQual = nomeQual ? `${nomeQual}.${pNm}` : '';
                        }
                    } else if (consumir('PUNCT', '[')) {
                        const idx = lerTernario(escopoExtra);
                        consumir('PUNCT', ']');
                        objPai = val;
                        val = (val !== null && val !== undefined && !PROPS_BLOQUEADAS.has(String(idx))) ? val[idx] : undefined;
                        nomeQual = '';
                    } else if (consumir('PUNCT', '(')) {
                        const args = [];
                        while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ')')) {
                            if (consumir('OP', '...')) {
                                const sp = lerTernario(escopoExtra);
                                if (Array.isArray(sp)) args.push(...sp);
                            } else {
                                args.push(lerTernario(escopoExtra));
                            }
                            if (!consumir('PUNCT', ',')) break;
                        }
                        consumir('PUNCT', ')');
                        const achatarConcat = (itens) => {
                            let acc = '';
                            for (let ci = 0; ci < itens.length; ci++) {
                                const it = itens[ci];
                                if (Array.isArray(it)) acc += achatarConcat(it);
                                else if (it !== undefined && it !== null) acc += String(it);
                            }
                            return acc;
                        };
                        const fnUpLocal = String(nomeQual || '').toUpperCase();
                        if (typeof val === 'function') {
                            val = val.apply(objPai, args);
                        } else if (fnUpLocal === 'CONCAT' || fnUpLocal === 'CONCATENAR' || fnUpLocal === 'STR.CONCAT') {
                            val = achatarConcat(args);
                        } else if (fnUpLocal === 'STR.REMOVE' || fnUpLocal === 'STR.SUBTRACT' || fnUpLocal === 'REMOVERTEXTO' || fnUpLocal === 'REMOVER') {
                            let baseR = String(args[0] ?? '');
                            for (let ri = 1; ri < args.length; ri++) {
                                const remR = String(args[ri] ?? '');
                                if (remR) baseR = baseR.split(remR).join('');
                            }
                            val = baseR;
                        } else if (nomeQual && typeof env.chamarFuncao === 'function') {
                            val = env.chamarFuncao(fnUpLocal, args);
                        } else {
                            val = undefined;
                        }
                        objPai = null;
                        nomeQual = '';
                    } else {
                        break;
                    }
                }
                return val;
            };

            const lerUnaria = (escopoExtra) => {
                if (consumir('IDENT', 'typeof')) return typeof lerUnaria(escopoExtra);
                if (consumir('IDENT', 'await')) return lerUnaria(escopoExtra);
                if (consumir('OP', '!') || (atual().tipo === 'IDENT' && (atual().valor.toLowerCase() === 'not' || atual().valor.toLowerCase() === 'nao') && (pos++, true))) return !lerUnaria(escopoExtra);
                if (consumir('OP', '-')) return -Number(lerUnaria(escopoExtra));
                if (consumir('OP', '+')) return +Number(lerUnaria(escopoExtra));
                return lerPosfixa(escopoExtra);
            };

            const lerPot = (escopoExtra) => {
                let v = lerUnaria(escopoExtra);
                while (consumir('OP', '**')) v = Math.pow(Number(v), Number(lerUnaria(escopoExtra)));
                return v;
            };

            const lerMult = (escopoExtra) => {
                let v = lerPot(escopoExtra);
                while (atual().tipo === 'OP' && ['*', '/', '%'].includes(atual().valor)) {
                    const op = tokens[pos++].valor;
                    const r = lerPot(escopoExtra);
                    if (op === '*') v = Number(v) * Number(r);
                    else if (op === '/') v = Number(r) !== 0 ? Number(v) / Number(r) : 0;
                    else v = Number(r) !== 0 ? Number(v) % Number(r) : 0;
                }
                return v;
            };

            const subtrairOuRemoverStr = (esq, dir) => {
                /* ADR-025: Álgebra de strings: "123abcde456" - "abcde" - "6" - "xxx" = "12345" */
                if ((typeof esq === 'string' && typeof dir === 'string') || (typeof esq === 'string' && (esq.trim() === '' || Number.isNaN(Number(esq))))) {
                    const rem = String(dir ?? '');
                    return rem ? esq.split(rem).join('') : esq;
                }
                return Number(esq) - Number(dir);
            };
            const lerSoma = (escopoExtra) => {
                let v = lerMult(escopoExtra);
                while (atual().tipo === 'OP' && (atual().valor === '+' || atual().valor === '-')) {
                    const op = tokens[pos++].valor;
                    const r = lerMult(escopoExtra);
                    if (op === '+') {
                        v = (typeof v === 'string' || typeof r === 'string') ? (String(v ?? '') + String(r ?? '')) : (Number(v) + Number(r));
                    } else {
                        v = subtrairOuRemoverStr(v, r);
                    }
                }
                return v;
            };

            const lerRel = (escopoExtra) => {
                let v = lerSoma(escopoExtra);
                while ((atual().tipo === 'OP' && ['<', '<=', '>', '>='].includes(atual().valor)) || (atual().tipo === 'IDENT' && atual().valor === 'in')) {
                    const op = tokens[pos++].valor;
                    const r = lerSoma(escopoExtra);
                    if (op === '<') v = v < r;
                    else if (op === '<=') v = v <= r;
                    else if (op === '>') v = v > r;
                    else if (op === '>=') v = v >= r;
                    else if (op === 'in') v = Boolean(r && typeof r === 'object' && String(v) in r);
                }
                return v;
            };

            const lerIg = (escopoExtra) => {
                let v = lerRel(escopoExtra);
                /* ADR-021: Suporta '=', '==', '===', '!=', '!==' em expressões condicionais (ex.: $A = $X = $Y ou $A = Z() = H()) */
                while (atual().tipo === 'OP' && ['===', '!==', '==', '!=', '<>', '~=', '='].includes(atual().valor)) {
                    const op = tokens[pos++].valor;
                    const r = lerRel(escopoExtra);
                    if (op === '===') v = v === r;
                    else if (op === '!==') v = v !== r;
                    else if (op === '==' || op === '=') v = (v == r);
                    else if (op === '~=') v = String(v ?? '').toLowerCase().includes(String(r ?? '').toLowerCase());
                    else v = v != r;
                }
                return v;
            };

            const lerAnd = (escopoExtra) => {
                let v = lerIg(escopoExtra);
                while (consumir('OP', '&&') || (atual().tipo === 'IDENT' && atual().valor.toLowerCase() === 'and' && (pos++, true))) { const r = lerIg(escopoExtra); v = v && r; }
                return v;
            };

            const lerOr = (escopoExtra) => {
                let v = lerAnd(escopoExtra);
                while (consumir('OP', '||') || (atual().tipo === 'IDENT' && atual().valor.toLowerCase() === 'or' && (pos++, true))) { const r = lerAnd(escopoExtra); v = v || r; }
                return v;
            };

            const lerNullish = (escopoExtra) => {
                let v = lerOr(escopoExtra);
                while (atual().tipo === 'OP' && (atual().valor === '??' || atual().valor === '?:')) { const opN = tokens[pos++].valor; const r = lerOr(escopoExtra); v = opN === '?:' ? (v ? v : r) : ((v !== null && v !== undefined) ? v : r); }
                return v;
            };

            /* Suporte nativo a Pipe (|>, |) e redirecionamento (->) no avaliador de expressoes */
            const lerPipe = (escopoExtra) => {
                let v = lerNullish(escopoExtra);
                const PipeSync = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || null;
                while (atual().tipo === 'OP' && (atual().valor === '|>' || atual().valor === '|' || atual().valor === '->')) {
                    const opP = atual().valor;
                    if (opP === '->') {
                        pos++;
                        if (atual().tipo === 'IDENT') {
                            const alvoNm = String(tokens[pos++].valor || '').replace(/^(?:\$\$_?|\$__?|\$_?)/, '');
                            if (alvoNm && typeof env.definirVar === 'function') env.definirVar(alvoNm, v);
                        }
                        continue;
                    }
                    if (opP === '|' && !(atual(1).tipo === 'IDENT' && PipeSync && typeof PipeSync.ehOperacaoSuportada === 'function' && PipeSync.ehOperacaoSuportada(atual(1).valor))) {
                        break;
                    }
                    pos++;
                    if (atual().tipo === 'IDENT') {
                        const fnNm = String(tokens[pos++].valor || '');
                        const argsPipe = [];
                        if (consumir('PUNCT', '(')) {
                            while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ')')) {
                                argsPipe.push(lerNullish(escopoExtra));
                                if (!consumir('PUNCT', ',')) break;
                            }
                            consumir('PUNCT', ')');
                        }
                        if (PipeSync && typeof PipeSync.executarEstagio === 'function') {
                            v = PipeSync.executarEstagio(v, fnNm, argsPipe, env);
                        }
                    }
                }
                return v;
            };

            const lerTernario = (escopoExtra) => {
                const cond = lerPipe(escopoExtra);
                if (consumir('OP', '?')) {
                    const entao = lerTernario(escopoExtra);
                    consumir('PUNCT', ':');
                    const senao = lerTernario(escopoExtra);
                    return cond ? entao : senao;
                }
                return cond;
            };

            return lerTernario(env.escopoExtra || null);
        }

        static _avaliarTokensSlice(sliceTokens, env, escopoExtra) {
            const recon = sliceTokens.map((t) => {
                if (t.tipo === 'STRING') return JSON.stringify(t.valor);
                if (t.tipo === 'REGEX') return `/${t.valor.padrao}/${t.valor.flags}`;
                if (t.tipo === 'TEMPLATE') {
                    return '`' + t.valor.map((p) => p.tipo === 'str' ? p.valor : ('${' + p.valor + '}')).join('') + '`';
                }
                return String(t.valor);
            }).join(' ');
            return this.avaliarExpressao(recon, Object.assign({}, env, { escopoExtra }));
        }

        static executarBlocoCodigo(codigoBloco, env = {}) {
            const limpo = this.removerAnotacoesTypeScript(codigoBloco);
            const linhas = limpo.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('//'));
            const locais = env.locais || {};
            const gravar = (nome, val) => {
                const k = String(nome || '').trim().replace(/^(?:\$\$_?|\$_?|&_)/, '').replace(/^this\./i, '').replace(/^\$_?/, '');
                if (!k) return;
                if (typeof env.definirVar === 'function') env.definirVar(k, val);
                locais[k] = val;
            };

            let ultimoValor = undefined;
            for (let i = 0; i < linhas.length; i++) {
                const ln = linhas[i].replace(/;\s*$/, '').trim();
                if (!ln || ln === '{' || ln === '}') continue;

                if (/^return\b/.test(ln)) {
                    const exprRet = ln.replace(/^return\s*/, '').trim();
                    return exprRet ? this.avaliarExpressao(exprRet, env) : ultimoValor;
                }

                const mDestObj = ln.match(/^(?:const|let|var)\s*\{([^}]+)\}\s*=\s*(.+)$/);
                if (mDestObj) {
                    const objVal = this.avaliarExpressao(mDestObj[2], env) || {};
                    mDestObj[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((item) => {
                        const [esq, defExpr] = item.split('=').map((x) => x.trim());
                        const [origK, aliasK] = esq.split(':').map((x) => x.trim());
                        const destNm = aliasK || origK;
                        let v = (objVal && typeof objVal === 'object' && !PROPS_BLOQUEADAS.has(origK)) ? objVal[origK] : undefined;
                        if (v === undefined && defExpr) v = this.avaliarExpressao(defExpr, env);
                        gravar(destNm, v);
                    });
                    continue;
                }

                const mDestArr = ln.match(/^(?:const|let|var)\s*\[([^\]]+)\]\s*=\s*(.+)$/);
                if (mDestArr) {
                    const arrVal = this.avaliarExpressao(mDestArr[2], env);
                    const lista = Array.isArray(arrVal) ? arrVal : [];
                    mDestArr[1].split(',').map((s) => s.trim()).forEach((item, idx) => {
                        if (!item) return;
                        if (item.startsWith('...')) { gravar(item.slice(3).trim(), lista.slice(idx)); return; }
                        const [nm, defExpr] = item.split('=').map((x) => x.trim());
                        let v = lista[idx];
                        if (v === undefined && defExpr) v = this.avaliarExpressao(defExpr, env);
                        gravar(nm, v);
                    });
                    continue;
                }

                const mAtrib = ln.match(/^(?:(?:const|let|var)\s+)?((?:\$?(?:this\.|global\.|ctx\.|local\.)?)?\$?[A-Za-z_][\w$-]*)\s*(\?\?=|\|\|=|&&=|\+=|-=|\*=|\/=|=)\s*(.+)$/);
                if (mAtrib) {
                    const alvo = mAtrib[1];
                    const op = mAtrib[2];
                    const dir = this.avaliarExpressao(mAtrib[3], env);
                    const ant = typeof env.resolverVar === 'function' ? env.resolverVar(alvo.replace(/^this\./, '')) : locais[alvo];
                    let novo = dir;
                    if (op === '+=') novo = ant + dir;
                    else if (op === '-=') novo = Number(ant) - Number(dir);
                    else if (op === '**=') novo = Math.pow(Number(ant || 0), Number(dir || 0));
                    else if (op === '*=') novo = Number(ant) * Number(dir);
                    else if (op === '/=') novo = Number(dir) !== 0 ? Number(ant) / Number(dir) : 0;
                    else if (op === '??=') novo = (ant !== null && ant !== undefined) ? ant : dir;
                    else if (op === '||=') novo = ant || dir;
                    else if (op === '&&=') novo = ant && dir;
                    gravar(alvo, novo);
                    ultimoValor = novo;
                    continue;
                }

                ultimoValor = this.avaliarExpressao(ln, env);
            }
            return ultimoValor;
        }
    }

    return JusGovJsTsAvaliador;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "avaliador_jsts";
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
            origem: "src/mod-automate/compiler/avaliador-jsts.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
