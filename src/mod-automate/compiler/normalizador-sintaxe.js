/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/normalizador-sintaxe.js
- Hash: 9fb56e3770d51142bbee021d1a63ed4c
- Sign: cc39729abccc1e9c5639625dd7388e523ca38fa1a4c5294eb127c1496daa6df1
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/normalizador-sintaxe.js
 * - Classe Exportada: JusGovMarcaNormalizadorSintaxe (UMD/IIFE)
 * - Responsabilidade: Front-end Tradutor Multi-Linguagem (JavaScript, TypeScript,
 *   Python, C++, Java, C#, VBScript, Pascal e Marca -> JavaScript OO Estendido).
 * - Referências: ADR-012, ADR-015, ADR-018, ARQ-38, TB-17, TB-18.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaNormalizadorSintaxe = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* ADR-050: Superset oficial Marca (en) comportando todas as 15 sub-linguagens */
    const DIALETOS_SUPORTADOS = Object.freeze([
        'marca', 'python', 'javascript', 'javascript_oo', 'typescript', 'vbscript',
        'c', 'cpp', 'pascal', 'pascal_oo', 'csharp', 'java', 'power_automate', 'power_fx', 'css', 'md', 'json'
    ]);

    class JusGovMarcaNormalizadorSintaxe {
        static get NULL_OBJECT() { return Object.freeze({ normalizarLinhasParaCompilador: (ls) => ({ linhas: Array.isArray(ls) ? ls : [], avisos: [] }), detectarDialeto: () => 'marca' }); }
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
            if (['power_automate', 'pad', 'robin'].includes(dica)) return 'power_automate';
            if (['power_fx', 'powerfx', 'fx'].includes(dica)) return 'power_fx';
            if (['css'].includes(dica)) return 'css';
            if (['md', 'markdown'].includes(dica)) return 'md';
            if (['json'].includes(dica)) return 'json';
            if (['js', 'javascript', 'jsoo', 'javascript_oo', 'code'].includes(dica)) return 'javascript';

            const txt = String(codigo || '').trim();
            if (!txt) return 'marca';
            if (/^\s*(?:SET\s+\w+\s+TO\s+\$fx'|FUNCTION\s+\S+\s+GLOBAL|WebAutomation\.|Display\.|Variables\.IncreaseVariable|LOOP\s+FOREACH\b)/im.test(txt)) return 'power_automate';
            /* ADR-087 / BUG-166: Nunca confundir chamadas pontuadas Marca (global.set, const.set, env.set, signal.set, table.lookup) com Power Fx */
            const ehBlocoMarcaEstruturado = /(?:\$[A-Za-z_]|@[A-Za-z_]|#[A-Za-z_]|%[A-Za-z_]|\b(?:global|web|dom|tab|sync|signal|const|env|crypto|mask|bool|waitForElements|waitForPageLoad|waitForWindow)\.[A-Za-z_]+\s*\(|\b(?:parallel\s*\(|fallback\s*\{))/.test(txt);
            if (!ehBlocoMarcaEstruturado && (/(?<![.\w$@#%])\b(?:Set|UpdateContext|Concatenate|LookUp|CountIf|ForAll|Substitute)\s*\(|:=\s*(?:If|Switch|Coalesce|Concatenate|Filter|LookUp|CountIf|Sum|Trim|Upper|Lower|IsBlank)\s*\(/i.test(txt))) return 'power_fx';
            if (/^\s*(?:\{[\s\S]*\}|\[[\s\S]*\])\s*$/.test(txt) && /"[^"]+"\s*:/.test(txt)) { try { JSON.parse(txt); return 'json'; } catch (_) { } }
            if (/^\s*#{1,3}\s+\S/m.test(txt) && /```[a-z0-9_#+-]*/i.test(txt)) return 'md';
            if (/^\s*(?:[.#@a-zA-Z][^{};]*\{[^}]*:[^}]+;[^}]*\})\s*$/m.test(txt) && !/\b(?:if|while|for|function|return|await|let|var|const)\b/.test(txt)) return 'css';
            if (/\b(?:End\s+If|End\s+Sub|End\s+Function|ElseIf|Wend|Dim\s+\w+|For\s+Each\b)/i.test(txt)) return 'vbscript';
            if (/\b(?:class\s*\(|constructor\s+Create|destructor\s+Destroy|Self\.|Result\s*:=|FreeAndNil|inherited\b)/i.test(txt)) return 'pascal_oo';
            if (/(?::=|\bbegin\b[\s\S]*\bend\b|\bprocedure\b)/i.test(txt)) return 'pascal';
            if (/\b(?:def\s+\w+\s*\(|elif\s+|except\b|True\b|False\b|None\b|print\s*\()/.test(txt) && /:\s*$/m.test(txt)) return 'python';
            if (/\b(?:Console\.WriteLine|foreach\s*\(|async\s+Task\b|string\.IsNullOrEmpty|\$"|using\s+System)/.test(txt)) return 'csharp';
            if (/\b(?:System\.out\.print|public\s+static\s+void|ArrayList<|HashMap<|\.equals\s*\()/.test(txt)) return 'java';
            if (/(?:\bprintf\s*\(|\bstrcmp\s*\(|\bstrlen\s*\(|\bNULL\b|typedef\s+struct\b|#include\s*<stdio\.h>)/.test(txt) && !/std::/.test(txt)) return 'c';
            if (/(?:std::|->|nullptr|#include\s*<|\b(?:int|bool|void|auto|std::string)\s+[A-Za-z_]\w*\s*=)/.test(txt)) return 'cpp';
            if (/\b(?:interface\s+[A-Z]|type\s+[A-Z]\w*\s*=)/.test(txt) && !/\$[A-Za-z_]/.test(txt)) return 'typescript';
            /* Marca canônica identificada por sigilos $Var/@Obj/#Win/%Evt ou primitivas nativas */
            if (/(?:\$[A-Za-z_]|@[A-Za-z_]|#[A-Za-z_]|%[A-Za-z_]|\b(?:waitForElements|waitForPageLoad|waitForWindow|fallback|with\s+lock|parallel\s*\()\b)/.test(txt)) return 'marca';
            if (/\b(?:const\s+|let\s+|function\s+|class\s+|=>)/.test(txt)) return 'javascript';
            return 'marca';
        }

        /* ADR-087 / ROOT-27: Aceita sempre ${Var}, ${$Var}, @{Obj}, #{Jan}, %{Evt} na entrada e converte para o padrão canônico sem {} (preservando backtick JS) */
        static removerChavesSigilos(texto, preservarBackticks = true) {
            const s = String(texto ?? '');
            /* Equalizacao ROOT-27/ROOT-29: inclui &{ para remover chaves de constantes &_ */
            if (!s || (s.indexOf('${') === -1 && s.indexOf('@{') === -1 && s.indexOf('#{') === -1 && s.indexOf('%{') === -1 && s.indexOf('&{') === -1)) {
                return s;
            }
            const limparSeg = (seg) => seg.replace(/([$@#%&])\{\s*\1?([A-Za-z_][A-Za-z0-9_.\-ºª]*)\s*\}/g, '$1$2');
            if (!preservarBackticks || s.indexOf('`') === -1) return limparSeg(s);
            let out = '', buf = '', emBt = false, esc = false;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (emBt) {
                    out += c;
                    if (esc) { esc = false; continue; }
                    if (c === '\\') { esc = true; continue; }
                    if (c === '`') emBt = false;
                    continue;
                }
                if (c === '`') {
                    if (buf) { out += limparSeg(buf); buf = ''; }
                    emBt = true;
                    out += c;
                    continue;
                }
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
                if (aspa) {
                    out += c;
                    if (esc) { esc = false; continue; }
                    if (c === '\\') { esc = true; continue; }
                    if (c === aspa) aspa = null;
                    continue;
                }
                if (c === '"' || c === "'" || c === '`') {
                    if (buf) { out += fnTransformar(buf); buf = ''; }
                    aspa = c;
                    out += c;
                    continue;
                }
                buf += c;
            }
            if (buf) out += fnTransformar(buf);
            return out;
        }

        static _traduzirPythonParaLinhasJs(linhas) {
            const saida = [];
            const pilhaIndent = [0];
            const fecharAte = (indentAtual) => {
                while (pilhaIndent.length > 1 && indentAtual < pilhaIndent[pilhaIndent.length - 1]) {
                    pilhaIndent.pop();
                    saida.push('}');
                }
            };
            const limparExprPy = (expr) => this._substituirForaDeStrings(expr, (seg) => seg
                .replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')
                .replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\s+/g, '!')
                .replace(/\bself\./g, 'this.').replace(/\blen\s*\(([^)]+)\)/g, '($1).length')
                .replace(/\.append\s*\(/g, '.push(').replace(/\bprint\s*\(/g, 'status(')
            ).replace(/f"([^"]*)"/g, (_, inner) => '`' + inner.replace(/\{([^}]+)\}/g, '${$1}') + '`')
             .replace(/f'([^']*)'/g, (_, inner) => '`' + inner.replace(/\{([^}]+)\}/g, '${$1}') + '`');

            for (let i = 0; i < linhas.length; i++) {
                const raw = String(linhas[i] || '');
                const trim = raw.trim();
                if (!trim) continue;
                if (trim.startsWith('#')) { saida.push('// ' + trim.slice(1).trim()); continue; }
                if (trim === 'pass') continue;
                const indent = (raw.match(/^(\s*)/)[1] || '').replace(/\t/g, '    ').length;
                fecharAte(indent);

                const mElif = trim.match(/^elif\s+(.+):$/);
                if (mElif) { saida.push(`} else if (${limparExprPy(mElif[1])}) {`); pilhaIndent.push(indent + 1); continue; }
                if (/^else\s*:$/.test(trim)) { saida.push('} else {'); pilhaIndent.push(indent + 1); continue; }
                const mExcept = trim.match(/^except(?:\s+[A-Za-z0-9_.,\s]+)?(?:\s+as\s+([A-Za-z_]\w*))?\s*:$/);
                if (mExcept) { saida.push(`} catch (${mExcept[1] || 'err'}) {`); pilhaIndent.push(indent + 1); continue; }
                if (/^finally\s*:$/.test(trim)) { saida.push('} finally {'); pilhaIndent.push(indent + 1); continue; }
                if (/^try\s*:$/.test(trim)) { saida.push('try {'); pilhaIndent.push(indent + 1); continue; }
                const mIf = trim.match(/^if\s+(.+):$/);
                if (mIf) { saida.push(`if (${limparExprPy(mIf[1])}) {`); pilhaIndent.push(indent + 1); continue; }
                const mWhile = trim.match(/^while\s+(.+):$/);
                if (mWhile) { saida.push(`while (${limparExprPy(mWhile[1])}) {`); pilhaIndent.push(indent + 1); continue; }
                const mForRange = trim.match(/^for\s+([A-Za-z_]\w*)\s+in\s+range\s*\(([^)]+)\)\s*:$/);
                if (mForRange) {
                    const argsR = mForRange[2].split(',').map((x) => x.trim());
                    saida.push(`for (${mForRange[1]} = ${argsR.length >= 2 ? argsR[0] : '0'}..${argsR.length >= 2 ? argsR[1] : argsR[0]}) {`);
                    pilhaIndent.push(indent + 1); continue;
                }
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

        static _traduzirPowerAutomateParaMarca(linhas) {
            const saida = [];
            const limparFx = (e) => String(e || '').trim()
                .replace(/^\$fx'=?\s*/i, '').replace(/'$/, '')
                .replace(/\bAnd\b/gi, '&&').replace(/\bOr\b/gi, '||')
                .replace(/<>/g, '!==').replace(/\bIsBlankOrError\s*\(/gi, 'isBlank(')
                .replace(/\bTrim\s*\(/gi, 'str.trim(').replace(/\bConcatenate\s*\(/gi, 'Concat(')
                .replace(/\bSplit\s*\(/gi, 'str.split(').replace(/\bBlank\s*\(\s*\)/gi, '""');
            for (let i = 0; i < linhas.length; i++) {
                const trim = String(linhas[i] || '').trim();
                if (!trim || /^(?:FUNCTION\s+\S+|END\s+FUNCTION|\*\*REGION|\*\*ENDREGION|ON\s+BLOCK\s+ERROR|ON\s+ERROR|DISABLE\b)/i.test(trim)) continue;
                if (trim.startsWith('#')) { saida.push('// ' + trim.slice(1).trim()); continue; }
                if (/^END$/i.test(trim)) { saida.push('}'); continue; }
                if (/^ELSE$/i.test(trim)) { saida.push('} else {'); continue; }
                const mElseIf = trim.match(/^ELSE\s+IF\s+(.+?)\s+THEN$/i);
                if (mElseIf) { saida.push(`} else if (${limparFx(mElseIf[1])}) {`); continue; }
                const mIf = trim.match(/^IF\s+(.+?)\s+THEN$/i);
                if (mIf) { saida.push(`if (${limparFx(mIf[1])}) {`); continue; }
                const mWhile = trim.match(/^LOOP\s+WHILE\s+(.+)$/i);
                if (mWhile) { saida.push(`while (${limparFx(mWhile[1])}) max=500 {`); continue; }
                const mFor = trim.match(/^LOOP\s+FOREACH\s+([A-Za-z0-9_]+)\s+IN\s+(.+)$/i);
                if (mFor) { saida.push(`for ($${mFor[1]} of ${limparFx(mFor[2])}) {`); continue; }
                const mSw = trim.match(/^SWITCH\s+(.+)$/i);
                if (mSw) { saida.push(`switch (${limparFx(mSw[1])}) {`); continue; }
                const mCs = trim.match(/^CASE\s+(?:Contains\s*\(\s*\$fx'([^']+)'[^)]*\)|=\s*\(\s*\$fx'([^']+)'\s*\)|(.+))$/i);
                if (mCs) { saida.push(mCs[1] ? `case ~"${mCs[1]}":` : `case "${(mCs[2] || mCs[3] || '').replace(/^'|'$/g, '')}":`); continue; }
                if (/^DEFAULT$/i.test(trim)) { saida.push('default:'); continue; }
                const mSet = trim.match(/^SET\s+([A-Za-z0-9_]+)\s+TO\s+(.+)$/i);
                if (mSet) { saida.push(`$${mSet[1]} = ${limparFx(mSet[2])}`); continue; }
                const mCall = trim.match(/^CALL\s+'?([A-Za-z0-9_#º-]+)'?$/i);
                if (mCall) { saida.push(`await ${mCall[1].replace(/[^A-Za-z0-9_]/g, '_')}()`); continue; }
                const mInc = trim.match(/^Variables\.IncreaseVariable\s+Value:\s*\$fx'=?([A-Za-z0-9_]+)'\s+IncrementValue:\s*\$fx'=?(\d+)'/i);
                if (mInc) { saida.push(`$${mInc[1]} += ${mInc[2]}`); continue; }
                const mWait = trim.match(/^WAIT\s+\$fx'=?([0-9.]+)'/i);
                if (mWait) { saida.push(`await wait(${Math.round(Number(mWait[1]) * 1000)})`); continue; }
                if (/^EXIT\s+FUNCTION$/i.test(trim)) { saida.push('return'); continue; }
                if (/^EXIT\s+Code:/i.test(trim)) { saida.push('stop("PAD exit")'); continue; }
                if (/^NEXT\s+LOOP$/i.test(trim)) { saida.push('continue'); continue; }
                if (/^BLOCK\s+/i.test(trim)) { saida.push('try "PAD_Block" onError="continue" {'); continue; }
                saida.push('// PAD: ' + trim);
            }
            return saida;
        }

        static _traduzirAuxiliarWebParaMarca(linhas, dialeto) {
            const txt = linhas.join('\n').trim();
            if (dialeto === 'css') {
                return [`// CSS importado como estilo/seletor`, `await web.injectCss(${JSON.stringify(txt)})`];
            }
            if (dialeto === 'json') {
                return [`$v_JsonImportado = json.parse(${JSON.stringify(txt)})`];
            }
            if (dialeto === 'md') {
                const blocos = [];
                const rxB = /```([a-z0-9_#+-]*)\s*\n([\s\S]*?)```/gi;
                let mb;
                while ((mb = rxB.exec(txt)) !== null) {
                    const sub = this.normalizarLinhasParaCompilador(mb[2].split(/\r?\n/), mb[1] || '');
                    blocos.push(...sub.linhas);
                }
                return blocos.length > 0 ? blocos : linhas.filter((l) => !/^\s*#/.test(l));
            }
            return linhas;
        }

        /* Divide multiplas instrucoes separadas por ; fora de strings/parenteses/chaves/colchetes */
        static dividirInstrucoesPorPontoVirgula(linha) {
            const s = String(linha || '');
            if (!s.includes(';')) return [s];
            const trim = s.trim();
            if (!trim || trim.startsWith('//') || trim.startsWith('/*') || trim.startsWith('*')) return [s];
            const recuo = (s.match(/^\s*/) || [''])[0];
            const partes = [];
            let buf = '', aspa = null, esc = false, pPar = 0, pCh = 0, pCol = 0;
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
                if (c === '/' && s[i + 1] === '/') { buf += s.slice(i); break; }
                if (c === '(') pPar++; else if (c === ')' && pPar > 0) pPar--;
                else if (c === '{') pCh++; else if (c === '}' && pCh > 0) pCh--;
                else if (c === '[') pCol++; else if (c === ']' && pCol > 0) pCol--;
                if (c === ';' && pPar === 0 && pCh === 0 && pCol === 0) {
                    const seg = buf.trim();
                    if (seg) partes.push(recuo + seg);
                    buf = '';
                    continue;
                }
                buf += c;
            }
            const resto = buf.trim();
            if (resto) partes.push(recuo + resto);
            return partes.length > 0 ? partes : [s];
        }

        static normalizarLinhasParaCompilador(linhas, dicaFence = '') {
            let arrRaw = Array.isArray(linhas) ? linhas.slice() : String(linhas || '').split(/\r?\n/);
            let arr = [];
            for (let li = 0; li < arrRaw.length; li++) { arr.push(...this.dividirInstrucoesPorPontoVirgula(arrRaw[li])); }
            const dialeto = this.detectarDialeto(arr.join('\n'), dicaFence);

            if (dialeto === 'python') arr = this._traduzirPythonParaLinhasJs(arr);
            if (dialeto === 'power_automate') arr = this._traduzirPowerAutomateParaMarca(arr);
            if (dialeto === 'power_fx') {
                const PfxCls = (typeof self !== 'undefined' && self.JusGovMarcaFrontendPowerFx) || (typeof window !== 'undefined' && window.JusGovMarcaFrontendPowerFx) || null;
                if (PfxCls && typeof PfxCls.traduzirParaMarca === 'function') arr = PfxCls.traduzirParaMarca(arr).linhas;
            }
            if (dialeto === 'css' || dialeto === 'json' || dialeto === 'md') arr = this._traduzirAuxiliarWebParaMarca(arr, dialeto);
            if (dialeto === 'typescript' || dialeto === 'javascript_oo') {
                const AvCls = (typeof self !== 'undefined' && self.JusGovJsTsAvaliador) || (typeof window !== 'undefined' && window.JusGovJsTsAvaliador) || null;
                if (AvCls && typeof AvCls.removerAnotacoesTypeScript === 'function') {
                    arr = AvCls.removerAnotacoesTypeScript(arr.join('\n')).split(/\r?\n/);
                }
            }

            const saida = [];
            let profClasse = 0;
            for (let i = 0; i < arr.length; i++) {
                let ln = this.removerChavesSigilos(String(arr[i] || ''), true);
                const trim = ln.trim();
                if (!trim) { saida.push(''); continue; }
                if (dialeto === 'vbscript' && trim.startsWith("'")) { saida.push('// ' + trim.slice(1).trim()); continue; }
                if (trim.startsWith('//') || trim.startsWith('/*') || trim.startsWith('*')) { saida.push(ln); continue; }
                if (/^(?:#include\b|using\s+namespace\b|using\s+[A-Z]|package\s+|import\s+(?:java\.|javax\.|System\.))/.test(trim)) continue;
                /* ADR-058: Preserva declarações de classe OO para a AST Normalizada */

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
                    if (/^except$/i.test(trim)) { saida.push('} catch ($err) {'); continue; }
                    if (/^finally$/i.test(trim)) { saida.push('} finally {'); continue; }
                    const mForPas = trim.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+?)\s+do(?:\s+begin)?$/i);
                    if (mForPas) { saida.push(`for ($${mForPas[1]} of ${mForPas[2].trim()}) {`); continue; }
                    const mIfPas = trim.match(/^if\s+(.+?)\s+then(?:\s+begin)?$/i);
                    if (mIfPas) { saida.push(`if (${this._normalizarOperadoresLogicos(mIfPas[1], 'pascal')}) {`); continue; }
                    const mWhilePas = trim.match(/^while\s+(.+?)\s+do(?:\s+begin)?$/i);
                    if (mWhilePas) { saida.push(`while (${this._normalizarOperadoresLogicos(mWhilePas[1], 'pascal')}) {`); continue; }
                    ln = this._substituirForaDeStrings(ln, (seg) => seg
                        .replace(/\bSelf\./gi, '').replace(/\bResult\s*:=/gi, 'return ')
                        .replace(/\bFreeAndNil\s*\(([^)]+)\)/gi, '$1 = null')
                        .replace(/\bWriteLn\s*\(/gi, 'status(')
                        .replace(/:=/g, '=').replace(/<>/g, '!=')
                    );
                }

                if (dialeto === 'c') {
                    if (/^(?:#define\b|#ifndef\b|#endif\b|typedef\s+struct\b)/.test(trim)) continue;
                    ln = this._substituirForaDeStrings(ln, (seg) => seg
                        .replace(/\bprintf\s*\(/g, 'status(')
                        .replace(/\bstrcmp\s*\(([^,]+),\s*([^)]+)\)\s*==\s*0/g, '($1 === $2)')
                        .replace(/\bstrlen\s*\(([^)]+)\)/g, 'str.len($1)')
                        .replace(/\bNULL\b/g, 'null').replace(/->/g, '.')
                        .replace(/^\s*(?:const\s+)?(?:unsigned\s+)?(?:int|long|short|float|double|char\s*\*?|bool|void|size_t)\s+(?=[A-Za-z_]\w*\s*=)/, 'let ')
                    );
                }

                if (dialeto === 'cpp') {
                    const mForCpp = trim.match(/^for\s*\(\s*(?:const\s+)?(?:auto|std::string|string|int|double|var)\s*&?\s*(\w+)\s*:\s*(.+?)\s*\)\s*\{?$/);
                    if (mForCpp) { saida.push(`for (${mForCpp[1]} of ${mForCpp[2]}) {`); continue; }
                    const mCout = trim.match(/^std::cout\s*<<\s*(.+?)(?:\s*<<\s*std::endl)?\s*;?$/);
                    if (mCout) { saida.push(`status(${mCout[1].replace(/\s*<<\s*/g, ' + ')})`); continue; }
                    ln = this._substituirForaDeStrings(ln, (seg) => seg
                        .replace(/\bstd::/g, '').replace(/\bnullptr\b/g, 'null').replace(/->/g, '.')
                        .replace(/\.empty\s*\(\s*\)/g, '.length == 0')
                        .replace(/^\s*(?:const\s+)?(?:auto|int|double|float|bool|string|void|long|size_t)\s+(?=[A-Za-z_]\w*\s*=)/, 'let ')
                    );
                }

                if (dialeto === 'java') {
                    const mForJava = trim.match(/^for\s*\(\s*(?:final\s+)?[A-Za-z0-9_<>]+\s+(\w+)\s*:\s*(.+?)\s*\)\s*\{?$/);
                    if (mForJava) { saida.push(`for (${mForJava[1]} of ${mForJava[2]}) {`); continue; }
                    ln = this._substituirForaDeStrings(ln, (seg) => seg
                        .replace(/\bSystem\.out\.println\s*\(/g, 'status(').replace(/\bSystem\.out\.print\s*\(/g, 'status(')
                        .replace(/([A-Za-z0-9_$.]+)\.equals\s*\(([^)]+)\)/g, '($1 === $2)')
                        .replace(/^\s*(?:public|private|protected|static|final)\s+/g, '')
                        .replace(/^\s*(?:String|int|long|double|float|boolean|Boolean|Integer|Object|var|List<[^>]+>|Map<[^>]+>)\s+(?=[A-Za-z_]\w*\s*=)/, 'let ')
                    );
                }

                if (dialeto === 'csharp') {
                    const mForCs = trim.match(/^foreach\s*\(\s*(?:var|[A-Za-z0-9_<>?]+)\s+(\w+)\s+in\s+(.+?)\s*\)\s*\{?$/);
                    if (mForCs) { saida.push(`for (${mForCs[1]} of ${mForCs[2]}) {`); continue; }
                    ln = ln.replace(/\$"([^"]*)"/g, (_, inner) => '`' + inner.replace(/\{([^}]+)\}/g, '${$1}') + '`');
                    ln = this._substituirForaDeStrings(ln, (seg) => seg
                        .replace(/\bConsole\.WriteLine\s*\(/g, 'status(')
                        .replace(/\bstring\.IsNullOr(?:Empty|WhiteSpace)\s*\(([^)]+)\)/gi, 'isBlank($1)')
                        .replace(/^\s*(?:public|private|protected|internal|static|readonly|async\s+Task(?:<[^>]+>)?)\s+/g, '')
                        .replace(/^\s*(?:string|int|long|double|decimal|float|bool|object|dynamic|var|List<[^>]+>)\??\s+(?=[A-Za-z_]\w*\s*=)/, 'let ')
                    );
                }

                ln = this._substituirForaDeStrings(ln, (seg) => {
                    let t = seg;
                    if (dialeto === 'pascal' || dialeto === 'vbscript') t = this._normalizarOperadoresLogicos(t, dialeto);
                    t = t.replace(/\bawait\s+/g, '');
                    if (!/^\s*(?:const|let|var)\s*[\[{]/.test(t)) {
                        t = t.replace(/^\s*(?:const|let|var)\s+(?=[A-Za-z_$][\w$-]*\s*=)/, '');
                    }
                    /* ADR-021: Suporta $Variavel (remove $ preservando ${...}), @Objeto, #Janela e %Evento */
                    /* ADR-059: Preserva `this.` quando dentro de declaração de `class` OO; remove apenas fora de classes */
                    if (profClasse === 0) t = t.replace(/\bthis\./gi, '');
                    t = t.replace(/;\s*$/, '');
                    return t;
                });

                if (/^\s*(?:export\s+)?class\s+[A-Za-z_]\w*/.test(ln) && ln.includes('{')) {
                    profClasse += (ln.match(/\{/g) || []).length - (ln.match(/\}/g) || []).length;
                } else if (profClasse > 0) {
                    profClasse = Math.max(0, profClasse + (ln.match(/\{/g) || []).length - (ln.match(/\}/g) || []).length);
                }
                saida.push(ln);
            }
            return { dialeto, linhas: saida };
        }

        static _normalizarOperadoresLogicos(expr, dialeto) {
            return this._substituirForaDeStrings(expr, (seg) => {
                let t = seg.replace(/<>/g, '!=');
                if (dialeto === 'pascal' || dialeto === 'vbscript') {
                    t = t.replace(/\band\b/gi, '&&').replace(/\bor\b/gi, '||').replace(/\bnot\s+/gi, '!').replace(/(?<![<>!=])=(?!=)/g, '==');
                }
                return t;
            });
        }

        /**
         * ADR-050: Formatador oficial da pseudolinguagem Marca (em inglês, tipada, sigilos canônicos $Var/@Obj/#Win/%Evt).
         */
        static formatarBlocoParaMarca(codigoMarca, ctx = {}) {
            const linhas = this.removerChavesSigilos(String(codigoMarca || ''), true).split(/\r?\n/);
            const possuiClasseOo = /\bclass\s+[A-Za-z_]\w*/.test(String(codigoMarca || ''));
            const locais = ctx.variaveisLocais instanceof Set ? ctx.variaveisLocais : new Set();
            const namespacesOO = new Set([
                'web', 'tab', 'dialog', 'clipboard', 'global', 'subscreen', 'subtela',
                'table', 'regex', 'str', 'math', 'date', 'dom', 'net', 'ui', 'event',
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
                t = t.replace(/(?<![=!<>])==(?!=)/g, '===').replace(/(?<![!])!=(?!=)/g, '!==');
                /* ADR-023: `this.` é 100% opcional — dentro do próprio contexto não precisa poluir o código com `this.`;
                 * caminhos pontuados `abc.x.y(args)` ficam reservados para navegar outras páginas/contextos, janelas, objetos e variáveis. */
                if (!possuiClasseOo) t = t.replace(/\bthis\./gi, '');
                /* ADR-021: Sigilos canônicos de leitura e geração: @Objeto, $Variavel, #Janela, %Evento e funcao() */
                t = t.replace(/\bobj\.([A-Za-z_][A-Za-z0-9_\[\].ºª-]*)/gi, '@$1');
                t = t.replace(/\b([A-Za-z_][A-Za-z0-9_-]*)\b/g, (m, id, off, full) => {
                    if (ehControleOuPalavra.has(id) || namespacesOO.has(id)) return m;
                    const prevChar = off > 0 ? full[off - 1] : '';
                    const nextChar = full[off + id.length] || '';
                    /* Equalizacao ROOT-28/ROOT-29: preserva constantes &_ impedindo insercao indevida de $ (&$_) */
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
                    const mCham = t.match(/^(\s*(?:off\s+)?)(?:(\$?[A-Za-z_][\w$-]*)\s*=\s*)?((?:web|tab|window|dialog|clipboard|sync|aguardarElementos|aguardarAberturaJanela|aguardarCarregamentoPagina|wait|waitMs|aguardar|sleep|dom|net|ui|fsm)\b|[a-z][A-Za-z0-9_]*\()/i);
                    if (mCham && !/\bawait\s+/.test(t) && !/^\s*(?:if|while|do|for|switch|try|catch|return|code|status|isBlank|isEmpty|break|continue|throw)\b/i.test(t)) {
                        const prefixo = mCham[1] || '';
                        const atrib = mCham[2] ? `${mCham[2]} = ` : '';
                        const resto = t.slice(prefixo.length + (mCham[2] ? mCham[0].indexOf(mCham[3]) - prefixo.length : 0));
                        if (!/^\s*(?:status|isBlank|isEmpty|str|math|date|regex|fn|schema|signal\.get|signal\.set|signal\.create|stop|checkStop|web\.rect|web\.isVisible|web\.isObscured|web\.dataset|web\.setDataset|dom\.metaGet|dom\.metaSet|dom\.markSeen|dom\.isSeen|dom\.watchObject|dom\.refreshBindings|dom\.unwatchObject|dom\.unwatchAll)\b/i.test(resto)) {
                            t = `${prefixo}${atrib}await ${resto.trimStart()}`;
                        }
                    }
                }
                /* ADR-050: Canônico Marca em inglês preservando sigilos $Var em for/catch */
                t = t.replace(/\baguardarElementos\b/gi, 'waitForElements')
                    .replace(/\baguardarCarregamentoPagina\b/gi, 'waitForPageLoad')
                    .replace(/\baguardarAberturaJanela\b/gi, 'waitForWindow')
                    .replace(/\bestabilizacaoMs\s*=/gi, 'stabilizeMs=')
                    .replace(/\bapenasVisiveis\s*=/gi, 'visibleOnly=');
                t = t.replace(/\bcatch\s*\(\s*(?:this\.)?\$?([A-Za-z_][A-Za-z0-9_-]*)\s*\)/g, 'catch ($$$1)');
                t = t.replace(/\bfor\s*\(\s*(?:const\s+|let\s+|var\s+)?(?:this\.)?\$?([A-Za-z_][A-Za-z0-9_-]*)\s+(of|in)\b/g, 'for ($$$1 $2');
                return t;
            };

            let dentroBlocoCode = 0;
            return linhas.map((ln) => {
                const trim = ln.trim();
                if (!trim || trim.startsWith('//') || trim.startsWith('/*') || trim.startsWith('*')) return ln;
                if (/^code\s*\{$/i.test(trim)) { dentroBlocoCode = 1; return ln; }
                if (dentroBlocoCode > 0) {
                    dentroBlocoCode += (trim.match(/\{/g) || []).length - (trim.match(/\}/g) || []).length;
                    if (dentroBlocoCode < 0) dentroBlocoCode = 0;
                    return ln;
                }
                let codigo = ln, coment = '', aspa = null, esc = false;
                for (let k = 0; k < ln.length - 1; k++) {
                    const c = ln[k];
                    if (aspa) {
                        if (esc) { esc = false; continue; }
                        if (c === '\\') { esc = true; continue; }
                        if (c === aspa) aspa = null;
                        continue;
                    }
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
        static formatarBlocoParaJavaScriptOO(codigoMarca, ctx = {}) {
            return this.formatarBlocoParaMarca(codigoMarca, ctx);
        }
    }

    JusGovMarcaNormalizadorSintaxe.DIALETOS_SUPORTADOS = DIALETOS_SUPORTADOS;
    return JusGovMarcaNormalizadorSintaxe;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "normalizador_sintaxe";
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
            origem: "src/mod-automate/compiler/normalizador-sintaxe.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
