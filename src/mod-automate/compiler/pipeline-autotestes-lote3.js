/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/pipeline-autotestes-lote3.js
- Hash: 1eb79ec1ff0f81a9bec7b39fddc279e6
- Sign: c31658ebba29d133c7af9e82245011d65f4d48336a388c8cfdb1d22a8ff30e97
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/pipeline-autotestes-lote3.js
 * - Classe Exportada: JusGovMarcaPipelineAutotestesLote3 (self.JusGovMarcaPipelineAutotestesLote3)
 * - Responsabilidade: Suíte de Autotestes do Pipeline (Lote 3/6): Fluxograma Visual, Locais UUID, Constantes Imutáveis, Ajuda v2.5, Parser e Tab/Dialog (#38..#54).
 * - Referências: ENG-00 (<= 500 L), ROOT-22, ROOT-38, ADR-036, ADR-242.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaPipelineAutotestesLote3 = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function resolverGlobal(nome) {
        if (typeof self !== 'undefined' && self[nome]) return self[nome];
        if (typeof window !== 'undefined' && window[nome]) return window[nome];
        return null;
    }

    class JusGovMarcaPipelineAutotestesLote3 {
        static get NULL_OBJECT() { return Object.freeze({ executar: async () => true, destruir: () => true }); }
        static async executar(pipeline, estado) {
            const resultados = estado.resultados, modsAt = estado.modsAt;
            let aprovados = estado.aprovados, totalExtras = estado.totalExtras;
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
                const normOk = PjeLocAt.normalizeText('  Ação   de   Execução - PJe  ') === 'acao de execucao - pje';
                const spStr = PjeLocAt.normalizeSpec('text:Autos');
                const spX = PjeLocAt.normalizeSpec('//button[1]');
                const spC = PjeLocAt.normalizeSpec('#btnSalvar');
                let domTestOk = true;
                /* Parte 1.5 (Regra Raiz HTML): Injecao exclusiva em document.documentElement, sem depender de document.body */
                if (typeof document !== 'undefined' && document.documentElement) {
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
                    document.documentElement.appendChild(box41);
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
            /* Auto-Teste #46 (ADR-086 / ADR-229): Catálogo Único de Ajuda Marca v2.5 (`catalogo-ssot.json` + Stdlib c/ Máscaras Obrigatórias) */
            const StdAt46 = resolverGlobal('JusGovMarcaStdlibCryptoAmbiente');
            if (StdAt46 && typeof StdAt46.obterCatalogoAjudaLinguagem === 'function') {
                totalExtras++;
                const cat46 = StdAt46.obterCatalogoAjudaLinguagem();
                const catsUniq = new Set((cat46 || []).map((x) => x && x.categoria).filter(Boolean));
                const ok46 = Boolean(Array.isArray(cat46) && cat46.length >= 50 && catsUniq.size >= 8 && cat46.every((x) => x.assinatura && x.mascara && x.resumo && x.detalhe && x.exemplo && x.snippet));
                if (ok46) aprovados++;
                resultados.push({ nome: 'Fonte Única de Ajuda Marca v2.5 (catalogo-ssot.json -> >=8 Categorias com Máscara/Resumo/Exemplo/Snippet)', ok: ok46, esperado: '>=50 itens & >=8 categorias c/ máscara', obtido: `${cat46.length} itens / ${catsUniq.size} categorias`, opcodes: cat46.length, passosVm: 1, erro: '' });
            }
            /* Auto-Teste #47 (ADR-087 / BUG-166): Regressão das 30 quebras de parser (`global.set` não dispara Reativo nem corrompe `=` em `===`, round-trip limpo de rotina 1.md) */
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
                resultados.push({ nome: 'Regressão BUG-166 (global.set sem falso Reativo, 0 erros de parser/round-trip e sem ===)', ok: ok47, esperado: 'marca + 0 errs + sem {}', obtido: ok47 ? '100% aprovado (0 erros)' : `dial=${dialDet47},e1=${errs47.length},e2=${errsRt47.length},ch=${semChaves47}`, opcodes: passos47.length, passosVm: ser47.length, erro: (errs47[0] && errs47[0].mensagem) || (errsRt47[0] && errsRt47[0].mensagem) || '' });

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
            estado.aprovados = aprovados;
            estado.totalExtras = totalExtras;
            return true;
        }
        static destruir() { return true; }
    }

    return JusGovMarcaPipelineAutotestesLote3;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'pipeline_autotestes_lote3';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/pipeline-autotestes-lote3.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
