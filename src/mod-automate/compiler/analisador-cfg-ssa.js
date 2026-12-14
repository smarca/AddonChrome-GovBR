/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/analisador-cfg-ssa.js
- Hash: 8807f91139c6e4accb0b93fcc917c449
- Sign: a3634b92afc9f5718c6da6a0efad4861094e28cd68bf93f69dd7d7ea237e7d81
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/analisador-cfg-ssa.js
 * - Classe Exportada: JusGovMarcaAnalisadorCfgSsa (UMD/IIFE)
 * - Responsabilidade: Construção formal de CFG (Blocos Básicos), SSA (phi), DFG + Grafo Reativo
 *   e Call Graph operando diretamente sobre a IR Tipada / AST Normalizada (sem bytecode proprietário).
 * - Referências: ADR-040, ADR-052, ADR-053, ARQ-83, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaAnalisadorCfgSsa = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function achatarAlvo(no) {
        if (!no || typeof no !== 'object') return '';
        if (no.tipoNo === 'Identificador') return String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
        if (no.tipoNo === 'AcessoMembro') return `${achatarAlvo(no.objeto)}.${no.propriedade}`;
        return '';
    }

    function extrairLeituras(no, setOut) {
        if (!no || typeof no !== 'object') return;
        if (no.tipoNo === 'Identificador') {
            const nm = String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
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

    class JusGovMarcaAnalisadorCfgSsa {
        static get NULL_OBJECT() {
            return Object.freeze({
                construirCfg: () => ({ blocos: [], arestas: [], totalBlocos: 0, totalArestas: 0 }),
                construirSsaEDfg: () => ({ versoesPorVar: {}, phis: [], totalPhis: 0, dfg: [], grafoReativo: [] }),
                extrairCallGraph: () => ({ nos: [], arestas: [], totalNos: 0, totalArestas: 0 }),
                analisarUnidadeCompleta: () => ({ cfg: { blocos: [], arestas: [], totalBlocos: 0, totalArestas: 0 }, totalPhis: 0, phis: [], dfg: [], grafoReativo: [] })
            });
        }

        construirCfg(unidadeAst) {
            const raiz = unidadeAst && unidadeAst.raiz ? unidadeAst.raiz : unidadeAst;
            if (!raiz || typeof raiz !== 'object') return { blocos: [], arestas: [], totalBlocos: 0, totalArestas: 0 };
            const blocos = [], arestas = [];
            let seqBb = 0;

            const classificarTipoBb = (rot) => {
                if (rot === 'entry') return 'entrada';
                if (rot === 'catch') return 'erro';
                if (rot.startsWith('branch_') || rot === 'parallel_join') return 'paralelo';
                if (rot === 'loop_exit' || rot === 'merge' || rot === 'switch_end' || rot === 'try_end' || rot === 'retry_end' || rot === 'fallback_end') return 'saida';
                if (rot === 'finally' || rot.startsWith('case_') || rot === 'default' || rot === 'retry_fail') return 'normal';
                return 'normal';
            };
            const novoBloco = (rotulo = 'bloco', linha = 0) => {
                const bb = { id: `BB${seqBb++}`, rotulo, tipo: classificarTipoBb(rotulo), linha, instrucoes: [], escritas: [], leituras: [], sucessores: [], predecessores: [] };
                blocos.push(bb);
                return bb;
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
                        const fimThen = processarLista(st.consequente && st.consequente.corpo ? st.consequente.corpo : [st.consequente], bbThen);
                        ligar(fimThen, bbMerge, 'merge');
                        if (st.alternativo) {
                            const bbElse = novoBloco('else', ln);
                            ligar(cur, bbElse, 'false');
                            const fimElse = processarLista(st.alternativo.corpo ? st.alternativo.corpo : [st.alternativo], bbElse);
                            ligar(fimElse, bbMerge, 'merge');
                        } else {
                            ligar(cur, bbMerge, 'false');
                        }
                        cur = bbMerge;
                    } else if (st.tipoNo === 'Switch') {
                        const leitSw = new Set(); extrairLeituras(st.discriminante, leitSw);
                        cur.instrucoes.push(`switch (L${ln})`);
                        leitSw.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        const bbSwEnd = novoBloco('switch_end', ln);
                        const casosSw = Array.isArray(st.casos) ? st.casos : [];
                        let temDefSw = false;
                        casosSw.forEach((cs, ic) => {
                            const ehDef = !cs || !cs.teste;
                            if (ehDef) temDefSw = true;
                            const bbCs = novoBloco(ehDef ? 'default' : `case_${ic + 1}`, ln);
                            ligar(cur, bbCs, ehDef ? 'default' : `case_${ic + 1}`);
                            const fimCs = processarLista((cs && Array.isArray(cs.corpo)) ? cs.corpo : [], bbCs);
                            ligar(fimCs, bbSwEnd, 'merge');
                        });
                        if (!temDefSw) ligar(cur, bbSwEnd, 'fallthrough');
                        cur = bbSwEnd;
                    } else if (['Enquanto', 'FazerEnquanto', 'Para', 'ParaClassico', 'Loop'].includes(st.tipoNo)) {
                        if (st.tipoNo === 'ParaClassico' && st.inicializador) {
                            cur = processarLista([st.inicializador], cur);
                        }
                        const bbHdr = novoBloco('loop_hdr', ln), bbBody = novoBloco('loop_body', ln), bbExit = novoBloco('loop_exit', ln);
                        const leitLp = new Set();
                        if (st.condicao) extrairLeituras(st.condicao, leitLp);
                        if (st.iteravel) extrairLeituras(st.iteravel, leitLp);
                        leitLp.forEach((l) => { if (!bbHdr.leituras.includes(l)) bbHdr.leituras.push(l); });
                        if (st.tipoNo === 'Para' && st.variavel) {
                            const nmIt = String(st.variavel).replace(/^(?:\$\$_?|\$_?|&_)/, '');
                            if (nmIt && !bbBody.escritas.includes(nmIt)) bbBody.escritas.push(nmIt);
                        }
                        ligar(cur, bbHdr, 'sequencial'); ligar(bbHdr, bbBody, 'loop_true'); ligar(bbHdr, bbExit, 'loop_exit');
                        let fimBody = processarLista(st.corpo && st.corpo.corpo ? st.corpo.corpo : (st.corpo ? [st.corpo] : []), bbBody);
                        if (st.tipoNo === 'ParaClassico' && st.atualizacao) {
                            fimBody = processarLista([st.atualizacao], fimBody);
                        }
                        ligar(fimBody, bbHdr, 'back_edge');
                        cur = bbExit;
                    } else if (st.tipoNo === 'Paralelo') {
                        const bbJoin = novoBloco('parallel_join', ln);
                        (st.ramos || []).forEach((rm, ir) => {
                            const bbRm = novoBloco(`branch_${ir + 1}`, ln);
                            ligar(cur, bbRm, 'fork');
                            ligar(processarLista(rm && rm.corpo ? rm.corpo : (rm ? [rm] : []), bbRm), bbJoin, 'join');
                        });
                        cur = bbJoin;
                    } else if (st.tipoNo === 'CadeiaFallback') {
                        const bbFbEnd = novoBloco('fallback_end', ln);
                        (st.ramos || []).forEach((rm, ir) => {
                            const bbFb = novoBloco(`fallback_${ir + 1}`, ln);
                            ligar(cur, bbFb, ir === 0 ? 'primary' : `fallback_${ir}`);
                            ligar(processarLista(rm && rm.corpo ? rm.corpo : (rm ? [rm] : []), bbFb), bbFbEnd, 'merge');
                        });
                        cur = bbFbEnd;
                    } else if (st.tipoNo === 'Retentar') {
                        const bbRetHdr = novoBloco('retry_hdr', ln), bbRetBody = novoBloco('retry_body', ln), bbRetEnd = novoBloco('retry_end', ln);
                        ligar(cur, bbRetHdr, 'retry_start');
                        ligar(bbRetHdr, bbRetBody, 'attempt');
                        const fimRet = processarLista(st.corpo && st.corpo.corpo ? st.corpo.corpo : (st.corpo ? [st.corpo] : []), bbRetBody);
                        ligar(fimRet, bbRetHdr, 'retry_back');
                        ligar(fimRet, bbRetEnd, 'ok');
                        if (st.blocoFalha) {
                            const bbFail = novoBloco('retry_fail', ln);
                            if (st.varErro) bbFail.escritas.push(String(st.varErro).replace(/^(?:\$\$_?|\$_?|&_)/, ''));
                            ligar(bbRetHdr, bbFail, 'exhausted');
                            ligar(processarLista(st.blocoFalha.corpo || [st.blocoFalha], bbFail), bbRetEnd, 'recovered');
                        } else {
                            ligar(bbRetHdr, bbRetEnd, 'exhausted');
                        }
                        cur = bbRetEnd;
                    } else if (st.tipoNo === 'Tentar') {
                        const bbTry = novoBloco('try', ln), bbJoinPreFin = st.blocoFinally ? novoBloco('finally', ln) : novoBloco('try_end', ln);
                        ligar(cur, bbTry, 'try');
                        ligar(processarLista(st.blocoTry && st.blocoTry.corpo ? st.blocoTry.corpo : [], bbTry), bbJoinPreFin, 'ok');
                        if (st.blocoCatch) {
                            const bbCatch = novoBloco('catch', ln);
                            if (st.varCatch) bbCatch.escritas.push(String(st.varCatch).replace(/^(?:\$\$_?|\$_?|&_)/, ''));
                            ligar(bbTry, bbCatch, 'exception');
                            ligar(processarLista(st.blocoCatch.corpo || [], bbCatch), bbJoinPreFin, 'recovered');
                        }
                        if (st.blocoFinally) {
                            const bbEndFin = novoBloco('try_end', ln);
                            const fimFin = processarLista(st.blocoFinally.corpo || [st.blocoFinally], bbJoinPreFin);
                            ligar(fimFin, bbEndFin, 'finally_exit');
                            cur = bbEndFin;
                        } else {
                            cur = bbJoinPreFin;
                        }
                    } else if (['ComTimeout', 'ComLock', 'Escopo', 'EfeitoReativo', 'EventoOn'].includes(st.tipoNo)) {
                        const leitSub = new Set();
                        if (st.ms) extrairLeituras(st.ms, leitSub);
                        if (st.alvo) extrairLeituras(st.alvo, leitSub);
                        leitSub.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        cur.instrucoes.push(`${st.tipoNo} (L${ln})`);
                        cur = processarLista(st.corpo && st.corpo.corpo ? st.corpo.corpo : (st.corpo ? [st.corpo] : []), cur);
                    } else if (st.tipoNo === 'Spawn') {
                        const bbSp = novoBloco('branch_spawn', ln), bbCont = novoBloco('merge', ln);
                        ligar(cur, bbSp, 'spawn_async');
                        ligar(cur, bbCont, 'sequencial');
                        processarLista(st.corpo && st.corpo.corpo ? st.corpo.corpo : (st.corpo ? [st.corpo] : []), bbSp);
                        cur = bbCont;
                    } else if (st.tipoNo === 'Programa' || st.tipoNo === 'Bloco') {
                        cur = processarLista(st.corpo || [], cur);
                    } else {
                        cur.instrucoes.push(`${st.tipoNo} (L${ln})`);
                        if (st.tipoNo === 'Atribuicao') {
                            const alvo = achatarAlvo(st.alvo);
                            if (alvo && !cur.escritas.includes(alvo)) cur.escritas.push(alvo);
                            const leit = new Set(); extrairLeituras(st.valor, leit);
                            leit.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        } else if (st.tipoNo === 'DeclaracaoVar' || st.tipoNo === 'SinalDecl') {
                            const nmD = String(st.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                            if (nmD && !cur.escritas.includes(nmD)) cur.escritas.push(nmD);
                            const leit = new Set(); extrairLeituras(st.inicializador || st.valorInicial, leit);
                            leit.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        } else if (st.tipoNo === 'Retorno' || st.tipoNo === 'FluxoControle') {
                            const leitT = new Set();
                            if (st.valor) extrairLeituras(st.valor, leitT);
                            if (st.alvo) extrairLeituras(st.alvo, leitT);
                            leitT.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                            cur.terminador = st.tipoNo === 'Retorno' ? 'return' : String(st.comando || 'jump');
                            break;
                        } else if (st.tipoNo === 'DeclaracaoClasse') {
                            const nmCf = String(st.nome || '').trim();
                            if (nmCf && !cur.escritas.includes(nmCf)) cur.escritas.push(nmCf);
                            (Array.isArray(st.metodos) ? st.metodos : []).forEach((mt) => {
                                if (!mt || mt.tipoNo !== 'MetodoClasse') return;
                                const bbMt = novoBloco(`method_${mt.nome || 'fn'}`, (mt.loc && mt.loc.linha) || ln);
                                ligar(cur, bbMt, 'method_decl');
                                processarLista(mt.corpo && mt.corpo.corpo ? mt.corpo.corpo : [], bbMt);
                            });
                        } else if (st.tipoNo === 'DeclaracaoFuncao') {
                            const nmFn = String(st.nome || '').trim();
                            if (nmFn && !cur.escritas.includes(nmFn)) cur.escritas.push(nmFn);
                            const bbFn = novoBloco(`func_${nmFn || 'anon'}`, ln);
                            ligar(cur, bbFn, 'func_decl');
                            processarLista(st.corpo && st.corpo.corpo ? st.corpo.corpo : [], bbFn);
                        } else if (st.tipoNo === 'ImportacaoModulo') {
                            if (st.padrao && !cur.escritas.includes(st.padrao)) cur.escritas.push(st.padrao);
                            (st.especificadores || []).forEach((sp) => {
                                const nmImp = typeof sp === 'string' ? sp : (sp && (sp.local || sp.importado || sp.nome));
                                if (nmImp && !cur.escritas.includes(nmImp)) cur.escritas.push(nmImp);
                            });
                        } else if (st.tipoNo === 'FormulaReativa') {
                            if (st.alvo && !cur.escritas.includes(st.alvo)) cur.escritas.push(st.alvo);
                            (st.dependencias || []).forEach((d) => { if (!cur.leituras.includes(d)) cur.leituras.push(d); });
                        } else {
                            const leit = new Set(); extrairLeituras(st, leit);
                            leit.forEach((l) => { if (!cur.leituras.includes(l)) cur.leituras.push(l); });
                        }
                    }
                }
                return cur;
            };

            const bbEntrada = novoBloco('entry', 1);
            processarLista(raiz.corpo || [raiz], bbEntrada);
            return { blocos, arestas, totalBlocos: blocos.length, totalArestas: arestas.length };
        }

        construirSsaEDfg(unidadeAst, cfgOpc = null) {
            const cfg = cfgOpc || this.construirCfg(unidadeAst);
            const versoes = {}, phis = [], dfg = [], mapaDef = new Map();

            cfg.blocos.forEach((bb) => {
                if (bb.predecessores.length > 1) {
                    const escritasAntes = new Set();
                    bb.predecessores.forEach((pId) => {
                        const pb = cfg.blocos.find((x) => x.id === pId);
                        if (pb) pb.escritas.forEach((v) => escritasAntes.add(v));
                    });
                    escritasAntes.forEach((v) => {
                        const ver = (versoes[v] || 0) + 1;
                        versoes[v] = ver;
                        phis.push({ bloco: bb.id, variavel: v, versao: `${v}_${ver}`, origens: bb.predecessores.slice() });
                        mapaDef.set(v, `${v}_${ver}`);
                    });
                }
                bb.leituras.forEach((v) => dfg.push({ tipo: 'uso', bloco: bb.id, variavel: v, versaoOrigem: mapaDef.get(v) || `${v}_0` }));
                bb.escritas.forEach((v) => {
                    const ver = (versoes[v] || 0) + 1;
                    versoes[v] = ver;
                    const sym = `${v}_${ver}`;
                    mapaDef.set(v, sym);
                    dfg.push({ tipo: 'definicao', bloco: bb.id, variavel: v, versaoDestino: sym });
                });
            });

            /* Agrupa DFG por variável + gera linhas SSA legíveis para o Studio */
            const porVar = new Map();
            const tiposLeves = (unidadeAst && unidadeAst.tiposLeves) || {};
            const obterVar = (nm) => {
                if (!porVar.has(nm)) porVar.set(nm, { variavel: nm, tipoInferido: tiposLeves[nm] || 'auto', versoes: versoes[nm] || 0, defs: [], uses: [], phis: [] });
                return porVar.get(nm);
            };
            const ssaLinhas = [];
            phis.forEach((ph) => {
                obterVar(ph.variavel).phis.push(ph);
                ssaLinhas.push({ blocoId: ph.bloco, ehPhi: true, ssa: `$${ph.versao} = φ(${(ph.origens || []).join(', ')})` });
            });
            dfg.forEach((ev) => {
                const reg = obterVar(ev.variavel);
                if (ev.tipo === 'definicao') {
                    reg.defs.push(ev);
                    ssaLinhas.push({ blocoId: ev.bloco, ehPhi: false, ssa: `$${ev.versaoDestino} ← def` });
                } else {
                    reg.uses.push(ev);
                }
            });
            const dfgAgrupado = Array.from(porVar.values());
            const grafoReativo = (unidadeAst && Array.isArray(unidadeAst.formulasReativas))
                ? unidadeAst.formulasReativas.map((f) => ({ alvo: f.alvo, dependencias: f.dependencias || [], linha: f.linha || 0 }))
                : [];
            return {
                versoesPorVar: versoes,
                phis,
                totalPhis: phis.length,
                totalVariaveis: dfgAgrupado.length,
                dfg: dfgAgrupado,
                dfgEventos: dfg,
                ssa: ssaLinhas,
                grafoReativo
            };
        }

        extrairCallGraph(porRotina = {}, eventos = []) {
            const nosMap = new Map(), arestas = [];
            const addNo = (id, tipo, rotulo) => { if (!nosMap.has(id)) nosMap.set(id, { id, tipo, rotulo: rotulo || id }); };

            (Array.isArray(eventos) ? eventos : []).forEach((ev) => {
                if (!ev || ev.ativo === false) return;
                const evId = '%' + (ev.id || ev.nome || 'Evt');
                addNo(evId, 'evento', evId);
                (Array.isArray(ev.comandos) ? ev.comandos : []).forEach((cRef) => {
                    const dst = String(cRef || '').replace(/\(\)\s*$/, '').trim();
                    if (dst) { addNo(dst, 'rotina', dst + '()'); arestas.push({ de: evId, para: dst, tipo: 'dispara' }); }
                });
            });

            Object.keys(porRotina || {}).forEach((rId) => {
                const rc = porRotina[rId];
                addNo(rId, 'rotina', (rc && rc.rotinaNome) || rId);
                const varrer = (lista) => {
                    (Array.isArray(lista) ? lista : []).forEach((p) => {
                        if (!p || typeof p !== 'object') return;
                        if (String(p.acao || '').toUpperCase() === 'CALL_SUBFLOW' && p.subfluxo) {
                            const dst = String(p.subfluxo).replace(/\(\)\s*$/, '').trim();
                            addNo(dst, 'rotina', dst + '()');
                            arestas.push({ de: rId, para: dst, tipo: 'chama' });
                        }
                        if (Array.isArray(p.entao)) varrer(p.entao);
                        if (Array.isArray(p.senao)) varrer(p.senao);
                        if (Array.isArray(p.passos)) varrer(p.passos);
                        if (Array.isArray(p.tentar)) varrer(p.tentar);
                        if (Array.isArray(p.capturar)) varrer(p.capturar);
                        if (Array.isArray(p.ramos)) p.ramos.forEach((rm) => varrer(Array.isArray(rm) ? rm : (rm && rm.passos)));
                        if (Array.isArray(p.casos)) p.casos.forEach((cs) => varrer(cs && cs.passos));
                    });
                };
                if (rc && Array.isArray(rc.passosExecutaveis)) varrer(rc.passosExecutaveis);
            });
            return { nos: Array.from(nosMap.values()), arestas, totalNos: nosMap.size, totalArestas: arestas.length };
        }

        resumirAutomatosLexerParser(tokensTotal = 0, resumoAst = null) {
            return {
                lexerDfa: { modelo: 'NFA -> DFA', tokensReconhecidos: tokensTotal },
                parserPda: { modelo: 'Autômato de Pilha (Recursive Descent + Power Fx)', modo: 'Recursive Descent + Power Fx', nosAst: (resumoAst && resumoAst.totalNos) || 0 }
            };
        }

        /* ADR-101 / ROOT-28: Extração de Call Graph diretamente sobre a AST/IR Normalizada (independente de .md/.json) */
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
                if (no.tipoNo === 'DeclaracaoFuncao' && no.nome) {
                    esc = String(no.nome);
                    addNo(esc, 'funcao', esc + '()');
                    arestas.push({ de: escopoAtual, para: esc, tipo: 'declara' });
                } else if (no.tipoNo === 'MetodoClasse' && no.nome) {
                    esc = `${escopoAtual}.${no.nome}`;
                    addNo(esc, 'metodo', esc + '()');
                    arestas.push({ de: escopoAtual, para: esc, tipo: 'declara' });
                } else if (no.tipoNo === 'DeclaracaoClasse' && no.nome) {
                    esc = String(no.nome);
                    addNo(esc, 'classe', esc);
                    arestas.push({ de: escopoAtual, para: esc, tipo: 'declara' });
                } else if (no.tipoNo === 'Chamada') {
                    const dst = achatarAlvo(no.chamado);
                    if (dst) {
                        addNo(dst, dst.includes('.') ? 'externa' : 'rotina', dst + '()');
                        arestas.push({ de: esc, para: dst, tipo: 'chama' });
                    }
                } else if (no.tipoNo === 'ChamadaWit' && no.metodo) {
                    const dstW = String(no.metodo);
                    addNo(dstW, 'wit', dstW + '()');
                    arestas.push({ de: esc, para: dstW, tipo: 'wit' });
                } else if (no.tipoNo === 'NovaInstancia' && no.classeNome) {
                    const dstN = String(no.classeNome);
                    addNo(dstN, 'classe', 'new ' + dstN);
                    arestas.push({ de: esc, para: dstN, tipo: 'instancia' });
                }
                Object.keys(no).forEach((k) => {
                    if (['loc', 'tipoNo', 'noId', 'profundidade', 'especializacao', 'slotLocal', 'metadados'].includes(k)) return;
                    const v = no[k];
                    if (Array.isArray(v)) {
                        v.forEach((it) => {
                            if (!it || typeof it !== 'object') return;
                            if (it.tipoNo) visitarCg(it, esc);
                            else {
                                if (it.teste && it.teste.tipoNo) visitarCg(it.teste, esc);
                                if (it.valor && it.valor.tipoNo) visitarCg(it.valor, esc);
                                if (Array.isArray(it.corpo)) it.corpo.forEach((n2) => visitarCg(n2, esc));
                            }
                        });
                    } else if (v && typeof v === 'object' && v.tipoNo) {
                        visitarCg(v, esc);
                    }
                });
            };
            visitarCg(raiz, origRaiz);
            return { nos: Array.from(nosMap.values()), arestas, totalNos: nosMap.size, totalArestas: arestas.length };
        }

        analisarUnidadeCompleta(unidadeAst, tokensTotal = 0, resumoAst = null) {
            const cfg = this.construirCfg(unidadeAst);
            const ssaDfg = this.construirSsaEDfg(unidadeAst, cfg);
            const callGraphAst = this.extrairCallGraphAst(unidadeAst);
            return {
                cfg,
                phis: ssaDfg.phis,
                totalPhis: ssaDfg.totalPhis,
                totalVariaveis: ssaDfg.totalVariaveis,
                versoesPorVar: ssaDfg.versoesPorVar,
                dfg: ssaDfg.dfg,
                ssa: ssaDfg.ssa,
                grafoReativo: ssaDfg.grafoReativo,
                callGraphAst,
                automatosFormais: this.resumirAutomatosLexerParser(tokensTotal, resumoAst)
            };
        }
    }

    return JusGovMarcaAnalisadorCfgSsa;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "analisador_cfg_ssa";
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
            origem: "src/mod-automate/compiler/analisador-cfg-ssa.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
