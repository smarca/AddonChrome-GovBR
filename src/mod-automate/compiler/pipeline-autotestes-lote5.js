/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/pipeline-autotestes-lote5.js
- Hash: 258bb982b0902c73bacd11da3ce9b1c1
- Sign: f90906442eda5816e839a3f33d6d20942efb5f1fd26415938074f733131aed86
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/pipeline-autotestes-lote5.js
 * - Classe Exportada: JusGovMarcaPipelineAutotestesLote5 (self.JusGovMarcaPipelineAutotestesLote5)
 * - Responsabilidade: Suíte de Autotestes do Pipeline (Lote 5/6): NULL_OBJECT 100%, Observer sidepanel, Call Graph AST, Sigilos, Grade DRY e Operadores (#74..#92).
 * - Referências: ENG-00 (<= 500 L), ROOT-22, ROOT-38, ADR-036, ADR-242.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaPipelineAutotestesLote5 = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function resolverGlobal(nome) {
        if (typeof self !== 'undefined' && self[nome]) return self[nome];
        if (typeof window !== 'undefined' && window[nome]) return window[nome];
        return null;
    }

    class JusGovMarcaPipelineAutotestesLote5 {
        static get NULL_OBJECT() { return Object.freeze({ executar: async () => true, destruir: () => true }); }
        static async executar(pipeline, estado) {
            const resultados = estado.resultados, modsAt = estado.modsAt;
            let aprovados = estado.aprovados, totalExtras = estado.totalExtras;
            const AudCls55 = resolverGlobal('JusGovMarcaAuditorParserProfundo');
            /* Auto-Teste #74 (ADR-100 / ROOT-22): Conformidade Safe-Delete (`NULL_OBJECT`) nos Módulos Core do Compilador e Runtime */
            {
                totalExtras++;
                const classesNull = [
                    'JusGovMarcaLexer', 'JusGovMarcaParser', 'JusGovMarcaSemantico', 'JusGovMarcaTipos',
                    'JusGovMarcaOtimizador', 'JusGovMarcaIrAstNormalizada', 'JusGovMarcaAnalisadorCfgSsa',
                    'JusGovMarcaInterpretadorAst', 'JusGovMarcaPonteWitWebIdl',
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
                    'JusGovMarcaInterpretadorAst', 'JusGovMarcaPonteWitWebIdl',
                    'JusGovMarcaAuditorParserProfundo', 'JusGovMarcaStdlibCryptoAmbiente', 'JusGovMarcaStdlibCryptoNativo', 'JusGovMarcaMatrizEngine', 'JusGovMarcaStdlibAjudaIntrospeccao', 'JusGovMarcaPipeline', 'JusGovMarcaExtratorAutomatos',
                    'JusGovJsTsAvaliador', 'JusGovMarcaDiffPatcher', 'JusGovMarcaFfiBindings',
                    'JusGovMarcaLinkerLoader', 'JusGovMarcaNormalizadorSintaxe', 
                      'JusGovMarcaStatechart',
                    'JusGovCoordenadorMestreEscravo', 'JusGovAutomateResiliencia', 'JusGovAutomateObservabilidade',
                    'JusGovObservadorObjetosReativo',  'JusGovMarcaParadigmas',
                    'JusGovAutomateReplayDebugger', 'JusGovAutomateSelfHealing', 'JusGovWebDomModerno',
                    'JusGovWebResilientActions', 'JusGovAutomateBarramentoObserver', 'JusGovAutomateMonitorGlobal',
                    'JusGovLibCalendarioFeriados', 'JusGovLibValorExtenso', 'JusGovGeradorSpecIa', 'JusGovAutomateSupervisor',
                    'JusGovUiInjector', 'JusGovStorageDbBridge', 'JusGovPonteWitContexto', 'JusGovAutomateScheduler',
                    'JusGovHalFrameRouterSw', 'JusGovHalTabRouterSw'
                ];
                const pres76 = todosMods76.filter((nm) => typeof resolverGlobal(nm) === 'function');
                const falt76 = pres76.filter((nm) => { const c = resolverGlobal(nm); return !(c && c.NULL_OBJECT && typeof c.NULL_OBJECT === 'object'); });
                const ok76 = Boolean(pres76.length >= 12 && falt76.length === 0);
                if (ok76) aprovados++;
                resultados.push({ nome: 'ROOT-22/ROOT-28: 100% NULL_OBJECT em Todos os Módulos Carregados (Compilador + Runtime)', ok: ok76, esperado: `${pres76.length}/${pres76.length} NULL_OBJECT`, obtido: ok76 ? `${pres76.length}/${pres76.length} (100%)` : `faltando: ${falt76.join(', ')}`, opcodes: pres76.length, passosVm: pres76.length, erro: '' });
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
                const StCls80 = (resolverGlobal('JusGovOptionsAutomate') || resolverGlobal('JusGovAutomateStudio'));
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
            /* Auto-Teste #81 (ADR-102 / UX-87): Inspetor de Variáveis - Botão Agrupar (agrupado=true/false) + Locais recolhido por padrão e demais expandidos */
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
                const StCls85 = (resolverGlobal('JusGovOptionsAutomate') || resolverGlobal('JusGovAutomateStudio'));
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
                const StCls90 = (resolverGlobal('JusGovOptionsAutomate') || resolverGlobal('JusGovAutomateStudio'));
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
                const StCls92 = (resolverGlobal('JusGovOptionsAutomate') || resolverGlobal('JusGovAutomateStudio'));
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
            estado.aprovados = aprovados;
            estado.totalExtras = totalExtras;
            return true;
        }
        static destruir() { return true; }
    }

    return JusGovMarcaPipelineAutotestesLote5;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'pipeline_autotestes_lote5';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/pipeline-autotestes-lote5.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
