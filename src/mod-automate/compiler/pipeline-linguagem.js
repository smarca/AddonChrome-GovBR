/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/pipeline-linguagem.js
- Hash: 27e66569131dfd3ce8477e59056d783b
- Sign: 0bd95a4ac12dd200c05129064cf1baaf7ca45e12c0e2ca0d89a50a6484c86d26
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/pipeline-linguagem.js
 * - Classe Exportada: JusGovMarcaPipeline (self.JusGovMarcaPipeline + self.JusGovAutomatePipelineApi)
 * - Responsabilidade: Orquestrador central das 7 etapas da Linguagem Marca v2.5 (Pré-Compilação, Parser Único,
 *   Semântica/Tipos, IR/AST Normalizada, Verificador Estático, Sandbox AST), delegando extração de autômatos
 *   para `pipeline-automatos.js` e autotestes para `pipeline-autotestes-lote1..6.js`.
 * - Referências: ENG-00 (<= 500 L), ROOT-00, ROOT-22 (NULL_OBJECT), ROOT-38 (destruir), ADR-035, ADR-242.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else {
        const Cls = factory();
        root.JusGovMarcaPipeline = Cls;
        if (!root.JusGovAutomatePipelineApi) root.JusGovAutomatePipelineApi = new Cls();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function resolverGlobal(nome, relReq = '') {
        if (typeof self !== 'undefined' && self[nome]) return self[nome];
        if (typeof window !== 'undefined' && window[nome]) return window[nome];
        if (relReq && typeof require === 'function') { try { return require(relReq); } catch (_) { } }
        return null;
    }

    class JusGovMarcaPipeline {
        static get NULL_OBJECT() {
            return Object.freeze({
                assinar: () => (() => { }),
                compilarRotinaCompleta: () => ({ ok: false, etapas: [], discrepancias: [] }),
                extrairAutomatosDoCodigo: () => [],
                executarPipelineContexto: () => ({ ok: false, resumoEtapas: [], automatos: [], discrepancias: [], porRotina: {} }),
                executarIrAstEmSandbox: async () => ({ ok: false, passosExecutados: 0, variaveis: {}, trilhaExecucao: [] }),
                executarAutotestePipeline: async () => ({ ok: false, aprovados: 0, total: 0, resultados: [], ts: Date.now() }),
                obterEstadoExterno: () => ({ contextosAuditados: {}, ts: Date.now() }),
                destruir: () => true
            });
        }

        constructor(opcoes = {}) {
            this._opcoes = opcoes || {};
            this._ultimoRelatorioPorCtx = new Map();
            this._ouvintes = new Set();
        }

        _obterModulos() {
            const o = this._opcoes;
            const ParserMdCls = o.ParserMdCls || resolverGlobal('JusGovAutomateParserMd');
            const SemCls = o.SemCls || resolverGlobal('JusGovMarcaSemantico');
            const IrAstCls = o.IrAstCls || resolverGlobal('JusGovMarcaIrAstNormalizada');
            const AudCls = o.AudCls || resolverGlobal('JusGovMarcaAuditorParserProfundo');
            const CfgCls = o.CfgCls || resolverGlobal('JusGovMarcaAnalisadorCfgSsa');
            return {
                parserMd: o.parserMd || (typeof ParserMdCls === 'function' ? new ParserMdCls() : null),
                NormCls: o.NormCls || resolverGlobal('JusGovMarcaNormalizadorSintaxe'),
                semantico: typeof SemCls === 'function' ? new SemCls() : null,
                ParserJsEstreeCls: o.ParserJsEstreeCls || resolverGlobal('JusGovMarcaParserJsEstree'),
                ParserPascalCls: o.ParserPascalCls || resolverGlobal('JusGovMarcaParserPascal'),
                AdaptEstreeCls: o.AdaptEstreeCls || resolverGlobal('JusGovMarcaAdaptadorEstree'),
                irAst: typeof IrAstCls === 'function' ? new IrAstCls() : null,
                auditor: typeof AudCls === 'function' ? new AudCls() : null,
                cfgSsa: typeof CfgCls === 'function' ? new CfgCls() : null,
                PonteWitCls: o.PonteWitCls || resolverGlobal('JusGovMarcaPonteWitWebIdl'),
                OrqCls: null,
                HostCls: o.HostCls || resolverGlobal('JusGovMarcaInterpretadorAst'),
                RegModCls: o.RegModCls || resolverGlobal('JusGovRegistroModulos'),
                FsmCls: o.FsmCls || resolverGlobal('JusGovMarcaStatechart')
            };
        }

        assinar(fn) {
            if (typeof fn !== 'function') return () => { };
            this._ouvintes.add(fn);
            return () => { try { this._ouvintes.delete(fn); } catch (_) { } };
        }

        _notificar(evento) { this._ouvintes.forEach((cb) => { try { cb(evento); } catch (_) { } }); }

        /* Compila UMA rotina isolada através de TODAS as etapas estáticas */
        compilarRotinaCompleta(cmd, opcoes = {}) {
            const mods = this._obterModulos(), ctxId = String(opcoes.contextoId || (cmd && cmd.contextoId) || 'contexto');
            const rotinaId = String((cmd && cmd.id) || 'rotina'), rotinaNome = String((cmd && (cmd.nomePad || cmd.nome)) || rotinaId);
            const tIniTotal = Date.now(), etapas = [], discrepancias = [];

            /* Etapa 1: Pré-Compilação & Normalização */
            const t1 = Date.now();
            let codigoFonte = '';
            if (typeof opcoes.codigoBruto === 'string') codigoFonte = opcoes.codigoBruto;
            else if (cmd && typeof cmd.codigoFonteMarca === 'string' && cmd.codigoFonteMarca.trim()) codigoFonte = cmd.codigoFonteMarca;
            else if (mods.parserMd && Array.isArray(cmd && cmd.passos)) {
                const fnSer = (typeof mods.parserMd.serializarPassosParaMarca === 'function') ? 'serializarPassosParaMarca' : 'serializarPassosParaJavaScriptOO';
                codigoFonte = mods.parserMd[fnSer](cmd.passos, 0, cmd).join('\n');
            }
            const linhasBrutas = codigoFonte.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
            let normRes = { dialeto: opcoes.dialeto || 'marca', linhas: linhasBrutas };
            if (mods.NormCls && typeof mods.NormCls.normalizarLinhasParaCompilador === 'function') normRes = mods.NormCls.normalizarLinhasParaCompilador(linhasBrutas, opcoes.dialeto || '');
            etapas.push({ id: 'pre_compilacao', nome: '1. Pré-Compilação & Normalização', ok: true, duracaoMs: Math.max(0, Date.now() - t1), resumo: `Dialeto ${normRes.dialeto || 'marca'} · ${normRes.linhas.length} linha(s)` });

            /* Etapa 2: Parser Executável Único */
            const t2 = Date.now();
            let passosCompilados = [], errosParserExec = [];
            if (mods.parserMd) {
                try {
                    if (typeof mods.parserMd.compilarCodigoMarcaComAst === 'function') {
                        const rComp = mods.parserMd.compilarCodigoMarcaComAst(linhasBrutas, opcoes.dialeto || 'marca', { arquivo: `${ctxId}/${rotinaId}.marca` });
                        passosCompilados = Array.isArray(rComp && rComp.passos) ? rComp.passos : [];
                        const errsAstE = Array.isArray(rComp && rComp.errosAst) ? rComp.errosAst.filter((e) => e && e.severidade === 'erro') : [];
                        const errsLegE = Array.isArray(passosCompilados && passosCompilados.__errosParser) ? passosCompilados.__errosParser : [];
                        errosParserExec = errsAstE.length > 0 ? errsAstE : (rComp && rComp.ast ? [] : errsLegE.slice());
                    } else if (typeof mods.parserMd.compilarBlocoJgParaPassos === 'function') {
                        passosCompilados = mods.parserMd.compilarBlocoJgParaPassos(linhasBrutas, opcoes.dialeto || '');
                        if (Array.isArray(passosCompilados && passosCompilados.__errosParser)) errosParserExec = passosCompilados.__errosParser.slice();
                    }
                } catch (eP) { errosParserExec.push({ severidade: 'erro', fase: 'parser', codigo: 'EXCECAO_PARSER', linha: 1, mensagem: String((eP && eP.message) || eP) }); }
            }
            etapas.push({ id: 'parser_exec', nome: '2. Parser Executável Único', ok: errosParserExec.length === 0, duracaoMs: Math.max(0, Date.now() - t2), resumo: `${passosCompilados.length} passo(s) · ${errosParserExec.length} erro(s)`, erros: errosParserExec });

            /* Etapa 3: Lexer Formal + AST + Análise Semântica (Camada 1) */
            const t3 = Date.now();
            let resC1 = { valido: true, totalTokens: 0, ast: null, resumoAst: { totalNos: 0 }, erros: [], avisos: [] };
            if (mods.semantico && codigoFonte.trim()) {
                try {
                    resC1 = mods.semantico.executarPipelineCamada1(codigoFonte, {
                        markdown: false, arquivo: `${ctxId}/${rotinaId}.marca`,
                        objetosDeclarados: opcoes.objetosDeclarados || null, variaveisDomSomenteLeitura: opcoes.variaveisDomSomenteLeitura || null,
                        tiposVariaveis: opcoes.tiposVariaveis || null, tipoRetornoEsperado: opcoes.tipoRetornoEsperado || 'auto'
                    });
                } catch (eC1) { resC1.erros = [{ severidade: 'erro', fase: 'semantico', codigo: 'EXCECAO_C1', linha: 1, mensagem: String((eC1 && eC1.message) || eC1) }]; resC1.valido = false; }
            }
            etapas.push({ id: 'semantico_ast', nome: '3. Lexer, AST & Semântica', ok: (resC1.erros || []).length === 0, duracaoMs: Math.max(0, Date.now() - t3), resumo: `${resC1.totalTokens || 0} tokens · ${(resC1.resumoAst && resC1.resumoAst.totalNos) || 0} nós AST · ${(resC1.erros || []).length} erro(s)`, erros: resC1.erros || [], avisos: resC1.avisos || [] });

            /* Etapa 4: Detecção de Discrepâncias Parser Executável vs Camada 1 */
            if (errosParserExec.length === 0 && (resC1.erros || []).length > 0) {
                resC1.erros.forEach((ec) => discrepancias.push({ tipo: 'DIVERGENCIA_C1_VS_EXEC', rotinaId, rotinaNome, linha: ec.linha || 1, mensagem: `Camada 1 apontou [${ec.codigo || 'SIN'}] em código aceito pelo parser executável: ${ec.mensagem}` }));
            } else if (errosParserExec.length > 0 && (resC1.erros || []).length === 0) {
                errosParserExec.forEach((ep) => discrepancias.push({ tipo: 'DIVERGENCIA_EXEC_VS_C1', rotinaId, rotinaNome, linha: ep.linha || 1, mensagem: `Parser executável apontou [${ep.codigo || 'PARSER'}] não detectado na Camada 1: ${ep.mensagem}` }));
            }

            /* Etapa 5 & 6: IR Tipada / AST Normalizada, Otimizador, Verificador, WIT & CFG/SSA */
            const t5 = Date.now();
            let unidadeIrAst = null, disassembly = '', checksumIr = '', erroIr = '', analiseCfgSsa = null;
            let verificacaoIr = { ok: true, seguro: true, erros: [], avisos: [], profundidadeMaxima: 0, totalNos: 0, totalSlotsLocais: 0, totalFormulasReativas: 0, totalContratosWit: 0 };
            if (mods.irAst && resC1 && resC1.ast) {
                try {
                    unidadeIrAst = mods.irAst.construirUnidadeNormalizada(resC1.ast, { arquivo: `${ctxId}/${rotinaId}.marca` });
                    verificacaoIr = unidadeIrAst.verificacao || mods.irAst.verificarUnidade(unidadeIrAst);
                    if (mods.cfgSsa && typeof mods.cfgSsa.analisarUnidadeCompleta === 'function') analiseCfgSsa = mods.cfgSsa.analisarUnidadeCompleta(unidadeIrAst, resC1.totalTokens || 0, resC1.resumoAst);
                    disassembly = mods.irAst.desmontarParaTexto(unidadeIrAst);
                    checksumIr = unidadeIrAst.checksum || '';
                } catch (eIr) { erroIr = String((eIr && eIr.message) || eIr); }
            }
            const qtdNosIr = unidadeIrAst ? (unidadeIrAst.totalNos || 0) : 0;
            const qtdOtim = (unidadeIrAst && unidadeIrAst.otimizacao) ? Number(unidadeIrAst.otimizacao.removidos || 0) : 0;
            const qtdSlots = (unidadeIrAst && Array.isArray(unidadeIrAst.slotsLocais)) ? unidadeIrAst.slotsLocais.length : 0;
            const qtdReat = (unidadeIrAst && Array.isArray(unidadeIrAst.formulasReativas)) ? unidadeIrAst.formulasReativas.length : 0;
            etapas.push({ id: 'ir_ast_norm', nome: '4. Nível 1+2: AST Normalizada + IR Tipada Simplificada (Motor Único AST)', ok: !erroIr && verificacaoIr.ok && Boolean(unidadeIrAst || !codigoFonte.trim()), duracaoMs: Math.max(0, Date.now() - t5), resumo: erroIr ? `Erro: ${erroIr}` : `${qtdNosIr} nós IR · ${qtdSlots} slots · ${qtdReat} Fx · -${qtdOtim} otim. · ${verificacaoIr.ok ? 'Verificado' : 'Bloqueado'}` });

            return {
                ok: errosParserExec.length === 0 && (resC1.erros || []).length === 0 && !erroIr && verificacaoIr.ok,
                contextoId: ctxId, rotinaId, rotinaNome, codigoFonte, passosExecutaveis: passosCompilados,
                tokensTotal: resC1.totalTokens || 0, ast: resC1.ast, resumoAst: resC1.resumoAst,
                unidadeIrAst, disassembly, checksumIr, verificacaoIr, analiseCfgSsa,
                errosParserExec, errosCamada1: resC1.erros || [], avisos: resC1.avisos || [], discrepancias, etapas,
                duracaoTotalMs: Math.max(1, Date.now() - tIniTotal)
            };
        }

        extrairAutomatosDoCodigo(ctx, opcoes = {}) {
            const ExtCls = resolverGlobal('JusGovMarcaExtratorAutomatos', './pipeline-automatos.js');
            return (ExtCls && typeof ExtCls.extrairAutomatosDoCodigo === 'function') ? ExtCls.extrairAutomatosDoCodigo(ctx, opcoes) : [];
        }

        /* Executa o Pipeline COMPLETO (7 etapas) sobre um Contexto inteiro */
        executarPipelineContexto(ctx, opcoes = {}) {
            const tIni = Date.now(), mods = this._obterModulos(), ctxId = String((ctx && ctx.id) || 'contexto');
            const cmds = Array.isArray(opcoes.comandos) ? opcoes.comandos : (Array.isArray(ctx && ctx.comandosInternos) ? ctx.comandosInternos : []);
            const objs = (opcoes.objetos && typeof opcoes.objetos === 'object') ? opcoes.objetos : ((ctx && ctx.repositorioObjetos) || {});
            const eventos = Array.isArray(opcoes.eventos) ? opcoes.eventos : (Array.isArray(ctx && ctx.eventosContexto) ? ctx.eventosContexto : []);
            const setObjsDecl = new Set(Object.keys(objs || {}));
            const vinculosDomCtx = Array.isArray(opcoes.vinculosDom) ? opcoes.vinculosDom : (Array.isArray(ctx && ctx.variaveisVinculadasDom) ? ctx.variaveisVinculadasDom : []);
            const setDomReadOnly = new Set(vinculosDomCtx.filter((v) => v && v.variavel).map((v) => String(v.variavel)));
            const _normVarTipo = (nm) => String(nm || '').replace(/^(?:\$\$_?|\$__?|&_)/, '').toLowerCase();
            const baseTiposCtx = new Map();
            const vpCtx = (ctx && ctx.variaveisPadrao && typeof ctx.variaveisPadrao === 'object') ? ctx.variaveisPadrao : {};
            Object.keys(vpCtx).forEach((k) => {
                const v = vpCtx[k], kn = _normVarTipo(k);
                if (typeof v === 'boolean') baseTiposCtx.set(kn, 'boolean');
                else if (typeof v === 'number') baseTiposCtx.set(kn, 'number');
                else if (Array.isArray(v)) baseTiposCtx.set(kn, 'list');
                else if (typeof v === 'string') baseTiposCtx.set(kn, 'string');
            });
            vinculosDomCtx.forEach((v) => { if (v && v.variavel) baseTiposCtx.set(_normVarTipo(v.variavel), 'string'); });

            const porRotina = {}, todosErrosExec = [], todosErrosC1 = [], todasDiscrepancias = [];
            let totalTokens = 0, totalNosAst = 0, totalOpcodes = 0, totalOtimizados = 0;

            cmds.forEach((c) => {
                if (!c || !c.id) return;
                const mapaTiposCtx = new Map(baseTiposCtx);
                if (Array.isArray(c.variaveisLocais)) c.variaveisLocais.forEach((vl) => { if (vl && vl.nome && vl.tipo) mapaTiposCtx.set(_normVarTipo(vl.nome), String(vl.tipo).toLowerCase()); });
                const tpRetRot = c.retornoSaida ? (mapaTiposCtx.get(_normVarTipo(c.retornoSaida)) || 'auto') : 'auto';
                const rc = this.compilarRotinaCompleta(c, { contextoId: ctxId, objetosDeclarados: setObjsDecl, variaveisDomSomenteLeitura: setDomReadOnly, tiposVariaveis: mapaTiposCtx, tipoRetornoEsperado: tpRetRot });
                porRotina[c.id] = rc;
                totalTokens += rc.tokensTotal;
                totalNosAst += (rc.resumoAst && rc.resumoAst.totalNos) || 0;
                totalOpcodes += rc.unidadeIrAst ? (rc.unidadeIrAst.totalNos || 0) : 0;
                totalOtimizados += (rc.unidadeIrAst && rc.unidadeIrAst.otimizacao) ? Number(rc.unidadeIrAst.otimizacao.removidos || 0) : 0;
                rc.errosParserExec.forEach((e) => todosErrosExec.push(Object.assign({ alvoTipo: 'comando', alvoId: c.id, alvoNome: rc.rotinaNome }, e)));
                rc.errosCamada1.forEach((e) => todosErrosC1.push(Object.assign({ alvoTipo: 'comando', alvoId: c.id, alvoNome: rc.rotinaNome }, e)));
                todasDiscrepancias.push(...rc.discrepancias);
            });

            const audEstrutural = mods.auditor ? mods.auditor.auditarContextoCompleto(ctx, { comandos: cmds, objetos: objs, eventos, vinculosDom: opcoes.vinculosDom, incluirRoundTrip: false }) : { ok: true, erros: [], avisos: [], porComando: {}, porObjeto: {}, porEvento: {}, porSubtela: {}, porCategoria: {} };
            const automatos = this.extrairAutomatosDoCodigo(ctx, { comandos: cmds, eventos });
            const callGraph = (mods.cfgSsa && typeof mods.cfgSsa.extrairCallGraph === 'function') ? mods.cfgSsa.extrairCallGraph(porRotina, eventos) : { nos: [], arestas: [], totalNos: 0, totalArestas: 0 };
            let totalSlotsCtx = 0, totalFormulasFxCtx = 0, totalContratosWitCtx = 0, errosVerificadorCtx = 0;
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
            /* ADR-245: Distingue estritamente 'ok' (verde), 'aviso' (amarelo), 'erro' (vermelho) e 'inativo' (cinza escuro - ex.: 0 FSM ou contexto base sem rotinas) */
            const temRotinasCtx = cmds.length > 0;
            const resumoEtapas = [
                { id: 'codificacao', num: 1, nome: 'Frontends Poliglotas', ok: true, status: temRotinasCtx ? 'ok' : 'inativo', metrica: `${cmds.length} rotinas` },
                { id: 'parser_unico', num: 2, nome: 'Parser Único', ok: todosErrosExec.length === 0, status: todosErrosExec.length > 0 ? 'erro' : (temRotinasCtx ? 'ok' : 'inativo'), metrica: `${todosErrosExec.length} erros` },
                { id: 'semantico', num: 3, nome: 'AST & Tipagem CTS', ok: todosErrosC1.length === 0 && audEstrutural.ok, status: (todosErrosC1.length > 0 || !audEstrutural.ok) ? 'erro' : (temRotinasCtx ? 'ok' : 'inativo'), metrica: `${totalTokens} tok · ${totalNosAst} nós` },
                { id: 'automatos', num: 4, nome: 'CFG, SSA & Reativo', ok: true, status: (automatos.length > 0 || totalFormulasFxCtx > 0) ? 'ok' : 'inativo', metrica: `${automatos.length} FSM · ${totalFormulasFxCtx} Fx` },
                { id: 'ir_otim', num: 5, nome: 'IR/AST & Otimizador', ok: totalOpcodes >= 0, status: (totalOpcodes > 0 || totalSlotsCtx > 0) ? 'ok' : 'inativo', metrica: `-${totalOtimizados} nós · ${totalSlotsCtx} slots` },
                { id: 'wit_verif', num: 6, nome: 'Verificador & WIT', ok: errosVerificadorCtx === 0 && todosErrosC1.length === 0, status: (errosVerificadorCtx > 0 || todosErrosC1.length > 0) ? 'erro' : ((totalContratosWitCtx > 0 || temRotinasCtx) ? 'ok' : 'inativo'), metrica: `${totalContratosWitCtx} WIT · ${errosVerificadorCtx} err` },
                { id: 'host_wasm', num: 7, nome: 'Motor Único AST (IR/WIT)', ok: todasDiscrepancias.length === 0, status: todasDiscrepancias.length > 0 ? 'erro' : (temRotinasCtx ? 'ok' : 'inativo'), metrica: `${todasDiscrepancias.length} discrep.` }
            ];
            const relatorio = {
                ok: todosErrosExec.length === 0 && todosErrosC1.length === 0 && audEstrutural.ok && errosVerificadorCtx === 0,
                contextoId: ctxId, contextoNome: String((ctx && ctx.nome) || ctxId), ts: Date.now(), duracaoTotalMs: durTotal,
                resumoEtapas, totalRotinas: cmds.length, totalTokens, totalNosAst, totalOpcodes, totalOtimizados,
                errosParserExec: todosErrosExec, errosCamada1: todosErrosC1, auditoriaEstrutural: audEstrutural,
                discrepancias: todasDiscrepancias, automatos, callGraph,
                totalSlotsLocais: totalSlotsCtx, totalFormulasReativas: totalFormulasFxCtx, totalContratosWit: totalContratosWitCtx,
                errosVerificadorCtx, porRotina
            };
            this._ultimoRelatorioPorCtx.set(ctxId, relatorio);
            this._notificar({ tipo: 'pipeline_concluido', contextoId: ctxId, relatorio });
            return relatorio;
        }

        compilarJsEstreeParaIr(codigoJs, opcoes = {}) {
            const mods = this._obterModulos();
            if (!mods.ParserJsEstreeCls || typeof mods.ParserJsEstreeCls.parse !== 'function') return { ok: false, erro: 'Parser JS ESTree indisponível.' };
            try {
                const estree = mods.ParserJsEstreeCls.parse(String(codigoJs || ''), { sourceType: 'module' });
                const unidade = this.normalizarEstreeParaIr(estree, Object.assign({ arquivo: 'modulo.js' }, opcoes || {}));
                return { ok: Boolean(unidade && (!unidade.verificacao || unidade.verificacao.ok)), estree, unidadeIrAst: unidade };
            } catch (errJs) { return { ok: false, erro: String((errJs && errJs.message) || errJs) }; }
        }

        compilarPascalParaIr(codigoPascal, opcoes = {}) {
            const mods = this._obterModulos();
            if (!mods.ParserPascalCls || typeof mods.ParserPascalCls.parse !== 'function') return { ok: false, erro: 'Parser Pascal indisponível.' };
            try {
                const astPas = mods.ParserPascalCls.parse(String(codigoPascal || ''));
                const unidade = this.normalizarEstreeParaIr(astPas, Object.assign({ arquivo: 'rotina.pas' }, opcoes || {}));
                return { ok: Boolean(unidade && (!unidade.verificacao || unidade.verificacao.ok)), astPascal: astPas, unidadeIrAst: unidade };
            } catch (errPas) { return { ok: false, erro: String((errPas && errPas.message) || errPas) }; }
        }

        normalizarEstreeParaIr(astExterna, opcoes = {}) {
            const mods = this._obterModulos();
            const astNorm = (mods.AdaptEstreeCls && typeof mods.AdaptEstreeCls.ehAstExterna === 'function' && mods.AdaptEstreeCls.ehAstExterna(astExterna)) ? mods.AdaptEstreeCls.normalizar(astExterna) : astExterna;
            if (mods.irAst && typeof mods.irAst.construirUnidadeNormalizada === 'function') return mods.irAst.construirUnidadeNormalizada(astNorm, Object.assign({ otimizar: false }, opcoes || {}));
            return { formato: 'MARCA_IR_NIVEL2_DEV', arquivo: String((opcoes && opcoes.arquivo) || 'estree.js'), raiz: astNorm, slotsLocais: [], verificacao: { ok: true, erros: [] } };
        }

        async executarIrAstEmSandbox(unidadeIrAst, variaveisIniciais = {}, opcoes = {}) {
            const mods = this._obterModulos();
            if (!mods.HostCls || !unidadeIrAst) return { ok: false, erro: 'Host Wasm/AST ou IR Normalizada indisponível.', passosExecutados: 0, variaveis: {}, trilhaExecucao: [] };
            const ponteWit = typeof mods.PonteWitCls === 'function' ? new mods.PonteWitCls(null) : null;
            const modoExec = String(opcoes.modoExecucao || 'modo1_interpretado');
            const host = new mods.HostCls({ ponteWit, modoExecucao: modoExec, limitePassosSeguranca: Number(opcoes.limitePassos || 5000) });
            const varsCtx = Object.assign({}, variaveisIniciais || {});
            try {
                const resHost = await host.executarUnidade(unidadeIrAst, {
                    modoExecucao: modoExec, contextoId: opcoes.contextoId || 'sandbox_host_ast',
                    variaveisContexto: varsCtx, variaveisGlobais: {},
                    capturarTrilha: opcoes.capturarTrilha !== false, verificarAntesDeExecutar: opcoes.verificarAntesDeExecutar !== false,
                    capabilities: opcoes.capabilities || null, maxTempoMs: Number(opcoes.maxTempoMs || 5000),
                    maxGas: Number(opcoes.maxGas || 0), limiteTrilha: Number(opcoes.limiteTrilha || 400)
                });
                return Object.assign({ variaveis: (resHost && resHost.variaveis) || varsCtx }, resHost);
            } catch (errH) {
                return { ok: false, erro: String((errH && errH.message) || errH), passosExecutados: 0, variaveis: varsCtx, trilhaExecucao: [] };
            } finally {
                if (host && typeof host.destruir === 'function') { try { host.destruir(); } catch (_) { } }
                if (ponteWit && typeof ponteWit.destruir === 'function') { try { ponteWit.destruir(); } catch (_) { } }
            }
        }

        /* ADR-242: Executa sequencialmente os 6 lotes modulares de autotestes (<= 500 L cada) */
        async executarAutotestePipeline() {
            const estado = { resultados: [], aprovados: 0, totalExtras: 0, totalBase: 0, modsAt: this._obterModulos() };
            for (let i = 1; i <= 6; i++) {
                const LoteCls = resolverGlobal(`JusGovMarcaPipelineAutotestesLote${i}`, `./pipeline-autotestes-lote${i}.js`);
                if (LoteCls && typeof LoteCls.executar === 'function') await LoteCls.executar(this, estado);
            }
            const totalGeral = estado.totalBase + estado.totalExtras;
            return { ok: totalGeral > 0 && estado.aprovados === totalGeral, aprovados: estado.aprovados, total: totalGeral, resultados: estado.resultados, ts: Date.now() };
        }

        obterEstadoExterno(contextoId = '') {
            if (contextoId && this._ultimoRelatorioPorCtx.has(contextoId)) return this._ultimoRelatorioPorCtx.get(contextoId);
            const resumo = {};
            this._ultimoRelatorioPorCtx.forEach((v, k) => {
                resumo[k] = { ok: v.ok, ts: v.ts, duracaoTotalMs: v.duracaoTotalMs, totalRotinas: v.totalRotinas, totalOpcodes: v.totalOpcodes, totalDiscrepancias: v.discrepancias.length, totalAutomatos: v.automatos.length };
            });
            return { contextosAuditados: resumo, ts: Date.now() };
        }

        destruir() {
            this._ultimoRelatorioPorCtx.clear();
            this._ouvintes.clear();
            return true;
        }
    }

    return JusGovMarcaPipeline;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'pipeline_linguagem';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/pipeline-linguagem.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
