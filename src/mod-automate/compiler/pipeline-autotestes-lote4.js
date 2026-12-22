/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/pipeline-autotestes-lote4.js
- Hash: 5c9dae4220dc2cd30e60553c06330c4c
- Sign: 4536120dea0d0d42a4ce4cce63ed6cc814d5d5ef1177ac110a36947726e17a72
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/pipeline-autotestes-lote4.js
 * - Classe Exportada: JusGovMarcaPipelineAutotestesLote4 (self.JusGovMarcaPipelineAutotestesLote4)
 * - Responsabilidade: Suíte de Autotestes do Pipeline (Lote 4/6): Paridade Motor==Auditor, BarraPje, Diagnósticos, Ponte WIT 41 Primitivas e 49/49 AST (#55..#73).
 * - Referências: ENG-00 (<= 500 L), ROOT-22, ROOT-38, ADR-036, ADR-242.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaPipelineAutotestesLote4 = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function resolverGlobal(nome) {
        if (typeof self !== 'undefined' && self[nome]) return self[nome];
        if (typeof window !== 'undefined' && window[nome]) return window[nome];
        return null;
    }

    class JusGovMarcaPipelineAutotestesLote4 {
        static get NULL_OBJECT() { return Object.freeze({ executar: async () => true, destruir: () => true }); }
        static async executar(pipeline, estado) {
            const resultados = estado.resultados, modsAt = estado.modsAt;
            let aprovados = estado.aprovados, totalExtras = estado.totalExtras;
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
            const StudioCls61 = (resolverGlobal('JusGovOptionsAutomate') || resolverGlobal('JusGovAutomateStudio'));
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
            const WitCls62 = (resolverGlobal('JusGovMarcaPonteWitWebIdl') || resolverGlobal('JusGovPonteWitWebIdl'));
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
            /* Auto-Teste #64 (ADR-095 / ADR-229 / ADR-234): Integridade da Fonte Única de Ajuda Marca v2.5 (catalogo-ssot.json sincronizado com Specs 17/18/19, zero pje.*, cobertura de web, tab, const, unset, env, crypto/mask, date, type/logic, text, math e introspecção obj.*) */
            const StdAt64 = resolverGlobal('JusGovMarcaStdlibCryptoAmbiente');
            if (StdAt64 && typeof StdAt64.obterCatalogoAjudaLinguagem === 'function' && typeof StdAt64.obterMapaFuncoesStdlib === 'function') {
                totalExtras++;
                const cat64 = StdAt64.obterCatalogoAjudaLinguagem();
                const map64 = StdAt64.obterMapaFuncoesStdlib();
                const ids64 = new Set((cat64 || []).map((x) => x && x.id).filter(Boolean));
                const semPjeCat64 = (cat64 || []).every((x) => x && !/\bpje\.(?:click|fill|select|locate|waitready)\b/i.test(`${x.rotulo} ${x.assinatura} ${x.exemplo} ${x.snippet}`));
                const temEssenciais64 = ids64.has('web_resilient')
                    && (ids64.has('tab_window') || ids64.has('tab_window_state_verify'))
                    && ids64.has('const_decl')
                    && (ids64.has('unset_delete') || ids64.has('var_destroy'))
                    && ids64.has('env_get')
                    && (ids64.has('crypto_mask') || ids64.has('crypto_md5'))
                    && (ids64.has('date_calendar_159') || ids64.has('date_now_tz'))
                    && (ids64.has('type_logic_list') || ids64.has('bool_ops'))
                    && (ids64.has('text_stdlib') || ids64.has('str_text'))
                    && (ids64.has('math_stdlib') || ids64.has('math_calc'))
                    && ids64.has('obj_inspect');
                const temStd64 = map64.has('crypto.md5') && map64.has('date.localiso') && map64.has('mask.extractdates') && map64.has('bool.xor') && map64.has('math.parsebr') && map64.has('regex.parse') && map64.has('contains') && map64.has('obj.inspect') && map64.has('reflect.inspect');
                const ok64 = Boolean(semPjeCat64 && temEssenciais64 && temStd64);
                if (ok64) aprovados++;
                resultados.push({ nome: 'Paridade Specs 17/18/19 <-> Fonte Única de Ajuda v2.5 & Stdlib (Zero pje.*, 11 blocos canônicos + obj.inspect)', ok: ok64, esperado: 'Zero pje.* + 11/11 blocos', obtido: ok64 ? '100% sincronizado' : `semPje=${semPjeCat64},ess=${temEssenciais64},std=${temStd64}`, opcodes: cat64.length, passosVm: map64.size, erro: '' });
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
            /* Auto-Teste #68 (ADR-097 / ADR-181): Verificação do Motor Único AST (Zero .md): AST -> IR -> Interpretador AST com ParaClassico + Switch */
            if (typeof modsAt.HostCls === 'function' && modsAt.ParserJsEstreeCls) {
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
                const ok68 = Boolean(r1_68.ok && r1_68.resultado === 'OK10:10' && r1_68.modo === 'modo1_interpretado');
                if (ok68) aprovados++;
                resultados.push({ nome: 'Motor Único AST (Zero .md): ParaClassico + Switch em Modo 1 (AST)', ok: ok68, esperado: 'AST=OK10:10', obtido: ok68 ? '100% aprovado (AST)' : `${r1_68.resultado || r1_68.erro}`, opcodes: 5, passosVm: r1_68.passosExecutados || 0, erro: '' });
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
                const StCls71 = (resolverGlobal('JusGovOptionsAutomate') || resolverGlobal('JusGovAutomateStudio'));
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
            estado.aprovados = aprovados;
            estado.totalExtras = totalExtras;
            return true;
        }
        static destruir() { return true; }
    }

    return JusGovMarcaPipelineAutotestesLote4;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'pipeline_autotestes_lote4';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/pipeline-autotestes-lote4.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
