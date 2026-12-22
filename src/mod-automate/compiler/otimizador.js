/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/otimizador.js
- Hash: 13a8f70854538fd5009f4d9e07267573
- Sign: 2c9e7dbfa2e611709bccc39276f5e8e471918360f8f393104b5ee5e0bd53f33d
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/otimizador.js
 * - Classe Exportada: JusGovMarcaOtimizador (UMD/IIFE)
 * - Responsabilidade: Otimizador AOT multi-passe diretamente sobre a AST/IR Normalizada:
 *   (1) ANF Parcial respeitando curto-circuito e funções puras ROOT-40;
 *   (2) Constant Folding, Constant Propagation (Atribuicao + DeclaracaoVar), Branch Folding,
 *       DCE e Wait Coalescing (incl. flow.wait);
 *   (3) SSA Local + CSE Local em segmentos puros síncronos (sem mutar DOM, globais ou reativos).
 * - Referências: ADR-052, ADR-053, ADR-063, ADR-198, ADR-207, ROOT-22, ROOT-40, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaOtimizador = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const FUNCOES_PURAS_SYNC = new Set([
        'text.concat', 'text.contains', 'text.startswith', 'text.endswith', 'text.trim', 'text.upper', 'text.lower',
        'text.len', 'text.split', 'text.join', 'text.replace', 'text.left', 'text.right', 'text.slice', 'text.indexof',
        'type.isblank', 'type.isblankorerror', 'type.isempty', 'type.tonumber', 'type.toint', 'type.tostring', 'type.toboolean',
        'logic.coalesce', 'logic.all', 'logic.any', 'logic.none', 'logic.xor', 'logic.between', 'logic.in',
        'list.slice', 'list.merge', 'list.compact', 'list.unique', 'list.flatten', 'list.zip', 'obj.has', 'obj.keys', 'obj.values', 'obj.entries', 'obj.attrs', 'obj.methods', 'obj.members', 'obj.parents', 'obj.children', 'obj.inspect', 'reflect.attrs', 'reflect.methods', 'reflect.members', 'reflect.parents', 'reflect.children', 'reflect.inspect',
        'math.add', 'math.sum', 'math.sub', 'math.mul', 'math.div', 'math.mod', 'math.avg', 'math.abs', 'math.min', 'math.max', 'math.round', 'math.floor', 'math.ceil', 'math.trunc', 'math.int', 'math.clamp',
        'regex.parse', 'regex.test', 'regex.replace',
        'str.trim', 'str.upper', 'str.lower', 'str.len', 'str.split', 'isblank', 'isblankorerror', 'concat', 'coalesce', 'tonumber', 'tostring'
    ]);

    const _limparSig = (nm) => String(nm || '').trim().replace(/^(?:\$\$__?|\$__?|&_)/, '');

    function contarNos(no) {
        if (!no || typeof no !== 'object' || !no.tipoNo) return 0;
        let t = 1;
        Object.keys(no).forEach((k) => {
            if (k === 'loc' || k === 'tipoNo') return;
            const v = no[k];
            if (k === 'comprehension' && v && typeof v === 'object') { t += contarNos(v.iteravel) + contarNos(v.filtro) + contarNos(v.expr) + contarNos(v.chaveExpr) + contarNos(v.valor); }
            else if (Array.isArray(v)) v.forEach((it) => { if (it && it.tipoNo) t += contarNos(it); else if (it && Array.isArray(it.corpo)) { t += contarNos(it.teste) + contarNos(it.guarda); if (Array.isArray(it.testes)) it.testes.forEach((nt) => { t += contarNos(nt); }); it.corpo.forEach((c) => { t += contarNos(c); }); } });
            else if (v && typeof v === 'object' && v.tipoNo) t += contarNos(v);
        });
        return t;
    }

    function nomeChamado(no) {
        if (!no || typeof no !== 'object') return '';
        if (no.tipoNo === 'Identificador') return _limparSig(no.nome);
        if (no.tipoNo === 'AcessoMembro') return `${nomeChamado(no.objeto)}.${no.propriedade}`;
        return '';
    }

    function ehWaitConstante(st) {
        if (!st || st.tipoNo !== 'Chamada') return null;
        const fn = nomeChamado(st.chamado).toLowerCase();
        if (!/^(?:flow\.wait|wait|waitms|sleep)$/.test(fn)) return null;
        const a0 = Array.isArray(st.argumentos) ? st.argumentos[0] : null;
        return (a0 && a0.tipoNo === 'Literal' && typeof a0.valor === 'number' && a0.valor >= 0) ? a0.valor : null;
    }

    function ehChamadaPuraSync(no) {
        if (!no || no.tipoNo !== 'Chamada') return false;
        const fn = nomeChamado(no.chamado).toLowerCase();
        return Boolean(fn && FUNCOES_PURAS_SYNC.has(fn));
    }

    /* ADR-231: Verifica se uma expressão é estritamente livre de efeitos colaterais para propagação constante segura */
    function ehExprSemEfeito(no) {
        if (!no || typeof no !== 'object' || !no.tipoNo) return true;
        const t = no.tipoNo;
        if (t === 'Literal' || t === 'Identificador' || t === 'ReferenciaThis' || t === 'ExpressaoFuncao') return true;
        if (t === 'ExpressaoUnaria') return no.operador !== '++' && no.operador !== '--' && ehExprSemEfeito(no.argumento);
        if (t === 'ExpressaoBinaria') return no.operador !== '->' && no.operador !== '|>' && no.operador !== '|' && ehExprSemEfeito(no.esquerda) && ehExprSemEfeito(no.direita) && (!no.passo || ehExprSemEfeito(no.passo));
        if (t === 'ExpressaoCondicional') return ehExprSemEfeito(no.condicao) && ehExprSemEfeito(no.consequente) && ehExprSemEfeito(no.alternativo);
        if (t === 'TemplateString') return (no.expressoes || []).every(ehExprSemEfeito);
        if (t === 'Espalhamento') return ehExprSemEfeito(no.argumento);
        if (t === 'AcessoMembro') return ehExprSemEfeito(no.objeto) && (!no.computado || ehExprSemEfeito(no.propriedade));
        if (t === 'LiteralArray') return !no.comprehension && (no.elementos || []).every(ehExprSemEfeito);
        if (t === 'LiteralObjeto') return !no.comprehension && (no.propriedades || []).every((pr) => pr && (pr.espalhamento ? ehExprSemEfeito(pr.argumento) : ((!pr.chaveExpr || ehExprSemEfeito(pr.chaveExpr)) && ehExprSemEfeito(pr.valor))));
        if (t === 'Chamada') return ehChamadaPuraSync(no) && (no.argumentos || []).every((a) => ehExprSemEfeito(a && a.tipoNo === 'ArgumentoNomeado' ? a.valor : a));
        return false;
    }

    function ehVariavelSeguraSsaLocal(nomeBruto, alvosReativos) {
        const s = _limparSig(nomeBruto);
        if (!s) return false;
        const low = s.toLowerCase();
        if (low.startsWith('var_') || low.startsWith('global.') || low.startsWith('page.') || low === 'this' || low === 'self') return false;
        if (alvosReativos && alvosReativos.has(low)) return false;
        return true;
    }

    function coletarAlvosReativos(no, setOut) {
        if (!no || typeof no !== 'object') return;
        if (no.tipoNo === 'FormulaReativa' && no.alvo) setOut.add(_limparSig(no.alvo).toLowerCase());
        Object.keys(no).forEach((k) => {
            if (k === 'loc' || k === 'tipoNo') return;
            const v = no[k];
            if (Array.isArray(v)) v.forEach((it) => { if (it && typeof it === 'object') coletarAlvosReativos(it, setOut); });
            else if (v && typeof v === 'object') coletarAlvosReativos(v, setOut);
        });
    }

    class JusGovMarcaOtimizador {
        static get NULL_OBJECT() {
            return Object.freeze({
                otimizarAst: (ast) => ({
                    ast,
                    relatorio: { nosAntes: 0, nosDepois: 0, removidos: 0, foldings: 0, propagacoes: 0, ramosDobrados: 0, esperasFundidas: 0, anfElevacoes: 0, ssaVersoesLocais: 0, cseEliminadas: 0, passes: 0 }
                })
            });
        }

        _aplicarAnfParcial(astRaiz, stats) {
            let seqAnf = 0;
            const criarTempAnf = (chamadaNo) => {
                const nm = `$__anf_${++seqAnf}`;
                stats.anfElevacoes++;
                return {
                    stmt: { tipoNo: 'Atribuicao', alvo: { tipoNo: 'Identificador', nome: nm, loc: chamadaNo.loc }, operador: '=', valor: chamadaNo, loc: chamadaNo.loc },
                    ref: { tipoNo: 'Identificador', nome: nm, loc: chamadaNo.loc }
                };
            };

            const elevarExpr = (no, preStmts, ehRaizAtribuicao = false) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                if (no.tipoNo === 'Literal' || no.tipoNo === 'Identificador' || no.tipoNo === 'ReferenciaThis') return no;
                if (no.tipoNo === 'Chamada') {
                    const argsNovos = (no.argumentos || []).map((a) => (a && a.tipoNo === 'ArgumentoNomeado') ? Object.assign({}, a, { valor: elevarExpr(a.valor, preStmts, false) }) : elevarExpr(a, preStmts, false));
                    const chamadaNorm = Object.assign({}, no, { argumentos: argsNovos });
                    if (!ehRaizAtribuicao && !ehChamadaPuraSync(chamadaNorm)) {
                        const tmp = criarTempAnf(chamadaNorm);
                        preStmts.push(tmp.stmt);
                        return tmp.ref;
                    }
                    return chamadaNorm;
                }
                if (no.tipoNo === 'ExpressaoUnaria') return Object.assign({}, no, { argumento: elevarExpr(no.argumento, preStmts, false) });
                if (no.tipoNo === 'ExpressaoBinaria') {
                    const esq = elevarExpr(no.esquerda, preStmts, false);
                    const curto = ['&&', '||', '??', '?:', '|>', '|', '->'].includes(no.operador);
                    return Object.assign({}, no, { esquerda: esq, direita: curto ? no.direita : elevarExpr(no.direita, preStmts, false) });
                }
                if (no.tipoNo === 'AcessoMembro') return Object.assign({}, no, { objeto: elevarExpr(no.objeto, preStmts, false), propriedade: no.computado ? elevarExpr(no.propriedade, preStmts, false) : no.propriedade });
                return no;
            };

            const procLista = (lista) => {
                if (!Array.isArray(lista)) return [];
                const out = [];
                for (let i = 0; i < lista.length; i++) {
                    const st = lista[i];
                    if (!st || typeof st !== 'object' || !st.tipoNo) continue;
                    const pre = [], stNovo = procNo(st, pre);
                    if (pre.length > 0) out.push(...pre);
                    if (stNovo) out.push(stNovo);
                }
                return out;
            };

            const procNo = (no, preStmts) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                if (no.tipoNo === 'Programa' || no.tipoNo === 'Bloco') return Object.assign({}, no, { corpo: procLista(no.corpo) });
                if (no.tipoNo === 'Atribuicao') return Object.assign({}, no, { valor: elevarExpr(no.valor, preStmts, true) });
                if (no.tipoNo === 'DeclaracaoVar') return Object.assign({}, no, { inicializador: no.inicializador ? elevarExpr(no.inicializador, preStmts, true) : null });
                if (no.tipoNo === 'Retorno') return Object.assign({}, no, { valor: no.valor ? elevarExpr(no.valor, preStmts, false) : null });
                if (no.tipoNo === 'Chamada') return elevarExpr(no, preStmts, true);
                if (no.tipoNo === 'Se') return Object.assign({}, no, { condicao: elevarExpr(no.condicao, preStmts, false), consequente: procNo(no.consequente, []), alternativo: no.alternativo ? procNo(no.alternativo, []) : null });
                if (no.tipoNo === 'Enquanto' || no.tipoNo === 'FazerEnquanto' || no.tipoNo === 'ParaClassico') return Object.assign({}, no, { corpo: procNo(no.corpo, []) });
                if (no.tipoNo === 'Para') return Object.assign({}, no, { iteravel: elevarExpr(no.iteravel, preStmts, false), corpo: procNo(no.corpo, []) });
                if (no.tipoNo === 'Switch') return Object.assign({}, no, { discriminante: elevarExpr(no.discriminante, preStmts, false), casos: (no.casos || []).map((cs) => Object.assign({}, cs, { corpo: procLista(cs.corpo) })) });
                if (no.tipoNo === 'Tentar') return Object.assign({}, no, { blocoTry: procNo(no.blocoTry, []), blocoCatch: no.blocoCatch ? procNo(no.blocoCatch, []) : null, blocoFinally: no.blocoFinally ? procNo(no.blocoFinally, []) : null });
                if (no.tipoNo === 'Retentar') return Object.assign({}, no, { corpo: procNo(no.corpo, []), blocoFalha: no.blocoFalha ? procNo(no.blocoFalha, []) : null });
                if (no.tipoNo === 'Paralelo') return Object.assign({}, no, { ramos: (no.ramos || []).map((r) => procNo(r, [])) });
                if (['ComTimeout', 'ComLock', 'Loop', 'Escopo', 'Spawn', 'EventoOn', 'DeclaracaoFuncao', 'ExpressaoFuncao', 'MetodoClasse'].includes(no.tipoNo)) return Object.assign({}, no, { corpo: procNo(no.corpo, []) });
                if (no.tipoNo === 'DeclaracaoClasse') return Object.assign({}, no, { metodos: (no.metodos || []).map((m) => Object.assign({}, m, { corpo: procNo(m.corpo, []) })) });
                return no;
            };
            return procNo(astRaiz, []);
        }

        _aplicarSsaLocalECse(astRaiz, stats, alvosReativos) {
            let seqCse = 0;
            const chaveExprSsa = (no, versoes) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return null;
                if (no.tipoNo === 'Literal') return `LIT:${no.tipoLiteral || typeof no.valor}:${JSON.stringify(no.valor)}`;
                if (no.tipoNo === 'Identificador') {
                    if (!ehVariavelSeguraSsaLocal(no.nome, alvosReativos)) return null;
                    const k = _limparSig(no.nome).toLowerCase();
                    return `ID:${k}@${versoes.get(k) || 0}`;
                }
                if (no.tipoNo === 'ExpressaoUnaria') { if (no.operador === '++' || no.operador === '--') return null; const a = chaveExprSsa(no.argumento, versoes); return a ? `UN(${no.operador}|${a})` : null; }
                if (no.tipoNo === 'ExpressaoBinaria') {
                    if (['&&', '||', '??', '?:', '|>', '|', '->'].includes(no.operador)) return null;
                    const e = chaveExprSsa(no.esquerda, versoes), d = chaveExprSsa(no.direita, versoes);
                    if (!e || !d) return null;
                    if (no.operador === '*' && d < e) return `BIN(*|${d}|${e})`;
                    return `BIN(${no.operador}|${e}|${d})`;
                }
                if (no.tipoNo === 'Chamada' && ehChamadaPuraSync(no)) {
                    const fn = nomeChamado(no.chamado).toLowerCase(), args = [];
                    for (let i = 0; i < (no.argumentos || []).length; i++) {
                        const a = no.argumentos[i];
                        if (a && a.tipoNo === 'ArgumentoNomeado') return null;
                        const ka = chaveExprSsa(a, versoes);
                        if (!ka) return null;
                        args.push(ka);
                    }
                    return `CALL(${fn}|${args.join(',')})`;
                }
                return null;
            };

            const ehCompostaElegivel = (no) => Boolean(no && (no.tipoNo === 'ExpressaoBinaria' || no.tipoNo === 'ExpressaoUnaria' || (no.tipoNo === 'Chamada' && ehChamadaPuraSync(no))));
            const coletarSubexprsPuras = (no, versoes, mapaCont) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return;
                if (ehCompostaElegivel(no)) {
                    const ch = chaveExprSsa(no, versoes);
                    if (ch) { const reg = mapaCont.get(ch); if (reg) reg.count++; else mapaCont.set(ch, { count: 1, no, chave: ch }); }
                }
                if (no.tipoNo === 'ExpressaoBinaria') { coletarSubexprsPuras(no.esquerda, versoes, mapaCont); coletarSubexprsPuras(no.direita, versoes, mapaCont); }
                else if (no.tipoNo === 'ExpressaoUnaria') coletarSubexprsPuras(no.argumento, versoes, mapaCont);
                else if (no.tipoNo === 'Chamada' && ehChamadaPuraSync(no)) (no.argumentos || []).forEach((a) => coletarSubexprsPuras(a, versoes, mapaCont));
            };

            const ehInstrucaoPuraLocal = (st) => {
                if (!st || typeof st !== 'object') return false;
                if (st.tipoNo === 'Atribuicao' && !st.padrao && st.alvo && st.alvo.tipoNo === 'Identificador') return chaveExprSsa(st.valor, new Map()) !== null;
                if (st.tipoNo === 'DeclaracaoVar' && !st.padrao) return !st.inicializador || chaveExprSsa(st.inicializador, new Map()) !== null;
                if (st.tipoNo === 'Retorno') return !st.valor || chaveExprSsa(st.valor, new Map()) !== null;
                return false;
            };

            const otimSegmentoPuro = (seg) => {
                if (!Array.isArray(seg) || seg.length < 2) return seg;
                const verScan = new Map(), contagens = new Map(), atribuicoesDiretas = new Set();
                for (let i = 0; i < seg.length; i++) {
                    const st = seg[i];
                    if (st.tipoNo === 'Atribuicao' && st.alvo && st.alvo.tipoNo === 'Identificador') {
                        if (st.operador === '=') { const chDir = ehCompostaElegivel(st.valor) ? chaveExprSsa(st.valor, verScan) : null; if (chDir) atribuicoesDiretas.add(chDir); }
                        coletarSubexprsPuras(st.valor, verScan, contagens);
                        const kAlvo = _limparSig(st.alvo.nome).toLowerCase();
                        verScan.set(kAlvo, (verScan.get(kAlvo) || 0) + 1);
                    } else if (st.tipoNo === 'DeclaracaoVar') {
                        if (st.inicializador) coletarSubexprsPuras(st.inicializador, verScan, contagens);
                        const kAlvo = _limparSig(st.nome).toLowerCase();
                        verScan.set(kAlvo, (verScan.get(kAlvo) || 0) + 1);
                    } else if (st.tipoNo === 'Retorno' && st.valor) coletarSubexprsPuras(st.valor, verScan, contagens);
                }

                const chavesParaExtrair = new Set();
                contagens.forEach((reg, ch) => { if (reg.count >= 2 && !atribuicoesDiretas.has(ch)) chavesParaExtrair.add(ch); });
                const versoes = new Map(), disponiveis = new Map(), out = [];

                const reescreverFilhos = (no, preStmts) => {
                    if (no.tipoNo === 'ExpressaoBinaria') return Object.assign({}, no, { esquerda: reescreverExpr(no.esquerda, preStmts), direita: reescreverExpr(no.direita, preStmts) });
                    if (no.tipoNo === 'ExpressaoUnaria') return Object.assign({}, no, { argumento: reescreverExpr(no.argumento, preStmts) });
                    if (no.tipoNo === 'Chamada' && ehChamadaPuraSync(no)) return Object.assign({}, no, { argumentos: (no.argumentos || []).map((a) => reescreverExpr(a, preStmts)) });
                    return no;
                };
                const reescreverExpr = (no, preStmts) => {
                    if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                    if (ehCompostaElegivel(no)) {
                        const ch = chaveExprSsa(no, versoes);
                        if (ch && disponiveis.has(ch)) { stats.cseEliminadas++; stats.removidos += Math.max(1, contarNos(no) - 1); return { tipoNo: 'Identificador', nome: disponiveis.get(ch), loc: no.loc }; }
                        if (ch && chavesParaExtrair.has(ch)) {
                            const nmCse = `$__cse_${++seqCse}`, subLimpa = reescreverFilhos(no, preStmts);
                            preStmts.push({ tipoNo: 'Atribuicao', alvo: { tipoNo: 'Identificador', nome: nmCse, loc: no.loc }, operador: '=', valor: subLimpa, loc: no.loc });
                            disponiveis.set(ch, nmCse); stats.ssaVersoesLocais++;
                            return { tipoNo: 'Identificador', nome: nmCse, loc: no.loc };
                        }
                    }
                    return reescreverFilhos(no, preStmts);
                };

                for (let i = 0; i < seg.length; i++) {
                    const st = seg[i], pre = [];
                    if (st.tipoNo === 'Atribuicao' && st.alvo && st.alvo.tipoNo === 'Identificador') {
                        const chAntes = (st.operador === '=' && ehCompostaElegivel(st.valor)) ? chaveExprSsa(st.valor, versoes) : null;
                        const valNovo = reescreverExpr(st.valor, pre);
                        if (pre.length > 0) out.push(...pre);
                        out.push(Object.assign({}, st, { valor: valNovo }));
                        const nmOrig = String(st.alvo.nome || ''), kAlvo = _limparSig(nmOrig).toLowerCase();
                        if (chAntes && !disponiveis.has(chAntes) && ehVariavelSeguraSsaLocal(nmOrig, alvosReativos) && !chAntes.includes(`ID:${kAlvo}@`)) {
                            disponiveis.set(chAntes, nmOrig.startsWith('$') ? nmOrig : ('$' + nmOrig));
                        }
                        versoes.set(kAlvo, (versoes.get(kAlvo) || 0) + 1); stats.ssaVersoesLocais++;
                        disponiveis.forEach((vRef, chKey) => { if (_limparSig(vRef).toLowerCase() === kAlvo) disponiveis.delete(chKey); });
                    } else if (st.tipoNo === 'DeclaracaoVar') {
                        const iniNovo = st.inicializador ? reescreverExpr(st.inicializador, pre) : null;
                        if (pre.length > 0) out.push(...pre);
                        out.push(Object.assign({}, st, { inicializador: iniNovo }));
                        const kAlvo = _limparSig(st.nome).toLowerCase();
                        versoes.set(kAlvo, (versoes.get(kAlvo) || 0) + 1); stats.ssaVersoesLocais++;
                        disponiveis.forEach((vRef, chKey) => { if (_limparSig(vRef).toLowerCase() === kAlvo) disponiveis.delete(chKey); });
                    } else if (st.tipoNo === 'Retorno') {
                        const valRet = st.valor ? reescreverExpr(st.valor, pre) : null;
                        if (pre.length > 0) out.push(...pre);
                        out.push(Object.assign({}, st, { valor: valRet }));
                    } else out.push(st);
                }
                return out;
            };

            const procListaSsa = (lista) => {
                if (!Array.isArray(lista)) return [];
                const out = []; let segPuro = [];
                const drenar = () => { if (segPuro.length === 0) return; out.push(...otimSegmentoPuro(segPuro)); segPuro = []; };
                for (let i = 0; i < lista.length; i++) {
                    const st = lista[i];
                    if (ehInstrucaoPuraLocal(st)) segPuro.push(st);
                    else { drenar(); out.push(procNoSsa(st)); }
                }
                drenar();
                return out;
            };

            const procNoSsa = (no) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                if (no.tipoNo === 'Programa' || no.tipoNo === 'Bloco') return Object.assign({}, no, { corpo: procListaSsa(no.corpo) });
                if (no.tipoNo === 'Se') return Object.assign({}, no, { consequente: procNoSsa(no.consequente), alternativo: no.alternativo ? procNoSsa(no.alternativo) : null });
                if (['Enquanto', 'FazerEnquanto', 'Para', 'ParaClassico', 'Loop', 'ComLock', 'ComTimeout', 'Escopo', 'Spawn', 'EventoOn', 'DeclaracaoFuncao', 'ExpressaoFuncao', 'MetodoClasse'].includes(no.tipoNo)) return Object.assign({}, no, { corpo: procNoSsa(no.corpo) });
                if (no.tipoNo === 'Switch') return Object.assign({}, no, { casos: (no.casos || []).map((cs) => Object.assign({}, cs, { corpo: procListaSsa(cs.corpo) })) });
                if (no.tipoNo === 'Tentar') return Object.assign({}, no, { blocoTry: procNoSsa(no.blocoTry), blocoCatch: no.blocoCatch ? procNoSsa(no.blocoCatch) : null, blocoFinally: no.blocoFinally ? procNoSsa(no.blocoFinally) : null });
                if (no.tipoNo === 'Retentar') return Object.assign({}, no, { corpo: procNoSsa(no.corpo), blocoFalha: no.blocoFalha ? procNoSsa(no.blocoFalha) : null });
                if (no.tipoNo === 'Paralelo') return Object.assign({}, no, { ramos: (no.ramos || []).map((r) => procNoSsa(r)) });
                if (no.tipoNo === 'DeclaracaoClasse') return Object.assign({}, no, { metodos: (no.metodos || []).map((m) => Object.assign({}, m, { corpo: procNoSsa(m.corpo) })) });
                return no;
            };
            return procNoSsa(astRaiz);
        }

        otimizarAst(astEntrada, opcoes = {}) {
            if (!astEntrada || typeof astEntrada !== 'object') {
                return { ast: astEntrada, relatorio: { nosAntes: 0, nosDepois: 0, removidos: 0, foldings: 0, propagacoes: 0, ramosDobrados: 0, esperasFundidas: 0, anfElevacoes: 0, ssaVersoesLocais: 0, cseEliminadas: 0, passes: 0 } };
            }
            const nosAntes = contarNos(astEntrada);
            const stats = { foldings: 0, propagacoes: 0, ramosDobrados: 0, removidos: 0, esperasFundidas: 0, anfElevacoes: 0, ssaVersoesLocais: 0, cseEliminadas: 0, passes: 0 };
            const alvosReativos = new Set();
            coletarAlvosReativos(astEntrada, alvosReativos);

            const otimExpr = (no, envConst) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                if (no.tipoNo === 'Identificador') {
                    const nm = _limparSig(no.nome).toLowerCase();
                    if (envConst && envConst.has(nm)) {
                        const lit = envConst.get(nm);
                        stats.propagacoes++;
                        return { tipoNo: 'Literal', valor: lit.valor, tipoLiteral: lit.tipoLiteral, loc: no.loc };
                    }
                    return no;
                }
                if (no.tipoNo === 'ExpressaoUnaria') {
                    const arg = otimExpr(no.argumento, envConst);
                    if (arg && arg.tipoNo === 'Literal') {
                        let res;
                        if (no.operador === '!' || no.operador === 'not') res = !arg.valor;
                        else if (no.operador === '-' && typeof arg.valor === 'number') res = -arg.valor;
                        else if (no.operador === '+' && typeof arg.valor === 'number') res = +arg.valor;
                        else if (no.operador === '~' && typeof arg.valor === 'number') res = ~arg.valor;
                        if (res !== undefined) { stats.foldings++; stats.removidos++; return { tipoNo: 'Literal', valor: res, tipoLiteral: typeof res, loc: no.loc }; }
                    }
                    return Object.assign({}, no, { argumento: arg });
                }
                if (no.tipoNo === 'ExpressaoBinaria') {
                    const esq = otimExpr(no.esquerda, envConst), dir = otimExpr(no.direita, envConst);
                    const passoOtim = no.passo ? otimExpr(no.passo, envConst) : no.passo;
                    if (esq && esq.tipoNo === 'Literal' && dir && dir.tipoNo === 'Literal') {
                        const a = esq.valor, b = dir.valor, op = no.operador; let r;
                        if (op === '??') r = (a !== null && a !== undefined) ? a : b;
                        else if (op === '?:') r = a ? a : b;
                        else if (op === '&') r = String(a ?? '') + String(b ?? '');
                        else if (typeof a === 'number' && typeof b === 'number') {
                            if (op === '+') r = a + b; else if (op === '-') r = a - b; else if (op === '*') r = a * b;
                            else if (op === '/' && b !== 0) r = a / b; else if (op === 'div' && b !== 0) r = Math.trunc(a / b);
                            else if ((op === '%' || op === 'mod') && b !== 0) r = a % b; else if (op === '**') r = Math.pow(a, b);
                            else if (op === '===' || op === '==') r = a === b; else if (op === '!==' || op === '!=') r = a !== b;
                            else if (op === '<') r = a < b; else if (op === '<=') r = a <= b; else if (op === '>') r = a > b; else if (op === '>=') r = a >= b;
                        } else if (typeof a === 'string' && typeof b === 'string') {
                            if (op === '+') r = a + b; else if (op === '-') r = b ? a.split(b).join('') : a;
                            else if (op === '===' || op === '==') r = a === b; else if (op === '!==' || op === '!=') r = a !== b;
                            else if (op === '$=') r = a.toLowerCase().endsWith(b.toLowerCase());
                            else if (op === '^=') r = a.toLowerCase().startsWith(b.toLowerCase());
                            else if (op === '~=') r = a.toLowerCase().includes(b.toLowerCase());
                        } else if (typeof a === 'boolean' && typeof b === 'boolean') {
                            if (op === '&&') r = a && b; else if (op === '||') r = a || b; else if (op === 'xor') r = a !== b;
                            else if (op === '===' || op === '==') r = a === b; else if (op === '!==' || op === '!=') r = a !== b;
                        }
                        if (r !== undefined) { stats.foldings++; stats.removidos += 2; return { tipoNo: 'Literal', valor: r, tipoLiteral: r === null ? 'null' : typeof r, loc: no.loc }; }
                    }
                    return Object.assign({}, no, { esquerda: esq, direita: dir, passo: passoOtim });
                }
                if (no.tipoNo === 'Chamada' || no.tipoNo === 'NovaInstancia' || no.tipoNo === 'ChamadaWit') {
                    const chOtim = (no.chamado && no.chamado.tipoNo !== 'Identificador') ? otimExpr(no.chamado, envConst) : no.chamado;
                    return Object.assign({}, no, { chamado: chOtim, argumentos: (no.argumentos || []).map((a) => (a && a.tipoNo === 'ArgumentoNomeado') ? Object.assign({}, a, { valor: otimExpr(a.valor, envConst) }) : otimExpr(a, envConst)) });
                }
                if (no.tipoNo === 'CadeiaFallback') return Object.assign({}, no, { ramos: (no.ramos || []).map((rm) => otimNo(rm, new Map())) });
                if (no.tipoNo === 'AcessoMembro') return Object.assign({}, no, { objeto: otimExpr(no.objeto, envConst), propriedade: no.computado ? otimExpr(no.propriedade, envConst) : no.propriedade });
                if (no.tipoNo === 'ExpressaoCondicional') {
                    const cnd = otimExpr(no.condicao, envConst), cons = otimExpr(no.consequente, envConst), alt = otimExpr(no.alternativo, envConst);
                    if (cnd && cnd.tipoNo === 'Literal' && typeof cnd.valor === 'boolean') { stats.ramosDobrados++; stats.removidos++; return cnd.valor ? cons : alt; }
                    return Object.assign({}, no, { condicao: cnd, consequente: cons, alternativo: alt });
                }
                if (no.tipoNo === 'LiteralArray') {
                    if (no.comprehension) {
                        const cp = no.comprehension;
                        return Object.assign({}, no, { comprehension: Object.assign({}, cp, { iteravel: otimExpr(cp.iteravel, envConst), filtro: cp.filtro ? otimExpr(cp.filtro, null) : null, expr: otimExpr(cp.expr, null) }) });
                    }
                    return Object.assign({}, no, { elementos: (no.elementos || []).map((e) => otimExpr(e, envConst)) });
                }
                if (no.tipoNo === 'LiteralObjeto') {
                    if (no.comprehension) {
                        const cpO = no.comprehension;
                        return Object.assign({}, no, { comprehension: Object.assign({}, cpO, { iteravel: otimExpr(cpO.iteravel, envConst), filtro: cpO.filtro ? otimExpr(cpO.filtro, null) : null, chaveExpr: otimExpr(cpO.chaveExpr, null), valor: otimExpr(cpO.valor, null) }) });
                    }
                    return Object.assign({}, no, { propriedades: (no.propriedades || []).map((pr) => (!pr || typeof pr !== 'object') ? pr : Object.assign({}, pr, { chaveExpr: pr.chaveExpr ? otimExpr(pr.chaveExpr, envConst) : pr.chaveExpr, valor: pr.valor ? otimExpr(pr.valor, envConst) : pr.valor, argumento: pr.argumento ? otimExpr(pr.argumento, envConst) : pr.argumento })) });
                }
                if (no.tipoNo === 'TemplateString') return Object.assign({}, no, { expressoes: (no.expressoes || []).map((e) => otimExpr(e, envConst)) });
                if (no.tipoNo === 'Esperar' || no.tipoNo === 'Espalhamento') return Object.assign({}, no, { argumento: otimExpr(no.argumento, envConst) });
                if (no.tipoNo === 'Switch') return Object.assign({}, no, { discriminante: otimExpr(no.discriminante, envConst), casos: (no.casos || []).map((cs) => Object.assign({}, cs, { teste: otimExpr(cs.teste, null), testes: Array.isArray(cs.testes) ? cs.testes.map((t) => otimExpr(t, null)) : cs.testes, guarda: cs.guarda ? otimExpr(cs.guarda, null) : cs.guarda, corpo: otimLista(cs.corpo) })) });
                if (no.tipoNo === 'ExpressaoFuncao') return Object.assign({}, no, { corpo: otimNo(no.corpo, new Map()) });
                return no;
            };

            const otimLista = (lista) => {
                if (!Array.isArray(lista)) return [];
                const env = new Map(), out = [];
                let encerrou = false;
                for (let i = 0; i < lista.length; i++) {
                    const st = lista[i];
                    if (!st || typeof st !== 'object') continue;
                    if (encerrou) { stats.removidos += contarNos(st); continue; }
                    if (st.tipoNo === 'InstrucaoDesabilitada') continue;

                    const stOtim = otimNo(st, env);
                    if (!stOtim) continue;

                    const msAt = ehWaitConstante(stOtim), msAnt = out.length > 0 ? ehWaitConstante(out[out.length - 1]) : null;
                    if (msAt !== null && msAnt !== null) {
                        const ult = out[out.length - 1];
                        out[out.length - 1] = Object.assign({}, ult, { argumentos: [{ tipoNo: 'Literal', valor: msAnt + msAt, tipoLiteral: 'number', loc: ult.loc }] });
                        stats.esperasFundidas++; stats.removidos++;
                        continue;
                    }

                    if (stOtim.tipoNo === 'Atribuicao' && stOtim.operador === '=' && stOtim.alvo && stOtim.alvo.tipoNo === 'Identificador') {
                        /* ADR-231: Se RHS tem possível efeito colateral (ex.: função do usuário mutando outer var), invalida env antes! */
                        if (!ehExprSemEfeito(stOtim.valor)) env.clear();
                        const kNm = _limparSig(stOtim.alvo.nome).toLowerCase();
                        if (stOtim.valor && stOtim.valor.tipoNo === 'Literal' && ['number', 'string', 'boolean'].includes(stOtim.valor.tipoLiteral) && !alvosReativos.has(kNm)) env.set(kNm, stOtim.valor);
                        else env.delete(kNm);
                    } else if (stOtim.tipoNo === 'Atribuicao' && (stOtim.padrao || !stOtim.alvo || stOtim.alvo.tipoNo !== 'Identificador')) {
                        env.clear();
                    } else if (stOtim.tipoNo === 'Atribuicao' && stOtim.alvo && stOtim.alvo.tipoNo === 'Identificador') {
                        if (!ehExprSemEfeito(stOtim.valor)) env.clear();
                        env.delete(_limparSig(stOtim.alvo.nome).toLowerCase());
                    } else if (stOtim.tipoNo === 'ExpressaoUnaria' && (stOtim.operador === '++' || stOtim.operador === '--')) {
                        if (stOtim.argumento && stOtim.argumento.tipoNo === 'Identificador' && stOtim.argumento.nome) env.delete(_limparSig(stOtim.argumento.nome).toLowerCase());
                        else env.clear();
                    } else if (stOtim.tipoNo === 'DeclaracaoVar' && stOtim.padrao) {
                        env.clear();
                    } else if (stOtim.tipoNo === 'DeclaracaoVar' && stOtim.nome) {
                        if (stOtim.inicializador && !ehExprSemEfeito(stOtim.inicializador)) env.clear();
                        const kDec = _limparSig(stOtim.nome).toLowerCase();
                        if (stOtim.inicializador && stOtim.inicializador.tipoNo === 'Literal' && ['number', 'string', 'boolean'].includes(stOtim.inicializador.tipoLiteral) && !alvosReativos.has(kDec)) env.set(kDec, stOtim.inicializador);
                        else env.delete(kDec);
                    } else if (stOtim.tipoNo === 'FluxoControle' && ['unset', 'delete', 'defer'].includes(stOtim.comando)) {
                        env.clear();
                    } else if (!ehExprSemEfeito(stOtim) || ['Bloco', 'Chamada', 'ChamadaWit', 'BlocoCodigo', 'Se', 'Enquanto', 'FazerEnquanto', 'Para', 'ParaClassico', 'Loop', 'Switch', 'Tentar', 'Retentar', 'Paralelo', 'ComTimeout', 'ComLock', 'Escopo', 'Spawn', 'EventoOn', 'EfeitoReativo'].includes(stOtim.tipoNo)) {
                        env.clear();
                    }

                    if (stOtim.tipoNo === 'Bloco' && stOtim._inlinedByFold && Array.isArray(stOtim.corpo)) out.push(...stOtim.corpo);
                    else out.push(stOtim);

                    if (stOtim.tipoNo === 'Retorno' || (stOtim.tipoNo === 'FluxoControle' && ['break', 'continue', 'throw', 'exit', 'stop'].includes(stOtim.comando))) encerrou = true;
                }
                return out;
            };

            const otimNo = (no, envConst) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                if (no.tipoNo === 'Programa' || no.tipoNo === 'Bloco') return Object.assign({}, no, { corpo: otimLista(no.corpo) });
                if (no.tipoNo === 'Atribuicao') {
                    const otimAlvoMembro = (al) => (!al || al.tipoNo !== 'AcessoMembro') ? al : Object.assign({}, al, { objeto: otimAlvoMembro(al.objeto), propriedade: al.computado ? otimExpr(al.propriedade, envConst) : al.propriedade });
                    return Object.assign({}, no, { alvo: (no.alvo && no.alvo.tipoNo === 'AcessoMembro') ? otimAlvoMembro(no.alvo) : no.alvo, valor: otimExpr(no.valor, envConst) });
                }
                if (no.tipoNo === 'DeclaracaoVar') return Object.assign({}, no, { inicializador: otimExpr(no.inicializador, envConst) });
                if (no.tipoNo === 'FormulaReativa') return Object.assign({}, no, { expressao: otimExpr(no.expressao, null) });
                if (no.tipoNo === 'Retorno') return Object.assign({}, no, { valor: otimExpr(no.valor, envConst) });
                if (no.tipoNo === 'Se') {
                    const cond = otimExpr(no.condicao, envConst), cons = otimNo(no.consequente, new Map()), alt = no.alternativo ? otimNo(no.alternativo, new Map()) : null;
                    if (cond && cond.tipoNo === 'Literal' && typeof cond.valor === 'boolean') {
                        stats.ramosDobrados++; stats.removidos++;
                        const esc = cond.valor ? cons : alt;
                        return esc ? Object.assign({}, esc, { _inlinedByFold: esc.tipoNo === 'Bloco' }) : null;
                    }
                    return Object.assign({}, no, { condicao: cond, consequente: cons, alternativo: alt });
                }
                if (no.tipoNo === 'Enquanto' || no.tipoNo === 'FazerEnquanto') return Object.assign({}, no, { condicao: otimExpr(no.condicao, null), maxIteracoes: no.maxIteracoes ? otimExpr(no.maxIteracoes, envConst) : no.maxIteracoes, corpo: otimNo(no.corpo, new Map()) });
                if (no.tipoNo === 'Para') return Object.assign({}, no, { iteravel: otimExpr(no.iteravel, envConst), maxIteracoes: no.maxIteracoes ? otimExpr(no.maxIteracoes, envConst) : no.maxIteracoes, corpo: otimNo(no.corpo, new Map()) });
                if (no.tipoNo === 'ComTimeout') return Object.assign({}, no, { ms: otimExpr(no.ms, envConst), corpo: otimNo(no.corpo, new Map()) });
                if (['Loop', 'ComLock', 'Escopo', 'Spawn', 'EventoOn', 'EfeitoReativo', 'MetodoClasse', 'DeclaracaoFuncao'].includes(no.tipoNo)) return Object.assign({}, no, { corpo: otimNo(no.corpo, new Map()) });
                if (no.tipoNo === 'Switch') return Object.assign({}, no, { discriminante: otimExpr(no.discriminante, envConst), casos: (no.casos || []).map((cs) => Object.assign({}, cs, { teste: otimExpr(cs.teste, null), testes: Array.isArray(cs.testes) ? cs.testes.map((t) => otimExpr(t, null)) : cs.testes, guarda: cs.guarda ? otimExpr(cs.guarda, null) : cs.guarda, corpo: otimLista(cs.corpo) })) });
                if (no.tipoNo === 'Tentar') return Object.assign({}, no, { blocoTry: otimNo(no.blocoTry, new Map()), blocoCatch: no.blocoCatch ? otimNo(no.blocoCatch, new Map()) : null, blocoFinally: no.blocoFinally ? otimNo(no.blocoFinally, new Map()) : null });
                if (no.tipoNo === 'Retentar') return Object.assign({}, no, { corpo: otimNo(no.corpo, new Map()), blocoFalha: no.blocoFalha ? otimNo(no.blocoFalha, new Map()) : null });
                if (no.tipoNo === 'Paralelo') return Object.assign({}, no, { ramos: (no.ramos || []).map((r) => otimNo(r, new Map())) });
                if (no.tipoNo === 'ParaClassico') return Object.assign({}, no, { inicializador: no.inicializador ? otimNo(no.inicializador, new Map()) : null, condicao: no.condicao ? otimExpr(no.condicao, null) : null, atualizacao: no.atualizacao ? otimNo(no.atualizacao, new Map()) : null, maxIteracoes: no.maxIteracoes ? otimExpr(no.maxIteracoes, envConst) : no.maxIteracoes, corpo: otimNo(no.corpo, new Map()) });
                if (no.tipoNo === 'SinalDecl') return Object.assign({}, no, { valorInicial: no.valorInicial ? otimExpr(no.valorInicial, envConst) : null });
                if (no.tipoNo === 'DeclaracaoClasse') return Object.assign({}, no, { metodos: (no.metodos || []).map((m) => otimNo(m, new Map())) });
                if (no.tipoNo === 'ExportacaoModulo' || no.tipoNo === 'ExportacaoPadrao') return Object.assign({}, no, { declaracao: no.declaracao ? otimNo(no.declaracao, envConst) : null });
                if (no.tipoNo === 'ImportacaoModulo' || no.tipoNo === 'BlocoCodigo') return no;
                return otimExpr(no, envConst);
            };

            let atual = astEntrada;
            if (opcoes.anfParcial !== false) atual = this._aplicarAnfParcial(atual, stats);
            for (let p = 0; p < 2; p++) {
                const antesP = stats.foldings + stats.propagacoes + stats.ramosDobrados + stats.removidos + stats.esperasFundidas;
                stats.passes++;
                atual = otimNo(atual, new Map());
                const depoisP = stats.foldings + stats.propagacoes + stats.ramosDobrados + stats.removidos + stats.esperasFundidas;
                if (depoisP === antesP) break;
            }
            if (opcoes.ssaLocalCse !== false) atual = this._aplicarSsaLocalECse(atual, stats, alvosReativos);
            return { ast: atual, relatorio: Object.assign({ nosAntes, nosDepois: contarNos(atual) }, stats) };
        }
    }

    return JusGovMarcaOtimizador;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'otimizador';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/otimizador.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
