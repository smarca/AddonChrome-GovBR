/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/analisador-cfg-ssa.js
- Hash: 00fad685f71a39c3c5760e35cf64f7ee
- Sign: 3a4b0362a77dac38a68f862c65c48fc033951bce303dd86899a9b361d9f25f69
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/analisador-cfg-ssa.js
 * - Classe Exportada: JusGovMarcaAnalisadorCfgSsa (UMD/IIFE)
 * - Responsabilidade: Construção formal de CFG (Blocos Básicos), SSA (phi) O(N), DFG + Grafo Reativo
 *   e Call Graph direto sobre a IR/AST Normalizada com limpeza uniforme de sigilos duplos ROOT-29.
 * - Referências: ADR-040, ADR-052, ADR-053, ADR-101, ADR-208, ARQ-83, ROOT-22, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaAnalisadorCfgSsa = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const _limparSigCfg = (nm) => String(nm || '').replace(/^(?:\$\$__?|\$__?|&_)/, '');

    function achatarAlvo(no) {
        if (!no || typeof no !== 'object') return '';
        if (no.tipoNo === 'Identificador') return _limparSigCfg(no.nome);
        if (no.tipoNo === 'AcessoMembro') return `${achatarAlvo(no.objeto)}.${no.propriedade}`;
        return '';
    }

    function extrairLeituras(no, setOut) {
        if (!no || typeof no !== 'object') return;
        if (no.tipoNo === 'Literal' || no.tipoNo === 'ReferenciaThis' || no.tipoNo === 'ReferenciaSuper') return;
        if (no.tipoNo === 'BlocoCodigo') {
            const codB = String(no.codigo || ''), rxVarB = /(?:\$\$_|\$__?|&_)[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_-]*/g;
            let mb;
            while ((mb = rxVarB.exec(codB)) !== null) setOut.add(_limparSigCfg(mb[0]));
            return;
        }
        if (no.tipoNo === 'ExpressaoBinaria') { extrairLeituras(no.esquerda, setOut); extrairLeituras(no.direita, setOut); if (no.passo) extrairLeituras(no.passo, setOut); return; }
        if (no.tipoNo === 'ExpressaoUnaria' || no.tipoNo === 'Esperar' || no.tipoNo === 'Espalhamento') { extrairLeituras(no.argumento || no.expressao, setOut); return; }
        if (no.tipoNo === 'ExpressaoCondicional') { extrairLeituras(no.teste || no.condicao, setOut); extrairLeituras(no.consequente, setOut); extrairLeituras(no.alternativo, setOut); return; }
        if (no.tipoNo === 'ArgumentoNomeado') { extrairLeituras(no.valor, setOut); return; }
        if (no.tipoNo === 'LiteralArray') {
            if (no.comprehension) { extrairLeituras(no.comprehension.iteravel, setOut); if (no.comprehension.filtro) extrairLeituras(no.comprehension.filtro, setOut); extrairLeituras(no.comprehension.expr, setOut); return; }
            (no.elementos || []).forEach((el) => extrairLeituras(el, setOut)); return;
        }
        if (no.tipoNo === 'LiteralObjeto') { if (no.comprehension) { extrairLeituras(no.comprehension.iteravel, setOut); if (no.comprehension.filtro) extrairLeituras(no.comprehension.filtro, setOut); extrairLeituras(no.comprehension.chaveExpr, setOut); extrairLeituras(no.comprehension.valor, setOut); return; } (no.propriedades || []).forEach((pr) => { if (!pr) return; if (pr.espalhamento) extrairLeituras(pr.argumento, setOut); else { if (pr.chaveExpr) extrairLeituras(pr.chaveExpr, setOut); extrairLeituras(pr.valor, setOut); } }); return; }
        if (no.tipoNo === 'TemplateString') { (no.expressoes || no.partes || []).forEach((pt) => extrairLeituras(pt, setOut)); return; }
        if (no.tipoNo === 'ExportacaoModulo' || no.tipoNo === 'ExportacaoPadrao') { extrairLeituras(no.declaracao || no.valor || no.expressao, setOut); return; }
        if (no.tipoNo === 'Identificador') {
            const nm = _limparSigCfg(no.nome);
            if (nm && !nm.startsWith('@') && !nm.startsWith('#') && !nm.startsWith('%')) setOut.add(nm);
            return;
        }
        Object.keys(no).forEach((k) => {
            if (['loc', 'tipoNo', 'noId', 'profundidade', 'especializacao', 'slotLocal', 'metadados'].includes(k)) return;
            const v = no[k];
            if (Array.isArray(v)) v.forEach((it) => { if (it && it.tipoNo) extrairLeituras(it, setOut); });
            else if (v && typeof v === 'object' && v.tipoNo) extrairLeituras(v, setOut);
        });
    }

    const NULL_CFG_SSA = Object.freeze({
        construirCfg: () => ({ blocos: [], arestas: [], totalBlocos: 0, totalArestas: 0 }),
        construirSsaEDfg: () => ({ versoesPorVar: {}, phis: [], totalPhis: 0, totalVariaveis: 0, dfg: [], dfgEventos: [], ssa: [], grafoReativo: [] }),
        extrairCallGraph: () => ({ nos: [], arestas: [], totalNos: 0, totalArestas: 0 }),
        extrairCallGraphAst: () => ({ nos: [], arestas: [], totalNos: 0, totalArestas: 0 }),
        resumirAutomatosLexerParser: () => ({ lexerDfa: { modelo: 'NFA -> DFA', tokensReconhecidos: 0 }, parserPda: { modelo: 'Recursive Descent', nosAst: 0 } }),
        analisarUnidadeCompleta: () => ({ cfg: { blocos: [], arestas: [], totalBlocos: 0, totalArestas: 0 }, totalPhis: 0, phis: [], dfg: [], grafoReativo: [], callGraphAst: { nos: [], arestas: [], totalNos: 0, totalArestas: 0 } })
    });

    class JusGovMarcaAnalisadorCfgSsa {
        static get NULL_OBJECT() { return NULL_CFG_SSA; }

        construirCfg(unidadeAst) {
            const raiz = unidadeAst && unidadeAst.raiz ? unidadeAst.raiz : unidadeAst;
            if (!raiz || typeof raiz !== 'object') return { blocos: [], arestas: [], totalBlocos: 0, totalArestas: 0 };
            const blocos = [], arestas = []; let seqBb = 0;

            const classificarTipoBb = (rot) => {
                if (rot === 'entry') return 'entrada';
                if (rot === 'catch') return 'erro';
                if (rot.startsWith('branch_') || rot === 'parallel_join') return 'paralelo';
                if (['loop_exit', 'merge', 'switch_end', 'try_end', 'retry_end', 'fallback_end'].includes(rot)) return 'saida';
                return 'normal';
            };
            const novoBloco = (rotulo = 'bloco', linha = 0) => {
                const bb = { id: `BB${seqBb++}`, rotulo, tipo: classificarTipoBb(rotulo), linha, instrucoes: [], escritas: [], leituras: [], sucessores: [], predecessores: [] };
                blocos.push(bb); return bb;
            };
            const ligar = (de, para, tipo = 'sequencial') => {
                if (!de || !para) return;
                if (!de.sucessores.includes(para.id)) de.sucessores.push(para.id);
                if (!para.predecessores.includes(de.id)) para.predecessores.push(de.id);
                arestas.push({ de: de.id, para: para.id, tipo, rotulo: tipo });
            };

            const processarLista = (lista, bbAtual) => {
                let cur = bbAtual;
                for (let i = 0; i < (lista || []).length; i++) {
                    const st = lista[i];
                    if (!st || typeof st !== 'object' || !st.tipoNo || st.tipoNo === 'InstrucaoDesabilitada') continue;
                    const ln = (st.loc && st.loc.linha) || 0;
                    if (st.tipoNo === 'Se') {
                        const leit = new Set(); extrairLeituras(st.condicao, leit);
                        cur.instrucoes.push(`if (L${ln})`);
                        leit.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        const bbThen = novoBloco('then', ln), bbMerge = novoBloco('merge', ln);
                        ligar(cur, bbThen, 'true');
                        ligar(processarLista(st.consequente && st.consequente.corpo ? st.consequente.corpo : [st.consequente], bbThen), bbMerge, 'merge');
                        if (st.alternativo) {
                            const bbElse = novoBloco('else', ln); ligar(cur, bbElse, 'false');
                            ligar(processarLista(st.alternativo.corpo ? st.alternativo.corpo : [st.alternativo], bbElse), bbMerge, 'merge');
                        } else ligar(cur, bbMerge, 'false');
                        cur = bbMerge;
                    } else if (st.tipoNo === 'Switch') {
                        const leitSw = new Set(); extrairLeituras(st.discriminante, leitSw);
                        cur.instrucoes.push(`switch (L${ln})`);
                        leitSw.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        const bbSwEnd = novoBloco('switch_end', ln), casosSw = Array.isArray(st.casos) ? st.casos : [];
                        let temDefSw = false;
                        casosSw.forEach((cs, ic) => {
                            const ehWild = Boolean(cs && cs.teste && cs.teste.tipoNo === 'Identificador' && cs.teste.nome === '_');
                            const ehDef = !cs || !cs.teste || ehWild; if (ehDef) temDefSw = true;
                            const leitCs = new Set();
                            if (cs && cs.teste && !ehWild) extrairLeituras(cs.teste, leitCs);
                            if (cs && Array.isArray(cs.testes)) cs.testes.forEach((tC) => { if (!(tC && tC.tipoNo === 'Identificador' && tC.nome === '_')) extrairLeituras(tC, leitCs); });
                            if (cs && cs.guarda) extrairLeituras(cs.guarda, leitCs);
                            leitCs.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                            const bbCs = novoBloco(ehDef ? 'default' : `case_${ic + 1}`, ln);
                            ligar(cur, bbCs, ehDef ? 'default' : `case_${ic + 1}`);
                            ligar(processarLista((cs && Array.isArray(cs.corpo)) ? cs.corpo : [], bbCs), bbSwEnd, 'merge');
                        });
                        if (!temDefSw) ligar(cur, bbSwEnd, 'fallthrough');
                        cur = bbSwEnd;
                    } else if (['Enquanto', 'FazerEnquanto', 'Para', 'ParaClassico', 'Loop'].includes(st.tipoNo)) {
                        if (st.tipoNo === 'ParaClassico' && st.inicializador) cur = processarLista([st.inicializador], cur);
                        const bbHdr = novoBloco('loop_hdr', ln), bbBody = novoBloco('loop_body', ln), bbExit = novoBloco('loop_exit', ln);
                        const leitLp = new Set();
                        if (st.condicao) extrairLeituras(st.condicao, leitLp);
                        if (st.iteravel) extrairLeituras(st.iteravel, leitLp);
                        if (st.maxIteracoes) extrairLeituras(st.maxIteracoes, leitLp);
                        leitLp.forEach((l) => { if (!bbHdr.leituras.includes(l)) bbHdr.leituras.push(l); });
                        if (st.tipoNo === 'Para') {
                            const addPadPara = (pd) => {
                                if (!pd || typeof pd !== 'object') return;
                                if (pd.kind === 'id' || pd.kind === 'rest') { const nmP = _limparSigCfg(pd.name || pd.nome); if (nmP && !bbBody.escritas.includes(nmP)) bbBody.escritas.push(nmP); return; }
                                if (pd.kind === 'default') { addPadPara(pd.left); return; }
                                if (pd.kind === 'array') (pd.elements || []).forEach(addPadPara);
                                if (pd.kind === 'object') (pd.properties || []).forEach((pr) => { if (pr) addPadPara(pr.rest ? { kind: 'rest', name: pr.name || pr.nome } : pr.target); });
                            };
                            if (st.padrao) addPadPara(st.padrao);
                            else if (st.variavel) { const nmIt = _limparSigCfg(st.variavel); if (nmIt && !bbBody.escritas.includes(nmIt)) bbBody.escritas.push(nmIt); }
                        }
                        ligar(cur, bbHdr, 'sequencial'); ligar(bbHdr, bbBody, 'loop_true'); ligar(bbHdr, bbExit, 'loop_exit');
                        let fimBody = processarLista(st.corpo && st.corpo.corpo ? st.corpo.corpo : (st.corpo ? [st.corpo] : []), bbBody);
                        if (st.tipoNo === 'ParaClassico' && st.atualizacao) fimBody = processarLista([st.atualizacao], fimBody);
                        ligar(fimBody, bbHdr, 'back_edge');
                        cur = bbExit;
                    } else if (st.tipoNo === 'Paralelo') {
                        const bbJoin = novoBloco('parallel_join', ln);
                        (st.ramos || []).forEach((rm, ir) => { const bbRm = novoBloco(`branch_${ir + 1}`, ln); ligar(cur, bbRm, 'fork'); ligar(processarLista(rm && rm.corpo ? rm.corpo : (rm ? [rm] : []), bbRm), bbJoin, 'join'); });
                        cur = bbJoin;
                    } else if (st.tipoNo === 'CadeiaFallback') {
                        const bbFbEnd = novoBloco('fallback_end', ln);
                        (st.ramos || []).forEach((rm, ir) => { const bbFb = novoBloco(`fallback_${ir + 1}`, ln); ligar(cur, bbFb, ir === 0 ? 'primary' : `fallback_${ir}`); ligar(processarLista(rm && rm.corpo ? rm.corpo : (rm ? [rm] : []), bbFb), bbFbEnd, 'merge'); });
                        cur = bbFbEnd;
                    } else if (st.tipoNo === 'Retentar') {
                        const bbRetHdr = novoBloco('retry_hdr', ln), bbRetBody = novoBloco('retry_body', ln), bbRetEnd = novoBloco('retry_end', ln);
                        ligar(cur, bbRetHdr, 'retry_start'); ligar(bbRetHdr, bbRetBody, 'attempt');
                        const fimRet = processarLista(st.corpo && st.corpo.corpo ? st.corpo.corpo : (st.corpo ? [st.corpo] : []), bbRetBody);
                        ligar(fimRet, bbRetHdr, 'retry_back'); ligar(fimRet, bbRetEnd, 'ok');
                        if (st.blocoFalha) {
                            const bbFail = novoBloco('retry_fail', ln);
                            if (st.varErro) bbFail.escritas.push(_limparSigCfg(st.varErro));
                            ligar(bbRetHdr, bbFail, 'exhausted'); ligar(processarLista(st.blocoFalha.corpo || [st.blocoFalha], bbFail), bbRetEnd, 'recovered');
                        } else ligar(bbRetHdr, bbRetEnd, 'exhausted');
                        cur = bbRetEnd;
                    } else if (st.tipoNo === 'Tentar') {
                        const bbTry = novoBloco('try', ln), bbJoinPreFin = st.blocoFinally ? novoBloco('finally', ln) : novoBloco('try_end', ln);
                        ligar(cur, bbTry, 'try');
                        ligar(processarLista(st.blocoTry && st.blocoTry.corpo ? st.blocoTry.corpo : [], bbTry), bbJoinPreFin, 'ok');
                        if (st.blocoCatch) {
                            const bbCatch = novoBloco('catch', ln);
                            const addPadErr = (pd) => { if (!pd || typeof pd !== 'object') return; if (pd.kind === 'id' || pd.kind === 'rest') { const ne = _limparSigCfg(pd.name || pd.nome); if (ne && !bbCatch.escritas.includes(ne)) bbCatch.escritas.push(ne); return; } if (pd.kind === 'default') addPadErr(pd.left); else if (pd.kind === 'array') (pd.elements || []).forEach(addPadErr); else if (pd.kind === 'object') (pd.properties || []).forEach((pr) => { if (pr) addPadErr(pr.rest ? { kind: 'rest', name: pr.name || pr.nome } : pr.target); }); };
                            if (st.padraoCatch) addPadErr(st.padraoCatch);
                            else if (st.varCatch) bbCatch.escritas.push(_limparSigCfg(st.varCatch));
                            ligar(bbTry, bbCatch, 'exception'); ligar(processarLista(st.blocoCatch.corpo || [], bbCatch), bbJoinPreFin, 'recovered');
                        }
                        if (st.blocoFinally) { const bbEndFin = novoBloco('try_end', ln); ligar(processarLista(st.blocoFinally.corpo || [st.blocoFinally], bbJoinPreFin), bbEndFin, 'finally_exit'); cur = bbEndFin; }
                        else cur = bbJoinPreFin;
                    } else if (['ComTimeout', 'ComLock', 'Escopo', 'EfeitoReativo', 'EventoOn'].includes(st.tipoNo)) {
                        const leitSub = new Set(); if (st.ms) extrairLeituras(st.ms, leitSub); if (st.alvo) extrairLeituras(st.alvo, leitSub);
                        leitSub.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        cur.instrucoes.push(`${st.tipoNo} (L${ln})`);
                        cur = processarLista(st.corpo && st.corpo.corpo ? st.corpo.corpo : (st.corpo ? [st.corpo] : []), cur);
                    } else if (st.tipoNo === 'Spawn') {
                        const bbSp = novoBloco('branch_spawn', ln), bbCont = novoBloco('merge', ln);
                        ligar(cur, bbSp, 'spawn_async'); ligar(cur, bbCont, 'sequencial');
                        processarLista(st.corpo && st.corpo.corpo ? st.corpo.corpo : (st.corpo ? [st.corpo] : []), bbSp);
                        cur = bbCont;
                    } else if (st.tipoNo === 'Programa' || st.tipoNo === 'Bloco') {
                        cur = processarLista(st.corpo || [], cur);
                    } else {
                        cur.instrucoes.push(`${st.tipoNo} (L${ln})`);
                        const coletarPadraoCfg = (pd, bb) => {
                            if (!pd || typeof pd !== 'object') return;
                            if (pd.kind === 'id' || pd.kind === 'rest') { const nm = _limparSigCfg(pd.name || pd.nome); if (nm && !bb.escritas.includes(nm)) bb.escritas.push(nm); return; }
                            if (pd.kind === 'default') { const ld = new Set(); extrairLeituras(pd.right, ld); ld.forEach((l) => { if (!bb.leituras.includes(l)) bb.leituras.push(l); }); coletarPadraoCfg(pd.left, bb); return; }
                            if (pd.kind === 'array') { (pd.elements || []).forEach((e) => coletarPadraoCfg(e, bb)); return; }
                            if (pd.kind === 'object') { (pd.properties || []).forEach((pr) => { if (!pr) return; if (pr.rest) { const nr = _limparSigCfg(pr.name || pr.nome); if (nr && !bb.escritas.includes(nr)) bb.escritas.push(nr); } else coletarPadraoCfg(pr.target, bb); }); }
                        };
                        if (st.tipoNo === 'Atribuicao') {
                            if (st.padrao) coletarPadraoCfg(st.padrao, cur);
                            else { const alvo = achatarAlvo(st.alvo); if (alvo && !cur.escritas.includes(alvo)) cur.escritas.push(alvo); }
                            const leit = new Set(); extrairLeituras(st.valor, leit); leit.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        } else if (st.tipoNo === 'ExpressaoUnaria' && (st.operador === '++' || st.operador === '--')) {
                            const alvoU = achatarAlvo(st.argumento);
                            if (alvoU) { if (!cur.leituras.includes(alvoU)) cur.leituras.push(alvoU); if (!cur.escritas.includes(alvoU)) cur.escritas.push(alvoU); }
                        } else if (st.tipoNo === 'DeclaracaoVar' || st.tipoNo === 'SinalDecl') {
                            if (st.padrao) coletarPadraoCfg(st.padrao, cur);
                            else { const nmD = _limparSigCfg(st.nome); if (nmD && !cur.escritas.includes(nmD)) cur.escritas.push(nmD); }
                            const leit = new Set(); extrairLeituras(st.inicializador || st.valorInicial, leit); leit.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        } else if (st.tipoNo === 'Retorno' || st.tipoNo === 'FluxoControle') {
                            const cmdFc = st.tipoNo === 'Retorno' ? 'return' : String(st.comando || 'jump').toLowerCase();
                            const ehNaoTerminador = (cmdFc === 'defer' || cmdFc === 'unset' || cmdFc === 'delete');
                            if (cmdFc === 'defer' && st.alvo) {
                                const bbDef = novoBloco('defer_cleanup', ln);
                                ligar(cur, bbDef, 'defer');
                                processarLista(st.alvo.corpo ? st.alvo.corpo : [st.alvo], bbDef);
                            } else {
                                const leitT = new Set(); if (st.valor) extrairLeituras(st.valor, leitT); if (st.alvo) extrairLeituras(st.alvo, leitT);
                                leitT.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                                if ((cmdFc === 'unset' || cmdFc === 'delete') && st.alvo) {
                                    const alvD = achatarAlvo(st.alvo);
                                    if (alvD && !cur.escritas.includes(alvD)) cur.escritas.push(alvD);
                                }
                            }
                            if (!ehNaoTerminador) {
                                cur.terminador = cmdFc;
                                break;
                            }
                        } else if (st.tipoNo === 'DeclaracaoClasse') {
                            const nmCf = String(st.nome || '').trim(); if (nmCf && !cur.escritas.includes(nmCf)) cur.escritas.push(nmCf);
                            (Array.isArray(st.metodos) ? st.metodos : []).forEach((mt) => { if (!mt || mt.tipoNo !== 'MetodoClasse') return; const bbMt = novoBloco(`method_${mt.nome || 'fn'}`, (mt.loc && mt.loc.linha) || ln); ligar(cur, bbMt, 'method_decl'); processarLista(mt.corpo && mt.corpo.corpo ? mt.corpo.corpo : [], bbMt); });
                        } else if (st.tipoNo === 'DeclaracaoFuncao') {
                            const nmFn = String(st.nome || '').trim(); if (nmFn && !cur.escritas.includes(nmFn)) cur.escritas.push(nmFn);
                            const bbFn = novoBloco(`func_${nmFn || 'anon'}`, ln); ligar(cur, bbFn, 'func_decl'); processarLista(st.corpo && st.corpo.corpo ? st.corpo.corpo : [], bbFn);
                        } else if (st.tipoNo === 'ImportacaoModulo') {
                            if (st.padrao && !cur.escritas.includes(st.padrao)) cur.escritas.push(st.padrao);
                            (st.especificadores || []).forEach((sp) => { const nmImp = typeof sp === 'string' ? sp : (sp && (sp.local || sp.importado || sp.nome)); if (nmImp && !cur.escritas.includes(nmImp)) cur.escritas.push(nmImp); });
                        } else if (st.tipoNo === 'FormulaReativa') {
                            if (st.alvo && !cur.escritas.includes(st.alvo)) cur.escritas.push(st.alvo);
                            (st.dependencias || []).forEach((d) => { if (!cur.leituras.includes(d)) cur.leituras.push(d); });
                        } else {
                            const leit = new Set(); extrairLeituras(st, leit); leit.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        }
                    }
                }
                return cur;
            };

            const bbEntrada = novoBloco('entry', 1);
            processarLista(raiz.corpo || [raiz], bbEntrada);
            return { blocos, arestas, totalBlocos: blocos.length, totalArestas: arestas.length };
        }

        /* ADR-208: Lookup O(1) por mapaBlocos (substitui cfg.blocos.find O(N^2)) */
        construirSsaEDfg(unidadeAst, cfgOpc = null) {
            const cfg = cfgOpc || this.construirCfg(unidadeAst);
            const mapaBlocos = new Map(cfg.blocos.map((b) => [b.id, b]));
            const versoes = {}, phis = [], dfg = [], mapaDef = new Map();

            cfg.blocos.forEach((bb) => {
                if (bb.predecessores.length > 1) {
                    const escritasAntes = new Set();
                    bb.predecessores.forEach((pId) => { const pb = mapaBlocos.get(pId); if (pb) pb.escritas.forEach((v) => escritasAntes.add(v)); });
                    escritasAntes.forEach((v) => {
                        const ver = (versoes[v] || 0) + 1; versoes[v] = ver;
                        phis.push({ bloco: bb.id, variavel: v, versao: `${v}_${ver}`, origens: bb.predecessores.slice() });
                        mapaDef.set(v, `${v}_${ver}`);
                    });
                }
                bb.leituras.forEach((v) => dfg.push({ tipo: 'uso', bloco: bb.id, variavel: v, versaoOrigem: mapaDef.get(v) || `${v}_0` }));
                bb.escritas.forEach((v) => {
                    const ver = (versoes[v] || 0) + 1; versoes[v] = ver;
                    const sym = `${v}_${ver}`; mapaDef.set(v, sym);
                    dfg.push({ tipo: 'definicao', bloco: bb.id, variavel: v, versaoDestino: sym });
                });
            });

            const porVar = new Map(), tiposLeves = (unidadeAst && unidadeAst.tiposLeves) || {};
            const obterVar = (nm) => { if (!porVar.has(nm)) porVar.set(nm, { variavel: nm, tipoInferido: tiposLeves[nm] || 'auto', versoes: versoes[nm] || 0, defs: [], uses: [], phis: [] }); return porVar.get(nm); };
            const ssaLinhas = [];
            phis.forEach((ph) => { obterVar(ph.variavel).phis.push(ph); ssaLinhas.push({ blocoId: ph.bloco, ehPhi: true, ssa: `$${ph.versao} = φ(${(ph.origens || []).join(', ')})` }); });
            dfg.forEach((ev) => { const reg = obterVar(ev.variavel); if (ev.tipo === 'definicao') { reg.defs.push(ev); ssaLinhas.push({ blocoId: ev.bloco, ehPhi: false, ssa: `$${ev.versaoDestino} ← def` }); } else reg.uses.push(ev); });
            const dfgAgrupado = Array.from(porVar.values());
            const grafoReativo = (unidadeAst && Array.isArray(unidadeAst.formulasReativas)) ? unidadeAst.formulasReativas.map((f) => ({ alvo: f.alvo, dependencias: f.dependencias || [], linha: f.linha || 0 })) : [];
            return { versoesPorVar: versoes, phis, totalPhis: phis.length, totalVariaveis: dfgAgrupado.length, dfg: dfgAgrupado, dfgEventos: dfg, ssa: ssaLinhas, grafoReativo };
        }

        extrairCallGraph(porRotina = {}, eventos = []) {
            const nosMap = new Map(), arestas = [];
            const addNo = (id, tipo, rotulo) => { if (!nosMap.has(id)) nosMap.set(id, { id, tipo, rotulo: rotulo || id }); };
            (Array.isArray(eventos) ? eventos : []).forEach((ev) => {
                if (!ev || ev.ativo === false) return;
                const evId = '%' + (ev.id || ev.nome || 'Evt'); addNo(evId, 'evento', evId);
                (Array.isArray(ev.comandos) ? ev.comandos : []).forEach((cRef) => { const dst = String(cRef || '').replace(/\(\)\s*$/, '').trim(); if (dst) { addNo(dst, 'rotina', dst + '()'); arestas.push({ de: evId, para: dst, tipo: 'dispara' }); } });
            });
            Object.keys(porRotina || {}).forEach((rId) => {
                const rc = porRotina[rId]; addNo(rId, 'rotina', (rc && rc.rotinaNome) || rId);
                const varrer = (lista) => {
                    (Array.isArray(lista) ? lista : []).forEach((p) => {
                        if (!p || typeof p !== 'object') return;
                        if (String(p.acao || '').toUpperCase() === 'CALL_SUBFLOW' && p.subfluxo) { const dst = String(p.subfluxo).replace(/\(\)\s*$/, '').trim(); addNo(dst, 'rotina', dst + '()'); arestas.push({ de: rId, para: dst, tipo: 'chama' }); }
                        if (Array.isArray(p.entao)) varrer(p.entao); if (Array.isArray(p.senao)) varrer(p.senao); if (Array.isArray(p.passos)) varrer(p.passos);
                        if (Array.isArray(p.tentar)) varrer(p.tentar); if (Array.isArray(p.capturar)) varrer(p.capturar); if (Array.isArray(p.finalmente)) varrer(p.finalmente);
                        if (Array.isArray(p.ramos)) p.ramos.forEach((rm) => varrer(Array.isArray(rm) ? rm : (rm && rm.passos)));
                        if (Array.isArray(p.casos)) p.casos.forEach((cs) => varrer(cs && cs.passos));
                    });
                };
                if (rc && Array.isArray(rc.passosExecutaveis)) varrer(rc.passosExecutaveis);
            });
            return { nos: Array.from(nosMap.values()), arestas, totalNos: nosMap.size, totalArestas: arestas.length };
        }

        resumirAutomatosLexerParser(tokensTotal = 0, resumoAst = null) {
            return { lexerDfa: { modelo: 'NFA -> DFA', tokensReconhecidos: tokensTotal }, parserPda: { modelo: 'Autômato de Pilha (Recursive Descent + Reativo)', modo: 'Recursive Descent + Reativo', nosAst: (resumoAst && resumoAst.totalNos) || 0 } };
        }

        extrairCallGraphAst(unidadeAst) {
            const raiz = unidadeAst && unidadeAst.raiz ? unidadeAst.raiz : unidadeAst;
            if (!raiz || typeof raiz !== 'object') return { nos: [], arestas: [], totalNos: 0, totalArestas: 0 };
            const nosMap = new Map(), arestas = [];
            const addNo = (id, tipo, rotulo) => { if (id && !nosMap.has(id)) nosMap.set(id, { id, tipo, rotulo: rotulo || id }); };
            const origRaiz = String((unidadeAst && unidadeAst.arquivo) || 'programa');
            addNo(origRaiz, 'modulo', origRaiz);
            const visitarCg = (no, escopoAtual) => {
                if (!no || typeof no !== 'object') return;
                let esc = escopoAtual;
                if (no.tipoNo === 'DeclaracaoFuncao' && no.nome) { esc = String(no.nome); addNo(esc, 'funcao', esc + '()'); arestas.push({ de: escopoAtual, para: esc, tipo: 'declara' }); }
                else if (no.tipoNo === 'MetodoClasse' && no.nome) { esc = `${escopoAtual}.${no.nome}`; addNo(esc, 'metodo', esc + '()'); arestas.push({ de: escopoAtual, para: esc, tipo: 'declara' }); }
                else if (no.tipoNo === 'DeclaracaoClasse' && no.nome) { esc = String(no.nome); addNo(esc, 'classe', esc); arestas.push({ de: escopoAtual, para: esc, tipo: 'declara' }); }
                else if (no.tipoNo === 'Chamada') { const dst = achatarAlvo(no.chamado); if (dst) { addNo(dst, dst.includes('.') ? 'externa' : 'rotina', dst + '()'); arestas.push({ de: esc, para: dst, tipo: 'chama' }); } }
                else if (no.tipoNo === 'ChamadaWit' && no.metodo) { const dstW = String(no.metodo); addNo(dstW, 'wit', dstW + '()'); arestas.push({ de: esc, para: dstW, tipo: 'wit' }); }
                else if (no.tipoNo === 'NovaInstancia' && no.classeNome) { const dstN = String(no.classeNome); addNo(dstN, 'classe', 'new ' + dstN); arestas.push({ de: esc, para: dstN, tipo: 'instancia' }); }
                Object.keys(no).forEach((k) => {
                    if (['loc', 'tipoNo', 'noId', 'profundidade', 'especializacao', 'slotLocal', 'metadados'].includes(k)) return;
                    const v = no[k];
                    if (Array.isArray(v)) v.forEach((it) => { if (!it || typeof it !== 'object') return; if (it.tipoNo) visitarCg(it, esc); else { if (it.teste && it.teste.tipoNo) visitarCg(it.teste, esc); if (it.valor && it.valor.tipoNo) visitarCg(it.valor, esc); if (Array.isArray(it.corpo)) it.corpo.forEach((n2) => visitarCg(n2, esc)); } });
                    else if (v && typeof v === 'object' && v.tipoNo) visitarCg(v, esc);
                });
            };
            visitarCg(raiz, origRaiz);
            return { nos: Array.from(nosMap.values()), arestas, totalNos: nosMap.size, totalArestas: arestas.length };
        }

        analisarUnidadeCompleta(unidadeAst, tokensTotal = 0, resumoAst = null) {
            const cfg = this.construirCfg(unidadeAst), ssaDfg = this.construirSsaEDfg(unidadeAst, cfg);
            return { cfg, phis: ssaDfg.phis, totalPhis: ssaDfg.totalPhis, totalVariaveis: ssaDfg.totalVariaveis, versoesPorVar: ssaDfg.versoesPorVar, dfg: ssaDfg.dfg, ssa: ssaDfg.ssa, grafoReativo: ssaDfg.grafoReativo, callGraphAst: this.extrairCallGraphAst(unidadeAst), automatosFormais: this.resumirAutomatosLexerParser(tokensTotal, resumoAst) };
        }
    }

    return JusGovMarcaAnalisadorCfgSsa;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'analisador_cfg_ssa';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/analisador-cfg-ssa.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
