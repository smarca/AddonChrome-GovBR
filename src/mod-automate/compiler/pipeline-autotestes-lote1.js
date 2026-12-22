/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/pipeline-autotestes-lote1.js
- Hash: 401090e97bfc19c8c0ed9b8abe68998d
- Sign: e9bfb148869e6b80d942aaefbdc8984a797b2b4c11d1554702748b8cd103d277
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/pipeline-autotestes-lote1.js
 * - Classe Exportada: JusGovMarcaPipelineAutotestesLote1 (self.JusGovMarcaPipelineAutotestesLote1)
 * - Responsabilidade: Suíte de Autotestes do Pipeline (Lote 1/6): Casos Base #1..#5, Verificador AST, Reativo, CFG/SSA, Safe-Delete e Regressões #6..#24.
 * - Referências: ENG-00 (<= 500 L), ROOT-22, ROOT-38, ADR-036, ADR-242.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaPipelineAutotestesLote1 = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function resolverGlobal(nome) {
        if (typeof self !== 'undefined' && self[nome]) return self[nome];
        if (typeof window !== 'undefined' && window[nome]) return window[nome];
        return null;
    }

    class JusGovMarcaPipelineAutotestesLote1 {
        static get NULL_OBJECT() { return Object.freeze({ executar: async () => true, destruir: () => true }); }
        static async executar(pipeline, estado) {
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

            const resultados = estado.resultados;
            let aprovados = estado.aprovados;
            for (let i = 0; i < casos.length; i++) {
                const cs = casos[i];
                const comp = pipeline.compilarRotinaCompleta({ id: `autoteste_${i + 1}`, nome: cs.nome, passos: [] }, { contextoId: 'autoteste', codigoBruto: cs.codigo });
                if (!comp.ok || !comp.unidadeIrAst) {
                    resultados.push({ nome: cs.nome, ok: false, esperado: cs.esperado, obtido: null, erro: 'Falha na compilação: ' + JSON.stringify([...comp.errosParserExec, ...comp.errosCamada1]).slice(0, 140) });
                    continue;
                }
                const exec = await pipeline.executarIrAstEmSandbox(comp.unidadeIrAst, {}, { contextoId: 'autoteste', capturarTrilha: true });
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
            /* Testes adicionais ADR-053 / ROOT-23: Verificador AST, Reativo + Reatividade no mesmo Estado, Host Wasm + Especialização Truffle, CFG/SSA/DFG e Isolate Hot-Swap */
            const modsAt = estado.modsAt;
            let totalExtras = estado.totalExtras;
            if (modsAt.irAst) {
                totalExtras++;
                const corrupta = { formato: 'MARCA_IR_AST_V1', raiz: { tipoNo: 'NoMaliciosoProibido', loc: { linha: 1 } }, slotsLocais: [] };
                const vCor = modsAt.irAst.verificarUnidade(corrupta);
                const okVer = Boolean(!vCor.ok && vCor.erros.some((e) => e.codigo === 'VER_NO_PROIBIDO'));
                if (okVer) aprovados++;
                resultados.push({ nome: 'Verificador Estático AST (bloqueia nó ilegal)', ok: okVer, esperado: 'BLOQUEADO', obtido: vCor.ok ? 'PERMITIDO' : 'BLOQUEADO', opcodes: 1, passosVm: 0, erro: '' });

                totalExtras++;
                const codigoCoex = ['$v_Base = 10;', '$v_Dobro := $v_Base * 2;', '$v_Base = 21;', 'return $v_Dobro;'].join('\n');
                const cCoex = pipeline.compilarRotinaCompleta({ id: 'at_fx_reat', nome: 'Reativo+Imperativo', passos: [] }, { contextoId: 'autoteste', codigoBruto: codigoCoex });
                const exCoex = (cCoex.unidadeIrAst) ? await pipeline.executarIrAstEmSandbox(cCoex.unidadeIrAst, {}, { contextoId: 'autoteste' }) : { ok: false };
                const okCoex = Boolean(exCoex.ok && exCoex.resultado === 42);
                if (okCoex) aprovados++;
                resultados.push({ nome: 'Coexistência Imperativo + Reativo (:=) no Mesmo Estado', ok: okCoex, esperado: 42, obtido: exCoex.resultado, opcodes: cCoex.unidadeIrAst ? cCoex.unidadeIrAst.totalNos : 0, passosVm: exCoex.passosExecutados || 0, erro: exCoex.erro || '' });

                totalExtras++;
                const cTruf = pipeline.compilarRotinaCompleta({ id: 'at_truffle', nome: 'Truffle+Wasm', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$_acc = 0;', '$_i = 0;', 'while ($_i < 5) max=20 {', '  $_acc = $_acc + 3;', '  $_i = $_i + 1;', '}', 'return $_acc;'].join('\n') });
                const exTruf = (cTruf.unidadeIrAst) ? await pipeline.executarIrAstEmSandbox(cTruf.unidadeIrAst, {}, { contextoId: 'autoteste' }) : { ok: false };
                const espTruf = exTruf.profiler && exTruf.profiler.especializacaoTruffle;
                const okTruf = Boolean(exTruf.ok && exTruf.resultado === 15 && espTruf && espTruf.monomorficos >= 1);
                if (okTruf) aprovados++;
                resultados.push({ nome: 'Modo 1 (Padrão): Interpretador Assíncrono AST + Especialização + Slots O(1)', ok: okTruf, esperado: 15, obtido: `${exTruf.resultado} (modo1_ast)`, opcodes: cTruf.unidadeIrAst ? cTruf.unidadeIrAst.totalNos : 0, passosVm: exTruf.passosExecutados || 0, erro: exTruf.erro || '' });
            }
            if (modsAt.cfgSsa) {
                totalExtras++;
                const cCfg = pipeline.compilarRotinaCompleta({ id: 'at_cfg', nome: 'CFG', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$v = 1;', 'if ($v === 1) {', '  $v = 2;', '} else {', '  $v = 3;', '}', 'return $v;'].join('\n') });
                const okCfg = Boolean(cCfg.analiseCfgSsa && cCfg.analiseCfgSsa.cfg.totalBlocos >= 3 && cCfg.analiseCfgSsa.totalPhis >= 1 && cCfg.analiseCfgSsa.dfg.length >= 1);
                if (okCfg) aprovados++;
                resultados.push({ nome: 'CFG (Blocos Básicos) + SSA (phi) + DFG direto na AST', ok: okCfg, esperado: 'BB>=3 & phi>=1', obtido: cCfg.analiseCfgSsa ? `BB=${cCfg.analiseCfgSsa.cfg.totalBlocos}, phi=${cCfg.analiseCfgSsa.totalPhis}` : 'null', opcodes: cCfg.unidadeIrAst ? cCfg.unidadeIrAst.totalNos : 0, passosVm: 0, erro: '' });
            }
            if (typeof modsAt.OrqCls === 'function') {
                totalExtras++;
                const orq = new modsAt.OrqCls();
                const iso = orq.spawnIsolate({ contextoId: 'autoteste', cotas: { maxGas: 1000 } });
                const c1 = pipeline.compilarRotinaCompleta({ id: 'at_hs1', nome: 'HS1', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$v = 20;', 'return $v;'].join('\n') });
                const c2 = pipeline.compilarRotinaCompleta({ id: 'at_hs2', nome: 'HS2', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['return $v + 22;'].join('\n') });
                const r1 = await orq.executarUnidadeNoIsolate(iso.id, c1.unidadeIrAst);
                const hs = orq.hotSwapAst(iso.id, c2.unidadeIrAst);
                const r2 = await orq.executarUnidadeNoIsolate(iso.id, null);
                const okHs = Boolean(r1.ok && hs.ok && r2.ok && r2.resultado === 42);
                if (okHs) aprovados++;
                resultados.push({ nome: 'Isolate + Gas + Hot-Swapping AST (Heap Preservado)', ok: okHs, esperado: 42, obtido: r2.resultado, opcodes: c2.unidadeIrAst ? c2.unidadeIrAst.totalNos : 0, passosVm: (r1.passosExecutados || 0) + (r2.passosExecutados || 0), erro: r2.erro || hs.erro || '' });
            }
            if (modsAt.irAst) {
                totalExtras++;
                const cHib = pipeline.compilarRotinaCompleta({ id: 'at_ast_unico', nome: 'MotorUnico_AST', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$_soma = 0;', '$_k = 1;', 'while ($_k <= 5) max=20 {', '  $_soma += $_k;', '  $_k += 1;', '}', '$v_Total := $_soma * 2;', 'return $v_Total;'].join('\n') });
                const exHib = (cHib.unidadeIrAst) ? await pipeline.executarIrAstEmSandbox(cHib.unidadeIrAst, {}, { contextoId: 'autoteste', modoExecucao: 'modo1_interpretado' }) : { ok: false };
                const okHib = Boolean(exHib.ok && exHib.resultado === 30 && exHib.modo === 'modo1_interpretado');
                if (okHib) aprovados++;
                resultados.push({ nome: 'Motor Único AST (CWS-Safe sem eval: While + Fórmula Reativa :=)', ok: okHib, esperado: '30 (modo1_interpretado)', obtido: `${exHib.resultado} (${exHib.modo || ''})`, opcodes: cHib.unidadeIrAst ? cHib.unidadeIrAst.totalNos : 0, passosVm: exHib.passosExecutados || 0, erro: exHib.erro || '' });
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
                const cOo = pipeline.compilarRotinaCompleta({ id: 'at_oo', nome: 'OO_AST', passos: [] }, { contextoId: 'autoteste', codigoBruto: codOo });
                const exOo = (cOo.unidadeIrAst) ? await pipeline.executarIrAstEmSandbox(cOo.unidadeIrAst, {}, { contextoId: 'autoteste', modoExecucao: 'modo1_interpretado' }) : { ok: false };
                const okOo = Boolean(exOo.ok && exOo.resultado === 42);
                if (okOo) aprovados++;
                resultados.push({ nome: 'OO na AST Normalizada (class + extends + constructor + this + método + Motor Único AST)', ok: okOo, esperado: 42, obtido: exOo.resultado, opcodes: cOo.unidadeIrAst ? cOo.unidadeIrAst.totalNos : 0, passosVm: exOo.passosExecutados || 0, erro: exOo.erro || '' });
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
                const cPy = pipeline.compilarRotinaCompleta({ id: 'at_py_err', nome: 'PyTryRaiseTimeout', passos: [] }, { contextoId: 'autoteste', codigoBruto: pyNorm });
                const exPy = (cPy.unidadeIrAst) ? await pipeline.executarIrAstEmSandbox(cPy.unidadeIrAst, {}, { contextoId: 'autoteste', modoExecucao: 'modo1_interpretado' }) : { ok: false };
                const jsErrCode = ['try {', '  throw new Error("erro_js");', '} catch ($e) {', '  return $e.message;', '}'].join('\n');
                const cJsE = pipeline.compilarRotinaCompleta({ id: 'at_js_err', nome: 'JsNewError', passos: [] }, { contextoId: 'autoteste', codigoBruto: jsErrCode });
                const exJsE = (cJsE.unidadeIrAst) ? await pipeline.executarIrAstEmSandbox(cJsE.unidadeIrAst, {}, { contextoId: 'autoteste', modoExecucao: 'modo1_interpretado' }) : { ok: false };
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
                const cDbg = pipeline.compilarRotinaCompleta({ id: 'at_dbg_step', nome: 'DebugStepByStep', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$a = 10;', '$b = $a + 32;', 'return $b;'].join('\n') });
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
                const cAnf = pipeline.compilarRotinaCompleta({ id: 'at_anf', nome: 'ANF_Parcial', passos: [] }, { contextoId: 'autoteste', codigoBruto: codAnf });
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
                const cCse = pipeline.compilarRotinaCompleta({ id: 'at_cse', nome: 'SSA_Local_CSE', passos: [] }, { contextoId: 'autoteste', codigoBruto: codCse });
                const otCse = cCse.unidadeIrAst && cCse.unidadeIrAst.otimizacao;
                const exCse = (cCse.unidadeIrAst) ? await pipeline.executarIrAstEmSandbox(cCse.unidadeIrAst, {}, { contextoId: 'autoteste', modoExecucao: 'modo1_interpretado' }) : { ok: false };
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

                /* (b) IR Semântica Unificada (`categoriaIr`) + Pausa/Retomar no Motor Único AST */
                const cHibP = pipeline.compilarRotinaCompleta({ id: 'at_ast_pause', nome: 'AstPause', passos: [] }, { contextoId: 'autoteste', codigoBruto: ['$_n = 0;', 'while ($_n < 10) max=50 {', '  $_n += 1;', '}', 'return $_n;'].join('\n') });
                const temCatLoop = Boolean(cHibP.unidadeIrAst && cHibP.unidadeIrAst.resumoSemanticoIr && cHibP.unidadeIrAst.resumoSemanticoIr.Loop >= 1);
                const mHibP = new modsAt.HostCls({ modoExecucao: 'modo1_interpretado' });
                let pausouHib = false;
                const promHibP = mHibP.executarUnidade(cHibP.unidadeIrAst, {
                    contextoId: 'autoteste', modoExecucao: 'modo1_interpretado', iniciarPausado: true,
                    aoPausar: () => { pausouHib = true; setTimeout(() => mHibP.retomar(), 0); }
                });
                const resHibP = await promHibP;
                const ok20 = Boolean(achouDup && achouColH && achouSubCol && temCatLoop && pausouHib && resHibP.ok && resHibP.resultado === 10);
                if (ok20) aprovados++;
                resultados.push({ nome: 'Studio Auditor (Dup/Hífen) + IR Semântica (categoriaIr) + Pausa/Retomar AST', ok: ok20, esperado: 'Dup+Hífen+Loop+Pause OK', obtido: ok20 ? '100% aprovado' : `dup=${achouDup},col=${achouColH},sub=${achouSubCol},cat=${temCatLoop},p=${pausouHib},r=${resHibP.resultado}`, opcodes: cHibP.unidadeIrAst ? cHibP.unidadeIrAst.totalNos : 0, passosVm: resHibP.passosExecutados || 0, erro: resHibP.erro || '' });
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
                const cPro = pipeline.compilarRotinaCompleta({ id: 'at_pro_dbg', nome: 'ProDebugger', passos: [] }, { contextoId: 'autoteste', codigoBruto: codProDbg });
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
                const cEpi = pipeline.compilarRotinaCompleta({ id: 'at_epi_noop', nome: 'EpilogoNoOp', passos: [] }, { contextoId: 'autoteste', codigoBruto: codEpi });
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
            estado.aprovados = aprovados;
            estado.totalExtras = totalExtras;
            estado.totalBase = casos.length;
            return true;
        }
        static destruir() { return true; }
    }

    return JusGovMarcaPipelineAutotestesLote1;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'pipeline_autotestes_lote1';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/pipeline-autotestes-lote1.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
