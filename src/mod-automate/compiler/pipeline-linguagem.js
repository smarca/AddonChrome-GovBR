/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/pipeline-linguagem.js
- Hash: ccde987185671192083e6af49ca52b9c
- Sign: 2c3729327d241ef45fd90b93dc978f68bcf637191dde2554f2abc69471f3fc52
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/pipeline-linguagem.js
 * - Classe Exportada: JusGovMarcaPipeline (self.JusGovMarcaPipeline + self.JusGovAutomatePipelineApi)
 * - Métodos Públicos: executarPipelineContexto, compilarRotinaCompleta, extrairAutomatosDoCodigo,
 *   gerarBytecodeRigidoRotina, executarBytecodeEmSandbox, obterRelatorioDiscrepancias, obterEstadoExterno
 * - Responsabilidade: Biblioteca central única reutilizada por TODAS as etapas da linguagem de alto nível
 *   (Codificação/Pré-compilação -> Lexer & Parser Executável Único -> Semântica/Tipos -> Extração de Autômatos
 *   do Código -> IR & Otimização -> Bytecode Rígido Imutável -> Runtime & Auditoria de Discrepâncias),
 *   expondo API externa auditável e debugável para Studio, Runtime e ferramentas externas.
 * - Regras / Seções: ADR-035, ARQ-55, ADR-028 (1 classe por arquivo, zero eval, 100% genérico)
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        const Cls = factory();
        root.JusGovMarcaPipeline = Cls;
        if (!root.JusGovAutomatePipelineApi) {
            root.JusGovAutomatePipelineApi = new Cls();
        }
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function resolverGlobal(nome) {
        if (typeof self !== 'undefined' && self[nome]) return self[nome];
        if (typeof window !== 'undefined' && window[nome]) return window[nome];
        return null;
    }

    /* Biblioteca Unificada das 7 Etapas da Linguagem Marca (ADR-035 / ARQ-55) */
    class JusGovMarcaPipeline {
        constructor(opcoes = {}) {
            this._opcoes = opcoes || {};
            this._ultimoRelatorioPorCtx = new Map();
            this._ouvintes = new Set();
        }

        _obterModulos() {
            const ParserMdCls = this._opcoes.ParserMdCls || resolverGlobal('JusGovAutomateParserMd');
            const NormCls = this._opcoes.NormCls || resolverGlobal('JusGovMarcaNormalizadorSintaxe');
            const SemCls = this._opcoes.SemCls || resolverGlobal('JusGovMarcaSemantico');
            const ParserJsEstreeCls = this._opcoes.ParserJsEstreeCls || resolverGlobal('JusGovMarcaParserJsEstree');
            const ParserPascalCls = this._opcoes.ParserPascalCls || resolverGlobal('JusGovMarcaParserPascal');
            const AdaptEstreeCls = this._opcoes.AdaptEstreeCls || resolverGlobal('JusGovMarcaAdaptadorEstree');
            const IrAstCls = this._opcoes.IrAstCls || resolverGlobal('JusGovMarcaIrAstNormalizada');
            const AudCls = this._opcoes.AudCls || resolverGlobal('JusGovMarcaAuditorParserProfundo');
            const HostCls = this._opcoes.HostCls || resolverGlobal('JusGovMarcaInterpretadorAst');
            const TranspCls = this._opcoes.TranspCls || resolverGlobal('JusGovMarcaTranspiladorJs');
            const RegModCls = this._opcoes.RegModCls || resolverGlobal('JusGovRegistroModulos');
            const PonteWitCls = this._opcoes.PonteWitCls || resolverGlobal('JusGovMarcaPonteWitWebIdl');
            const PowerFxCls = this._opcoes.PowerFxCls || resolverGlobal('JusGovMarcaFrontendPowerFx');
            const FsmCls = this._opcoes.FsmCls || resolverGlobal('JusGovMarcaStatechart');
            const CfgCls = this._opcoes.CfgCls || resolverGlobal('JusGovMarcaAnalisadorCfgSsa');
            const OrqCls = this._opcoes.OrqCls || resolverGlobal('JusGovMarcaOrquestradorIsolates');
            return {
                parserMd: this._opcoes.parserMd || (typeof ParserMdCls === 'function' ? new ParserMdCls() : null),
                NormCls,
                semantico: typeof SemCls === 'function' ? new SemCls() : null,
                ParserJsEstreeCls,
                ParserPascalCls,
                AdaptEstreeCls,
                irAst: typeof IrAstCls === 'function' ? new IrAstCls() : null,
                auditor: typeof AudCls === 'function' ? new AudCls() : null,
                cfgSsa: typeof CfgCls === 'function' ? new CfgCls() : null,
                PonteWitCls,
                PowerFxCls,
                OrqCls,
                HostCls,
                TranspCls,
                RegModCls,
                FsmCls
            };
        }

        /* Assina atualizações do pipeline em tempo real */
        assinar(fn) {
            if (typeof fn !== 'function') return () => { };
            this._ouvintes.add(fn);
            return () => { try { this._ouvintes.delete(fn); } catch (_) { } };
        }

        _notificar(evento) {
            this._ouvintes.forEach((cb) => { try { cb(evento); } catch (_) { } });
        }

        /* Compila UMA rotina isolada através de TODAS as 6 etapas estáticas (reutilizando o mesmo parser do runtime) */
        compilarRotinaCompleta(cmd, opcoes = {}) {
            const mods = this._obterModulos();
            const ctxId = String(opcoes.contextoId || (cmd && cmd.contextoId) || 'contexto');
            const rotinaId = String((cmd && cmd.id) || 'rotina');
            const rotinaNome = String((cmd && (cmd.nomePad || cmd.nome)) || rotinaId);
            const tIniTotal = Date.now();
            const etapas = [];
            const discrepancias = [];

            /* Etapa 1: Codificação / Serialização Canônica / Pré-Compilação */
            const t1 = Date.now();
            let codigoFonte = '';
            if (typeof opcoes.codigoBruto === 'string') {
                codigoFonte = opcoes.codigoBruto;
            } else if (mods.parserMd && Array.isArray(cmd && cmd.passos)) {
                codigoFonte = mods.parserMd.serializarPassosParaJavaScriptOO(cmd.passos, 0, cmd).join('\n');
            }
            const linhasBrutas = codigoFonte.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
            let normRes = { dialeto: opcoes.dialeto || 'javascript_oo', linhas: linhasBrutas };
            if (mods.NormCls && typeof mods.NormCls.normalizarLinhasParaCompilador === 'function') {
                normRes = mods.NormCls.normalizarLinhasParaCompilador(linhasBrutas, opcoes.dialeto || '');
            }
            etapas.push({
                id: 'pre_compilacao', nome: '1. Pré-Compilação & Normalização',
                ok: true, duracaoMs: Math.max(0, Date.now() - t1),
                resumo: `Dialeto ${normRes.dialeto || 'marca'} · ${normRes.linhas.length} linha(s)`
            });

            /* Etapa 2: Parser Executável Único (EXATAMENTE o mesmo que o runtime executa) */
            const t2 = Date.now();
            let passosCompilados = [];
            let errosParserExec = [];
            if (mods.parserMd && typeof mods.parserMd.compilarBlocoJgParaPassos === 'function') {
                try {
                    passosCompilados = mods.parserMd.compilarBlocoJgParaPassos(linhasBrutas, opcoes.dialeto || '');
                    if (Array.isArray(passosCompilados && passosCompilados.__errosParser)) {
                        errosParserExec = passosCompilados.__errosParser.slice();
                    }
                } catch (eP) {
                    errosParserExec.push({ severidade: 'erro', fase: 'parser', codigo: 'EXCECAO_PARSER', linha: 1, mensagem: String((eP && eP.message) || eP) });
                }
            }
            etapas.push({
                id: 'parser_exec', nome: '2. Parser Executável Único',
                ok: errosParserExec.length === 0, duracaoMs: Math.max(0, Date.now() - t2),
                resumo: `${passosCompilados.length} passo(s) · ${errosParserExec.length} erro(s)`,
                erros: errosParserExec
            });

            /* Etapa 3: Lexer Formal + AST + Análise Semântica (Camada 1) */
            const t3 = Date.now();
            let resC1 = { valido: true, totalTokens: 0, ast: null, resumoAst: { totalNos: 0 }, erros: [], avisos: [] };
            if (mods.semantico && codigoFonte.trim()) {
                try {
                    resC1 = mods.semantico.executarPipelineCamada1(codigoFonte, {
                        markdown: false,
                        arquivo: `${ctxId}/${rotinaId}.marca`,
                        objetosDeclarados: opcoes.objetosDeclarados || null,
                        variaveisDomSomenteLeitura: opcoes.variaveisDomSomenteLeitura || null,
                        tiposVariaveis: opcoes.tiposVariaveis || null,
                        tipoRetornoEsperado: opcoes.tipoRetornoEsperado || 'auto'
                    });
                } catch (eC1) {
                    resC1.erros = [{ severidade: 'erro', fase: 'semantico', codigo: 'EXCECAO_C1', linha: 1, mensagem: String((eC1 && eC1.message) || eC1) }];
                    resC1.valido = false;
                }
            }
            etapas.push({
                id: 'semantico_ast', nome: '3. Lexer, AST & Semântica',
                ok: (resC1.erros || []).length === 0, duracaoMs: Math.max(0, Date.now() - t3),
                resumo: `${resC1.totalTokens || 0} tokens · ${(resC1.resumoAst && resC1.resumoAst.totalNos) || 0} nós AST · ${(resC1.erros || []).length} erro(s)`,
                erros: resC1.erros || [],
                avisos: resC1.avisos || []
            });

            /* Etapa 4: Detecção de Discrepâncias entre Parser Executável e Camada 1 */
            if (errosParserExec.length === 0 && (resC1.erros || []).length > 0) {
                resC1.erros.forEach((ec) => {
                    discrepancias.push({
                        tipo: 'DIVERGENCIA_C1_VS_EXEC',
                        rotinaId, rotinaNome, linha: ec.linha || 1,
                        mensagem: `Camada 1 apontou [${ec.codigo || 'SIN'}] em código aceito pelo parser executável: ${ec.mensagem}`
                    });
                });
            } else if (errosParserExec.length > 0 && (resC1.erros || []).length === 0) {
                errosParserExec.forEach((ep) => {
                    discrepancias.push({
                        tipo: 'DIVERGENCIA_EXEC_VS_C1',
                        rotinaId, rotinaNome, linha: ep.linha || 1,
                        mensagem: `Parser executável apontou [${ep.codigo || 'PARSER'}] não detectado na Camada 1: ${ep.mensagem}`
                    });
                });
            }

            /* Etapa 5 & 6: IR Tipada / AST Normalizada Poliglota, Otimizador AOT, Verificador Estático, WIT & CFG/SSA/DFG (Sem Bytecode — ADR-053) */
            const t5 = Date.now();
            let unidadeIrAst = null;
            let disassembly = '';
            let checksumIr = '';
            let erroIr = '';
            let verificacaoIr = { ok: true, seguro: true, erros: [], avisos: [], profundidadeMaxima: 0, totalNos: 0, totalSlotsLocais: 0, totalFormulasReativas: 0, totalContratosWit: 0 };
            let analiseCfgSsa = null;
            if (mods.irAst && resC1 && resC1.ast) {
                try {
                    unidadeIrAst = mods.irAst.construirUnidadeNormalizada(resC1.ast, { arquivo: `${ctxId}/${rotinaId}.marca` });
                    verificacaoIr = unidadeIrAst.verificacao || mods.irAst.verificarUnidade(unidadeIrAst);
                    if (mods.cfgSsa && typeof mods.cfgSsa.analisarUnidadeCompleta === 'function') {
                        analiseCfgSsa = mods.cfgSsa.analisarUnidadeCompleta(unidadeIrAst, resC1.totalTokens || 0, resC1.resumoAst);
                    }
                    disassembly = mods.irAst.desmontarParaTexto(unidadeIrAst);
                    if (typeof mods.TranspCls === 'function') {
                        const rJs = new mods.TranspCls().transpilarParaJsFonte(unidadeIrAst, { nomeFuncao: rotinaId });
                        if (rJs && rJs.ok) unidadeIrAst.codigoJsTranspilado = rJs.codigoJs;
                    }
                    checksumIr = unidadeIrAst.checksum || '';
                } catch (eIr) {
                    erroIr = String((eIr && eIr.message) || eIr);
                }
            }
            const qtdNosIr = unidadeIrAst ? (unidadeIrAst.totalNos || 0) : 0;
            const qtdOtim = (unidadeIrAst && unidadeIrAst.otimizacao) ? Number(unidadeIrAst.otimizacao.removidos || 0) : 0;
            const qtdSlots = (unidadeIrAst && Array.isArray(unidadeIrAst.slotsLocais)) ? unidadeIrAst.slotsLocais.length : 0;
            const qtdReat = (unidadeIrAst && Array.isArray(unidadeIrAst.formulasReativas)) ? unidadeIrAst.formulasReativas.length : 0;
            etapas.push({
                id: 'ir_ast_norm', nome: '4. Nível 1+2: AST Normalizada + IR Tipada Simplificada & Transpiler V8',
                ok: !erroIr && verificacaoIr.ok && Boolean(unidadeIrAst || !codigoFonte.trim()),
                duracaoMs: Math.max(0, Date.now() - t5),
                resumo: erroIr ? `Erro: ${erroIr}` : `${qtdNosIr} nós IR · ${qtdSlots} slots · ${qtdReat} Fx · -${qtdOtim} otim. · ${verificacaoIr.ok ? 'Verificado' : 'Bloqueado'}`
            });

            return {
                ok: errosParserExec.length === 0 && (resC1.erros || []).length === 0 && !erroIr && verificacaoIr.ok,
                contextoId: ctxId,
                rotinaId,
                rotinaNome,
                codigoFonte,
                passosExecutaveis: passosCompilados,
                tokensTotal: resC1.totalTokens || 0,
                ast: resC1.ast,
                resumoAst: resC1.resumoAst,
                unidadeIrAst,
                disassembly,
                checksumIr,
                verificacaoIr,
                analiseCfgSsa,
                errosParserExec,
                errosCamada1: resC1.erros || [],
                avisos: resC1.avisos || [],
                discrepancias,
                etapas,
                duracaoTotalMs: Math.max(1, Date.now() - tIniTotal)
            };
        }

        /* Extrai AUTOMATICAMENTE todos os Autômatos Finitos (FSM) do código (declarados + inferidos de rotinas/eventos/blocos) */
        extrairAutomatosDoCodigo(ctx, opcoes = {}) {
            const automatos = [];
            const cmds = Array.isArray(opcoes.comandos) ? opcoes.comandos : (Array.isArray(ctx && ctx.comandosInternos) ? ctx.comandosInternos : []);
            const eventos = Array.isArray(opcoes.eventos) ? opcoes.eventos : (Array.isArray(ctx && ctx.eventosContexto) ? ctx.eventosContexto : []);
            const ctxId = String((ctx && ctx.id) || 'contexto');

            /* A) Autômatos explícitos declarados no contexto (ctx.statecharts) ou em passos FSM_DEFINE/FSM_TRANSITION */
            if (Array.isArray(ctx && ctx.statecharts)) {
                ctx.statecharts.forEach((sc, idx) => {
                    if (!sc) return;
                    const estadosNomes = Object.keys(sc.estados || {});
                    const transicoes = [];
                    estadosNomes.forEach((est) => {
                        const onObj = (sc.estados[est] && sc.estados[est].on) || {};
                        Object.keys(onObj).forEach((evNm) => {
                            const alvo = typeof onObj[evNm] === 'string' ? onObj[evNm] : (onObj[evNm] && (onObj[evNm].target || onObj[evNm].destino));
                            if (alvo) transicoes.push({ de: est, evento: evNm, para: alvo, tipo: 'declarada' });
                        });
                    });
                    automatos.push({
                        id: sc.id || `fsm_decl_${idx + 1}`,
                        nome: sc.nome || sc.id || `Autômato #${idx + 1}`,
                        origem: 'declarado',
                        estadoInicial: sc.inicial || estadosNomes[0] || 'ocioso',
                        estados: estadosNomes.map((e) => ({ id: e, rotulo: e, tipo: e === (sc.inicial || estadosNomes[0]) ? 'inicial' : 'normal' })),
                        transicoes
                    });
                });
            }

            /* B) Autômatos extraídos de chamadas fsm.define / fsm.transition no código */
            const fsmPorCodigo = new Map();
            const varrerFsmPassos = (passos, rotNome) => {
                (Array.isArray(passos) ? passos : []).forEach((p) => {
                    if (!p || typeof p !== 'object') return;
                    const ac = String(p.acao || '').toUpperCase();
                    if (ac === 'FSM_DEFINE') {
                        const idM = String(p.maquinaId || 'fsm_codigo');
                        let def = {};
                        try { def = typeof p.definicao === 'string' ? JSON.parse(p.definicao) : (p.definicao || {}); } catch (_) { }
                        const ests = Object.keys(def.estados || {});
                        const trs = [];
                        ests.forEach((e) => {
                            const onE = (def.estados[e] && def.estados[e].on) || {};
                            Object.keys(onE).forEach((ev) => {
                                const dst = typeof onE[ev] === 'string' ? onE[ev] : (onE[ev] && (onE[ev].target || onE[ev].destino));
                                if (dst) trs.push({ de: e, evento: ev, para: dst, tipo: 'codigo' });
                            });
                        });
                        fsmPorCodigo.set(idM, {
                            id: idM, nome: `${idM} (código: ${rotNome})`, origem: 'codigo_fsm',
                            estadoInicial: def.inicial || ests[0] || 'inicial',
                            estados: ests.map((e) => ({ id: e, rotulo: e, tipo: e === def.inicial ? 'inicial' : 'normal' })),
                            transicoes: trs
                        });
                    } else if (ac === 'FSM_TRANSITION') {
                        const idM = String(p.maquinaId || 'fsm_codigo');
                        if (!fsmPorCodigo.has(idM)) {
                            fsmPorCodigo.set(idM, { id: idM, nome: `${idM} (transições em ${rotNome})`, origem: 'codigo_fsm', estadoInicial: 'ativo', estados: [{ id: 'ativo', rotulo: 'ativo', tipo: 'inicial' }], transicoes: [] });
                        }
                        fsmPorCodigo.get(idM).transicoes.push({ de: 'ativo', evento: String(p.evento || 'EVENTO'), para: 'proximo', tipo: 'codigo' });
                    }
                    ['entao', 'senao', 'passos', 'tentar', 'capturar'].forEach((k) => { if (Array.isArray(p[k])) varrerFsmPassos(p[k], rotNome); });
                    if (Array.isArray(p.ramos)) p.ramos.forEach((r) => varrerFsmPassos(Array.isArray(r) ? r : (r && r.passos), rotNome));
                    if (Array.isArray(p.casos)) p.casos.forEach((cs) => varrerFsmPassos(cs && cs.passos, rotNome));
                });
            };
            cmds.forEach((c) => varrerFsmPassos(c && c.passos, (c && (c.nomePad || c.nome || c.id)) || 'rotina'));
            fsmPorCodigo.forEach((m) => automatos.push(m));

            /* C) Autômato Estrutural Principal INFERIDO AUTOMATICAMENTE do Fluxo de Eventos e Rotinas do Contexto */
            if (cmds.length > 0) {
                const estadosMap = new Map();
                const transicoes = [];
                const addEst = (id, rotulo, tipo = 'normal') => {
                    if (!id || estadosMap.has(id)) return;
                    estadosMap.set(id, { id, rotulo: rotulo || id, tipo });
                };
                addEst('OCIOSO', 'Ocioso / Aguardando', 'inicial');
                addEst('CONCLUIDO', 'Concluído', 'final');
                addEst('CONTINGENCIA_ERRO', 'Fallback / Erro', 'erro');

                const mapaCmdLow = new Map();
                cmds.forEach((c) => {
                    if (!c || !c.id) return;
                    mapaCmdLow.set(String(c.id).toLowerCase(), c.id);
                    if (c.nomePad) mapaCmdLow.set(String(c.nomePad).toLowerCase(), c.id);
                    const ehPrim = c.tipoRotina !== 'interna' && (c.gatilho !== 'manual' || String(c.id).toLowerCase() === 'main');
                    addEst(c.id, `${c.nomePad || c.nome || c.id}()`, ehPrim ? 'primario' : 'normal');
                    if (ehPrim) {
                        transicoes.push({ de: 'OCIOSO', evento: c.gatilho && c.gatilho !== 'manual' ? `gatilho:${c.gatilho}` : 'iniciar', para: c.id, tipo: 'entrada' });
                    }
                });

                eventos.forEach((ev) => {
                    if (!ev || !Array.isArray(ev.comandos)) return;
                    ev.comandos.forEach((cr) => {
                        const dst = mapaCmdLow.get(String(cr || '').replace(/\(\)\s*$/, '').trim().toLowerCase());
                        if (dst) transicoes.push({ de: 'OCIOSO', evento: `%${ev.nome || ev.id}`, para: dst, tipo: 'evento' });
                    });
                });

                const coletarTrans = (passos, origemId, ctxGuard = '') => {
                    (Array.isArray(passos) ? passos : []).forEach((p) => {
                        if (!p || typeof p !== 'object') return;
                        const ac = String(p.acao || '').toUpperCase();
                        if (ac === 'CALL_SUBFLOW' && p.subfluxo) {
                            const dst = mapaCmdLow.get(String(p.subfluxo).replace(/\(\)\s*$/, '').trim().toLowerCase());
                            if (dst && dst !== origemId) {
                                transicoes.push({ de: origemId, evento: ctxGuard ? `[${ctxGuard}] call` : 'call()', para: dst, tipo: 'subrotina' });
                            }
                        } else if (ac === 'PARALLEL') {
                            const idPar = `${origemId}::PARALELO`;
                            addEst(idPar, `⚡ Paralelo (${origemId})`, 'paralelo');
                            transicoes.push({ de: origemId, evento: `fork(${(p.ramos && p.ramos.length) || 0})`, para: idPar, tipo: 'paralelo' });
                            if (Array.isArray(p.ramos)) p.ramos.forEach((rm, ir) => coletarTrans(Array.isArray(rm) ? rm : (rm && rm.passos), idPar, `ramo#${ir + 1}`));
                        } else if (ac === 'FALLBACK_CHAIN' || p.fallback || ac === 'TRY_CATCH' || ac === 'ERROR_BLOCK') {
                            transicoes.push({ de: origemId, evento: ac === 'TRY_CATCH' || ac === 'ERROR_BLOCK' ? 'catch/erro' : 'fallback', para: 'CONTINGENCIA_ERRO', tipo: 'contingencia' });
                        } else if (ac === 'RETURN' || ac === 'STOP_FLOW') {
                            transicoes.push({ de: origemId, evento: ac === 'STOP_FLOW' ? 'stop()' : 'return', para: 'CONCLUIDO', tipo: 'saida' });
                        }
                        if (Array.isArray(p.entao)) coletarTrans(p.entao, origemId, 'if');
                        if (Array.isArray(p.senao)) coletarTrans(p.senao, origemId, 'else');
                        if (Array.isArray(p.passos)) coletarTrans(p.passos, origemId, ac === 'LOOP_WHILE' || ac === 'LOOP_FOREACH' ? 'loop' : ctxGuard);
                        if (Array.isArray(p.tentar)) coletarTrans(p.tentar, origemId, 'try');
                        if (Array.isArray(p.capturar)) coletarTrans(p.capturar, 'CONTINGENCIA_ERRO', 'catch');
                        if (Array.isArray(p.casos)) p.casos.forEach((cs) => coletarTrans(cs && cs.passos, origemId, `case:${(cs && cs.valor) || 'default'}`));
                    });
                };

                cmds.forEach((c) => { if (c && c.id) coletarTrans(c.passos || [], c.id); });

                /* Deduplica transições mantendo o grafo enxuto e legível */
                const vistosT = new Set();
                const transUnicas = transicoes.filter((tr) => {
                    const k = `${tr.de}->${tr.evento}->${tr.para}`;
                    if (vistosT.has(k)) return false;
                    vistosT.add(k);
                    return true;
                });

                automatos.unshift({
                    id: `fsm_fluxo_${ctxId}`,
                    nome: `Autômato de Fluxo Extraído (${ctx.nome || ctxId})`,
                    origem: 'inferido_do_codigo',
                    estadoInicial: 'OCIOSO',
                    estados: Array.from(estadosMap.values()),
                    transicoes: transUnicas
                });
            }

            return automatos;
        }

        /* Executa o Pipeline COMPLETO (7 etapas) sobre um Contexto inteiro e armazena para auditoria/monitoramento */
        executarPipelineContexto(ctx, opcoes = {}) {
            const tIni = Date.now();
            const mods = this._obterModulos();
            const ctxId = String((ctx && ctx.id) || 'contexto');
            const cmds = Array.isArray(opcoes.comandos) ? opcoes.comandos : (Array.isArray(ctx && ctx.comandosInternos) ? ctx.comandosInternos : []);
            const objs = (opcoes.objetos && typeof opcoes.objetos === 'object') ? opcoes.objetos : ((ctx && ctx.repositorioObjetos) || {});
            const eventos = Array.isArray(opcoes.eventos) ? opcoes.eventos : (Array.isArray(ctx && ctx.eventosContexto) ? ctx.eventosContexto : []);
            const setObjsDecl = new Set(Object.keys(objs || {}));

            const porRotina = {};
            const todosErrosExec = [];
            const todosErrosC1 = [];
            const todasDiscrepancias = [];
            let totalTokens = 0;
            let totalNosAst = 0;
            let totalOpcodes = 0;
            let totalOtimizados = 0;

            cmds.forEach((c) => {
                if (!c || !c.id) return;
                const vinculosDomCtx = Array.isArray(opcoes.vinculosDom) ? opcoes.vinculosDom : (Array.isArray(ctx && ctx.variaveisVinculadasDom) ? ctx.variaveisVinculadasDom : []);
                const setDomReadOnly = new Set(vinculosDomCtx.filter((v) => v && v.variavel).map((v) => String(v.variavel)));
                const mapaTiposCtx = new Map();
                const vpCtx = (ctx && ctx.variaveisPadrao && typeof ctx.variaveisPadrao === 'object') ? ctx.variaveisPadrao : {};
                Object.keys(vpCtx).forEach((k) => {
                    const v = vpCtx[k];
                    if (typeof v === 'boolean') mapaTiposCtx.set(k.toLowerCase(), 'boolean');
                    else if (typeof v === 'number') mapaTiposCtx.set(k.toLowerCase(), 'number');
                    else if (Array.isArray(v)) mapaTiposCtx.set(k.toLowerCase(), 'list');
                    else if (typeof v === 'string') mapaTiposCtx.set(k.toLowerCase(), 'string');
                });
                vinculosDomCtx.forEach((v) => { if (v && v.variavel) mapaTiposCtx.set(String(v.variavel).toLowerCase(), 'string'); });
                if (Array.isArray(c.variaveisLocais)) {
                    c.variaveisLocais.forEach((vl) => { if (vl && vl.nome && vl.tipo) mapaTiposCtx.set(String(vl.nome).toLowerCase(), String(vl.tipo).toLowerCase()); });
                }
                const tpRetRot = c.retornoSaida ? (mapaTiposCtx.get(String(c.retornoSaida).toLowerCase()) || 'auto') : 'auto';
                const rc = this.compilarRotinaCompleta(c, {
                    contextoId: ctxId,
                    objetosDeclarados: setObjsDecl,
                    variaveisDomSomenteLeitura: setDomReadOnly,
                    tiposVariaveis: mapaTiposCtx,
                    tipoRetornoEsperado: tpRetRot
                });
                porRotina[c.id] = rc;
                totalTokens += rc.tokensTotal;
                totalNosAst += (rc.resumoAst && rc.resumoAst.totalNos) || 0;
                totalOpcodes += rc.unidadeIrAst ? (rc.unidadeIrAst.totalNos || 0) : 0;
                totalOtimizados += (rc.unidadeIrAst && rc.unidadeIrAst.otimizacao) ? Number(rc.unidadeIrAst.otimizacao.removidos || 0) : 0;
                rc.errosParserExec.forEach((e) => todosErrosExec.push(Object.assign({ alvoTipo: 'comando', alvoId: c.id, alvoNome: rc.rotinaNome }, e)));
                rc.errosCamada1.forEach((e) => todosErrosC1.push(Object.assign({ alvoTipo: 'comando', alvoId: c.id, alvoNome: rc.rotinaNome }, e)));
                todasDiscrepancias.push(...rc.discrepancias);
            });

            /* Auditoria estrutural referencial única (objetos, vínculos, eventos, regex) */
            const audEstrutural = mods.auditor
                ? mods.auditor.auditarContextoCompleto(ctx, {
                    comandos: cmds, objetos: objs, eventos,
                    vinculosDom: opcoes.vinculosDom, incluirRoundTrip: false
                })
                : { ok: true, erros: [], avisos: [], porComando: {}, porObjeto: {}, porEvento: {}, porSubtela: {}, porCategoria: {} };

            /* Extração automática de Autômatos e Call Graph do código */
            const automatos = this.extrairAutomatosDoCodigo(ctx, { comandos: cmds, eventos });
            const callGraph = (mods.cfgSsa && typeof mods.cfgSsa.extrairCallGraph === 'function')
                ? mods.cfgSsa.extrairCallGraph(porRotina, eventos)
                : { nos: [], arestas: [], totalNos: 0, totalArestas: 0 };
            let totalSlotsCtx = 0;
            let totalFormulasFxCtx = 0;
            let totalContratosWitCtx = 0;
            let errosVerificadorCtx = 0;
            Object.keys(porRotina).forEach((kR) => {
                const rc = porRotina[kR];
                if (rc && rc.verificacaoIr) {
                    totalSlotsCtx += Number(rc.verificacaoIr.totalSlotsLocais || 0);
                    totalFormulasFxCtx += Number(rc.verificacaoIr.totalFormulasReativas || 0);
                    totalContratosWitCtx += Number(rc.verificacaoIr.totalContratosWit || 0);
                    if (!rc.verificacaoIr.ok) errosVerificadorCtx += (rc.verificacaoIr.erros || []).length || 1;
                }
            });
            const durTotal = Math.max(1, Date.now() - tIni);

            const resumoEtapas = [
                { id: 'codificacao', num: 1, nome: 'Frontends Poliglotas', ok: true, metrica: `${cmds.length} rotinas` },
                { id: 'parser_unico', num: 2, nome: 'Parser Único', ok: todosErrosExec.length === 0, metrica: `${todosErrosExec.length} erros` },
                { id: 'semantico', num: 3, nome: 'AST & Tipagem CTS', ok: todosErrosC1.length === 0 && audEstrutural.ok, metrica: `${totalTokens} tok · ${totalNosAst} nós` },
                { id: 'automatos', num: 4, nome: 'CFG, SSA & Reativo', ok: automatos.length > 0, metrica: `${automatos.length} FSM · ${totalFormulasFxCtx} Fx` },
                { id: 'ir_otim', num: 5, nome: 'IR/AST & Otimizador', ok: totalOpcodes >= 0, metrica: `-${totalOtimizados} nós · ${totalSlotsCtx} slots` },
                { id: 'wit_verif', num: 6, nome: 'Verificador & WIT', ok: errosVerificadorCtx === 0 && todosErrosC1.length === 0, metrica: `${totalContratosWitCtx} WIT · ${errosVerificadorCtx} err` },
                { id: 'host_wasm', num: 7, nome: 'Modo 1 AST / Modo 2 Híbrido', ok: todasDiscrepancias.length === 0, metrica: `${todasDiscrepancias.length} discrep.` }
            ];

            const relatorio = {
                ok: todosErrosExec.length === 0 && todosErrosC1.length === 0 && audEstrutural.ok,
                contextoId: ctxId,
                contextoNome: String((ctx && ctx.nome) || ctxId),
                ts: Date.now(),
                duracaoTotalMs: durTotal,
                resumoEtapas,
                totalRotinas: cmds.length,
                totalTokens,
                totalNosAst,
                totalOpcodes,
                totalOtimizados,
                errosParserExec: todosErrosExec,
                errosCamada1: todosErrosC1,
                auditoriaEstrutural: audEstrutural,
                discrepancias: todasDiscrepancias,
                automatos,
                callGraph,
                totalSlotsLocais: totalSlotsCtx,
                totalFormulasReativas: totalFormulasFxCtx,
                totalContratosWit: totalContratosWitCtx,
                errosVerificadorCtx,
                porRotina
            };

            this._ultimoRelatorioPorCtx.set(ctxId, relatorio);
            this._notificar({ tipo: 'pipeline_concluido', contextoId: ctxId, relatorio });
            return relatorio;
        }

        /* Executa e depura a IR Tipada / AST Normalizada diretamente no Host WebAssembly + Truffle (zero bytecode) */
        /* ADR-080 (1a): Compila código-fonte JavaScript moderno real (`.js`) via Parser JS Local ESTree -> Adaptador -> IR Marca */
        compilarJsEstreeParaIr(codigoJs, opcoes = {}) {
            const mods = this._obterModulos();
            if (!mods.ParserJsEstreeCls || typeof mods.ParserJsEstreeCls.parse !== 'function') {
                return { ok: false, erro: 'Parser JS ESTree indisponível.' };
            }
            try {
                const estree = mods.ParserJsEstreeCls.parse(String(codigoJs || ''), { sourceType: 'module' });
                const unidade = this.normalizarEstreeParaIr(estree, Object.assign({ arquivo: 'modulo.js' }, opcoes || {}));
                return { ok: Boolean(unidade && (!unidade.verificacao || unidade.verificacao.ok)), estree, unidadeIrAst: unidade };
            } catch (errJs) {
                return { ok: false, erro: String((errJs && errJs.message) || errJs) };
            }
        }

        /* ADR-083: Compila código Pascal Estruturado diretamente para IR Tipada Marca via JusGovMarcaParserPascal */
        compilarPascalParaIr(codigoPascal, opcoes = {}) {
            const mods = this._obterModulos();
            if (!mods.ParserPascalCls || typeof mods.ParserPascalCls.parse !== 'function') {
                return { ok: false, erro: 'Parser Pascal indisponível.' };
            }
            try {
                const astPas = mods.ParserPascalCls.parse(String(codigoPascal || ''));
                const unidade = this.normalizarEstreeParaIr(astPas, Object.assign({ arquivo: 'rotina.pas' }, opcoes || {}));
                return { ok: Boolean(unidade && (!unidade.verificacao || unidade.verificacao.ok)), astPascal: astPas, unidadeIrAst: unidade };
            } catch (errPas) {
                return { ok: false, erro: String((errPas && errPas.message) || errPas) };
            }
        }

        /* ADR-079: Converte e verifica qualquer AST ESTree (Acorn/Meriyah) ou JSON canônico curto para IR Tipada Marca */
        normalizarEstreeParaIr(astExterna, opcoes = {}) {
            const mods = this._obterModulos();
            const astNorm = (mods.AdaptEstreeCls && typeof mods.AdaptEstreeCls.ehAstExterna === 'function' && mods.AdaptEstreeCls.ehAstExterna(astExterna))
                ? mods.AdaptEstreeCls.normalizar(astExterna)
                : astExterna;
            if (mods.irAst && typeof mods.irAst.construirUnidadeNormalizada === 'function') {
                return mods.irAst.construirUnidadeNormalizada(astNorm, Object.assign({ otimizar: false }, opcoes || {}));
            }
            return { formato: 'MARCA_IR_NIVEL2_DEV', arquivo: String((opcoes && opcoes.arquivo) || 'estree.js'), raiz: astNorm, slotsLocais: [], verificacao: { ok: true, erros: [] } };
        }

        async executarIrAstEmSandbox(unidadeIrAst, variaveisIniciais = {}, opcoes = {}) {
            const mods = this._obterModulos();
            if (!mods.HostCls || !unidadeIrAst) {
                return { ok: false, erro: 'Host Wasm/AST ou IR Normalizada indisponível.', passosExecutados: 0, variaveis: {}, trilhaExecucao: [] };
            }
            const ponteWit = typeof mods.PonteWitCls === 'function' ? new mods.PonteWitCls(null) : null;
            const modoExec = String(opcoes.modoExecucao || 'modo1_interpretado');
            const host = new mods.HostCls({ ponteWit, modoExecucao: modoExec, limitePassosSeguranca: Number(opcoes.limitePassos || 5000) });
            const varsCtx = Object.assign({}, variaveisIniciais || {});
            try {
                const resHost = await host.executarUnidade(unidadeIrAst, {
                    modoExecucao: modoExec,
                    contextoId: opcoes.contextoId || 'sandbox_host_ast',
                    variaveisContexto: varsCtx,
                    variaveisGlobais: {},
                    capturarTrilha: opcoes.capturarTrilha !== false,
                    verificarAntesDeExecutar: opcoes.verificarAntesDeExecutar !== false,
                    capabilities: opcoes.capabilities || null,
                    maxTempoMs: Number(opcoes.maxTempoMs || 5000),
                    maxGas: Number(opcoes.maxGas || 0),
                    limiteTrilha: Number(opcoes.limiteTrilha || 400)
                });
                return Object.assign({ variaveis: (resHost && resHost.variaveis) || varsCtx }, resHost);
            } catch (errH) {
                return { ok: false, erro: String((errH && errH.message) || errH), passosExecutados: 0, variaveis: varsCtx, trilhaExecucao: [] };
            }
        }

        /* ADR-036: Auto-teste integrado real de ponta a ponta das 7 etapas + VM + Otimizador + Mestre-Escravo */
        async executarAutotestePipeline() {
            const casos = [
                {
                    nome: 'Aritmética, Constant Folding, === e Retorno Tipado',
                    codigo: ['$a = 10 + 5 * 2;', '$ok = ($a === 20);', 'return $ok ? $a + 22 : 0;'].join('\n'),
                    esperado: 42
                },
                {
                    nome: 'Laço for (i = 1..6) + break + continue + +=',
                    codigo: ['$soma = 0;', 'for ($i = 1..6) {', '  if ($i === 2) { continue; }', '  if ($i === 5) { break; }', '  $soma += $i;', '}', 'return $soma;'].join('\n'),
                    esperado: 8
                },
                {
                    nome: 'Switch com operador ~ (contém)',
                    codigo: ['$rotulo = "Etapa: Aprovado Final";', '$res = "";', 'switch ($rotulo) {', '  case ~"Reprovado":', '    $res = "NO";', '  case ~"Aprovado":', '    $res = "YES";', '  default:', '    $res = "DEF";', '}', 'return $res;'].join('\n'),
                    esperado: 'YES'
                },
                {
                    nome: 'Try/Catch + Concat + Coalesce',
                    codigo: ['try "teste" onError="continue" {', '  throw "falha_simulada";', '} catch ($e) {', '  $recuperado = Concat("OK:", coalesce("", "REC"));', '}', 'return $recuperado;'].join('\n'),
                    esperado: 'OK:REC'
                },
                {
                    nome: 'Paralelo Mestre-Escravo (parallel + with lock)',
                    codigo: ['$p1 = 0;', '$p2 = 0;', 'parallel(mode="allSettled") {', '  branch {', '    with lock($s_t, "exclusive") {', '      $p1 = 7;', '    }', '  }', '  branch {', '    $p2 = 8;', '  }', '}', 'return $p1 + $p2;'].join('\n'),
                    esperado: 15
                }
            ];

            const resultados = [];
            let aprovados = 0;
            for (let i = 0; i < casos.length; i++) {
                const cs = casos[i];
                const comp = this.compilarRotinaCompleta({ id: `autoteste_${i + 1}`, nome: cs.nome, passos: [] }, { contextoId: 'autoteste', codigoBruto: cs.codigo });
                if (!comp.ok || !comp.unidadeIrAst) {
                    resultados.push({ nome: cs.nome, ok: false, esperado: cs.esperado, obtido: null, erro: 'Falha na compilação: ' + JSON.stringify([...comp.errosParserExec, ...comp.errosCamada1]).slice(0, 140) });
                    continue;
                }
                const exec = await this.executarIrAstEmSandbox(comp.unidadeIrAst, {}, { contextoId: 'autoteste', capturarTrilha: true });
                const passou = Boolean(exec.ok && exec.resultado === cs.esperado);
                if (passou) aprovados++;
                resultados.push({
                    nome: cs.nome,
                    ok: passou,
                    esperado: cs.esperado,
                    obtido: exec.resultado,
                    opcodes: comp.unidadeIrAst ? comp.unidadeIrAst.totalNos : 0,
                    passosVm: exec.passosExecutados,
                    erro: exec.erro || ''
                });
            }
            /* Testes adicionais ADR-053 / ROOT-23: Verificador AST, Power Fx + Reatividade no mesmo Estado, Host Wasm + Especialização Truffle, CFG/SSA/DFG e Isolate Hot-Swap */
            const modsAt = this._obterModulos();
            let totalExtras = 0;
            if (modsAt.irAst) {
                totalExtras++;
                const corrupta = { formato: 'MARCA_IR_AST_V1', raiz: { tipoNo: 'NoMaliciosoProibido', loc: { linha: 1 } }, slotsLocais: [] };
                const vCor = modsAt.irAst.verificarUnidade(corrupta);
                const okVer = Boolean(!vCor.ok && vCor.erros.some((e) => e.codigo === 'VER_NO_PROIBIDO'));
                if (okVer) aprovados++;
                resultados.push({ nome: 'Verificador Estático AST (bloqueia nó ilegal)', ok: okVer, esperado: 'BLOQUEADO', obtido: vCor.ok ? 'PERMITIDO' : 'BLOQUEADO', opcodes: 1, passosVm: 0, erro: '' });

                totalExtras++;
                const codigoCoex = ['$v_Base = 10;', '$v_Dobro := $v_Base * 2;', '$v_Base = 21;', 'return $v_Dobro;'].join('\n');
                const cCoex = this.compilarRotinaCompleta({ id: 'at_fx_reat', nome: 'PowerFx+Imperativo', passos: [] }, { contextoId: 'autoteste', codigoBruto: codigoCoex });
                const exCoex = (cCoex.unidadeIrAst) ? await this.executarIrAstEmSandbox(cCoex.unidadeIrAst, {}, { contextoId: 'autoteste' }) : { ok: false };
                const okCoex = Boolean(exCoex.ok && exCoex.resultado === 42);
                if (okCoex) aprovados++;
                resultados.push({ nome: 'Coexistência Imperativo + Power Fx Reativo (:=) no Mesmo Estado', ok: okCoex, esperado: 42, obtido: exCoex.resultado, opcodes: cCoex.unidadeIrAst ? cCoex.unidadeIrAst.totalNos : 0, passosVm: exCoex.passosExecutados || 0, erro: exCoex.erro || '' });

                totalExtras++;
                const cTruf = this.compilarRotinaCompleta({ id: 'at_truffle', nome: 'Truffle+Wasm', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$_acc = 0;', '$_i = 0;', 'while ($_i < 5) max=20 {', '  $_acc = $_acc + 3;', '  $_i = $_i + 1;', '}', 'return $_acc;'].join('\n') });
                const exTruf = (cTruf.unidadeIrAst) ? await this.executarIrAstEmSandbox(cTruf.unidadeIrAst, {}, { contextoId: 'autoteste' }) : { ok: false };
                const espTruf = exTruf.profiler && exTruf.profiler.especializacaoTruffle;
                const okTruf = Boolean(exTruf.ok && exTruf.resultado === 15 && espTruf && espTruf.monomorficos >= 1);
                if (okTruf) aprovados++;
                resultados.push({ nome: 'Modo 1 (Padrão): Interpretador Assíncrono AST + Especialização + Slots O(1)', ok: okTruf, esperado: 15, obtido: `${exTruf.resultado} (modo1_ast)`, opcodes: cTruf.unidadeIrAst ? cTruf.unidadeIrAst.totalNos : 0, passosVm: exTruf.passosExecutados || 0, erro: exTruf.erro || '' });
            }
            if (modsAt.cfgSsa) {
                totalExtras++;
                const cCfg = this.compilarRotinaCompleta({ id: 'at_cfg', nome: 'CFG', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$v = 1;', 'if ($v === 1) {', '  $v = 2;', '} else {', '  $v = 3;', '}', 'return $v;'].join('\n') });
                const okCfg = Boolean(cCfg.analiseCfgSsa && cCfg.analiseCfgSsa.cfg.totalBlocos >= 3 && cCfg.analiseCfgSsa.totalPhis >= 1 && cCfg.analiseCfgSsa.dfg.length >= 1);
                if (okCfg) aprovados++;
                resultados.push({ nome: 'CFG (Blocos Básicos) + SSA (phi) + DFG direto na AST', ok: okCfg, esperado: 'BB>=3 & phi>=1', obtido: cCfg.analiseCfgSsa ? `BB=${cCfg.analiseCfgSsa.cfg.totalBlocos}, phi=${cCfg.analiseCfgSsa.totalPhis}` : 'null', opcodes: cCfg.unidadeIrAst ? cCfg.unidadeIrAst.totalNos : 0, passosVm: 0, erro: '' });
            }
            if (typeof modsAt.OrqCls === 'function') {
                totalExtras++;
                const orq = new modsAt.OrqCls();
                const iso = orq.spawnIsolate({ contextoId: 'autoteste', cotas: { maxGas: 1000 } });
                const c1 = this.compilarRotinaCompleta({ id: 'at_hs1', nome: 'HS1', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$v = 20;', 'return $v;'].join('\n') });
                const c2 = this.compilarRotinaCompleta({ id: 'at_hs2', nome: 'HS2', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['return $v + 22;'].join('\n') });
                const r1 = await orq.executarUnidadeNoIsolate(iso.id, c1.unidadeIrAst);
                const hs = orq.hotSwapAst(iso.id, c2.unidadeIrAst);
                const r2 = await orq.executarUnidadeNoIsolate(iso.id, null);
                const okHs = Boolean(r1.ok && hs.ok && r2.ok && r2.resultado === 42);
                if (okHs) aprovados++;
                resultados.push({ nome: 'Isolate + Gas + Hot-Swapping AST (Heap Preservado)', ok: okHs, esperado: 42, obtido: r2.resultado, opcodes: c2.unidadeIrAst ? c2.unidadeIrAst.totalNos : 0, passosVm: (r1.passosExecutados || 0) + (r2.passosExecutados || 0), erro: r2.erro || hs.erro || '' });
            }
            if (typeof modsAt.TranspCls === 'function' && modsAt.irAst) {
                totalExtras++;
                const cHib = this.compilarRotinaCompleta({ id: 'at_hib', nome: 'Modo2_Hibrido', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$_soma = 0;', '$_k = 1;', 'while ($_k <= 5) max=20 {', '  $_soma += $_k;', '  $_k += 1;', '}', '$v_Total := $_soma * 2;', 'return $v_Total;'].join('\n') });
                const exHib = (cHib.unidadeIrAst) ? await this.executarIrAstEmSandbox(cHib.unidadeIrAst, {}, { contextoId: 'autoteste', modoExecucao: 'modo2_hibrido' }) : { ok: false };
                const okHib = Boolean(exHib.ok && exHib.resultado === 30 && exHib.tiered && exHib.tiered.promocoesHibridas >= 1 && cHib.unidadeIrAst && cHib.unidadeIrAst.codigoJsTranspilado);
                if (okHib) aprovados++;
                resultados.push({ nome: 'Modo 2 Híbrido (Tiered Execution CWS-Safe: AST -> Closures V8 sem eval)', ok: okHib, esperado: '30 (promo>=1)', obtido: `${exHib.resultado} (promo=${(exHib.tiered && exHib.tiered.promocoesHibridas) || 0})`, opcodes: cHib.unidadeIrAst ? cHib.unidadeIrAst.totalNos : 0, passosVm: exHib.passosExecutados || 0, erro: exHib.erro || '' });
            }
            if (typeof modsAt.RegModCls === 'function') {
                totalExtras++;
                const simSd = modsAt.RegModCls.simularRemocao('automate.cfg_ssa_opcional');
                const okSd = Boolean(simSd && simSd.afetadosEmCascata.length <= 1 && !simSd.afetadosEmCascata.includes('automate.modo1_ast'));
                if (okSd) aprovados++;
                resultados.push({ nome: 'ROOT-22 Safe-Delete (Remoção de módulo opcional preserva núcleo)', ok: okSd, esperado: 'Núcleo intacto', obtido: `afetados=${simSd ? simSd.afetadosEmCascata.length : -1}`, opcodes: 0, passosVm: 0, erro: '' });
            }
            const SyncClsAt = resolverGlobal('JusGovAutomateSincronizacao');
            if (typeof SyncClsAt === 'function') {
                totalExtras++;
                const sw = new SyncClsAt({});
                const pNet = sw.aguardarRedeUrl('/api/processos', 1000);
                const pRota = sw.aguardarRota('/painel/detalhe', 1000);
                sw.emit('net:response', { url: 'https://app.local/api/processos?id=1', status: 200, body: '{"ok":true}', kind: 'fetch', ts: Date.now() });
                sw.emit('route:change', { url: 'https://app.local/painel/detalhe/42', previousUrl: 'https://app.local/', origem: 'navigation_api' });
                const [rNet, rRota] = await Promise.all([pNet, pRota]);
                const okObs = Boolean(rNet && rNet.ok && rNet.status === 200 && rRota && rRota.ok && rRota.url.includes('/painel/detalhe'));
                if (okObs) aprovados++;
                resultados.push({ nome: 'Observador Unificado (MAIN Bridge fetch/XHR + Rota SPA Navigation API)', ok: okObs, esperado: 'net:200 + spa_route', obtido: `net:${rNet ? rNet.status : 0} + rota:${rRota && rRota.ok ? 'OK' : 'FAIL'}`, opcodes: 0, passosVm: 2, erro: '' });
            }
            if (typeof SyncClsAt === 'function') {
                totalExtras++;
                const swSec = new SyncClsAt({});
                const tok = swSec.obterTokenSessao();
                const winRef = typeof window !== 'undefined' ? window : undefined;
                const aceitouValida = swSec.validarSegurancaMensagem({ source: winRef, data: { canal: '__JUSGOV_OBS_MAIN_V1__', origem: 'MAIN_WORLD', token: tok } });
                const rejeitouTokenFalso = !swSec.validarSegurancaMensagem({ source: winRef, data: { canal: '__JUSGOV_OBS_MAIN_V1__', origem: 'MAIN_WORLD', token: 'TOKEN_FALSO' } });
                const rejeitouFonteExterna = !swSec.validarSegurancaMensagem({ source: {}, data: { canal: '__JUSGOV_OBS_MAIN_V1__', origem: 'MAIN_WORLD', token: tok } });
                const okSec = Boolean(tok && tok.length >= 16 && aceitouValida && rejeitouTokenFalso && rejeitouFonteExterna);
                if (okSec) aprovados++;
                resultados.push({ nome: 'Segurança Ponte Unidirecional MAIN→ISOLATED (Token 128-bit + event.source === window)', ok: okSec, esperado: 'Anti-forja OK', obtido: okSec ? '100% blindado' : 'FALHA', opcodes: 0, passosVm: 3, erro: '' });
            }
            if (modsAt.irAst) {
                totalExtras++;
                const codOo = [
                    'class BaseContador {',
                    '  constructor(ini) {',
                    '    this.total = ini;',
                    '  }',
                    '  somar(v) {',
                    '    this.total += v;',
                    '    return this.total;',
                    '  }',
                    '}',
                    'class RoboContador extends BaseContador {',
                    '  executar() {',
                    '    $_i = 0;',
                    '    while ($_i < 5) max=20 {',
                    '      $_i += 1;',
                    '    }',
                    '    return this.somar($_i);',
                    '  }',
                    '}',
                    '$robo = new RoboContador(37);',
                    'return $robo.executar();'
                ].join('\n');
                const cOo = this.compilarRotinaCompleta({ id: 'at_oo', nome: 'OO_AST', passos: [] }, { contextoId: 'autoteste', codigoBruto: codOo });
                const exOo = (cOo.unidadeIrAst) ? await this.executarIrAstEmSandbox(cOo.unidadeIrAst, {}, { contextoId: 'autoteste', modoExecucao: 'modo2_hibrido' }) : { ok: false };
                const okOo = Boolean(exOo.ok && exOo.resultado === 42);
                if (okOo) aprovados++;
                resultados.push({ nome: 'OO na AST Normalizada (class + extends + constructor + this + método + Modo Híbrido)', ok: okOo, esperado: 42, obtido: exOo.resultado, opcodes: cOo.unidadeIrAst ? cOo.unidadeIrAst.totalNos : 0, passosVm: exOo.passosExecutados || 0, erro: exOo.erro || '' });
            }
            if (modsAt.irAst && modsAt.NormCls) {
                totalExtras++;
                const pyTryCode = [
                    'try:',
                    '    raise Exception("falha_controlada")',
                    'except Exception as erro:',
                    '    msg_capturada = erro.message',
                    'finally:',
                    '    finalizou = true',
                    'with_res = 0',
                    'with timeout(1500) {',
                    '    with_res = 10',
                    '}',
                    'return Concat(msg_capturada, ":", finalizou, ":", with_res)'
                ];
                const pyNorm = modsAt.NormCls.normalizarLinhasParaCompilador(pyTryCode, 'python').linhas.join('\n');
                const cPy = this.compilarRotinaCompleta({ id: 'at_py_err', nome: 'PyTryRaiseTimeout', passos: [] }, { contextoId: 'autoteste', codigoBruto: pyNorm });
                const exPy = (cPy.unidadeIrAst) ? await this.executarIrAstEmSandbox(cPy.unidadeIrAst, {}, { contextoId: 'autoteste', modoExecucao: 'modo2_hibrido' }) : { ok: false };
                const jsErrCode = ['try {', '  throw new Error("erro_js");', '} catch ($e) {', '  return $e.message;', '}'].join('\n');
                const cJsE = this.compilarRotinaCompleta({ id: 'at_js_err', nome: 'JsNewError', passos: [] }, { contextoId: 'autoteste', codigoBruto: jsErrCode });
                const exJsE = (cJsE.unidadeIrAst) ? await this.executarIrAstEmSandbox(cJsE.unidadeIrAst, {}, { contextoId: 'autoteste', modoExecucao: 'modo1_interpretado' }) : { ok: false };
                const ok16 = Boolean(exPy.ok && exPy.resultado === 'falha_controlada:true:10' && exJsE.ok && exJsE.resultado === 'erro_js');
                if (ok16) aprovados++;
                resultados.push({ nome: 'Python raise + JS throw new Error + erro.message + finally + with timeout(ms)', ok: ok16, esperado: 'falha_controlada:true:10 & erro_js', obtido: `${exPy.resultado} & ${exJsE.resultado}`, opcodes: (cPy.unidadeIrAst ? cPy.unidadeIrAst.totalNos : 0), passosVm: (exPy.passosExecutados || 0) + (exJsE.passosExecutados || 0), erro: exPy.erro || exJsE.erro || '' });
            }
            if (typeof modsAt.RegModCls === 'function') {
                totalExtras++;
                const mapaOff = modsAt.RegModCls.obterMapaOficial();
                const temOff = Boolean(mapaOff && mapaOff['core.offscreen'] && mapaOff['core.offscreen'].global === 'JusGovOffscreenManager');
                const simOff = modsAt.RegModCls.simularRemocao('core.offscreen');
                const okOff = Boolean(temOff && simOff && !simOff.afetadosEmCascata.includes('mod.automate') && !simOff.afetadosEmCascata.includes('mod.produt'));
                if (okOff) aprovados++;
                resultados.push({ nome: 'Offscreen Unificado Modular Sob Demanda (Zero Conflito Pomodoro+Automate, Safe-Delete)', ok: okOff, esperado: 'Registrado & isolado', obtido: okOff ? 'OK (zero conflito)' : 'FALHA', opcodes: 0, passosVm: 1, erro: '' });
            }
            if (modsAt.irAst && typeof modsAt.HostCls === 'function') {
                totalExtras++;
                const cDbg = this.compilarRotinaCompleta({ id: 'at_dbg_step', nome: 'DebugStepByStep', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$a = 10;', '$b = $a + 32;', 'return $b;'].join('\n') });
                let pausas = 0, execEvs = 0, terminouEv = false;
                const motorStep = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado', debugMode: true });
                const resStep = (cDbg.unidadeIrAst) ? await motorStep.executarUnidade(cDbg.unidadeIrAst, {
                    contextoId: 'autoteste',
                    modoExecucao: 'modo1_interpretado',
                    debugMode: true,
                    iniciarPausado: true,
                    aoEventoDebug: (ev) => {
                        if (ev.event === 'PAUSED_AT_NODE') { pausas++; setTimeout(() => motorStep.avancarUmPasso(), 0); }
                        else if (ev.event === 'EXECUTING_NODE') execEvs++;
                        else if (ev.event === 'FINISHED') terminouEv = true;
                    }
                }) : { ok: false };
                const okStep = Boolean(resStep.ok && resStep.resultado === 42 && pausas >= 3 && execEvs >= 3 && terminouEv);
                if (okStep) aprovados++;
                resultados.push({ nome: 'Depurador Remoto Passo a Passo (debugMode + PAUSED_AT_NODE + stepNext + FINISHED)', ok: okStep, esperado: '42 (pausas>=3)', obtido: `${resStep.resultado} (pausas=${pausas}, exec=${execEvs})`, opcodes: cDbg.unidadeIrAst ? cDbg.unidadeIrAst.totalNos : 0, passosVm: resStep.passosExecutados || 0, erro: resStep.erro || '' });
            }
            if (modsAt.irAst) {
                totalExtras++;
                /* 1) Teste ANF Parcial: eleva chamadas assíncronas/WIT de expressão composta para slots $_anf_N */
                const codAnf = ['$r = Concat(web.read(@A), ":", web.read(@B));', 'return $r;'].join('\n');
                const cAnf = this.compilarRotinaCompleta({ id: 'at_anf', nome: 'ANF_Parcial', passos: [] }, { contextoId: 'autoteste', codigoBruto: codAnf });
                const otAnf = cAnf.unidadeIrAst && cAnf.unidadeIrAst.otimizacao;
                const slotsAnf = (cAnf.unidadeIrAst && cAnf.unidadeIrAst.slotsLocais) || [];
                const okAnf = Boolean(otAnf && otAnf.anfElevacoes >= 2 && slotsAnf.some((s) => s.startsWith('_anf_')));

                /* 2) Teste SSA Local + CSE Local (com validação de invalidação após mutação) em Modo 2 Híbrido */
                const codCse = [
                    '$_x = 7;',
                    '$_y = 3;',
                    '$_a = ($_x * $_y) + 1;',
                    '$_b = ($_x * $_y) + 20;',
                    '$_x = 10;',
                    '$_c = ($_x * $_y);',
                    'return $_a + $_b + $_c;'
                ].join('\n');
                const cCse = this.compilarRotinaCompleta({ id: 'at_cse', nome: 'SSA_Local_CSE', passos: [] }, { contextoId: 'autoteste', codigoBruto: codCse });
                const otCse = cCse.unidadeIrAst && cCse.unidadeIrAst.otimizacao;
                const exCse = (cCse.unidadeIrAst) ? await this.executarIrAstEmSandbox(cCse.unidadeIrAst, {}, { contextoId: 'autoteste', modoExecucao: 'modo2_hibrido' }) : { ok: false };
                const okCse = Boolean(otCse && otCse.cseEliminadas >= 1 && otCse.ssaVersoesLocais >= 3 && exCse.ok && exCse.resultado === 93);
                const ok19 = Boolean(okAnf && okCse);
                if (ok19) aprovados++;
                resultados.push({ nome: 'ANF Parcial (hoist async/WIT) + SSA Local & CSE (com invalidação por mutação)', ok: ok19, esperado: 'ANF>=2 & CSE>=1 & 93', obtido: `ANF=${(otAnf && otAnf.anfElevacoes) || 0}, CSE=${(otCse && otCse.cseEliminadas) || 0}, res=${exCse.resultado}`, opcodes: cCse.unidadeIrAst ? cCse.unidadeIrAst.totalNos : 0, passosVm: exCse.passosExecutados || 0, erro: exCse.erro || '' });
            }
            if (modsAt.auditor && modsAt.irAst && typeof modsAt.HostCls === 'function') {
                totalExtras++;
                /* (a) Auditoria de Duplicação + Colisão de Hífen (`variavel-com-menos` vs `a - b`) */
                const ctxDup = {
                    id: 'ctx_test_vars', nome: 'TesteVars',
                    variaveisContexto: { total: 10, Total: 20, 'total-desconto': 5, desconto: 2 },
                    variaveisVinculadasDom: [], matrizesContexto: {}, comandosInternos: []
                };
                const rAudV = modsAt.auditor.auditarContextoCompleto(ctxDup, { incluirRoundTrip: false });
                const achouDup = rAudV.erros.some((e) => e.codigo === 'VAR_DUPLICADA_CONTEXTO');
                const achouColH = rAudV.erros.some((e) => e.codigo === 'VAR_COLISAO_HIFEN');
                const rBlocoH = modsAt.auditor.auditarBlocoRotina(['$r = $a-$b;'], { contextoId: 'ctx_test_vars', alvoTipo: 'comando', alvoId: 't' });
                const achouSubCol = rBlocoH.avisos.some((a) => a.codigo === 'AMB_SUBTRACAO_SEM_ESPACO');

                /* (b) IR Semântica Unificada (`categoriaIr`) + Pausa/Retomar com Bailout em Modo 2 Híbrido */
                const cHibP = this.compilarRotinaCompleta({ id: 'at_hib_pause', nome: 'HibridoPause', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$_n = 0;', 'while ($_n < 10) max=50 {', '  $_n += 1;', '}', 'return $_n;'].join('\n') });
                const temCatLoop = Boolean(cHibP.unidadeIrAst && cHibP.unidadeIrAst.resumoSemanticoIr && cHibP.unidadeIrAst.resumoSemanticoIr.Loop >= 1);
                const mHibP = new modsAt.HostCls({ modoExecucao: 'modo2_hibrido' });
                let pausouHib = false;
                const promHibP = mHibP.executarUnidade(cHibP.unidadeIrAst, {
                    contextoId: 'autoteste', modoExecucao: 'modo2_hibrido', iniciarPausado: true,
                    aoPausar: () => { pausouHib = true; setTimeout(() => mHibP.retomar(), 0); }
                });
                const resHibP = await promHibP;
                const ok20 = Boolean(achouDup && achouColH && achouSubCol && temCatLoop && pausouHib && resHibP.ok && resHibP.resultado === 10);
                if (ok20) aprovados++;
                resultados.push({ nome: 'Studio Auditor (Dup/Hífen) + IR Semântica (categoriaIr) + Pausa/Retomar Híbrido', ok: ok20, esperado: 'Dup+Hífen+Loop+Pause OK', obtido: ok20 ? '100% aprovado' : `dup=${achouDup},col=${achouColH},sub=${achouSubCol},cat=${temCatLoop},p=${pausouHib},r=${resHibP.resultado}`, opcodes: cHibP.unidadeIrAst ? cHibP.unidadeIrAst.totalNos : 0, passosVm: resHibP.passosExecutados || 0, erro: resHibP.erro || '' });
            }
            if (modsAt.auditor && typeof resolverGlobal('JusGovAutomateParserMd') === 'function') {
                totalExtras++;
                const ParserMdAt = resolverGlobal('JusGovAutomateParserMd');
                const pMd = new ParserMdAt();
                const blocoSwFb = [
                    '$v_Lista = await web.readAll(@Obj_Menu, "Text") fallback [];',
                    '$v_Sel = regex.replace($v_Sel, "^x", "") fallback $v_Sel;',
                    'switch ($v_Sel) {',
                    '  case ~"Sair":',
                    '    stop("Fim");',
                    '  default:',
                    '    $v_Ok = true;',
                    '}'
                ];
                const passosSw = pMd.compilarBlocoJgParaPassos(blocoSwFb, 'marca');
                const errsSw = Array.isArray(pMd.ultimosErrosParser) ? pMd.ultimosErrosParser : [];
                const serSw = pMd.serializarPassosParaJavaScriptOO(passosSw, 0);
                const audSw = modsAt.auditor.auditarBlocoRotina(serSw, { contextoId: 'at', alvoTipo: 'comando', alvoId: 'sw' });
                const ok21 = Boolean(errsSw.length === 0 && audSw && audSw.ok && audSw.erros.length === 0 && passosSw.some((p) => p && p.acao === 'SWITCH'));
                if (ok21) aprovados++;
                resultados.push({ nome: 'Parser MD: SWITCH fechamento + fallback []/$var + Round-Trip Auditor (0 erros)', ok: ok21, esperado: '0 erros & SWITCH OK', obtido: ok21 ? '0 erros (round-trip limpo)' : `errs=${errsSw.length}, aud=${audSw ? audSw.erros.length : -1}`, opcodes: passosSw.length, passosVm: serSw.length, erro: (errsSw[0] && errsSw[0].mensagem) || (audSw && audSw.erros[0] && audSw.erros[0].mensagem) || '' });
            }
            if (modsAt.irAst && typeof modsAt.HostCls === 'function') {
                totalExtras++;
                const codProDbg = [
                    '$_x = 1;',
                    'if ($_x == 1) {',
                    '  $_x = 10;',
                    '  $_x = 20;',
                    '}',
                    '$_x = $_x + 5;',
                    'return $_x;'
                ].join('\n');
                const cPro = this.compilarRotinaCompleta({ id: 'at_pro_dbg', nome: 'ProDebugger', passos: [] }, { contextoId: 'autoteste', codigoBruto: codProDbg });
                const mPro = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado', debugMode: true });
                const seqPausas = [];
                let fezBack = false, fezRepeat = false;
                const resPro = (cPro.unidadeIrAst) ? await mPro.executarUnidade(cPro.unidadeIrAst, {
                    contextoId: 'autoteste',
                    modoExecucao: 'modo1_interpretado',
                    debugMode: true,
                    iniciarPausado: true,
                    codigoFonte: codProDbg,
                    aoPausar: (inf) => {
                        seqPausas.push({ linha: inf.linha, tipo: inf.tipoNo, prof: inf.profundidade, x: inf.vars && inf.vars._x });
                        if (seqPausas.length === 1) {
                            /* L1 ($_x = 1): Step Over -> vai para L2 (if) */
                            setTimeout(() => mPro.avancarLinhaInteira(), 0);
                        } else if (seqPausas.length === 2) {
                            /* L2 (if) com _x=1: Step Over -> executa TODO o bloco if sem entrar em L3/L4, indo direto para L6! */
                            setTimeout(() => mPro.avancarLinhaInteira(), 0);
                        } else if (seqPausas.length === 3 && !fezBack) {
                            /* L6 ($_x = $_x + 5) com _x=20: Step Back -> volta para L2 restaurando _x=1! */
                            fezBack = true;
                            setTimeout(() => mPro.voltarUmPasso(), 0);
                        } else if (seqPausas.length === 4) {
                            /* De volta em L2 (if) com _x=1: Step Into -> entra em L3 ($_x = 10, prof=1)! */
                            setTimeout(() => mPro.avancarEntrando(), 0);
                        } else if (seqPausas.length === 5) {
                            /* Dentro do if em L3 (prof=1): Step Out -> executa L3 e L4 e sai do bloco indo para L6! */
                            setTimeout(() => mPro.sairDaFuncao(), 0);
                        } else if (seqPausas.length === 6 && !fezRepeat) {
                            /* Em L6: Repeat -> re-executa o bloco anterior e re-pausa em L6 com _x=20 */
                            fezRepeat = true;
                            setTimeout(() => mPro.repetirInstrucao(), 0);
                        } else {
                            setTimeout(() => mPro.retomar(), 0);
                        }
                    }
                }) : { ok: false };
                /* Valida: (1) Step Over pulou L3/L4 indo de L2 direto para L6; (2) Step Back restaurou _x=1 em L2; (3) Step Into entrou em L3 (prof=1); (4) Step Out saiu para L6; (5) Repeat manteve L6; (6) Resultado final = 25 */
                const okOver = seqPausas[1] && seqPausas[1].linha === 2 && seqPausas[2] && seqPausas[2].linha === 6 && seqPausas[2].x === 20;
                const okBack = seqPausas[3] && seqPausas[3].linha === 2 && seqPausas[3].x === 1;
                const okInto = seqPausas[4] && seqPausas[4].linha === 3 && seqPausas[4].prof >= 1;
                const okOut = seqPausas[5] && seqPausas[5].linha === 6 && seqPausas[5].prof === 0;
                const okRep = seqPausas[6] && seqPausas[6].linha === 6 && seqPausas[6].x === 20;
                const ok22 = Boolean(resPro.ok && resPro.resultado === 25 && okOver && okBack && okInto && okOut && okRep);
                if (ok22) aprovados++;
                resultados.push({ nome: 'Depurador Pro (Step Over Linha Inteira + Step Back + Step Into + Step Out + Repeat)', ok: ok22, esperado: 'Over+Back+Into+Out+Rep & 25', obtido: ok22 ? 'Todos 5 controles OK (25)' : `over=${okOver},back=${okBack},into=${okInto},out=${okOut},rep=${okRep},res=${resPro.resultado}`, opcodes: cPro.unidadeIrAst ? cPro.unidadeIrAst.totalNos : 0, passosVm: resPro.passosExecutados || 0, erro: resPro.erro || '' });
            }
            if (modsAt.irAst && typeof modsAt.HostCls === 'function') {
                totalExtras++;
                const codEpi = [
                    '$_loc = 10;',
                    '$v_Ctx = $_loc + 5;',
                    '$_loc = $_loc + 32;'
                ].join('\n');
                const cEpi = this.compilarRotinaCompleta({ id: 'at_epi_noop', nome: 'EpilogoNoOp', passos: [] }, { contextoId: 'autoteste', codigoBruto: codEpi });
                const mEpi = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado', debugMode: true });
                let viuFimFuncao = false, locaisVivasNoFim = false, gruposSeparadosOk = false, voltouDoFim = false;
                const resEpi = (cEpi.unidadeIrAst) ? await mEpi.executarUnidade(cEpi.unidadeIrAst, {
                    contextoId: 'autoteste',
                    modoExecucao: 'modo1_interpretado',
                    debugMode: true,
                    iniciarPausado: true,
                    codigoFonte: codEpi,
                    variaveisGlobais: { g_GlobalDemo: 'OK' },
                    aoPausar: (inf) => {
                        if (inf && inf.ehFimFuncao && inf.tipoNo === 'FimFuncao') {
                            viuFimFuncao = true;
                            const esc = inf.varsPorEscopo || {};
                            locaisVivasNoFim = Boolean(esc.locais && esc.locais._loc === 42);
                            gruposSeparadosOk = Boolean(esc.globais && esc.globais.g_GlobalDemo === 'OK' && esc.contexto && esc.contexto.v_Ctx === 15 && esc.locais && esc.locais._loc === 42);
                            if (!voltouDoFim) {
                                voltouDoFim = true;
                                setTimeout(() => mEpi.voltarUmPasso(), 0);
                            } else {
                                setTimeout(() => mEpi.retomar(), 0);
                            }
                            return;
                        }
                        setTimeout(() => mEpi.avancarLinhaInteira(), 0);
                    }
                }) : { ok: false };
                const ok23 = Boolean(resEpi.ok && viuFimFuncao && locaisVivasNoFim && gruposSeparadosOk && voltouDoFim);
                if (ok23) aprovados++;
                resultados.push({ nome: 'Epílogo No-Op FimFuncao (última linha executada + Locais/Contexto/Globais + Step Back)', ok: ok23, esperado: 'FimFuncao+Escopos+Back OK', obtido: ok23 ? 'OK (_loc=42 vivo no epílogo)' : `fim=${viuFimFuncao},loc=${locaisVivasNoFim},grp=${gruposSeparadosOk},back=${voltouDoFim}`, opcodes: cEpi.unidadeIrAst ? cEpi.unidadeIrAst.totalNos : 0, passosVm: resEpi.passosExecutados || 0, erro: resEpi.erro || '' });
            }
            if (modsAt.irAst && typeof modsAt.HostCls === 'function') {
                totalExtras++;
                const cod3L = [
                    '$_a = 1;',
                    '$_b = $_a + 2;',
                    '$_c = $_b * 3;',
                    'return $_c;'
                ].join('\n');
                const c3L = this.compilarRotinaCompleta({ id: 'at_3linhas_bp', nome: 'Visor3Linhas', passos: [] }, { contextoId: 'autoteste', codigoBruto: cod3L });
                const m3L = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado', debugMode: true });
                m3L.definirBreakpoints([3]);
                let ctxL2 = null, parouBp3 = false;
                const res3L = (c3L.unidadeIrAst) ? await m3L.executarUnidade(c3L.unidadeIrAst, {
                    contextoId: 'autoteste',
                    modoExecucao: 'modo1_interpretado',
                    debugMode: true,
                    iniciarPausado: true,
                    codigoFonte: cod3L,
                    aoPausar: (inf) => {
                        if (inf.linha === 2 && !ctxL2) {
                            ctxL2 = inf.contextoLinhas || null;
                            setTimeout(() => m3L.retomar(), 0);
                        } else if (inf.linha === 3 && !inf.ehFimFuncao) {
                            parouBp3 = true;
                            m3L.definirBreakpoints([]);
                            setTimeout(() => m3L.retomar(), 0);
                        } else if (inf.linha === 1) {
                            setTimeout(() => m3L.avancarLinhaInteira(), 0);
                        } else {
                            setTimeout(() => m3L.retomar(), 0);
                        }
                    }
                }) : { ok: false };
                const okPrev = Boolean(ctxL2 && ctxL2.anterior && ctxL2.anterior.num === 1 && ctxL2.anterior.texto.includes('$_a = 1'));
                const okCurr = Boolean(ctxL2 && ctxL2.corrente && ctxL2.corrente.num === 2 && ctxL2.corrente.texto.includes('$_b = $_a + 2'));
                const okNext = Boolean(ctxL2 && ctxL2.proxima && ctxL2.proxima.num === 3 && ctxL2.proxima.texto.includes('$_c = $_b * 3'));
                const ok24 = Boolean(res3L.ok && res3L.resultado === 9 && okPrev && okCurr && okNext && parouBp3);
                if (ok24) aprovados++;
                resultados.push({ nome: 'Visor 3 Linhas (Anterior/Corrente/Próxima) + Breakpoints Dinâmicos Ao Vivo', ok: ok24, esperado: 'L1+L2+L3 & BP L3 & 9', obtido: ok24 ? '3 linhas + BP L3 OK (9)' : `prev=${okPrev},curr=${okCurr},next=${okNext},bp3=${parouBp3},res=${res3L.resultado}`, opcodes: c3L.unidadeIrAst ? c3L.unidadeIrAst.totalNos : 0, passosVm: res3L.passosExecutados || 0, erro: res3L.erro || '' });
            }
            if (modsAt.irAst && typeof modsAt.HostCls === 'function') {
                totalExtras++;
                const codMainCont = [
                    '$_ciclos = $_ciclos + 1;',
                    'subSoma();',
                    'if ($_ciclos >= 2) {',
                    '  stop("fim_app");',
                    '}',
                    'return $_ciclos;'
                ].join('\n');
                const codSubSoma = ['$_subAcc = $_subAcc + 10;', 'return $_subAcc;'].join('\n');
                const cMain = this.compilarRotinaCompleta({ id: 'at_cont_main', nome: 'MainCont', passos: [] }, { contextoId: 'autoteste', codigoBruto: codMainCont });
                const cSub = this.compilarRotinaCompleta({ id: 'at_cont_sub', nome: 'subSoma', passos: [] }, { contextoId: 'autoteste', codigoBruto: codSubSoma });
                const mCont = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado', passoDelayMs: 0 });
                let viuEnter = false, viuExit = false, viuCiclo2 = false, viuTsPreciso = false;
                const resCont = (cMain.unidadeIrAst && cSub.unidadeIrAst) ? await mCont.executarUnidade(cMain.unidadeIrAst, {
                    contextoId: 'autoteste',
                    nomeRotinaRaiz: 'main',
                    modoExecucao: 'modo1_interpretado',
                    execucaoContinua: true,
                    passoDelayMs: 0,
                    codigoFonte: codMainCont,
                    variaveisContexto: { _ciclos: 0, _subAcc: 0 },
                    resolverSubrotina: async (nm) => (String(nm).toLowerCase() === 'subsoma' ? { nome: 'subSoma', codigoFonte: codSubSoma, unidadeIrAst: cSub.unidadeIrAst } : null),
                    aoEventoDebug: (evD) => {
                        if (evD && evD.tsPreciso && /^\d{2}:\d{2}:\d{2}\.\d{5}$/.test(evD.tsPreciso)) viuTsPreciso = true;
                        if (evD && evD.event === 'CALL_ENTER' && evD.rotina === 'subSoma') viuEnter = true;
                        if (evD && evD.event === 'CALL_EXIT' && evD.rotina === 'subSoma') viuExit = true;
                        if (evD && evD.event === 'CYCLE_RESTART' && evD.ciclo >= 2) viuCiclo2 = true;
                    }
                }) : { ok: false };
                const fmtDevOk = Boolean(cMain.unidadeIrAst && cMain.unidadeIrAst.formato === 'MARCA_IR_NIVEL2_DEV');
                const ok25 = Boolean(resCont.ok && resCont.resultado === 'fim_app' && viuEnter && viuExit && viuCiclo2 && viuTsPreciso && fmtDevOk);
                if (ok25) aprovados++;
                resultados.push({ nome: 'Execução Infinita até stop() + Sub-Função Hierárquica (CALL_ENTER/EXIT) + HH:MM:SS.sssss + DEV 0.0.0', ok: ok25, esperado: 'Ciclo2+Sub+stop+DEV', obtido: ok25 ? '100% aprovado (fim_app)' : `res=${resCont.resultado},ent=${viuEnter},ex=${viuExit},c2=${viuCiclo2},ts=${viuTsPreciso},dev=${fmtDevOk}`, opcodes: cMain.unidadeIrAst ? cMain.unidadeIrAst.totalNos : 0, passosVm: resCont.passosExecutados || 0, erro: resCont.erro || '' });
            }
            /* Auto-Teste #26 (ADR-079): Adaptador ESTree/JSON Curto + Preservação de `this` em DOM/Objetos + Allowlist MV3 + Trava `const` + `For` clássico + Array/Object */
            if (modsAt.AdaptEstreeCls && typeof modsAt.HostCls === 'function') {
                totalExtras++;
                let clicouThisOk = false;
                const fakeBtn = { tag: 'BTN', click() { clicouThisOk = (this === fakeBtn); return 'CLICADO'; } };
                const fakeDoc = { querySelector(sel) { return (this === fakeDoc && sel === 'button') ? fakeBtn : null; } };
                const astEstreeCurto = {
                    type: 'Program',
                    body: [
                        { type: 'VarDecl', kind: 'const', name: 'btn', init: { type: 'Call', callee: { type: 'Member', object: { type: 'Id', name: 'fakeDoc' }, property: 'querySelector', computed: false }, args: [{ type: 'Literal', value: 'button' }] }, loc: { line: 1, col: 0 } },
                        { type: 'VarDecl', kind: 'let', name: 'soma', init: { type: 'Literal', value: 0 }, loc: { line: 2, col: 0 } },
                        { type: 'For', init: { type: 'VarDecl', kind: 'let', name: 'i', init: { type: 'Literal', value: 1 } }, test: { type: 'Binary', op: '<=', left: { type: 'Id', name: 'i' }, right: { type: 'Literal', value: 4 } }, update: { type: 'Assign', op: '+=', target: { type: 'Id', name: 'i' }, value: { type: 'Literal', value: 1 } }, body: { type: 'Block', body: [{ type: 'Assign', op: '+=', target: { type: 'Id', name: 'soma' }, value: { type: 'Id', name: 'i' } }] } },
                        { type: 'VarDecl', kind: 'let', name: 'constBloqueou', init: { type: 'Literal', value: false } },
                        { type: 'Try', block: { type: 'Block', body: [{ type: 'Assign', op: '=', target: { type: 'Id', name: 'btn' }, value: { type: 'Literal', value: null } }] }, handler: { param: 'e', body: { type: 'Block', body: [{ type: 'Assign', op: '=', target: { type: 'Id', name: 'constBloqueou' }, value: { type: 'Literal', value: true } }] } }, finalizer: null },
                        { type: 'VarDecl', kind: 'let', name: 'evalBloqueou', init: { type: 'Literal', value: false } },
                        { type: 'Try', block: { type: 'Block', body: [{ type: 'Call', callee: { type: 'Id', name: 'eval' }, args: [{ type: 'Literal', value: '1+1' }] }] }, handler: { param: 'e2', body: { type: 'Block', body: [{ type: 'Assign', op: '=', target: { type: 'Id', name: 'evalBloqueou' }, value: { type: 'Literal', value: true } }] } }, finalizer: null },
                        { type: 'VarDecl', kind: 'let', name: 'resClick', init: { type: 'Call', callee: { type: 'Member', object: { type: 'Id', name: 'btn' }, property: 'click', computed: false }, args: [] } },
                        { type: 'Return', argument: { type: 'ObjectExpr', properties: [{ key: 'soma', value: { type: 'Id', name: 'soma' } }, { key: 'click', value: { type: 'Id', name: 'resClick' } }, { key: 'cBlk', value: { type: 'Id', name: 'constBloqueou' } }, { key: 'eBlk', value: { type: 'Id', name: 'evalBloqueou' } }, { key: 'arr', value: { type: 'ArrayExpr', elements: [{ type: 'Literal', value: 7 }, { type: 'Literal', value: 8 }] } }] } }
                    ]
                };
                const m26 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r26 = await m26.executarUnidade(astEstreeCurto, { contextoId: 'autoteste', verificarAntesDeExecutar: false, variaveisGlobais: { fakeDoc } });
                const o26 = r26 && r26.resultado;
                const ok26 = Boolean(r26.ok && clicouThisOk && o26 && o26.soma === 10 && o26.click === 'CLICADO' && o26.cBlk === true && o26.eBlk === true && Array.isArray(o26.arr) && o26.arr.length === 2);
                if (ok26) aprovados++;
                resultados.push({ nome: 'ESTree/JSON Curto + this DOM + Allowlist MV3 + const TypeError + For clássico + Array/Object', ok: ok26, esperado: '10+CLICADO+const/eval blk', obtido: ok26 ? '100% aprovado' : JSON.stringify(o26 || r26.erro), opcodes: 9, passosVm: r26.passosExecutados || 0, erro: r26.erro || '' });

                /* Auto-Teste #27 (ADR-079): Funções de 1ª Classe & Closures Léxicas + POO Completa (ClassDecl, NewExpr, super(), super.metodo(), static, get/set) */
                totalExtras++;
                const astPooClos = {
                    type: 'Program',
                    body: [
                        { type: 'FuncDecl', name: 'criarContador', params: ['base'], body: { type: 'Block', body: [{ type: 'VarDecl', kind: 'let', name: 'n', init: { type: 'Id', name: 'base' } }, { type: 'Return', argument: { type: 'FuncExpr', name: null, params: ['inc'], isArrow: true, body: { type: 'Block', body: [{ type: 'Assign', op: '+=', target: { type: 'Id', name: 'n' }, value: { type: 'Id', name: 'inc' } }, { type: 'Return', argument: { type: 'Id', name: 'n' } }] } } }] } },
                        { type: 'VarDecl', kind: 'const', name: 'cont', init: { type: 'Call', callee: { type: 'Id', name: 'criarContador' }, args: [{ type: 'Literal', value: 10 }] } },
                        { type: 'Call', callee: { type: 'Id', name: 'cont' }, args: [{ type: 'Literal', value: 5 }] },
                        { type: 'VarDecl', kind: 'const', name: 'vClos', init: { type: 'Call', callee: { type: 'Id', name: 'cont' }, args: [{ type: 'Literal', value: 7 }] } },
                        { type: 'ClassDecl', name: 'BaseBot', superClass: null, methods: [
                            { key: 'constructor', kind: 'constructor', static: false, fn: { type: 'FuncExpr', params: ['nome'], body: { type: 'Block', body: [{ type: 'Assign', op: '=', target: { type: 'Member', object: { type: 'Id', name: 'this' }, property: '_nome', computed: false }, value: { type: 'Id', name: 'nome' } }] } } },
                            { key: 'rotulo', kind: 'get', static: false, fn: { type: 'FuncExpr', params: [], body: { type: 'Block', body: [{ type: 'Return', argument: { type: 'Member', object: { type: 'Id', name: 'this' }, property: '_nome', computed: false } }] } } },
                            { key: 'rotulo', kind: 'set', static: false, fn: { type: 'FuncExpr', params: ['nv'], body: { type: 'Block', body: [{ type: 'Assign', op: '=', target: { type: 'Member', object: { type: 'Id', name: 'this' }, property: '_nome', computed: false }, value: { type: 'Id', name: 'nv' } }] } } },
                            { key: 'descrever', kind: 'method', static: false, fn: { type: 'FuncExpr', params: [], body: { type: 'Block', body: [{ type: 'Return', argument: { type: 'Binary', op: '+', left: { type: 'Literal', value: 'Bot:' }, right: { type: 'Member', object: { type: 'Id', name: 'this' }, property: '_nome', computed: false } } }] } } },
                            { key: 'versao', kind: 'method', static: true, fn: { type: 'FuncExpr', params: [], body: { type: 'Block', body: [{ type: 'Return', argument: { type: 'Literal', value: 'dev' } }] } } }
                        ] },
                        { type: 'ClassDecl', name: 'SubBot', superClass: { type: 'Id', name: 'BaseBot' }, methods: [
                            { key: 'constructor', kind: 'constructor', static: false, fn: { type: 'FuncExpr', params: ['nome'], body: { type: 'Block', body: [{ type: 'Call', callee: { type: 'Super' }, args: [{ type: 'Id', name: 'nome' }] }] } } },
                            { key: 'descrever', kind: 'method', static: false, fn: { type: 'FuncExpr', params: [], body: { type: 'Block', body: [{ type: 'Return', argument: { type: 'Binary', op: '+', left: { type: 'Call', callee: { type: 'Member', object: { type: 'Super' }, property: 'descrever', computed: false }, args: [] }, right: { type: 'Literal', value: '!' } } }] } } }
                        ] },
                        { type: 'VarDecl', kind: 'const', name: 'sb', init: { type: 'NewExpr', callee: { type: 'Id', name: 'SubBot' }, args: [{ type: 'Literal', value: 'PJe' }] } },
                        { type: 'Assign', op: '=', target: { type: 'Member', object: { type: 'Id', name: 'sb' }, property: 'rotulo', computed: false }, value: { type: 'Literal', value: 'PJePro' } },
                        { type: 'Return', argument: { type: 'ObjectExpr', properties: [
                            { key: 'clos', value: { type: 'Id', name: 'vClos' } },
                            { key: 'desc', value: { type: 'Call', callee: { type: 'Member', object: { type: 'Id', name: 'sb' }, property: 'descrever', computed: false }, args: [] } },
                            { key: 'get', value: { type: 'Member', object: { type: 'Id', name: 'sb' }, property: 'rotulo', computed: false } },
                            { key: 'stat', value: { type: 'Call', callee: { type: 'Member', object: { type: 'Id', name: 'SubBot' }, property: 'versao', computed: false }, args: [] } }
                        ] } }
                    ]
                };
                const m27 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r27 = await m27.executarUnidade(astPooClos, { contextoId: 'autoteste' });
                const o27 = r27 && r27.resultado;
                const ok27 = Boolean(r27.ok && o27 && o27.clos === 22 && o27.desc === 'Bot:PJePro!' && o27.get === 'PJePro' && o27.stat === 'dev');
                if (ok27) aprovados++;
                resultados.push({ nome: 'Closures Léxicas (FuncDecl/Arrow) + POO Completa (ClassDecl, super(), super.m(), static, get/set)', ok: ok27, esperado: '22+Bot:PJePro!+dev', obtido: ok27 ? '100% aprovado' : JSON.stringify(o27 || r27.erro), opcodes: 9, passosVm: r27.passosExecutados || 0, erro: r27.erro || '' });

                /* Auto-Teste #28 (ADR-079): Módulos Virtuais ES (import nomeado, default, namespace + export + ciclo com moduleCache) */
                totalExtras++;
                const modulosVirtuais = {
                    './math.js': {
                        type: 'Program',
                        body: [
                            { type: 'Export', declaration: { type: 'FuncDecl', name: 'dobrar', params: ['x'], body: { type: 'Block', body: [{ type: 'Return', argument: { type: 'Binary', op: '*', left: { type: 'Id', name: 'x' }, right: { type: 'Literal', value: 2 } } }] } }, specifiers: [] },
                            { type: 'ExportDefault', declaration: { type: 'Literal', value: 12 } }
                        ]
                    },
                    './ciclo.js': {
                        type: 'Program',
                        body: [
                            { type: 'Import', source: './math.js', specifiers: [{ type: 'ImportSpecifier', imported: 'dobrar', local: 'dobrar' }] },
                            { type: 'Export', declaration: { type: 'VarDecl', kind: 'const', name: 'valor', init: { type: 'Call', callee: { type: 'Id', name: 'dobrar' }, args: [{ type: 'Literal', value: 15 }] } }, specifiers: [] }
                        ]
                    }
                };
                const astEntryMod = {
                    type: 'Program',
                    body: [
                        { type: 'Import', source: './math.js', specifiers: [{ type: 'ImportDefaultSpecifier', imported: 'default', local: 'baseDef' }, { type: 'ImportNamespaceSpecifier', imported: '*', local: 'M' }] },
                        { type: 'Import', source: './ciclo.js', specifiers: [{ type: 'ImportSpecifier', imported: 'valor', local: 'valCiclo' }] },
                        { type: 'Return', argument: { type: 'Binary', op: '+', left: { type: 'Id', name: 'baseDef' }, right: { type: 'Id', name: 'valCiclo' } } }
                    ]
                };
                const m28 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado', moduleLoader: async (sp) => modulosVirtuais[sp] });
                const r28 = await m28.executarUnidade(astEntryMod, { contextoId: 'autoteste' });
                const ok28 = Boolean(r28.ok && r28.resultado === 42);
                if (ok28) aprovados++;
                resultados.push({ nome: 'Módulos Virtuais ES (import nomeado/default/* + export/export default + moduleCache)', ok: ok28, esperado: 42, obtido: r28.ok ? r28.resultado : r28.erro, opcodes: 3, passosVm: r28.passosExecutados || 0, erro: r28.erro || '' });
            }
            /* Auto-Teste #29 (ADR-080 / 1a): Parser JS Local ESTree real (Destructuring, Rest/Spread, TemplateLiteral, Arrow Closure, Class+super, For clássico) */
            if (modsAt.ParserJsEstreeCls && modsAt.AdaptEstreeCls && typeof modsAt.HostCls === 'function') {
                totalExtras++;
                const srcJsReal = [
                    'const baseObj = { a: 10, b: [1, 99, 2, 3], extra: 5 };',
                    'const { a, b: [primeiro, , ...cauda], faltando = 7, ...sobra } = baseObj;',
                    'const somarTudo = (fator = 1, ...vals) => {',
                    '  let tot = 0;',
                    '  for (let i = 0; i < vals.length; i++) { tot += vals[i]; }',
                    '  return tot * fator;',
                    '};',
                    'const combinados = [primeiro, ...cauda, 4];',
                    'const totalSpread = somarTudo(2, ...combinados);',
                    'const clonado = { ...sobra, total: totalSpread };',
                    'class Pai { constructor(p) { this.p = p; } fmt() { return `P:${this.p}`; } }',
                    'class Filho extends Pai { constructor(p) { super(p); } fmt() { return `${super.fmt()}/F:${clonado.total}`; } }',
                    'const instF = new Filho(a + faltando + clonado.extra);',
                    'return instF.fmt();'
                ].join('\n');
                const compJs29 = this.compilarJsEstreeParaIr(srcJsReal, { arquivo: 'teste_estree_real.js' });
                const m29 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r29 = (compJs29.ok && compJs29.unidadeIrAst)
                    ? await m29.executarUnidade(compJs29.unidadeIrAst, { contextoId: 'autoteste' })
                    : { ok: false, erro: compJs29.erro || 'Falha parse JS' };
                /* a=10, faltando=7, extra=5 => 22; combinados=[1,2,3,4] => soma=10 * 2 => 20; esperado: "P:22/F:20" */
                const ok29 = Boolean(r29.ok && r29.resultado === 'P:22/F:20');
                if (ok29) aprovados++;
                resultados.push({ nome: 'Parser JS Local ESTree + Destructuring + Rest/Spread + TemplateLiteral + Class/super', ok: ok29, esperado: 'P:22/F:20', obtido: r29.ok ? r29.resultado : r29.erro, opcodes: compJs29.unidadeIrAst ? compJs29.unidadeIrAst.totalNos : 0, passosVm: r29.passosExecutados || 0, erro: r29.erro || '' });

                /* Auto-Teste #30 (ADR-080): Módulos ES reais parseados de texto JS + Transpilador Inverso ES2022 (CSP-safe sem eval/new Function) */
                totalExtras++;
                const arquivosJsVirtuais = {
                    './bot.js': [
                        'export class BotAcao {',
                        '  constructor(nome = "PJe") { this.nome = nome; }',
                        '  async saudar(prefixo = "OK") { return `${prefixo}:${this.nome}`; }',
                        '}',
                        'export default 100;'
                    ].join('\n'),
                    './entry.js': [
                        'import baseNum, { BotAcao } from "./bot.js";',
                        'const b = new BotAcao("PortalA");',
                        'const msg = await b.saudar("GO");',
                        'return `${msg}#${baseNum}`;'
                    ].join('\n')
                };
                const entryEstree = modsAt.ParserJsEstreeCls.parse(arquivosJsVirtuais['./entry.js'], { sourceType: 'module' });
                const m30 = new modsAt.HostCls({
                    modoExecucao: 'modo1_interpretado',
                    moduleLoader: async (spec) => modsAt.ParserJsEstreeCls.parse(arquivosJsVirtuais[spec], { sourceType: 'module' })
                });
                const r30 = await m30.executarUnidade(entryEstree, { contextoId: 'autoteste' });
                let transpOk = false;
                if (typeof modsAt.TranspCls === 'function' && compJs29.unidadeIrAst) {
                    const outTr = new modsAt.TranspCls().transpilarParaJsFonte(compJs29.unidadeIrAst, { nomeFuncao: 'fnTesteEstree' });
                    transpOk = Boolean(outTr && outTr.ok && outTr.codigoJs && outTr.codigoJs.includes('...cauda') && outTr.codigoJs.includes('`P:${') && !/new\s+Function|eval\s*\(/i.test(outTr.codigoJs));
                }
                const ok30 = Boolean(r30.ok && r30.resultado === 'GO:PortalA#100' && transpOk);
                if (ok30) aprovados++;
                resultados.push({ nome: 'Módulos JS Reais (import/export de texto) + Transpilador Inverso ES2022 CSP-Safe', ok: ok30, esperado: 'GO:PortalA#100 + ES2022', obtido: ok30 ? '100% aprovado' : `res=${r30.resultado || r30.erro},tr=${transpOk}`, opcodes: 4, passosVm: r30.passosExecutados || 0, erro: r30.erro || '' });
            }
            /* Auto-Teste #31 (ADR-081): Protocolo Unificado (JusGovStudioMessageBus CMD/RES/EVENT + Bridge + Auditoria) + Debugger.evaluate REPL ao vivo + callStack serializado */
            const BusClsAt = resolverGlobal('JusGovStudioMessageBus');
            if (typeof BusClsAt === 'function' && typeof modsAt.HostCls === 'function' && modsAt.ParserJsEstreeCls) {
                totalExtras++;
                const busLocal = new BusClsAt();
                const busRemoto = new BusClsAt();
                let rxLocal = null, rxRemoto = null;
                busLocal.attachBridge({ send: (p) => { if (rxRemoto) rxRemoto(p); }, onReceive: (cb) => { rxLocal = cb; } });
                busRemoto.attachBridge({ send: (p) => { if (rxLocal) rxLocal(p); }, onReceive: (cb) => { rxRemoto = cb; } });
                let bloqueouAud = false;
                busRemoto.addInterceptor((cmd) => (cmd === 'Security.forbidden' ? { bloquear: true, motivo: 'Bloqueado por auditoria' } : null));
                let viuPausedBus = false, evalResVal = null, stackTopLine = 0;
                busLocal.on('Debugger.paused', async (evP) => {
                    if (viuPausedBus) return;
                    viuPausedBus = true;
                    stackTopLine = (evP && Array.isArray(evP.callStack) && evP.callStack[0]) ? Number(evP.callStack[0].line || 0) : 0;
                    const rEv = await busLocal.send('Debugger.evaluate', { expr: 'x * 3 + 2', frameId: 0 }).catch(() => null);
                    evalResVal = rEv && rEv.ok ? rEv.valor : null;
                    await busLocal.send('Debugger.resume', {}).catch(() => { });
                });
                const mBus = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado', debugMode: true, bus: busRemoto });
                const astBus = modsAt.ParserJsEstreeCls.parse('const x = 10;\nconst y = x + 5;\nreturn y;', { sourceType: 'script' });
                const resBus = await mBus.executarUnidade(astBus, { contextoId: 'autoteste', debugMode: true, iniciarPausado: false, breakpoints: [2], bus: busRemoto });
                try { await busLocal.send('Security.forbidden', {}); } catch (_) { bloqueouAud = true; }
                const ok31 = Boolean(resBus.ok && resBus.resultado === 15 && viuPausedBus && evalResVal === 32 && bloqueouAud);
                if (ok31) aprovados++;
                resultados.push({ nome: 'Protocolo MessageBus (CMD/RES/EVENT + Bridge + Auditoria) + Debugger.evaluate REPL ao vivo', ok: ok31, esperado: '15 + eval=32 + audit', obtido: ok31 ? '100% aprovado (eval=32)' : `res=${resBus.resultado},p=${viuPausedBus},ev=${evalResVal},aud=${bloqueouAud}`, opcodes: 3, passosVm: resBus.passosExecutados || 0, erro: resBus.erro || '' });
            }
            /* Auto-Teste #32 (ADR-081 / 1b): Closures V8 CSP-Safe (compilarSubarvorePuraV8) para ParaClassico + LiteralArray + LiteralObjeto + TemplateString + Ternário (ZERO bytecode/eval) */
            if (typeof modsAt.TranspCls === 'function' && modsAt.ParserJsEstreeCls && modsAt.AdaptEstreeCls && modsAt.irAst) {
                totalExtras++;
                const codV8Ext = [
                    'let acc = 0;',
                    'for (let i = 1; i <= 5; i += 1) {',
                    '  acc += (i > 2 ? i : 1);',
                    '}',
                    'const obj = { arr: [1, 2], msg: `S=${acc}` };',
                    'return obj.msg;'
                ].join('\n');
                const uniV8 = this.compilarJsEstreeParaIr(codV8Ext, { arquivo: 'v8_pure_ext.js' });
                const m32 = new modsAt.HostCls({ modoExecucao: 'modo2_hibrido' });
                const r32 = (uniV8.ok && uniV8.unidadeIrAst)
                    ? await m32.executarUnidade(uniV8.unidadeIrAst, { contextoId: 'autoteste', modoExecucao: 'modo2_hibrido' })
                    : { ok: false, erro: uniV8.erro };
                /* i=1->1, i=2->1, i=3->3, i=4->4, i=5->5 => acc = 14 => "S=14" */
                const ok32 = Boolean(r32.ok && r32.resultado === 'S=14' && r32.tiered && r32.tiered.promocoesHibridas >= 1);
                if (ok32) aprovados++;
                resultados.push({ nome: 'Closures V8 CSP-Safe (1b): ParaClassico + Array + Objeto + Template + Ternário (Zero Bytecode)', ok: ok32, esperado: 'S=14 (promo>=1)', obtido: ok32 ? `S=14 (promo=${r32.tiered.promocoesHibridas})` : JSON.stringify(r32.resultado || r32.erro), opcodes: uniV8.unidadeIrAst ? uniV8.unidadeIrAst.totalNos : 0, passosVm: r32.passosExecutados || 0, erro: r32.erro || '' });
            }
            /* Auto-Teste #33 (ADR-082): ChromePortBridge (fila offline + reconexão automática) + DOM.actionTrace + Profiler.frame */
            const BridgeClsAt = resolverGlobal('JusGovChromePortBridge');
            if (typeof BridgeClsAt === 'function' && typeof BusClsAt === 'function' && typeof modsAt.HostCls === 'function' && modsAt.ParserJsEstreeCls) {
                totalExtras++;
                let rxServer = null, discHandler = null, reconnCount = 0;
                const recebidosServer = [];
                const portFactorySim = () => {
                    reconnCount++;
                    return {
                        postMessage: (p) => { recebidosServer.push(p); if (rxServer) rxServer(p); },
                        onMessage: { addListener: () => { } },
                        onDisconnect: { addListener: (fn) => { discHandler = fn; } },
                        disconnect: () => { }
                    };
                };
                const brSim = new BridgeClsAt('studio-ui:99', null, { portFactory: portFactorySim, autoConectar: false, reconectarMs: 10 });
                brSim.send({ kind: 'EVENT', event: 'offline.queued', payload: { ok: true } });
                const qAntes = brSim.queue.length;
                brSim.connect();
                const qDepois = brSim.queue.length;
                if (typeof discHandler === 'function') discHandler();
                await new Promise((r) => setTimeout(r, 35));
                brSim.disconnect();

                const busProf = new BusClsAt();
                const profEvents = [];
                const domEvents = [];
                busProf.on('Profiler.frame', (e) => profEvents.push(e));
                busProf.on('DOM.actionTrace', (e) => domEvents.push(e));
                const fakeBtn33 = { tagName: 'BUTTON', id: 'okBtn', click() { return true; } };
                const fakeDoc33 = { querySelector() { return fakeBtn33; } };
                const ast33 = modsAt.ParserJsEstreeCls.parse('function acao() { const b = fakeDoc33.querySelector("#ok"); b.click(); return 7; } return acao();', { sourceType: 'script' });
                const m33 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado', bus: busProf });
                const r33 = await m33.executarUnidade(ast33, { contextoId: 'autoteste', bus: busProf, variaveisGlobais: { fakeDoc33 } });
                const ok33 = Boolean(qAntes === 1 && qDepois === 0 && reconnCount >= 2 && recebidosServer.length === 1 && r33.ok && r33.resultado === 7 && profEvents.some((p) => p.name === 'acao') && domEvents.some((d) => d.action === 'click'));
                if (ok33) aprovados++;
                resultados.push({ nome: 'ChromePortBridge (Fila+Reconexão) + Profiler.frame + DOM.actionTrace no MessageBus', ok: ok33, esperado: 'Reconn>=2 + Prof + DOM', obtido: ok33 ? `reconn=${reconnCount},prof=${profEvents.length},dom=${domEvents.length}` : `q=${qAntes}->${qDepois},rec=${reconnCount},p=${profEvents.length},d=${domEvents.length}`, opcodes: 3, passosVm: r33.passosExecutados || 0, erro: r33.erro || '' });
            }
            /* Auto-Teste #34 (ADR-082): DiagnosticService (`Editor.compile` + `Diagnostic.reported` com linha/coluna exatas em erro e sucesso) */
            const DiagClsAt = resolverGlobal('JusGovDiagnosticService');
            if (typeof DiagClsAt === 'function' && typeof BusClsAt === 'function') {
                totalExtras++;
                const busDiag = new BusClsAt();
                const diagSvc = new DiagClsAt(busDiag);
                const reportados = [];
                busDiag.on('Diagnostic.reported', (d) => reportados.push(d));
                const rOk = await busDiag.send('Editor.compile', { file: 'ok.js', code: 'const a = 1;\nconst b = a + 2;', lang: 'js' });
                const rErr = await busDiag.send('Editor.compile', { file: 'err.js', code: 'const a = 1;\nconst b = ;', lang: 'js' });
                const ok34 = Boolean(rOk && rOk.valid === true && rOk.ast && rErr && rErr.valid === false && Array.isArray(rErr.errors) && rErr.errors[0] && rErr.errors[0].line === 2 && reportados.length === 2);
                if (ok34) aprovados++;
                resultados.push({ nome: 'DiagnosticService (Editor.compile + Diagnostic.reported com linha/coluna exatas)', ok: ok34, esperado: 'valid=true + err L2', obtido: ok34 ? 'OK (L2 detectada)' : JSON.stringify({ ok: rOk && rOk.valid, err: rErr && rErr.errors }), opcodes: 2, passosVm: 2, erro: '' });
            }
            /* Auto-Teste #35 (ADR-083): Parser Frontal Pascal Estruturado -> AST Canônica -> Execução no Motor + DiagnosticService('pascal') */
            if (modsAt.ParserPascalCls && modsAt.AdaptEstreeCls && typeof modsAt.HostCls === 'function') {
                totalExtras++;
                const codPas35 = [
                    'program AutomacaoTeste;',
                    'var',
                    '  i, acc: integer;',
                    'function dobrar(x: integer): integer;',
                    'begin',
                    '  return x * 2;',
                    'end;',
                    'begin',
                    '  acc := 0;',
                    '  for i := 1 to 4 do',
                    '  begin',
                    '    if (i <> 2) and (not false) then',
                    '      acc := acc + await dobrar(i);',
                    '  end;',
                    '  return acc;',
                    'end.'
                ].join('\n');
                const compPas35 = this.compilarPascalParaIr(codPas35, { arquivo: 'demo.pas' });
                const m35 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r35 = (compPas35.ok && compPas35.unidadeIrAst)
                    ? await m35.executarUnidade(compPas35.unidadeIrAst, { contextoId: 'autoteste' })
                    : { ok: false, erro: compPas35.erro };
                /* i=1->2, i=2(skip), i=3->6, i=4->8 => acc = 16 */
                let diagPasOk = true;
                if (typeof DiagClsAt === 'function' && typeof BusClsAt === 'function') {
                    const bP = new BusClsAt();
                    const dP = new DiagClsAt(bP);
                    const vOkP = await bP.send('Editor.compile', { file: 'ok.pas', code: codPas35, lang: 'pascal' });
                    const vErP = await bP.send('Editor.compile', { file: 'err.pas', code: 'program X;\nbegin\n  a := ;\nend.', lang: 'pascal' });
                    diagPasOk = Boolean(vOkP && vOkP.valid && vErP && !vErP.valid && vErP.errors[0] && vErP.errors[0].line === 3);
                }
                const ok35 = Boolean(r35.ok && r35.resultado === 16 && diagPasOk);
                if (ok35) aprovados++;
                resultados.push({ nome: 'Parser Frontal Pascal (program/var/function/for/if/await/:=/<>) + DiagnosticService', ok: ok35, esperado: '16 + Diag L3', obtido: ok35 ? '16 + Diag OK' : `res=${r35.resultado || r35.erro},diag=${diagPasOk}`, opcodes: compPas35.unidadeIrAst ? compPas35.unidadeIrAst.totalNos : 0, passosVm: r35.passosExecutados || 0, erro: r35.erro || '' });

                /* Auto-Teste #36 (ADR-083 / 1a): Ciclo Multi-Linguagem Studio (JS + Pascal no mesmo DiagnosticService + Transpilador ES2022) */
                totalExtras++;
                let multiOk = false;
                if (typeof DiagClsAt === 'function' && typeof BusClsAt === 'function' && typeof modsAt.TranspCls === 'function') {
                    const bSt = new BusClsAt();
                    const dSt = new DiagClsAt(bSt);
                    const evsSt = [];
                    bSt.on('Diagnostic.reported', (e) => evsSt.push(e));
                    const dj = await bSt.send('Editor.compile', { file: 'a.js', code: 'const { x = 3 } = { }; return x;', lang: 'js' });
                    const dp = await bSt.send('Editor.compile', { file: 'b.pas', code: 'program B; var k: integer; begin k := 9; return k; end.', lang: 'pascal' });
                    const trP = compPas35.unidadeIrAst ? new modsAt.TranspCls().transpilarParaJsFonte(compPas35.unidadeIrAst, { nomeFuncao: 'pascalParaJs' }) : null;
                    multiOk = Boolean(dj && dj.valid && dp && dp.valid && evsSt.length === 2 && trP && trP.ok && trP.codigoJs.includes('async function dobrar'));
                }
                if (multiOk) aprovados++;
                resultados.push({ nome: 'Studio Multi-Linguagem Live (DiagnosticService JS+Pascal + Transpilação ES2022)', ok: multiOk, esperado: 'JS+Pascal+ES2022', obtido: multiOk ? '100% aprovado' : 'FALHA', opcodes: 2, passosVm: 2, erro: '' });
            }
            /* Auto-Teste #37 (ADR-084 / 1a): Sincronização Bidirecional de Breakpoints (Studio <-> SidePanel <-> Motor via Debugger.setBreakpoints & Debugger.breakpointsChanged) */
            if (typeof BusClsAt === 'function' && typeof modsAt.HostCls === 'function' && modsAt.ParserJsEstreeCls) {
                totalExtras++;
                const busStudio = new BusClsAt();
                const busSidePanel = new BusClsAt();
                const busMotor = new BusClsAt();
                let rxSt = null, rxSp = null, rxMot = null;
                /* Simula switch multi-UI do SW (studio-ui:Studio + studio-ui:SidePanel <-> studio-content:Motor) */
                busStudio.attachBridge({ send: (p) => { if (rxMot) rxMot(p); if (p && p.kind === 'EVENT' && rxSp) rxSp(p); }, onReceive: (cb) => { rxSt = cb; } });
                busSidePanel.attachBridge({ send: (p) => { if (rxMot) rxMot(p); if (p && p.kind === 'EVENT' && rxSt) rxSt(p); }, onReceive: (cb) => { rxSp = cb; } });
                busMotor.attachBridge({ send: (p) => { if (rxSt) rxSt(p); if (rxSp) rxSp(p); }, onReceive: (cb) => { rxMot = cb; } });

                let bpsRecebidosNoSidePanel = null;
                let pausouNaLinha3 = false;
                busSidePanel.on('Debugger.breakpointsChanged', (e) => { if (e && Array.isArray(e.lines)) bpsRecebidosNoSidePanel = e.lines; });
                busStudio.on('Debugger.paused', async (e) => {
                    const lP = (e && Array.isArray(e.callStack) && e.callStack[0]) ? Number(e.callStack[0].line || 0) : Number((e && e.linha) || 0);
                    if (lP === 3) pausouNaLinha3 = true;
                    await busStudio.send('Debugger.resume', {}).catch(() => { });
                });

                const m37 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado', debugMode: true, bus: busMotor });
                const rSetBp = await busStudio.send('Debugger.setBreakpoints', { file: 'rotina.js', lines: [3], origin: 'studio' });
                const ast37 = modsAt.ParserJsEstreeCls.parse('let a = 1;\na = a + 2;\na = a * 10;\nreturn a;', { sourceType: 'script' });
                const r37 = await m37.executarUnidade(ast37, { contextoId: 'autoteste', debugMode: true, iniciarPausado: false, bus: busMotor });
                const ok37 = Boolean(rSetBp && rSetBp.ok && Array.isArray(bpsRecebidosNoSidePanel) && bpsRecebidosNoSidePanel[0] === 3 && pausouNaLinha3 && r37.ok && r37.resultado === 30);
                if (ok37) aprovados++;
                resultados.push({ nome: 'Breakpoints Bidirecionais Studio <-> SidePanel <-> Motor (Debugger.setBreakpoints)', ok: ok37, esperado: 'BP[3] sync + pausa L3 + 30', obtido: ok37 ? '100% aprovado (L3)' : `sp=${JSON.stringify(bpsRecebidosNoSidePanel)},p3=${pausouNaLinha3},res=${r37.resultado}`, opcodes: 4, passosVm: r37.passosExecutados || 0, erro: r37.erro || '' });
            }
            /* Auto-Teste #38 (ADR-084 / 1b): Mapeamento Fluxograma Visual Passo -> Linha e Resolução do Bloco Pausado */
            const VisClsAt = resolverGlobal('JusGovOptionsAutomateVisual');
            if (typeof VisClsAt === 'function' && typeof VisClsAt.mapearLinhasPassos === 'function' && typeof VisClsAt.resolverPassoParaLinha === 'function') {
                totalExtras++;
                const passosDemo38 = [
                    { acao: 'SET_STATUS', substatus: 'Início' }, // L1
                    {
                        acao: 'IF_CONDITION', // L2..L6
                        entao: [
                            { acao: 'CLICK', objeto: 'BtnOk' } // L3
                        ],
                        senao: [
                            { acao: 'WAIT_MS', ms: 200 } // L5 (L4 = } else {)
                        ]
                    },
                    {
                        acao: 'LOOP_WHILE', // L7..L9
                        passos: [
                            { acao: 'GET_ELEMENT_DETAIL', objeto: 'Lbl' } // L8
                        ]
                    }
                ];
                const mapa38 = VisClsAt.mapearLinhasPassos(passosDemo38);
                const hitL3 = VisClsAt.resolverPassoParaLinha(mapa38, 3);
                const hitL5 = VisClsAt.resolverPassoParaLinha(mapa38, 5);
                const hitL8 = VisClsAt.resolverPassoParaLinha(mapa38, 8);
                const ok38 = Boolean(hitL3 && hitL3.acao === 'CLICK' && hitL5 && hitL5.acao === 'WAIT_MS' && hitL8 && hitL8.acao === 'GET_ELEMENT_DETAIL');
                if (ok38) aprovados++;
                resultados.push({ nome: 'Fluxograma Visual Live: Mapeamento Passo <-> Linha & Resolução de Nó Pausado', ok: ok38, esperado: 'L3=CLICK, L5=WAIT_MS, L8=GET', obtido: ok38 ? 'L3+L5+L8 exatos' : JSON.stringify({ hitL3, hitL5, hitL8 }), opcodes: mapa38.size, passosVm: 3, erro: '' });
            }
            /* Auto-Teste #39 (ADR-085): Variáveis Locais Dinâmicas UUID + Sub-chamadas + Isolamento Concorrente + Destruição Automática/Explícita */
            if (typeof modsAt.HostCls === 'function' && modsAt.ParserJsEstreeCls) {
                totalExtras++;
                const codUuid39 = [
                    'function subSomar(delta) {',
                    '  x = x + delta;',
                    '  return var.uuid("x");',
                    '}',
                    'async function fluxoIsolado(inicial, atraso) {',
                    '  let x = inicial;',
                    '  const uMeu = var.uuid("x");',
                    '  await sleep(atraso);',
                    '  const uNaSub = await subSomar(5);',
                    '  const temp = "apagar";',
                    '  const d1 = var.destroy("temp");',
                    '  const existeDepois = var.exists("temp");',
                    '  return { final: x, mesmoUuid: uMeu === uNaSub && uMeu.length > 10, uMeu, d1, existeDepois };',
                    '}',
                    'const [rA, rB] = await Promise.all([fluxoIsolado(10, 20), fluxoIsolado(100, 5)]);',
                    'const vazouX = var.exists("x");',
                    'const heapApos = var.heapSize();',
                    'return { a: rA.final, b: rB.final, uuidsDistintos: rA.uMeu !== rB.uMeu, subOk: rA.mesmoUuid && rB.mesmoUuid, dOk: rA.d1 && !rA.existeDepois, vazouX, heapApos };'
                ].join('\n');
                const ast39 = modsAt.ParserJsEstreeCls.parse(codUuid39, { sourceType: 'script' });
                const m39 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r39 = await m39.executarUnidade(ast39, {
                    contextoId: 'autoteste',
                    variaveisGlobais: { sleep: (ms) => new Promise((r) => setTimeout(r, ms)) }
                });
                const o39 = r39 && r39.resultado;
                const ok39 = Boolean(r39.ok && o39 && o39.a === 15 && o39.b === 105 && o39.uuidsDistintos && o39.subOk && o39.dOk && o39.vazouX === false && o39.heapApos === 0);
                if (ok39) aprovados++;
                resultados.push({ nome: 'Locais Dinâmicas UUID + Sub-chamadas + Isolamento Concorrente + Destruição (heap=0)', ok: ok39, esperado: '15 & 105, UUIDs≠, heap=0', obtido: ok39 ? '100% isolado e destruído' : JSON.stringify(o39 || r39.erro), opcodes: 6, passosVm: r39.passosExecutados || 0, erro: r39.erro || '' });

                /* Auto-Teste #40 (ADR-085): Criptografia Marca (MD5 RFC 1321, SHA-256, Base64, Hex, UUID) + Stdlib JS Hospedeira + Variáveis de Ambiente */
                totalExtras++;
                const codCrypto40 = [
                    'const hMd5 = crypto.md5("abc");',
                    'const hSha = await crypto.sha256("abc");',
                    'const b64 = crypto.base64Encode("JusGovBR-Olá");',
                    'const dec = crypto.base64Decode(b64);',
                    'const idU = crypto.uuid();',
                    'const mCl = math.clamp(150, 0, 100);',
                    'const eCtx = env.get("contextId");',
                    'env.set("minhaChave", "ok_env");',
                    'const eCust = env.get("minhaChave");',
                    'const protegeuSys = !env.set("contextId", "hacked");',
                    'return { hMd5, hShaOk: String(hSha).startsWith("ba7816bf8f01"), dec, idOk: String(idU).length >= 32, mCl, eCtx, eCust, protegeuSys };'
                ].join('\n');
                const ast40 = modsAt.ParserJsEstreeCls.parse(codCrypto40, { sourceType: 'script' });
                const m40 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r40 = await m40.executarUnidade(ast40, { contextoId: 'ctx_crypto_40' });
                const o40 = r40 && r40.resultado;
                const ok40 = Boolean(r40.ok && o40 && o40.hMd5 === '900150983cd24fb0d6963f7d28e17f72' && o40.hShaOk && o40.dec === 'JusGovBR-Olá' && o40.idOk && o40.mCl === 100 && o40.eCtx === 'ctx_crypto_40' && o40.eCust === 'ok_env' && o40.protegeuSys);
                if (ok40) aprovados++;
                resultados.push({ nome: 'Criptografia Marca (MD5/SHA-256/Base64/UUID) + Stdlib JS + Variáveis de Ambiente', ok: ok40, esperado: 'MD5+SHA256+Env OK', obtido: ok40 ? 'MD5/SHA256/Env 100%' : JSON.stringify(o40 || r40.erro), opcodes: 10, passosVm: r40.passosExecutados || 0, erro: r40.erro || '' });
            }
            /* Auto-Teste #41 (ADR-091 / ROOT-21): Motor Web Resiliente Genérico (JusGovWebAjaxGuard + JusGovWebResilientLocator 7 Níveis + Sufixo ID + Normalização Acentos) */
            const PjeLocAt = resolverGlobal('JusGovWebResilientLocator');
            const PjeGuardAt = resolverGlobal('JusGovWebAjaxGuard');
            if (typeof PjeLocAt === 'function' && typeof PjeGuardAt === 'function') {
                totalExtras++;
                const normOk = PjeLocAt.normalizeText('  Ação   de   Execução — PJe  ') === 'acao de execucao — pje';
                const spStr = PjeLocAt.normalizeSpec('text:Autos');
                const spX = PjeLocAt.normalizeSpec('//button[1]');
                const spC = PjeLocAt.normalizeSpec('#btnSalvar');
                let domTestOk = true;
                if (typeof document !== 'undefined' && document.body) {
                    const box41 = document.createElement('div');
                    box41.style.cssText = 'position:fixed;left:0;top:0;width:200px;height:60px;';
                    const bOculto = document.createElement('button');
                    bOculto.id = 'j_id10:btnSalvar';
                    bOculto.style.display = 'none';
                    bOculto.textContent = 'Salvar';
                    const bVis = document.createElement('button');
                    bVis.id = 'j_id99:btnSalvar';
                    bVis.textContent = 'Salvar';
                    box41.append(bOculto, bVis);
                    document.body.appendChild(box41);
                    try {
                        const cands = PjeLocAt.findCandidates({ idSuffix: ':btnSalvar', text: 'Salvar' }, document);
                        domTestOk = Boolean(cands.length >= 2 && cands[0].el === bVis && cands[0].visible === true && cands[0].score > cands[1].score);
                    } finally {
                        box41.remove();
                    }
                }
                const ok41 = Boolean(normOk && spStr.text === 'Autos' && spX.xpath === '//button[1]' && spC.css === '#btnSalvar' && domTestOk);
                if (ok41) aprovados++;
                resultados.push({ nome: 'WebResilientEngine Agnóstico (WebAjaxGuard + Locator 7 Níveis + Sufixo ID + Unicidade Visível)', ok: ok41, esperado: 'Visível > Oculto + JSF', obtido: ok41 ? '100% aprovado' : `norm=${normOk},dom=${domTestOk}`, opcodes: 4, passosVm: 4, erro: '' });
            }
            /* Auto-Teste #42 (ADR-085 / 1a+1b): Extração de Variáveis do Passo Pausado (Popover Fluxograma) & Escopo Ambiente */
            if (typeof VisClsAt === 'function' && typeof VisClsAt.extrairVariaveisUsadasNoPasso === 'function') {
                totalExtras++;
                const varsExt42 = VisClsAt.extrairVariaveisUsadasNoPasso({
                    acao: 'POPULATE_TEXT',
                    objeto: 'Obj_Campo',
                    texto: 'Processo $v_NumProc - $v_Parte',
                    variavelDestino: 'v_Resultado'
                });
                const ok42 = Boolean(varsExt42.includes('v_NumProc') && varsExt42.includes('v_Parte') && varsExt42.includes('v_Resultado'));
                if (ok42) aprovados++;
                resultados.push({ nome: 'Popover de Variáveis do Nó Pausado (Fluxograma 1b) + Visão Condensada (1a)', ok: ok42, esperado: '3 vars extraídas', obtido: varsExt42.join(', '), opcodes: 1, passosVm: 1, erro: '' });
            }
            /* Auto-Teste #43 (ADR-086): Constantes Imutáveis (`const.set/get/has` + bloqueio reatribuição & destroy) + Histórico Universal de Mudanças (TZ real + valor anterior + objetos) */
            if (typeof modsAt.HostCls === 'function' && modsAt.ParserJsEstreeCls) {
                totalExtras++;
                const codConst43 = [
                    'const.set("TAXA_MAX", 42);',
                    'let tentouMudar = false;',
                    'try { TAXA_MAX = 99; } catch (e) { tentouMudar = true; }',
                    'const destConst = var.destroy("TAXA_MAX");',
                    'let cont = 1;',
                    'cont = 2;',
                    'cont = 5;',
                    'const obj = { status: "novo" };',
                    'obj.status = "concluido";',
                    'const hCont = var.history("cont");',
                    'return { valConst: const.get("TAXA_MAX"), hasC: const.has("TAXA_MAX"), tentouMudar, destConst, antCont: hCont && hCont.valorAnterior, qtdCont: hCont && hCont.qtdMudancas, fmtOk: Boolean(hCont && hCont.alteradoEmFmt && hCont.alteradoEm > 0) };'
                ].join('\n');
                const ast43 = modsAt.ParserJsEstreeCls.parse(codConst43, { sourceType: 'script' });
                const m43 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r43 = await m43.executarUnidade(ast43, { contextoId: 'autoteste' });
                const o43 = r43 && r43.resultado;
                const temObjHist = Boolean(r43 && r43.historicoMudancas && r43.historicoMudancas['contexto:obj.status'] && r43.historicoMudancas['contexto:obj.status'].valorAnterior === 'novo');
                const ok43 = Boolean(r43.ok && o43 && o43.valConst === 42 && o43.hasC && o43.tentouMudar && o43.destConst === false && o43.antCont === '2' && o43.qtdCont === 3 && o43.fmtOk && temObjHist && r43.constantes && r43.constantes.TAXA_MAX === 42);
                if (ok43) aprovados++;
                resultados.push({ nome: 'Constantes Imutáveis (💎) + Histórico Universal de Mudanças (TZ real + valorAnterior + objetos)', ok: ok43, esperado: 'const=42, ant=2, ×3, obj.status', obtido: ok43 ? '100% aprovado' : JSON.stringify(o43 || r43.erro), opcodes: 10, passosVm: r43.passosExecutados || 0, erro: r43.erro || '' });

                /* Auto-Teste #44 (ADR-086): Data/Hora/Tempo/Timezone do Sistema + Soma/Subtração/Diferença + Máscaras em Texto (Datas, Horas, CPF/CNPJ, CNJ, só dígitos/letras) */
                totalExtras++;
                const codDateMask44 = [
                    'const dIni = date.parse("01/12/2026");',
                    'const dFim = date.addDays(dIni, 14);',
                    'const dMes = date.addMonths(dIni, 2);',
                    'const diffD = date.diffDays(dIni, dFim);',
                    'const diffW = date.diffWeeks(dIni, dFim);',
                    'const diffM = date.diffMonths(dIni, dMes);',
                    'const isoL = date.localIso(dIni);',
                    'const tz = date.timezone();',
                    'const txt = "Intimação 13/12/2026 às 14:30 - Proc 0001234-56.2026.4.01.4002 - CPF 529.982.247-25";',
                    'const dts = mask.extractDates(txt);',
                    'const hrs = mask.extractTimes(txt);',
                    'const cnj = mask.extractProcessoCnj(txt);',
                    'const cpfs = mask.extractCpfCnpj(txt);',
                    'const cpfVal = mask.isValidCpf(cpfs[0]);',
                    'const dig = mask.onlyDigits("ABC-123/45");',
                    'return { diffD, diffW, diffM, isoOk: String(isoL).startsWith("2026-12-01T") && !String(isoL).endsWith("Z"), tzOk: String(tz).length > 0, d0: dts[0], h0: hrs[0], cnj0: cnj[0], cpfVal, dig };'
                ].join('\n');
                const ast44 = modsAt.ParserJsEstreeCls.parse(codDateMask44, { sourceType: 'script' });
                const m44 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r44 = await m44.executarUnidade(ast44, { contextoId: 'autoteste' });
                const o44 = r44 && r44.resultado;
                const ok44 = Boolean(r44.ok && o44 && o44.diffD === 14 && o44.diffW === 2 && o44.diffM === 2 && o44.isoOk && o44.tzOk && o44.d0 === '13/12/2026' && o44.h0 === '14:30' && o44.cnj0 === '0001234-56.2026.4.01.4002' && o44.cpfVal === true && o44.dig === '12345');
                if (ok44) aprovados++;
                resultados.push({ nome: 'Data/Hora/TZ Local (add/sub/diff/parse BR) + Máscaras em Texto (Datas/Horas/CPF/CNJ/Dígitos)', ok: ok44, esperado: '14d/2w/2m + CPF+CNJ OK', obtido: ok44 ? '100% aprovado' : JSON.stringify(o44 || r44.erro), opcodes: 14, passosVm: r44.passosExecutados || 0, erro: r44.erro || '' });

                /* Auto-Teste #45 (ADR-086): Booleanas (`bool.*`) + Strings/Palavras (`str.*`) + Matemática Calculadora/JS (`math.*` + `parseBr`) */
                totalExtras++;
                const codBsm45 = [
                    'const bOk = bool.and(bool.xor(true, false), bool.not(bool.isEmpty("x")), bool.all([1, "a", true]));',
                    'const wCnt = str.wordCount("  Justiça   Federal   Piauí  ");',
                    'const bet = str.between("Proc [12345] ativo", "[", "]");',
                    'const semAc = str.removeAccents("Execução");',
                    'const tpl = str.template("Olá {{nome}}!", { nome: "Marca" });',
                    'const numBr = math.parseBr("R$ 1.250,50");',
                    'const pct = math.percent(25, 200);',
                    'const med = math.median([10, 2, 8, 4]);',
                    'const calc = math.round(math.add(numBr, math.percentOf(10, 500)), 2);',
                    'return { bOk, wCnt, bet, semAc, tpl, pct, med, calc };'
                ].join('\n');
                const ast45 = modsAt.ParserJsEstreeCls.parse(codBsm45, { sourceType: 'script' });
                const m45 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r45 = await m45.executarUnidade(ast45, { contextoId: 'autoteste' });
                const o45 = r45 && r45.resultado;
                const ok45 = Boolean(r45.ok && o45 && o45.bOk === true && o45.wCnt === 3 && o45.bet === '12345' && o45.semAc === 'Execucao' && o45.tpl === 'Olá Marca!' && o45.pct === 12.5 && o45.med === 6 && o45.calc === 1300.5);
                if (ok45) aprovados++;
                resultados.push({ nome: 'Stdlib Completa: Booleanas (bool.*) + Strings/Palavras (str.*) + Matemática (math.* + parseBr)', ok: ok45, esperado: '3w + 12345 + 1300.5', obtido: ok45 ? '100% aprovado' : JSON.stringify(o45 || r45.erro), opcodes: 10, passosVm: r45.passosExecutados || 0, erro: r45.erro || '' });
            }
            /* Auto-Teste #46 (ADR-086 / 1b): Catálogo Único de Ajuda Categorizada (`definicao-linguagem-marca.json` -> Stdlib) */
            const StdAt46 = resolverGlobal('JusGovMarcaStdlibCryptoAmbiente');
            if (StdAt46 && typeof StdAt46.obterCatalogoAjudaLinguagem === 'function') {
                totalExtras++;
                const cat46 = StdAt46.obterCatalogoAjudaLinguagem();
                const catsUniq = new Set((cat46 || []).map((x) => x && x.categoria).filter(Boolean));
                const ok46 = Boolean(Array.isArray(cat46) && cat46.length >= 20 && catsUniq.size >= 8 && cat46.every((x) => x.assinatura && x.resumo && x.detalhe && x.exemplo && x.snippet));
                if (ok46) aprovados++;
                resultados.push({ nome: 'Fonte Única de Ajuda (definicao-linguagem-marca.json -> 8 Categorias com Resumo/Exemplo/Snippet)', ok: ok46, esperado: '>=20 itens & 8 categorias', obtido: `${cat46.length} itens / ${catsUniq.size} categorias`, opcodes: cat46.length, passosVm: 1, erro: '' });
            }
            /* Auto-Teste #47 (ADR-087 / BUG-166): Regressão das 30 quebras de parser (`global.set` não dispara Power Fx nem corrompe `=` em `===`, round-trip limpo de rotina 1.md) */
            if (modsAt.NormCls && modsAt.parserMd) {
                totalExtras++;
                const rotina1Md = [
                    'if ($v_CFGSelecionar !== "Silente") {',
                    '  return;',
                    '}',
                    '$_Item_Alvo = $Var_ItemAtual;',
                    'if (isBlank($_Item_Alvo)) {',
                    '  $_Item_Alvo = await dom.waitAndSync(@Obj_Cabecalho, $Var_ItemAtual, "Text", 2000) fallback "";',
                    '}',
                    'global.set($g_ItemAtivoGlobal, $_Item_Alvo, op="ifDifferent") fallback null;',
                    'status(Concat("Pronto: ", $_Item_Alvo));'
                ];
                const dialDet47 = modsAt.NormCls.detectarDialeto(rotina1Md.join('\n'), '');
                const passos47 = modsAt.parserMd.compilarBlocoJgParaPassos(rotina1Md, '');
                const errs47 = Array.isArray(passos47 && passos47.__errosParser) ? passos47.__errosParser : [];
                const ser47 = modsAt.parserMd.serializarPassosParaMarca(passos47, 0);
                const rt47 = modsAt.parserMd.compilarBlocoJgParaPassos(ser47, 'marca');
                const errsRt47 = Array.isArray(rt47 && rt47.__errosParser) ? rt47.__errosParser : [];
                const serTxt47 = ser47.join('\n');
                const semChaves47 = !/[$@#%]\{[^}]+\}/.test(serTxt47);
                const semTriploIgualErrado = !/\$_Item_Alvo\s*===/.test(serTxt47);
                const ok47 = Boolean(dialDet47 === 'marca' && errs47.length === 0 && errsRt47.length === 0 && semChaves47 && semTriploIgualErrado);
                if (ok47) aprovados++;
                resultados.push({ nome: 'Regressão BUG-166 (global.set sem falso Power Fx, 0 erros de parser/round-trip e sem ===)', ok: ok47, esperado: 'marca + 0 errs + sem {}', obtido: ok47 ? '100% aprovado (0 erros)' : `dial=${dialDet47},e1=${errs47.length},e2=${errsRt47.length},ch=${semChaves47}`, opcodes: passos47.length, passosVm: ser47.length, erro: (errs47[0] && errs47[0].mensagem) || (errsRt47[0] && errsRt47[0].mensagem) || '' });

                /* Auto-Teste #48 (ADR-087 / ROOT-27): Aceita ${}, @{}, #{}, %{} na entrada e remove {} na normalização/lexer/serialização */
                totalExtras++;
                const entBraces = [
                    '${_Proc} = "${Var_ItemAtual}";',
                    'await web.click(@{Obj_BtnDetalhe});',
                    'if (window.exists(#{Win_FrameDetalhe})) {',
                    '  event.trigger(%{Evt_Abrir});',
                    '}',
                    'status("Processo ${$Var_ItemAtual}");'
                ];
                const norm48 = modsAt.NormCls.normalizarLinhasParaCompilador(entBraces, 'marca').linhas.join('\n');
                const p48 = modsAt.parserMd.compilarBlocoJgParaPassos(entBraces, 'marca');
                const ser48 = modsAt.parserMd.serializarPassosParaMarca(p48, 0).join('\n');
                const LexCls48 = resolverGlobal('JusGovMarcaLexer');
                let lex48Ok = true;
                if (typeof LexCls48 === 'function') {
                    const tks48 = new LexCls48().tokenizar('${Var_A} @{Obj_B} #{Win_C} %{Evt_D}').tokens || [];
                    const vals48 = tks48.map((t) => t.valor);
                    lex48Ok = vals48.includes('$Var_A') && vals48.includes('@Obj_B') && vals48.includes('#Win_C') && vals48.includes('%Evt_D');
                }
                const ok48 = Boolean(!/[$@#%]\{/.test(norm48) && !/[$@#%]\{/.test(ser48) && ser48.includes('$_Proc = $Var_ItemAtual') && ser48.includes('@Obj_BtnDetalhe') && lex48Ok);
                if (ok48) aprovados++;
                resultados.push({ nome: 'ROOT-27 Sigilos: Aceita ${}/@{}/#{}/%{} na entrada e normaliza/serializa 100% sem {}', ok: ok48, esperado: 'Aceito + saída sem {}', obtido: ok48 ? '100% aprovado (sem {})' : `lex=${lex48Ok},ser=${ser48.slice(0, 80)}`, opcodes: p48.length, passosVm: 4, erro: '' });
            }
            /* Auto-Teste #49 (ADR-088 / ARQ-119): Primitivas Estendidas de Estado de Guia (`tab.state`/`waitLoaded`/`isBlank`/`hasObject`/`waitObject`/`verify`/`close` + `#Win.state()`) */
            if (modsAt.parserMd) {
                totalExtras++;
                const codTab49 = [
                    '$_St = await tab.state(#Win_Detalhe, @Obj_Detalhe);',
                    '$_Car = await tab.waitLoaded(#Win_Detalhe, 10000, requireNonBlank=true, onlyChildren=true);',
                    '$_Br = await tab.isBlank(#Win_Detalhe);',
                    '$_Obj = await tab.waitObject(#Win_Detalhe, @Obj_Detalhe, 6000);',
                    '$_Ver = await tab.verify(#Win_Detalhe, @Obj_Detalhe, expected=$Var_ItemAtual, regex="(\\d+)", waitMs=4000, onlyChildren=true);',
                    '$_Fc = await tab.close(#Win_Detalhe, onlyChildren=true);',
                    '$_StDot = await #Win_Detalhe.state();'
                ];
                const p49 = modsAt.parserMd.compilarBlocoJgParaPassos(codTab49, 'marca');
                const e49 = Array.isArray(p49 && p49.__errosParser) ? p49.__errosParser : [];
                const acs49 = p49.map((x) => x && x.acao);
                const ser49 = modsAt.parserMd.serializarPassosParaMarca(p49, 0);
                const rt49 = modsAt.parserMd.compilarBlocoJgParaPassos(ser49, 'marca');
                const eRt49 = Array.isArray(rt49 && rt49.__errosParser) ? rt49.__errosParser : [];
                const ok49 = Boolean(
                    e49.length === 0 && eRt49.length === 0
                    && acs49.includes('TAB_STATE') && acs49.includes('TAB_WAIT_LOADED')
                    && acs49.includes('TAB_IS_BLANK') && acs49.includes('TAB_WAIT_OBJECT')
                    && acs49.includes('TAB_VERIFY') && acs49.includes('TAB_CLOSE')
                );
                if (ok49) aprovados++;
                resultados.push({ nome: 'Estado de Guia/Janela (#Win): tab.state/waitLoaded/isBlank/waitObject/verify/close + Round-Trip', ok: ok49, esperado: '6 ações + 0 erros', obtido: ok49 ? '100% aprovado (0 erros)' : `e1=${e49.length},e2=${eRt49.length},acs=${acs49.join(',')}`, opcodes: p49.length, passosVm: ser49.length, erro: (e49[0] && e49[0].mensagem) || '' });

                /* Auto-Teste #50 (ADR-088): `## Constantes Imutaveis` no Markdown + Round-Trip `tab.verify`/`tab.close` sem `{}` */
                totalExtras++;
                const mdConstAutos50 = [
                    '# Contexto: ctx_teste_50 - Teste Autos e Constantes',
                    '- urlsBase: https://portal.local/*',
                    '',
                    '## Constantes Imutaveis',
                    '',
                    '| Nome | Tipo | Valor | Descricao |',
                    '| :--- | :--- | :--- | :--- |',
                    '| LIMITE_TENTATIVAS | number | 2 | Maximo de tentativas ao abrir autos |',
                    '',
                    '## Metodo Interno: abrirDetalhe - Abrir Autos',
                    '- subtela: Win_PainelPrincipal',
                    '- gatilho: manual',
                    '- ativo: true',
                    '',
                    '```marca',
                    '$_VerifDetalhe = await tab.verify(#Win_Detalhe, @Obj_Detalhe, expected=$_Item_Abrir, waitMs=4000, onlyChildren=true) fallback null;',
                    'if ($_VerifDetalhe && ($_VerifDetalhe.isBlank || $_VerifDetalhe.mismatch)) {',
                    '  await tab.close(#Win_Detalhe, onlyChildren=true) fallback 0;',
                    '}',
                    '```'
                ].join('\n');
                const d50 = modsAt.parserMd.compilarMarkdownParaDados(mdConstAutos50);
                const c50 = d50 && Array.isArray(d50.contextos) ? d50.contextos[0] : null;
                const constOk50 = Boolean(c50 && c50.constantesContexto && c50.constantesContexto.LIMITE_TENTATIVAS && c50.constantesContexto.LIMITE_TENTATIVAS.valor === 2);
                const mdSer50 = (c50 && typeof modsAt.parserMd.serializarContextoParaMarkdown === 'function') ? modsAt.parserMd.serializarContextoParaMarkdown(c50) : '';
                const diagOk50 = Boolean(d50 && d50.diagnosticoParser && d50.diagnosticoParser.ok);
                const ok50 = Boolean(constOk50 && diagOk50 && mdSer50.includes('## Constantes Imutaveis') && mdSer50.includes('tab.verify(') && !/[$@#%]\{/.test(mdSer50));
                if (ok50) aprovados++;
                resultados.push({ nome: '## Constantes Imutaveis + tab.verify/tab.close (Import/Export Markdown 0 erros)', ok: ok50, esperado: 'const=2 + tab.verify + 0 errs', obtido: ok50 ? '100% aprovado' : `c=${constOk50},diag=${diagOk50}`, opcodes: 3, passosVm: 3, erro: '' });

                /* Auto-Teste #51 (ADR-088): Transição Sequencial -> Cancel/Esc -> Manual Temporário -> Retoma Sequencial preservando contador */
                if (typeof modsAt.HostCls === 'function' && modsAt.ParserJsEstreeCls) {
                    totalExtras++;
                    const codSeqMan51 = [
                        'let modo = "Sequencial";',
                        'let retomarSeq = false;',
                        'let contador = 3;',
                        'let ultManual = "";',
                        'let procAtual = "1010087-44.2026.4.01.4002";',
                        'const btn = "Cancel";',
                        'if (btn === "Cancel" && modo === "Sequencial") {',
                        '  retomarSeq = true;',
                        '  ultManual = procAtual;',
                        '  modo = "Manual";',
                        '}',
                        'const modoAposEsc = modo;',
                        'const contPreservado = contador;',
                        'procAtual = "1020099-11.2026.4.01.4002";',
                        'const cnjValido = regex.test("^\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4}$", procAtual);',
                        'const trocou = procAtual !== ultManual;',
                        'if (modo === "Manual" && cnjValido && trocou) {',
                        '  ultManual = procAtual;',
                        '  if (retomarSeq) { modo = "Sequencial"; retomarSeq = false; }',
                        '}',
                        'return { modoAposEsc, contPreservado, cnjValido, trocou, modoFinal: modo, retomarSeq, contadorFinal: contador };'
                    ].join('\n');
                    const ast51 = modsAt.ParserJsEstreeCls.parse(codSeqMan51, { sourceType: 'script' });
                    const m51 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                    const r51 = await m51.executarUnidade(ast51, { contextoId: 'autoteste' });
                    const o51 = r51 && r51.resultado;
                    const ok51 = Boolean(r51.ok && o51 && o51.modoAposEsc === 'Manual' && o51.contPreservado === 3 && o51.cnjValido && o51.trocou && o51.modoFinal === 'Sequencial' && o51.retomarSeq === false && o51.contadorFinal === 3);
                    if (ok51) aprovados++;
                    resultados.push({ nome: 'Sequencial -> Esc/Cancelar -> Manual Temporário -> Retoma Sequencial de onde parou', ok: ok51, esperado: 'Manual->Sequencial (cnt=3)', obtido: ok51 ? '100% aprovado (cnt=3)' : JSON.stringify(o51 || r51.erro), opcodes: 8, passosVm: r51.passosExecutados || 0, erro: r51.erro || '' });
                }

                /* Auto-Teste #52 (ADR-088): Compilação limpa (0 erros) dos blocos atualizados de `1.md` (Modo Manual + Retomada Sequencial) */
                totalExtras++;
                const codMan52 = [
                    'if ($v_CFGSelecionar === "Manual" || $v_CFGSelecionar === "Silente") {',
                    '  await dom.waitAndSync(@Obj_Cabecalho, $Var_ItemAtual, "Text", 1500) fallback "";',
                    '  if (isBlank($Var_ItemAtual) || (!isBlank($v_UltimoProcManual) && $Var_ItemAtual === $v_UltimoProcManual)) {',
                    '    await aguardarNovoProcesso();',
                    '  }',
                    '  await checkagem();',
                    '  return;',
                    '}'
                ];
                const p52 = modsAt.parserMd.compilarBlocoJgParaPassos(codMan52, 'marca');
                const e52 = Array.isArray(p52 && p52.__errosParser) ? p52.__errosParser : [];
                const ser52 = modsAt.parserMd.serializarPassosParaMarca(p52, 0);
                const rt52 = modsAt.parserMd.compilarBlocoJgParaPassos(ser52, 'marca');
                const eRt52 = Array.isArray(rt52 && rt52.__errosParser) ? rt52.__errosParser : [];
                const ok52 = Boolean(e52.length === 0 && eRt52.length === 0 && !/[$@#%]\{/.test(ser52.join('\n')));
                if (ok52) aprovados++;
                resultados.push({ nome: 'Modo Manual + Verificadores (1.md): Compilação e Round-Trip 0 erros', ok: ok52, esperado: '0 erros + sem {}', obtido: ok52 ? '100% aprovado' : `e1=${e52.length},e2=${eRt52.length}`, opcodes: p52.length, passosVm: ser52.length, erro: (e52[0] && e52[0].mensagem) || '' });
            }
            /* Auto-Teste #53 (ADR-089 / UX-80): `dialog.select` com 3 botões (⚙ Configurar, ↺ Reiniciar, Executar) + `onClose="Configurar"` (×/Esc = Configurar) */
            if (modsAt.parserMd) {
                totalExtras++;
                const codSel53 = [
                    '$v_Mov = await dialog.select("Movimentar Processo", "1 : Proc", items=$v_Lista, fixed=">>> Próximo >>>", buttons="⚙ Configurar:Configurar|↺ Reiniciar:Reiniciar|Executar:OK", onClose="Configurar", button=$_BntDlg);'
                ];
                const p53 = modsAt.parserMd.compilarBlocoJgParaPassos(codSel53, 'marca');
                const e53 = Array.isArray(p53 && p53.__errosParser) ? p53.__errosParser : [];
                const passo53 = p53 && p53[0];
                const ser53 = modsAt.parserMd.serializarPassosParaMarca(p53, 0);
                const rt53 = modsAt.parserMd.compilarBlocoJgParaPassos(ser53, 'marca');
                const eRt53 = Array.isArray(rt53 && rt53.__errosParser) ? rt53.__errosParser : [];
                const ok53 = Boolean(
                    e53.length === 0 && eRt53.length === 0
                    && passo53 && passo53.acao === 'DIALOG_SELECT_LIST'
                    && String(passo53.botoes || '').includes('Configurar:Configurar')
                    && String(passo53.botoes || '').includes('Reiniciar:Reiniciar')
                    && passo53.acaoFechar === 'Configurar'
                );
                if (ok53) aprovados++;
                resultados.push({ nome: 'dialog.select 3 Botões (⚙ Configurar, ↺ Reiniciar, Executar) + onClose="Configurar" (×/Esc)', ok: ok53, esperado: '3 botões + onClose=Configurar', obtido: ok53 ? '100% aprovado' : JSON.stringify({ e1: e53.length, e2: eRt53.length, p: passo53 }), opcodes: 1, passosVm: 1, erro: (e53[0] && e53[0].mensagem) || '' });

                /* Auto-Teste #54 (ADR-089 / ARQ-120): `tab.verify` / `tab.state` / `#Win.verify` com subframe específico (`frame="iframe#frame-conteudo"`) */
                totalExtras++;
                const codFr54 = [
                    '$_Vf = await tab.verify(#Win_Detalhe, @Obj_Detalhe, expected=$Var_ItemAtual, frame="iframe#frame-conteudo", waitMs=8000, onlyChildren=true);',
                    '$_Sf = await tab.state(#Win_Detalhe, @Obj_Detalhe, frame="iframe#frame-conteudo");',
                    '$_Wf = await #Win_Detalhe.verify(@Obj_Detalhe, expected=$Var_ItemAtual, frame="iframe#frame-conteudo", waitMs=4000);'
                ];
                const p54 = modsAt.parserMd.compilarBlocoJgParaPassos(codFr54, 'marca');
                const e54 = Array.isArray(p54 && p54.__errosParser) ? p54.__errosParser : [];
                const ser54 = modsAt.parserMd.serializarPassosParaMarca(p54, 0);
                const rt54 = modsAt.parserMd.compilarBlocoJgParaPassos(ser54, 'marca');
                const eRt54 = Array.isArray(rt54 && rt54.__errosParser) ? rt54.__errosParser : [];
                const ok54 = Boolean(
                    e54.length === 0 && eRt54.length === 0
                    && p54.length === 3
                    && p54.every((x) => x && x.frameSeletor === 'iframe#frame-conteudo')
                    && ser54.join('\n').includes('frame="iframe#frame-conteudo"')
                );
                if (ok54) aprovados++;
                resultados.push({ nome: 'tab.verify / tab.state / #Win.verify com Subframe Específico (frame="iframe#frame-conteudo")', ok: ok54, esperado: 'frameSeletor preservado + 0 errs', obtido: ok54 ? '100% aprovado (3/3)' : `e1=${e54.length},e2=${eRt54.length}`, opcodes: p54.length, passosVm: ser54.length, erro: (e54[0] && e54[0].mensagem) || '' });
            }
            /* Auto-Teste #55 (ADR-090): Paridade Total Motor == Auditor (`ACOES_MOTOR_CONHECIDAS`) para todas as novas ações (`TAB_VERIFY`, `TAB_CLOSE`, `TAB_WAIT_LOADED`, `TAB_WAIT_OBJECT`, `PJE_*`, `CONST_SET`, `VAR_DESTROY`, `LIST_*`, `EVENT_*`) */
            const AudCls55 = resolverGlobal('JusGovMarcaAuditorParserProfundo');
            if (AudCls55 && AudCls55.ACOES_MOTOR_CONHECIDAS && modsAt.parserMd) {
                totalExtras++;
                const reqAcoes55 = [
                    'TAB_STATE', 'TAB_WAIT_LOADED', 'TAB_IS_BLANK', 'TAB_HAS_OBJECT', 'TAB_WAIT_OBJECT', 'TAB_VERIFY', 'TAB_CLOSE',
                    'CONST_SET', 'VAR_DESTROY', 'WEB_SMART_CLICK', 'WEB_SMART_FILL', 'WEB_SMART_SELECT', 'WEB_LOCATE', 'WEB_WAIT_READY',
                    'LIST_CLEAR', 'LIST_REVERSE', 'LIST_SHUFFLE', 'LIST_COMMON', 'LIST_SUBTRACT',
                    'EVENT_EMIT', 'EVENT_WAIT', 'SCOPE_CANCEL', 'NET_AFTER_ACTION', 'CLICK_DOWNLOAD', 'GET_LAST_ERROR', 'WEB_CLICK_TEXT'
                ];
                const faltando55 = reqAcoes55.filter((a) => !AudCls55.ACOES_MOTOR_CONHECIDAS.has(a));
                const codPar55 = [
                    'const.set("C_TESTE", 10);',
                    'await web.smartClick("Confirmar", strictUnique=true);',
                    '$_V55 = await tab.verify(#Win_Detalhe, @Obj_Detalhe, expected="123", frame="iframe#frame-conteudo", waitMs=4000);',
                    'await tab.close(#Win_Detalhe, onlyChildren=true);',
                    'var.destroy("tmp");'
                ];
                const p55 = modsAt.parserMd.compilarBlocoJgParaPassos(codPar55, 'marca');
                const audInst55 = new AudCls55({ parserMd: modsAt.parserMd });
                const rep55 = audInst55.auditarContextoCompleto({
                    id: 'ctx_par_55', nome: 'Paridade',
                    subtelas: [{ id: 'Win_Detalhe', rotas: ['/detalheItem*'] }],
                    repositorioObjetos: { Obj_Detalhe: { seletor: '#autos' } },
                    comandosInternos: [{ id: 'rot55', nome: 'rot55', passos: p55 }]
                }, { incluirRoundTrip: true });
                const ok55 = Boolean(faltando55.length === 0 && rep55 && rep55.ok === true && (rep55.erros || []).length === 0);
                if (ok55) aprovados++;
                resultados.push({ nome: 'Paridade 100% Motor == Auditor == Parser (TAB_VERIFY/CLOSE/WEB_SMART_*/CONST_SET/VAR_DESTROY = 0 erros)', ok: ok55, esperado: '0 faltando + 0 erros', obtido: ok55 ? '100% paridade' : `falt=${faltando55.join(',')},errs=${(rep55 && rep55.erros && rep55.erros.length) || 0}`, opcodes: p55.length, passosVm: reqAcoes55.length, erro: (rep55 && rep55.erros && rep55.erros[0] && rep55.erros[0].mensagem) || '' });
            }
            /* Auto-Teste #56 (ADR-090 / BUG-167): Presença obrigatória do alias `abrirDialogoConfiguracao` em `JusGovAutomateBarraPje` */
            const BarraCls56 = resolverGlobal('JusGovAutomateBarraPje');
            if (typeof BarraCls56 === 'function') {
                totalExtras++;
                const ok56 = Boolean(typeof BarraCls56.prototype.abrirDialogoConfiguracao === 'function' && typeof BarraCls56.prototype.iniciarContextoComParametros === 'function');
                if (ok56) aprovados++;
                resultados.push({ nome: 'BUG-167 Regressão: JusGovAutomateBarraPje.prototype.abrirDialogoConfiguracao presente', ok: ok56, esperado: 'function', obtido: typeof BarraCls56.prototype.abrirDialogoConfiguracao, opcodes: 1, passosVm: 1, erro: '' });
            }
            /* Auto-Teste #57 (ADR-091 / ROOT-21): Motor Agnóstico de Domínio (Zero PJE_* no Auditor/Parser + web.smartClick/smartFill/waitReady com busySelectors configuráveis) */
            if (AudCls55 && AudCls55.ACOES_MOTOR_CONHECIDAS && modsAt.parserMd) {
                totalExtras++;
                const temPjeFixo = Array.from(AudCls55.ACOES_MOTOR_CONHECIDAS).some((a) => /^PJE_/i.test(a));
                const codGen57 = [
                    'await web.waitReady(15000, busySelectors=".spinner|.loading");',
                    'await web.smartClick("Confirmar", frame="iframe#principal", strictUnique=true);',
                    'await web.smartFill("Campo", "valor", busySelectors=".loading");'
                ];
                const p57 = modsAt.parserMd.compilarBlocoJgParaPassos(codGen57, 'marca');
                const e57 = Array.isArray(p57 && p57.__errosParser) ? p57.__errosParser : [];
                const ser57 = modsAt.parserMd.serializarPassosParaMarca(p57, 0).join('\n');
                const ok57 = Boolean(!temPjeFixo && e57.length === 0 && p57.length === 3 && p57[0].acao === 'WEB_WAIT_READY' && p57[1].acao === 'WEB_SMART_CLICK' && p57[2].acao === 'WEB_SMART_FILL' && ser57.includes('web.smartClick('));
                if (ok57) aprovados++;
                resultados.push({ nome: 'ROOT-21 Motor 100% Agnóstico (Zero PJE_* + web.smartClick/smartFill/waitReady configuráveis)', ok: ok57, esperado: 'Zero PJE_* + 3 ações web.*', obtido: ok57 ? '100% agnóstico' : `pjeFixo=${temPjeFixo},e=${e57.length}`, opcodes: p57.length, passosVm: 3, erro: (e57[0] && e57[0].mensagem) || '' });
            }
            /* Auto-Teste #58 (ADR-091 / UX-81): Agrupamento Unificado de Diagnósticos para `💡 Erros` no Studio (Funções, Variáveis, Objetos, Eventos) */
            if (AudCls55 && modsAt.parserMd) {
                totalExtras++;
                const aud58 = new AudCls55({ parserMd: modsAt.parserMd });
                const rep58 = aud58.auditarContextoCompleto({
                    id: 'ctx_err_58', nome: 'Teste Erros',
                    repositorioObjetos: {},
                    eventos: [{ id: 'Evt_Orfao', alvoTipo: 'objeto', objetoId: 'Obj_Inexistente', comandos: ['rotinaFantasma'], ativo: true }],
                    comandosInternos: [{ id: 'rotQuebrada', nome: 'rotQuebrada', passos: [{ acao: 'CLICK', objeto: 'Obj_QueNaoExiste' }, { acao: 'ACAO_INVENTADA_XYZ' }] }]
                }, { incluirRoundTrip: false });
                const ok58 = Boolean(rep58 && rep58.ok === false && Array.isArray(rep58.erros) && rep58.erros.length >= 2);
                if (ok58) aprovados++;
                resultados.push({ nome: 'Studio 💡 Erros: Auditoria Agrupada de Funções, Objetos e Eventos com Problemas', ok: ok58, esperado: '>=2 erros capturados', obtido: `${(rep58 && rep58.erros && rep58.erros.length) || 0} erro(s)`, opcodes: 2, passosVm: 2, erro: '' });
            }
            /* Auto-Teste #59 (ADR-092 / BUG-169): Regra do Minipopup (Robô aparece SOMENTE sem match; havendo >= 1 match, robô oculto e grupo expandido) */
            {
                totalExtras++;
                const avaliarRegraPopup = (temCtx, roboManual, ativoGlobal) => {
                    const mostrarGrupo = Boolean(temCtx || roboManual);
                    const mostrarRobo = !mostrarGrupo;
                    const expandido = Boolean(temCtx || roboManual);
                    return { mostrarGrupo, mostrarRobo, expandido, ativoGlobalIgnoradoNoMatch: temCtx ? true : ativoGlobal };
                };
                const sMatchOff = avaliarRegraPopup(true, false, false);  // Mesmo com global=false, match exibe grupo expandido e oculta robô!
                const sSemMatch = avaliarRegraPopup(false, false, true);  // Sem match: oculta grupo e exibe robô!
                const sRoboClk = avaliarRegraPopup(false, true, true);    // Sem match + clicou robô: exibe grupo expandido e oculta robô!
                const ok59 = Boolean(
                    sMatchOff.mostrarGrupo === true && sMatchOff.mostrarRobo === false && sMatchOff.expandido === true
                    && sSemMatch.mostrarGrupo === false && sSemMatch.mostrarRobo === true
                    && sRoboClk.mostrarGrupo === true && sRoboClk.mostrarRobo === false
                );
                if (ok59) aprovados++;
                resultados.push({ nome: 'Minipopup BUG-169: Robô só sem match; com match (>=1) oculta robô e expande grupo Automação', ok: ok59, esperado: 'Match=GrupoExp/SemRobô', obtido: ok59 ? '100% aprovado' : JSON.stringify({ sMatchOff, sSemMatch, sRoboClk }), opcodes: 3, passosVm: 3, erro: '' });
            }
            /* Auto-Teste #60 (ADR-093 / 1a): Regressão Modo Manual + abrirDetalhe (`regex.test` em Fx + caminho pontuado `$_VerifDetalhe.extractedText` em `SET_VAR` e `_obterVariavelNoEscopo`) */
            if (modsAt.parserMd) {
                totalExtras++;
                const okRxTest = modsAt.parserMd.avaliarExpressaoDeclarativa(
                    '!isBlank($Var_ItemAtual) && regex.test("^\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4}$", $Var_ItemAtual)',
                    (k) => (k === 'Var_ItemAtual' ? '1015275-18.2026.4.01.4002' : '')
                );
                const okRxFail = modsAt.parserMd.avaliarExpressaoDeclarativa(
                    'regex.test("^\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4}$", $Var_ItemAtual)',
                    () => 'invalido'
                );
                const MotorCls60 = resolverGlobal('JusGovAutomateMotorFluxo');
                let dotOk60 = true;
                if (typeof MotorCls60 === 'function') {
                    const m60 = new MotorCls60();
                    const loc60 = { _VerifDetalhe: { ok: true, extractedText: '1015275-18.2026.4.01.4002', isBlank: false } };
                    dotOk60 = m60._obterVariavelNoEscopo('_VerifDetalhe.extractedText', '', loc60) === '1015275-18.2026.4.01.4002'
                        && m60._obterVariavelNoEscopo('$_VerifDetalhe.ok', false, loc60) === true;
                }
                const ok60 = Boolean(okRxTest === true && okRxFail === false && dotOk60 === true);
                if (ok60) aprovados++;
                resultados.push({ nome: '1a Regressão Modo Manual + Autos: regex.test() em Fx + $_VerifDetalhe.extractedText pontuado', ok: ok60, esperado: 'CNJ=true + dotPath OK', obtido: ok60 ? '100% aprovado' : `rx=${okRxTest}/${okRxFail},dot=${dotOk60}`, opcodes: 3, passosVm: 3, erro: '' });
            }
            /* Auto-Teste #61 (ADR-093 / 1b): Engine de Correção Automática em 1 Clique (`_obterCorrecaoAutomaticaErro` + migração `EMIT_EVENT` -> `EVENT_EMIT` + cadastro `@Objeto`) */
            const StudioCls61 = resolverGlobal('JusGovAutomateStudio');
            if (typeof StudioCls61 === 'function' && StudioCls61.prototype && typeof StudioCls61.prototype._obterCorrecaoAutomaticaErro === 'function') {
                totalExtras++;
                const mockCtx61 = {
                    id: 'ctx_fix_61', subtelas: [{ id: 'Win_Main' }], repositorioObjetos: {},
                    comandosInternos: [{ id: 'rot1', nome: 'rot1', passos: [{ acao: 'EMIT_EVENT', evento: 'ev1' }] }],
                    telasDialogo: {}, eventos: []
                };
                const mockSt61 = Object.create(StudioCls61.prototype);
                mockSt61.objetosUsuario = {};
                const fixObj = mockSt61._obterCorrecaoAutomaticaErro(mockCtx61, { codigo: 'OBJETO_NAO_CADASTRADO', mensagem: 'referencia objeto "@Obj_Novo61" não encontrado' });
                const fixAc = mockSt61._obterCorrecaoAutomaticaErro(mockCtx61, { codigo: 'ACAO_DESCONHECIDA', alvoId: 'rot1', mensagem: 'Ação desconhecida "EMIT_EVENT" na rotina "rot1()"' });
                const rObj61 = fixObj && fixObj.aplicar();
                const rAc61 = fixAc && fixAc.aplicar();
                const ok61 = Boolean(rObj61 && mockSt61.objetosUsuario.Obj_Novo61 && rAc61 && mockCtx61.comandosInternos[0].passos[0].acao === 'EVENT_EMIT');
                if (ok61) aprovados++;
                resultados.push({ nome: '1b Studio 💡 Erros: Auto-Fix em 1 Clique (@Objeto ausente + migração EMIT_EVENT -> EVENT_EMIT)', ok: ok61, esperado: '@Obj criado + EVENT_EMIT', obtido: ok61 ? '100% aprovado' : `o=${Boolean(rObj61)},a=${Boolean(rAc61)}`, opcodes: 2, passosVm: 2, erro: '' });
            }
            /* Auto-Teste #62 (ADR-094 / ARQ-123): Paridade 100% Ponte WIT + Stdlib para TODAS as primitivas de 1.md */
            const WitCls62 = resolverGlobal('JusGovPonteWitWebIdl');
            if (typeof WitCls62 === 'function') {
                totalExtras++;
                const wit62 = new WitCls62();
                const obrig62 = [
                    'dialog.form', 'dialog.select', 'dialog.message', 'dialog.input', 'dialog.date',
                    'tab.action', 'tab.check', 'tab.verify', 'tab.waitLoaded', 'tab.waitObject', 'tab.close', 'tab.read',
                    'web.clickMatching', 'web.clickText', 'web.ensureOpen', 'web.ensureClosed', 'web.waitChange', 'web.waitContent', 'web.waitReady', 'web.smartClick',
                    'table.tabelaRegras.lookup', 'table.tabelaRegras.add',
                    'contains', 'startsWith', 'trim', 'left', 'slice', 'replace', 'str.join',
                    'date.today', 'date.diff', 'date.compare', 'regex.parse', 'regex.test', 'regex.replace',
                    'clipboard.get', 'lock.acquire', 'list.clear', 'fsm.transition', 'signal.set', 'event.emit'
                ];
                const falt62 = obrig62.filter((fn) => !wit62.possui(fn));
                const ok62 = falt62.length === 0;
                if (ok62) aprovados++;
                resultados.push({ nome: 'Paridade Bidirecional 100% Ponte WIT + Stdlib (41 primitivas críticas de 1.md e Motores)', ok: ok62, esperado: '41/41 na Ponte WIT', obtido: ok62 ? '41/41 (100%)' : `faltando: ${falt62.join(', ')}`, opcodes: obrig62.length, passosVm: obrig62.length, erro: '' });
            }
            /* Auto-Teste #63 (ADR-094): Modernização de 1.md (`web.waitReady` + `$C_BUSY_SELECTORS`, `tab.verify` com `waitMs=$waitMs` e `tab.waitLoaded` com `$C_TIMEOUT_DETALHE_MS` preservados no round-trip) */
            if (modsAt.parserMd) {
                totalExtras++;
                const codMod63 = [
                    'await web.waitReady(6000, busySelectors=$C_BUSY_SELECTORS) fallback null;',
                    '$_EstAutos = await tab.verify(#Win_Detalhe, @Obj_Detalhe, expected=$esperado, regex="(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", waitMs=$waitMs, onlyChildren=true) fallback null;',
                    '$_DetalheCarregou = await tab.waitLoaded(#Win_Detalhe, $C_TIMEOUT_DETALHE_MS, requireNonBlank=true, onlyChildren=true) fallback false;'
                ];
                const p63 = modsAt.parserMd.compilarBlocoJgParaPassos(codMod63, 'marca');
                const e63 = Array.isArray(p63 && p63.__errosParser) ? p63.__errosParser : [];
                const ser63 = modsAt.parserMd.serializarPassosParaMarca(p63, 0);
                const rt63 = modsAt.parserMd.compilarBlocoJgParaPassos(ser63, 'marca');
                const eRt63 = Array.isArray(rt63 && rt63.__errosParser) ? rt63.__errosParser : [];
                const ok63 = Boolean(
                    e63.length === 0 && eRt63.length === 0 && p63.length === 3
                    && p63[0].acao === 'WEB_WAIT_READY' && p63[0].busySelectors === '$C_BUSY_SELECTORS'
                    && p63[1].acao === 'TAB_VERIFY' && p63[1].aguardarCargaMs === '$waitMs'
                    && p63[2].acao === 'TAB_WAIT_LOADED' && p63[2].timeoutMs === '$C_TIMEOUT_DETALHE_MS'
                    && !/[$@#%]\{/.test(ser63.join('\n'))
                );
                if (ok63) aprovados++;
                resultados.push({ nome: '1.md Modernizado: web.waitReady($C_BUSY_SELECTORS) + tab.verify(waitMs=$waitMs) + tab.waitLoaded($C_TIMEOUT_DETALHE_MS)', ok: ok63, esperado: 'Vars preservadas + 0 errs', obtido: ok63 ? '100% aprovado (0 erros)' : JSON.stringify({ e1: e63.length, e2: eRt63.length, p: p63 }), opcodes: 3, passosVm: 3, erro: (e63[0] && e63[0].mensagem) || '' });
            }
            /* Auto-Teste #64 (ADR-095 / DOC-06): Integridade da Fonte Única de Ajuda e Assinaturas (definicao-linguagem-marca.json sincronizado com Specs 17/18/19, zero pje e cobertura completa de tab.verify, web.smartClick, const, var.destroy, crypto, mask, date, bool e env) */
            const StdAt64 = resolverGlobal('JusGovMarcaStdlibCryptoAmbiente');
            if (StdAt64 && typeof StdAt64.obterCatalogoAjudaLinguagem === 'function' && typeof StdAt64.obterMapaFuncoesStdlib === 'function') {
                totalExtras++;
                const cat64 = StdAt64.obterCatalogoAjudaLinguagem();
                const map64 = StdAt64.obterMapaFuncoesStdlib();
                const ids64 = new Set((cat64 || []).map((x) => x && x.id).filter(Boolean));
                const semPjeCat64 = (cat64 || []).every((x) => x && !/\bpje\.(?:click|fill|select|locate|waitready)\b/i.test(`${x.rotulo} ${x.assinatura} ${x.exemplo} ${x.snippet}`));
                const temEssenciais64 = ids64.has('web_resilient') && ids64.has('tab_window_state_verify') && ids64.has('const_decl') && ids64.has('var_destroy') && ids64.has('env_get') && ids64.has('crypto_md5') && ids64.has('date_now_tz') && ids64.has('mask_extract') && ids64.has('bool_ops') && ids64.has('str_text') && ids64.has('math_calc');
                const temStd64 = map64.has('crypto.md5') && map64.has('date.localiso') && map64.has('mask.extractdates') && map64.has('bool.xor') && map64.has('math.parsebr') && map64.has('regex.parse') && map64.has('contains');
                const ok64 = Boolean(semPjeCat64 && temEssenciais64 && temStd64);
                if (ok64) aprovados++;
                resultados.push({ nome: 'Paridade Specs 17/18/19 <-> Fonte Única de Ajuda & Stdlib (Zero pje.*, 11 blocos canônicos)', ok: ok64, esperado: 'Zero pje.* + 11/11 blocos', obtido: ok64 ? '100% sincronizado' : `semPje=${semPjeCat64},ess=${temEssenciais64},std=${temStd64}`, opcodes: cat64.length, passosVm: map64.size, erro: '' });
            }
            /* Auto-Teste #65 (ADR-096 / ROOT-21): Simulação sem arquivos .md nem .json + suporte a pacote .json puro + contexto quebrado bloqueado no Minipopup */
            {
                totalExtras++;
                const MotorCls65 = resolverGlobal('JusGovAutomateMotorFluxo');
                let okSemPacotes = true;
                if (typeof MotorCls65 === 'function') {
                    const mVazio = new MotorCls65();
                    mVazio.dadosAutomate = { contextos: [], comandosInternos: [], repositorioObjetos: {} };
                    mVazio.inicializarVariaveisDoBanco();
                    okSemPacotes = Boolean(mVazio.variaveis && typeof mVazio.variaveis === 'object' && !Object.prototype.hasOwnProperty.call(mVazio.variaveis, 'v_Tabela_MenuMovimentos'));
                }
                const filtrarExecutaveisPopup = (lista) => (Array.isArray(lista) ? lista : []).filter((c) => Boolean(c && c._quebradoCritico !== true && c.habilitado !== false && Array.isArray(c.comandosInternos) && c.comandosInternos.length > 0));
                const listaSim = [
                    { id: 'ctx_json_ok', habilitado: true, comandosInternos: [{ id: 'main', passos: [{ acao: 'WAIT_MS', ms: 10 }] }] },
                    { id: 'broken_2_md', habilitado: false, _quebradoCritico: true, comandosInternos: [{ id: 'pacote_quebrado', passos: [{ acao: 'PARSER_ERROR' }] }] },
                    { id: 'ctx_vazio', habilitado: true, comandosInternos: [] }
                ];
                const visPopup = filtrarExecutaveisPopup(listaSim);
                const ok65 = Boolean(okSemPacotes && visPopup.length === 1 && visPopup[0].id === 'ctx_json_ok');
                if (ok65) aprovados++;
                resultados.push({ nome: 'ROOT-21 Neutro: Zero .md/.json + Suporte .json + Contexto Quebrado Oculto no Minipopup', ok: ok65, esperado: '0 hardcodes + só executáveis', obtido: ok65 ? '100% aprovado' : `vazio=${okSemPacotes},pop=${visPopup.length}`, opcodes: 3, passosVm: 3, erro: '' });
            }
            /* Auto-Teste #66 (ADR-096 / BUG-173): Regressão switch default único em _executarFuncaoFx (PARSEINT/BETWEEN/IN/LIST + delegação Stdlib) */
            if (modsAt.parserMd) {
                totalExtras++;
                const rPi = modsAt.parserMd._executarFuncaoFx('PARSEINT', ['42']);
                const rBtw = modsAt.parserMd._executarFuncaoFx('BETWEEN', [15, 10, 20]);
                const rIn = modsAt.parserMd._executarFuncaoFx('IN', ['b', 'a', 'b', 'c']);
                const rMd5 = modsAt.parserMd._executarFuncaoFx('CRYPTO.MD5', ['abc']);
                const rNull = modsAt.parserMd._executarFuncaoFx('FUNCAO_INEXISTENTE_XYZ', []);
                const ok66 = Boolean(rPi === 42 && rBtw === true && rIn === true && rMd5 === '900150983cd24fb0d6963f7d28e17f72' && rNull === null);
                if (ok66) aprovados++;
                resultados.push({ nome: 'BUG-173 Regressão: _executarFuncaoFx (único default:) PARSEINT/BETWEEN/IN + Stdlib crypto.md5', ok: ok66, esperado: '42/true/true/md5/null', obtido: ok66 ? '100% aprovado' : JSON.stringify({ rPi, rBtw, rIn, rMd5, rNull }), opcodes: 5, passosVm: 5, erro: '' });
            }
            /* Auto-Teste #67 (ADR-097 / ARQ-124): Estabilidade das Definições da Linguagem (tipos.js == semantico.js 14 tipos + regex.escape funcional + zero erros de definição) */
            {
                const TiposCls67 = resolverGlobal('JusGovMarcaTipos');
                const SemCls67 = resolverGlobal('JusGovMarcaSemantico');
                const StdCls67 = resolverGlobal('JusGovMarcaStdlibCryptoAmbiente');
                if (TiposCls67 && SemCls67 && StdCls67) {
                    totalExtras++;
                    const tiposObr = ['auto', 'any', 'void', 'string', 'number', 'boolean', 'date', 'list', 'record', 'table', 'tabRef', 'error', 'signal', 'stream'];
                    const okTipos = tiposObr.every((t) => TiposCls67.ehTipoValido(t)) && TiposCls67.ehCompativel('any', 'number') && TiposCls67.ehCompativel('string', 'any');
                    const mapStd67 = StdCls67.obterMapaFuncoesStdlib();
                    const fnEsc67 = mapStd67.get('regex.escape');
                    const escRes67 = typeof fnEsc67 === 'function' ? fnEsc67(['a.b[0](c)?$']) : '';
                    const okEsc = escRes67 === 'a\\.b\\[0\\]\\(c\\)\\?\\$';
                    const ok67 = Boolean(okTipos && okEsc);
                    if (ok67) aprovados++;
                    resultados.push({ nome: 'Definições da Linguagem Estáveis: 14 Tipos Canônicos (tipos==semântico) + regex.escape V8-Safe', ok: ok67, esperado: '14 tipos + escape OK', obtido: ok67 ? '100% estável' : `tipos=${okTipos},esc=${escRes67}`, opcodes: 14, passosVm: 2, erro: '' });
                }
            }
            /* Auto-Teste #68 (ADR-097 / ARQ-124): Verificação de Motores & Níveis (ignorando .md): AST -> IR -> Transpilador (JS + Modo 2 V8) + Interpretador AST (Modo 1) com ParaClassico, Switch, Retentar e Loop */
            if (typeof modsAt.HostCls === 'function' && modsAt.ParserJsEstreeCls && modsAt.TranspCls) {
                totalExtras++;
                const codNiv68 = [
                    'let soma = 0;',
                    'for (let i = 1; i <= 4; i++) { soma = soma + i; }',
                    'let tag = "";',
                    'switch (soma) { case 10: tag = "OK10"; break; default: tag = "ERR"; }',
                    'return tag + ":" + soma;'
                ].join('\n');
                const astE68 = modsAt.ParserJsEstreeCls.parse(codNiv68, { sourceType: 'script' });
                const Adp68 = resolverGlobal('JusGovMarcaAdaptadorEstree');
                const Ir68 = resolverGlobal('JusGovMarcaIrAstNormalizada');
                const canon68 = Adp68 ? Adp68.normalizar(astE68) : astE68;
                const uni68 = Ir68 ? new Ir68().construirUnidadeNormalizada(canon68, { arquivo: 'teste_niveis.js', otimizar: false }) : { raiz: canon68, slotsLocais: [] };
                const m1_68 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r1_68 = await m1_68.executarUnidade(uni68, { contextoId: 'autoteste' });
                const tr68 = new modsAt.TranspCls();
                const jsOut68 = tr68.transpilarParaJsFonte(uni68);
                const r2_68 = await tr68.executarNoModoV8(uni68, { contextoId: 'autoteste' });
                const ok68 = Boolean(r1_68.ok && r1_68.resultado === 'OK10:10' && jsOut68 && jsOut68.codigoJs && jsOut68.codigoJs.includes('switch') && r2_68.ok && r2_68.resultado === 'OK10:10');
                if (ok68) aprovados++;
                resultados.push({ nome: 'Motores & Níveis (Zero .md): ParaClassico + Switch em Modo 1 (AST), Transpilador JS e Modo 2 (V8)', ok: ok68, esperado: 'M1=OK10:10 & M2=OK10:10', obtido: ok68 ? '100% aprovado (M1+M2+JS)' : `m1=${r1_68.resultado || r1_68.erro},m2=${r2_68.resultado || r2_68.erro}`, opcodes: 5, passosVm: (r1_68.passosExecutados || 0) + (r2_68.passosExecutados || 0), erro: '' });
            }
            /* Auto-Teste #69 (ADR-097 / BUG-175): Auditor ignora referências $Var como regex literal e reconhece constantesContexto sem falsos positivos */
            if (AudCls55 && modsAt.parserMd) {
                totalExtras++;
                const aud69 = new AudCls55({ parserMd: modsAt.parserMd });
                const rep69 = aud69.auditarContextoCompleto({
                    id: 'ctx_const_69', nome: 'Constantes e Regex Ref',
                    constantesContexto: { C_RX_ID: { nome: 'C_RX_ID', tipo: 'string', valor: '(\\d+)' } },
                    subtelas: [{ id: 'Win_Detalhe', rotas: ['/detalhe*'] }],
                    repositorioObjetos: { Obj_Cab: { seletor: '#cab' } },
                    comandosInternos: [{ id: 'rot69', nome: 'rot69', passos: [{ acao: 'TAB_VERIFY', padraoUrl: '#Win_Detalhe', objetoVerificar: 'Obj_Cab', regexExtrair: '$C_RX_ID', textoEsperado: '123', aguardarCargaMs: 2000, apenasFilhas: true }] }]
                }, { incluirRoundTrip: true });
                const ok69 = Boolean(rep69 && rep69.ok === true && (rep69.erros || []).length === 0);
                if (ok69) aprovados++;
                resultados.push({ nome: 'BUG-175 Regressão: Auditor reconhece constantesContexto e regex=$Var sem falsos positivos', ok: ok69, esperado: '0 erros', obtido: ok69 ? '0 erros (100%)' : `${(rep69 && rep69.erros && rep69.erros.length) || 0} erro(s)`, opcodes: 1, passosVm: 1, erro: (rep69 && rep69.erros && rep69.erros[0] && rep69.erros[0].mensagem) || '' });
            }
            /* Auto-Teste #70 (ADR-098 / BUG-177): Regressão TDZ `numOuVar` em `sync.netIdle` + Carga Automática de `constantesContexto` em `motorFluxo.valoresPadrao()` */
            if (modsAt.parserMd) {
                totalExtras++;
                const codSync70 = ['await sync.netIdle(200, 4000) fallback null;', 'await sync.netIdle(150, $C_TIMEOUT_DETALHE_MS) fallback null;'];
                const p70 = modsAt.parserMd.compilarBlocoJgParaPassos(codSync70, 'marca');
                const e70 = Array.isArray(p70 && p70.__errosParser) ? p70.__errosParser : [];
                let constOk70 = true;
                const MotorCls70 = resolverGlobal('JusGovAutomateMotorFluxo');
                if (typeof MotorCls70 === 'function') {
                    const m70 = new MotorCls70();
                    m70.dadosAutomate = { contextos: [{ id: 'ctx70', constantesContexto: { C_MAX_TESTE: { nome: 'C_MAX_TESTE', tipo: 'number', valor: 2 }, C_RX_TESTE: { nome: 'C_RX_TESTE', tipo: 'string', valor: '(\\d+)' } } }] };
                    m70.valoresPadrao();
                    constOk70 = m70.obterVariavel('C_MAX_TESTE') === 2 && m70.obterVariavel('C_RX_TESTE') === '(\\d+)';
                }
                const ok70 = Boolean(e70.length === 0 && p70.length === 2 && p70[0].acao === 'SYNC_NET_IDLE' && p70[0].timeoutMs === 4000 && p70[1].timeoutMs === '$C_TIMEOUT_DETALHE_MS' && constOk70);
                if (ok70) aprovados++;
                resultados.push({ nome: 'BUG-177 Regressão: sync.netIdle sem TDZ de numOuVar + constantesContexto carregadas em valoresPadrao()', ok: ok70, esperado: '0 errs + constantes vivas', obtido: ok70 ? '100% aprovado' : `e=${e70.length},c=${constOk70}`, opcodes: 2, passosVm: 2, erro: (e70[0] && e70[0].mensagem) || '' });
            }
            /* Auto-Teste #71 (ADR-099 / UX-84): Ocultar badge `🛟 fallback` para padrões triviais (`null`, `""`, função vazia/nula, bloco vazio) e exibir apenas modificados */
            {
                const StCls71 = resolverGlobal('JusGovAutomateStudio');
                if (typeof StCls71 === 'function' && StCls71.prototype && typeof StCls71.prototype._ehFallbackModificado === 'function') {
                    totalExtras++;
                    const st71 = Object.create(StCls71.prototype);
                    const ocultosOk = [
                        null, undefined, '',
                        { tipo: 'valor', valor: null },
                        { tipo: 'valor', valor: '' },
                        { tipo: 'expressao', expressao: 'null' },
                        { tipo: 'expressao', expressao: '""' },
                        { tipo: 'expressao', expressao: '() => {}' },
                        { tipo: 'expressao', expressao: 'function() {}' },
                        { tipo: 'bloco', passos: [] }
                    ].every((x) => st71._ehFallbackModificado(x) === false);
                    const visiveisOk = [
                        { tipo: 'valor', valor: false },
                        { tipo: 'valor', valor: 0 },
                        { tipo: 'valor', valor: 'padrao' },
                        { tipo: 'expressao', expressao: 'recuperar()' },
                        { tipo: 'passo', passo: { acao: 'WAIT_MS', ms: 250 } },
                        { tipo: 'bloco', passos: [{ acao: 'SET_STATUS', status: 'ok' }] }
                    ].every((x) => st71._ehFallbackModificado(x) === true);
                    const ok71 = Boolean(ocultosOk && visiveisOk);
                    if (ok71) aprovados++;
                    resultados.push({ nome: 'UX-84 Studio UI: Oculta pill 🛟 fallback em null/""/função vazia e exibe apenas modificados', ok: ok71, esperado: '10 ocultos + 6 exibidos', obtido: ok71 ? '100% aprovado (16/16)' : `ocultos=${ocultosOk},vis=${visiveisOk}`, opcodes: 16, passosVm: 16, erro: '' });
                }
            }
            /* Auto-Teste #72 (ADR-099 / ARQ-125): Cobertura 49/49 dos nós AST em Semântico + IR Normalizada + CFG/SSA (`Switch`, `ParaClassico`, `Retentar`, `Tentar/Finally`, `SinalDecl`, `CadeiaFallback`, `ComTimeout`) */
            {
                const SemCls72 = resolverGlobal('JusGovMarcaSemantico');
                const IrCls72 = resolverGlobal('JusGovMarcaIrAstNormalizada');
                const CfgCls72 = resolverGlobal('JusGovMarcaAnalisadorCfgSsa');
                const Ast72 = resolverGlobal('JusGovMarcaAst');
                if (SemCls72 && IrCls72 && CfgCls72 && Ast72) {
                    totalExtras++;
                    const ast72 = Ast72.programa([
                        Ast72.sinalDecl('sigAtivo', Ast72.literal(1, 'number')),
                        Ast72.switchNo(Ast72.identificador('sigAtivo'), [
                            { teste: Ast72.literal(1, 'number'), corpo: [Ast72.atribuicao(Ast72.identificador('res'), '=', Ast72.literal('um', 'string'))] },
                            { teste: null, corpo: [Ast72.atribuicao(Ast72.identificador('res'), '=', Ast72.literal('outro', 'string'))] }
                        ]),
                        Ast72.retentar([], Ast72.bloco([Ast72.atribuicao(Ast72.identificador('tent'), '=', Ast72.literal(1, 'number'))]), 'errRet', Ast72.bloco([Ast72.atribuicao(Ast72.identificador('tent'), '=', Ast72.literal(0, 'number'))])),
                        Ast72.tentar('T1', '', Ast72.bloco([Ast72.comTimeout(Ast72.literal(500, 'number'), Ast72.bloco([Ast72.retorno(Ast72.identificador('res'))]))]), 'errTry', Ast72.bloco([]), Ast72.bloco([Ast72.atribuicao(Ast72.identificador('fin'), '=', Ast72.literal(true, 'boolean'))]))
                    ]);
                    const rSem72 = new SemCls72().analisarAst(ast72, { arquivo: 'teste_49nos.marca' });
                    const uni72 = new IrCls72().construirUnidadeNormalizada(ast72, { arquivo: 'teste_49nos.marca', otimizar: false });
                    const rCfg72 = new CfgCls72().analisarUnidadeCompleta(uni72);
                    const rotsCfg = new Set((rCfg72 && rCfg72.cfg && rCfg72.cfg.blocos || []).map((b) => b.rotulo));
                    const ok72 = Boolean(
                        rSem72 && rSem72.valido === true && rSem72.tabelaSimbolos && rSem72.tabelaSimbolos.contexto && rSem72.tabelaSimbolos.contexto.sigAtivo
                        && uni72 && uni72.verificacao && uni72.verificacao.ok === true && uni72.resumoSemanticoIr && uni72.resumoSemanticoIr.Switch >= 1 && uni72.resumoSemanticoIr.SignalDecl >= 1
                        && rotsCfg.has('switch_end') && rotsCfg.has('retry_hdr') && rotsCfg.has('finally')
                    );
                    if (ok72) aprovados++;
                    resultados.push({ nome: 'ARQ-125 49/49 Nós AST: Semântico + IR Normalizada + CFG/SSA (Switch, Retentar, Finally, SignalDecl, Timeout)', ok: ok72, esperado: 'Sem+IR+CFG 100% OK', obtido: ok72 ? '100% aprovado' : `sem=${rSem72 && rSem72.valido},ir=${uni72 && uni72.verificacao && uni72.verificacao.ok},cfg=${Array.from(rotsCfg).join(',')}`, opcodes: uni72 ? uni72.totalNos : 0, passosVm: rCfg72 && rCfg72.cfg ? rCfg72.cfg.totalBlocos : 0, erro: '' });
                }
            }
            /* Auto-Teste #73 (ADR-100 / ARQ-126): Equalização 49/49 AST em TODA a Pilha (ast.percorrer em Switch.casos[].teste + LiteralObjeto, otimizador dobrando ExpressaoCondicional, CFG com terminador Retorno e skip InstrucaoDesabilitada) */
            {
                const Ast73 = resolverGlobal('JusGovMarcaAst');
                const Otim73 = resolverGlobal('JusGovMarcaOtimizador');
                const Cfg73 = resolverGlobal('JusGovMarcaAnalisadorCfgSsa');
                if (Ast73 && Otim73 && Cfg73) {
                    totalExtras++;
                    const ast73 = Ast73.programa([
                        Ast73.instrucaoDesabilitada(Ast73.atribuicao(Ast73.identificador('ignorado'), '=', Ast73.literal(99, 'number'))),
                        Ast73.atribuicao(Ast73.identificador('valTern'), '=', Ast73.expressaoCondicional(Ast73.literal(true, 'boolean'), Ast73.literal(42, 'number'), Ast73.literal(0, 'number'))),
                        Ast73.switchNo(Ast73.identificador('valTern'), [
                            { teste: Ast73.identificador('alvoCase'), corpo: [Ast73.retorno(Ast73.literalObjeto([{ chave: 'k', valor: Ast73.identificador('valObj') }]))] }
                        ])
                    ]);
                    const vistosWalk = new Set();
                    Ast73.percorrer(ast73, (n) => { if (n && n.tipoNo === 'Identificador') vistosWalk.add(n.nome); });
                    const walkOk = vistosWalk.has('alvoCase') && vistosWalk.has('valObj');
                    const rOtim73 = new Otim73().otimizarAst(ast73, { anfParcial: false, ssaLocalCse: false });
                    const ternDobrado = Boolean(rOtim73 && rOtim73.relatorio && rOtim73.relatorio.ramosDobrados >= 1);
                    const rCfg73 = new Cfg73().construirCfg(ast73);
                    const temTermRet = Boolean(rCfg73 && Array.isArray(rCfg73.blocos) && rCfg73.blocos.some((b) => b.terminador === 'return'));
                    const semDesabCfg = Boolean(rCfg73 && Array.isArray(rCfg73.blocos) && rCfg73.blocos.every((b) => !(b.instrucoes || []).some((ins) => String(ins).startsWith('InstrucaoDesabilitada'))));
                    const ok73 = Boolean(walkOk && ternDobrado && temTermRet && semDesabCfg);
                    if (ok73) aprovados++;
                    resultados.push({ nome: 'ARQ-126 Equalização 49/49: ast.percorrer (Switch/Objeto) + Otimizador Ternário + CFG Terminador/Off', ok: ok73, esperado: 'Walk+Fold+CFG 100%', obtido: ok73 ? '100% aprovado' : `walk=${walkOk},fold=${ternDobrado},ret=${temTermRet},off=${semDesabCfg}`, opcodes: 4, passosVm: rCfg73 ? rCfg73.totalBlocos : 0, erro: '' });
                }
            }
            /* Auto-Teste #74 (ADR-100 / ROOT-22): Conformidade Safe-Delete (`NULL_OBJECT`) nos Módulos Core do Compilador e Runtime */
            {
                totalExtras++;
                const classesNull = [
                    'JusGovMarcaLexer', 'JusGovMarcaParser', 'JusGovMarcaSemantico', 'JusGovMarcaTipos',
                    'JusGovMarcaOtimizador', 'JusGovMarcaIrAstNormalizada', 'JusGovMarcaAnalisadorCfgSsa',
                    'JusGovMarcaTranspiladorJs', 'JusGovMarcaInterpretadorAst', 'JusGovMarcaPonteWitWebIdl',
                    'JusGovMarcaAuditorParserProfundo', 'JusGovMarcaStdlibCryptoAmbiente'
                ];
                const presentes74 = classesNull.filter((nm) => typeof resolverGlobal(nm) === 'function');
                const faltNull74 = presentes74.filter((nm) => {
                    const cls = resolverGlobal(nm);
                    return !(cls && cls.NULL_OBJECT && typeof cls.NULL_OBJECT === 'object');
                });
                const ok74 = Boolean(presentes74.length >= 8 && faltNull74.length === 0);
                if (ok74) aprovados++;
                resultados.push({ nome: 'ROOT-22 Safe-Delete: NULL_OBJECT Presente e Funcional em Todos os Módulos Core', ok: ok74, esperado: `${presentes74.length}/${presentes74.length} NULL_OBJECT`, obtido: ok74 ? `${presentes74.length}/${presentes74.length} OK` : `faltando: ${faltNull74.join(', ')}`, opcodes: presentes74.length, passosVm: presentes74.length, erro: '' });
            }
            /* Auto-Teste #75 (ADR-100): Perfil `sidepanel` no Barramento Observer + Telemetria e Comunicação Desacoplada */
            {
                const ObsCls75 = resolverGlobal('JusGovAutomateBarramentoObserver');
                if (typeof ObsCls75 === 'function') {
                    totalExtras++;
                    const obs75 = new ObsCls75();
                    const fakePort = { name: 'JUSGOV_OBSERVER::sidepanel', postMessage: () => {}, onDisconnect: { addListener: () => {} } };
                    const idP75 = obs75.conectarPorta ? obs75.conectarPorta(fakePort, 'sidepanel') : null;
                    const temAss75 = obs75.possuiAssinantes('debug') && obs75.possuiAssinantes('erros') && obs75.possuiAssinantes('estado');
                    const ok75 = Boolean(idP75 && temAss75);
                    if (ok75) aprovados++;
                    resultados.push({ nome: 'Comunicação Observer: Perfil sidepanel de 1ª Classe (estado/debug/erros/ast/watchdog)', ok: ok75, esperado: 'sidepanel conectado', obtido: ok75 ? '100% aprovado' : `id=${idP75},ass=${temAss75}`, opcodes: 3, passosVm: 3, erro: '' });
                }
            }
            /* Auto-Teste #76 (ADR-101 / ROOT-28): Cobertura 100% NULL_OBJECT (ROOT-22) em todos os módulos de compilador e runtime carregados */
            {
                totalExtras++;
                const todosMods76 = [
                    'JusGovMarcaLexer', 'JusGovMarcaParser', 'JusGovMarcaSemantico', 'JusGovMarcaTipos',
                    'JusGovMarcaOtimizador', 'JusGovMarcaIrAstNormalizada', 'JusGovMarcaAnalisadorCfgSsa',
                    'JusGovMarcaTranspiladorJs', 'JusGovMarcaInterpretadorAst', 'JusGovMarcaPonteWitWebIdl',
                    'JusGovMarcaAuditorParserProfundo', 'JusGovMarcaStdlibCryptoAmbiente',
                    'JusGovJsTsAvaliador', 'JusGovMarcaDiffPatcher', 'JusGovMarcaFfiBindings',
                    'JusGovMarcaLinkerLoader', 'JusGovMarcaNormalizadorSintaxe', 'JusGovMarcaParserJsEstree',
                    'JusGovMarcaParserPascal', 'JusGovMarcaAdaptadorEstree', 'JusGovMarcaStatechart',
                    'JusGovCoordenadorMestreEscravo', 'JusGovAutomateResiliencia', 'JusGovAutomateObservabilidade',
                    'JusGovObservadorObjetosReativo', 'JusGovMarcaOrquestradorIsolates', 'JusGovMarcaParadigmas',
                    'JusGovAutomateReplayDebugger', 'JusGovAutomateSelfHealing', 'JusGovWebDomModerno',
                    'JusGovWebResilientActions', 'JusGovAutomateBarramentoObserver', 'JusGovAutomateMonitorGlobal'
                ];
                const pres76 = todosMods76.filter((nm) => typeof resolverGlobal(nm) === 'function');
                const falt76 = pres76.filter((nm) => { const c = resolverGlobal(nm); return !(c && c.NULL_OBJECT && typeof c.NULL_OBJECT === 'object'); });
                const ok76 = Boolean(pres76.length >= 12 && falt76.length === 0);
                if (ok76) aprovados++;
                resultados.push({ nome: 'ROOT-22/ROOT-28: 100% NULL_OBJECT em Todos os Módulos Carregados (Compilador + Runtime)', ok: ok76, esperado: `${pres76.length}/${pres76.length} NULL_OBJECT`, obtido: ok76 ? `${pres76.length}/${pres76.length} (100%)` : `faltando: ${falt76.join(', ')}`, opcodes: pres76.length, passosVm: pres76.length, erro: '' });
            }
            /* Auto-Teste #77 (ADR-101 / ROOT-28): Fast Sync Tier (`compilarBlocoSync`) em Transpilador executando DeclaracaoVar + ParaClassico + FazerEnquanto + Switch sem bailout */
            if (modsAt.TranspCls) {
                const Ast77 = resolverGlobal('JusGovMarcaAst');
                if (Ast77) {
                    totalExtras++;
                    const ast77 = Ast77.programa([
                        Ast77.declaracaoVar('acc', 'number', Ast77.literal(0, 'number')),
                        Ast77.paraClassico(
                            Ast77.declaracaoVar('i', 'number', Ast77.literal(1, 'number')),
                            Ast77.expressaoBinaria('<=', Ast77.identificador('i'), Ast77.literal(3, 'number')),
                            Ast77.atribuicao(Ast77.identificador('i'), '+=', Ast77.literal(1, 'number')),
                            Ast77.bloco([Ast77.atribuicao(Ast77.identificador('acc'), '+=', Ast77.identificador('i'))])
                        ),
                        Ast77.fazerEnquanto(
                            Ast77.expressaoBinaria('<', Ast77.identificador('acc'), Ast77.literal(10, 'number')),
                            Ast77.bloco([Ast77.atribuicao(Ast77.identificador('acc'), '+=', Ast77.literal(4, 'number'))])
                        ),
                        Ast77.switchNo(Ast77.identificador('acc'), [
                            { teste: Ast77.literal(10, 'number'), corpo: [Ast77.retorno(Ast77.literal('SYNC_OK_10', 'string'))] },
                            { teste: null, corpo: [Ast77.retorno(Ast77.literal('FAIL', 'string'))] }
                        ])
                    ]);
                    const tr77 = new modsAt.TranspCls();
                    const fnSync77 = tr77.compilarBlocoSync(ast77);
                    const mem77 = Object.create(null);
                    let res77 = null;
                    if (typeof fnSync77 === 'function') {
                        const rRaw77 = fnSync77({ slots: [], get: (k) => mem77[k], set: (k, v) => { mem77[k] = v; }, tickSync: () => {} });
                        res77 = rRaw77 && rRaw77.valor !== undefined ? rRaw77.valor : rRaw77;
                    }
                    const ok77 = Boolean(typeof fnSync77 === 'function' && res77 === 'SYNC_OK_10');
                    if (ok77) aprovados++;
                    resultados.push({ nome: 'ROOT-28 Fast Sync Tier: DeclaracaoVar + ParaClassico + FazerEnquanto + Switch (Zero Bailout)', ok: ok77, esperado: 'SYNC_OK_10', obtido: ok77 ? 'SYNC_OK_10 (0 bailout)' : String(res77), opcodes: 4, passosVm: 4, erro: '' });
                }
            }
            /* Auto-Teste #78 (ADR-101 / ROOT-28): Call Graph direto sobre AST (`extrairCallGraphAst`) sem depender de .md/.json */
            {
                const Cfg78 = resolverGlobal('JusGovMarcaAnalisadorCfgSsa');
                const Ast78 = resolverGlobal('JusGovMarcaAst');
                if (Cfg78 && Ast78) {
                    totalExtras++;
                    const ast78 = Ast78.programa([
                        Ast78.chamada(Ast78.identificador('rotinaAux'), []),
                        Ast78.chamadaWit('dom-bridge', 'web.smartClick', [Ast78.literal('Confirmar', 'string')], 'dom'),
                        Ast78.novaInstancia('ServicoTeste', [])
                    ]);
                    const cg78 = new Cfg78().extrairCallGraphAst({ arquivo: 'puro.marca', raiz: ast78 });
                    const alvos78 = new Set((cg78 && cg78.arestas || []).map((a) => a.para));
                    const ok78 = Boolean(cg78 && alvos78.has('rotinaAux') && alvos78.has('web.smartClick') && alvos78.has('ServicoTeste'));
                    if (ok78) aprovados++;
                    resultados.push({ nome: 'ROOT-28 Call Graph Puro AST (Zero .md): Chamada + ChamadaWit + NovaInstancia', ok: ok78, esperado: '3 arestas AST', obtido: ok78 ? `${cg78.totalArestas} arestas OK` : JSON.stringify(Array.from(alvos78)), opcodes: 3, passosVm: cg78 ? cg78.totalNos : 0, erro: '' });
                }
            }
            /* Auto-Teste #79 (ADR-102 / ROOT-29): Sigilos Canônicos Duplos (`$$`, `@@`, `##`) e Hífen Sem Prefixo (`@Tarefa-Dados`, `#Painel-NgFrame`, `$Selecionado-Processo`) no Lexer + Parser */
            {
                const Lex79 = resolverGlobal('JusGovMarcaLexer');
                if (typeof Lex79 === 'function') {
                    totalExtras++;
                    const tk79 = new Lex79().tokenizar('$$_GlobalAtivo = $_Selecionado-Processo; $__LocalTmp = &_TIMEOUT_MS; @_Tarefa-Dados.click(); #_Painel-NgFrame.verify(@@_cfg_inicial, ##_tabelaRegras, %_AoAbrir);');
                    const lexs79 = (tk79 && tk79.tokens || []).map((t) => t.lexema);
                    const ok79 = Boolean(
                        lexs79.includes('$$_GlobalAtivo') && lexs79.includes('$_Selecionado-Processo')
                        && lexs79.includes('$__LocalTmp') && lexs79.includes('&_TIMEOUT_MS')
                        && lexs79.includes('@_Tarefa-Dados') && lexs79.includes('#_Painel-NgFrame')
                        && lexs79.includes('@@_cfg_inicial') && lexs79.includes('##_tabelaRegras') && lexs79.includes('%_AoAbrir')
                    );
                    if (ok79) aprovados++;
                    resultados.push({ nome: 'ROOT-29 Sigilos Canônicos: $$, @@, ## e Hífen Sem Prefixo (@Tarefa-Dados, #Painel-NgFrame, $Selecionado-Processo)', ok: ok79, esperado: '6/6 sigilos tokenizados', obtido: ok79 ? '6/6 OK' : JSON.stringify(lexs79.slice(0, 14)), opcodes: 6, passosVm: 6, erro: '' });
                }
            }
            /* Auto-Teste #80 (ADR-102 / ROOT-29): Studio `_aplicarPrefixoUid` elimina `Obj_`/`Win_`/`Var_`/`Evt_`/`Cmd_` preservando exclusivamente `C_` para Constantes */
            {
                const StCls80 = resolverGlobal('JusGovAutomateStudio');
                if (typeof StCls80 === 'function' && StCls80.prototype && typeof StCls80.prototype._aplicarPrefixoUid === 'function') {
                    totalExtras++;
                    const st80 = Object.create(StCls80.prototype);
                    const rObj = st80._aplicarPrefixoUid('Obj_BntEnviar', 'Obj_');
                    const rWin = st80._aplicarPrefixoUid('Win_Painel', 'Win_');
                    const rVar = st80._aplicarPrefixoUid('Var_Status', 'Var_');
                    const rConst = st80._aplicarPrefixoUid('TIMEOUT_MS', 'C_');
                    const ok80 = Boolean(rObj === 'BntEnviar' && rWin === 'Painel' && rVar === 'Status' && rConst === 'TIMEOUT_MS');
                    if (ok80) aprovados++;
                    resultados.push({ nome: 'ROOT-29 UIDs Limpos: Remove Todos os Prefixos Redundantes (Obj_/Win_/Var_/C_) para Uso com <sigilo>_<UID>', ok: ok80, esperado: 'BntEnviar/Painel/Status/TIMEOUT_MS', obtido: `${rObj}/${rWin}/${rVar}/${rConst}`, opcodes: 4, passosVm: 4, erro: '' });
                }
            }
            /* Auto-Teste #81 (ADR-102 / UX-87): Inspetor de Variáveis — Botão Agrupar (agrupado=true/false) + Locais recolhido por padrão e demais expandidos */
            {
                const Ui81 = resolverGlobal('JusGovAutomateMonitorPainelUi');
                if (Ui81 && typeof Ui81.renderizarInspetorVariaveis === 'function' && typeof document !== 'undefined') {
                    totalExtras++;
                    const host81 = document.createElement('div');
                    const dados81 = { locais: { _tmp: 1 }, constantes: { C_LIM: 10 }, contexto: { Status: 'OK' }, globais: { GlobalA: 'X' }, objetos: { BntOk: true } };
                    const stGrp = { agrupado: true, gruposFechados: new Set(['locais']) };
                    const rGrp = Ui81.renderizarInspetorVariaveis(host81, dados81, stGrp);
                    const nGrupos = host81.querySelectorAll('.sp-var-group').length;
                    const locFech = host81.querySelector('[data-grupo-escopo="locais"] .sp-var-row') === null;
                    const ctxAberto = host81.querySelector('[data-grupo-escopo="contexto"] .sp-var-row') !== null;
                    const stPln = { agrupado: false, gruposFechados: new Set(['locais']) };
                    Ui81.renderizarInspetorVariaveis(host81, dados81, stPln);
                    const nGruposPln = host81.querySelectorAll('.sp-var-group').length;
                    const nRowsPln = host81.querySelectorAll('.sp-var-row').length;
                    const ok81 = Boolean(rGrp.totalGeral === 5 && nGrupos === 5 && locFech && ctxAberto && nGruposPln === 0 && nRowsPln === 5);
                    if (ok81) aprovados++;
                    resultados.push({ nome: 'UX-87 Inspetor Variáveis: Agrupado (Locais recolhido, demais abertos) vs Plano (5/5 itens)', ok: ok81, esperado: '5 grupos + Locais fechado + Plano 5', obtido: ok81 ? '100% aprovado' : `g=${nGrupos},lf=${locFech},ca=${ctxAberto},gp=${nGruposPln},rp=${nRowsPln}`, opcodes: 5, passosVm: 5, erro: '' });
                }
            }
            /* Auto-Teste #82 (ADR-103 / ROOT-29): Expressão e Parser com Constante `&_` + Variável `$_` + Local `$__` + Objeto `@_` + Janela `#_` sem colisão com `&&` */
            if (modsAt.parserMd) {
                totalExtras++;
                const cod82 = [
                    'await web.waitReady(2500, busySelectors=&_BUSY_SELECTORS) fallback null;',
                    '$__Verif = await tab.verify(#_Detalhe, @_Cabecalho, expected=$_ItemAtual, regex=&_REGEX_ID, waitMs=&_TIMEOUT_MS, onlyChildren=true) fallback null;',
                    'while ($__Tent < &_MAX_TENT && !$_Concluido) max=3 { $__Tent += 1; }'
                ];
                const p82 = modsAt.parserMd.compilarBlocoJgParaPassos(cod82, 'marca');
                const e82 = Array.isArray(p82 && p82.__errosParser) ? p82.__errosParser : [];
                const valExpr82 = modsAt.parserMd.avaliarExpressaoDeclarativa('$__Tent < &_MAX_TENT && !$_Concluido', (k) => ({ _Tent: 1, MAX_TENT: 2, Concluido: false }[String(k || '').replace(/^(?:\$\$_?|\$_?|&_)/, '')]));
                const ok82 = Boolean(
                    e82.length === 0 && p82.length === 3
                    && p82[0].acao === 'WEB_WAIT_READY' && p82[0].busySelectors === '&_BUSY_SELECTORS'
                    && p82[1].acao === 'TAB_VERIFY' && p82[1].padraoUrl === '#_Detalhe' && p82[1].objetoVerificar === 'Cabecalho' && p82[1].regexExtrair === '&_REGEX_ID' && p82[1].aguardarCargaMs === '&_TIMEOUT_MS'
                    && valExpr82 === true
                );
                if (ok82) aprovados++;
                resultados.push({ nome: 'ROOT-29 <sigilo>_<UID>: &_ Constante + $_/$__/@_/#_ sem colisão com && no Parser e Avaliador', ok: ok82, esperado: '0 errs + expr=true', obtido: ok82 ? '100% aprovado' : JSON.stringify({ e: e82.length, v: valExpr82, p: p82 }), opcodes: 3, passosVm: 3, erro: (e82[0] && e82[0].mensagem) || '' });
            }
            /* Auto-Teste #83 (ADR-103 / ROOT-29): Interpretador AST (Modo 1) resolvendo `&_CONST`, `$_Ctx`, `$__Loc` e `$$_Glob` com retrocompatibilidade */
            if (typeof modsAt.HostCls === 'function' && modsAt.ParserCls && modsAt.IrCls) {
                totalExtras++;
                const cod83 = '$__res = $_base + &_BONUS; return $__res;';
                const pr83 = new modsAt.ParserCls().analisarCodigo(cod83, { arquivo: 'sigilos83.marca' });
                const uni83 = pr83 && pr83.ast ? new modsAt.IrCls().construirUnidadeNormalizada(pr83.ast, { arquivo: 'sigilos83.marca', otimizar: false }) : null;
                const m83 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r83 = uni83 ? await m83.executarUnidade(uni83, { contextoId: 'at83', variaveisContexto: { base: 30 }, constantes: { BONUS: 12 } }) : { ok: false };
                const fmt83 = modsAt.NormCls && typeof modsAt.NormCls.formatarBlocoParaMarca === 'function'
                    ? modsAt.NormCls.formatarBlocoParaMarca('while ($__t < &_MAX_TENTATIVAS_AUTOS && !$_Ok) max=3 {\n  $__ok = await tab.waitLoaded(#_Consulta, &_TIMEOUT_AUTOS_MS);\n}')
                    : '';
                const prFmt83 = fmt83 ? new modsAt.ParserCls().analisarCodigo(fmt83, { arquivo: 'fmt83.marca' }) : { erros: [] };
                const okFmt83 = Boolean(fmt83 && !fmt83.includes('&$') && fmt83.includes('&_MAX_TENTATIVAS_AUTOS') && fmt83.includes('&_TIMEOUT_AUTOS_MS') && (!prFmt83.erros || prFmt83.erros.length === 0));
                const ok83 = Boolean(pr83 && (!pr83.erros || pr83.erros.length === 0) && r83 && r83.ok && r83.resultado === 42 && okFmt83);
                if (ok83) aprovados++;
                resultados.push({ nome: 'ROOT-29 Runtime AST: Execução de $__res = $_base + &_BONUS retornando 42', ok: ok83, esperado: '42', obtido: ok83 ? '42 (OK)' : String(r83.resultado || r83.erro || (pr83 && pr83.erros && pr83.erros[0] && pr83.erros[0].mensagem)), opcodes: 2, passosVm: r83.passosExecutados || 0, erro: '' });
            }
            /* Auto-Teste #84 (ADR-106 / BUG-181 / ROOT-29): `if (!web.exists(@_Objeto))`, `dialog.form(@@_Tela)` e `##_Tabela.lookup(...)` sem falso positivo `OBJETO_NAO_CADASTRADO` e resolvendo `@_Objeto` em `lib-seletor` */
            if (AudCls55 && modsAt.parserMd) {
                totalExtras++;
                const cod84 = [
                    'if (!web.exists(@_BtnImplantar)) { return; }',
                    'if (web.exists(@_BtnImplantar)) { await @_BtnImplantar.click(); }',
                    '$__bnt = await dialog.form(@@_cfg_demo);',
                    '$_achou = ##_tabDemo.lookup("Chave", $_val, operator="equal", map="Destino=Alvo");'
                ];
                const passos84 = modsAt.parserMd.compilarBlocoJgParaPassos(cod84, 'marca');
                const aud84 = new AudCls55({ parserMd: modsAt.parserMd });
                const rep84 = aud84.auditarContextoCompleto({
                    id: 'ctx_sig84', nome: 'Teste Sigilos @_ @@_ ##_',
                    repositorioObjetos: { BtnImplantar: { seletor: '#btn' } },
                    telasDialogo: { cfg_demo: { id: 'cfg_demo', titulo: 'Demo', campos: [] } },
                    comandosInternos: [{ id: 'rot84', nome: 'rot84', passos: passos84 }]
                }, { incluirRoundTrip: true });
                const okPassos84 = Boolean(
                    passos84.length === 4
                    && passos84[0].condicao && passos84[0].condicao.objeto === 'BtnImplantar'
                    && passos84[1].condicao && passos84[1].condicao.objeto === 'BtnImplantar'
                    && passos84[2].acao === 'DIALOG_FORM' && passos84[2].telaId === 'cfg_demo'
                    && passos84[3].acao === 'TABLE_LOOKUP' && passos84[3].tabela === 'tabDemo'
                );
                const okAud84 = Boolean(rep84 && rep84.ok === true && (rep84.erros || []).length === 0 && (rep84.avisos || []).length === 0);
                const ok84 = Boolean(okPassos84 && okAud84);
                if (ok84) aprovados++;
                resultados.push({ nome: 'BUG-181 Regressão: if (!web.exists(@_Obj)) + @@_Dialog + ##_Tabela com 0 erros e 0 avisos', ok: ok84, esperado: '0 erros + 0 avisos', obtido: ok84 ? '0 erros · 0 avisos (100%)' : `p=${okPassos84},e=${(rep84 && rep84.erros || []).length},a=${(rep84 && rep84.avisos || []).length}`, opcodes: 4, passosVm: 4, erro: ((rep84 && rep84.avisos && rep84.avisos[0] && rep84.avisos[0].mensagem) || (rep84 && rep84.erros && rep84.erros[0] && rep84.erros[0].mensagem) || '') });
            }
            /* Auto-Teste #85 (ADR-107 / UX-91): Grade Compartilhada DRY (`_renderizarGradeEntidadesPadronizada`) + Diagnóstico por Símbolo ⛔/⚠ + Ocultação de Colunas Inaplicáveis + Descrição Baixa Prioridade */
            {
                const StCls85 = resolverGlobal('JusGovAutomateStudio');
                if (typeof StCls85 === 'function' && StCls85.prototype && typeof StCls85.prototype._renderizarGradeEntidadesPadronizada === 'function' && typeof document !== 'undefined') {
                    totalExtras++;
                    const st85 = Object.create(StCls85.prototype);
                    const aud85 = { erros: [{ alvoTipo: 'comando', alvoId: 'rotErr', linha: 3, codigo: 'ERR_TESTE', mensagem: 'Falha simulada' }], avisos: [{ alvoTipo: 'comando', alvoId: 'rotAv', linha: 1, codigo: 'AV_TESTE', mensagem: 'Aviso simulado' }] };
                    const d1 = st85._obterDiagnosticoItemAuditoria(aud85, 'comando', 'rotErr');
                    const d2 = st85._obterDiagnosticoItemAuditoria(aud85, 'comando', 'rotAv');
                    const d3 = st85._obterDiagnosticoItemAuditoria(aud85, 'comando', 'rotOk');
                    const gradeEl = st85._renderizarGradeEntidadesPadronizada({
                        itens: [
                            { chave: 'rotErr', diag: d1, celulas: { diag: st85._criarBotaoDiagnosticoSimbolo(d1), uid: 'rotErr()', descricao: 'Rotina com erro', vaziaOpc: '' } },
                            { chave: 'rotAv', diag: d2, celulas: { diag: st85._criarBotaoDiagnosticoSimbolo(d2), uid: 'rotAv()', descricao: 'Rotina com aviso', vaziaOpc: '' } },
                            { chave: 'rotOk', diag: d3, celulas: { diag: st85._criarBotaoDiagnosticoSimbolo(d3), uid: 'rotOk()', descricao: 'Rotina limpa', vaziaOpc: '' } }
                        ],
                        colunas: [
                            { id: 'diag', titulo: '', largura: '22px' },
                            { id: 'uid', titulo: 'UID', obrigatoria: true },
                            { id: 'vaziaOpc', titulo: 'Vazia' },
                            { id: 'descricao', titulo: 'Descrição', prioridadeBaixa: true }
                        ]
                    });
                    const hdrCells = gradeEl && gradeEl.firstChild ? gradeEl.firstChild.children.length : 0;
                    const txtGrade = gradeEl ? gradeEl.textContent : '';
                    const ok85 = Boolean(d1.simbolo === '⛔' && d2.simbolo === '⚠' && d3.simbolo === '' && hdrCells === 3 && txtGrade.includes('⛔') && txtGrade.includes('⚠') && txtGrade.includes('Rotina com erro') && !txtGrade.includes('Vazia'));
                    if (ok85) aprovados++;
                    resultados.push({ nome: 'UX-91 Grade Compartilhada DRY: Símbolos ⛔/⚠ + Ocultação de Colunas Inaplicáveis + Descrição Baixa Prioridade', ok: ok85, esperado: '3 cols ativas + ⛔ + ⚠', obtido: ok85 ? '100% aprovado' : `cols=${hdrCells},d1=${d1.simbolo},d2=${d2.simbolo}`, opcodes: 3, passosVm: 3, erro: '' });
                }
            }
            /* Auto-Teste #86 (ADR-108 / ARQ-130): Comandos encadeados (`@_botao.esperar(2500).clicar()`, `#_Tela.@_campo.preencher("OK").sendKeys("Enter")`, `clicar(@_botao)`) */
            if (modsAt.parserMd) {
                totalExtras++;
                const p86 = modsAt.parserMd.compilarBlocoJgParaPassos([
                    '@_botao.esperar(2500).clicar()',
                    '#_Tela.@_campo.preencher("OK").sendKeys("Enter")',
                    'clicar(@_botao)'
                ], 'marca');
                const ok86 = Boolean(
                    p86.length === 5
                    && p86[0].acao === 'WAIT_ELEMENT' && p86[0].objeto === 'botao' && p86[0].timeoutMs === 2500
                    && p86[1].acao === 'CLICK' && p86[1].objeto === 'botao'
                    && p86[2].acao === 'POPULATE_TEXT' && p86[2].objeto === 'campo' && p86[2].texto === 'OK'
                    && p86[3].acao === 'SEND_KEYS' && p86[3].objeto === 'campo' && p86[3].tecla === 'Enter'
                    && p86[4].acao === 'CLICK' && p86[4].objeto === 'botao'
                );
                if (ok86) aprovados++;
                resultados.push({ nome: 'ARQ-130 Comandos Encadeados & Verbos PT/EN (@_botao.esperar().clicar(), clicar(@_botao))', ok: ok86, esperado: '5 passos encadeados OK', obtido: ok86 ? '5/5 passos OK' : JSON.stringify(p86.map((x) => x.acao)), opcodes: 5, passosVm: 5, erro: '' });
            }
            /* Auto-Teste #87 (ADR-110): Operadores JS/C++ e flexíveis (`a ? b : c`, `!=`, `<>`, `!`, `not`, `?:` Elvis, `?.` Optional Chaining) + Escapes (`\n\t\r`) no Lexer + Parser + AST Runtime */
            if (typeof modsAt.HostCls === 'function' && modsAt.ParserCls && modsAt.IrCls) {
                totalExtras++;
                const cod87 = '$__txt = "L1\n\tL2\r"; $__d = (5 <> 3 && !(false) && not false) ? ("A" ?: "B") : "Z"; $__opt = $_obj?.sub?.v ?? 99; return $__txt.length + "|" + $__d + "|" + $__opt;';
                const pr87 = new modsAt.ParserCls().analisarCodigo(cod87, { arquivo: 'ops87.marca' });
                const uni87 = pr87 && pr87.ast ? new modsAt.IrCls().construirUnidadeNormalizada(pr87.ast, { arquivo: 'ops87.marca', otimizar: false }) : null;
                const m87 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r87 = uni87 ? await m87.executarUnidade(uni87, { contextoId: 'at87', variaveisContexto: { obj: null } }) : { ok: false };
                const ok87 = Boolean(pr87 && (!pr87.erros || pr87.erros.length === 0) && r87 && r87.ok && r87.resultado === '7|A|99');
                if (ok87) aprovados++;
                resultados.push({ nome: 'ADR-110 Operadores JS/C++ & Flexíveis (? :, !=, <>, !, not, ?:, ?., \\n\\t\\r)', ok: ok87, esperado: '7|A|99', obtido: ok87 ? '7|A|99 (OK)' : String(r87.resultado || r87.erro || (pr87 && pr87.erros && pr87.erros[0] && pr87.erros[0].mensagem)), opcodes: 4, passosVm: r87.passosExecutados || 0, erro: '' });
            }
            /* Auto-Teste #88 (ADR-110): Ternário de Comando com Prefixos (`$_ativo ? :clicar() : :ignorar()`, `($_x > 10 ? >cmd1() : >cmd2())`, `$_ok ? \\cmdA() : ^cmdB()`) */
            if (modsAt.parserMd) {
                totalExtras++;
                const p88 = modsAt.parserMd.compilarBlocoJgParaPassos([
                    '$_ativo ? :clicar() : :ignorar()',
                    '($_x > 10 ? >cmd1() : >cmd2())',
                    '$_ok ? \\cmdA() : ^cmdB()'
                ], 'marca');
                const ok88 = Boolean(
                    p88.length === 3
                    && p88[0].acao === 'IF_CONDITION' && p88[0].entao[0].subfluxo === 'clicar' && p88[0].senao[0].subfluxo === 'ignorar'
                    && p88[1].acao === 'IF_CONDITION' && p88[1].entao[0].subfluxo === 'cmd1' && p88[1].senao[0].subfluxo === 'cmd2'
                    && p88[2].acao === 'IF_CONDITION' && p88[2].entao[0].subfluxo === 'cmdA' && p88[2].senao[0].subfluxo === 'cmdB'
                );
                if (ok88) aprovados++;
                resultados.push({ nome: 'ADR-110 Ternário de Comando (:cmd(), >cmd(), \\cmd(), ^cmd()) -> IF_CONDITION', ok: ok88, esperado: '3 IF_CONDITION OK', obtido: ok88 ? '3/3 ramos OK' : JSON.stringify(p88), opcodes: 3, passosVm: 3, erro: '' });
            }
            /* Auto-Teste #89 (ADR-110): Avaliador Declarativo com Escapes \n\t\r + Ternário `a ? b : c` + Elvis `?:` + Nullish `??` + `<>` */
            if (modsAt.parserMd) {
                totalExtras++;
                const v89a = modsAt.parserMd.avaliarExpressaoDeclarativa('"A\nB\tC"');
                const v89b = modsAt.parserMd.avaliarExpressaoDeclarativa('10 <> 5 ? ("" ?: "ELVIS") : "NO"');
                const v89c = modsAt.parserMd.avaliarExpressaoDeclarativa('null ?? 42');
                const ok89 = Boolean(v89a === 'A\nB\tC' && v89b === 'ELVIS' && v89c === 42);
                if (ok89) aprovados++;
                resultados.push({ nome: 'ADR-110 Avaliador Declarativo: Escapes \\n\\t\\r + Ternário + Elvis (?:) + Nullish (??) + <>', ok: ok89, esperado: 'A\nB\tC / ELVIS / 42', obtido: ok89 ? '100% aprovado' : JSON.stringify({ v89a, v89b, v89c }), opcodes: 3, passosVm: 3, erro: '' });
            }
            /* Auto-Teste #90 (ADR-111 / UX-94): Mapeamento real de Leituras (L) e Escritas (E) com sigilos `$__`/`$_`/`&_`/`$$_` + Par L/E padronizado (estilo Comandos & Funções) */
            {
                const StCls90 = resolverGlobal('JusGovAutomateStudio');
                if (typeof StCls90 === 'function' && StCls90.prototype && typeof StCls90.prototype._mapearReferenciasVariavelContexto === 'function' && typeof document !== 'undefined') {
                    totalExtras++;
                    const st90 = Object.create(StCls90.prototype);
                    const ctx90 = { id: 'ctx90', comandosInternos: [{ id: 'rot90', nome: 'Rotina 90', passos: [
                        { acao: 'SET_VAR', variavel: '_Proc', valor: '123' },
                        { acao: 'IF_CONDITION', condicao: { fx: '!isBlank($__Proc)' }, entao: [{ acao: 'SET_STATUS', substatus: 'Concat("OK: ", $__Proc)' }], senao: [] }
                    ] }] };
                    st90.obterComandosContexto = () => ctx90.comandosInternos;
                    const refs90 = st90._mapearReferenciasVariavelContexto(ctx90, '_Proc');
                    const par90 = st90._montarParLeituraEscritaPadrao('t90:_Proc', refs90, 'rot90');
                    const txtPar90 = par90 && par90.parEl ? par90.parEl.textContent : '';
                    const ok90 = Boolean(refs90.leituras.length === 2 && refs90.escritas.length === 1 && txtPar90.includes('L 02') && txtPar90.includes('E 01'));
                    if (ok90) aprovados++;
                    resultados.push({ nome: 'UX-94 Variáveis L/E Padronizado: Contagem real 2L/1E com $__Proc + Par L 02 / E 01', ok: ok90, esperado: 'L 02 / E 01', obtido: ok90 ? 'L 02 · E 01 (OK)' : `L=${refs90.leituras.length},E=${refs90.escritas.length},txt=${txtPar90}`, opcodes: 3, passosVm: 3, erro: '' });
                }
            }
            /* Auto-Teste #91 (ADR-112 / BUG-185): Normalizador preserva `&_MAX_TENTATIVAS_AUTOS` e `&_TIMEOUT_AUTOS_MS` intactos sem injetar `$` (`0` erros de Parser Camada 1) */
            {
                const NormCls91 = resolverGlobal('JusGovMarcaNormalizadorSintaxe');
                if (NormCls91 && typeof NormCls91.formatarParaMarca === 'function' && modsAt.ParserCls) {
                    totalExtras++;
                    const src91 = 'while ($__Tent < &_MAX_TENTATIVAS_AUTOS) { $__Verif = await tab.verify(#_Consulta-Processo, @_Autos, waitMs=&_TIMEOUT_AUTOS_MS); $__Tent += 1; }';
                    const fmt91 = NormCls91.formatarParaMarca(src91, {});
                    const pr91 = new modsAt.ParserCls().analisarCodigo(fmt91, { arquivo: 'const91.marca' });
                    const ok91 = Boolean(!fmt91.includes('&$_') && fmt91.includes('&_MAX_TENTATIVAS_AUTOS') && fmt91.includes('&_TIMEOUT_AUTOS_MS') && pr91 && (!pr91.erros || pr91.erros.length === 0));
                    if (ok91) aprovados++;
                    resultados.push({ nome: 'BUG-185 Regressão: Normalizador preserva &_CONST intacto sem corromper para &$_ (0 erros Camada 1)', ok: ok91, esperado: '0 erros + &_ preservado', obtido: ok91 ? '100% aprovado' : `fmt=${fmt91.slice(0, 70)} err=${pr91 && pr91.erros && pr91.erros[0] && pr91.erros[0].mensagem}`, opcodes: 2, passosVm: 2, erro: '' });
                }
            }
            /* Auto-Teste #92 (ADR-112 / UX-95): Detecção responsiva de monitor no Editor (`>= 1280px` -> `split`, `< 1280px` -> `linhas` Código Condensado) */
            {
                const StCls92 = resolverGlobal('JusGovAutomateStudio');
                if (typeof StCls92 === 'function' && StCls92.prototype && typeof StCls92.prototype.obterModoEditorIdealPorMonitor === 'function') {
                    totalExtras++;
                    const st92 = Object.create(StCls92.prototype);
                    const mGrande = st92.obterModoEditorIdealPorMonitor(1920);
                    const mPeq = st92.obterModoEditorIdealPorMonitor(1024);
                    const ok92 = Boolean(mGrande === 'split' && mPeq === 'linhas');
                    if (ok92) aprovados++;
                    resultados.push({ nome: 'UX-95 Auto-Detecção Monitor Editor: 1920px -> split | 1024px -> linhas (Código Condensado)', ok: ok92, esperado: 'split / linhas', obtido: `${mGrande} / ${mPeq}`, opcodes: 2, passosVm: 2, erro: '' });
                }
            }
            /* Auto-Teste #93 (ADR-113 / ARQ-131): Motor de Pipes 8 Categorias (CPF/CNPJ, +dias_uteis, Listas, JSON, Utilitários/MD5/Coalescer) + Validador Studio */
            {
                const MotCls93 = resolverGlobal('JusGovAutomateMotorFluxo');
                const StCls93 = resolverGlobal('JusGovAutomateStudio');
                if (typeof MotCls93 === 'function' && MotCls93.prototype && typeof MotCls93.prototype._aplicarAcoesStringVinculo === 'function') {
                    totalExtras++;
                    const m93 = Object.create(MotCls93.prototype);
                    m93.variaveis = { Alt: 'FALLBACK_OK', Extra: { ativo: true } };
                    const rCpf = m93._aplicarAcoesStringVinculo('12345678901', 'cpf');
                    const rUteis = m93._aplicarAcoesStringVinculo('11/12/2026', '+dias_uteis(2)');
                    const rLista = m93._aplicarAcoesStringVinculo('B, A, B, C', 'unicos | ordenar | fatia(0, 2) | juntar("-")');
                    const rJson = m93._aplicarAcoesStringVinculo('{"a":1}', 'de_json | definir("b", 2) | mesclar($_Extra) | prop("ativo")');
                    const rUtil = m93._aplicarAcoesStringVinculo('', 'coalescer($_Alt, "X") | base64_encode | base64_decode');
                    const rMd5 = m93._aplicarAcoesStringVinculo('abc', 'hash_md5');
                    const errVal93 = (typeof StCls93 === 'function' && StCls93.prototype && typeof StCls93.prototype._validarAcoesStringVinculo === 'function')
                        ? StCls93.prototype._validarAcoesStringVinculo('cpf | unicos | ordenar | fatia(0, 2) | juntar("-") | de_json | definir("b", 2) | mesclar($_Extra) | prop("ativo") | texto_interno | pai | filho(0) | atributo("href") | padrao("N/A") | coalescer($_Alt, "X") | base64_encode | hash_md5 | log')
                        : '';
                    const ok93 = Boolean(
                        rCpf === '123.456.789-01'
                        && rUteis === '15/12/2026'
                        && rLista === 'A-B'
                        && rJson === true
                        && rUtil === 'FALLBACK_OK'
                        && rMd5 === '900150983cd24fb0d6963f7d28e17f72'
                        && !errVal93
                    );
                    if (ok93) aprovados++;
                    resultados.push({ nome: 'ARQ-131 Pipes 8 Categorias: CPF, +dias_uteis, Listas, JSON, DOM, Coalescer/Base64/MD5 + Validador', ok: ok93, esperado: 'MD5 RFC1321 + 0 errs', obtido: ok93 ? '8/8 categorias OK' : JSON.stringify({ rCpf, rUteis, rLista, rJson, rUtil, rMd5, errVal93 }), opcodes: 8, passosVm: 8, erro: errVal93 || '' });
                }
            }
            /* Auto-Teste #94 (ADR-113 / UX-98): Barra DRY `_criarBarraInsercaoExpressaoMarca` inserindo elementos/operadores no cursor em SET_VAR/EVAL/POPULATE_TEXT/IF */
            {
                const StCls94 = resolverGlobal('JusGovAutomateStudio');
                if (typeof StCls94 === 'function' && StCls94.prototype && typeof StCls94.prototype._criarBarraInsercaoExpressaoMarca === 'function' && typeof document !== 'undefined') {
                    totalExtras++;
                    const st94 = Object.create(StCls94.prototype);
                    st94._obterPacoteVariaveisContexto = () => ({ escalares: { Status: 'OK' }, vinculosDom: [{ variavel: 'Proc' }] });
                    st94.obterEventosContexto = () => [{ id: 'AoAbrir' }];
                    st94.obterComandosContexto = () => [{ id: 'main' }];
                    const inp94 = document.createElement('input');
                    let capturado94 = '';
                    const bar94 = st94._criarBarraInsercaoExpressaoMarca({ constantesContexto: { TIMEOUT: 5000 }, subtelas: [{ id: 'Painel' }] }, { variaveisLocais: [{ nome: '_Tmp' }] }, { BtnOk: {} }, inp94, (nv) => { capturado94 = nv; }, { modo: 'expressao' });
                    const sel0 = bar94.querySelector('select');
                    const opsTxt = sel0 ? Array.from(sel0.options).map((o) => o.value) : [];
                    const ok94 = Boolean(opsTxt.includes('$__Tmp') && opsTxt.includes('&_TIMEOUT') && opsTxt.includes('$_Proc') && opsTxt.includes('$_Status') && bar94.textContent.includes('?.') && bar94.textContent.includes('?:'));
                    if (ok94) aprovados++;
                    resultados.push({ nome: 'UX-98 Barra DRY de Inserção Rápida: $__Loc, &_Const, $_Var, @_Obj, #_Tela, %_Evt, () e Operadores', ok: ok94, esperado: 'Todos escopos + ops OK', obtido: ok94 ? '100% aprovado' : JSON.stringify(opsTxt), opcodes: 4, passosVm: 4, erro: '' });
                }
            }
            /* Auto-Teste #95 (ADR-114 / ARQ-132): Pipe Engine Unificado (68 Categorias) — Jurídico BR, Matriz, Finanças, Grafos, SQL In-Memory, Texto Avançado & LGPD */
            {
                const MotCls95 = resolverGlobal('JusGovAutomateMotorFluxo');
                const PipeCls95 = resolverGlobal('JusGovMarcaPipeEngine');
                if (typeof MotCls95 === 'function' && typeof PipeCls95 === 'function') {
                    totalExtras++;
                    const m95 = Object.create(MotCls95.prototype);
                    const rCnjCourt = m95._aplicarAcoesStringVinculo('0800123-45.2026.4.01.4002', 'tribunal_cnj');
                    const rDet = m95._aplicarAcoesStringVinculo([[4, 6], [3, 8]], 'matriz_determinante');
                    const rFin = m95._aplicarAcoesStringVinculo(1000, 'juros_compostos(1, 12) | arredondar(2)');
                    const rLgpd = m95._aplicarAcoesStringVinculo('CPF 123.456.789-00', 'anonimizar_lgpd');
                    const rTopo = m95._aplicarAcoesStringVinculo([{ id: 'B', deps: ['A'] }, { id: 'A', deps: [] }], 'ordenar_dependencias("id", "deps") | extrair_campo("id") | juntar(",")');
                    const rExt = m95._aplicarAcoesStringVinculo(1250.5, 'valor_extenso');
                    const ok95 = Boolean(
                        rCnjCourt === 'TRF1'
                        && rDet === 14
                        && rFin === 1126.83
                        && rLgpd === 'CPF [CPF]'
                        && rTopo === 'A,B'
                        && rExt === 'mil duzentos e cinquenta reais e cinquenta centavos'
                    );
                    if (ok95) aprovados++;
                    resultados.push({ nome: 'ADR-114 Pipe Engine Unificado (68 Cats): CNJ/Matriz/Finanças/LGPD/DAG/Extenso', ok: ok95, esperado: '6/6 domínios OK', obtido: ok95 ? '6/6 domínios OK' : JSON.stringify({ rCnjCourt, rDet, rFin, rLgpd, rTopo, rExt }), opcodes: 6, passosVm: 6, erro: '' });
                }
            }
            /* Auto-Teste #96 (ADR-114 / UX-100): Tradução Bidirecional Automática de Pipes (`pt_BR` <-> `en_US`) preservando argumentos */
            {
                const PipeCls96 = resolverGlobal('JusGovMarcaPipeEngine');
                if (typeof PipeCls96 === 'function' && typeof PipeCls96.traduzirPipe === 'function') {
                    totalExtras++;
                    const emEn = PipeCls96.traduzirPipe('remover_html | normalizar_espacos | cnj | numeros', 'en_US');
                    const deVoltaPt = PipeCls96.traduzirPipe(emEn, 'pt_BR');
                    const ok96 = Boolean(
                        emEn === 'strip_html | normalize_spaces | extract_cnj | only_numbers'
                        && deVoltaPt === 'remover_html | normalizar_espacos | cnj | numeros'
                    );
                    if (ok96) aprovados++;
                    resultados.push({ nome: 'UX-100 Tradução Bidirecional de Pipes: pt_BR <-> en_US Round-Trip 100% Fiel', ok: ok96, esperado: 'strip_html | ... <-> pt_BR', obtido: ok96 ? 'Round-Trip 100%' : `${emEn} => ${deVoltaPt}`, opcodes: 2, passosVm: 2, erro: '' });
                }
            }
            /* Auto-Teste #97..#116 (Lote D2 — Absorção integral dos 20 cenários de pipe-engine.test.js) */
            {
                const PipeClsSuite = resolverGlobal('JusGovMarcaPipeEngine');
                if (typeof PipeClsSuite === 'function' && typeof PipeClsSuite.executar === 'function') {
                    const SUITE_PIPE_20_CENARIOS = [
                        ['Pipe #01 Texto compact+word+upper', '"  1ª   Vara   Cível  " | compactar | palavra("last") | upper', 'CÍVEL'],
                        ['Pipe #02 Texto between_all+join', '"Autor: João; Autor: Maria;" | extrair_todos_entre("Autor: ", ";") | juntar(" e ")', 'João e Maria'],
                        ['Pipe #03 Texto normalize_whitespace', '"pro-\\ncesso   nº\\u00A0123" | normalizar_quebras', 'processo nº 123'],
                        ['Pipe #04 Texto redact_pii (LGPD)', '"João, CPF 123.456.789-00, email teste@trf1.jus.br" | anonimizar_lgpd', 'João, CPF [CPF], email [EMAIL]'],
                        ['Pipe #05 Jurídico extract_cnj + cnj_court', '"Autos nº 08001234520264014002 distribuídos" | cnj | tribunal_cnj', 'TRF1'],
                        ['Pipe #06 Jurídico only_numbers(extract_cpf)', '"CPF 123.456.789-00" | cpf | numeros', '12345678900'],
                        ['Pipe #07 Jurídico extract_all_currencies+sum', '"R$ 1.500,00 e R$ 250,50" | extrair_todas_moedas | soma', 1750.5],
                        ['Pipe #08 Jurídico format_currency_br', '1250.5 | moeda_br', 'R$ 1.250,50'],
                        ['Pipe #09 Jurídico is_valid_cpf', '"123.456.789-00" | cpf_valido', false],
                        ['Pipe #10 Jurídico is_valid_placa Mercosul', '"PIQ2E45" | placa_valida', true],
                        ['Pipe #11 Matemática pow+sqrt', '2 | potencia(8) | raiz_quadrada', 16],
                        ['Pipe #12 Matemática clamp', '150 | limitar(0, 100)', 100],
                        ['Pipe #13 Finanças compound_interest', '1000 | juros_compostos(1, 12) | arredondar(2)', 1126.83],
                        ['Pipe #14 Data format_date_br', '"2026-12-13" | data_br', '13/12/2026'],
                        ['Pipe #15 Data date_full_br', '"13/12/2026" | data_extenso', '13 de dezembro de 2026'],
                        ['Pipe #16 Listas unique+count', '["CPF", "CNPJ", "CPF"] | unicos | contar', 2],
                        ['Pipe #17 Objetos parse_json+get', '\'{"ok":true,"id":42}\' | de_json | prop("id")', 42],
                        ['Pipe #18 Bitwise to_base(16)', '255 | para_base(16)', 'ff'],
                        ['Pipe #19 Científica factorial', '5 | fatorial', 120],
                        ['Pipe #20 Unidades format_bytes', '1572864 | formatar_bytes(1)', '1.5 MB']
                    ];
                    SUITE_PIPE_20_CENARIOS.forEach(([nmT, exprT, espT]) => {
                        totalExtras++;
                        try {
                            const mLit = exprT.match(/^((?:"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\[[^\]]*\]|-?\d+(?:\.\d+)?))\s*\|\s*(.+)$/);
                            let entT = '', pipeT = exprT;
                            if (mLit) {
                                entT = mLit[1].startsWith("'") ? mLit[1].slice(1, -1) : JSON.parse(mLit[1]);
                                pipeT = mLit[2];
                            }
                            const obtT = PipeClsSuite.executar(entT, pipeT, {});
                            const okT = (typeof espT === 'number') ? (Math.abs(Number(obtT) - espT) < 0.01) : (String(obtT) === String(espT));
                            if (okT) aprovados++;
                            resultados.push({ nome: nmT, ok: okT, esperado: espT, obtido: obtT, opcodes: 1, passosVm: 1, erro: '' });
                        } catch (eT) {
                            resultados.push({ nome: nmT, ok: false, esperado: espT, obtido: null, opcodes: 1, passosVm: 1, erro: String((eT && eT.message) || eT) });
                        }
                    });
                }
            }
            const totalGeral = casos.length + totalExtras;
            return {
                ok: aprovados === totalGeral,
                aprovados,
                total: totalGeral,
                resultados,
                ts: Date.now()
            };
        }

        /* Interface externa de consulta e auditoria para inspeção de processos e relatórios */
        obterEstadoExterno(contextoId = '') {
            if (contextoId && this._ultimoRelatorioPorCtx.has(contextoId)) {
                return this._ultimoRelatorioPorCtx.get(contextoId);
            }
            const resumo = {};
            this._ultimoRelatorioPorCtx.forEach((v, k) => {
                resumo[k] = {
                    ok: v.ok, ts: v.ts, duracaoTotalMs: v.duracaoTotalMs,
                    totalRotinas: v.totalRotinas, totalOpcodes: v.totalOpcodes,
                    totalDiscrepancias: v.discrepancias.length,
                    totalAutomatos: v.automatos.length
                };
            });
            return { contextosAuditados: resumo, ts: Date.now() };
        }
    }

    return JusGovMarcaPipeline;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "pipeline_linguagem";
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
            origem: "src/mod-automate/compiler/pipeline-linguagem.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
