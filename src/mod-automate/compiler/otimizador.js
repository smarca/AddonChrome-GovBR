/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/otimizador.js
- Hash: bad5bf4cd1b423749948866e184430e4
- Sign: cf964d306c704ab709a85518d442ab209b1f24e013d65a7115480d1a61465d47
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/otimizador.js
 * - Classe Exportada: JusGovMarcaOtimizador (UMD/IIFE)
 * - Responsabilidade: Otimizador AOT multi-passe diretamente sobre a IR em Árvore / AST Normalizada
 *   (sem bytecode proprietário e sem SSA global):
 *   (1) Constant Folding (unário e binário), Constant Propagation em blocos, Boolean Branch Folding,
 *       Dead Code Elimination (DCE após terminadores) e Coalescing de esperas adjacentes;
 *   (2) ANF Parcial (A-Normal Form leve): eleva chamadas assíncronas/WIT de dentro de expressões
 *       compostas para temporários locais `$_anf_N` (slots O(1)), preservando curto-circuito
 *       (`&&`, `||`, `??`), melhorando o Step-Over na Camada 1 e isolando o cálculo puro (`isPureSync`);
 *   (3) SSA Parcial / Local + CSE Local: versiona variáveis locais dentro de segmentos puros de
 *       blocos básicos (sem tocar em variáveis DOM `$Var_*`, globais ou alvos reativos `:=`),
 *       eliminando subexpressões puras repetidas via `$_cse_N` antes do Modo 2 Híbrido V8.
 * - Referências: ADR-052, ADR-053, ADR-063, ARQ-64, ARQ-83, ARQ-98, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaOtimizador = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const FUNCOES_PURAS_SYNC = new Set([
        'isblank', 'isblankorerror', 'concat', 'concatenate', 'coalesce',
        'str.trim', 'str.upper', 'str.lower', 'str.len', 'str.split',
        'tonumber', 'tostring', 'math.abs', 'math.min', 'math.max', 'math.round', 'math.int'
    ]);

    function contarNos(no) {
        if (!no || typeof no !== 'object' || !no.tipoNo) return 0;
        let t = 1;
        Object.keys(no).forEach((k) => {
            if (k === 'loc' || k === 'tipoNo') return;
            const v = no[k];
            if (Array.isArray(v)) v.forEach((it) => { if (it && it.tipoNo) t += contarNos(it); else if (it && Array.isArray(it.corpo)) it.corpo.forEach((c) => { t += contarNos(c); }); });
            else if (v && typeof v === 'object' && v.tipoNo) t += contarNos(v);
        });
        return t;
    }

    function nomeChamado(no) {
        if (!no || typeof no !== 'object') return '';
        if (no.tipoNo === 'Identificador') return String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
        if (no.tipoNo === 'AcessoMembro') return `${nomeChamado(no.objeto)}.${no.propriedade}`;
        return '';
    }

    function ehWaitConstante(st) {
        if (!st || st.tipoNo !== 'Chamada') return null;
        const fn = nomeChamado(st.chamado).toLowerCase();
        if (!/^(?:wait|waitms|sleep)$/.test(fn)) return null;
        const a0 = Array.isArray(st.argumentos) ? st.argumentos[0] : null;
        if (a0 && a0.tipoNo === 'Literal' && typeof a0.valor === 'number') return a0.valor;
        return null;
    }

    function ehChamadaPuraSync(no) {
        if (!no || no.tipoNo !== 'Chamada') return false;
        const fn = nomeChamado(no.chamado).toLowerCase();
        return Boolean(fn && FUNCOES_PURAS_SYNC.has(fn));
    }

    function ehVariavelSeguraSsaLocal(nomeBruto, alvosReativos) {
        const s = String(nomeBruto || '').trim().replace(/^(?:\$\$_?|\$_?|&_)/, '');
        if (!s) return false;
        const low = s.toLowerCase();
        if (low.startsWith('var_') || low.startsWith('global.') || low.startsWith('page.') || low === 'this' || low === 'self') return false;
        if (alvosReativos && alvosReativos.has(low)) return false;
        return true;
    }

    function coletarAlvosReativos(no, setOut) {
        if (!no || typeof no !== 'object') return;
        if (no.tipoNo === 'FormulaReativa' && no.alvo) {
            setOut.add(String(no.alvo).replace(/^(?:\$\$_?|\$_?|&_)/, '').toLowerCase());
        }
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
                    relatorio: {
                        nosAntes: 0, nosDepois: 0, removidos: 0, foldings: 0,
                        propagacoes: 0, ramosDobrados: 0, esperasFundidas: 0,
                        anfElevacoes: 0, ssaVersoesLocais: 0, cseEliminadas: 0, passes: 0
                    }
                })
            });
        }

        /**
         * Passe ANF Parcial (ADR-063): eleva chamadas assíncronas/WIT aninhadas em expressões
         * compostas para temporários locais `$_anf_N` (slots O(1)), respeitando estritamente
         * ordem esquerda->direita e curto-circuito (`&&`, `||`, `??`), sem alterar condições de loop.
         */
        _aplicarAnfParcial(astRaiz, stats) {
            let seqAnf = 0;
            const criarTempAnf = (chamadaNo) => {
                const nm = `$_anf_${++seqAnf}`;
                stats.anfElevacoes++;
                const stmt = {
                    tipoNo: 'Atribuicao',
                    alvo: { tipoNo: 'Identificador', nome: nm, loc: chamadaNo.loc },
                    operador: '=',
                    valor: chamadaNo,
                    loc: chamadaNo.loc
                };
                const ref = { tipoNo: 'Identificador', nome: nm, loc: chamadaNo.loc };
                return { stmt, ref };
            };

            const elevarExpr = (no, preStmts, ehRaizAtribuicao = false) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                if (no.tipoNo === 'Literal' || no.tipoNo === 'Identificador' || no.tipoNo === 'ReferenciaThis') return no;

                if (no.tipoNo === 'Chamada') {
                    const argsNovos = (no.argumentos || []).map((a) => {
                        if (a && a.tipoNo === 'ArgumentoNomeado') {
                            return Object.assign({}, a, { valor: elevarExpr(a.valor, preStmts, false) });
                        }
                        return elevarExpr(a, preStmts, false);
                    });
                    const chamadaNorm = Object.assign({}, no, { argumentos: argsNovos });
                    if (!ehRaizAtribuicao && !ehChamadaPuraSync(chamadaNorm)) {
                        const tmp = criarTempAnf(chamadaNorm);
                        preStmts.push(tmp.stmt);
                        return tmp.ref;
                    }
                    return chamadaNorm;
                }
                if (no.tipoNo === 'ExpressaoUnaria') {
                    return Object.assign({}, no, { argumento: elevarExpr(no.argumento, preStmts, false) });
                }
                if (no.tipoNo === 'ExpressaoBinaria') {
                    const esq = elevarExpr(no.esquerda, preStmts, false);
                    /* Curto-circuito: jamais elevar o ramo direito de &&, || ou ?? */
                    const curtoCircuito = no.operador === '&&' || no.operador === '||' || no.operador === '??';
                    const dir = curtoCircuito ? no.direita : elevarExpr(no.direita, preStmts, false);
                    return Object.assign({}, no, { esquerda: esq, direita: dir });
                }
                if (no.tipoNo === 'AcessoMembro') {
                    return Object.assign({}, no, {
                        objeto: elevarExpr(no.objeto, preStmts, false),
                        propriedade: no.computado ? elevarExpr(no.propriedade, preStmts, false) : no.propriedade
                    });
                }
                return no;
            };

            const procLista = (lista) => {
                if (!Array.isArray(lista)) return [];
                const out = [];
                for (let i = 0; i < lista.length; i++) {
                    const st = lista[i];
                    if (!st || typeof st !== 'object' || !st.tipoNo) continue;
                    const pre = [];
                    const stNovo = procNo(st, pre);
                    if (pre.length > 0) out.push(...pre);
                    if (stNovo) out.push(stNovo);
                }
                return out;
            };

            const procNo = (no, preStmts) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                if (no.tipoNo === 'Programa' || no.tipoNo === 'Bloco') {
                    return Object.assign({}, no, { corpo: procLista(no.corpo) });
                }
                if (no.tipoNo === 'Atribuicao') {
                    const valorNovo = elevarExpr(no.valor, preStmts, true);
                    return Object.assign({}, no, { valor: valorNovo });
                }
                if (no.tipoNo === 'DeclaracaoVar') {
                    const iniNovo = no.inicializador ? elevarExpr(no.inicializador, preStmts, true) : null;
                    return Object.assign({}, no, { inicializador: iniNovo });
                }
                if (no.tipoNo === 'Retorno') {
                    const valRet = no.valor ? elevarExpr(no.valor, preStmts, false) : null;
                    return Object.assign({}, no, { valor: valRet });
                }
                if (no.tipoNo === 'Chamada') {
                    return elevarExpr(no, preStmts, true);
                }
                if (no.tipoNo === 'Se') {
                    const condNova = elevarExpr(no.condicao, preStmts, false);
                    const consNovo = procNo(no.consequente, []);
                    const altNovo = no.alternativo ? procNo(no.alternativo, []) : null;
                    return Object.assign({}, no, { condicao: condNova, consequente: consNovo, alternativo: altNovo });
                }
                if (no.tipoNo === 'Enquanto' || no.tipoNo === 'FazerEnquanto') {
                    /* Não eleva chamadas da condição para fora do laço (reavaliada a cada iteração) */
                    return Object.assign({}, no, { corpo: procNo(no.corpo, []) });
                }
                if (no.tipoNo === 'Para') {
                    const iterNovo = elevarExpr(no.iteravel, preStmts, false);
                    return Object.assign({}, no, { iteravel: iterNovo, corpo: procNo(no.corpo, []) });
                }
                if (no.tipoNo === 'Switch') {
                    const discNovo = elevarExpr(no.discriminante, preStmts, false);
                    return Object.assign({}, no, {
                        discriminante: discNovo,
                        casos: (no.casos || []).map((cs) => Object.assign({}, cs, { corpo: procLista(cs.corpo) }))
                    });
                }
                if (no.tipoNo === 'Tentar') {
                    return Object.assign({}, no, {
                        blocoTry: procNo(no.blocoTry, []),
                        blocoCatch: no.blocoCatch ? procNo(no.blocoCatch, []) : null,
                        blocoFinally: no.blocoFinally ? procNo(no.blocoFinally, []) : null
                    });
                }
                if (no.tipoNo === 'Retentar') {
                    return Object.assign({}, no, {
                        corpo: procNo(no.corpo, []),
                        blocoFalha: no.blocoFalha ? procNo(no.blocoFalha, []) : null
                    });
                }
                if (no.tipoNo === 'Paralelo') {
                    return Object.assign({}, no, { ramos: (no.ramos || []).map((r) => procNo(r, [])) });
                }
                if (no.tipoNo === 'ComTimeout' || no.tipoNo === 'ComLock' || no.tipoNo === 'Loop' || no.tipoNo === 'Escopo' || no.tipoNo === 'Spawn' || no.tipoNo === 'EventoOn') {
                    return Object.assign({}, no, { corpo: procNo(no.corpo, []) });
                }
                if (no.tipoNo === 'DeclaracaoClasse') {
                    return Object.assign({}, no, {
                        metodos: (no.metodos || []).map((m) => Object.assign({}, m, { corpo: procNo(m.corpo, []) }))
                    });
                }
                return no;
            };

            return procNo(astRaiz, []);
        }

        /**
         * Passe SSA Parcial / Local + CSE Local (ADR-063): versiona variáveis locais em segmentos
         * puros síncronos de blocos básicos (sem grafo global de dominância e sem tocar em DOM/Signals),
         * reutilizando resultados já atribuídos e extraindo subexpressões repetidas para `$_cse_N`.
         */
        _aplicarSsaLocalECse(astRaiz, stats, alvosReativos) {
            let seqCse = 0;

            const chaveExprSsa = (no, versoes) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return null;
                if (no.tipoNo === 'Literal') return `LIT:${no.tipoLiteral || typeof no.valor}:${JSON.stringify(no.valor)}`;
                if (no.tipoNo === 'Identificador') {
                    if (!ehVariavelSeguraSsaLocal(no.nome, alvosReativos)) return null;
                    const k = String(no.nome).replace(/^(?:\$\$_?|\$_?|&_)/, '').toLowerCase();
                    return `ID:${k}@${versoes.get(k) || 0}`;
                }
                if (no.tipoNo === 'ExpressaoUnaria') {
                    const a = chaveExprSsa(no.argumento, versoes);
                    return a ? `UN(${no.operador}|${a})` : null;
                }
                if (no.tipoNo === 'ExpressaoBinaria') {
                    if (no.operador === '&&' || no.operador === '||' || no.operador === '??') return null;
                    const e = chaveExprSsa(no.esquerda, versoes);
                    const d = chaveExprSsa(no.direita, versoes);
                    if (!e || !d) return null;
                    /* Normaliza apenas multiplicação (estritamente numérica e comutativa) */
                    if (no.operador === '*' && d < e) return `BIN(*|${d}|${e})`;
                    return `BIN(${no.operador}|${e}|${d})`;
                }
                if (no.tipoNo === 'Chamada' && ehChamadaPuraSync(no)) {
                    const fn = nomeChamado(no.chamado).toLowerCase();
                    const args = [];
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
                    if (ch) {
                        const reg = mapaCont.get(ch);
                        if (reg) reg.count++;
                        else mapaCont.set(ch, { count: 1, no, chave: ch });
                    }
                }
                if (no.tipoNo === 'ExpressaoBinaria') {
                    coletarSubexprsPuras(no.esquerda, versoes, mapaCont);
                    coletarSubexprsPuras(no.direita, versoes, mapaCont);
                } else if (no.tipoNo === 'ExpressaoUnaria') {
                    coletarSubexprsPuras(no.argumento, versoes, mapaCont);
                } else if (no.tipoNo === 'Chamada' && ehChamadaPuraSync(no)) {
                    (no.argumentos || []).forEach((a) => coletarSubexprsPuras(a, versoes, mapaCont));
                }
            };

            const ehInstrucaoPuraLocal = (st) => {
                if (!st || typeof st !== 'object') return false;
                if (st.tipoNo === 'Atribuicao' && st.alvo && st.alvo.tipoNo === 'Identificador') {
                    return chaveExprSsa(st.valor, new Map()) !== null;
                }
                if (st.tipoNo === 'DeclaracaoVar') {
                    return !st.inicializador || chaveExprSsa(st.inicializador, new Map()) !== null;
                }
                if (st.tipoNo === 'Retorno') {
                    return !st.valor || chaveExprSsa(st.valor, new Map()) !== null;
                }
                return false;
            };

            const otimSegmentoPuro = (seg) => {
                if (!Array.isArray(seg) || seg.length < 2) return seg;
                /* 1ª varredura: conta subexpressões puras com versões SSA locais */
                const verScan = new Map();
                const contagens = new Map();
                const atribuicoesDiretas = new Set();

                for (let i = 0; i < seg.length; i++) {
                    const st = seg[i];
                    if (st.tipoNo === 'Atribuicao' && st.alvo && st.alvo.tipoNo === 'Identificador') {
                        if (st.operador === '=') {
                            const chDir = ehCompostaElegivel(st.valor) ? chaveExprSsa(st.valor, verScan) : null;
                            if (chDir) atribuicoesDiretas.add(chDir);
                        }
                        coletarSubexprsPuras(st.valor, verScan, contagens);
                        const kAlvo = String(st.alvo.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '').toLowerCase();
                        verScan.set(kAlvo, (verScan.get(kAlvo) || 0) + 1);
                    } else if (st.tipoNo === 'DeclaracaoVar') {
                        if (st.inicializador) coletarSubexprsPuras(st.inicializador, verScan, contagens);
                        const kAlvo = String(st.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '').toLowerCase();
                        verScan.set(kAlvo, (verScan.get(kAlvo) || 0) + 1);
                    } else if (st.tipoNo === 'Retorno' && st.valor) {
                        coletarSubexprsPuras(st.valor, verScan, contagens);
                    }
                }

                /* Subexpressões repetidas (>=2) que não são já atribuídas diretamente a uma variável */
                const chavesParaExtrair = new Set();
                contagens.forEach((reg, ch) => {
                    if (reg.count >= 2 && !atribuicoesDiretas.has(ch)) chavesParaExtrair.add(ch);
                });

                /* 2ª varredura: substitui por variável já atribuída ou cria temporário `$_cse_N` */
                const versoes = new Map();
                const disponiveis = new Map();
                const out = [];

                const reescreverExpr = (no, preStmts) => {
                    if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                    if (ehCompostaElegivel(no)) {
                        const ch = chaveExprSsa(no, versoes);
                        if (ch && disponiveis.has(ch)) {
                            const varRef = disponiveis.get(ch);
                            stats.cseEliminadas++;
                            stats.removidos += Math.max(1, contarNos(no) - 1);
                            return { tipoNo: 'Identificador', nome: varRef, loc: no.loc };
                        }
                        if (ch && chavesParaExtrair.has(ch)) {
                            const nmCse = `$_cse_${++seqCse}`;
                            const subLimpa = reescreverFilhos(no, preStmts);
                            preStmts.push({
                                tipoNo: 'Atribuicao',
                                alvo: { tipoNo: 'Identificador', nome: nmCse, loc: no.loc },
                                operador: '=',
                                valor: subLimpa,
                                loc: no.loc
                            });
                            disponiveis.set(ch, nmCse);
                            stats.ssaVersoesLocais++;
                            return { tipoNo: 'Identificador', nome: nmCse, loc: no.loc };
                        }
                    }
                    return reescreverFilhos(no, preStmts);
                };

                const reescreverFilhos = (no, preStmts) => {
                    if (no.tipoNo === 'ExpressaoBinaria') {
                        return Object.assign({}, no, {
                            esquerda: reescreverExpr(no.esquerda, preStmts),
                            direita: reescreverExpr(no.direita, preStmts)
                        });
                    }
                    if (no.tipoNo === 'ExpressaoUnaria') {
                        return Object.assign({}, no, { argumento: reescreverExpr(no.argumento, preStmts) });
                    }
                    if (no.tipoNo === 'Chamada' && ehChamadaPuraSync(no)) {
                        return Object.assign({}, no, {
                            argumentos: (no.argumentos || []).map((a) => reescreverExpr(a, preStmts))
                        });
                    }
                    return no;
                };

                for (let i = 0; i < seg.length; i++) {
                    const st = seg[i];
                    const pre = [];
                    if (st.tipoNo === 'Atribuicao' && st.alvo && st.alvo.tipoNo === 'Identificador') {
                        const chAntes = (st.operador === '=' && ehCompostaElegivel(st.valor)) ? chaveExprSsa(st.valor, versoes) : null;
                        const valNovo = reescreverExpr(st.valor, pre);
                        if (pre.length > 0) out.push(...pre);
                        out.push(Object.assign({}, st, { valor: valNovo }));
                        const nmOrig = String(st.alvo.nome || '');
                        const kAlvo = nmOrig.replace(/^(?:\$\$_?|\$_?|&_)/, '').toLowerCase();
                        /* Só registra no mapa CSE se o valor não depender da própria variável sendo sobreescrita */
                        if (chAntes && !disponiveis.has(chAntes) && ehVariavelSeguraSsaLocal(nmOrig, alvosReativos) && !chAntes.includes(`ID:${kAlvo}@`)) {
                            disponiveis.set(chAntes, nmOrig.startsWith('$') ? nmOrig : ('$' + nmOrig));
                        }
                        versoes.set(kAlvo, (versoes.get(kAlvo) || 0) + 1);
                        stats.ssaVersoesLocais++;
                        /* Invalida chaves no mapa que apontavam para a variável que acabou de mudar */
                        disponiveis.forEach((vRef, chKey) => {
                            if (String(vRef).replace(/^(?:\$\$_?|\$_?|&_)/, '').toLowerCase() === kAlvo) disponiveis.delete(chKey);
                        });
                    } else if (st.tipoNo === 'DeclaracaoVar') {
                        const iniNovo = st.inicializador ? reescreverExpr(st.inicializador, pre) : null;
                        if (pre.length > 0) out.push(...pre);
                        out.push(Object.assign({}, st, { inicializador: iniNovo }));
                        const kAlvo = String(st.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '').toLowerCase();
                        versoes.set(kAlvo, (versoes.get(kAlvo) || 0) + 1);
                        stats.ssaVersoesLocais++;
                    } else if (st.tipoNo === 'Retorno') {
                        const valRet = st.valor ? reescreverExpr(st.valor, pre) : null;
                        if (pre.length > 0) out.push(...pre);
                        out.push(Object.assign({}, st, { valor: valRet }));
                    } else {
                        out.push(st);
                    }
                }
                return out;
            };

            const procListaSsa = (lista) => {
                if (!Array.isArray(lista)) return [];
                const out = [];
                let segPuro = [];
                const drenarSeg = () => {
                    if (segPuro.length === 0) return;
                    out.push(...otimSegmentoPuro(segPuro));
                    segPuro = [];
                };
                for (let i = 0; i < lista.length; i++) {
                    const st = lista[i];
                    if (ehInstrucaoPuraLocal(st)) {
                        segPuro.push(st);
                    } else {
                        drenarSeg();
                        out.push(procNoSsa(st));
                    }
                }
                drenarSeg();
                return out;
            };

            const procNoSsa = (no) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                if (no.tipoNo === 'Programa' || no.tipoNo === 'Bloco') return Object.assign({}, no, { corpo: procListaSsa(no.corpo) });
                if (no.tipoNo === 'Se') return Object.assign({}, no, { consequente: procNoSsa(no.consequente), alternativo: no.alternativo ? procNoSsa(no.alternativo) : null });
                if (no.tipoNo === 'Enquanto' || no.tipoNo === 'FazerEnquanto' || no.tipoNo === 'Para' || no.tipoNo === 'Loop' || no.tipoNo === 'ComLock' || no.tipoNo === 'ComTimeout' || no.tipoNo === 'Escopo' || no.tipoNo === 'Spawn' || no.tipoNo === 'EventoOn') {
                    return Object.assign({}, no, { corpo: procNoSsa(no.corpo) });
                }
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
                return {
                    ast: astEntrada,
                    relatorio: {
                        nosAntes: 0, nosDepois: 0, removidos: 0, foldings: 0,
                        propagacoes: 0, ramosDobrados: 0, esperasFundidas: 0,
                        anfElevacoes: 0, ssaVersoesLocais: 0, cseEliminadas: 0, passes: 0
                    }
                };
            }
            const nosAntes = contarNos(astEntrada);
            const stats = {
                foldings: 0, propagacoes: 0, ramosDobrados: 0, removidos: 0,
                esperasFundidas: 0, anfElevacoes: 0, ssaVersoesLocais: 0, cseEliminadas: 0, passes: 0
            };

            const alvosReativos = new Set();
            coletarAlvosReativos(astEntrada, alvosReativos);

            const otimExpr = (no, envConst) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                if (no.tipoNo === 'Identificador') {
                    const nm = String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '').toLowerCase();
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
                        let res = undefined;
                        if (no.operador === '!') res = !arg.valor;
                        else if (no.operador === '-' && typeof arg.valor === 'number') res = -arg.valor;
                        else if (no.operador === '+' && typeof arg.valor === 'number') res = +arg.valor;
                        if (res !== undefined) {
                            stats.foldings++; stats.removidos++;
                            return { tipoNo: 'Literal', valor: res, tipoLiteral: typeof res, loc: no.loc };
                        }
                    }
                    return Object.assign({}, no, { argumento: arg });
                }
                if (no.tipoNo === 'ExpressaoBinaria') {
                    const esq = otimExpr(no.esquerda, envConst);
                    const dir = otimExpr(no.direita, envConst);
                    if (esq && esq.tipoNo === 'Literal' && dir && dir.tipoNo === 'Literal') {
                        const a = esq.valor, b = dir.valor, op = no.operador;
                        let r = undefined;
                        if (typeof a === 'number' && typeof b === 'number') {
                            if (op === '+') r = a + b;
                            else if (op === '-') r = a - b;
                            else if (op === '*') r = a * b;
                            else if (op === '/' && b !== 0) r = a / b;
                            else if (op === '%' && b !== 0) r = a % b;
                            else if (op === '**') r = Math.pow(a, b);
                            else if (op === '===' || op === '==') r = a === b;
                            else if (op === '!==' || op === '!=') r = a !== b;
                            else if (op === '<') r = a < b;
                            else if (op === '<=') r = a <= b;
                            else if (op === '>') r = a > b;
                            else if (op === '>=') r = a >= b;
                        } else if (typeof a === 'string' && typeof b === 'string') {
                            if (op === '+') r = a + b;
                            else if (op === '-') r = b ? a.split(b).join('') : a;
                            else if (op === '===' || op === '==') r = a === b;
                            else if (op === '!==' || op === '!=') r = a !== b;
                        } else if (typeof a === 'boolean' && typeof b === 'boolean') {
                            if (op === '&&') r = a && b;
                            else if (op === '||') r = a || b;
                            else if (op === '===' || op === '==') r = a === b;
                            else if (op === '!==' || op === '!=') r = a !== b;
                        }
                        if (r !== undefined) {
                            stats.foldings++; stats.removidos += 2;
                            return { tipoNo: 'Literal', valor: r, tipoLiteral: typeof r, loc: no.loc };
                        }
                    }
                    return Object.assign({}, no, { esquerda: esq, direita: dir });
                }
                if (no.tipoNo === 'Chamada') {
                    return Object.assign({}, no, {
                        argumentos: (no.argumentos || []).map((a) => (a && a.tipoNo === 'ArgumentoNomeado')
                            ? Object.assign({}, a, { valor: otimExpr(a.valor, envConst) })
                            : otimExpr(a, envConst))
                    });
                }
                if (no.tipoNo === 'CadeiaFallback') {
                    return Object.assign({}, no, { ramos: (no.ramos || []).map((rm) => otimNo(rm, new Map())) });
                }
                if (no.tipoNo === 'AcessoMembro') {
                    return Object.assign({}, no, {
                        objeto: otimExpr(no.objeto, envConst),
                        propriedade: no.computado ? otimExpr(no.propriedade, envConst) : no.propriedade
                    });
                }
                /* ADR-100 / ARQ-126: Cobertura 49/49 de expressões no Otimizador (incluindo dobramento de ternário constante) */
                if (no.tipoNo === 'ExpressaoCondicional') {
                    const cnd = otimExpr(no.condicao, envConst);
                    const cons = otimExpr(no.consequente, envConst);
                    const alt = otimExpr(no.alternativo, envConst);
                    if (cnd && cnd.tipoNo === 'Literal' && typeof cnd.valor === 'boolean') {
                        stats.ramosDobrados++; stats.removidos++;
                        return cnd.valor ? cons : alt;
                    }
                    return Object.assign({}, no, { condicao: cnd, consequente: cons, alternativo: alt });
                }
                if (no.tipoNo === 'LiteralArray') {
                    return Object.assign({}, no, { elementos: (no.elementos || []).map((e) => otimExpr(e, envConst)) });
                }
                if (no.tipoNo === 'LiteralObjeto') {
                    return Object.assign({}, no, {
                        propriedades: (no.propriedades || []).map((pr) => (!pr || typeof pr !== 'object') ? pr : Object.assign({}, pr, {
                            chaveExpr: pr.chaveExpr ? otimExpr(pr.chaveExpr, envConst) : pr.chaveExpr,
                            valor: pr.valor ? otimExpr(pr.valor, envConst) : pr.valor,
                            argumento: pr.argumento ? otimExpr(pr.argumento, envConst) : pr.argumento
                        }))
                    });
                }
                if (no.tipoNo === 'TemplateString') {
                    return Object.assign({}, no, { expressoes: (no.expressoes || []).map((e) => otimExpr(e, envConst)) });
                }
                if (no.tipoNo === 'Esperar' || no.tipoNo === 'Espalhamento') {
                    return Object.assign({}, no, { argumento: otimExpr(no.argumento, envConst) });
                }
                if (no.tipoNo === 'NovaInstancia' || no.tipoNo === 'ChamadaWit') {
                    return Object.assign({}, no, {
                        argumentos: (no.argumentos || []).map((a) => (a && a.tipoNo === 'ArgumentoNomeado')
                            ? Object.assign({}, a, { valor: otimExpr(a.valor, envConst) })
                            : otimExpr(a, envConst))
                    });
                }
                if (no.tipoNo === 'ExpressaoFuncao') {
                    return Object.assign({}, no, { corpo: otimNo(no.corpo, new Map()) });
                }
                if (no.tipoNo === 'ReferenciaSuper') return no;
                return no;
            };

            const otimLista = (lista) => {
                if (!Array.isArray(lista)) return [];
                const env = new Map();
                const out = [];
                let encerrou = false;
                for (let i = 0; i < lista.length; i++) {
                    const st = lista[i];
                    if (!st || typeof st !== 'object') continue;
                    if (encerrou) { stats.removidos += contarNos(st); continue; }
                    if (st.tipoNo === 'InstrucaoDesabilitada') { continue; }

                    const stOtim = otimNo(st, env);
                    if (!stOtim) continue;

                    const msAt = ehWaitConstante(stOtim);
                    const msAnt = out.length > 0 ? ehWaitConstante(out[out.length - 1]) : null;
                    if (msAt !== null && msAnt !== null) {
                        const ult = out[out.length - 1];
                        out[out.length - 1] = Object.assign({}, ult, {
                            argumentos: [{ tipoNo: 'Literal', valor: msAnt + msAt, tipoLiteral: 'number', loc: ult.loc }]
                        });
                        stats.esperasFundidas++;
                        stats.removidos++;
                        continue;
                    }

                    if (stOtim.tipoNo === 'Atribuicao' && stOtim.operador === '=' && stOtim.alvo && stOtim.alvo.tipoNo === 'Identificador') {
                        const kNm = String(stOtim.alvo.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '').toLowerCase();
                        if (stOtim.valor && stOtim.valor.tipoNo === 'Literal' && ['number', 'string', 'boolean'].includes(stOtim.valor.tipoLiteral) && !alvosReativos.has(kNm)) {
                            env.set(kNm, stOtim.valor);
                        } else {
                            env.delete(kNm);
                        }
                    } else if (stOtim.tipoNo === 'Atribuicao' && stOtim.alvo && stOtim.alvo.tipoNo === 'Identificador') {
                        env.delete(String(stOtim.alvo.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '').toLowerCase());
                    } else if (['Chamada', 'ChamadaWit', 'BlocoCodigo', 'Se', 'Enquanto', 'FazerEnquanto', 'Para', 'ParaClassico', 'Loop', 'Switch', 'Tentar', 'Retentar', 'Paralelo', 'ComTimeout', 'ComLock', 'Escopo', 'Spawn', 'EventoOn', 'EfeitoReativo'].includes(stOtim.tipoNo)) {
                        env.clear();
                    }

                    if (stOtim.tipoNo === 'Bloco' && stOtim._inlinedByFold && Array.isArray(stOtim.corpo)) {
                        out.push(...stOtim.corpo);
                    } else {
                        out.push(stOtim);
                    }

                    if (stOtim.tipoNo === 'Retorno' || (stOtim.tipoNo === 'FluxoControle' && ['break', 'continue', 'throw', 'exit', 'stop'].includes(stOtim.comando))) {
                        encerrou = true;
                    }
                }
                return out;
            };

            const otimNo = (no, envConst) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                if (no.tipoNo === 'Programa' || no.tipoNo === 'Bloco') return Object.assign({}, no, { corpo: otimLista(no.corpo) });
                if (no.tipoNo === 'Atribuicao') return Object.assign({}, no, { valor: otimExpr(no.valor, envConst) });
                if (no.tipoNo === 'DeclaracaoVar') return Object.assign({}, no, { inicializador: otimExpr(no.inicializador, envConst) });
                if (no.tipoNo === 'FormulaReativa') return Object.assign({}, no, { expressao: otimExpr(no.expressao, null) });
                if (no.tipoNo === 'Retorno') return Object.assign({}, no, { valor: otimExpr(no.valor, envConst) });
                if (no.tipoNo === 'Se') {
                    const cond = otimExpr(no.condicao, envConst);
                    const cons = otimNo(no.consequente, new Map());
                    const alt = no.alternativo ? otimNo(no.alternativo, new Map()) : null;
                    if (cond && cond.tipoNo === 'Literal' && typeof cond.valor === 'boolean') {
                        stats.ramosDobrados++; stats.removidos++;
                        const escolhido = cond.valor ? cons : alt;
                        if (!escolhido) return null;
                        return Object.assign({}, escolhido, { _inlinedByFold: escolhido.tipoNo === 'Bloco' });
                    }
                    return Object.assign({}, no, { condicao: cond, consequente: cons, alternativo: alt });
                }
                if (no.tipoNo === 'Enquanto' || no.tipoNo === 'FazerEnquanto') return Object.assign({}, no, { condicao: otimExpr(no.condicao, null), corpo: otimNo(no.corpo, new Map()) });
                if (no.tipoNo === 'Para') return Object.assign({}, no, { iteravel: otimExpr(no.iteravel, envConst), corpo: otimNo(no.corpo, new Map()) });
                if (no.tipoNo === 'ComTimeout') return Object.assign({}, no, { ms: otimExpr(no.ms, envConst), corpo: otimNo(no.corpo, new Map()) });
                if (['Loop', 'ComLock', 'Escopo', 'Spawn', 'EventoOn'].includes(no.tipoNo)) return Object.assign({}, no, { corpo: otimNo(no.corpo, new Map()) });
                if (no.tipoNo === 'Switch') return Object.assign({}, no, { discriminante: otimExpr(no.discriminante, envConst), casos: (no.casos || []).map((cs) => Object.assign({}, cs, { teste: otimExpr(cs.teste, null), corpo: otimLista(cs.corpo) })) });
                if (no.tipoNo === 'Tentar') return Object.assign({}, no, { blocoTry: otimNo(no.blocoTry, new Map()), blocoCatch: no.blocoCatch ? otimNo(no.blocoCatch, new Map()) : null, blocoFinally: no.blocoFinally ? otimNo(no.blocoFinally, new Map()) : null });
                if (no.tipoNo === 'Retentar') return Object.assign({}, no, { corpo: otimNo(no.corpo, new Map()), blocoFalha: no.blocoFalha ? otimNo(no.blocoFalha, new Map()) : null });
                if (no.tipoNo === 'Paralelo') return Object.assign({}, no, { ramos: (no.ramos || []).map((r) => otimNo(r, new Map())) });
                if (no.tipoNo === 'ParaClassico') {
                    return Object.assign({}, no, {
                        inicializador: no.inicializador ? otimNo(no.inicializador, new Map()) : null,
                        condicao: no.condicao ? otimExpr(no.condicao, null) : null,
                        atualizacao: no.atualizacao ? otimNo(no.atualizacao, new Map()) : null,
                        corpo: otimNo(no.corpo, new Map())
                    });
                }
                if (no.tipoNo === 'SinalDecl') return Object.assign({}, no, { valorInicial: no.valorInicial ? otimExpr(no.valorInicial, envConst) : null });
                if (no.tipoNo === 'EfeitoReativo') return Object.assign({}, no, { corpo: otimNo(no.corpo, new Map()) });
                if (no.tipoNo === 'DeclaracaoClasse') return Object.assign({}, no, { metodos: (no.metodos || []).map((m) => otimNo(m, new Map())) });
                if (no.tipoNo === 'MetodoClasse' || no.tipoNo === 'DeclaracaoFuncao') return Object.assign({}, no, { corpo: otimNo(no.corpo, new Map()) });
                if (no.tipoNo === 'ExportacaoModulo' || no.tipoNo === 'ExportacaoPadrao') return Object.assign({}, no, { declaracao: no.declaracao ? otimNo(no.declaracao, envConst) : null });
                if (no.tipoNo === 'ImportacaoModulo' || no.tipoNo === 'BlocoCodigo') return no;
                return otimExpr(no, envConst);
            };

            let atual = astEntrada;

            /* Etapa 1: ANF Parcial (eleva chamadas assíncronas/WIT de expressões compostas) */
            if (opcoes.anfParcial !== false) {
                atual = this._aplicarAnfParcial(atual, stats);
            }

            /* Etapa 2: Passes AOT clássicos (Folding, Propagation, Branch Folding, DCE, Wait Coalescing) */
            for (let p = 0; p < 2; p++) {
                const antesP = stats.foldings + stats.propagacoes + stats.ramosDobrados + stats.removidos + stats.esperasFundidas;
                stats.passes++;
                atual = otimNo(atual, new Map());
                const depoisP = stats.foldings + stats.propagacoes + stats.ramosDobrados + stats.removidos + stats.esperasFundidas;
                if (depoisP === antesP) break;
            }

            /* Etapa 3: SSA Parcial / Local + CSE Local em segmentos puros síncronos */
            if (opcoes.ssaLocalCse !== false) {
                atual = this._aplicarSsaLocalECse(atual, stats, alvosReativos);
            }

            const nosDepois = contarNos(atual);
            return { ast: atual, relatorio: Object.assign({ nosAntes, nosDepois }, stats) };
        }
    }

    return JusGovMarcaOtimizador;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "otimizador";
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
            origem: "src/mod-automate/compiler/otimizador.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
