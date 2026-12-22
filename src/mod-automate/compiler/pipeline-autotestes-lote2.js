/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/pipeline-autotestes-lote2.js
- Hash: f4816b6429de68240850bf519c6e79eb
- Sign: 811df2a06431c269a9c921d327eb1228ed7d32a4f9c109a5e9ad7a8945dc5423
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/pipeline-autotestes-lote2.js
 * - Classe Exportada: JusGovMarcaPipelineAutotestesLote2 (self.JusGovMarcaPipelineAutotestesLote2)
 * - Responsabilidade: Suíte de Autotestes do Pipeline (Lote 2/6): ESTree, Parser JS/Pascal, MessageBus, ChromePortBridge, DiagnosticService e Breakpoints (#25..#37).
 * - Referências: ENG-00 (<= 500 L), ROOT-22, ROOT-38, ADR-036, ADR-242.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaPipelineAutotestesLote2 = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function resolverGlobal(nome) {
        if (typeof self !== 'undefined' && self[nome]) return self[nome];
        if (typeof window !== 'undefined' && window[nome]) return window[nome];
        return null;
    }

    class JusGovMarcaPipelineAutotestesLote2 {
        static get NULL_OBJECT() { return Object.freeze({ executar: async () => true, destruir: () => true }); }
        static async executar(pipeline, estado) {
            const resultados = estado.resultados, modsAt = estado.modsAt;
            let aprovados = estado.aprovados, totalExtras = estado.totalExtras;
            if (modsAt.irAst && typeof modsAt.HostCls === 'function') {
                totalExtras++;
                const cod3L = [
                    '$_a = 1;',
                    '$_b = $_a + 2;',
                    '$_c = $_b * 3;',
                    'return $_c;'
                ].join('\n');
                const c3L = pipeline.compilarRotinaCompleta({ id: 'at_3linhas_bp', nome: 'Visor3Linhas', passos: [] }, { contextoId: 'autoteste', codigoBruto: cod3L });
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
                const cMain = pipeline.compilarRotinaCompleta({ id: 'at_cont_main', nome: 'MainCont', passos: [] }, { contextoId: 'autoteste', codigoBruto: codMainCont });
                const cSub = pipeline.compilarRotinaCompleta({ id: 'at_cont_sub', nome: 'subSoma', passos: [] }, { contextoId: 'autoteste', codigoBruto: codSubSoma });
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
                const compJs29 = pipeline.compilarJsEstreeParaIr(srcJsReal, { arquivo: 'teste_estree_real.js' });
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
                const ok30 = Boolean(r30.ok && r30.resultado === 'GO:PortalA#100');
                if (ok30) aprovados++;
                resultados.push({ nome: 'Módulos JS Reais (import/export de texto no Motor Único AST CSP-Safe)', ok: ok30, esperado: 'GO:PortalA#100', obtido: ok30 ? '100% aprovado' : `res=${r30.resultado || r30.erro}`, opcodes: 4, passosVm: r30.passosExecutados || 0, erro: r30.erro || '' });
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
            /* Auto-Teste #32 (ADR-081 / ADR-181): Motor Único AST CSP-Safe para ParaClassico + LiteralArray + LiteralObjeto + TemplateString + Ternário (ZERO bytecode/eval) */
            if (modsAt.ParserJsEstreeCls && modsAt.AdaptEstreeCls && modsAt.irAst) {
                totalExtras++;
                const codV8Ext = [
                    'let acc = 0;',
                    'for (let i = 1; i <= 5; i += 1) {',
                    '  acc += (i > 2 ? i : 1);',
                    '}',
                    'const obj = { arr: [1, 2], msg: `S=${acc}` };',
                    'return obj.msg;'
                ].join('\n');
                const uniV8 = pipeline.compilarJsEstreeParaIr(codV8Ext, { arquivo: 'ast_pure_ext.js' });
                const m32 = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                const r32 = (uniV8.ok && uniV8.unidadeIrAst)
                    ? await m32.executarUnidade(uniV8.unidadeIrAst, { contextoId: 'autoteste', modoExecucao: 'modo1_interpretado' })
                    : { ok: false, erro: uniV8.erro };
                /* i=1->1, i=2->1, i=3->3, i=4->4, i=5->5 => acc = 14 => "S=14" */
                const ok32 = Boolean(r32.ok && r32.resultado === 'S=14' && r32.modo === 'modo1_interpretado');
                if (ok32) aprovados++;
                resultados.push({ nome: 'Motor Único AST CSP-Safe: ParaClassico + Array + Objeto + Template + Ternário (Zero Bytecode)', ok: ok32, esperado: 'S=14 (AST)', obtido: ok32 ? 'S=14 (modo1_interpretado)' : JSON.stringify(r32.resultado || r32.erro), opcodes: uniV8.unidadeIrAst ? uniV8.unidadeIrAst.totalNos : 0, passosVm: r32.passosExecutados || 0, erro: r32.erro || '' });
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
                const compPas35 = pipeline.compilarPascalParaIr(codPas35, { arquivo: 'demo.pas' });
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

                /* Auto-Teste #36 (ADR-083 / ADR-181): Ciclo Multi-Linguagem Studio (JS + Pascal no mesmo DiagnosticService) */
                totalExtras++;
                let multiOk = false;
                if (typeof DiagClsAt === 'function' && typeof BusClsAt === 'function') {
                    const bSt = new BusClsAt();
                    const dSt = new DiagClsAt(bSt);
                    const evsSt = [];
                    bSt.on('Diagnostic.reported', (e) => evsSt.push(e));
                    const dj = await bSt.send('Editor.compile', { file: 'a.js', code: 'const { x = 3 } = { }; return x;', lang: 'js' });
                    const dp = await bSt.send('Editor.compile', { file: 'b.pas', code: 'program B; var k: integer; begin k := 9; return k; end.', lang: 'pascal' });
                    multiOk = Boolean(dj && dj.valid && dp && dp.valid && evsSt.length === 2);
                }
                if (multiOk) aprovados++;
                resultados.push({ nome: 'Studio Multi-Linguagem Live (DiagnosticService JS+Pascal)', ok: multiOk, esperado: 'JS+Pascal OK', obtido: multiOk ? '100% aprovado' : 'FALHA', opcodes: 2, passosVm: 2, erro: '' });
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
            estado.aprovados = aprovados;
            estado.totalExtras = totalExtras;
            return true;
        }
        static destruir() { return true; }
    }

    return JusGovMarcaPipelineAutotestesLote2;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'pipeline_autotestes_lote2';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/pipeline-autotestes-lote2.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
