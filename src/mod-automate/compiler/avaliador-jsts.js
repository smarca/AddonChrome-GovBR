/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/avaliador-jsts.js
- Hash: e10a4e9a92f01fbe3a7b9d2baf780d34
- Sign: b0f9dbd658e1ab7b8abcf3e7a5cc14dee5a50f00b452726dda85e8deaeca8fc8
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/avaliador-jsts.js
 * - Classe Exportada: JusGovJsTsAvaliador (UMD/IIFE)
 * - Responsabilidade: Avaliador/Interpretador nativo seguro (100% MV3-safe, ZERO eval / ZERO new Function)
 *   para expressões e blocos `code` com proteção anti-prototype-pollution, pipe `|>`/`|`/`->`,
 *   template literals com aspas aninhadas, operador `**=` e paridade ROOT-40 (`text.*`).
 * - Referências: ADR-012, ADR-015, ADR-018, ADR-211, ARQ-38, ROOT-00, ROOT-22, ROOT-40, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovJsTsAvaliador = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PROPS_BLOQUEADAS = new Set(['__proto__', 'constructor', 'prototype', '__definegetter__', '__definesetter__']);
    const _ehPropBloqueada = (k) => PROPS_BLOQUEADAS.has(String(k ?? '').toLowerCase());
    const _limparSigAv = (nm) => String(nm || '').trim().replace(/^(?:\$\$__?|\$__?|\$|&_)/, '').replace(/^this\./i, '').replace(/^\$__?/, '');

    const RX_TS_TIPO_INLINE = /(?<=[\w$?]\s*):\s*(?:readonly\s+)?(?:string|number|boolean|any|unknown|void|never|null|undefined|object|Date|RegExp|Array|Record|Map|Set|Promise|Partial|Required|Readonly|Pick|Omit|[A-Z][A-Za-z0-9_]*)(?:<[^>\{\}()=;]+>)?(?:\[\])*(?:\s*\|\s*(?:string|number|boolean|any|unknown|void|null|undefined|object|Date|RegExp|[A-Z][A-Za-z0-9_]*(?:<[^>\{\}()=;]+>)?(?:\[\])*))*(?=\s*(?:=|,|\)|;|$|\n|\{))/g;

    const NULL_AVALIADOR = Object.freeze({
        requerAvaliadorAvancado: () => false,
        removerAnotacoesTypeScript: (c) => String(c || ''),
        tokenizar: () => [{ tipo: 'EOF', valor: '' }],
        avaliar: () => undefined,
        avaliarExpressao: () => undefined,
        executarBlocoCodigo: () => undefined,
        executarBloco: () => ({ ok: true, resultado: undefined }),
        destruir: () => true
    });

    class JusGovJsTsAvaliador {
        static get NULL_OBJECT() { return NULL_AVALIADOR; }
        static avaliar(expr, ctx = {}) { return this.avaliarExpressao(expr, ctx); }

        static requerAvaliadorAvancado(expr) {
            const s = String(expr || '');
            return /\?\.|\?\?|=>|`|\$["']|\.\.|\|>|~\/|\$=|===|!==|@[A-Za-z_]|#[A-Za-z_]|(?<![<>!=])=(?!=)|["']\s*-\s*|\s-\s*["']|\b(?:concat|concatenar|removertexto|(?:text|str)\.(?:concat|remove|subtract))\s*\(|\btypeof\b|\bas\s+[A-Za-z]|\.\.\.|\?[^?:]+:|\b(?:Array|Object|JSON|Math|Number|String|Boolean|Date)\./i.test(s);
        }

        static removerAnotacoesTypeScript(codigo) {
            const src = String(codigo || ''), linhas = src.split(/\r?\n/), limpas = [];
            let pulandoInterface = 0;
            for (let i = 0; i < linhas.length; i++) {
                const ln = linhas[i], trim = ln.trim();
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
            let out = '', buf = '', aspa = null, esc = false;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (aspa) { out += c; if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspa) aspa = null; continue; }
                if (c === '$' && (s[i + 1] === '"' || s[i + 1] === "'")) { if (buf) { out += fn(buf); buf = ''; } aspa = s[i + 1]; out += c + aspa; i++; continue; }
                if (c === '"' || c === "'" || c === '`') { if (buf) { out += fn(buf); buf = ''; } aspa = c; out += c; continue; }
                buf += c;
            }
            if (buf) out += fn(buf);
            return out;
        }

        static tokenizar(codigo) {
            const src = this.removerAnotacoesTypeScript(codigo), n = src.length, tokens = [];
            let i = 0, prevTipo = '';
            while (i < n) {
                const c = src[i];
                if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { i++; continue; }
                if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
                if (c === '/' && src[i + 1] === '*') { i += 2; while (i + 1 < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }

                const ehDollarStrAv = (c === '$' && (src[i + 1] === '"' || src[i + 1] === "'"));
                if (c === '`' || ehDollarStrAv) {
                    const aspaT = ehDollarStrAv ? src[i + 1] : '`';
                    i += ehDollarStrAv ? 2 : 1;
                    const partes = []; let lit = '';
                    while (i < n && src[i] !== aspaT) {
                        if (src[i] === '\\' && i + 1 < n) {
                            const esc = src[++i];
                            lit += esc === 'n' ? '\n' : (esc === 't' ? '\t' : (esc === 'r' ? '\r' : (esc === 'b' ? '\b' : (esc === 'f' ? '\f' : (esc === 'v' ? '\v' : (esc === '0' ? '\0' : esc))))));
                            i++; continue;
                        }
                        if (ehDollarStrAv && src[i] === '{' && src[i + 1] === '{') { lit += '{'; i += 2; continue; }
                        if (ehDollarStrAv && src[i] === '}' && src[i + 1] === '}') { lit += '}'; i += 2; continue; }
                        const abreSubAv = (src[i] === '$' && src[i + 1] === '{') ? 2 : ((ehDollarStrAv && src[i] === '{') ? 1 : 0);
                        if (abreSubAv > 0) {
                            if (lit) { partes.push({ tipo: 'str', valor: lit }); lit = ''; }
                            i += abreSubAv;
                            let prof = 1, sub = '', qSub = null, escSub = false;
                            while (i < n && prof > 0) {
                                const chS = src[i];
                                if (qSub) {
                                    sub += chS; i++;
                                    if (escSub) escSub = false;
                                    else if (chS === '\\') escSub = true;
                                    else if (chS === qSub) qSub = null;
                                    continue;
                                }
                                if (chS === '"' || chS === "'" || chS === '`') { qSub = chS; sub += chS; i++; continue; }
                                if (chS === '{') prof++;
                                else if (chS === '}') { prof--; if (prof === 0) { i++; break; } }
                                sub += src[i++];
                            }
                            partes.push({ tipo: 'expr', valor: sub });
                            continue;
                        }
                        lit += src[i++];
                    }
                    if (lit) partes.push({ tipo: 'str', valor: lit });
                    if (src[i] === aspaT) i++;
                    tokens.push({ tipo: 'TEMPLATE', valor: partes }); prevTipo = 'TEMPLATE'; continue;
                }

                if (c === '"' || c === "'") {
                    const q = c; i++; let val = '';
                    while (i < n && src[i] !== q) {
                        if (src[i] === '\\' && i + 1 < n) {
                            const esc = src[++i];
                            val += esc === 'n' ? '\n' : (esc === 't' ? '\t' : (esc === 'r' ? '\r' : (esc === 'b' ? '\b' : (esc === 'f' ? '\f' : (esc === 'v' ? '\v' : (esc === '0' ? '\0' : esc))))));
                            i++; continue;
                        }
                        val += src[i++];
                    }
                    if (src[i] === q) i++;
                    tokens.push({ tipo: 'STRING', valor: val }); prevTipo = 'STRING'; continue;
                }

                if (c === '/' && (prevTipo === '' || prevTipo === 'OP' || prevTipo === 'PUNCT_OPEN')) {
                    let j = i + 1, emCls = false, achou = false;
                    while (j < n && src[j] !== '\n') {
                        if (src[j] === '\\') { j += 2; continue; }
                        if (src[j] === '[') emCls = true;
                        else if (src[j] === ']') emCls = false;
                        else if (src[j] === '/' && !emCls) { achou = true; break; }
                        j++;
                    }
                    if (achou) {
                        const padrao = src.slice(i + 1, j); let k = j + 1;
                        while (k < n && /[gimsuy]/.test(src[k])) k++;
                        tokens.push({ tipo: 'REGEX', valor: { padrao, flags: src.slice(j + 1, k) } });
                        i = k; prevTipo = 'REGEX'; continue;
                    }
                }

                if ((c >= '0' && c <= '9') || (c === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) {
                    const p2N = (c === '0' ? (c + (src[i + 1] || '')).toLowerCase() : '');
                    let valNum = 0;
                    if (p2N === '0x' && /[0-9a-fA-F]/.test(src[i + 2] || '')) {
                        i += 2; let hx = '';
                        while (i < n && (/[0-9a-fA-F_]/.test(src[i]))) { if (src[i] !== '_') hx += src[i]; i++; }
                        valNum = parseInt(hx, 16);
                    } else if (p2N === '0b' && /[01]/.test(src[i + 2] || '')) {
                        i += 2; let bn = '';
                        while (i < n && (/[01_]/.test(src[i]))) { if (src[i] !== '_') bn += src[i]; i++; }
                        valNum = parseInt(bn, 2);
                    } else if (p2N === '0o' && /[0-7]/.test(src[i + 2] || '')) {
                        i += 2; let oc = '';
                        while (i < n && (/[0-7_]/.test(src[i]))) { if (src[i] !== '_') oc += src[i]; i++; }
                        valNum = parseInt(oc, 8);
                    } else {
                        let num = '';
                        while (i < n && ((src[i] >= '0' && src[i] <= '9') || src[i] === '.' || src[i] === '_')) { if (src[i] !== '_') num += src[i]; i++; }
                        if (i < n && (src[i] === 'e' || src[i] === 'E') && (/[0-9]/.test(src[i + 1] || '') || ((src[i + 1] === '+' || src[i + 1] === '-') && /[0-9]/.test(src[i + 2] || '')))) {
                            num += src[i++];
                            if (src[i] === '+' || src[i] === '-') num += src[i++];
                            while (i < n && /[0-9_]/.test(src[i])) { if (src[i] !== '_') num += src[i]; i++; }
                        }
                        valNum = Number(num);
                    }
                    tokens.push({ tipo: 'NUMBER', valor: valNum }); prevTipo = 'NUMBER'; continue;
                }

                const tri = src.slice(i, i + 3);
                if (['===', '!==', '...', '??=', '||=', '&&=', '**='].includes(tri)) { tokens.push({ tipo: 'OP', valor: tri }); i += 3; prevTipo = 'OP'; continue; }
                const duo = src.slice(i, i + 2);
                if (['|>', '->', '?.', '??', '?:', '<>', '~=', '$=', '~/', '=>', '==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '&=', '*=', '/=', '%=', '^=', '**', '++', '--'].includes(duo)) { tokens.push({ tipo: 'OP', valor: duo }); i += 2; prevTipo = 'OP'; continue; }

                const ehConstAv = c === '&' && src[i + 1] === '_' && /[A-Za-z_À-ÿ]/.test(src[i + 2] || '');
                if (ehConstAv || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_' || c === '$' || ((c === '@' || c === '#' || c === '%') && /[A-Za-z_]/.test(src[i + 1] || '')) || c.charCodeAt(0) > 127) {
                    let id = '';
                    if (ehConstAv || c === '@' || c === '#' || c === '%' || c === '$') id += src[i++];
                    while (i < n) {
                        const ch = src[i];
                        if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9') || ch === '_' || ch === '$' || ch.charCodeAt(0) > 127) { id += ch; i++; continue; }
                        if (ch === '-' && /[A-Za-z0-9_]/.test(src[i + 1] || '') && /[A-Za-z0-9_]/.test(id[id.length - 1] || '') && (/^[$@#%&]/.test(id) || /^(?:Var_|Obj_|Win_|Evt_|Cmd_|v_|c_|g_|t_|s_|al_|_)/i.test(id))) { id += ch; i++; continue; }
                        break;
                    }
                    tokens.push({ tipo: 'IDENT', valor: id });
                    prevTipo = ['return', 'typeof', 'in', 'of', 'new', 'await'].includes(id) ? 'OP' : 'IDENT';
                    continue;
                }

                if ('()[]{}:;,'.includes(c)) { tokens.push({ tipo: 'PUNCT', valor: c }); prevTipo = '([{:,;'.includes(c) ? 'PUNCT_OPEN' : 'PUNCT_CLOSE'; i++; continue; }
                if ('=+-*/%<>!?.|'.includes(c)) { tokens.push({ tipo: 'OP', valor: c }); prevTipo = 'OP'; i++; continue; }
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
                if (_ehPropBloqueada(k)) return undefined;
                if (k in Object(obj)) return obj[k];
                const low = k.toLowerCase();
                if (typeof obj === 'object') {
                    const ks = Object.keys(obj);
                    for (let ki = 0; ki < ks.length; ki++) if (ks[ki].toLowerCase() === low) return obj[ks[ki]];
                }
                return undefined;
            };

            const resolverId = (nome, escopoExtra = null) => {
                const nmBruto = String(nome || ''), nmLowBruto = nmBruto.toLowerCase();
                if (escopoExtra && ['@item', '@param', '$item', '$_item', '$index', '$_index', '$acc', '$_acc'].includes(nmLowBruto)) {
                    const chImp = ['@param', '@item', '$item', '$_item'].includes(nmLowBruto) ? 'item' : (['$index', '$_index'].includes(nmLowBruto) ? 'index' : 'acc');
                    const vImp = obterPropSeguraCI(escopoExtra, chImp);
                    if (vImp !== undefined) return vImp;
                }
                if (nmBruto.startsWith('@') || nmBruto.startsWith('#') || nmBruto.startsWith('%')) {
                    return typeof env.resolverVar === 'function' ? env.resolverVar(nmBruto) : nmBruto;
                }
                const nmSemSig = _limparSigAv(nmBruto), nmLow = nmSemSig.toLowerCase();
                if (escopoExtra) { const vEx = obterPropSeguraCI(escopoExtra, nmSemSig); if (vEx !== undefined) return vEx; }
                const nativos = { true: true, false: false, null: null, undefined: undefined, nan: NaN, infinity: Infinity, math: Math, json: JSON, array: Array, object: Object, number: Number, string: String, boolean: Boolean, date: Date, regexp: RegExp, parseint: parseInt, parsefloat: parseFloat, isnan: isNaN, isfinite: isFinite };
                if (Object.prototype.hasOwnProperty.call(nativos, nmLow)) return nativos[nmLow];
                if (nmLow === 'this') return env.contextoThis || env.locais || {};
                if (env.locais) { const vLoc = obterPropSeguraCI(env.locais, nmSemSig); if (vLoc !== undefined) return vLoc; }
                if (typeof env.resolverVar === 'function') return env.resolverVar(nmSemSig);
                return undefined;
            };

            const tentarLerArrow = (escopoExtra) => {
                const salva = pos, params = [];
                if (atual().tipo === 'IDENT' && espiar(1).tipo === 'OP' && espiar(1).valor === '=>') { params.push(atual().valor); pos += 2; }
                else if (atual().tipo === 'PUNCT' && atual().valor === '(') {
                    pos++; let valido = true;
                    while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ')')) {
                        if (atual().tipo === 'IDENT') {
                            params.push(atual().valor); pos++;
                            if (consumir('OP', '=')) {
                                let pP = 0;
                                while (atual().tipo !== 'EOF' && !(pP === 0 && atual().tipo === 'PUNCT' && (atual().valor === ',' || atual().valor === ')'))) {
                                    if (atual().valor === '(' || atual().valor === '[') pP++;
                                    else if (atual().valor === ')' || atual().valor === ']') pP--;
                                    pos++;
                                }
                            }
                            if (!consumir('PUNCT', ',')) break;
                        } else { valido = false; break; }
                    }
                    if (!valido || !consumir('PUNCT', ')') || !consumir('OP', '=>')) { pos = salva; return null; }
                } else return null;

                const inicioCorpo = pos; let prof = 0;
                const ehBloco = atual().tipo === 'PUNCT' && atual().valor === '{';
                if (ehBloco) {
                    prof = 1; pos++;
                    while (atual().tipo !== 'EOF' && prof > 0) { if (atual().valor === '{') prof++; else if (atual().valor === '}') prof--; pos++; }
                } else {
                    while (atual().tipo !== 'EOF') {
                        const v = atual().valor;
                        if (prof === 0 && [',', ')', ']', '}', ';'].includes(v)) break;
                        if (['(', '[', '{'].includes(v)) prof++; else if ([')', ']', '}'].includes(v)) prof--;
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
                if (consumir('PUNCT', '(')) { const v = lerTernario(escopoExtra); consumir('PUNCT', ')'); return v; }
                if (consumir('PUNCT', '[')) {
                    const arr = [];
                    while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ']')) {
                        if (consumir('OP', '...')) { const sp = lerTernario(escopoExtra); if (Array.isArray(sp)) arr.push(...sp); }
                        else arr.push(lerTernario(escopoExtra));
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
                            if (sp && typeof sp === 'object') Object.keys(sp).forEach((sk) => { if (!_ehPropBloqueada(sk)) obj[sk] = sp[sk]; });
                        } else {
                            const kTk = atual(); pos++;
                            const chave = String(kTk.valor);
                            if (consumir('PUNCT', ':')) {
                                const valProp = lerTernario(escopoExtra);
                                if (!_ehPropBloqueada(chave)) obj[chave] = valProp;
                            } else if (kTk.tipo === 'IDENT' && !_ehPropBloqueada(chave)) {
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
                        pos++; const clsTk = atual(); pos++; const args = [];
                        if (consumir('PUNCT', '(')) {
                            while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ')')) { args.push(lerTernario(escopoExtra)); if (!consumir('PUNCT', ',')) break; }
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
                let nomeQual = atual().tipo === 'IDENT' ? atual().valor : '', val = lerPrimaria(escopoExtra), objPai = null;
                while (atual().tipo !== 'EOF') {
                    if (consumir('OP', '?.')) {
                        if (consumir('PUNCT', '[')) {
                            const idxsO = [];
                            while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ']')) { idxsO.push(lerTernario(escopoExtra)); if (!consumir('PUNCT', ',')) break; }
                            consumir('PUNCT', ']');
                            for (let io = 0; io < idxsO.length; io++) {
                                const idx = idxsO[io]; objPai = val;
                                if (Array.isArray(idx) && val !== null && val !== undefined && typeof val === 'object') val = idx.map((subI) => (!_ehPropBloqueada(subI) ? val[subI] : undefined));
                                else val = (val !== null && val !== undefined && !_ehPropBloqueada(idx)) ? val[idx] : undefined;
                            }
                            nomeQual = '';
                        } else if (consumir('PUNCT', '(')) {
                            const args = [];
                            while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ')')) { args.push(lerTernario(escopoExtra)); if (!consumir('PUNCT', ',')) break; }
                            consumir('PUNCT', ')');
                            val = (typeof val === 'function') ? val.apply(objPai, args) : undefined;
                            objPai = null; nomeQual = '';
                        } else {
                            const propTk = atual(); pos++; objPai = val; const pNm = String(propTk.valor);
                            val = obterPropSeguraCI(val, pNm); nomeQual = nomeQual ? `${nomeQual}.${pNm}` : '';
                        }
                    } else if (consumir('OP', '.')) {
                        const propTk = atual(); pos++; objPai = val; const pNm = String(propTk.valor);
                        if (String(nomeQual || '').toLowerCase() === 'this') { nomeQual = pNm; val = resolverId(pNm, escopoExtra); objPai = null; }
                        else { val = obterPropSeguraCI(val, pNm); nomeQual = nomeQual ? `${nomeQual}.${pNm}` : ''; }
                    } else if (consumir('PUNCT', '[')) {
                        const idxs = [];
                        while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ']')) { idxs.push(lerTernario(escopoExtra)); if (!consumir('PUNCT', ',')) break; }
                        consumir('PUNCT', ']');
                        for (let ii = 0; ii < idxs.length; ii++) {
                            const idx = idxs[ii]; objPai = val;
                            if (Array.isArray(idx) && val !== null && val !== undefined && typeof val === 'object') val = idx.map((subI) => (!_ehPropBloqueada(subI) ? val[subI] : undefined));
                            else val = (val !== null && val !== undefined && !_ehPropBloqueada(idx)) ? val[idx] : undefined;
                        }
                        nomeQual = '';
                    } else if (consumir('PUNCT', '(')) {
                        const args = [];
                        while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ')')) {
                            if (consumir('OP', '...')) { const sp = lerTernario(escopoExtra); if (Array.isArray(sp)) args.push(...sp); }
                            else args.push(lerTernario(escopoExtra));
                            if (!consumir('PUNCT', ',')) break;
                        }
                        consumir('PUNCT', ')');
                        const achatarConcat = (itens) => { let acc = ''; for (let ci = 0; ci < itens.length; ci++) { const it = itens[ci]; if (Array.isArray(it)) acc += achatarConcat(it); else if (it !== undefined && it !== null) acc += String(it); } return acc; };
                        const fnUpLocal = String(nomeQual || '').toUpperCase();
                        if (typeof val === 'function') val = val.apply(objPai, args);
                        else if (['CONCAT', 'CONCATENAR', 'STR.CONCAT', 'TEXT.CONCAT'].includes(fnUpLocal)) val = achatarConcat(args);
                        else if (['STR.REMOVE', 'STR.SUBTRACT', 'TEXT.REMOVE', 'TEXT.SUBTRACT', 'REMOVERTEXTO', 'REMOVER'].includes(fnUpLocal)) {
                            let baseR = String(args[0] ?? '');
                            for (let ri = 1; ri < args.length; ri++) { const remR = String(args[ri] ?? ''); if (remR) baseR = baseR.split(remR).join(''); }
                            val = baseR;
                        } else if (nomeQual && typeof env.chamarFuncao === 'function') val = env.chamarFuncao(fnUpLocal, args);
                        else val = undefined;
                        objPai = null; nomeQual = '';
                    } else break;
                }
                return val;
            };

            const lerUnaria = (escopoExtra) => {
                if (consumir('IDENT', 'typeof')) return typeof lerUnaria(escopoExtra);
                if (consumir('IDENT', 'await')) return lerUnaria(escopoExtra);
                if (consumir('OP', '!') || (atual().tipo === 'IDENT' && ['not', 'nao'].includes(atual().valor.toLowerCase()) && (pos++, true))) return !lerUnaria(escopoExtra);
                if (consumir('OP', '-')) return -Number(lerUnaria(escopoExtra));
                if (consumir('OP', '+')) return +Number(lerUnaria(escopoExtra));
                return lerPosfixa(escopoExtra);
            };
            /* ADR-232: Exponenciação `**` associativa à direita (`2 ** 3 ** 2 === 512`) + `DIV`/`MOD` */
            const lerPot = (escopoExtra) => {
                const v = lerUnaria(escopoExtra);
                if (consumir('OP', '**')) return Math.pow(Number(v), Number(lerPot(escopoExtra)));
                return v;
            };
            const lerMult = (escopoExtra) => {
                let v = lerPot(escopoExtra);
                while ((atual().tipo === 'OP' && ['*', '/', '%'].includes(atual().valor)) || (atual().tipo === 'IDENT' && /^(?:div|mod)$/i.test(atual().valor))) {
                    const op = String(tokens[pos++].valor).toLowerCase(), r = lerPot(escopoExtra);
                    if (op === '*') v = Number(v) * Number(r);
                    else if (op === '/') v = Number(r) !== 0 ? Number(v) / Number(r) : 0;
                    else if (op === 'div') v = Number(r) !== 0 ? Math.trunc(Number(v) / Number(r)) : 0;
                    else v = Number(r) !== 0 ? Number(v) % Number(r) : 0;
                }
                return v;
            };
            const subtrairOuRemoverStr = (esq, dir) => {
                if ((typeof esq === 'string' && typeof dir === 'string') || (typeof esq === 'string' && (esq.trim() === '' || Number.isNaN(Number(esq))))) {
                    const rem = String(dir ?? '');
                    return rem ? esq.split(rem).join('') : esq;
                }
                return Number(esq) - Number(dir);
            };
            const lerSoma = (escopoExtra) => {
                let v = lerMult(escopoExtra);
                while (atual().tipo === 'OP' && (atual().valor === '+' || atual().valor === '-')) {
                    const op = tokens[pos++].valor, r = lerMult(escopoExtra);
                    v = op === '+' ? ((typeof v === 'string' || typeof r === 'string') ? (String(v ?? '') + String(r ?? '')) : (Number(v) + Number(r))) : subtrairOuRemoverStr(v, r);
                }
                return v;
            };
            const lerRel = (escopoExtra) => {
                let v = lerSoma(escopoExtra);
                while ((atual().tipo === 'OP' && ['<', '<=', '>', '>='].includes(atual().valor)) || (atual().tipo === 'IDENT' && atual().valor === 'in')) {
                    const op = tokens[pos++].valor, r = lerSoma(escopoExtra);
                    if (op === '<') v = v < r; else if (op === '<=') v = v <= r; else if (op === '>') v = v > r; else if (op === '>=') v = v >= r;
                    else if (op === 'in') v = Boolean(r && typeof r === 'object' && String(v) in r);
                }
                return v;
            };
            const lerIg = (escopoExtra) => {
                let v = lerRel(escopoExtra);
                while (atual().tipo === 'OP' && ['===', '!==', '==', '!=', '<>', '~=', '$=', '~/', '='].includes(atual().valor)) {
                    const op = tokens[pos++].valor, r = lerRel(escopoExtra);
                    if (op === '===') v = v === r; else if (op === '!==') v = v !== r; else if (op === '==' || op === '=') v = (v == r);
                    else if (op === '~=') v = String(v ?? '').toLowerCase().includes(String(r ?? '').toLowerCase());
                    else if (op === '$=') v = String(v ?? '').toLowerCase().endsWith(String(r ?? '').toLowerCase());
                    else if (op === '~/') { try { v = new RegExp(String(r ?? ''), 'i').test(String(v ?? '')); } catch (_) { v = false; } }
                    else v = v != r;
                }
                return v;
            };
            const lerAnd = (escopoExtra) => { let v = lerIg(escopoExtra); while (consumir('OP', '&&') || (atual().tipo === 'IDENT' && atual().valor.toLowerCase() === 'and' && (pos++, true))) { const r = lerIg(escopoExtra); v = v && r; } return v; };
            const lerOr = (escopoExtra) => { let v = lerAnd(escopoExtra); while (consumir('OP', '||') || (atual().tipo === 'IDENT' && atual().valor.toLowerCase() === 'or' && (pos++, true))) { const r = lerAnd(escopoExtra); v = v || r; } return v; };
            const lerNullish = (escopoExtra) => { let v = lerOr(escopoExtra); while (atual().tipo === 'OP' && (atual().valor === '??' || atual().valor === '?:')) { const opN = tokens[pos++].valor, r = lerOr(escopoExtra); v = opN === '?:' ? (v ? v : r) : ((v !== null && v !== undefined) ? v : r); } return v; };

            /* ADR-211: Corrige `atual(1)` -> `espiar(1)` para habilitar pipe simples `|` */
            const lerPipe = (escopoExtra) => {
                let v = lerNullish(escopoExtra);
                const PipeSync = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || null;
                while (atual().tipo === 'OP' && (atual().valor === '|>' || atual().valor === '|' || atual().valor === '->')) {
                    const opP = atual().valor;
                    if (opP === '->') {
                        pos++;
                        if (atual().tipo === 'IDENT') {
                            const alvoNm = _limparSigAv(tokens[pos++].valor);
                            if (alvoNm && typeof env.definirVar === 'function') env.definirVar(alvoNm, v);
                        }
                        continue;
                    }
                    const proxTk = espiar(1);
                    if (opP === '|' && !(proxTk.tipo === 'IDENT' && PipeSync && typeof PipeSync.ehOperacaoSuportada === 'function' && PipeSync.ehOperacaoSuportada(proxTk.valor))) break;
                    pos++;
                    if (atual().tipo === 'IDENT') {
                        const fnNm = String(tokens[pos++].valor || ''), argsPipe = [];
                        if (consumir('PUNCT', '(')) {
                            while (atual().tipo !== 'EOF' && !(atual().tipo === 'PUNCT' && atual().valor === ')')) { argsPipe.push(lerNullish(escopoExtra)); if (!consumir('PUNCT', ',')) break; }
                            consumir('PUNCT', ')');
                        }
                        if (PipeSync && typeof PipeSync.executarEstagio === 'function') {
                            const hPipeAv = Object.assign({}, env || {}, {
                                variaveisSnapshot: Object.assign({}, (env && env.locais) || {}, escopoExtra || {}),
                                gravarVar: (kV, valV) => { if (env && typeof env.definirVar === 'function') env.definirVar(kV, valV); }
                            });
                            v = PipeSync.executarEstagio(v, fnNm, argsPipe, hPipeAv);
                        }
                    }
                }
                return v;
            };

            const lerTernario = (escopoExtra) => {
                const cond = lerPipe(escopoExtra);
                if (consumir('OP', '?')) { const entao = lerTernario(escopoExtra); consumir('PUNCT', ':'); const senao = lerTernario(escopoExtra); return cond ? entao : senao; }
                return cond;
            };

            return lerTernario(env.escopoExtra || null);
        }

        static _avaliarTokensSlice(sliceTokens, env, escopoExtra) {
            const recon = sliceTokens.map((t) => {
                if (t.tipo === 'STRING') return JSON.stringify(t.valor);
                if (t.tipo === 'REGEX') return `/${t.valor.padrao}/${t.valor.flags}`;
                if (t.tipo === 'TEMPLATE') return '`' + t.valor.map((p) => p.tipo === 'str' ? p.valor : ('${' + p.valor + '}')).join('') + '`';
                return String(t.valor);
            }).join(' ');
            return this.avaliarExpressao(recon, Object.assign({}, env, { escopoExtra }));
        }

        static executarBlocoCodigo(codigoBloco, env = {}) {
            const limpo = this.removerAnotacoesTypeScript(codigoBloco);
            const removerComentInline = (s) => {
                let aspa = null, esc = false;
                for (let k = 0; k < s.length - 1; k++) {
                    const ch = s[k];
                    if (aspa) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === aspa) aspa = null; continue; }
                    if (ch === '"' || ch === "'" || ch === '`') { aspa = ch; continue; }
                    if (ch === '/' && s[k + 1] === '/' && (k === 0 || s[k - 1] !== ':')) return s.slice(0, k).trimEnd();
                }
                return s;
            };
            const linhas = limpo.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('//') && !/^#(?:[ \t]|$)/.test(l) && !/^REM(?:[ \t]|$)/i.test(l));
            const ehEnvEstrut = Boolean(env && typeof env === 'object' && (env.locais || typeof env.resolverVar === 'function' || typeof env.definirVar === 'function'));
            const locais = ehEnvEstrut ? (env.locais || {}) : ((env && typeof env === 'object') ? env : {});
            const envEf = ehEnvEstrut ? Object.assign({}, env, { locais }) : { locais };
            const gravar = (nome, val) => {
                const k = _limparSigAv(nome);
                if (!k) return;
                if (typeof envEf.definirVar === 'function') envEf.definirVar(k, val);
                locais[k] = val;
            };

            let ultimoValor;
            let emComentBlocoAv = false;
            for (let i = 0; i < linhas.length; i++) {
                let rawL = linhas[i];
                if (emComentBlocoAv) { if (rawL.includes('*/')) emComentBlocoAv = false; continue; }
                if (rawL.startsWith('/*')) { if (!rawL.includes('*/')) emComentBlocoAv = true; continue; }
                const ln = removerComentInline(rawL).replace(/;\s*$/, '').trim();
                if (!ln || ln === '{' || ln === '}') continue;
                if (/^return\b/.test(ln)) { const exprRet = ln.replace(/^return\s*/, '').trim(); return exprRet ? this.avaliarExpressao(exprRet, envEf) : ultimoValor; }

                const mIncDec = ln.match(/^(?:(\+\+|--)?\s*((?:\$?(?:this\.|global\.|ctx\.|local\.)?)?\$?[A-Za-z_][\w$-]*)\s*(\+\+|--)?)$/);
                if (mIncDec && (mIncDec[1] || mIncDec[3])) {
                    const opId = mIncDec[1] || mIncDec[3], alvoId = mIncDec[2], kId = _limparSigAv(alvoId);
                    const antId = Number(typeof envEf.resolverVar === 'function' ? envEf.resolverVar(kId) : locais[kId]) || 0;
                    const nvId = opId === '++' ? (antId + 1) : (antId - 1);
                    gravar(alvoId, nvId);
                    ultimoValor = nvId;
                    continue;
                }

                const mDestObj = ln.match(/^(?:const|let|var)\s*\{([^}]+)\}\s*=\s*(.+)$/);
                if (mDestObj) {
                    const objVal = this.avaliarExpressao(mDestObj[2], envEf) || {};
                    mDestObj[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((item) => {
                        const [esq, defExpr] = item.split('=').map((x) => x.trim()), [origK, aliasK] = esq.split(':').map((x) => x.trim());
                        let v = (objVal && typeof objVal === 'object' && !_ehPropBloqueada(origK)) ? objVal[origK] : undefined;
                        if (v === undefined && defExpr) v = this.avaliarExpressao(defExpr, envEf);
                        gravar(aliasK || origK, v);
                    });
                    continue;
                }
                const mDestArr = ln.match(/^(?:const|let|var)\s*\[([^\]]+)\]\s*=\s*(.+)$/);
                if (mDestArr) {
                    const arrVal = this.avaliarExpressao(mDestArr[2], envEf), lista = Array.isArray(arrVal) ? arrVal : [];
                    mDestArr[1].split(',').map((s) => s.trim()).forEach((item, idx) => {
                        if (!item) return;
                        if (item.startsWith('...')) { gravar(item.slice(3).trim(), lista.slice(idx)); return; }
                        const [nm, defExpr] = item.split('=').map((x) => x.trim());
                        let v = lista[idx]; if (v === undefined && defExpr) v = this.avaliarExpressao(defExpr, envEf);
                        gravar(nm, v);
                    });
                    continue;
                }

                /* ADR-211 / ADR-232: Inclui `%=`, `&=`, `^=`, `**=` na regex e normaliza sigilos ao ler `ant` */
                const mAtrib = ln.match(/^(?:(?:const|let|var)\s+)?((?:\$?(?:this\.|global\.|ctx\.|local\.)?)?\$?[A-Za-z_][\w$-]*)\s*(\?\?=|\|\|=|&&=|\*\*=|\+=|-=|\*=|\/=|%=|&=|\^=|=)\s*(.+)$/);
                if (mAtrib) {
                    const alvo = mAtrib[1], op = mAtrib[2], kAnt = _limparSigAv(alvo);
                    const dir = this.avaliarExpressao(mAtrib[3], envEf);
                    const ant = typeof envEf.resolverVar === 'function' ? envEf.resolverVar(kAnt) : locais[kAnt];
                    let novo = dir;
                    if (op === '+=') novo = (typeof ant === 'string' || typeof dir === 'string') ? (String(ant ?? '') + String(dir ?? '')) : (Number(ant || 0) + Number(dir || 0));
                    else if (op === '-=') novo = Number(ant || 0) - Number(dir || 0);
                    else if (op === '&=') novo = String(ant ?? '') + String(dir ?? '');
                    else if (op === '%=') novo = Number(dir) !== 0 ? (Number(ant || 0) % Number(dir)) : 0;
                    else if (op === '^=' || op === '**=') novo = Math.pow(Number(ant || 0), Number(dir || 0));
                    else if (op === '*=') novo = Number(ant || 0) * Number(dir || 0);
                    else if (op === '/=') novo = Number(dir) !== 0 ? Number(ant || 0) / Number(dir) : 0;
                    else if (op === '??=') novo = (ant !== null && ant !== undefined) ? ant : dir;
                    else if (op === '||=') novo = ant || dir;
                    else if (op === '&&=') novo = ant && dir;
                    gravar(alvo, novo);
                    ultimoValor = novo;
                    continue;
                }
                ultimoValor = this.avaliarExpressao(ln, envEf);
            }
            return ultimoValor;
        }

        static executarBloco(codigoBloco, env = {}) {
            return { ok: true, resultado: this.executarBlocoCodigo(codigoBloco, env) };
        }

        static destruir() { return true; }
    }

    return JusGovJsTsAvaliador;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'avaliador_jsts';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/avaliador-jsts.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
