/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/normalizador-sintaxe.js
- Hash: 84c56f90460d0d8b1af76f6d5ff61eff
- Sign: 92ce963b2ab8c84da993f55ad66eeaea2ca23812a88a436294ddc4a01f55a790
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/normalizador-sintaxe.js
 * - Classe Exportada: JusGovMarcaNormalizadorSintaxe (UMD/IIFE)
 * - Responsabilidade: Front-end normalizador sintático e tradutor de importação para Marca canônica
 *   (ROOT-40), remoção de chaves de sigilos (incl. sigilos duplos), união de continuações multilinha
 *   e formatação oficial com namespaces ROOT-40 completos.
 * - Referências: ADR-012, ADR-015, ADR-018, ADR-050, ADR-208, ARQ-38, ROOT-22, ROOT-27, ROOT-40.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaNormalizadorSintaxe = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const DIALETOS_SUPORTADOS = Object.freeze([
        'marca', 'python', 'javascript', 'javascript_oo', 'typescript', 'vbscript',
        'c', 'cpp', 'pascal', 'pascal_oo', 'csharp', 'java', 'css', 'md', 'json'
    ]);

    const NULL_NORMALIZADOR = Object.freeze({
        detectarDialeto: () => 'marca',
        removerChavesSigilos: (t) => String(t ?? ''),
        dividirInstrucoesPorPontoVirgula: (l) => [String(l || '')],
        unirLinhasContinuacaoSintatica: (ls) => (Array.isArray(ls) ? ls.slice() : String(ls || '').split(/\r?\n/)),
        normalizarLinhasParaCompilador: (ls) => ({ dialeto: 'marca', linhas: Array.isArray(ls) ? ls.slice() : String(ls || '').split(/\r?\n/), avisos: [] }),
        formatarBlocoParaMarca: (c) => String(c || ''),
        formatarBlocoParaJavaScriptOO: (c) => String(c || ''),
        desugarMarcaPascal: (c) => String(c ?? ''),
        desugarMarcaIndentada: (c) => String(c ?? ''),
        converterParaMarcaCondensada: (c) => String(c ?? ''),
        traduzirCodigoMarcaIdioma: (c) => String(c ?? '')
    });

    class JusGovMarcaNormalizadorSintaxe {
        static get NULL_OBJECT() { return NULL_NORMALIZADOR; }

        static detectarDialeto(codigo, dicaFence = '') {
            const dica = String(dicaFence || '').trim().toLowerCase();
            if (['marca', 'jg', 'rpa'].includes(dica)) return 'marca';
            if (['ts', 'typescript'].includes(dica)) return 'typescript';
            if (['py', 'python'].includes(dica)) return 'python';
            if (['java'].includes(dica)) return 'java';
            if (['cs', 'csharp', 'c#'].includes(dica)) return 'csharp';
            if (['c'].includes(dica)) return 'c';
            if (['cpp', 'c++', 'cxx'].includes(dica)) return 'cpp';
            if (['vbs', 'vbscript', 'vb', 'vba'].includes(dica)) return 'vbscript';
            if (['pascal_oo', 'object_pascal', 'delphi'].includes(dica)) return 'pascal_oo';
            if (['pascal', 'pas'].includes(dica)) return 'pascal';
            if (['css'].includes(dica)) return 'css';
            if (['md', 'markdown'].includes(dica)) return 'md';
            if (['json'].includes(dica)) return 'json';
            if (['js', 'javascript', 'jsoo', 'javascript_oo', 'code'].includes(dica)) return 'javascript';

            const txt = String(codigo || '').trim();
            if (!txt) return 'marca';
            if (/^\s*(?:\{[\s\S]*\}|\[[\s\S]*\])\s*$/.test(txt) && /"[^"]+"\s*:/.test(txt)) { try { JSON.parse(txt); return 'json'; } catch (_) { } }
            if (/^\s*#{1,3}\s+\S/m.test(txt) && /```[a-z0-9_#+-]*/i.test(txt)) return 'md';
            if (/^\s*(?:[.#@a-zA-Z][^{};]*\{[^}]*:[^}]+;[^}]*\})\s*$/m.test(txt) && !/\b(?:if|while|for|function|return|await|let|var|const)\b/.test(txt)) return 'css';
            /* ADR-218 / ADR-227: Marca v2.5 (sigilos ou comandos canônicos com BEGIN..END Pascal) tem precedência absoluta sobre Delphi/Pascal */
            if (/(?:\$[A-Za-z_]|@[A-Za-z_]|#[A-Za-z_]|%[A-Za-z_]|&_\w|\b(?:EXPR|G\.GET|G\.SET|WITH\s+LOCK|GUARD|UNLESS|UNTIL|MATCH|TIMES|EVERY|MEASURE|DEFER|SWAP|INC|DEC|TOGGLE|ZERO|EMPTY|PUSH|POP|SHIFT|UNSHIFT|CLAMP|REQUIRE|SILENT|COALESCE|CONCAT|JOIN|STATUS|WAIT|CLICK|FILL|READ|PRINT|STOP|RETRY|ONFAIL|FALLBACK|PARALLEL|BRANCH|SIGNAL|EFFECT|web\.|flow\.|text\.|type\.|math\.|logic\.|list\.|waitForElements|waitForPageLoad)\b)/i.test(txt)) return 'marca';
            if (/\b(?:End\s+If|End\s+Sub|End\s+Function|ElseIf|Wend|Dim\s+\w+|For\s+Each\b)/i.test(txt)) return 'vbscript';
            if (/\b(?:class\s*\(|constructor\s+Create|destructor\s+Destroy|Self\.|Result\s*:=|FreeAndNil|inherited\b)/i.test(txt)) return 'pascal_oo';
            if (/(?::=|\bbegin\b[\s\S]*\bend\b|\bprocedure\b)/i.test(txt)) return 'pascal';
            if (/\b(?:def\s+\w+\s*\(|elif\s+|except\b|True\b|False\b|None\b|print\s*\()/.test(txt) && /:\s*$/m.test(txt)) return 'python';
            if (/\b(?:Console\.WriteLine|foreach\s*\(|async\s+Task\b|string\.IsNullOrEmpty|\$"|using\s+System)/.test(txt)) return 'csharp';
            if (/\b(?:System\.out\.print|public\s+static\s+void|ArrayList<|HashMap<|\.equals\s*\()/.test(txt)) return 'java';
            if (/(?:\bprintf\s*\(|\bstrcmp\s*\(|\bstrlen\s*\(|\bNULL\b|typedef\s+struct\b|#include\s*<stdio\.h>)/.test(txt) && !/std::/.test(txt)) return 'c';
            if (/(?:std::|->|nullptr|#include\s*<|\b(?:int|bool|void|auto|std::string)\s+[A-Za-z_]\w*\s*=)/.test(txt)) return 'cpp';
            if (/\b(?:interface\s+[A-Z]|type\s+[A-Z]\w*\s*=)/.test(txt) && !/\$[A-Za-z_]/.test(txt)) return 'typescript';
            if (/(?:\$[A-Za-z_]|@[A-Za-z_]|#[A-Za-z_]|%[A-Za-z_]|\b(?:web\.|flow\.|text\.|type\.|waitForElements|waitForPageLoad|fallback|with\s+lock|parallel\s*\())/.test(txt)) return 'marca';
            if (/\b(?:const\s+|let\s+|function\s+|class\s+|=>)/.test(txt)) return 'javascript';
            return 'marca';
        }

        /* ADR-087 / ADR-208: Suporta ${Var}, ${$_Var}, ${$$_Global}, @{@_Obj}, #{#_Jan}, %{_%Evt}, &{&_Const} sem duplicar sigilos */
        static removerChavesSigilos(texto, preservarBackticks = true) {
            const s = String(texto ?? '');
            if (!s || (s.indexOf('${') === -1 && s.indexOf('@{') === -1 && s.indexOf('#{') === -1 && s.indexOf('%{') === -1 && s.indexOf('&{') === -1)) return s;
            const limparSeg = (seg) => seg.replace(/([$@#%&])\{\s*(\1{0,2})([A-Za-z_][A-Za-z0-9_.\-ºª]*)\s*\}/g, (mFull, sig, rep, corpo) => (sig === '$' && !rep && (/^(?:true|false|null)$/i.test(corpo) || corpo.includes('.'))) ? mFull : ((rep.length >= 2 ? rep : sig) + corpo));
            if (!preservarBackticks || (s.indexOf('`') === -1 && s.indexOf('$"') === -1 && s.indexOf("$'") === -1)) return limparSeg(s);
            let out = '', buf = '', aspaInt = '', esc = false;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (aspaInt) { out += c; if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspaInt) aspaInt = ''; continue; }
                if (c === '`') { if (buf) { out += limparSeg(buf); buf = ''; } aspaInt = '`'; out += c; continue; }
                if (c === '$' && (s[i + 1] === '"' || s[i + 1] === "'")) { if (buf) { out += limparSeg(buf); buf = ''; } aspaInt = s[i + 1]; out += c + aspaInt; i++; continue; }
                buf += c;
            }
            if (buf) out += limparSeg(buf);
            return out;
        }

        static _substituirForaDeStrings(linha, fnTransformar) {
            const s = String(linha || '');
            let out = '', buf = '', aspa = null, esc = false;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (aspa) { out += c; if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspa) aspa = null; continue; }
                if (c === '$' && (s[i + 1] === '"' || s[i + 1] === "'")) {
                    if (buf) { out += fnTransformar(buf); buf = ''; }
                    aspa = s[i + 1]; out += c + aspa; i++; continue;
                }
                if (c === '"' || c === "'" || c === '`') { if (buf) { out += fnTransformar(buf); buf = ''; } aspa = c; out += c; continue; }
                buf += c;
            }
            if (buf) out += fnTransformar(buf);
            return out;
        }

        static _traduzirPythonParaLinhasJs(linhas) {
            const saida = [], pilhaIndent = [0];
            const fecharAte = (indentAtual) => { while (pilhaIndent.length > 1 && indentAtual < pilhaIndent[pilhaIndent.length - 1]) { pilhaIndent.pop(); saida.push('}'); } };
            const limparExprPy = (expr) => this._substituirForaDeStrings(expr, (seg) => seg
                .replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')
                .replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\s+/g, '!')
                .replace(/\bself\./g, 'this.').replace(/\blen\s*\(([^)]+)\)/g, 'text.len($1)')
                .replace(/\.append\s*\(/g, '.push(').replace(/\bprint\s*\(/g, 'flow.status(')
            ).replace(/f"([^"]*)"/g, (_, inner) => '`' + inner.replace(/\{([^}]+)\}/g, '${$1}') + '`')
             .replace(/f'([^']*)'/g, (_, inner) => '`' + inner.replace(/\{([^}]+)\}/g, '${$1}') + '`');

            for (let i = 0; i < linhas.length; i++) {
                const raw = String(linhas[i] || ''), trim = raw.trim();
                if (!trim || trim === 'pass') continue;
                if (trim.startsWith('#')) { saida.push('// ' + trim.slice(1).trim()); continue; }
                const indent = (raw.match(/^(\s*)/)[1] || '').replace(/\t/g, ' ').length;
                fecharAte(indent);
                const _popFechaPy = () => { if (saida.length > 0 && saida[saida.length - 1] === '}') saida.pop(); };
                const mElif = trim.match(/^elif\s+(.+):$/);
                if (mElif) { _popFechaPy(); saida.push(`} else if (${limparExprPy(mElif[1])}) {`); pilhaIndent.push(indent + 1); continue; }
                if (/^else\s*:$/.test(trim)) { _popFechaPy(); saida.push('} else {'); pilhaIndent.push(indent + 1); continue; }
                const mExcept = trim.match(/^except(?:\s+[^:]+?)?(?:\s+as\s+([A-Za-z_]\w*))?\s*:$/);
                if (mExcept) { _popFechaPy(); saida.push(`} catch (${mExcept[1] || 'err'}) {`); pilhaIndent.push(indent + 1); continue; }
                if (/^finally\s*:$/.test(trim)) { _popFechaPy(); saida.push('} finally {'); pilhaIndent.push(indent + 1); continue; }
                if (/^try\s*:$/.test(trim)) { saida.push('try {'); pilhaIndent.push(indent + 1); continue; }
                const mIf = trim.match(/^if\s+(.+):$/);
                if (mIf) { saida.push(`if (${limparExprPy(mIf[1])}) {`); pilhaIndent.push(indent + 1); continue; }
                const mWhile = trim.match(/^while\s+(.+):$/);
                if (mWhile) { saida.push(`while (${limparExprPy(mWhile[1])}) {`); pilhaIndent.push(indent + 1); continue; }
                const mForRange = trim.match(/^for\s+([A-Za-z_]\w*)\s+in\s+range\s*\(([^)]+)\)\s*:$/);
                if (mForRange) { const argsR = mForRange[2].split(',').map((x) => x.trim()); saida.push(`for (${mForRange[1]} = ${argsR.length >= 2 ? argsR[0] : '0'}..${argsR.length >= 2 ? argsR[1] : argsR[0]}) {`); pilhaIndent.push(indent + 1); continue; }
                const mForIn = trim.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+):$/);
                if (mForIn) { saida.push(`for (${mForIn[1]} of ${limparExprPy(mForIn[2])}) {`); pilhaIndent.push(indent + 1); continue; }
                const mClsPy = trim.match(/^class\s+([A-Za-z_]\w*)(?:\s*\(\s*([A-Za-z_]\w*)\s*\))?\s*:$/);
                if (mClsPy) { saida.push(`class ${mClsPy[1]}${mClsPy[2] ? ' extends ' + mClsPy[2] : ''} {`); pilhaIndent.push(indent + 1); continue; }
                const mDef = trim.match(/^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:->[^:]+)?\s*:$/);
                if (mDef) { const pLimpo = mDef[2].split(',').map((p) => p.trim()).filter((p) => p && p !== 'self').join(', '); saida.push(`${mDef[1]}(${pLimpo}) {`); pilhaIndent.push(indent + 1); continue; }
                const mRaiseCtor = trim.match(/^raise\s+[A-Za-z_]\w*\s*\((.*)\)\s*$/);
                if (mRaiseCtor) { saida.push(`throw ${mRaiseCtor[1].trim() ? limparExprPy(mRaiseCtor[1]) : '""'}`); continue; }
                const mRaise = trim.match(/^raise(?:\s+(.+))?$/);
                if (mRaise) { saida.push(`throw ${mRaise[1] ? limparExprPy(mRaise[1]) : '""'}`); continue; }
                saida.push(limparExprPy(trim));
            }
            fecharAte(0);
            return saida;
        }

        /* ADR-208: CSS usa ui.insertCss() (WIT real da Onda 2.1, não web.injectCss inexistente) */
        static _traduzirAuxiliarWebParaMarca(linhas, dialeto) {
            const txt = linhas.join('\n').trim();
            if (dialeto === 'css') return [`// CSS importado como estilo`, `await ui.insertCss(${JSON.stringify(txt)})`];
            if (dialeto === 'json') return [`$_JsonImportado = json.parse(${JSON.stringify(txt)})`];
            if (dialeto === 'md') {
                const blocos = [], rxB = /```([a-z0-9_#+-]*)\s*\n([\s\S]*?)```/gi;
                let mb;
                while ((mb = rxB.exec(txt)) !== null) {
                    const sub = this.normalizarLinhasParaCompilador(mb[2].split(/\r?\n/), mb[1] || '');
                    blocos.push(...sub.linhas);
                }
                return blocos.length > 0 ? blocos : linhas.filter((l) => !/^\s*#/.test(l));
            }
            return linhas;
        }

        /* ADR-228: Reconhece comentários de início de linha (// ..., # ..., REM ..., /* ...), protegendo sigilos #_ / ##_ / #{ */
        static _ehLinhaComentario(trim) {
            const t = String(trim || '');
            if (!t) return false;
            if (t.startsWith('/*') || t.startsWith('*')) return true;
            if (t.startsWith('//')) return true;
            if (t.startsWith('#') && !(t.startsWith('#_') || t.startsWith('##_') || t.startsWith('#{'))) return true;
            if (/^REM(?:[ \t]|$)/i.test(t)) return true;
            return false;
        }

        static dividirInstrucoesPorPontoVirgula(linha) {
            const s = String(linha || '');
            if (!s.includes(';')) return [s];
            const trim = s.trim();
            if (!trim || this._ehLinhaComentario(trim)) return [s];
            const recuo = (s.match(/^\s*/) || [''])[0], partes = [];
            let buf = '', aspa = null, esc = false, pPar = 0, pCh = 0, pCol = 0;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (aspa) { buf += c; if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspa) aspa = null; continue; }
                if (c === '"' || c === "'" || c === '`') { aspa = c; buf += c; continue; }
                if (c === '/' && s[i + 1] === '/') { buf += s.slice(i); break; }
                if (c === '(') pPar++; else if (c === ')' && pPar > 0) pPar--;
                else if (c === '{') pCh++; else if (c === '}' && pCh > 0) pCh--;
                else if (c === '[') pCol++; else if (c === ']' && pCol > 0) pCol--;
                if (c === ';' && pPar === 0 && pCh === 0 && pCol === 0) { const seg = buf.trim(); if (seg) partes.push(recuo + seg); buf = ''; continue; }
                buf += c;
            }
            const resto = buf.trim();
            if (resto) partes.push(recuo + resto);
            return partes.length > 0 ? partes : [s];
        }

        static unirLinhasContinuacaoSintatica(linhas) {
            const arr = Array.isArray(linhas) ? linhas : String(linhas || '').split(/\r?\n/);
            const out = []; let ultimoIdxCodigo = -1;
            const rxCont = /^\s*(?:\|>|\|(?!\|)|->|\?\?|\?\.)/;
            for (let i = 0; i < arr.length; i++) {
                const ln = String(arr[i] ?? ''), trim = ln.trim();
                if (!trim || this._ehLinhaComentario(trim)) { out.push(ln); continue; }
                if (ultimoIdxCodigo >= 0 && rxCont.test(ln)) {
                    const prev = String(out[ultimoIdxCodigo] || ''), prevTrim = prev.trim();
                    if (prevTrim && !prevTrim.endsWith('{') && !prevTrim.endsWith('}') && !prevTrim.endsWith(';')) {
                        let prevSemCom = prev, aspaC = null, escC = false;
                        for (let ci = 0; ci < prev.length - 1; ci++) {
                            const chC = prev[ci];
                            if (aspaC) { if (escC) escC = false; else if (chC === '\\') escC = true; else if (chC === aspaC) aspaC = null; continue; }
                            if (chC === '"' || chC === "'" || chC === '`') { aspaC = chC; continue; }
                            if (chC === '/' && prev[ci + 1] === '/') { prevSemCom = prev.slice(0, ci); break; }
                        }
                        out[ultimoIdxCodigo] = `${prevSemCom.trimEnd()} ${trim}`;
                        out.push('');
                        continue;
                    }
                }
                ultimoIdxCodigo = out.length;
                out.push(ln);
            }
            return out;
        }

        static normalizarLinhasParaCompilador(linhas, dicaFence = '') {
            const arrRaw = Array.isArray(linhas) ? linhas.slice() : String(linhas || '').split(/\r?\n/);
            let arr = [];
            const arrUnidas = this.unirLinhasContinuacaoSintatica(arrRaw);
            for (let li = 0; li < arrUnidas.length; li++) arr.push(...this.dividirInstrucoesPorPontoVirgula(arrUnidas[li]));
            const dialeto = this.detectarDialeto(arr.join('\n'), dicaFence);

            if (dialeto === 'python') arr = this._traduzirPythonParaLinhasJs(arr);
            if (dialeto === 'css' || dialeto === 'json' || dialeto === 'md') arr = this._traduzirAuxiliarWebParaMarca(arr, dialeto);
            if (dialeto === 'typescript' || dialeto === 'javascript_oo') {
                const AvCls = (typeof self !== 'undefined' && self.JusGovJsTsAvaliador) || (typeof window !== 'undefined' && window.JusGovJsTsAvaliador) || null;
                if (AvCls && typeof AvCls.removerAnotacoesTypeScript === 'function') arr = AvCls.removerAnotacoesTypeScript(arr.join('\n')).split(/\r?\n/);
            }

            if (dialeto === 'marca') {
                arr = this._expandirBlocosParaParserLinhas(this.desugarMarcaPascal(arr.join('\n')).split('\n'));
            }
            const saida = []; let profClasse = 0;
            for (let i = 0; i < arr.length; i++) {
                let ln = this.removerChavesSigilos(String(arr[i] || ''), true);
                const trim = ln.trim();
                if (!trim) { saida.push(''); continue; }
                if (dialeto === 'vbscript' && trim.startsWith("'")) { saida.push('// ' + trim.slice(1).trim()); continue; }
                if (this._ehLinhaComentario(trim)) { saida.push(ln); continue; }
                if (/^(?:#include\b|using\s+namespace\b|using\s+[A-Z]|package\s+|import\s+(?:java\.|javax\.|System\.))/.test(trim)) continue;

                if (dialeto === 'vbscript') {
                    if (/^End\s+(?:If|Sub|Function|Select|With)$/i.test(trim) || /^(?:Next|Wend|Loop)(?:\s+\w+)?$/i.test(trim)) { saida.push('}'); continue; }
                    const mElseIfVb = trim.match(/^ElseIf\s+(.+?)\s+Then$/i);
                    if (mElseIfVb) { saida.push(`} else if (${this._normalizarOperadoresLogicos(mElseIfVb[1], dialeto)}) {`); continue; }
                    if (/^Else$/i.test(trim)) { saida.push('} else {'); continue; }
                    const mIfVb = trim.match(/^If\s+(.+?)\s+Then$/i);
                    if (mIfVb) { saida.push(`if (${this._normalizarOperadoresLogicos(mIfVb[1], dialeto)}) {`); continue; }
                    const mForEachVb = trim.match(/^For\s+Each\s+(\w+)\s+In\s+(.+)$/i);
                    if (mForEachVb) { saida.push(`for (${mForEachVb[1]} of ${mForEachVb[2].trim()}) {`); continue; }
                    const mWhileVb = trim.match(/^(?:Do\s+)?While\s+(.+)$/i);
                    if (mWhileVb) { saida.push(`while (${this._normalizarOperadoresLogicos(mWhileVb[1], dialeto)}) {`); continue; }
                    ln = ln.replace(/^\s*(?:Dim|Set|Call)\s+/i, '');
                }
                if (dialeto === 'pascal' || dialeto === 'pascal_oo') {
                    if (/^begin\s*;?$/i.test(trim) || /^(?:unit|interface|implementation|uses|type|var|public|private|protected|published)\b/i.test(trim)) continue;
                    if (/^end\s*[;.]?$/i.test(trim)) { saida.push('}'); continue; }
                    if (/^try$/i.test(trim)) { saida.push('try {'); continue; }
                    if (/^except$/i.test(trim)) { saida.push('} catch ($__err) {'); continue; }
                    if (/^finally$/i.test(trim)) { saida.push('} finally {'); continue; }
                    const mForPas = trim.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+?)\s+do(?:\s+begin)?$/i);
                    if (mForPas) { saida.push(`for ($__${mForPas[1]} of ${mForPas[2].trim()}) {`); continue; }
                    const mIfPas = trim.match(/^if\s+(.+?)\s+then(?:\s+begin)?$/i);
                    if (mIfPas) { saida.push(`if (${this._normalizarOperadoresLogicos(mIfPas[1], 'pascal')}) {`); continue; }
                    const mWhilePas = trim.match(/^while\s+(.+?)\s+do(?:\s+begin)?$/i);
                    if (mWhilePas) { saida.push(`while (${this._normalizarOperadoresLogicos(mWhilePas[1], 'pascal')}) {`); continue; }
                    ln = this._substituirForaDeStrings(ln, (seg) => seg.replace(/\bSelf\./gi, '').replace(/\bResult\s*:=/gi, 'return ').replace(/\bFreeAndNil\s*\(([^)]+)\)/gi, '$1 = null').replace(/\bWriteLn\s*\(/gi, 'flow.status(').replace(/:=/g, '=').replace(/<>/g, '!='));
                }
                if (dialeto === 'c') {
                    if (/^(?:#define\b|#ifndef\b|#endif\b|typedef\s+struct\b)/.test(trim)) continue;
                    ln = this._substituirForaDeStrings(ln, (seg) => seg.replace(/\bprintf\s*\(/g, 'flow.status(').replace(/\bstrcmp\s*\(([^,]+),\s*([^)]+)\)\s*==\s*0/g, '($1 === $2)').replace(/\bstrlen\s*\(([^)]+)\)/g, 'text.len($1)').replace(/\bNULL\b/g, 'null').replace(/->/g, '.').replace(/^\s*(?:const\s+)?(?:unsigned\s+)?(?:int|long|short|float|double|char\s*\*?|bool|void|size_t)\s+(?=[A-Za-z_]\w*\s*=)/, 'let '));
                }
                if (dialeto === 'cpp') {
                    const mForCpp = trim.match(/^for\s*\(\s*(?:const\s+)?(?:auto|std::string|string|int|double|var)\s*&?\s*(\w+)\s*:\s*(.+?)\s*\)\s*\{?$/);
                    if (mForCpp) { saida.push(`for (${mForCpp[1]} of ${mForCpp[2]}) {`); continue; }
                    const mCout = trim.match(/^std::cout\s*<<\s*(.+?)(?:\s*<<\s*std::endl)?\s*;?$/);
                    if (mCout) { saida.push(`flow.status(${mCout[1].replace(/\s*<<\s*/g, ' + ')})`); continue; }
                    ln = this._substituirForaDeStrings(ln, (seg) => seg.replace(/\bstd::/g, '').replace(/\bnullptr\b/g, 'null').replace(/->/g, '.').replace(/\.empty\s*\(\s*\)/g, '.length == 0').replace(/^\s*(?:const\s+)?(?:auto|int|double|float|bool|string|void|long|size_t)\s+(?=[A-Za-z_]\w*\s*=)/, 'let '));
                }
                if (dialeto === 'java') {
                    const mForJava = trim.match(/^for\s*\(\s*(?:final\s+)?[A-Za-z0-9_<>]+\s+(\w+)\s*:\s*(.+?)\s*\)\s*\{?$/);
                    if (mForJava) { saida.push(`for (${mForJava[1]} of ${mForJava[2]}) {`); continue; }
                    ln = this._substituirForaDeStrings(ln, (seg) => seg.replace(/\bSystem\.out\.println\s*\(/g, 'flow.status(').replace(/\bSystem\.out\.print\s*\(/g, 'flow.status(').replace(/([A-Za-z0-9_$.]+)\.equals\s*\(([^)]+)\)/g, '($1 === $2)').replace(/^\s*(?:public|private|protected|static|final)\s+/g, '').replace(/^\s*(?:String|int|long|double|float|boolean|Boolean|Integer|Object|var|List<[^>]+>|Map<[^>]+>)\s+(?=[A-Za-z_]\w*\s*=)/, 'let '));
                }
                if (dialeto === 'csharp') {
                    const mForCs = trim.match(/^foreach\s*\(\s*(?:var|[A-Za-z0-9_<>?]+)\s+(\w+)\s+in\s+(.+?)\s*\)\s*\{?$/);
                    if (mForCs) { saida.push(`for (${mForCs[1]} of ${mForCs[2]}) {`); continue; }
                    ln = ln.replace(/\$"([^"]*)"/g, (_, inner) => '`' + inner.replace(/\{([^}]+)\}/g, '${$1}') + '`');
                    ln = this._substituirForaDeStrings(ln, (seg) => seg.replace(/\bConsole\.WriteLine\s*\(/g, 'flow.status(').replace(/\bstring\.IsNullOr(?:Empty|WhiteSpace)\s*\(([^)]+)\)/gi, 'type.isBlank($1)').replace(/^\s*(?:public|private|protected|internal|static|readonly|async\s+Task(?:<[^>]+>)?)\s+/g, '').replace(/^\s*(?:string|int|long|double|decimal|float|bool|object|dynamic|var|List<[^>]+>)\??\s+(?=[A-Za-z_]\w*\s*=)/, 'let '));
                }

                ln = this._substituirForaDeStrings(ln, (seg) => {
                    let t = seg;
                    if (dialeto === 'pascal' || dialeto === 'vbscript') t = this._normalizarOperadoresLogicos(t, dialeto);
                    t = t.replace(/\bawait\s+/g, '');
                    if (!/^\s*(?:const|let|var)\s*[\[{]/.test(t)) t = t.replace(/^\s*(?:const|let|var)\s+(?=[A-Za-z_$][\w$-]*\s*=)/, '');
                    if (profClasse === 0) t = t.replace(/\bthis\./gi, '');
                    return t.replace(/;\s*$/, '');
                });
                if (/^\s*(?:export\s+)?class\s+[A-Za-z_]\w*/.test(ln) && ln.includes('{')) profClasse += (ln.match(/\{/g) || []).length - (ln.match(/\}/g) || []).length;
                else if (profClasse > 0) profClasse = Math.max(0, profClasse + (ln.match(/\{/g) || []).length - (ln.match(/\}/g) || []).length);
                saida.push(ln);
            }
            return { dialeto, linhas: saida };
        }

        static _normalizarOperadoresLogicos(expr, dialeto) {
            return this._substituirForaDeStrings(expr, (seg) => {
                let t = seg.replace(/<>/g, '!=');
                if (dialeto === 'pascal' || dialeto === 'vbscript') t = t.replace(/\band\b/gi, '&&').replace(/\bor\b/gi, '||').replace(/\bnot\s+/gi, '!').replace(/(?<![<>!=])=(?!=)/g, '==');
                return t;
            });
        }

        /* ADR-050 / ADR-208 (ROOT-40): Formatador oficial Marca com todos os namespaces ROOT-40 */
        static formatarBlocoParaMarca(codigoMarca, ctx = {}) {
            const linhas = this.removerChavesSigilos(String(codigoMarca || ''), true).split(/\r?\n/);
            const possuiClasseOo = /\bclass\s+[A-Za-z_]\w*/.test(String(codigoMarca || ''));
            const locais = ctx.variaveisLocais instanceof Set ? ctx.variaveisLocais : new Set();
            const namespacesOO = new Set([
                'web', 'tab', 'window', 'dialog', 'clipboard', 'global', 'subscreen', 'subtela',
                'table', 'regex', 'str', 'text', 'type', 'logic', 'list', 'flow', 'math', 'date', 'calendar',
                'dom', 'net', 'ui', 'db', 'prefs', 'http', 'lock', 'event',
                'runtime', 'host', 'fsm', 'signal', 'fn', 'schema', 'sync', 'crypto', 'mask', 'bool', 'env', 'const', 'var', 'json', 'url', 'array', 'obj'
            ]);
            const ehControleOuPalavra = new Set([
                'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'try', 'catch', 'finally',
                'return', 'break', 'continue', 'throw', 'true', 'false', 'null', 'undefined',
                'const', 'let', 'var', 'new', 'await', 'async', 'class', 'this', 'obj', 'off', 'code', 'typeof',
                'parallel', 'branch', 'retry', 'onFail', 'fallback', 'failback', 'or', 'with', 'lock', 'scope', 'spawn', 'loop', 'block', 'region', 'on', 'call',
                'Math', 'JSON', 'Array', 'Object', 'Number', 'String', 'Boolean', 'Date', 'RegExp'
            ]);

            const transformarSegmento = (seg, inicioInstrucao) => {
                let t = seg;
                t = t.replace(/(?<![=!<>])==(?!=)/g, '===').replace(/(?<!!)!=(?!=)/g, '!==');
                if (!possuiClasseOo) t = t.replace(/\bthis\./gi, '');
                t = t.replace(/\bobj\.([A-Za-z_][A-Za-z0-9_\[\].ºª-]*)/gi, '@_$1');
                t = t.replace(/\b([A-Za-z_][A-Za-z0-9_-]*)\b/g, (m, id, off, full) => {
                    if (ehControleOuPalavra.has(id) || namespacesOO.has(id)) return m;
                    const prevChar = off > 0 ? full[off - 1] : '', nextChar = full[off + id.length] || '';
                    if (prevChar === '.' || prevChar === '$' || prevChar === '@' || prevChar === '#' || prevChar === '%' || prevChar === '&' || nextChar === '(' || nextChar === ':') return m;
                    if (nextChar === '=' && full[off + id.length + 1] !== '=') {
                        const antes = full.slice(0, off);
                        if ((antes.match(/\(/g) || []).length > (antes.match(/\)/g) || []).length) return m;
                    }
                    if (/^Obj_/i.test(id)) return `@${id}`;
                    if (/^Win_/i.test(id)) return `#${id}`;
                    if (/^Evt_/i.test(id)) return `%${id}`;
                    if (locais.has(id) || id.startsWith('_') || /^(?:v_|c_|g_|Var_|s_|t_|al_)/i.test(id)) return `$${id}`;
                    return m;
                });

                if (inicioInstrucao) {
                    const mCham = t.match(/^(\s*(?:off\s+)?)(?:(\$?[A-Za-z_][\w$-]*)\s*=\s*)?((?:web|tab|window|dialog|clipboard|sync|dom|net|ui|db|prefs|http|fsm|calendar|flow\.wait|aguardarElementos|aguardarAberturaJanela|aguardarCarregamentoPagina|wait|waitMs|aguardar|sleep)\b|[a-z][A-Za-z0-9_]*\()/i);
                    if (mCham && !/\bawait\s+/.test(t) && !/^\s*(?:if|while|do|for|switch|try|catch|return|code|break|continue|throw)\b/i.test(t)) {
                        const prefixo = mCham[1] || '', atrib = mCham[2] ? `${mCham[2]} = ` : '';
                        const resto = t.slice(prefixo.length + (mCham[2] ? mCham[0].indexOf(mCham[3]) - prefixo.length : 0));
                        if (!/^\s*(?:flow\.status|flow\.stop|flow\.checkStop|status|stop|checkStop|text\.|str\.|type\.|logic\.|list\.|math\.|date\.|regex\.|fn\.|schema\.|signal\.|isBlank|isEmpty|web\.rect|web\.isVisible|web\.isObscured|web\.dataset|web\.setDataset|dom\.metaGet|dom\.metaSet|dom\.markSeen|dom\.isSeen|dom\.watchObject|dom\.refreshBindings|dom\.unwatchObject|dom\.unwatchAll)\b/i.test(resto)) {
                            t = `${prefixo}${atrib}await ${resto.trimStart()}`;
                        }
                    }
                }
                t = t.replace(/\baguardarElementos\b/gi, 'web.waitForElements')
                    .replace(/\baguardarCarregamentoPagina\b/gi, 'web.waitForPageLoad')
                    .replace(/\baguardarAberturaJanela\b/gi, 'tab.waitWindow')
                    .replace(/\bestabilizacaoMs\s*=/gi, 'stabilizeMs=')
                    .replace(/\bapenasVisiveis\s*=/gi, 'visibleOnly=');
                t = t.replace(/\bcatch\s*\(\s*(?:this\.)?\$?([A-Za-z_][A-Za-z0-9_-]*)\s*\)/g, 'catch ($$$1)');
                t = t.replace(/\bfor\s*\(\s*(?:const\s+|let\s+|var\s+)?(?:this\.)?\$?([A-Za-z_][A-Za-z0-9_-]*)\s+(of|in)\b/g, 'for ($$$1 $2');
                return t;
            };

            let dentroBlocoCode = 0;
            return linhas.map((ln) => {
                const trim = ln.trim();
                if (!trim || this._ehLinhaComentario(trim)) return ln;
                if (/^code\s*\{$/i.test(trim)) { dentroBlocoCode = 1; return ln; }
                if (dentroBlocoCode > 0) {
                    dentroBlocoCode += (trim.match(/\{/g) || []).length - (trim.match(/\}/g) || []).length;
                    if (dentroBlocoCode < 0) dentroBlocoCode = 0;
                    return ln;
                }
                let codigo = ln, coment = '', aspa = null, esc = false;
                for (let k = 0; k < ln.length - 1; k++) {
                    const c = ln[k];
                    if (aspa) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspa) aspa = null; continue; }
                    if (c === '"' || c === "'" || c === '`') { aspa = c; continue; }
                    if (c === '/' && ln[k + 1] === '/') { codigo = ln.slice(0, k).trimEnd(); coment = ' ' + ln.slice(k); break; }
                }
                const trimCod = codigo.trim();
                const ehLinhaBloco = trimCod.endsWith('{') || trimCod === '}' || (trimCod.startsWith('}') && !trimCod.startsWith('} while')) || trimCod.endsWith(':');
                let novo = this._substituirForaDeStrings(codigo, (seg) => transformarSegmento(seg, !ehLinhaBloco));
                if (!ehLinhaBloco && novo.trim() && !novo.trim().endsWith(';')) novo = novo + ';';
                return novo + coment;
            }).join('\n');
        }

        /* =====================================================================
         * ADR-218 (MARCA v2 - ESTILO ALGORITMO CONDENSADO + PASCAL BEGIN...END)
         * EXPR na frente, IF/ELSEIF/ELIF/ELSE THEN, BEGIN...END em multiplas linhas
         * (opcional em linha unica), zero {}, zero ;, zero await obrigatorio!
         * ===================================================================== */
        static _separarComentarioLinha(ln) {
            const s = String(ln || '');
            let aspa = null, esc = false;
            for (let k = 0; k < s.length - 1; k++) {
                const c = s[k];
                if (aspa) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspa) aspa = null; continue; }
                if (c === '"' || c === "'" || c === '`') { aspa = c; continue; }
                if (c === '/' && s[k + 1] === '/') {
                    if (k > 0 && s[k - 1] === ':') continue;
                    return { codigo: s.slice(0, k).trimEnd(), coment: ' ' + s.slice(k) };
                }
            }
            return { codigo: s, coment: '' };
        }

        static _separarFallbackTopo(str) {
            const s = String(str || '');
            let prof = 0, aspa = null, esc = false;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (aspa) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspa) aspa = null; continue; }
                if (c === '"' || c === "'" || c === '`') { aspa = c; continue; }
                if (c === '(' || c === '[' || c === '{') { prof++; continue; }
                if (c === ')' || c === ']' || c === '}') { prof = Math.max(0, prof - 1); continue; }
                if (prof === 0 && (c === 'f' || c === 'F')) {
                    const prev = i > 0 ? s[i - 1] : ' ';
                    if (/\s/.test(prev)) {
                        const sub = s.slice(i);
                        if (/^(?:fallback|failback|failbk)\s+/i.test(sub)) {
                            return { base: s.slice(0, i).trimEnd(), fb: ' ' + sub.trim().replace(/^failbk\b/i, 'fallback') };
                        }
                    }
                }
            }
            return { base: s, fb: '' };
        }

        static _dividirArgsTopo(str) {
            const s = String(str || '').trim();
            if (!s) return [];
            const partes = []; let buf = '', prof = 0, aspa = null, esc = false;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (aspa) { buf += c; if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspa) aspa = null; continue; }
                if (c === '"' || c === "'" || c === '`') { aspa = c; buf += c; continue; }
                if (c === '(' || c === '[' || c === '{') { prof++; buf += c; continue; }
                if (c === ')' || c === ']' || c === '}') { prof = Math.max(0, prof - 1); buf += c; continue; }
                if (prof === 0 && c === ',') { partes.push(buf.trim()); buf = ''; continue; }
                buf += c;
            }
            if (buf.trim()) partes.push(buf.trim());
            return partes;
        }

        static _separarSetaTopo(str) {
            const s = String(str || '');
            let prof = 0, aspa = null, esc = false, idxSeta = -1;
            for (let i = 0; i < s.length - 1; i++) {
                const c = s[i];
                if (aspa) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspa) aspa = null; continue; }
                if (c === '"' || c === "'" || c === '`') { aspa = c; continue; }
                if (c === '(' || c === '[' || c === '{') { prof++; continue; }
                if (c === ')' || c === ']' || c === '}') { prof = Math.max(0, prof - 1); continue; }
                if (prof === 0 && c === '-' && s[i + 1] === '>') { idxSeta = i; }
            }
            if (idxSeta < 0) return { esq: s, dest: '' };
            const dest = s.slice(idxSeta + 2).trim();
            /* ADR-221 / ADR-231: Aceita destino simples ($__v), tupla ([$__a, $__b]) ou objeto ({ a: $__x }) */
            if ((dest.startsWith('[') && dest.endsWith(']')) || (dest.startsWith('{') && dest.endsWith('}'))) return { esq: s.slice(0, idxSeta).trim(), dest };
            if (/^(?:\$\$|\$__|&_|\$|_)?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_.\-]*$/.test(dest)) {
                return { esq: s.slice(0, idxSeta).trim(), dest: dest.startsWith('$') ? dest : ('$' + dest) };
            }
            return { esq: s, dest: '' };
        }

        static _removerParensExternos(expr) {
            const s = String(expr || '').trim();
            if (!s.startsWith('(') || !s.endsWith(')')) return s;
            let prof = 0, aspa = null, esc = false;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (aspa) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspa) aspa = null; continue; }
                if (c === '"' || c === "'" || c === '`') { aspa = c; continue; }
                if (c === '(') prof++;
                else if (c === ')') { prof--; if (prof === 0 && i < s.length - 1) return s; }
            }
            return prof === 0 ? s.slice(1, -1).trim() : s;
        }

        static _normalizarFallbackInlineAcoes(fbStr) {
            if (!fbStr) return '';
            return fbStr
                .replace(/\b(fallback|failback)\s+WAIT\s+(.+)$/i, '$1 await flow.wait($2)')
                .replace(/\b(fallback|failback)\s+STOP(?:\s+(.+))?$/i, (_m, k, a) => `${k} flow.stop(${a ? a.trim() : ''})`)
                .replace(/\b(fallback|failback)\s+STATUS\s+(?:sub\s*=\s*)?(.+)$/i, '$1 flow.status($2)');
        }

        static _desugarInstrucaoSimplesMarcaV2(codeRaw) {
            let s = String(codeRaw || '').trim();
            if (!s) return '';
            if (s.endsWith(';')) s = s.slice(0, -1).trimEnd();
            let prefOff = '';
            if (/^OFF\s+/i.test(s)) { prefOff = 'off '; s = s.replace(/^OFF\s+/i, '').trim(); }

            const { base: semFb, fb: fbRaw } = this._separarFallbackTopo(s);
            const fb = this._normalizarFallbackInlineAcoes(fbRaw);
            /* ADR-231: Em EXPR/LET/VAR/CONST/RETURN/THROW/ASSERT/REQUIRE/DEFER/SILENT, `->` é operador pipe-assign nativo do parser */
            const usaSetaNativa = /^(?:EXPR|LET|VAR|CONST|RETURN|THROW|ASSERT|REQUIRE|DEFER|SILENT)\b/i.test(semFb);
            const { esq: corpo, dest } = usaSetaNativa ? { esq: semFb, dest: '' } : this._separarSetaTopo(semFb);

            let res = '';
            if (/^RETURN$/i.test(corpo)) {
                res = 'return';
            } else if (/^RETURN\s+(.+)$/i.test(corpo)) {
                res = 'return ' + corpo.replace(/^RETURN\s+/i, '').trim();
            } else if (/^(?:BREAK|CONTINUE|SKIP|NEXT)$/i.test(corpo)) {
                const cLow = corpo.toLowerCase();
                res = (cLow === 'skip' || cLow === 'next') ? 'continue' : cLow;
            } else if (/^THROW\s+(.+)$/i.test(corpo)) {
                res = 'throw ' + corpo.replace(/^THROW\s+/i, '').trim();
            } else if (/^EXPR\s+(.+)$/i.test(corpo)) {
                res = corpo.replace(/^EXPR\s+/i, '').trim()
                    .replace(/^(\$[A-Za-zÀ-ÿ0-9_$-]+\s*=\s*)(?:PRINT|LOG)\s+(.+)$/i, '$1log($2)');
            } else if (/^VAR\s+(.+)$/i.test(corpo)) {
                /* ADR-222: Mantém `var ` para suportar tipagem `:tipo`, multi-declaração e destructuring de objeto no parser */
                res = 'var ' + corpo.replace(/^VAR\s+/i, '').trim();
            } else if (/^CONST\s+(.+)$/i.test(corpo)) {
                res = 'const ' + corpo.replace(/^CONST\s+/i, '').trim();
            } else if (/^STATUS\s+(.+)$/i.test(corpo)) {
                const argSt = corpo.replace(/^STATUS\s+/i, '').trim().replace(/^sub\s*=\s*/i, '');
                res = `flow.status(${argSt})`;
            } else if (/^(?:PRINT|LOG)\s+(.+)$/i.test(corpo)) {
                res = `log(${corpo.replace(/^(?:PRINT|LOG)\s+/i, '').trim()})`;
            } else if (/^WAIT\s+(.+)$/i.test(corpo)) {
                const argW = corpo.replace(/^WAIT\s+/i, '').trim();
                const psW = this._dividirArgsTopo(argW);
                if (psW.length > 0 && psW.every((x) => /^@_/.test(x))) {
                    res = psW.map((oW) => `await web.waitForElements(${oW})`).join('; ');
                } else {
                    res = `await flow.wait(${argW})`;
                }
            } else if (/^STOP(?:\s+(.*))?$/i.test(corpo)) {
                const mSp = corpo.match(/^STOP(?:\s+(.*))?$/i);
                const argSp = mSp && mSp[1] ? mSp[1].trim() : '';
                res = `flow.stop(${argSp})`;
            } else if (/^G\.GET\s+(.+)$/i.test(corpo)) {
                const psG = this._dividirArgsTopo(corpo.replace(/^G\.GET\s+/i, '').trim());
                const normG = (x) => x.startsWith('$$') ? x : ('$$_' + x.replace(/^\$?_?/, ''));
                res = psG.length > 1
                    ? `[${psG.map((g) => `await global.get(${normG(g)})`).join(', ')}]`
                    : `await global.get(${normG(psG[0] || '')})`;
            } else if (/^G\.SET\s+(.+)$/i.test(corpo)) {
                const psS = this._dividirArgsTopo(corpo.replace(/^G\.SET\s+/i, '').trim());
                const normG = (x) => x.startsWith('$$') ? x : ('$$_' + x.replace(/^\$?_?/, ''));
                const paresS = []; const optsS = [];
                psS.forEach((itS) => {
                    const ix = itS.indexOf('=');
                    if (ix > 0) {
                        const lhs = itS.slice(0, ix).trim(), rhs = itS.slice(ix + 1).trim();
                        if (/^(?:op|mode|ttl|ifDifferent)$/i.test(lhs)) optsS.push(`${lhs} = ${rhs}`);
                        else paresS.push([normG(lhs), rhs]);
                    }
                });
                if (paresS.length > 0) {
                    const sufOpt = optsS.length > 0 ? (', ' + optsS.join(', ')) : '';
                    res = paresS.map(([kS, vS]) => `await global.set(${kS}, ${vS}${sufOpt})`).join('; ');
                } else {
                    res = `await global.set(${psS.join(', ')})`;
                }
            } else if (/^DIALOG\s+(.+)$/i.test(corpo)) {
                const argD = corpo.replace(/^DIALOG\s+/i, '').trim();
                if (/^(?:form|message|input|select|date|msgbox)\s*\(/i.test(argD)) res = `await dialog.${argD}`;
                else if (/^dialog\./i.test(argD)) res = `await ${argD}`;
                else res = `await dialog.form(${argD})`;
            } else if (/^LOCK\s+(.+)$/i.test(corpo)) {
                const psL = this._dividirArgsTopo(corpo.replace(/^LOCK\s+/i, '').trim());
                const ehMultiLock = psL.length > 1 && psL.every((x) => !/^["']/.test(x));
                res = ehMultiLock ? psL.map((l) => `await lock.acquire(${l})`).join('; ') : `await lock.acquire(${psL.join(', ')})`;
            } else if (/^UNLOCK\s+(.+)$/i.test(corpo)) {
                const psU = this._dividirArgsTopo(corpo.replace(/^UNLOCK\s+/i, '').trim());
                res = psU.length > 1 ? psU.map((l) => `await lock.release(${l})`).join('; ') : `await lock.release(${psU.join(', ')})`;
            } else if (/^CLICK\s+(.+)$/i.test(corpo)) {
                const psCk = this._dividirArgsTopo(corpo.replace(/^CLICK\s+/i, '').trim());
                if (psCk.length > 1 && psCk.every((x) => /^@_/.test(x))) {
                    res = psCk.map((oC) => `await web.smartClick(${oC})`).join('; ');
                } else {
                    res = `await web.smartClick(${psCk.join(', ')})`;
                }
            } else if (/^FILL\s+(.+)$/i.test(corpo)) {
                const psFl = this._dividirArgsTopo(corpo.replace(/^FILL\s+/i, '').trim());
                if (psFl.length > 0 && psFl.every((x) => /^@_[A-Za-zÀ-ÿ0-9_.-]+\s*=/.test(x))) {
                    res = psFl.map((x) => { const ix = x.indexOf('='); return `await web.fill(${x.slice(0, ix).trim()}, ${x.slice(ix + 1).trim()})`; }).join('; ');
                } else {
                    res = `await web.fill(${psFl.join(', ')})`;
                }
            } else if (/^READ\s+(.+)$/i.test(corpo)) {
                const psRd = this._dividirArgsTopo(corpo.replace(/^READ\s+/i, '').trim());
                if (psRd.length > 1 && psRd.every((x) => /^@_/.test(x))) {
                    res = `[${psRd.map((oR) => `await web.read(${oR}, "Text")`).join(', ')}]`;
                } else {
                    res = psRd.length > 1 ? `await web.read(${psRd.join(', ')})` : `await web.read(${psRd[0] || ''}, "Text")`;
                }
            } else if (/^CALL\s+(.+)$/i.test(corpo)) {
                const psCa = this._dividirArgsTopo(corpo.replace(/^CALL\s+/i, '').trim());
                const fmtCall = (x) => `await ${x.includes('(') ? x : (x + '()')}`;
                res = psCa.length > 1 ? psCa.map(fmtCall).join('; ') : fmtCall(psCa[0] || '');
            } else if (/^SWAP\s+(.+)$/i.test(corpo)) {
                const psSw = this._dividirArgsTopo(corpo.replace(/^SWAP\s+/i, '').trim());
                if (psSw.length >= 2) {
                    const rotSw = psSw.slice(1).concat([psSw[0]]);
                    res = `[${psSw.join(', ')}] = [${rotSw.join(', ')}]`;
                } else {
                    res = corpo;
                }
            } else if (/^(?:ASSERT|REQUIRE)\s+(.+)$/i.test(corpo)) {
                const psAs = this._dividirArgsTopo(corpo.replace(/^(?:ASSERT|REQUIRE)\s+/i, '').trim());
                const condAs = psAs[0] || 'true';
                const msgAs = psAs.length > 2 ? `text.concat(${psAs.slice(1).join(', " ", ')})` : (psAs.length === 2 ? psAs[1] : JSON.stringify('AssertionError: ' + condAs));
                res = `if (!(${condAs})) { throw ${msgAs}; }`;
            } else if (/^(?:INC|DEC)\s+(.+)$/i.test(corpo)) {
                const ehInc = /^INC\b/i.test(corpo);
                const psId = this._dividirArgsTopo(corpo.replace(/^(?:INC|DEC)\s+/i, '').trim());
                const opId = ehInc ? '+=' : '-=';
                if (psId.length === 2 && !/^(?:\$|&_)/.test(psId[1])) {
                    res = `${psId[0]} ${opId} ${psId[1]}`;
                } else {
                    res = psId.map((v) => `${v}${ehInc ? '++' : '--'}`).join('; ');
                }
            } else if (/^PUSH\s+(.+)$/i.test(corpo)) {
                const psPu = this._dividirArgsTopo(corpo.replace(/^PUSH\s+/i, '').trim());
                res = psPu.length >= 2 ? `${psPu[0]} = [...${psPu[0]}, ${psPu.slice(1).join(', ')}]` : corpo;
            } else if (/^UNSHIFT\s+(.+)$/i.test(corpo)) {
                const psUs = this._dividirArgsTopo(corpo.replace(/^UNSHIFT\s+/i, '').trim());
                res = psUs.length >= 2 ? `${psUs[0]} = [${psUs.slice(1).join(', ')}, ...${psUs[0]}]` : corpo;
            } else if (/^POP\s+(.+)$/i.test(corpo)) {
                const alvoPop = corpo.replace(/^POP\s+/i, '').trim();
                if (dest) return `${prefOff}${dest} = ${alvoPop}[-1]${fb}; ${prefOff}${alvoPop} = list.slice(${alvoPop}, 0, -1)${fb}`;
                res = `${alvoPop} = list.slice(${alvoPop}, 0, -1)`;
            } else if (/^SHIFT\s+(.+)$/i.test(corpo)) {
                const alvoSh = corpo.replace(/^SHIFT\s+/i, '').trim();
                if (dest) return `${prefOff}${dest} = ${alvoSh}[0]${fb}; ${prefOff}${alvoSh} = list.slice(${alvoSh}, 1)${fb}`;
                res = `${alvoSh} = list.slice(${alvoSh}, 1)`;
            } else if (/^COALESCE\s+(.+)$/i.test(corpo)) {
                res = `logic.coalesce(${corpo.replace(/^COALESCE\s+/i, '').trim()})`;
            } else if (/^CONCAT\s+(.+)$/i.test(corpo)) {
                res = `text.concat(${corpo.replace(/^CONCAT\s+/i, '').trim()})`;
            } else if (/^JOIN\s+(.+)$/i.test(corpo)) {
                res = `text.join(${corpo.replace(/^JOIN\s+/i, '').trim()})`;
            } else if (/^CLAMP\s+(.+)$/i.test(corpo)) {
                const psCl = this._dividirArgsTopo(corpo.replace(/^CLAMP\s+/i, '').trim());
                res = psCl.length >= 3 ? `${psCl[0]} = math.clamp(${psCl[0]}, ${psCl[1]}, ${psCl[2]})` : corpo;
            } else if (/^DEFAULT\s+(.+)$/i.test(corpo)) {
                const psDf = this._dividirArgsTopo(corpo.replace(/^DEFAULT\s+/i, '').trim());
                res = psDf.map((it) => {
                    const ix = it.indexOf('=');
                    return ix > 0 ? `${it.slice(0, ix).trim()} ??= ${it.slice(ix + 1).trim()}` : it;
                }).join('; ');
            } else if (/^TOGGLE\s+(.+)$/i.test(corpo)) {
                const psTg = this._dividirArgsTopo(corpo.replace(/^TOGGLE\s+/i, '').trim());
                res = psTg.map((v) => `${v} = !${v}`).join('; ');
            } else if (/^ZERO\s+(.+)$/i.test(corpo)) {
                const psZr = this._dividirArgsTopo(corpo.replace(/^ZERO\s+/i, '').trim());
                res = psZr.map((v) => `${v} = 0`).join('; ');
            } else if (/^EMPTY\s+(.+)$/i.test(corpo)) {
                const psEm = this._dividirArgsTopo(corpo.replace(/^EMPTY\s+/i, '').trim());
                res = psEm.map((v) => `${v} = ""`).join('; ');
            } else if (/^SILENT\s+(.+)$/i.test(corpo)) {
                const subSil = this._desugarInstrucaoSimplesMarcaV2(corpo.replace(/^SILENT\s+/i, '').trim());
                res = `try { ${subSil}; } catch ($__silErr) { }`;
            } else if (/^(?:UNSET|DELETE)\s+(.+)$/i.test(corpo)) {
                const mDl = corpo.match(/^(UNSET|DELETE)\s+(.+)$/i);
                res = `${mDl[1].toLowerCase()} ${mDl[2].trim()}`;
            } else if (/^DEFER\s+(.+)$/i.test(corpo)) {
                const argDf = corpo.replace(/^DEFER\s+/i, '').trim();
                res = `defer ${this._desugarInstrucaoSimplesMarcaV2(argDf)}`;
            } else {
                res = corpo;
            }

            if (dest) res = `${dest} = ${res}`;
            /* ADR-222 / ADR-227: Propaga OFF e FALLBACK para TODAS as sub-instruções de comandos multi-parâmetro (ex.: OFF CLICK @_A, @_B) */
            if ((prefOff || fb) && !dest && res.includes('; ') && !/^(?:if|try)\b/i.test(res)) {
                const subs = this.dividirInstrucoesPorPontoVirgula(res).map((x) => x.trim()).filter(Boolean);
                if (subs.length > 1) return subs.map((sub) => `${prefOff}${sub}${fb}`).join('; ');
            }
            return `${prefOff}${res}${fb}`;
        }

        /* ADR-224: Expande fechamentos `}` inline e `; ` múltiplos em linhas próprias para compilarBlocoJgParaPassos() sem afetar o mapeamento 1-para-1 do parser AST */
        static _expandirBlocosParaParserLinhas(linhas) {
            const arr = Array.isArray(linhas) ? linhas : String(linhas || '').split('\n');
            const out = [];
            for (let i = 0; i < arr.length; i++) {
                const raw = String(arr[i] ?? '');
                const trim = raw.trim();
                const pad = raw.slice(0, raw.length - raw.trimStart().length);
                if (!trim || this._ehLinhaComentario(trim)) { out.push(raw); continue; }
                const { codigo: c0, coment } = this._separarComentarioLinha(trim);
                let corpo = c0.trim();
                const mBlkLinha = corpo.match(/^((?:if|else\s+if|else|while|for|try|catch|finally|switch|with|parallel|branch|region|block|group|repeat|do)\b[^{]*)\{([\s\S]+)\}\s*;?\s*$/i);
                if (mBlkLinha) {
                    const normKwB = (seg) => this._substituirForaDeStrings(seg, (t) => t
                        .replace(/\bFALLBACK\b/g, 'fallback').replace(/\bFAILBACK\b/g, 'failback')
                        .replace(/\bTRUE\b/g, 'true').replace(/\bFALSE\b/g, 'false').replace(/\bNULL\b/g, 'null')
                    );
                    out.push(pad + normKwB(mBlkLinha[1].trimEnd()) + ' {');
                    const subParts = this.dividirInstrucoesPorPontoVirgula(normKwB(mBlkLinha[2].trim()));
                    subParts.forEach((sp) => { if (sp.trim()) out.push(pad + '  ' + sp.trim()); });
                    out.push(pad + '}' + coment);
                    continue;
                }
                let fechaQtd = 0;
                while (/(?:;\s*\}|\s+\})$/.test(corpo) && !/^\}$/.test(corpo) && !/^\}\s*(?:else|or|catch|finally|while|onFail)\b/i.test(corpo)) {
                    corpo = corpo.replace(/(?:;\s*\}|\s+\})$/, '').trimEnd();
                    fechaQtd++;
                }
                const normKwLinha = (seg) => this._substituirForaDeStrings(seg, (t) => t
                    .replace(/\bFALLBACK\b/g, 'fallback')
                    .replace(/\bFAILBACK\b/g, 'failback')
                    .replace(/\bTRUE\b/g, 'true')
                    .replace(/\bFALSE\b/g, 'false')
                    .replace(/\bNULL\b/g, 'null')
                );
                if (corpo) {
                    const partes = this.dividirInstrucoesPorPontoVirgula(pad + normKwLinha(corpo));
                    partes.forEach((p, idxP) => out.push(idxP === partes.length - 1 ? (p + coment) : p));
                } else if (coment) {
                    out.push(pad + coment.trimStart());
                }
                for (let f = 0; f < fechaQtd; f++) out.push(pad + '}');
            }
            return out;
        }

        static desugarMarcaPascal(codigo) {
            const src = String(codigo ?? '');
            if (!src.trim()) return src;
            const linhas = src.replace(/\r\n/g, '\n').split('\n');
            const out = new Array(linhas.length);
            const pilha = []; /* { mode: 'begin_pending' | 'begin' | 'single' | 'repeat', kind } */
            let emComentBloco = false;
            let emTemplateBacktick = false;
            let profLiteralDados = 0;
            let profBlocoCode = 0;
            const alternaBacktick = (txt, estadoIni) => {
                let emBt = estadoIni, aspa = null, esc = false, profInterp = 0;
                for (let k = 0; k < txt.length; k++) {
                    const c = txt[k];
                    if (emBt) {
                        if (profInterp > 0) {
                            if (aspa) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === aspa) aspa = null; continue; }
                            if (c === '"' || c === "'") { aspa = c; continue; }
                            if (c === '{') { profInterp++; continue; }
                            if (c === '}') { profInterp--; continue; }
                            continue;
                        }
                        if (esc) { esc = false; continue; }
                        if (c === '\\') { esc = true; continue; }
                        if (c === '$' && txt[k + 1] === '{') { profInterp = 1; k++; continue; }
                        if (c === '`') { emBt = false; continue; }
                    } else {
                        if (aspa) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === aspa) aspa = null; continue; }
                        if (c === '/' && txt[k + 1] === '/') break;
                        if (c === '"' || c === "'") { aspa = c; continue; }
                        if (c === '`') { emBt = true; continue; }
                    }
                }
                return emBt;
            };
            const contarDeltaDados = (txt) => {
                let dCh = 0, dCol = 0, a = null, e = false;
                for (let k = 0; k < txt.length; k++) {
                    const c = txt[k];
                    if (a) { if (e) { e = false; continue; } if (c === '\\') { e = true; continue; } if (c === a) a = null; continue; }
                    if (c === '"' || c === "'" || c === '`') { a = c; continue; }
                    if (c === '{') dCh++; else if (c === '}') dCh--;
                    else if (c === '[') dCol++; else if (c === ']') dCol--;
                }
                return { dCh, dCol };
            };

            const obterProxSig = (idxAtual) => {
                let inBlk = false;
                for (let j = idxAtual + 1; j < linhas.length; j++) {
                    const t = linhas[j].trim();
                    if (inBlk) { if (t.includes('*/')) inBlk = false; continue; }
                    if (!t) continue;
                    if (t.startsWith('/*')) { if (!t.includes('*/')) inBlk = true; continue; }
                    if (this._ehLinhaComentario(t)) continue;
                    const c = this._separarComentarioLinha(t).codigo.trim();
                    if (!c || /^(?:↳\s*)?(?:THEN|ENTAO|ENTÃO)\s*:?$/i.test(c)) continue;
                    return { idx: j, cod: c, indent: linhas[j].length - linhas[j].trimStart().length };
                }
                return null;
            };

            const ehContinuacaoDe = (kind, proxCod) => {
                if (!proxCod) return false;
                if (kind === 'if') return /^(?:ELSEIF|ELIF|ELSE\s+IF|ELSE)\b/i.test(proxCod);
                if (kind === 'fallback') return /^OR\b/i.test(proxCod);
                if (kind === 'try') return /^(?:CATCH|FINALLY)\b/i.test(proxCod);
                if (kind === 'catch') return /^FINALLY\b/i.test(proxCod);
                if (kind === 'retry') return /^ONFAIL\b/i.test(proxCod);
                if (kind === 'do') return /^WHILE\b/i.test(proxCod);
                return false;
            };

            const fecharSinglesAposFimInstrucao = (idxLinha) => {
                const prox = obterProxSig(idxLinha);
                const proxCod = prox ? prox.cod : '';
                let fech = '';
                while (pilha.length > 0 && pilha[pilha.length - 1].mode === 'single') {
                    const top = pilha.pop();
                    fech += top.epilogo ? (` ${top.epilogo}`) : ' }';
                    if (ehContinuacaoDe(top.kind, proxCod)) break;
                }
                return fech;
            };

            let _prefOffBlkAtual = '';
            const abrirBloco = (kind, idxLinha, cabeJs, pad, coment, beginMesmaLinha = false, epilogo = '') => {
                const cabeFinal = (_prefOffBlkAtual && !/^(?:else|or|catch|finally|onFail)\b/i.test(cabeJs)) ? (_prefOffBlkAtual + cabeJs) : cabeJs;
                if (beginMesmaLinha) {
                    pilha.push({ mode: 'begin', kind, epilogo });
                    out[idxLinha] = `${pad}${cabeFinal} {${coment}`;
                    return;
                }
                const prox = obterProxSig(idxLinha);
                const temBegin = Boolean(prox && /^BEGIN\s*:?$/i.test(prox.cod));
                pilha.push({ mode: temBegin ? 'begin_pending' : 'single', kind, epilogo });
                out[idxLinha] = `${pad}${cabeFinal} {${coment}`;
            };

            for (let i = 0; i < linhas.length; i++) {
                const raw = linhas[i];
                const trim = raw.trim();
                const pad = raw.slice(0, raw.length - raw.trimStart().length);

                if (emComentBloco) { out[i] = raw; if (trim.includes('*/')) emComentBloco = false; continue; }
                /* ADR-232: Preserva template literals multilinha (crase aberta) sem desugar ou injetar `;` dentro da string */
                if (emTemplateBacktick) {
                    emTemplateBacktick = alternaBacktick(raw, true);
                    if (!emTemplateBacktick) {
                        const { codigo: cEndBt, coment: cmEndBt } = this._separarComentarioLinha(raw);
                        const fechBt = fecharSinglesAposFimInstrucao(i);
                        out[i] = `${cEndBt.trimEnd()};${fechBt}${cmEndBt}`;
                    } else {
                        out[i] = raw;
                    }
                    continue;
                }
                if (!trim) { out[i] = raw; continue; }
                if (trim.startsWith('/*')) { out[i] = raw; if (!trim.includes('*/')) emComentBloco = true; continue; }
                if (this._ehLinhaComentario(trim)) { out[i] = raw; continue; }

                const { codigo: codBruto, coment } = this._separarComentarioLinha(trim);
                let cod = codBruto.trim();
                /* ADR-227: Suporta `OFF` desabilitando blocos inteiros (ex.: OFF IF, OFF FOR, OFF TRY, OFF TIMES, OFF MATCH, etc.) */
                _prefOffBlkAtual = '';
                if (/^OFF\s+(?:IF|UNLESS|GUARD|FOR|WHILE|UNTIL|REPEAT|DO|LOOP|TIMES|EVERY|MEASURE|MATCH|SWITCH|TRY|FALLBACK|FAILBACK|FAILBK|RETRY|PARALLEL|WITH|LOCK|REGION|GROUP|SCOPE|SPAWN|ON|EFFECT|DEFER|FUNCTION|CLASS|(?:EXPR|LET|VAR|CONST)\s+.+?=\s*(?:MATCH|SWITCH)|RETURN\s+(?:MATCH|SWITCH))\b/i.test(cod)) {
                    _prefOffBlkAtual = 'off ';
                    cod = cod.replace(/^OFF\s+/i, '').trim();
                }
                /* ADR-222: Aceita `BEGIN` opcional ao final da mesma linha do cabeçalho (estilo Pascal clássico: `IF x THEN BEGIN`) */
                let beginNaMesmaLinha = false;
                if (!/^BEGIN\s*:?$/i.test(cod) && /\s+BEGIN\s*:?$/i.test(cod)) {
                    beginNaMesmaLinha = true;
                    cod = cod.replace(/\s+BEGIN\s*:?$/i, '').trim();
                }

                /* Marcador visual THEN / THEN: isolado em linha própria -> preserva nº de linha */
                if (/^(?:↳\s*)?(?:THEN|ENTAO|ENTÃO)\s*:?$/i.test(cod)) {
                    out[i] = pad + (coment ? coment.trimStart() : '');
                    continue;
                }

                /* ADR-224: Preserva blocos `CODE { ... }` e literais `{ ... }` / `[ ... ]` multilinha sem injetar `;` */
                if (profBlocoCode > 0) {
                    const ddC = contarDeltaDados(cod);
                    profBlocoCode = Math.max(0, profBlocoCode + ddC.dCh);
                    out[i] = raw;
                    continue;
                }
                if (/^CODE\s*\{/i.test(cod)) {
                    const ddC = contarDeltaDados(cod);
                    profBlocoCode = Math.max(0, ddC.dCh);
                    out[i] = raw;
                    continue;
                }
                if (profLiteralDados > 0) {
                    const ddL = contarDeltaDados(cod);
                    profLiteralDados = Math.max(0, profLiteralDados + ddL.dCh + ddL.dCol);
                    if (profLiteralDados === 0) {
                        const fechLit = fecharSinglesAposFimInstrucao(i);
                        out[i] = `${pad}${cod};${fechLit}${coment}`;
                    } else {
                        out[i] = raw;
                    }
                    continue;
                }
                const ehLiteralAbre = /(?:=|return|=>|\(|,)\s*[\{\[]\s*$/i.test(cod);
                if (ehLiteralAbre) {
                    const ddIni = contarDeltaDados(cod);
                    if (ddIni.dCh + ddIni.dCol > 0) {
                        profLiteralDados = ddIni.dCh + ddIni.dCol;
                        const desugIni = this._desugarInstrucaoSimplesMarcaV2(cod);
                        out[i] = `${pad}${desugIni}${coment}`;
                        continue;
                    }
                }
                /* Compatibilidade integral com blocos legados usando `{` e `}` explícitos */
                const ehBlocoChaveLinhaUnica = /^(?:if|else\s+if|else|while|for|try|catch|finally|switch|with|parallel|branch|region|block|group|repeat|do)\b.*\{.*\}\s*;?\s*$/i.test(cod);
                const jaTemChave = cod.endsWith('{') || cod.startsWith('}') || ehBlocoChaveLinhaUnica;
                if (jaTemChave && pilha.length === 0) {
                    out[i] = raw;
                    continue;
                }
                if (ehBlocoChaveLinhaUnica) {
                    const fechUni = fecharSinglesAposFimInstrucao(i);
                    out[i] = `${pad}${cod}${fechUni}${coment}`;
                    continue;
                }

                /* BEGIN (Pascal): ativa o bloco pendente ou abre bloco composto explícito */
                if (/^BEGIN\s*:?$/i.test(cod)) {
                    if (pilha.length > 0 && pilha[pilha.length - 1].mode === 'begin_pending') {
                        pilha[pilha.length - 1].mode = 'begin';
                        out[i] = pad + (coment ? coment.trimStart() : '');
                    } else {
                        pilha.push({ mode: 'begin', kind: 'block' });
                        out[i] = `${pad}block {${coment}`;
                    }
                    continue;
                }

                /* END (Pascal): fecha bloco BEGIN correspondente + eventuais blocos single pais */
                if (/^END\s*;?$/i.test(cod)) {
                    if (pilha.length > 0 && pilha[pilha.length - 1].mode === 'begin') {
                        const topB = pilha.pop();
                        const prox = obterProxSig(i);
                        let fechExtra = '';
                        if (!ehContinuacaoDe(topB.kind, prox ? prox.cod : '')) {
                            fechExtra = fecharSinglesAposFimInstrucao(i);
                        }
                        const fechOwn = topB.epilogo ? topB.epilogo : '}';
                        out[i] = `${pad}${fechOwn}${fechExtra}${coment}`;
                    } else {
                        out[i] = `${pad}}${coment}`;
                    }
                    continue;
                }

                /* ADR-230: Fix TDZ crítico - declarar `let m = null;` ANTES do 1º uso em REPEAT N TIMES */
                let m = null;
                /* ADR-226: REPEAT <N> TIMES [AS $__i] [DO] (sinônimo natural de TIMES) */
                if (!jaTemChave && (m = cod.match(/^REPEAT\s+(.+?)\s+TIMES(?:\s+AS\s+(\$[A-Za-zÀ-ÿ0-9_$-]+))?(?:\s+DO)?\s*:?$/i))) {
                    const nRep = this._removerParensExternos(m[1]);
                    const vRep = m[2] ? m[2].trim() : `$__times_${i + 1}`;
                    abrirBloco('for', i, `for (${vRep} = 1; ${vRep} <= ${nRep}; ${vRep}++)`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                /* REPEAT ... UNTIL <cond> (Pascal clássico) */
                if (/^REPEAT\s*:?$/i.test(cod)) {
                    pilha.push({ mode: 'repeat', kind: 'repeat' });
                    out[i] = `${pad}${_prefOffBlkAtual}do {${coment}`;
                    continue;
                }
                if (m = cod.match(/^UNTIL\s+(.+?)\s*;?$/i)) {
                    if (pilha.length > 0 && pilha[pilha.length - 1].mode === 'repeat') {
                        pilha.pop();
                        const condU = this._removerParensExternos(m[1]);
                        const fechExtra = fecharSinglesAposFimInstrucao(i);
                        out[i] = `${pad}} while (!(${condU}));${fechExtra}${coment}`;
                    } else {
                        /* ADR-220: UNTIL pré-testado (Ruby/Bash) quando fora de REPEAT..UNTIL */
                        const corpoU = m[1].replace(/\s+DO$/i, '').trim();
                        const mMaxU = corpoU.match(/^(.+?)\s+(MAX\s*=\s*\S+)$/i);
                        const condU = this._removerParensExternos(mMaxU ? mMaxU[1] : corpoU);
                        const maxU = mMaxU ? (' ' + mMaxU[2].replace(/^MAX\b/i, 'max')) : '';
                        abrirBloco('while', i, `while (!(${condU}))${maxU}`, pad, coment, beginNaMesmaLinha);
                    }
                    continue;
                }
                /* ADR-220 / ADR-222: GUARD <cond> ELSE [<stmt> | BEGIN..END] (Swift) */
                if (!jaTemChave && (m = cod.match(/^GUARD\s+(.+?)\s+ELSE(?:\s+(.+))?$/i))) {
                    const condG = this._removerParensExternos(m[1]);
                    const acaoG = m[2] ? m[2].trim() : '';
                    if (acaoG && !beginNaMesmaLinha && !/^BEGIN\s*:?$/i.test(acaoG)) {
                        const fechG = fecharSinglesAposFimInstrucao(i);
                        out[i] = `${pad}${_prefOffBlkAtual}if (!(${condG})) { ${this._desugarInstrucaoSimplesMarcaV2(acaoG)}; }${fechG}${coment}`;
                    } else {
                        abrirBloco('if', i, `if (!(${condG}))`, pad, coment, beginNaMesmaLinha || /^BEGIN\s*:?$/i.test(acaoG));
                    }
                    continue;
                }
                /* ADR-220: UNLESS <cond> [THEN] (Ruby) */
                if (!jaTemChave && (m = cod.match(/^UNLESS\s+(.+?)(?:\s+THEN)?\s*:?$/i))) {
                    abrirBloco('if', i, `if (!(${this._removerParensExternos(m[1])}))`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                /* ADR-220: DEFER [BEGIN..END] em bloco múltiplo (Go/Swift) */
                if (!jaTemChave && /^DEFER\s*:?$/i.test(cod)) {
                    abrirBloco('defer', i, 'defer', pad, coment, beginNaMesmaLinha);
                    continue;
                }
                /* ADR-225: TIMES <N> [AS $__i] [DO] (laço contado Ruby/Kotlin) */
                if (!jaTemChave && (m = cod.match(/^TIMES\s+(.+?)(?:\s+AS\s+(\$[A-Za-zÀ-ÿ0-9_$-]+))?(?:\s+DO)?\s*:?$/i))) {
                    const nTimes = this._removerParensExternos(m[1]);
                    const vTimes = m[2] ? m[2].trim() : `$__times_${i + 1}`;
                    abrirBloco('for', i, `for (${vTimes} = 1; ${vTimes} <= ${nTimes}; ${vTimes}++)`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                /* ADR-225 / ADR-227: EVERY <dur> [MAX = N] [DO] via ParaClassico (CONTINUE executa o wait; BREAK sai sem esperar!) */
                if (!jaTemChave && (m = cod.match(/^EVERY\s+(.+?)(?:\s+DO)?\s*:?$/i))) {
                    const corpoEv = m[1].trim();
                    const mMaxEv = corpoEv.match(/^(.+?)\s+MAX\s*=\s*(.+?)$/i);
                    const durEv = this._removerParensExternos(mMaxEv ? mMaxEv[1] : corpoEv);
                    const maxEv = mMaxEv ? (` max = ${mMaxEv[2].trim()}`) : ' max = 100';
                    abrirBloco('for', i, `for (; true; await flow.wait(${durEv}))${maxEv}`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                /* ADR-225 / ADR-227: MEASURE ["rotulo"|'rotulo'] -> $__ms [BEGIN..END] (medição determinística com finally) */
                if (!jaTemChave && (m = cod.match(/^MEASURE(?:\s+(?:"[^"]*"|'[^']*'))?\s*->\s*(\$[A-Za-zÀ-ÿ0-9_$-]+)\s*:?$/i))) {
                    const vMs = m[1].trim();
                    abrirBloco('measure', i, `${vMs} = date.now(); try`, pad, coment, beginNaMesmaLinha, `} finally { ${vMs} = date.now() - ${vMs}; }`);
                    continue;
                }

                /* Continuações de bloco (ELSEIF / ELIF / ELSE IF / ELSE / OR / CATCH / FINALLY / ONFAIL) */
                if (!jaTemChave && (m = cod.match(/^(?:ELSEIF|ELIF|ELSE\s+IF)\s+(.+?)(?:\s+THEN)?\s*:?$/i))) {
                    abrirBloco('if', i, `else if (${this._removerParensExternos(m[1])})`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && /^ELSE\s*:?$/i.test(cod)) {
                    abrirBloco('else', i, 'else', pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && /^OR\s*:?$/i.test(cod)) {
                    abrirBloco('fallback', i, 'or', pad, coment, beginNaMesmaLinha);
                    continue;
                }
                /* ADR-230: Fix CATCH / ONFAIL com destructuring contendo `:` (ex.: CATCH ({ message: $__m, codigo: $__c })) */
                if (!jaTemChave && (m = cod.match(/^CATCH(?:\s*\(\s*([^)]+?)\s*\)|\s+(\{[^}]+\}|\[[^\]]+\]|\$[A-Za-zÀ-ÿ0-9_$-]+|[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_$-]*))?\s*:?$/i))) {
                    const rawC = m[1] || m[2] || '';
                    const vC = rawC ? ` (${rawC.trim()})` : '';
                    abrirBloco('catch', i, `catch${vC}`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && /^FINALLY\s*:?$/i.test(cod)) {
                    abrirBloco('finally', i, 'finally', pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && (m = cod.match(/^ONFAIL(?:\s*\(\s*([^)]+?)\s*\)|\s+(\{[^}]+\}|\[[^\]]+\]|\$[A-Za-zÀ-ÿ0-9_$-]+|[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_$-]*))?\s*:?$/i))) {
                    const rawOf = m[1] || m[2] || '';
                    const vOf = rawOf ? ` (${rawOf.trim()})` : '';
                    abrirBloco('onfail', i, `onFail${vOf}`, pad, coment, beginNaMesmaLinha);
                    continue;
                }

                /* Cabeçalhos de bloco Marca v2 (Pascal + Algoritmo Condensado) com suporte integral a OFF */
                if (!jaTemChave && (m = cod.match(/^IF\s+(.+?)(?:\s+THEN)?\s*:?$/i))) {
                    abrirBloco('if', i, `if (${this._removerParensExternos(m[1])})`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && (m = cod.match(/^WHILE\s+(.+?)(?:\s+DO)?\s*:?$/i))) {
                    const corpoW = m[1].trim();
                    const mMaxW = corpoW.match(/^(.+?)\s+MAX\s*=\s*(.+?)$/i);
                    const condW = this._removerParensExternos(mMaxW ? mMaxW[1] : corpoW);
                    const maxW = mMaxW ? (` max = ${mMaxW[2].trim()}`) : '';
                    abrirBloco('while', i, `while (${condW})${maxW}`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && /^DO\s*:?$/i.test(cod)) {
                    abrirBloco('do', i, 'do', pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && (m = cod.match(/^FOR\s+(.+?)(?:\s+DO)?\s*:?$/i))) {
                    const corpoF = m[1].trim();
                    const mMaxF = corpoF.match(/^(.+?)\s+MAX\s*=\s*(.+?)$/i);
                    let innerF = this._removerParensExternos(mMaxF ? mMaxF[1] : corpoF);
                    const maxF = mMaxF ? (` max = ${mMaxF[2].trim()}`) : '';
                    const LexRef = (typeof self !== 'undefined' && self.JusGovMarcaLexer) || (typeof window !== 'undefined' && window.JusGovMarcaLexer) || null;
                    if (LexRef && typeof LexRef.formatarEspacosOperadores === 'function') innerF = LexRef.formatarEspacosOperadores(innerF);
                    innerF = this._substituirForaDeStrings(innerF, (seg) => seg.replace(/\b(OF|IN|AND|OR|NOT|XOR|STEP|BETWEEN)\b/gi, (k) => k.toLowerCase()));
                    abrirBloco('for', i, `for (${innerF})${maxF}`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                /* ADR-226: MATCH / SWITCH como expressão em EXPR/LET/VAR/CONST/RETURN */
                if (!jaTemChave && (m = cod.match(/^(?:(EXPR|LET|VAR|CONST)\s+(.+?)\s*=\s*|(RETURN)\s+)(?:SWITCH|MATCH)\s+(.+?)\s*:?$/i))) {
                    const kwP = (m[1] || m[3] || '').toUpperCase();
                    const prefM = kwP === 'RETURN' ? 'return ' : (kwP === 'EXPR' ? `${m[2].trim()} = ` : `${kwP.toLowerCase()} ${m[2].trim()} = `);
                    abrirBloco('switch', i, `${prefM}match (${this._removerParensExternos(m[4])})`, pad, coment, beginNaMesmaLinha, '};');
                    continue;
                }
                if (!jaTemChave && (m = cod.match(/^(?:SWITCH|MATCH)\s+(.+?)\s*:?$/i))) {
                    abrirBloco('switch', i, `switch (${this._removerParensExternos(m[1])})`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (m = cod.match(/^(?:CASE|WHEN)\s+(.+?):$/i)) {
                    out[i] = `${pad}case ${m[1].trim()}:${coment}`;
                    continue;
                }
                if (/^DEFAULT\s*:$/i.test(cod)) {
                    out[i] = `${pad}default:${coment}`;
                    continue;
                }
                if (!jaTemChave && (m = cod.match(/^TRY(?:\s+(.+?))?\s*:?$/i))) {
                    const tailT = m[1] ? (' ' + m[1].trim()) : '';
                    abrirBloco('try', i, `try${tailT}`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && /^(?:FALLBACK|FAILBACK|FAILBK)\s*:?$/i.test(cod)) {
                    abrirBloco('fallback', i, 'fallback', pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && (m = cod.match(/^PARALLEL(?:\s+(.+?))?\s*:?$/i))) {
                    const argP = m[1] ? `(${this._removerParensExternos(m[1])})` : '';
                    abrirBloco('parallel', i, `parallel${argP}`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && /^BRANCH\s*:?$/i.test(cod)) {
                    abrirBloco('branch', i, 'branch', pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && (m = cod.match(/^RETRY(?:\s+(.+?))?\s*:?$/i))) {
                    const argR = m[1] ? `(${this._removerParensExternos(m[1])})` : '';
                    abrirBloco('retry', i, `retry${argR}`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && (m = cod.match(/^WITH\s+LOCK\s+(.+?)\s*:?$/i))) {
                    abrirBloco('with', i, `with lock(${this._removerParensExternos(m[1])})`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && (m = cod.match(/^WITH\s+TIMEOUT\s+(.+?)\s*:?$/i))) {
                    abrirBloco('with', i, `with timeout(${this._removerParensExternos(m[1])})`, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                if (!jaTemChave && (m = cod.match(/^LOCK\s+(.+?)\s*:?$/i))) {
                    const proxL = obterProxSig(i);
                    const indAtual = raw.length - raw.trimStart().length;
                    if (beginNaMesmaLinha || (proxL && (/^BEGIN\s*:?$/i.test(proxL.cod) || proxL.indent > indAtual))) {
                        abrirBloco('with', i, `with lock(${this._removerParensExternos(m[1])})`, pad, coment, beginNaMesmaLinha);
                        continue;
                    }
                }
                if (!jaTemChave && (m = cod.match(/^(REGION|BLOCK|GROUP|LOOP|ON|SCOPE|SPAWN|EFFECT)\b(?:\s+(.+?))?\s*:?$/i))) {
                    const kwB = m[1].toLowerCase();
                    const argB = m[2] ? m[2].trim() : '';
                    if (kwB === 'scope' || kwB === 'spawn') {
                        abrirBloco(kwB, i, `${kwB}(${this._removerParensExternos(argB)})`, pad, coment, beginNaMesmaLinha);
                        continue;
                    }
                    if (kwB !== 'effect' || !argB) {
                        abrirBloco(kwB, i, `${kwB}${argB ? (' ' + argB) : ''}`, pad, coment, beginNaMesmaLinha);
                        continue;
                    }
                }
                if (!jaTemChave && (m = cod.match(/^(?:(STATIC|ASYNC|GET|SET)\s+)*(FUNCTION|CLASS)\s+(.+?)\s*:?$/i))) {
                    const normHdr = cod.replace(/\b(STATIC|ASYNC|GET|SET|FUNCTION|CLASS|EXTENDS)\b/gi, (k) => k.toLowerCase()).replace(/:$/, '').trim();
                    abrirBloco(m[2].toLowerCase(), i, normHdr, pad, coment, beginNaMesmaLinha);
                    continue;
                }
                /* ADR-226: Métodos dentro de CLASS no estilo Pascal (STATIC/GET/SET/ASYNC nome(...) BEGIN ... END) */
                if (!jaTemChave && pilha.some((p) => p.kind === 'class') && /^(?:(?:STATIC|ASYNC|GET|SET)\s+)*[A-Za-z_][A-Za-z0-9_]*\s*\([^)]*\)(?:\s*:\s*[A-Za-z_][A-Za-z0-9_]*)?\s*:?$/i.test(cod)) {
                    const normMet = cod.replace(/\b(STATIC|ASYNC|GET|SET)\b/gi, (k) => k.toLowerCase()).replace(/:$/, '').trim();
                    abrirBloco('method', i, normMet, pad, coment, beginNaMesmaLinha);
                    continue;
                }

                /* Instrução simples Marca v2 -> desugar (preservando template multilinha aberto) e fechar eventuais blocos single */
                const desug = this._desugarInstrucaoSimplesMarcaV2(cod);
                if (alternaBacktick(cod, false)) {
                    emTemplateBacktick = true;
                    out[i] = `${pad}${desug}`;
                    continue;
                }
                const fechS = fecharSinglesAposFimInstrucao(i);
                out[i] = `${pad}${desug};${fechS}${coment}`;
            }

            if (pilha.length > 0) {
                const fechRest = ' ' + '}'.repeat(pilha.length).split('').join(' ');
                let idxAlvo = out.length - 1;
                while (idxAlvo > 0 && (!out[idxAlvo] || !out[idxAlvo].trim() || this._ehLinhaComentario(out[idxAlvo].trim()))) idxAlvo--;
                const { codigo: cUlt, coment: cmUlt } = this._separarComentarioLinha(out[idxAlvo] || '');
                out[idxAlvo] = cUlt + fechRest + cmUlt;
            }
            return out.join('\n');
        }

        static desugarMarcaIndentada(codigo) { return this.desugarMarcaPascal(codigo); }

        static converterParaMarcaCondensada(codigo) {
            const bruto = this.removerChavesSigilos(String(codigo || ''), true).replace(/\r\n/g, '\n');
            if (!bruto.trim()) return '';
            /* Se já estiver em Marca v2 Pascal (sem chaves de bloco `{` / `}`), normaliza preservando estrutura */
            const temChaveBloco = /^\s*(?:\}|\S[^\n]*\{)\s*$/m.test(bruto);
            if (!temChaveBloco) return bruto;

            const linhas = bruto.split('\n');
            const raiz = { kind: 'ROOT', children: [] };
            const pilha = [raiz];
            let emComentBlocoConv = false;
            for (let i = 0; i < linhas.length; i++) {
                const trim = linhas[i].trim();
                if (!trim) continue;
                if (emComentBlocoConv) {
                    pilha[pilha.length - 1].children.push({ kind: 'COMMENT', text: trim });
                    if (trim.includes('*/')) emComentBlocoConv = false;
                    continue;
                }
                if (trim.startsWith('/*')) {
                    pilha[pilha.length - 1].children.push({ kind: 'COMMENT', text: trim });
                    if (!trim.includes('*/')) emComentBlocoConv = true;
                    continue;
                }
                if (this._ehLinhaComentario(trim)) {
                    pilha[pilha.length - 1].children.push({ kind: 'COMMENT', text: trim });
                    continue;
                }
                const { codigo: c0, coment } = this._separarComentarioLinha(trim);
                let c = c0.trim();
                if (c.endsWith(';')) c = c.slice(0, -1).trimEnd();
                if (c === '}') { if (pilha.length > 1) pilha.pop(); continue; }
                if (c.startsWith('}')) { if (pilha.length > 1) pilha.pop(); c = c.slice(1).trimStart(); if (!c) continue; }
                c = this._substituirForaDeStrings(c, (seg) => seg.replace(/\bawait\s+/g, '').replace(/(?<![=!<>])==(?!=)/g, '===').replace(/(?<!!)!=(?!=)/g, '!=='));
                c = c.replace(/\bfallback\s+flow\.wait\(([^()]+)\)/gi, 'FALLBACK WAIT $1');
                c = this._substituirForaDeStrings(c, (seg) => seg.replace(/(?<![.$@#%&])\b(fallback|failback|and|or|not|xor|true|false|null)\b(?!\s*:)/gi, (kw) => kw.toUpperCase()));
                if (c.endsWith('{')) {
                    const nd = { kind: 'BLOCK', header: c.slice(0, -1).trimEnd(), coment, children: [] };
                    pilha[pilha.length - 1].children.push(nd);
                    pilha.push(nd);
                    continue;
                }
                if (/^(?:case\s+.+|default)\s*:$/i.test(c)) {
                    pilha[pilha.length - 1].children.push({ kind: 'CASE', text: c, coment });
                    continue;
                }
                pilha[pilha.length - 1].children.push({ kind: 'STMT', text: c, coment });
            }

            const fmtStmt = (cp) => {
                let m;
                if (cp === 'return') return 'RETURN';
                if (m = cp.match(/^return\s+(.+)$/i)) return `RETURN ${m[1].trim()}`;
                if (cp === 'break' || cp === 'continue') return cp.toUpperCase();
                if (m = cp.match(/^throw\s+(.+)$/i)) return `THROW ${m[1].trim()}`;
                if (m = cp.match(/^flow\.status\((.+)\)$/i)) return `STATUS ${m[1].trim()}`;
                if (m = cp.match(/^flow\.stop\((.*)\)$/i)) return `STOP${m[1].trim() ? (' ' + m[1].trim()) : ''}`;
                if (m = cp.match(/^flow\.wait\((.+)\)$/i)) return `WAIT ${m[1].trim()}`;
                if (m = cp.match(/^(\$[A-Za-z0-9_$-]+)\s*=\s*global\.get\(([^()]+)\)(\s+FALLBACK\s+.+)?$/i)) return `G.GET ${m[2].trim()} -> ${m[1]}${m[3] || ''}`;
                if (m = cp.match(/^global\.set\(\s*(\$\$[A-Za-z0-9_$-]+)\s*,\s*(.+)\)(\s+FALLBACK\s+.+)?$/i)) return `G.SET ${m[1]} = ${m[2].trim()}${m[3] || ''}`;
                if (m = cp.match(/^(\$[A-Za-z0-9_$-]+)\s*=\s*dialog\.([A-Za-z_]+)\((.+)\)(\s+FALLBACK\s+.+)?$/i)) return `DIALOG ${m[2]}(${m[3].trim()}) -> ${m[1]}${m[4] || ''}`;
                if (m = cp.match(/^dialog\.([A-Za-z_]+)\((.+)\)(\s+FALLBACK\s+.+)?$/i)) return `DIALOG ${m[1]}(${m[2].trim()})${m[3] || ''}`;
                if (m = cp.match(/^lock\.acquire\((.+)\)$/i)) return `LOCK ${m[1].trim()}`;
                if (m = cp.match(/^lock\.release\((.+)\)$/i)) return `UNLOCK ${m[1].trim()}`;
                if (m = cp.match(/^(?:flow\.)?log\((.+)\)$/i)) return `PRINT ${m[1].trim()}`;
                if (m = cp.match(/^(let|var|const|defer|unset|delete|signal|import|export)\s+(.+)$/i)) return `${m[1].toUpperCase()} ${m[2].trim()}`;
                if (/^(?:\$\$|\$__|&_|\$)[A-Za-zÀ-ÿ0-9_.\[\]-]+\s*(?:\+\+|--|\+=|-=|\*=|\/=|%=|&=|\^=|\*\*=|\?\?=|\|\|=|&&=|=)(?!=)/.test(cp)) return `EXPR ${cp}`;
                return cp;
            };

            const fmtHdr = (hdr) => {
                let m;
                if (m = hdr.match(/^else\s+if\s*\((.+)\)$/i)) return { txt: `ELSEIF ${m[1].trim()} THEN`, force: false };
                if (/^else$/i.test(hdr)) return { txt: 'ELSE', force: false };
                if (m = hdr.match(/^if\s*\((.+)\)$/i)) return { txt: `IF ${m[1].trim()} THEN`, force: false };
                if (m = hdr.match(/^while\s*\((.+)\)\s*(max\s*=\s*\S+)?$/i)) return { txt: `WHILE ${m[1].trim()}${m[2] ? (' ' + m[2].trim().replace(/^max\b/i, 'MAX')) : ''} DO`, force: false };
                if (/^do$/i.test(hdr)) return { txt: 'DO', force: true };
                if (m = hdr.match(/^for\s*\((.+;.+;.+)\)\s*(max\s*=\s*\S+)?$/i)) return { txt: `FOR (${m[1].trim()})${m[2] ? (' ' + m[2].trim().replace(/^max\b/i, 'MAX')) : ''} DO`, force: false };
                if (m = hdr.match(/^for\s*\(\s*(?:(?:var|let|const)\s+)?(\S+)\s+(of|in|:)\s+(.+)\)$/i)) return { txt: `FOR (${m[1]} ${m[2] === ':' ? ':' : m[2].toUpperCase()} ${m[3].trim()}) DO`, force: false };
                if (m = hdr.match(/^(switch|match)\s*\((.+)\)$/i)) return { txt: `${m[1].toUpperCase()} ${m[2].trim()}`, force: true };
                if (m = hdr.match(/^try(?:\s+(.+))?$/i)) return { txt: `TRY${m[1] ? (' ' + m[1].trim()) : ''}`, force: false };
                if (m = hdr.match(/^catch(?:\s*\(\s*([^)]+)\s*\))?$/i)) return { txt: `CATCH${m[1] ? (' ' + m[1].trim()) : ''}`, force: false };
                if (/^finally$/i.test(hdr)) return { txt: 'FINALLY', force: false };
                if (/^(?:fallback|failback)$/i.test(hdr)) return { txt: 'FALLBACK', force: false };
                if (/^or$/i.test(hdr)) return { txt: 'OR', force: false };
                if (m = hdr.match(/^parallel(?:\s*\((.*)\))?$/i)) return { txt: `PARALLEL${(m[1] && m[1].trim()) ? (' ' + m[1].trim()) : ''}`, force: true };
                if (/^branch$/i.test(hdr)) return { txt: 'BRANCH', force: false };
                if (m = hdr.match(/^retry(?:\s*\((.*)\))?$/i)) return { txt: `RETRY${(m[1] && m[1].trim()) ? (' ' + m[1].trim()) : ''}`, force: false };
                if (m = hdr.match(/^onfail(?:\s*\(\s*([^)]+)\s*\))?$/i)) return { txt: `ONFAIL${m[1] ? (' ' + m[1].trim()) : ''}`, force: false };
                if (m = hdr.match(/^with\s+lock\s*\((.*)\)$/i)) return { txt: `LOCK ${m[1].trim()}`, force: false };
                if (m = hdr.match(/^with\s+timeout\s*\((.*)\)$/i)) return { txt: `WITH TIMEOUT ${m[1].trim()}`, force: false };
                if (m = hdr.match(/^(defer|region|block|group|loop|scope|spawn|effect|function|class)\b(.*)$/i)) return { txt: `${m[1].toUpperCase()}${m[2]}`, force: true };
                return { txt: hdr, force: true };
            };

            const emitir = (nos, nivel) => {
                const res = [];
                const pad = '  '.repeat(nivel);
                for (let i = 0; i < nos.length; i++) {
                    const nd = nos[i];
                    if (nd.kind === 'COMMENT') { res.push(`${pad}${nd.text}`); continue; }
                    if (nd.kind === 'CASE') { res.push(`${pad}${nd.text.replace(/^case\b/i, 'CASE').replace(/^default\b/i, 'DEFAULT')}${nd.coment}`); continue; }
                    if (nd.kind === 'STMT') { res.push(`${pad}${fmtStmt(nd.text)}${nd.coment}`); continue; }
                    if (nd.kind === 'BLOCK') {
                        const h = fmtHdr(nd.header);
                        const ch = nd.children || [];
                        const nonC = ch.filter((x) => x.kind !== 'COMMENT');
                        const precisaBegin = h.force || nonC.length !== 1 || nonC[0].kind === 'BLOCK' || ch.length !== 1;
                        res.push(`${pad}${h.txt}${nd.coment}`);
                        if (precisaBegin) {
                            res.push(`${pad}BEGIN`);
                            res.push(...emitir(ch, nivel + 1));
                            res.push(`${pad}END`);
                        } else {
                            res.push(...emitir(ch, nivel + 1));
                        }
                    }
                }
                return res;
            };
            return emitir(raiz.children, 0).join('\n');
        }

        static formatarBlocoParaJavaScriptOO(codigoMarca, ctx = {}) { return this.converterParaMarcaCondensada(this.formatarBlocoParaMarca(codigoMarca, ctx)); }

        static traduzirCodigoMarcaIdioma(codigo, idiomaAlvo = 'en_US') {
            const src = String(codigo ?? '');
            if (!src) return '';
            const paraEn = String(idiomaAlvo || 'en_US') === 'en_US';
            const mapaEnPt = {
                if: 'se', elseif: 'senao_se', elif: 'senao_se', else: 'senao', then: 'entao',
                begin: 'inicio', end: 'fim', repeat: 'repita', until: 'ate',
                while: 'enquanto', do: 'faca', for: 'para', of: 'de', in: 'em', and: 'e', not: 'nao', xor: 'xou', match: 'combinar', when: 'quando', max: 'max', guard: 'garantir', unless: 'salvo_se', assert: 'assegurar', require: 'exigir', swap: 'trocar', defer: 'adiar', unset: 'limpar_var', delete: 'apagar', between: 'entre', step: 'passo', is: 'eh', print: 'imprimir', inc: 'incrementar', dec: 'decrementar', push: 'empilhar', pop: 'desempilhar', shift: 'desenfileirar', unshift: 'preempilhar', clamp: 'limitar', silent: 'silencioso', toggle: 'alternar', zero: 'zerar', empty: 'esvaziar', times: 'vezes', every: 'acada', measure: 'medir', coalesce: 'coalescer', concat: 'concatenar', join: 'juntar', div: 'div', mod: 'mod',
                return: 'retornar', break: 'sair', continue: 'continuar',
                try: 'tentar', catch: 'capturar', finally: 'finalmente', throw: 'lancar',
                parallel: 'paralelo', branch: 'ramo', fallback: 'contingencia', failbk: 'contingencia', or: 'ou',
                retry: 'repetir', onfail: 'sefalhar', switch: 'escolher', case: 'caso', default: 'padrao',
                with: 'com', lock: 'trava', unlock: 'destrava',
                region: 'regiao', group: 'grupo', loop: 'laco', scope: 'escopo', spawn: 'disparar',
                dialog: 'dialogo', call: 'chamar', stop: 'parar', wait: 'esperar',
                function: 'funcao', let: 'local', const: 'constante',
                true: 'verdadeiro', false: 'falso', null: 'nulo', await: 'aguardar'
            };
            const mapaPtEn = {
                se: 'if', senao_se: 'elseif', 'senão_se': 'elseif', senao: 'else', 'senão': 'else', entao: 'then', 'então': 'then',
                inicio: 'begin', 'início': 'begin', fim: 'end', repita: 'repeat', ate: 'until', 'até': 'until',
                enquanto: 'while', faca: 'do', 'faça': 'do', para: 'for', de: 'of', em: 'in', e: 'and', xou: 'xor', combinar: 'match', quando: 'when', max: 'max', garantir: 'guard', salvo_se: 'unless', assegurar: 'assert', exigir: 'require', trocar: 'swap', adiar: 'defer', limpar_var: 'unset', apagar: 'delete', entre: 'between', passo: 'step', eh: 'is', imprimir: 'print', incrementar: 'inc', decrementar: 'dec', empilhar: 'push', desempilhar: 'pop', desenfileirar: 'shift', preempilhar: 'unshift', limitar: 'clamp', silencioso: 'silent', alternar: 'toggle', zerar: 'zero', esvaziar: 'empty', vezes: 'times', acada: 'every', medir: 'measure', coalescer: 'coalesce', concatenar: 'concat', juntar: 'join', div: 'div', mod: 'mod',
                retornar: 'return', sair: 'break', continuar: 'continue',
                tentar: 'try', capturar: 'catch', finalmente: 'finally', lancar: 'throw', 'lançar': 'throw',
                paralelo: 'parallel', ramo: 'branch', contingencia: 'fallback', 'contingência': 'fallback', ou: 'or',
                repetir: 'retry', repetirtentativa: 'retry', sefalhar: 'onfail',
                escolher: 'switch', caso: 'case', padrao: 'default', 'padrão': 'default',
                com: 'with', trava: 'lock', destrava: 'unlock',
                regiao: 'region', 'região': 'region', grupo: 'group', laco: 'loop', 'laço': 'loop', escopo: 'scope', disparar: 'spawn',
                dialogo: 'dialog', 'diálogo': 'dialog', chamar: 'call', parar: 'stop', esperar: 'wait',
                funcao: 'function', 'função': 'function', local: 'let', constante: 'const',
                verdadeiro: 'true', falso: 'false', nulo: 'null', aguardar: 'await', nao: 'not', 'não': 'not'
            };
            const mapa = paraEn ? mapaPtEn : mapaEnPt;
            const aplicarCaixa = (orig, trad) => {
                if (orig === orig.toUpperCase() && /[A-ZÀ-Ý]/.test(orig)) return trad.toUpperCase();
                if (orig[0] === orig[0].toUpperCase() && orig.slice(1) === orig.slice(1).toLowerCase()) return trad[0].toUpperCase() + trad.slice(1);
                return trad;
            };
            let out = '', i = 0, aspa = '', esc = false, emIniTr = true; const n = src.length;
            while (i < n) {
                const ch = src[i];
                if (aspa) { out += ch; if (esc) { esc = false; i++; continue; } if (ch === '\\') { esc = true; i++; continue; } if (ch === aspa) aspa = ''; i++; continue; }
                if (ch === '\n') { out += ch; emIniTr = true; i++; continue; }
                if (ch === ' ' || ch === '\t' || ch === '\r') { out += ch; i++; continue; }
                if (ch === '$' && (src[i + 1] === '"' || src[i + 1] === "'")) { aspa = src[i + 1]; out += ch + aspa; emIniTr = false; i += 2; continue; }
                if (ch === '"' || ch === "'" || ch === '`') { aspa = ch; out += ch; emIniTr = false; i++; continue; }
                if (ch === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') out += src[i++]; emIniTr = false; continue; }
                if (ch === '/' && src[i + 1] === '*') { out += '/*'; i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) out += src[i++]; if (i < n) { out += '*/'; i += 2; } emIniTr = false; continue; }
                if (emIniTr && ch === '#' && !(src[i + 1] === '_' || src[i + 1] === '{' || (src[i + 1] === '#' && src[i + 2] === '_'))) { while (i < n && src[i] !== '\n') out += src[i++]; emIniTr = false; continue; }
                if (emIniTr && /^rem(?=[ \t\r\n]|$)/i.test(src.slice(i, i + 4))) { while (i < n && src[i] !== '\n') out += src[i++]; emIniTr = false; continue; }
                emIniTr = false;
                const chAntG = i > 0 ? src[i - 1] : '';
                if (!/[A-Za-zÀ-ÿ0-9_.$@#%&]/.test(chAntG)) {
                    const mGlob = src.slice(i).match(paraEn ? /^(G\.(?:LER|GRAVAR))\b/i : /^(G\.(?:GET|SET))\b/i);
                    if (mGlob) {
                        const tokG = mGlob[1];
                        const lowG = tokG.toLowerCase();
                        const repG = paraEn ? (lowG === 'g.ler' ? 'G.GET' : 'G.SET') : (lowG === 'g.get' ? 'G.LER' : 'G.GRAVAR');
                        out += repG;
                        i += tokG.length;
                        continue;
                    }
                }
                if (/[A-Za-zÀ-ÿ_]/.test(ch)) {
                    const chAnt = i > 0 ? src[i - 1] : ''; let j = i;
                    while (j < n && /[A-Za-zÀ-ÿ0-9_-]/.test(src[j])) j++;
                    const pal = src.slice(i, j), chDep = src.slice(j).match(/^\s*([=:(])/);
                    const proxSim = chDep ? chDep[1] : '';
                    const keyLow = pal.toLowerCase();
                    const permiteDoisPontos = keyLow === 'default' || keyLow === 'padrao' || keyLow === 'padrão' || keyLow === 'else' || keyLow === 'senao' || keyLow === 'senão' || keyLow === 'then' || keyLow === 'entao' || keyLow === 'então';
                    const permiteIgual = keyLow === 'max';
                    const protegido = chAnt === '.' || chAnt === '$' || chAnt === '@' || chAnt === '#' || chAnt === '%' || chAnt === '&' || (proxSim === '=' && !permiteIgual) || (proxSim === ':' && !permiteDoisPontos);
                    out += (!protegido && Object.prototype.hasOwnProperty.call(mapa, keyLow)) ? aplicarCaixa(pal, mapa[keyLow]) : pal;
                    i = j; continue;
                }
                out += ch; i++;
            }
            return out;
        }
    }

    JusGovMarcaNormalizadorSintaxe.DIALETOS_SUPORTADOS = DIALETOS_SUPORTADOS;
    return JusGovMarcaNormalizadorSintaxe;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'normalizador_sintaxe';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/normalizador-sintaxe.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
