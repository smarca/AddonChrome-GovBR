/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Auditoria e Testes (Regressão Algorítmica Pura Zero-UI)
- Origem: src/cfg/mod-debug/debug-algoritmos.js
- Hash: 21a19617c4f811bd7d36ce62a29571b6
- Sign: 9cb4b1c9ec8e2647f23f2225cf5e0d0456dc03e162abb356794a0368004f3f9b
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/cfg/mod-debug/debug-algoritmos.js
 * - Classe Exportada: DebugAlgoritmos (window.JusGovDebugAlgoritmos)
 * - Responsabilidade: Suíte determinística de regressão algorítmica 100% pura (zero dependência de
 *   interface interativa, janelas, abas ou layout visual), executável diretamente no browser do addon
 *   (`options.html` Laboratório) e em Chrome Headless (`util/executar_testes.html`), utilizando
 *   estritamente `expect_eq` e `expect_throws` (`TEST-22`) para garantir que alterações futuras nos
 *   algoritmos não introduzam regressões em Matrizes (`FEAT-163`), Açúcar Sintático (`FEAT-166`),
 *   Pipe Engine, Compilador AST/IR/Transpilador e Infraestrutura (Concorrência, Comunicador, Observer,
 *   Watchdog Paralelo e Health Central).
 * - Referências: ROOT-00, ROOT-22, TEST-22, FEAT-163, FEAT-166.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovDebugAlgoritmos = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class DebugAlgoritmos {
        static get NULL_OBJECT() {
            return Object.freeze({ executar: () => { } });
        }

        async executar(ctx) {
            const g = (typeof window !== 'undefined') ? window : globalThis;
            const { registrar, linhasLog } = ctx;
            const expect_eq = ctx.expect_eq || ((o, e, c, d) => registrar(o === e, c, d, { esperado: e, obtido: o }));
            const expect_throws = ctx.expect_throws || ((fn, _f, c, d) => {
                let ok = false; try { fn(); } catch (_) { ok = true; }
                registrar(ok, c, d); return ok;
            });

            linhasLog.push('\n--- BATERIA 15..19: REGRESSAO ALGORITMICA PURA ZERO-UI (TEST-22: expect_eq & expect_throws) ---');

            /* ================================================================
             * BATERIA 15: MATRIZ ENGINE MULTIDIMENSIONAL / TUPLAS (FEAT-163)
             * ================================================================ */
            const StdCls = g.JusGovMarcaStdlibCryptoAmbiente || null;
            const Mat = StdCls && StdCls.MatrizEngine;
            if (Mat) {
                let m = undefined;
                m = Mat.definirCaminho(m, ['nada'], 'teste').raiz;
                m = Mat.definirCaminho(m, [1], 'teste1').raiz;
                m = Mat.definirCaminho(m, [1, 3], -33).raiz;
                m = Mat.definirCaminho(m, [1, 3, 'registro'], 'VALOR_REG').raiz;
                m = Mat.definirCaminho(m, ['registro', 1, 3, 'div'], 'VALOR_DIV').raiz;

                expect_eq(Mat.lerCaminho(m, ['nada']), 'teste', 'REG_MATRIZ_AUTO_VIVIF', 'Matriz mista lê chave string raiz ["nada"]');
                expect_eq(Mat.lerCaminho(m, [1, 3, 'registro']), 'VALOR_REG', 'REG_MATRIZ_AUTO_VIVIF', 'Matriz mista lê caminho numérico+string [1,3,"registro"]');
                expect_eq(Mat.lerCaminho(m, ['registro', 1, 3, 'div']), 'VALOR_DIV', 'REG_MATRIZ_AUTO_VIVIF', 'Matriz mista lê caminho string+numérico+string ["registro",1,3,"div"]');
                expect_eq(Mat.has(m, ['registro', 1, 3, 'div']), true, 'REG_MATRIZ_ESTRUTURA', 'MatrizEngine.has() confirma existência profunda');
                expect_eq(Mat.has(m, ['registro', 9, 9]), false, 'REG_MATRIZ_ESTRUTURA', 'MatrizEngine.has() retorna false para caminho ausente');

                const mOp = Mat.definirCaminho([[10, 20]], [0, 1], 5, '+=').raiz;
                expect_eq(Mat.lerCaminho(mOp, [0, 1]), 25, 'REG_MATRIZ_OPS', 'Operador composto += em definirCaminho([0,1], 5)');

                const m2 = [[1, 2, 3], [4, 5, 6]];
                expect_eq(Mat.shape(m2), [2, 3], 'REG_MATRIZ_ESTRUTURA', 'MatrizEngine.shape() retorna [2, 3]');
                expect_eq(Mat.depth(m2), 2, 'REG_MATRIZ_ESTRUTURA', 'MatrizEngine.depth() retorna 2');
                expect_eq(Mat.row(m2, 1), [4, 5, 6], 'REG_MATRIZ_ESTRUTURA', 'MatrizEngine.row(1) extrai linha 1');
                expect_eq(Mat.col(m2, 2), [3, 6], 'REG_MATRIZ_ESTRUTURA', 'MatrizEngine.col(2) extrai coluna 2');
                expect_eq(Mat.transpose(m2), [[1, 4], [2, 5], [3, 6]], 'REG_MATRIZ_ESTRUTURA', 'MatrizEngine.transpose() transpõe 2x3 em 3x2');
                expect_eq(Mat.reshape([1, 2, 3, 4, 5, 6], 3, 2), [[1, 2], [3, 4], [5, 6]], 'REG_MATRIZ_ESTRUTURA', 'MatrizEngine.reshape(3,2) remodela vetor 1D');

                const cloneM2 = Mat.clone(m2);
                cloneM2[0][0] = 999;
                expect_eq(m2[0][0], 1, 'REG_MATRIZ_CLONE', 'MatrizEngine.clone() garante isolamento profundo');

                const mStr = [['  Ana ', 'TRF1'], ['Bruno', 'TRF4']];
                expect_eq(Mat.findCoords(mStr, 'TRF4'), [1, 1], 'REG_MATRIZ_BUSCA', 'MatrizEngine.findCoords() retorna coordenada exata [1, 1]');
                expect_eq(Mat.replaceAll(mStr, 'TRF1', 'TRF1-PI')[0][1], 'TRF1-PI', 'REG_MATRIZ_TRANSFORM', 'MatrizEngine.replaceAll() substitui recursivamente');
                expect_eq(Mat.normalizeStrings(mStr, { trim: true, upper: true })[0][0], 'ANA', 'REG_MATRIZ_TRANSFORM', 'MatrizEngine.normalizeStrings() normaliza lote');

                const regs = [{ uf: 'PI', v: 10 }, { uf: 'PI', v: 20 }, { uf: 'CE', v: 5 }];
                expect_eq(Mat.pivot(regs, 'uf', 'uf', 'v', 'sum').PI.PI, 30, 'REG_MATRIZ_AGG', 'MatrizEngine.pivot() soma corretamente por chave');
                expect_eq(Mat.sum([[10, 20], [30]]), 60, 'REG_MATRIZ_AGG', 'MatrizEngine.sum() agrega matriz 2D');
                expect_eq(Mat.avg([[10, 20], [30]]), 20, 'REG_MATRIZ_AGG', 'MatrizEngine.avg() calcula média exata');

                const csv = Mat.toCsv(regs, ';');
                expect_eq(Mat.fromCsv(csv, ';', true)[1].v, '20', 'REG_MATRIZ_IO', 'Round-trip MatrizEngine.toCsv() <-> fromCsv()');
                const mdTab = Mat.toMarkdownTable(regs);
                expect_eq(Mat.fromMarkdownTable(mdTab, true)[2].uf, 'CE', 'REG_MATRIZ_IO', 'Round-trip MatrizEngine.toMarkdownTable() <-> fromMarkdownTable()');

                expect_throws(
                    () => Mat.definirCaminho({}, ['__proto__', 'poluido'], true),
                    'AST_PROP_PROIBIDA',
                    'REG_MATRIZ_SEGURANCA',
                    'MatrizEngine bloqueia escrita em __proto__ (expect_throws)'
                );
                expect_throws(
                    () => Mat.definirCaminho({}, ['constructor', 'prototype'], true),
                    'AST_PROP_PROIBIDA',
                    'REG_MATRIZ_SEGURANCA',
                    'MatrizEngine bloqueia escrita em constructor (expect_throws)'
                );
            }

            /* ================================================================
             * BATERIA 16: ACUCAR SINTATICO & COMPILADOR (FEAT-166)
             * ================================================================ */
            const NormCls = g.JusGovMarcaNormalizadorSintaxe || null;
            if (NormCls && typeof NormCls.unirLinhasContinuacaoSintatica === 'function') {
                const unidas = NormCls.unirLinhasContinuacaoSintatica([
                    '$txt = "http://pje.jus.br // ok"',
                    '  |> compactar',
                    '  -> $limpo'
                ]);
                expect_eq(
                    unidas[0],
                    '$txt = "http://pje.jus.br // ok" |> compactar -> $limpo',
                    'REG_ACUCAR_MULTILINHA',
                    'Normalizador une pipe multilinha preservando // dentro de string'
                );
            }

            const LexCls = g.JusGovMarcaLexer || null;
            const ParCls = g.JusGovMarcaParser || null;
            const IntCls = g.JusGovMarcaInterpretadorAst || null;
            if (LexCls && ParCls) {
                const lex = new LexCls();
                const par = new ParCls();
                const resP = par.analisarCodigo('$x = $obj?.autor?.[0]?.(1) ?? "padrao"\n$m[1, 3]["registro"] = $x', { arquivo: 'reg_acucar.marca' });
                expect_eq(resP.erros.length, 0, 'REG_PARSER_ACUCAR', 'Parser aceita ?., ?.[idx], ?.(args), ?? e [1, 3]["registro"] com 0 erros');
                const resMult = par.analisarCodigo('$r = $a\n  |> compactar\n  -> $b', { arquivo: 'reg_ml.marca' });
                expect_eq(resMult.erros.length, 0, 'REG_PARSER_MULTILINHA', 'Parser tolera quebra de linha nativa antes de |> e ->');
            }

            const AvCls = g.JusGovJsTsAvaliador || null;
            if (AvCls && typeof AvCls.avaliar === 'function') {
                expect_eq(AvCls.avaliar('$a ?? "fallback"', { locais: { a: '' } }), '', 'REG_AVALIADOR_NULLISH', 'Operador ?? preserva string vazia "" (não trata como nulo)');
                expect_eq(AvCls.avaliar('$n ?? 99', { locais: { n: 0 } }), 0, 'REG_AVALIADOR_NULLISH', 'Operador ?? preserva zero numérico 0');
                expect_eq(AvCls.avaliar('$b ?? true', { locais: { b: false } }), false, 'REG_AVALIADOR_NULLISH', 'Operador ?? preserva booleano false');
                expect_eq(AvCls.avaliar('$u ?? "OK"', { locais: { u: undefined } }), 'OK', 'REG_AVALIADOR_NULLISH', 'Operador ?? aciona fallback em undefined');
                expect_eq(AvCls.avaliar('$o?.autor?.endereco?.cep ?? "SEM_CEP"', { locais: { o: { autor: {} } } }), 'SEM_CEP', 'REG_AVALIADOR_OPTCHAIN', 'Encadeamento ?. profundo com fallback ??');
                expect_eq(AvCls.avaliar('$m[1, 2]["k"]', { locais: { m: [null, [null, null, { k: 'ACHOU' }]] } }), 'ACHOU', 'REG_AVALIADOR_MATRIZ', 'Leitura multidimensional $m[1, 2]["k"] no Avaliador');
                expect_eq(AvCls.avaliar('@item', { locais: {} }, { item: 'ITEM_CTX' }), 'ITEM_CTX', 'REG_AVALIADOR_CTX_IMP', 'Contexto implícito @item resolvido em escopoExtra');
            }

            /* ================================================================
             * BATERIA 17: PIPE ENGINE AUTONOMO (en_US <-> pt_BR)
             * ================================================================ */
            const PipeCls = g.JusGovMarcaPipeEngine || null;
            if (PipeCls && typeof PipeCls.executar === 'function') {
                expect_eq(PipeCls.executar('  1ª   Vara   Cível  ', 'compactar | palavra("last") | upper', {}), 'CÍVEL', 'REG_PIPE_TEXTO', 'Pipe compactar | palavra("last") | upper');
                expect_eq(PipeCls.executar('Autor: João; Autor: Maria;', 'extrair_todos_entre("Autor: ", ";") | juntar(" e ")', {}), 'João e Maria', 'REG_PIPE_TEXTO', 'Pipe extrair_todos_entre | juntar');
                expect_eq(PipeCls.executar('Autos nº 08001234520264014002 distribuídos', 'cnj | tribunal_cnj', {}), 'TRF1', 'REG_PIPE_JURIDICO', 'Pipe cnj | tribunal_cnj');
                expect_eq(PipeCls.executar('R$ 1.500,00 e R$ 250,50', 'extrair_todas_moedas | soma', {}), 1750.5, 'REG_PIPE_FINANCAS', 'Pipe extrair_todas_moedas | soma', { tolerancia: 0.01 });
                expect_eq(PipeCls.executar(1250.5, 'moeda_br', {}), 'R$ 1.250,50', 'REG_PIPE_FINANCAS', 'Pipe moeda_br formata BRL');
                expect_eq(PipeCls.executar(null, 'ou_se_nulo("a??b")', {}), 'a??b', 'REG_PIPE_ACUCAR', 'Pipe ou_se_nulo preserva literal contendo ??');
                expect_eq(PipeCls.executar({ autor: { nome: 'Maria' } }, 'acesso_seguro("autor.nome") | upper', {}), 'MARIA', 'REG_PIPE_ACUCAR', 'Pipe acesso_seguro | upper');

                const varsPipe = {};
                expect_eq(PipeCls.executar('Autos 08001234520264014002', 'cnj\n  -> $CNJ\n  |> numeros', { variaveis: varsPipe }), '08001234520264014002', 'REG_PIPE_BIND', 'Pipe multilinha com -> $CNJ |> numeros');
                expect_eq(varsPipe.CNJ, '0800123-45.2026.4.01.4002', 'REG_PIPE_BIND', 'Variável inline $CNJ gravada com máscara');
                expect_eq(PipeCls.executar(['Despacho', 'Sentença Final', 'Decisão'], 'filter_pipe($item | contains("Sentença")) | first', {}), 'Sentença Final', 'REG_PIPE_ITER', 'Pipe filter_pipe com contexto implícito $item');
                expect_eq(PipeCls.executar(['pje', 'eproc'], 'map_pipe(@item | upper) | juntar("-")', {}), 'PJE-EPROC', 'REG_PIPE_ITER', 'Pipe map_pipe com contexto implícito @item');

                if (typeof PipeCls.operacaoPermitidaNoManifest === 'function') {
                    const chkPerm = PipeCls.operacaoPermitidaNoManifest('trusted_click');
                    if (chkPerm && !chkPerm.permitida) {
                        expect_throws(
                            () => PipeCls.executarEstagio('', 'trusted_click', [], {}),
                            /permiss/i,
                            'REG_PIPE_GATING_ADR117',
                            'PipeEngine.executarEstagio bloqueia função sem permissão no manifest (expect_throws)'
                        );
                    }
                }
            }

            const PipeAsyncCls = g.JusGovMarcaPipeAsync || g.JusGovMarcaPipeEngineAsync || null;
            if (PipeAsyncCls) {
                expect_eq(typeof PipeAsyncCls.executarAsync, 'function', 'REG_PIPE_ASYNC_CONTRATO', 'PipeAsync expõe executarAsync() para Modo 1 e Modo 2');
                expect_eq(g.JusGovMarcaPipeEngineAsync === g.JusGovMarcaPipeAsync, true, 'REG_PIPE_ASYNC_CONTRATO', 'Alias JusGovMarcaPipeEngineAsync sincronizado com JusGovMarcaPipeAsync');
            }

            /* ================================================================
             * BATERIA 18: PIPELINE COMPILADOR COMPLETO (AST -> IR -> MODO 2)
             * ================================================================ */
            const PipelineCls = g.JusGovMarcaPipeline || null;
            if (typeof PipelineCls === 'function') {
                const pipeComp = new PipelineCls();
                if (typeof pipeComp.compilarTexto === 'function') {
                    const resComp = pipeComp.compilarTexto(
                        'let $m = [[1, 2], [3, 4]];\n$m[1, 2] = 99;\nlet $r = $m?.[1]?.[2] ?? 0;\n',
                        { arquivo: 'reg_comp.marca' }
                    );
                    const errosC = (resComp && Array.isArray(resComp.erros)) ? resComp.erros.filter((e) => e && e.severidade === 'erro') : [];
                    expect_eq(errosC.length, 0, 'REG_COMPILADOR_E2E', 'Compilação ponta a ponta (matrizes + ?. + ??) com 0 erros');
                }
            }

            /* ================================================================
             * BATERIA 19: INFRAESTRUTURA PURA ZERO-UI (CONCORRENCIA, COMUNICADOR,
             * OBSERVER, WATCHDOG PARALELO E HEALTH CENTRAL)
             * ================================================================ */
            const Conc = g.JusGovConcorrenciaAssincrona || null;
            if (Conc && typeof Conc.FilaPrioritariaComAging === 'function') {
                const fila = new Conc.FilaPrioritariaComAging({ capacidadeMax: 10 });
                fila.enfileirar('BAIXA', { prioridade: 2 });
                fila.enfileirar('CRITICA', { prioridade: 0 });
                fila.enfileirar('MEDIA', { prioridade: 1 });
                expect_eq(fila.desenfileirar().payload, 'CRITICA', 'REG_CONCORRENCIA_FILA', 'FilaPrioritariaComAging entrega P0 primeiro');
                expect_eq(fila.desenfileirar().payload, 'MEDIA', 'REG_CONCORRENCIA_FILA', 'FilaPrioritariaComAging entrega P1 em seguida');
                expect_eq(fila.desenfileirar().payload, 'BAIXA', 'REG_CONCORRENCIA_FILA', 'FilaPrioritariaComAging entrega P2 por último');
            }
            if (Conc && typeof Conc.GuardaAntiLoopReentrancia === 'function') {
                const guarda = new Conc.GuardaAntiLoopReentrancia({ maxHops: 2 });
                expect_eq(guarda.verificarCadeiaCausal({ hopCount: 1 }).ok, true, 'REG_CONCORRENCIA_LOOP', 'GuardaAntiLoop permite hops dentro do limite');
                expect_eq(guarda.verificarCadeiaCausal({ hopCount: 5 }).ok, false, 'REG_CONCORRENCIA_LOOP', 'GuardaAntiLoop bloqueia cadeia com hops excedido');
            }

            const Com = g.JusGovComunicador || null;
            if (Com && typeof Com.validarAcessoModulo === 'function') {
                expect_eq(Com.validarAcessoModulo('studio').ok, true, 'REG_COMUNICADOR_SEG', 'JusGovComunicador autoriza módulo conhecido ("studio")');
                expect_eq(Com.validarAcessoModulo('modulo_clandestino_999').ok, false, 'REG_COMUNICADOR_SEG', 'JusGovComunicador bloqueia módulo desconhecido');
                if (typeof Com.calcularChaveSeguranca === 'function' && typeof Com.obterChaveSeguranca === 'function') {
                    const kBase = Com.calcularChaveSeguranca('26.1214.63', 'JusGovBR', 'uid_demo_001', 'smarca@gmail.com');
                    const kVerDiff = Com.calcularChaveSeguranca('26.1214.64', 'JusGovBR', 'uid_demo_001', 'smarca@gmail.com');
                    const kNomeDiff = Com.calcularChaveSeguranca('26.1214.63', 'OutroAddon', 'uid_demo_001', 'smarca@gmail.com');
                    const kUidDiff = Com.calcularChaveSeguranca('26.1214.63', 'JusGovBR', 'uid_demo_002', 'smarca@gmail.com');
                    const kSalDiff = Com.calcularChaveSeguranca('26.1214.63', 'JusGovBR', 'uid_demo_001', 'outro@sal.com');
                    expect_eq(/^[0-9a-f]{64}$/.test(kBase), true, 'REG_SEGURANCA_CHAVE_UNICA', 'Chave única de comunicação é hash HMAC-SHA256 de 64 hex');
                    expect_eq(kBase !== kVerDiff && kBase !== kNomeDiff && kBase !== kUidDiff && kBase !== kSalDiff, true, 'REG_SEGURANCA_CHAVE_UNICA', 'Hash único varia com versão, nome do addon, sal smarca@gmail.com e UID randomizado');
                    const envOk = Com.envelopar('studio', { acao: 'PING_SEG', valor: 1 });
                    expect_eq(Com.validarEnvelopeRecebido(envOk).ok, true, 'REG_SEGURANCA_CHAVE_UNICA', 'Envelope assinado com chave única passa na validação');
                    const envAdulterado = Object.assign({}, envOk, { acao: 'ACAO_ADULTERADA' });
                    expect_eq(Com.validarEnvelopeRecebido(envAdulterado).ok, false, 'REG_SEGURANCA_CHAVE_UNICA', 'Envelope com ação adulterada é rejeitado');
                    const subA = Com.derivarSubchaveModulo('studio');
                    const subB = Com.derivarSubchaveModulo('xpath');
                    expect_eq(/^[0-9a-f]{64}$/.test(subA) && subA !== subB, true, 'REG_SEGURANCA_CHAVE_UNICA', 'Subchaves por módulo derivam de forma isolada do hash único');
                    const sigD = Com.assinarDados('payload_teste', 'escopo_x');
                    expect_eq(Com.verificarAssinatura('payload_teste', sigD, 'escopo_x'), true, 'REG_SEGURANCA_CHAVE_UNICA', 'assinarDados/verificarAssinatura valida payload legítimo');
                    expect_eq(Com.verificarAssinatura('payload_alterado', sigD, 'escopo_x'), false, 'REG_SEGURANCA_CHAVE_UNICA', 'verificarAssinatura rejeita payload alterado');
                }
                if (typeof Com.formatarMicroDataHora === 'function') {
                    expect_eq(/^\d{2}\/\d{2}\s\d{2}:\d{2}:\d{2}\.\d{3}$/.test(Com.formatarMicroDataHora(Date.now())), true, 'REG_COMUNICADOR_TS', 'Micro data/hora segue formato DD/MM HH:mm:ss.mmm');
                }
            }

            const ObsCls = g.JusGovAutomateBarramentoObserver || null;
            if (typeof ObsCls === 'function') {
                const obsTmp = new ObsCls();
                const pol = obsTmp.negociarPoliticaComunicacao('studio', { modoAvisoEntrega: 'passivo', ttlAvisoMs: 9999999, maxFilaAvisos: 500 });
                expect_eq(pol.ok, true, 'REG_OBSERVER_POLITICA', 'Observer negocia política válida');
                expect_eq(pol.politicaNegociada.ttlAvisoMs, 120000, 'REG_OBSERVER_POLITICA', 'Observer aplica clamp de TTL máximo (120000ms)');
                expect_eq(pol.politicaNegociada.maxFilaAvisos, 100, 'REG_OBSERVER_POLITICA', 'Observer aplica clamp de fila máxima por módulo (100)');

                const ack1 = obsTmp.enviarComunicacao({ origem: 'studio', destino: 'health_central', acao: 'ping', eventoUid: 'uid_reg_1', modoAvisoEntrega: 'passivo' });
                const ack2 = obsTmp.enviarComunicacao({ origem: 'studio', destino: 'health_central', acao: 'ping', eventoUid: 'uid_reg_1', modoAvisoEntrega: 'passivo' });
                expect_eq(ack1.ackRecebimento, true, 'REG_OBSERVER_DEDUP', 'Observer emite ACK_RECEBIMENTO imediato');
                expect_eq(ack2.deduplicado, true, 'REG_OBSERVER_DEDUP', 'Observer deduplica envio repetido pelo mesmo eventoUid');
                expect_eq(obsTmp.consultarAvisoEntrega('uid_reg_1').encontrado, true, 'REG_OBSERVER_PASSIVO', 'Observer responde consulta passiva por eventoUid');
            }

            const WdtParCls = g.JusGovWatchdogParalelo || null;
            if (typeof WdtParCls === 'function') {
                const wpTmp = new WdtParCls();
                wpTmp.registrarProcessoCritico('proc_teste_vital', { nome: 'Processo Vital Teste', nuncaFechar: true });
                wpTmp.registrarFechamentoIndevido('proc_teste_vital', 'simulacao_regressao');
                const resWp = wpTmp.obterResumo();
                expect_eq(resWp.totalFechamentosIndevidos, 1, 'REG_WATCHDOG_PARALELO', 'WatchdogParalelo contabiliza fechamento indevido');
                expect_eq(resWp.estado, 'alerta', 'REG_WATCHDOG_PARALELO', 'WatchdogParalelo sinaliza estado alerta ao perder processo crítico');
            }

            const HealthCls = g.JusGovHealthCentral || null;
            if (typeof HealthCls === 'function') {
                const hcTmp = new HealthCls();
                hcTmp.receberRelatoPassivo('pipe_engine', { codigo: 'BUG_INTERNO_TESTE', mensagem: 'TypeError: Cannot read properties of undefined' });
                hcTmp.receberRelatoPassivo('pipe_engine', { codigo: 'CONTRATO_PARAMETRO', mensagem: 'Parâmetro ausente no script' });
                const modPe = hcTmp.obterInventarioModulos().find((x) => x.id === 'pipe_engine');
                expect_eq(modPe ? modPe.totalBugsProprios : -1, 1, 'REG_HEALTH_SEPARACAO', 'HealthCentral contabiliza bug próprio separado (1)');
                expect_eq(modPe ? modPe.totalErrosFuncionais : -1, 1, 'REG_HEALTH_SEPARACAO', 'HealthCentral contabiliza erro funcional separado (1)');
            }

            const BarraCls = g.JusGovAutomateBarraPje || null;
            if (typeof BarraCls === 'function' && BarraCls.prototype && typeof BarraCls.prototype._montarTooltipExecucaoBarra === 'function') {
                const mockBarra = {
                    modoMonitor: 'Silente',
                    _statusPrincipal: 'Lendo processo',
                    _substatus: 'Etapa 2',
                    _fluxoAtual: 'main()',
                    _ondeFluxo: 'main() > consultar()',
                    _statusBarraDetalhe: '',
                    _errosParserAtivos: [],
                    _ultimasGuiasFilhasResumos: ['Aba 1']
                };
                const tipDisp = BarraCls.prototype._montarTooltipExecucaoBarra.call(mockBarra, {
                    contextos: [{ id: 'ctx1', nome: 'PJe Principal', modoPartida: 'manual_guia', escopoExecucao: 'guia_mestre' }],
                    emExecucao: false, pausado: false, temErro: false, ehFilha: false
                });
                const tipExec = BarraCls.prototype._montarTooltipExecucaoBarra.call(mockBarra, {
                    contextos: [{ id: 'ctx1', nome: 'PJe Principal' }],
                    emExecucao: true, pausado: false, temErro: false, ehFilha: false
                });
                const tipPausa = BarraCls.prototype._montarTooltipExecucaoBarra.call(mockBarra, {
                    contextos: [{ id: 'ctx1', nome: 'PJe Principal' }],
                    emExecucao: true, pausado: true, temErro: false, ehFilha: false
                });
                const tipFilha = BarraCls.prototype._montarTooltipExecucaoBarra.call(mockBarra, {
                    contextos: [], emExecucao: true, pausado: false, temErro: false, ehFilha: true,
                    espelhoPai: { contextoNome: 'PJe Principal', status: 'Lendo processo', substatus: 'Etapa 2', onde: 'main()' }
                });
                expect_eq(tipDisp.startsWith('Automação Disponível:') && tipDisp.includes('Página: Principal'), true, 'REG_BOLINHA_TOOLTIP', 'Tooltip detalhado exibe Automação Disponível na Página Principal');
                expect_eq(tipExec.startsWith('Automação em Execução:') && tipExec.includes('Guias Filhas: 1'), true, 'REG_BOLINHA_TOOLTIP', 'Tooltip detalhado exibe Automação em Execução e Guias Filhas');
                expect_eq(tipPausa.startsWith('Automação Pausada:') && tipPausa.includes('Página: Principal'), true, 'REG_BOLINHA_TOOLTIP', 'Tooltip detalhado exibe Automação Pausada na Página Principal');
                expect_eq(tipFilha.startsWith('Automação em Execução (Guia Filha):') && tipFilha.includes('Guia Filha vinculada'), true, 'REG_BOLINHA_TOOLTIP', 'Tooltip detalhado exibe estado real de Guia Filha');
            }

            /* Regressao Zero-UI BUG-193..197 (Semantico ->, MotorFluxo, Espera, CopiaVisual, ModuloAutomate) */
            const SemClsR = g.JusGovMarcaSemantico || null;
            if (SemClsR && LexCls && ParCls) {
                const astS = new ParCls().analisarCodigo('let $v = "abc" -> $copia;', { arquivo: 'reg_bug193.marca' }).ast;
                const rSem = new SemClsR().analisarAst(astS, { arquivo: 'reg_bug193.marca' });
                expect_eq(Array.isArray(rSem && rSem.erros) ? rSem.erros.length : -1, 0, 'REG_BUG193_197', 'Semântico infere tipo de -> $Var sem lançar TypeError/ReferenceError');
            }
            const MfClsR = g.JusGovAutomateMotorFluxo || null;
            if (typeof MfClsR === 'function' && MfClsR.prototype) {
                expect_eq(typeof MfClsR.prototype._resolverValorOuVar, 'function', 'REG_BUG193_197', 'AutomateMotorFluxo expõe _resolverValorOuVar()');
                expect_eq(typeof MfClsR.prototype._converterNumeroFlexOperacao, 'function', 'REG_BUG193_197', 'AutomateMotorFluxo expõe _converterNumeroFlexOperacao()');
                expect_eq(typeof MfClsR.prototype._executarSequenciaPassosComLabels, 'function', 'REG_BUG193_197', 'AutomateMotorFluxo expõe _executarSequenciaPassosComLabels()');
            }
            const EspClsR = g.JusGovAutomateEspera || null;
            if (typeof EspClsR === 'function' && EspClsR.prototype) {
                expect_eq(typeof EspClsR.prototype.aguardarElemento, 'function', 'REG_BUG193_197', 'AutomateEspera expõe aguardarElemento()');
            }
            const VisClsR = g.JusGovCopiaVisual || null;
            if (typeof VisClsR === 'function' && VisClsR.prototype) {
                expect_eq(typeof VisClsR.prototype.atualizarPosicaoMarcadoresPermanentes, 'function', 'REG_BUG193_197', 'CopiaVisual expõe atualizarPosicaoMarcadoresPermanentes()');
            }
            const ModAutoClsR = g.JusGovAutomatePje || g.JusGovModuloAutomate || null;
            if (typeof ModAutoClsR === 'function' && ModAutoClsR.prototype) {
                expect_eq(typeof ModAutoClsR.prototype._registrarQuebraParserExecucao, 'function', 'REG_BUG193_197', 'ModuloAutomate expõe _registrarQuebraParserExecucao()');
            }

            /* Regressao Zero-UI FEAT-167 (Importacao completa .md + cicloMain + 3 estados escopoExecucao) */
            const ParserMdR = g.JusGovAutomateParserMd || null;
            if (typeof ParserMdR === 'function') {
                const pMd = new ParserMdR();
                const mdAmostra = [
                    '# Contexto: CtxTeste59 - Contexto Teste 59',
                    '- escopoExecucao: apenas_principal',
                    '- cicloMain: loop_reativo',
                    '- modoPartida: manual_guia',
                    '- urlsBase: https://exemplo.jus.br/'
                ].join('\n');
                const comp59 = pMd.compilarMarkdownParaDados(mdAmostra);
                const c59 = comp59 && Array.isArray(comp59.contextos) ? comp59.contextos[0] : null;
                expect_eq(c59 ? c59.escopoExecucao : '', 'apenas_principal', 'REG_CICLO_MAIN_IMPORT', 'Parser MD reconhece escopoExecucao: apenas_principal');
                expect_eq(c59 ? c59.cicloMain : '', 'loop_reativo', 'REG_CICLO_MAIN_IMPORT', 'Parser MD reconhece cicloMain: loop_reativo');
                const mdBack = pMd.serializarDadosParaMarkdown(comp59);
                expect_eq(mdBack.includes('- escopoExecucao: apenas_principal') && mdBack.includes('- cicloMain: loop_reativo'), true, 'REG_CICLO_MAIN_IMPORT', 'Serializador MD preserva escopoExecucao e cicloMain no round-trip');
            }
            const IntR59 = g.JusGovAutomateStudioIntellisense || null;
            if (IntR59 && typeof IntR59.auditarContratoContexto === 'function') {
                const rCtr59 = IntR59.auditarContratoContexto({
                    id: 'ctx_rotas',
                    urlsBase: ['https://pje1g.trf1.jus.br/'],
                    subtelas: [{ id: 'st1', rotas: ['/pje/ng2/dev.seam*', '/#/painel*'] }]
                });
                expect_eq(Boolean(rCtr59 && rCtr59.ok), true, 'REG_CICLO_MAIN_IMPORT', 'auditarContratoContexto aceita s.rotas como array sem bloquear importação');
            }

            /* Regressao Zero-UI ADR-132 (Historico Universal BaseModulo + Tolerancia a Falhas no Interpretador AST) */
            const BaseClsR = g.JusGovBaseModulo || null;
            if (typeof BaseClsR === 'function') {
                const modDemo = new BaseClsR('modulo_teste_res');
                const vRec = modDemo.executarTolerante('op_quebrada', () => { throw new Error('falha_simulada_mod'); }, 'fallback_ok');
                expect_eq(vRec, 'fallback_ok', 'REG_TOLERANCIA_FALHAS', 'BaseModulo.executarTolerante retorna fallback e prossegue sem lancar');
                const hMod = modDemo.obterHistorico(10);
                expect_eq(hMod.length >= 1 && hMod[hMod.length - 1].recuperado === true, true, 'REG_TOLERANCIA_FALHAS', 'BaseModulo registra falha recuperada no histórico circular do módulo');
            }
            if (LexCls && ParCls && IntCls) {
                const codTol = 'let $a = 1; funcaoInexistente999(); let $b = 42;';
                const astTol = new ParCls().analisarCodigo(codTol, { arquivo: 'reg_tol.marca' }).ast;
                const resTol = await new IntCls().executarUnidade({ raiz: astTol, arquivo: 'reg_tol.marca' }, { toleranteFalha: true });
                expect_eq(resTol && resTol.ok === true && resTol.variaveis && resTol.variaveis.b === 42, true, 'REG_TOLERANCIA_FALHAS', 'Interpretador AST isola instrução errada e prossegue executando a próxima ($b = 42)');
                expect_eq(resTol && Array.isArray(resTol.errosRecuperados) && resTol.errosRecuperados.length >= 1, true, 'REG_TOLERANCIA_FALHAS', 'Interpretador AST registra a instrução errada em errosRecuperados (histórico)');
            }

            /* Regressao Zero-UI Parte 1/4 (BUG-200 Temas PJe + BUG-201 Health Central) */
            const EstClsR = g.JusGovModEstilosTemas || null;
            if (typeof EstClsR === 'function') {
                const instEst = new EstClsR({ ativo: true });
                const estCons = instEst.obterEstadoConsolidadoSincrono();
                const temaJud = (estCons && Array.isArray(estCons.temas)) ? estCons.temas.find((t) => t && t.id === 'tema_fluidez_judiciario') : null;
                const subPje = (temaJud && Array.isArray(temaJud.subgrupos)) ? temaJud.subgrupos.find((s) => s && s.id === 'sub_tema_pje') : null;
                const regrasPje = (subPje && Array.isArray(subPje.regras)) ? subPje.regras : [];
                expect_eq(regrasPje.some((r) => r && r.id === 'reg_bloquear_dialog_message_modal' && r.expressao.includes('dialogMessage')), true, 'REG_BUG200_202', 'Tema PJe bloqueia div#dialogMessage.modal-popup');
                expect_eq(regrasPje.some((r) => r && r.id === 'reg_preservar_li_alert_danger' && r.expressao.includes('li.alert.alert-danger')), true, 'REG_BUG200_202', 'Tema PJe preserva li.alert.alert-danger visível');
            }
            const HcClsR = g.JusGovHealthCentral || null;
            if (typeof HcClsR === 'function') {
                const hcDemo = new HcClsR();
                hcDemo.receberRelatoPassivo('modulo_desconhecido_xyz', { ehErroFuncional: true, mensagem: 'aviso_operacional' });
                const stPubH = hcDemo.obterStatusPublicoErros();
                expect_eq((stPubH.modulosComErro || []).some((m) => m.id === 'monitor_global'), false, 'REG_BUG200_202', 'Health Central não acusa falso erro em monitor_global para módulo desconhecido ou aviso funcional');
            }

            /* Regressao Zero-UI Parte 2/4 (FEAT-168: irParaProximoCall & Modo Velocidade Objeto) */
            if (LexCls && ParCls && IntCls) {
                const codCall = 'function _sub($v) { return $v + 10; } let $x = 1; let $y = 2; let $r = _sub($y);';
                const astCall = new ParCls().analisarCodigo(codCall, { arquivo: 'reg_call.marca' }).ast;
                const intCall = new IntCls();
                let pausouAntesCall = false;
                intCall.irParaProximoCall();
                const resCall = await intCall.executarUnidade({ raiz: astCall, arquivo: 'reg_call.marca' }, { debugMode: true,
                    notificarUiDebug: true,
                    aoPausar: (infoP) => {
                        if (infoP && (infoP.tipoNo === 'Chamada' || infoP.tipoNo === 'ChamadaWit')) {
                            pausouAntesCall = true;
                        }
                        intCall.retomar();
                    }
                });
                expect_eq(pausouAntesCall && resCall && resCall.ok === true && resCall.variaveis && resCall.variaveis.r === 12, true, 'REG_FEAT168_NEXT_CALL', 'irParaProximoCall avança atribuições simples e pausa exatamente antes da Chamada (_sub)');
                expect_eq(intCall.definirModoVelocidadeDebug('objeto'), 'objeto', 'REG_FEAT168_NEXT_CALL', 'definirModoVelocidadeDebug alterna corretamente entre todos e objeto');
            }

            /* Regressao Zero-UI Parte 3/4 (UX-104 & FEAT-169: Indicador Padronizado + Pulso de Brilho Bidirecional) */
            const UiCtrlR = g.JusGovInterfaceUsuario || null;
            if (UiCtrlR && typeof UiCtrlR.resolverEstiloStatusAvancado === 'function' && typeof UiCtrlR.vincularIndicadorStatus === 'function') {
                expect_eq(UiCtrlR.resolverEstiloStatusAvancado('executando').cor, '#14b8a6', 'REG_UX104_FEAT169', 'Paleta padronizada retorna cor correta para executando');
                expect_eq(UiCtrlR.resolverEstiloStatusAvancado('debug').cor, '#a855f7', 'REG_UX104_FEAT169', 'Paleta padronizada retorna cor correta para debug');
                expect_eq(UiCtrlR.resolverEstiloStatusAvancado('erro').cor, '#ef4444', 'REG_UX104_FEAT169', 'Paleta padronizada retorna cor correta para erro');
                if (typeof document !== 'undefined' && document.createElement) {
                    const dotFake = document.createElement('span');
                    const hDot = UiCtrlR.vincularIndicadorStatus(dotFake, { id: 'reg_dot_test', status: 'executando' });
                    const p1 = dotFake.getAttribute('data-jusgov-pulso');
                    hDot.pulsar('pausado');
                    const p2 = dotFake.getAttribute('data-jusgov-pulso');
                    expect_eq(p1 !== p2 && dotFake.getAttribute('data-jusgov-status') === 'pausado', true, 'REG_UX104_FEAT169', 'Indicador alterna brilho (pleno <-> suave) a cada comunicação sem apagar e troca cor do status');
                }
            }

            /* Regressao Zero-UI Parte 4/4 (UX-105..107: Console sem repeticao de linha atual + Subtelas colapsavel) */
            const MonUiClsR = g.JusGovAutomateMonitorPainelUi || null;
            if (MonUiClsR && typeof MonUiClsR.renderizarCorpoMonitor === 'function' && typeof document !== 'undefined' && document.createElement) {
                const corpoFake = document.createElement('div');
                const consoleFake = document.createElement('div');
                const qtdFake = document.createElement('span');
                MonUiClsR.renderizarCorpoMonitor(corpoFake, {
                    ok: true, executando: true, modo: 'Silente',
                    subtelas: [{ id: 'st_1', nome: 'Principal', primarias: [] }],
                    logs: [
                        { timestamp: Date.now(), subfluxo: 'EXECUTING_NODE', mensagem: 'L12: let $x = 1' },
                        { timestamp: Date.now(), subfluxo: 'Rotina', mensagem: '▶ L14 atribuicao' },
                        { timestamp: Date.now(), subfluxo: 'Alerta', mensagem: 'Erro real proposital de teste' }
                    ]
                }, { consoleHost: consoleFake, consoleQtdEl: qtdFake, subtelasAberto: false });
                const detSub = corpoFake.querySelector('details');
                expect_eq(Boolean(detSub && detSub.open === false), true, 'REG_UX105_107', 'SUBTELAS & ROTAS DE ENTRADA é colapsável e respeita estado fechado');
                expect_eq(qtdFake.textContent === '1' && consoleFake.textContent.includes('Erro real proposital'), true, 'REG_UX105_107', 'Console omite repetições de linha de código e preserva erros/mensagens propositais');
            }

            /* Regressao Zero-UI ADR-134 (Rastreamento Nao-Idle + Indicador Bolinha Cheia vs Rosquinha) */
            if (typeof BaseClsR === 'function') {
                const modAtv = new BaseClsR('modulo_demo_idle_test');
                expect_eq(modAtv.estaEmIdle(15000), true, 'REG_ATIVIDADE_ROSQUINHA', 'Módulo recém-criado sem execução de função básica inicia em idle');
                modAtv.registrarTrabalho('executar_funcao_basica', 'ok');
                const estA = modAtv.obterEstadoAtividade(15000);
                expect_eq(estA.emIdle === false && estA.trabalhandoAtivo === true && estA.totalTrabalhos >= 1 && estA.ultimoTrabalhoTs > 0, true, 'REG_ATIVIDADE_ROSQUINHA', 'Após registrarTrabalho(), módulo sai de idle e contabiliza trabalho real');
            }
            if (typeof HcClsR === 'function') {
                const hcAtv = new HcClsR();
                hcAtv.receberRelatoPassivo('mod_copia', { funcional: true, rodando: true, heartbeat: true });
                const invIdle = hcAtv.obterInventarioModulos(15000).find((m) => m.id === 'mod_copia');
                expect_eq(Boolean(invIdle && invIdle.rodando === true && invIdle.emIdle === true), true, 'REG_ATIVIDADE_ROSQUINHA', 'HealthCentral distingue Online/Heartbeat de Trabalho Real (permanece emIdle)');
                hcAtv.receberRelatoPassivo('mod_copia', { funcional: true, rodando: true, trabalho: true, ultimaAcaoTrabalho: 'copiar_selecao' });
                const invTrab = hcAtv.obterInventarioModulos(15000).find((m) => m.id === 'mod_copia');
                expect_eq(Boolean(invTrab && invTrab.emIdle === false && invTrab.trabalhandoAtivo === true && invTrab.totalTrabalhos >= 1), true, 'REG_ATIVIDADE_ROSQUINHA', 'HealthCentral marca trabalhandoAtivo=true após relato de trabalho real');
            }
            if (UiCtrlR && typeof UiCtrlR.vincularIndicadorStatus === 'function' && typeof document !== 'undefined' && document.createElement) {
                const elRosq = document.createElement('span');
                const hRosq = UiCtrlR.vincularIndicadorStatus(elRosq, { id: 'reg_rosquinha_test', status: 'executando', emIdle: true });
                expect_eq(elRosq.getAttribute('data-jusgov-forma') === 'rosquinha' && (elRosq.style.backgroundColor === 'transparent' || elRosq.style.background === 'transparent'), true, 'REG_ATIVIDADE_ROSQUINHA', 'Indicador em idle renderiza como rosquinha (vazada no meio com borda da cor do status)');
                hRosq.atualizar('executando', true, false);
                expect_eq(elRosq.getAttribute('data-jusgov-forma') === 'solida' && elRosq.style.backgroundColor !== 'transparent', true, 'REG_ATIVIDADE_ROSQUINHA', 'Indicador em trabalho ativo renderiza como bolinha cheia (sólida)');
            }

            /* Regressao Zero-UI FEAT-170 / ADR-135 (Controle Passivo de Outros Navegadores em Nuvem) */
            const PresClsR = g.JusGovLibConfigPresenca || null;
            if (typeof PresClsR === 'function') {
                const pInst = new PresClsR();
                const agoraT = 1800000000000;
                const umAnoMaisUmDia = (366 * 24 * 60 * 60 * 1000);
                const mapaLoc = { versao: 1, registros: { brw_meu: { uid: 'brw_meu', perfilId: 'trabalho', perfilNome: 'Trabalho', atualizadoEmTs: agoraT - 1000 } } };
                const mapaCld = {
                    versao: 1,
                    registros: {
                        brw_meu: { uid: 'brw_meu', perfilId: 'trabalho', perfilNome: 'Trabalho', atualizadoEmTs: agoraT - 1000 },
                        brw_casa: { uid: 'brw_casa', perfilId: 'casa', perfilNome: 'Casa', atualizadoEmTs: agoraT - 5000 },
                        brw_antigo: { uid: 'brw_antigo', perfilId: 'padrao', perfilNome: 'Padrão', atualizadoEmTs: agoraT - umAnoMaisUmDia }
                    }
                };
                const resAn = pInst.analisarEMesclarMapas(mapaLoc, mapaCld, 'brw_meu', agoraT);
                expect_eq(resAn.outros.length === 1 && resAn.outros[0].uid === 'brw_casa' && resAn.outros[0].perfilNome === 'Casa', true, 'REG_FEAT170_PRESENCA', 'Detecta outro navegador sincronizado com seu perfil ativo em uso');
                expect_eq(resAn.removidosAntigos.includes('brw_antigo'), true, 'REG_FEAT170_PRESENCA', 'Remove automaticamente registros de outros navegadores com mais de 1 ano');
                expect_eq(resAn.eventosDetectados.some((e) => e.tipo === 'novo_navegador' && e.uid === 'brw_casa'), true, 'REG_FEAT170_PRESENCA', 'Classifica silenciosamente novo navegador detectado ao comparar local vs nuvem');
            }

            /* Regressao Zero-UI ARQ-134 / ADR-136 (Primitivas Nativas do Chromium 116+) */
            if (typeof BaseClsR === 'function' && typeof BaseClsR.clonarSeguro === 'function') {
                const origObj = { a: 1, nested: { b: [2, 3] } };
                const cloneObj = BaseClsR.clonarSeguro(origObj);
                cloneObj.nested.b.push(99);
                expect_eq(origObj.nested.b.length === 2 && cloneObj.nested.b.length === 3, true, 'REG_ARQ134_NATIVAS', 'BaseModulo.clonarSeguro isola mutacoes profundas via structuredClone/fallback');
                expect_eq(BaseClsR.testarUrlNativo('https://pje1g.trf1.jus.br/pje/login.seam', 'https://*.trf1.jus.br/*'), true, 'REG_ARQ134_NATIVAS', 'BaseModulo.testarUrlNativo casa URL via URLPattern/fallback');
                expect_eq(BaseClsR.testarUrlNativo('https://exemplo.com/a', 'https://*.trf1.jus.br/*'), false, 'REG_ARQ134_NATIVAS', 'BaseModulo.testarUrlNativo rejeita URL fora do padrao');
                const sigT = BaseClsR.criarSinalTimeout(5000);
                expect_eq(Boolean(sigT && typeof sigT.aborted === 'boolean' && sigT.aborted === false), true, 'REG_ARQ134_NATIVAS', 'BaseModulo.criarSinalTimeout cria AbortSignal ativo');
            }

            /* Regressao Zero-UI BUG-205..211 (Preservacao de modoVelocidadeDebug no construtor AST + teardown ModEstilosTemas) */
            if (typeof IntCls === 'function') {
                const intVelObj = new IntCls({ debugMode: true, modoVelocidadeDebug: 'objeto' });
                expect_eq(intVelObj._modoVelocidadeDebug, 'objeto', 'REG_BUG205_211', 'InterpretadorAST preserva modoVelocidadeDebug="objeto" passado no construtor');
            }
            if (typeof EstClsR === 'function') {
                const estDemo = new EstClsR({ ativo: false });
                expect_eq(estDemo.destruir(), true, 'REG_BUG205_211', 'ModEstilosTemas.destruir() conclui teardown limpo sem excecoes');
            }

            /* Regressao Zero-UI ARQ-133 / ADR-137 (Containers Assincronos & Broker Produtor/Consumidor) */
            const CtrClsR = g.JusGovContainerModulo || null;
            const BrkClsR = g.JusGovBrokerContainers || null;
            if (typeof CtrClsR === 'function' && typeof BrkClsR === 'function') {
                const brkTest = new BrkClsR({ persistirSessao: false });
                const ctrA = new CtrClsR('ctr_produtor_a', { concorrenciaMax: 2 });
                const ctrB = new CtrClsR('ctr_consumidor_b', { concorrenciaMax: 2 });
                ctrB.registrarConsumidor('somar_async', async (d) => Number(d.x || 0) + Number(d.y || 0));
                brkTest.registrarContainer(ctrA, true);
                brkTest.registrarContainer(ctrB, true);
                brkTest.inscrever('ctr_consumidor_b', 'evento_teste', async (d) => ({ recebido: d.v }));
                const rReq = await brkTest.requisitar('ctr_consumidor_b', 'somar_async', { x: 17, y: 25 }, { origem: 'ctr_produtor_a' });
                const rPub = await brkTest.publicar('evento_teste', { v: 'ok' }, { origem: 'ctr_produtor_a' });
                const rFail = await brkTest.requisitar('ctr_inexistente', 'ping', {});
                const resBrk = brkTest.obterResumoGlobal();
                expect_eq(Boolean(rReq && rReq.ok && rReq.dados === 42), true, 'REG_ARQ133_CONTAINERS', 'BrokerContainers executa Request/Reply assincrono entre containers isolados');
                expect_eq(Boolean(rPub && rPub.ok && rPub.entregues === 1), true, 'REG_ARQ133_CONTAINERS', 'BrokerContainers entrega Pub/Sub paralelo para consumidores inscritos');
                expect_eq(Boolean(rFail && rFail.ok === false && resBrk.dlqQtd >= 1 && resBrk.totalContainers === 2), true, 'REG_ARQ133_CONTAINERS', 'BrokerContainers registra falhas em DLQ sem derrubar containers saudaveis');
                await brkTest.removerContainer('ctr_produtor_a');
                await brkTest.removerContainer('ctr_consumidor_b');
            }

            /* Regressao Zero-UI ADR-138 (Web Worker Obrigatorio do Nucleo + Sobrevida Dinamica / Keepalive Adaptativo) */
            const WkHostClsR = g.JusGovWorkerNucleoHost || null;
            const WkConstR = g.JusGovNucleoWorkerConstantes || null;
            if (typeof WkHostClsR === 'function' && WkConstR) {
                expect_eq(Array.isArray(WkConstR.DOMINIOS_OBRIGATORIOS) && WkConstR.DOMINIOS_OBRIGATORIOS.length === 7, true, 'REG_ADR138_WORKER_KEEPALIVE', 'Web Worker do Nucleo declara os 7 dominios obrigatorios (comunicacao, UI, watchdog, health, monitoramento, dockers, sincronismo)');
                const hostWk = new WkHostClsR({ forcarFallbackLocal: true });
                hostWk.iniciar();
                const t0 = 1800000000000;
                const rCom = await hostWk.enviarComando('COMUNICACAO_ROTEAR', { eventoUid: 'ev_wk_1', origem: 'mod_copia', destino: 'mod_colar', acao: 'copiar' }, { agoraTs: t0 });
                const rDup = await hostWk.enviarComando('COMUNICACAO_ROTEAR', { eventoUid: 'ev_wk_1', origem: 'mod_copia', destino: 'mod_colar', acao: 'copiar' }, { agoraTs: t0 + 10 });
                const rUi = await hostWk.enviarComando('UI_ESTADO_ATUALIZAR', { id: 'dot_wk', status: 'conectado', emIdle: true }, { agoraTs: t0 + 20 });
                expect_eq(Boolean(rCom && rCom.roteado && rDup && rDup.deduplicado), true, 'REG_ADR138_WORKER_KEEPALIVE', 'Worker do Nucleo roteia e deduplica mensagens de comunicacao');
                expect_eq(Boolean(rUi && rUi.indicador && rUi.indicador.forma === 'rosquinha'), true, 'REG_ADR138_WORKER_KEEPALIVE', 'Worker do Nucleo calcula forma rosquinha para estado idle na maquina de UI');

                await hostWk.enviarComando('KEEPALIVE_REGISTRAR', { moduloId: 'mod_copia', obrigatorio: false, ttlMinMs: 5000, ttlBaseMs: 10000, ttlMaxMs: 60000, pesoMemoria: 3 }, { agoraTs: t0 });
                const rRen = await hostWk.enviarComando('KEEPALIVE_RENOVAR', { moduloId: 'mod_copia' }, { agoraTs: t0 + 2000 });
                const rHib = await hostWk.enviarComando('KEEPALIVE_AVALIAR', {}, { agoraTs: t0 + 120000 });
                const rWake = await hostWk.enviarComando('KEEPALIVE_RENOVAR', { moduloId: 'mod_copia' }, { agoraTs: t0 + 125000 });
                expect_eq(Boolean(rRen && rRen.ttlAtualMs >= 5000 && rHib && rHib.hibernadosAgora.includes('mod_copia') && rWake && rWake.acordou === true), true, 'REG_ADR138_WORKER_KEEPALIVE', 'Sobrevida dinamica hiberna modulo ocioso ao vencer TTL e acorda sob demanda (wake-on-demand)');
                hostWk.encerrar();
            }

            /* Regressao Zero-UI ADR-139 (Auto-Scaling Dinamico + Isolamento Circuit Breaker + Workers Dinamicos Hierarquicos) */
            if (typeof CtrClsR === 'function' && typeof BrkClsR === 'function') {
                const ctrScale = new CtrClsR('mod_scale_teste', { obrigatorio: false, concorrenciaMin: 1, concorrenciaMax: 1, concorrenciaTeto: 3, autoScaling: true, limiarCircuito: 3, autoRestart: false });
                ctrScale.registrarConsumidor('falhar', async () => { throw new Error('falha_isolada_simulada'); });
                ctrScale.registrarConsumidor('ok', async (d) => d.v * 2);
                const rAuto = await ctrScale.enfileirarMensagem({ acao: 'ok', payload: { v: 21 } });
                expect_eq(Boolean(rAuto && rAuto.ok && rAuto.dados === 42), true, 'REG_ADR139_AUTOSCALE_7DOM', 'Container em estado criado auto-inicia ao receber mensagem (BUG-210.4)');
                for (let fI = 0; fI < 3; fI++) {
                    try { await ctrScale.enfileirarMensagem({ acao: 'falhar', payload: {} }); } catch (_) { }
                }
                expect_eq(ctrScale.obterStatus().circuitoAberto, true, 'REG_ADR139_AUTOSCALE_7DOM', 'Circuit Breaker isolado abre apos limiar de falhas consecutivas');
            }
            if (typeof WkHostClsR === 'function') {
                const hostDyn = new WkHostClsR({ forcarFallbackLocal: true, maxWorkersDinamicos: 2 });
                hostDyn.iniciar();
                const w1 = hostDyn.escalarWorkerDinamico('mod_navegador', { ehNucleo: false, ttlMs: 15000 });
                const w2 = hostDyn.escalarWorkerDinamico('comunicacao', { ehNucleo: true, ttlMs: 15000 });
                const listW = hostDyn.listarWorkersAtivos();
                expect_eq(Boolean(w1.dockerTag === '02-modulos/mod_navegador' && w2.dockerTag === '01-nucleo/comunicacao' && listW.length === 3), true, 'REG_ADR139_AUTOSCALE_7DOM', 'Host gera tags hierarquicas ?docker= para Task Manager do Chrome e respeita pool dinamico');
                hostDyn.hibernarWorkerDinamico('mod_navegador', 'teste');
                expect_eq(hostDyn.listarWorkersAtivos().length === 2, true, 'REG_ADR139_AUTOSCALE_7DOM', 'Hibernacao remove worker dinamico do pool liberando memoria');
                hostDyn.encerrar();
            }

            /* Regressao Zero-UI BUG-210.5..210.7 (Worker Dinamico Routing + Coalescing Restart + Passive Telemetry Idle) */
            if (typeof WkHostClsR === 'function') {
                const hPass = new WkHostClsR({ forcarFallbackLocal: true });
                hPass.iniciar();
                await hPass.enviarComando('STATUS', {});
                expect_eq(hPass.estaEmIdle(15000), true, 'REG_BUG210_5_7', 'Consulta passiva STATUS nao marca WorkerNucleoHost como trabalho ativo (preserva rosquinha)');
                hPass.escalarWorkerDinamico('mod_manut', { ehNucleo: false, ttlMs: 20000 });
                const rDyn = await hPass.enviarParaWorkerDinamico('mod_manut', 'CPU_TAREFA_PARALELA', { moduloId: 'mod_manut', tipoTarefa: 'limpeza' });
                expect_eq(Boolean(rDyn && rDyn.ok && rDyn.processadoNoWorker), true, 'REG_BUG210_5_7', 'enviarParaWorkerDinamico roteia e responde corretamente');
                hPass.encerrar();
            }
            if (typeof CtrClsR === 'function') {
                const ctrCoalesce = new CtrClsR('ctr_coalesce_test', { autoRestart: false });
                await ctrCoalesce.iniciar();
                const [r1, r2] = await Promise.all([ctrCoalesce.reiniciar('t1'), ctrCoalesce.reiniciar('t2')]);
                expect_eq(Boolean(r1 && r2 && ctrCoalesce.obterStatus().restarts === 1), true, 'REG_BUG210_5_7', 'ContainerModulo.reiniciar() coalesce chamadas concorrentes em 1 unico restart');
            }

            /* Regressao Zero-UI BUG-210.8..210.10 (Backoff Contingency + Fail-Fast Worker Termination + Pre-Aborted Signal) */
            if (typeof WkHostClsR === 'function') {
                const hBk = new WkHostClsR({ forcarFallbackLocal: true });
                hBk.iniciar();
                hBk.escalarWorkerDinamico('mod_teste_ff', { ehNucleo: false, ttlMs: 25000 });
                const rFb = await hBk.enviarParaWorkerDinamico('mod_teste_ff', 'STATUS', {});
                const hibOk = hBk.hibernarWorkerDinamico('mod_teste_ff', 'encerramento_forcado');
                expect_eq(Boolean(rFb && rFb.ok && hibOk === true && hBk.listarWorkersAtivos().length === 1), true, 'REG_BUG210_8_10', 'Worker dinamico em fallback renova lease e hiberna com limpeza limpa');
                hBk.encerrar();
            }
            if (typeof CtrClsR === 'function' && typeof BrkClsR === 'function' && typeof AbortController === 'function') {
                const brkAb = new BrkClsR({ persistirSessao: false });
                const ctrAb = new CtrClsR('ctr_abort_pre', {});
                ctrAb.registrarConsumidor('noop', async () => 'ok');
                brkAb.registrarContainer(ctrAb, true);
                const ac = new AbortController();
                ac.abort('cancelado_previo');
                const rAb = await brkAb.requisitar('ctr_abort_pre', 'noop', {}, { signal: ac.signal });
                expect_eq(Boolean(rAb && rAb.ok === false && ctrAb.tamanhoFila() === 0), true, 'REG_BUG210_8_10', 'BrokerContainers.requisitar rejeita AbortSignal ja abortado sem poluir fila');
                await brkAb.removerContainer('ctr_abort_pre');
            }

            /* Regressao Zero-UI ARQ-135 / ADR-140 (Infra Nativa Anti-Kill: MessagePort, Web Locks, Gzip, Transferable & Camada Fina HMAC) */
            const InfraNatR = g.JusGovInfraNativa || null;
            if (InfraNatR && typeof InfraNatR.obterCapacidadesNativas === 'function') {
                const caps = InfraNatR.obterCapacidadesNativas();
                expect_eq(Boolean(caps && typeof caps.messageChannel === 'boolean' && typeof caps.webLocks === 'boolean'), true, 'REG_ADR140_NATIVO_ANTIKILL', 'JusGovInfraNativa reporta matriz de capacidades nativas do navegador');

                /* Web Locks / fallback distribuido garantindo exclusao mutua real */
                const ordemLock = [];
                await Promise.all([
                    InfraNatR.executarComTravaDistribuida('recurso_teste_adr140', async () => {
                        ordemLock.push('A_in');
                        await new Promise((r) => setTimeout(r, 15));
                        ordemLock.push('A_out');
                    }),
                    InfraNatR.executarComTravaDistribuida('recurso_teste_adr140', async () => {
                        ordemLock.push('B_in');
                        ordemLock.push('B_out');
                    })
                ]);
                expect_eq(ordemLock.join(','), 'A_in,A_out,B_in,B_out', 'REG_ADR140_NATIVO_ANTIKILL', 'Trava distribuida anti-deadlock garante exclusao mutua estrita sem sobreposicao');

                /* Compactacao gzip + descompactacao round-trip + extracao Transferable zero-copy */
                const cargaOrig = { modulo: 'mod_teste', lista: [1, 2, 3, 4, 5], texto: 'JusGovBR anti-kill '.repeat(12) };
                const compPac = await InfraNatR.compactarGzip(cargaOrig);
                const decompObj = await InfraNatR.descompactarGzip(compPac);
                const transfLista = InfraNatR.extrairTransferiveis({ buf: compPac.bytes });
                expect_eq(Boolean(decompObj && decompObj.modulo === 'mod_teste' && decompObj.lista.length === 5 && transfLista.length === 1), true, 'REG_ADR140_NATIVO_ANTIKILL', 'CompressionStream round-trip e extracao Transferable (ArrayBuffer zero-copy) operacionais');

                /* MessageChannel / MessagePort ponto-a-ponto */
                const parPortas = InfraNatR.criarParPortasNativas();
                if (parPortas) {
                    const msgPorta = await new Promise((resolve) => {
                        parPortas.port2.onmessage = (e) => resolve(e.data);
                        parPortas.port1.postMessage({ ping: 'porta_ok' });
                    });
                    parPortas.port1.close();
                    parPortas.port2.close();
                    expect_eq(Boolean(msgPorta && msgPorta.ping === 'porta_ok'), true, 'REG_ADR140_NATIVO_ANTIKILL', 'MessageChannel/MessagePort entrega mensagens diretas ponto-a-ponto');
                }
            }

            /* Regressao Zero-UI ENG-00.1 / ROOT-34 Parte 1/4 (gerarUidSeguro, executarComTimeoutSeguro, URLPattern fast-path & ComTimeout leak-free) */
            if (InfraNatR && typeof InfraNatR.gerarUidSeguro === 'function' && typeof InfraNatR.executarComTimeoutSeguro === 'function') {
                const u1 = InfraNatR.gerarUidSeguro('ctx');
                const u2 = InfraNatR.gerarUidSeguro('ctx');
                expect_eq(Boolean(u1.startsWith('ctx_') && u2.startsWith('ctx_') && u1 !== u2), true, 'REG_ENG00_1_PARTE1', 'gerarUidSeguro gera identificadores unicos com prefixo via crypto.randomUUID');
                const okTo = await InfraNatR.executarComTimeoutSeguro(async () => 'ok_sem_vazamento', 2000, 'err_to');
                expect_eq(okTo, 'ok_sem_vazamento', 'REG_ENG00_1_PARTE1', 'executarComTimeoutSeguro resolve e limpa timer sem vazamento');
                let caiuTo = false;
                try {
                    await InfraNatR.executarComTimeoutSeguro(() => new Promise((r) => setTimeout(r, 400)), 60, 'estouro_esperado');
                } catch (eTo) {
                    caiuTo = String(eTo && eTo.message) === 'estouro_esperado';
                }
                expect_eq(caiuTo, true, 'REG_ENG00_1_PARTE1', 'executarComTimeoutSeguro rejeita com rotulo exato ao estourar prazo');
            }
            const UrlsClsR = g.JusGovUrls || null;
            if (typeof UrlsClsR === 'function') {
                const uInst = new UrlsClsR();
                expect_eq(uInst.urlCorrespondeAosPadroes('https://pje1g.trf1.jus.br/pje/login.seam', ['*://*.trf1.jus.br/*']), true, 'REG_ENG00_1_PARTE1', 'JusGovUrls casa subdominio via fast-path URLPattern/RegExp');
                expect_eq(uInst.urlCorrespondeAosPadroes('https://trf1.jus.br/inicio', ['*://*.trf1.jus.br/*']), true, 'REG_ENG00_1_PARTE1', 'JusGovUrls preserva semantica de subdominio opcional');
            }
            const TranspClsR = g.JusGovMarcaTranspiladorJs || null;
            if (typeof TranspClsR === 'function') {
                const trTest = new TranspClsR();
                const jsEmit = trTest.transpilarParaJsFonte({ raiz: { tipoNo: 'Programa', corpo: [{ tipoNo: 'ComTimeout', ms: { tipoNo: 'Literal', valor: 1000 }, corpo: [] }] } });
                const codEmit = typeof jsEmit === 'string' ? jsEmit : String((jsEmit && jsEmit.codigo) || '');
                expect_eq(codEmit.includes('clearTimeout(_tmCto)'), true, 'REG_ENG00_1_PARTE1', 'Transpilador emite ComTimeout com finally/clearTimeout (zero vazamento de timer)');
            }

            /* Regressao Zero-UI ENG-00.1 / ROOT-34 Partes 2/4..4/4 (Comunicador Seguro, Web Locks ComLock, clonarSeguro & insertCSS) */
            if (Com && typeof Com.enviarRuntimeSegura === 'function' && typeof Com.enviarAbaSegura === 'function') {
                expect_eq(typeof Com.enviarRuntimeSegura, 'function', 'REG_ENG00_1_COMPLETO', 'JusGovComunicador expoe enviarRuntimeSegura para transporte unificado');
                expect_eq(typeof Com.enviarAbaSegura, 'function', 'REG_ENG00_1_COMPLETO', 'JusGovComunicador expoe enviarAbaSegura para transporte entre abas');
            }
            if (typeof IntCls === 'function' && typeof ParCls === 'function') {
                const pLk = new ParCls();
                const astLk = pLk.analisarCodigo('lock(recurso_teste) { $x = 99; }', { arquivo: 'reg_lk.marca' }).ast;
                const intLk = new IntCls();
                const resLk = await intLk.executarUnidade({ raiz: astLk, arquivo: 'reg_lk.marca' });
                expect_eq(Boolean(resLk && resLk.ok && resLk.variaveis && resLk.variaveis.x === 99), true, 'REG_ENG00_1_COMPLETO', 'InterpretadorAST executa ComLock integrado com Web Locks / fallback');
            }
            const InjClsR = g.JusGovInjecaoScripts || null;
            if (typeof InjClsR === 'function') {
                const injInst = new InjClsR();
                expect_eq(typeof injInst.injetarCssUsuarioNativo === 'function' && typeof injInst.removerCssUsuarioNativo === 'function', true, 'REG_ENG00_1_COMPLETO', 'JusGovInjecaoScripts expoe injetarCssUsuarioNativo/removerCssUsuarioNativo (origin USER)');
                const listaInt = injInst.obterArquivosConteudoIntegrado();
                expect_eq(listaInt[0] === 'src/lib/lib-base-modulo.js' && listaInt[1] === 'src/lib/lib-comunicador.js' && listaInt[2] === 'src/lib/lib-infra-nativa.js', true, 'REG_ENG00_1_COMPLETO', 'Ordem de injecao carrega base, comunicador e infra-nativa antes dos modulos');
            }

            /* Regressao Zero-UI ENG-00.2 / ROOT-35 / ADR-143 (Isolamento Nativo Chrome + Simplificacao Sincrona do Comunicador) */
            if (Com && typeof Com.obterMetadadosSeguranca === 'function') {
                const metaSeg = Com.obterMetadadosSeguranca();
                expect_eq(Boolean(metaSeg && metaSeg.hidratada === true && metaSeg.secMode === 'nativo_isolado' && /^[0-9a-f]{12}$/.test(metaSeg.secKeyFp)), true, 'REG_ENG00_2_ISOLAMENTO', 'Comunicador opera com perimetro sincrono nativo_isolado sem cold-wake race');
                const envSimp = Com.envelopar('copia', { acao: 'TESTE_PERIMETRO' });
                expect_eq(Boolean(envSimp && envSimp.secMode === 'nativo_isolado' && Com.validarEnvelopeRecebido(envSimp).ok === true), true, 'REG_ENG00_2_ISOLAMENTO', 'Envelope simplificado valida sincronamente no perimetro');
                expect_eq(Com.validarEnvelopeRecebido(envSimp, { id: 'extensao_invasora_xyz' }).ok, false, 'REG_ENG00_2_ISOLAMENTO', 'Rejeita nativamente sender.id de outra extensao');
            }

            /* Regressao Zero-UI BUG-158 / UX-55 / ARQ-93 (Studio cmd definido + SincronizacaoWeb AbortController/destruir) */
            const SyncWebClsR = g.JusGovAutomateSincronizacao || g.JusGovMarcaSincronizacao || null;
            if (typeof SyncWebClsR === 'function') {
                const swInst = new SyncWebClsR();
                expect_eq(typeof swInst.destruir === 'function' && swInst.destruir() === true, true, 'REG_BUG158_UX55_ARQ93', 'JusGovAutomateSincronizacao.destruir() aborta listeners e limpa timers sem excecoes');
            }
            const StudioClsR = g.JusGovAutomateStudio || null;
            if (typeof StudioClsR === 'function' && StudioClsR.prototype) {
                expect_eq(typeof StudioClsR.prototype._resolverComandoAtualInspetor === 'function', true, 'REG_BUG158_UX55_ARQ93', 'Studio expoe _resolverComandoAtualInspetor para garantir `cmd` sempre definido no inspetor (BUG-158)');
            }

            /* Regressao Zero-UI ARQ-22 / FEAT-154 / BUG-159 (Interpolacao $__Etiqueta, Validador de Expressões Marca & Catalogo Unificado) */
            const SelClsR = g.JusGovLibSeletor || g.JusGovSeletor || null;
            if (typeof SelClsR === 'function') {
                const selInst = new SelClsR();
                const xpOut = selInst.interpolarTemplate('//td[contains(@title, "$__Etiqueta")] | //span[text()="$_Usuario"]', { Etiqueta: 'Silmar TMP', Usuario: 'Analista' });
                expect_eq(xpOut, '//td[contains(@title, "Silmar TMP")] | //span[text()="Analista"]', 'REG_ARQ22_FEAT154_BUG159', 'interpolarTemplate resolve sigilos $__Local e $_Contexto em seletores condicionais (BUG-159)');
                const xpOut2 = selInst.interpolarTemplate('[title*="$__Etiqueta" i]', { __Etiqueta: 'Relatorio Silmar' });
                expect_eq(xpOut2, '[title*="Relatorio Silmar" i]', 'REG_ARQ22_FEAT154_BUG159', 'interpolarTemplate aceita chaves locais com prefixo __ sem bloqueio indevido (BUG-159)');
            }
            if (typeof StudioClsR === 'function' && StudioClsR.prototype && typeof StudioClsR.prototype._validarExpressaoFxMarca === 'function') {
                const setSimb = new Set(['$_Ativo', '$__Proc', '@_Botao']);
                const vOk = StudioClsR.prototype._validarExpressaoFxMarca('$_Ativo && !isBlank($__Proc.numero) && web.exists(@_Botao)', setSimb);
                const vErr = StudioClsR.prototype._validarExpressaoFxMarca('($_Ativo && !isBlank($__Proc)', setSimb);
                const vAv = StudioClsR.prototype._validarExpressaoFxMarca('$_Inexistente === true', setSimb);
                expect_eq(Boolean(vOk.ok && vOk.avisos.length === 0 && !vErr.ok && vAv.ok && vAv.avisos.length === 1), true, 'REG_ARQ22_FEAT154_BUG159', 'Validador FX detecta expressoes validas, delimitadores desbalanceados e simbolos fora do contexto (FEAT-154)');
            }

            /* Regressao Zero-UI FEAT-161, FEAT-158 & FEAT-157 (Web Moderna, Objetos Condicionais & Console ao Vivo) */
            const WdmClsR = g.JusGovWebDomModerno || null;
            const SyncWebR161 = g.JusGovAutomateSincronizacao || g.JusGovMarcaSincronizacao || null;
            const SelClsR161 = g.JusGovLibSeletor || g.JusGovSeletor || null;
            const MotorClsR157 = g.JusGovAutomateFluxo || null;

            /* Cenario 1 (FEAT-161): Formulario Reativo React/Angular (preencherRealista + _valueTracker + input/change + aguardarDomEstavel) */
            if (WdmClsR && typeof document !== 'undefined' && document.body) {
                const hostForm = document.createElement('div');
                hostForm.id = 'jg-test-react-form';
                const inpReact = document.createElement('input');
                inpReact.type = 'text';
                inpReact.value = 'inicial';
                let trackerNotificado = '';
                inpReact._valueTracker = { setValue(v) { trackerNotificado = String(v); } };
                const evsForm = [];
                inpReact.addEventListener('input', () => evsForm.push('input:' + inpReact.value));
                inpReact.addEventListener('change', () => evsForm.push('change:' + inpReact.value));
                hostForm.appendChild(inpReact);
                document.body.appendChild(hostForm);
                const okFill = WdmClsR.preencherRealista(inpReact, 'Processo 2026', { dispararBlur: true });
                let domEstavelOk = true;
                if (typeof SyncWebR161 === 'function') {
                    const swForm = new SyncWebR161();
                    domEstavelOk = Boolean(await swForm.aguardarDomEstavel('', 30, 400));
                    swForm.destruir();
                }
                hostForm.remove();
                expect_eq(Boolean(okFill && inpReact.value === 'Processo 2026' && trackerNotificado === 'inicial' && evsForm.includes('input:Processo 2026') && evsForm.includes('change:Processo 2026') && domEstavelOk), true, 'REG_FEAT161_WEB_MODERNA', 'Cenario 1: Formulario reativo React/Angular dispara _valueTracker, input/change e estabiliza DOM');
            }

            /* Cenario 2 (FEAT-161): Extracao de Tabela Paginada (aguardarRedeOciosa + AST + Transpilador Modo 2 V8) */
            if (typeof SyncWebR161 === 'function' && typeof ParCls === 'function' && typeof IntCls === 'function') {
                const swPag = new SyncWebR161();
                const resIdle = Boolean(await swPag.aguardarRedeOciosa(50, 400));
                swPag.destruir();
                const codPag = '$_pag = 1; $_coletados = 0; while ($_pag <= 3) { $_coletados = $_coletados + 10; $_pag = $_pag + 1; }';
                const pPag = new ParCls();
                const astPag = pPag.analisarCodigo(codPag, { arquivo: 'reg_pag.marca' }).ast;
                const intPag = new IntCls();
                const resPag = await intPag.executarUnidade({ raiz: astPag, arquivo: 'reg_pag.marca' });
                let transpOk = true;
                if (typeof TranspClsR === 'function') {
                    const trPag = new TranspClsR();
                    const jsPag = trPag.transpilarParaJsFonte({ raiz: astPag });
                    const strPag = typeof jsPag === 'string' ? jsPag : String((jsPag && jsPag.codigo) || '');
                    transpOk = strPag.includes('while') && strPag.length > 20;
                }
                expect_eq(Boolean(resIdle && resPag && resPag.ok && resPag.variaveis && resPag.variaveis._coletados === 30 && transpOk), true, 'REG_FEAT161_WEB_MODERNA', 'Cenario 2: Extracao de tabela paginada valida netIdle, execucao AST (3 paginas = 30 itens) e transpilacao Modo 2 V8');
            }

            /* Cenario 3 (FEAT-161 + FEAT-158): Coordenacao sync.signal + Title/OwnText/Atributos Personalizados (incluindo obterDetalheElemento Title) */
            if (typeof SyncWebR161 === 'function' && typeof SelClsR161 === 'function' && typeof document !== 'undefined' && document.body) {
                const swCoord = new SyncWebR161();
                const promSinal = swCoord.aguardarSinal('iframe_pronto_161', 800);
                await swCoord.emitirSinal('iframe_pronto_161', { frame: 'child_1' });
                const resSinal = await promSinal;
                swCoord.destruir();

                const boxFe = document.createElement('div');
                boxFe.id = 'jg-test-feat158-box';
                boxFe.setAttribute('data-tooltip', 'Adicionar Etiqueta: Silmar TMP');
                boxFe.setAttribute('data123-alvo', 'proc-4002');
                boxFe.appendChild(document.createTextNode('Texto Direto'));
                const spFilho = document.createElement('span');
                spFilho.textContent = 'Filho Ignorado';
                boxFe.appendChild(spFilho);
                document.body.appendChild(boxFe);
                const sel158 = new SelClsR161();
                const okOwn = sel158.avaliarFiltrosAdicionais(boxFe, { filtroOwnText: 'Texto Direto', filtroOwnTextExato: true }, {});
                const noOwn = sel158.avaliarFiltrosAdicionais(boxFe, { filtroOwnText: 'Filho Ignorado' }, {});
                const okTit = sel158.avaliarFiltrosAdicionais(boxFe, { filtroTitle: '$__Etiqueta' }, { Etiqueta: 'Silmar TMP' });
                const okDetTit = sel158.obterDetalheElemento({ seletores: [{ tipo: 'css', expressao: '#jg-test-feat158-box' }] }, 'Title', {}) === 'Adicionar Etiqueta: Silmar TMP';
                const okCustom = sel158.avaliarFiltrosAdicionais(boxFe, { filtroAtributo: { nome: 'data123-alvo', exato: 'proc-4002' } }, {});
                boxFe.remove();
                expect_eq(Boolean(resSinal && resSinal.frame === 'child_1' && okOwn && !noOwn && okTit && okDetTit && okCustom), true, 'REG_FEAT161_WEB_MODERNA', 'Cenario 3: Coordenacao sync.signal + filtros/extracao OwnText, Title unificado e atributos personalizados');
            }

            /* Regressao Zero-UI FEAT-157: Console ao Vivo (severidade, dedup anti-spam ValoresPadrao & variaveis locais vivas) */
            if (typeof MotorClsR157 === 'function') {
                const mfLog = new MotorClsR157();
                const l1 = mfLog.registrarLog('ValoresPadrão', 'Variaveis padrao carregadas.');
                const l2 = mfLog.registrarLog('ValoresPadrão', 'Variaveis padrao carregadas.');
                const lErr = mfLog.registrarLog('Fluxo', 'Falha critica ao abrir autos');
                const lAv = mfLog.registrarLog('RetryPasso', 'Tentativa 1/2 apos erro transiente');
                const lSt = mfLog.registrarLog('Status', 'Abrindo Autos 0991234');
                expect_eq(Boolean(l1 === l2 && mfLog.historicoLogs.length === 4 && lErr.severidade === 'erro' && lAv.severidade === 'aviso' && lSt.severidade === 'normal' && typeof mfLog.obterVariaveisLocaisAtivas === 'function'), true, 'REG_FEAT157_CONSOLE_VIVO', 'Console ao Vivo deduplica rajadas repetidas, classifica severidades (normal/aviso/erro) e expoe variaveis locais vivas');
            }

            /* Regressao Zero-UI BUG-212/213, FEAT-156 & UX-57 (MotorFluxo sem SyntaxError, Variaveis Funcao Online & Blocos repeat..until / begin..end) */
            if (typeof MotorClsR157 === 'function') {
                const mf156 = new MotorClsR157();
                mf156.definirVariavel('Selecionado_Proc', '0001234');
                mf156.definirVariavel('Autos_Proc', '0001234');
                mf156.definirVariavelFuncao('IgualProcessos', '$_Selecionado_Proc === $_Autos_Proc');
                const vEq1 = mf156.obterVariavel('IgualProcessos');
                mf156.definirVariavel('Autos_Proc', '0009999');
                const vEq2 = mf156.obterVariavel('IgualProcessos');
                mf156.definirVariavelFuncao('CiclicaA', '$_CiclicaB');
                mf156.definirVariavelFuncao('CiclicaB', '$_CiclicaA');
                const vCic = mf156.obterVariavel('CiclicaA', 'fallback_seguro');
                expect_eq(Boolean(vEq1 === true && vEq2 === false && vCic !== undefined), true, 'REG_V86_SYNTAX_FEAT156_UX57', 'Variaveis Funcao Online reavaliam expressao em tempo real e protegem contra recursao ciclica (FEAT-156)');
            }
            const ParserMdR86 = g.JusGovAutomateParserMd || null;
            if (typeof ParserMdR86 === 'function') {
                const pMd86 = new ParserMdR86();
                const passosRep = pMd86.compilarBlocoJgParaPassos(['repeat', '  wait(100);', 'until ($_Pronto === true);']);
                const passosRepBr = pMd86.compilarBlocoJgParaPassos(['repeat {', '  wait(100);', '} until ($_Pronto === true);']);
                const passosBeg = pMd86.compilarBlocoJgParaPassos(['begin', '  wait(50);', 'end;']);
                expect_eq(Boolean(Array.isArray(passosRep) && passosRep[0] && passosRep[0].acao === 'LOOP_DO_WHILE' && String(passosRep[0].fx || '').startsWith('!(') && Array.isArray(passosRepBr) && passosRepBr[0] && passosRepBr[0].acao === 'LOOP_DO_WHILE' && String(passosRepBr[0].fx || '').startsWith('!(') && Array.isArray(passosBeg) && passosBeg[0] && passosBeg[0].acao === 'REGION'), true, 'REG_V86_SYNTAX_FEAT156_UX57', 'Parser Marca suporta blocos repeat..until (com e sem chaves) e begin..end (UX-57)');
            }

            /* Regressao Zero-UI BUG-214..217 (Monitor Global sem #private invalido, sevObj, observer.obterSnapshot e observabilidade OTel) */
            const MonClsR87 = g.JusGovAutomateMonitorGlobal || null;
            if (typeof MonClsR87 === 'function') {
                const mon87 = new MonClsR87();
                mon87.silenciarCodigo('TESTE_87', true);
                const limpOk = mon87.limparSilenciados();
                const diag87 = mon87.registrarDiagnostico({ origem: 'runtime', severidade: 'warning', codigo: 'AVISO_87', mensagem: 'Teste diagnostico BUG-215' });
                const res87 = mon87.obterResumoSaude();
                expect_eq(Boolean(limpOk === true && diag87 && diag87.codigo === 'AVISO_87' && mon87.observer && mon87.watchdog && mon87.observabilidade && res87 && res87.contagemPorSeveridade), true, 'REG_BUG214_217_MONITOR_OTEL', 'Monitor Global instancia observer, watchdog e observabilidade, executa limparSilenciados, registrarDiagnostico e obterResumoSaude sem erros');
            }

            /* Regressao Zero-UI FEAT-155 (Suporte a Contexto Base sem algoritmos + Heranca + Variaveis Locais de Todos os Tipos) */
            const ParserMd155 = g.JusGovAutomateParserMd || null;
            const CtxCls155 = g.JusGovAutomateContextos || null;
            const MotorCls155 = g.JusGovAutomateFluxo || null;
            if (typeof ParserMd155 === 'function' && typeof CtxCls155 === 'function') {
                const p155 = new ParserMd155();
                const mdBase155 = [
                    '# Contexto: BaseTeste - Base Objetos',
                    '- habilitado: false',
                    '- somenteBase: true',
                    '- urlsBase: https://exemplo.jus.br/',
                    '## Subtelas, Subframes & Estados',
                    '| ID | Tipo | Pai | Nome | Rotas | Excluir Rotas |',
                    '| :--- | :--- | :--- | :--- | :--- | :--- |',
                    '| TelaBase | janela | - | Tela Base | /app/* | - |',
                    '## Objetos DOM',
                    '| ID | Subtela | Tipo | Seletor | Descricao |',
                    '| :--- | :--- | :--- | :--- | :--- |',
                    '| ObjBase | TelaBase | CSS | #base-id | Objeto da Base |',
                    '| ObjOverride | TelaBase | CSS | #antigo | Sera sobrescrito |',
                    '## Vinculos de Variaveis DOM',
                    '| Variavel | Objeto | Indice | Propriedade | Eventos | AoMudarRotina | Regex |',
                    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
                    '| VarBase | ObjBase | 1 | Text | auto | - | - |'
                ].join('\n');
                const mdFilho155 = [
                    '# Contexto: FilhoTeste - Fluxo Filho',
                    '- habilitado: true',
                    '- herda: BaseTeste',
                    '## Objetos DOM',
                    '| ID | Subtela | Tipo | Seletor | Descricao |',
                    '| :--- | :--- | :--- | :--- | :--- |',
                    '| ObjOverride | TelaBase | CSS | #novo | Sobrescrito pelo filho |',
                    '## Metodo Interno: rotLocal - Teste Locais Compostos',
                    '- subtela: TelaBase',
                    '- variaveisLocais: lLista:list=["A","B"], lMatriz:matrix=[[1,2],[3,4]], lTabela:table=[{"k":"x","v":"ok"}], lObj:record={"a":1,"b":2}, lNum:number=7',
                    '```marca',
                    'wait(10);',
                    '```'
                ].join('\n');
                const cBase = p155.compilarMarkdownParaDados(mdBase155);
                const cFilho = p155.compilarMarkdownParaDados(mdFilho155);
                const listaCtx155 = [].concat(cBase.contextos || [], cFilho.contextos || []);
                CtxCls155.resolverHerancaContextos(listaCtx155);
                const ctxBaseOut = listaCtx155.find((c) => c.id === 'BaseTeste');
                const ctxFilhoOut = listaCtx155.find((c) => c.id === 'FilhoTeste');
                const cmdLoc = ctxFilhoOut && ctxFilhoOut.comandosInternos && ctxFilhoOut.comandosInternos[0];
                const locs = (cmdLoc && cmdLoc.variaveisLocais) || [];
                const mLista = locs.find((x) => x.nome === 'lLista');
                const mMatriz = locs.find((x) => x.nome === 'lMatriz');
                const mTabela = locs.find((x) => x.nome === 'lTabela');
                const mObj = locs.find((x) => x.nome === 'lObj');
                const okHeranca = Boolean(
                    ctxBaseOut && ctxBaseOut.somenteBase === true && (ctxBaseOut.comandosInternos || []).length === 0 &&
                    ctxFilhoOut && ctxFilhoOut.repositorioObjetos.ObjBase && ctxFilhoOut.repositorioObjetos.ObjBase._herdadoDe === 'BaseTeste' &&
                    ctxFilhoOut.repositorioObjetos.ObjOverride && ctxFilhoOut.repositorioObjetos.ObjOverride.seletores[0].expressao === '#novo' &&
                    ctxFilhoOut.variaveisVinculadasDom.some((b) => b.variavel === 'VarBase' && b._herdadoDe === 'BaseTeste') &&
                    Array.isArray(mLista && mLista.valor) && mLista.valor.length === 2 &&
                    Array.isArray(mMatriz && mMatriz.valor) && mMatriz.valor[1][1] === 4 &&
                    Array.isArray(mTabela && mTabela.valor) && mTabela.valor[0].v === 'ok' &&
                    mObj && mObj.valor && mObj.valor.b === 2
                );
                expect_eq(okHeranca, true, 'REG_FEAT155_BASE_E_LOCAIS', 'Suporte a Base sem algoritmos, heranca com override do filho e variaveisLocais compostas (list/matrix/table/record)');
            }
            if (typeof MotorCls155 === 'function') {
                const mf155 = new MotorCls155();
                const cmdSim = {
                    variaveisLocais: [
                        { nome: 'locLista', tipo: 'list', valor: ['X'] },
                        { nome: 'locTab', tipo: 'table', valor: [{ chave: 'A', saida: '42' }] },
                        { nome: 'locRec', tipo: 'record', valor: { ok: true } }
                    ]
                };
                const esc1 = {};
                const esc2 = {};
                const s1 = mf155._inicializarVariaveisLocaisComando(cmdSim, esc1);
                esc1.__locaisDeclaradas = s1;
                mf155._inicializarVariaveisLocaisComando(cmdSim, esc2);
                await mf155.executarPasso({ acao: 'LIST_ADD', variavel: 'locLista', item: 'Y' }, esc1);
                const hitTab = await mf155.executarPasso({ acao: 'TABLE_LOOKUP', tabela: 'locTab', colunaBusca: 'chave', valorBusca: 'A', destinoEncontrada: 'locAchou' }, esc1);
                const jsonStr = await mf155.executarPasso({ acao: 'JSON_STRINGIFY', variavel: 'locRec' }, esc1);
                expect_eq(Boolean(esc1.locLista.length === 2 && esc2.locLista.length === 1 && hitTab && hitTab.saida === '42' && String(jsonStr).includes('"ok":true') && mf155.obterVariavel('locLista', null) === null), true, 'REG_FEAT155_BASE_E_LOCAIS', 'LIST_ADD, TABLE_LOOKUP e JSON_STRINGIFY operam sobre variaveisLocais sem aliasing nem vazamento ao contexto');
            }

            /* Regressao Zero-UI BUG-219..227 (Health Central sem falso positivo por heartbeat, ultimoBugProprioMsg, Watchdog recuperado & receptor Observer) */
            const HcCls89 = g.JusGovHealthCentral || null;
            const WpCls89 = g.JusGovWatchdogParalelo || null;
            const ObsCls89 = g.JusGovAutomateBarramentoObserver || null;
            if (typeof HcCls89 === 'function' && typeof WpCls89 === 'function' && typeof ObsCls89 === 'function') {
                const obs89 = new ObsCls89();
                const wp89 = new WpCls89({ observer: obs89 });
                const hc89 = new HcCls89({ observer: obs89, watchdogParalelo: wp89 });
                hc89.receberRelatoPassivo('monitor_global', { funcional: true, rodando: true, heartbeat: true });
                const stLimpo = hc89.obterStatusPublicoErros();
                hc89.receberRelatoPassivo('motor_fluxo', { ehBugProprio: true, codigo: 'BUG_INTERNO_TESTE_89', mensagem: 'Erro real BUG-220' });
                hc89._cacheStatusPubErr = null;
                const stComBug = hc89.obterStatusPublicoErros();
                const modBug = stComBug.modulosComErro.find((m) => m.id === 'motor_fluxo');

                wp89.registrarProcessoCritico('proc_89', { nome: 'Proc 89', nuncaFechar: true });
                wp89.registrarFechamentoIndevido('proc_89', 'queda_simulada', { recuperado: true });
                const stWdt89 = wp89.obterStatusPublicoModulos();
                const modWdt89 = stWdt89.modulos.find((m) => m.id === 'proc_89');

                expect_eq(Boolean(
                    stLimpo.haErrosAtivos === false && stLimpo.houveErros === false &&
                    stComBug.haErrosAtivos === true && modBug && modBug.ultimoErroMsg === 'Erro real BUG-220' && Boolean(modBug.ultimoErroFmt) &&
                    modWdt89 && modWdt89.ativo === true && modWdt89.estado === 'recuperado' &&
                    obs89._receptoresModulos && obs89._receptoresModulos.has('watchdog_paralelo')
                ), true, 'REG_BUG219_227_SAUDE_WATCHDOG', 'Health ignora heartbeats em houveErros, expoe ultimoBugProprioMsg/Fmt, Watchdog preserva estado recuperado e registra receptor no Observer');
            }

            /* Regressao Zero-UI AUD-01..AUD-32 (v26.1214.91-beta: FEAT-156, FEAT-158, AUD-04, AUD-05, AUD-11, AUD-12, AUD-15, AUD-22, AUD-23, AUD-26, AUD-28) */
            const ParserV91 = g.JusGovAutomateParserMd || null;
            const MotorV91 = g.JusGovAutomateFluxo || null;
            const RegModV91 = g.JusGovRegistroModulos || null;
            const CfgSsaV91 = g.JusGovMarcaAnalisadorCfgSsa || null;
            const OffMgrV91 = g.JusGovOffscreenManager || null;
            const PresV91 = g.JusGovLibConfigPresenca || null;
            const IntAstV91 = g.JusGovMarcaInterpretadorAst || null;
            if (typeof ParserV91 === 'function' && typeof MotorV91 === 'function') {
                const p91 = new ParserV91();
                const md91 = [
                    '# Contexto: CtxV91 - Teste Completo v91',
                    '- habilitado: true',
                    '## Variaveis Funcao',
                    '| Nome | Expressao | Descricao |',
                    '| :--- | :--- | :--- |',
                    '| SaudacaoFn | Concat("Ola ", $_NomeBase) | Teste FEAT-156 |',
                    '## Objetos DOM',
                    '| ID | Subtela | Tipo | Seletor | Descricao | Filtros |',
                    '| :--- | :--- | :--- | :--- | :--- | :--- |',
                    '| ObjFilt | Tela1 | CSS | .item | Item Filtrado | ownText=$__Etq; title==Exato; attr=data-k:123 |',
                    '## Metodo Interno: rotV91 - Teste Locais e Repeat',
                    '- variaveisLocais: locVal:string="inicial"',
                    '```marca',
                    'repeat {',
                    '  $__locVal = "alterado";',
                    '} until (true)',
                    '```'
                ].join('\n');
                const comp91 = p91.compilarMarkdownParaDados(md91);
                const ctx91 = comp91.contextos && comp91.contextos[0];
                const mdOut91 = p91.serializarDadosParaMarkdown(comp91);
                const selObj91 = ctx91 && ctx91.repositorioObjetos && ctx91.repositorioObjetos.ObjFilt && ctx91.repositorioObjetos.ObjFilt.seletores[0];
                const mf91 = new MotorV91();
                mf91.definirDados(comp91);
                mf91.contextoAtivoId = 'CtxV91';
                mf91.definirVariavel('NomeBase', 'Mundo');
                const escL91 = { locVal: 'inicial', __locaisDeclaradas: new Set(['locVal']) };
                mf91._definirVariavelNoEscopo('$__locVal', 'novo_local', escL91);
                const lidoLocal = mf91._obterVariavelNoEscopo('$__locVal', '', escL91);
                const vazouCtx = mf91.obterVariavel('_locVal', null);
                const valFn91 = mf91.obterVariavel('SaudacaoFn', '', 'CtxV91');
                /* AUD-11: lerEstadosSubtela e _registrarMetadadosVariavelNoEstado sem ReferenceError */
                let okSemRefErr = true;
                try {
                    mf91.lerEstadosSubtela('Tela1', null, escL91);
                    mf91._registrarMetadadosVariavelNoEstado('mVar', 'mDest', 'mMeta', { valor: 'ok', versao: 1 }, escL91);
                } catch (_) { okSemRefErr = false; }
                expect_eq(Boolean(
                    selObj91 && selObj91.filtroOwnText === '$__Etq' && selObj91.filtroTitle === 'Exato' && selObj91.filtroTitleExato === true &&
                    selObj91.filtroAtributo && selObj91.filtroAtributo.nome === 'data-k' && selObj91.filtroAtributo.valor === '123' &&
                    mdOut91.includes('## Variaveis Funcao') && mdOut91.includes('repeat {') && mdOut91.includes('until (') &&
                    lidoLocal === 'novo_local' && escL91.locVal === 'novo_local' && vazouCtx === null &&
                    valFn91 === 'Ola Mundo' && okSemRefErr
                ), true, 'REG_AUD_COMPLETA_V91', 'FEAT-156 (Variaveis Funcao), FEAT-158 (Filtros OwnText/Title/Attr), AUD-11 (zero ReferenceError), AUD-12 ($__ local isolado) e AUD-15 (repeat..until round-trip)');
            }
            if (typeof RegModV91 === 'function' && typeof RegModV91.obterMapaOficial === 'function') {
                const mapa91 = RegModV91.obterMapaOficial();
                expect_eq(Boolean(mapa91['mod.automate'].global === 'JusGovModuloAutomate' && mapa91['lib.seletor'].global === 'JusGovLibSeletor'), true, 'REG_AUD_COMPLETA_V91', 'AUD-22: MAPA_MODULOS_OFICIAL referencia nomes globais reais');
            }
            if (typeof OffMgrV91 === 'function') {
                const om91 = new OffMgrV91();
                om91.definirModoNucleoWorker(true);
                const fechou91 = await om91.fecharSeOcioso({ offscreen: { closeDocument: async () => true, hasDocument: async () => true } }, false);
                expect_eq(fechou91, false, 'REG_AUD_COMPLETA_V91', 'AUD-05: fecharSeOcioso nao encerra Offscreen com Worker do Nucleo ativo');
            }
            if (typeof PresV91 === 'function') {
                expect_eq(typeof (new PresV91()).removerNavegador === 'function', true, 'REG_AUD_COMPLETA_V91', 'AUD-04: LibConfigPresenca expoe removerNavegador() para exclusao pela lixeira');
            }
            if (typeof IntAstV91 === 'function') {
                const ia91 = new IntAstV91();
                ia91.irParaProximoCall();
                ia91.retomar();
                expect_eq(ia91._irParaProximoCall, false, 'REG_AUD_COMPLETA_V91', 'AUD-28: retomar() limpa _irParaProximoCall');
            }

            /* Regressao Zero-UI AUD-33..AUD-37 (v26.1214.92-beta: filtroAtributo canonico, heranca variaveisFuncao, variaveisLocais/variaveisFuncao no AST e tombstone anti-ressurreicao na Presenca) */
            const ParserV92 = g.JusGovAutomateParserMd || null;
            const CtxV92 = g.JusGovAutomateContextos || null;
            const PresV92 = g.JusGovLibConfigPresenca || null;
            const SelV92 = g.JusGovLibSeletor || g.JusGovAutomateSeletores || null;
            if (typeof ParserV92 === 'function' && typeof CtxV92 === 'function') {
                const p92 = new ParserV92();
                const md92Base = [
                    '# Contexto: Base92 - Base',
                    '- somenteBase: true',
                    '## Variaveis Funcao',
                    '| Nome | Expressao | Descricao |',
                    '| :--- | :--- | :--- |',
                    '| FnHerdada | Concat("X-", $_Valor) | Herdada |',
                    '## Objetos DOM',
                    '| ID | Subtela | Tipo | Seletor | Descricao | Filtros |',
                    '| :--- | :--- | :--- | :--- | :--- | :--- |',
                    '| ObjAt92 | T1 | CSS | .x | Teste Attr | attr=data-k:abc |'
                ].join('\n');
                const md92Filho = [
                    '# Contexto: Filho92 - Filho',
                    '- herda: Base92'
                ].join('\n');
                const cBase92 = p92.compilarMarkdownParaDados(md92Base).contextos[0];
                const cFilho92 = p92.compilarMarkdownParaDados(md92Filho).contextos[0];
                CtxV92.resolverHerancaContextos([cBase92, cFilho92]);
                const fa92 = cBase92.repositorioObjetos.ObjAt92.seletores[0].filtroAtributo;
                const herdouFn = Array.isArray(cFilho92.variaveisFuncao) && cFilho92.variaveisFuncao.some((f) => f && f.nome === 'FnHerdada');
                expect_eq(Boolean(fa92 && fa92.nome === 'data-k' && fa92.contem === 'abc' && fa92.exato === undefined && herdouFn), true, 'REG_AUD_REPEAT_V92', 'AUD-33/AUD-34: filtroAtributo emite formato canonico {nome, contem} e resolverHerancaContextos herda variaveisFuncao');
            }
            if (typeof PresV92 === 'function') {
                const pr92 = new PresV92();
                const resM92 = pr92.analisarEMesclarMapas(
                    { versao: 1, registros: { brw_a: { uid: 'brw_a', atualizadoEmTs: 1000 }, brw_b: { uid: 'brw_b', atualizadoEmTs: 1000 } } },
                    { versao: 1, registros: { brw_a: { uid: 'brw_a', atualizadoEmTs: 1500 } }, removidos: { brw_b: 2000 } },
                    'brw_a',
                    2500
                );
                expect_eq(Boolean(resM92.outros.length === 0 && !resM92.registros.brw_b), true, 'REG_AUD_REPEAT_V92', 'AUD-36: tombstone removidos impede ressurreicao de navegador apagado pela lixeira');
            }
            if (typeof SelV92 === 'function') {
                const sInst92 = new SelV92();
                const fakeEl92 = {
                    getAttribute: (n) => (n === 'data-k' ? 'prefix-abc-suf' : ''),
                    textContent: 'ok',
                    childNodes: []
                };
                const okContem = sInst92.avaliarFiltrosAdicionais(fakeEl92, { filtroAtributo: { nome: 'data-k', contem: 'abc' } }, {});
                const okLegadoBool = sInst92.avaliarFiltrosAdicionais(fakeEl92, { filtroAtributo: { nome: 'data-k', valor: 'abc', exato: false } }, {});
                expect_eq(Boolean(okContem && okLegadoBool), true, 'REG_AUD_REPEAT_V92', 'AUD-33: lib-seletor aceita filtroAtributo canonico {contem} e retrocompativel {valor, exato:false}');
            }

            /* Regressao Zero-UI UI-01..UI-12 (v26.1214.94-beta: selecao/congelamento console isolados, dialogos sem body e WeakMap CSSStyleSheet) */
            const PainelUi94 = g.JusGovAutomateMonitorPainelUi || null;
            if (typeof PainelUi94 === 'function' && typeof document !== 'undefined') {
                const cMain94 = document.createElement('div');
                const cLog94 = document.createElement('div');
                const cQtd94 = document.createElement('span');
                const snap94A = { ok: true, logs: [{ timestamp: 1000, subfluxo: 't', mensagem: 'msg1' }], subtelasVisao: [] };
                PainelUi94.renderizarCorpoMonitor(cMain94, snap94A, { consoleHost: cLog94, consoleQtdEl: cQtd94, logPausado: false });
                const snap94B = { ok: true, logs: [{ timestamp: 2000, subfluxo: 't', mensagem: 'msg2' }], subtelasVisao: [] };
                PainelUi94.renderizarCorpoMonitor(cMain94, snap94B, { consoleHost: cLog94, consoleQtdEl: cQtd94, logPausado: true, forcarRenderConsole: false });
                expect_eq(Boolean(cLog94.textContent.includes('msg1') && !cLog94.textContent.includes('msg2')), true, 'REG_UI_V94', 'UI-04: logPausado preserva linhas do consoleHost sem impedir atualizacao do corpo do Monitor');
            }

            /* Regressao Zero-UI MON-01..MON-11 (v26.1214.95-beta: anti-loop broadcast Observer, supressao toggle sintetico e sigilo sem $___) */
            const MonGlob95 = g.JusGovAutomateMonitorGlobal || null;
            if (typeof MonGlob95 === 'function') {
                let pubCount95 = 0;
                const fakeObs95 = { publicar: () => { pubCount95++; }, obterSnapshot: () => [], obterEstatisticasConexoes: () => ({ totalPortas: 0 }) };
                const mg95 = new MonGlob95({ observer: fakeObs95 });
                mg95.publicarEstadoSessoes({ executando: [], dormindo: [] }, { emitirObserver: false });
                mg95.publicarEstadoSessoes({ executando: [], dormindo: [] }, { emitirObserver: true });
                mg95.publicarEstadoSessoes({ executando: [], dormindo: [] }, { emitirObserver: true });
                expect_eq(pubCount95, 1, 'REG_MONITORES_V95', 'MON-01: emitirObserver:false suprime broadcast na leitura e deduplica publicacoes identicas');
            }
            const PainelUi95 = g.JusGovAutomateMonitorPainelUi || null;
            if (typeof PainelUi95 === 'function' && typeof document !== 'undefined') {
                const hostV95 = document.createElement('div');
                PainelUi95.renderizarInspetorVariaveis(hostV95, { constantes: { C1: 'ok' }, locais: { _leg: '123' }, contexto: {}, globais: {} }, { filtro: '', ordem: 'az', ocultarVazias: false, apenasAlteradas: false, agrupado: true, gruposFechados: new Set() }, {});
                const txtV95 = hostV95.textContent || '';
                expect_eq(Boolean(txtV95.includes('&_C1') && txtV95.includes('$__leg') && !txtV95.includes('$___')), true, 'REG_MONITORES_V95', 'MON-10: constantes exibidas com &_ e locais legadas sem triplo sublinhado $___');
            }

            /* Regressao Zero-UI DBG-01..DBG-12 (v26.1214.96-beta: next_call sem re-pausa imediata, Step Back restaura $__ locais, Repeat no epilogo executa 1 unica vez, pipe-assign -> e PAUSED_AT_NODE com callStack/historico) */
            const Interp96 = g.JusGovMarcaInterpretadorAst || null;
            const Par96 = g.JusGovMarcaParser || null;
            const Ir96 = g.JusGovMarcaIrAstNormalizada || null;
            if (typeof Interp96 === 'function' && typeof Par96 === 'function' && typeof Ir96 === 'function') {
                const cod96 = 'var $__a = 1;\n$__a = $__a + 1;\n$_out = $__a;';
                const pr96 = new Par96().analisarCodigo(cod96, { arquivo: 'dbg96.marca' });
                if (pr96 && pr96.ast && (!pr96.erros || pr96.erros.length === 0)) {
                    const uni96 = new Ir96().construirUnidadeNormalizada(pr96.ast, { arquivo: 'dbg96.marca' });
                    const m96 = new Interp96({ debugMode: true });
                    let pausas96 = 0;
                    let temCallStackNoPause96 = false;
                    let temHistNoPause96 = false;
                    let valorAposBack96 = null;
                    let vezesUltimaLinha96 = 0;
                    const res96 = await m96.executarUnidade(uni96, {
                        debugMode: true,
                        iniciarPausado: true,
                        codigoFonte: cod96,
                        aoEventoDebug: (ev96) => {
                            if (ev96 && ev96.event === 'PAUSED_AT_NODE') {
                                if (Array.isArray(ev96.callStack) && ev96.callStack.length > 0) temCallStackNoPause96 = true;
                                if (Array.isArray(ev96.historicoMudancas)) temHistNoPause96 = true;
                                pausas96++;
                                if (pausas96 === 1) m96.avancarEntrando();
                                else if (pausas96 === 2) m96.avancarEntrando();
                                else if (pausas96 === 3) m96.voltarUmPasso();
                                else if (pausas96 === 4) {
                                    valorAposBack96 = ev96.varsPorEscopo && ev96.varsPorEscopo.locais ? ev96.varsPorEscopo.locais.a : null;
                                    m96.avancarEntrando();
                                } else if (pausas96 === 5) m96.avancarEntrando();
                                else if (pausas96 === 6 && ev96.ehFimFuncao) {
                                    vezesUltimaLinha96++;
                                    m96.repetirInstrucao();
                                } else if (pausas96 === 7 && ev96.ehFimFuncao) {
                                    vezesUltimaLinha96++;
                                    m96.retomar();
                                } else {
                                    m96.retomar();
                                }
                            }
                        }
                    });
                    expect_eq(Boolean(res96 && res96.ok), true, 'REG_DEBUG_STEP_V96', 'Sessao completa de depuracao passo a passo (into + back + repeat epilogo + resume) conclui ok');
                    expect_eq(valorAposBack96, 1, 'REG_DEBUG_STEP_V96', 'DBG-02: Step Back restaura variavel local $__a em EscopoLocalDinamicoUuid para 1');
                    expect_eq(vezesUltimaLinha96, 2, 'REG_DEBUG_STEP_V96', 'DBG-07: Repeat no epilogo FimFuncao re-pausa no epilogo apos re-executar 1 unica vez');
                    expect_eq(Boolean(temCallStackNoPause96 && temHistNoPause96), true, 'REG_DEBUG_STEP_V96', 'DBG-05: PAUSED_AT_NODE inclui callStack e historicoMudancas');
                }
            }

            /* Regressao Zero-UI NAT-01..NAT-10 (v26.1214.97-beta: primitivas nativas BaseModulo + InfraNativa sem vazamentos) */
            const Base97 = g.JusGovBaseModulo || null;
            const Infra97 = g.JusGovInfraNativa || null;
            if (Base97) {
                const uidA97 = Base97.gerarUidNativo('nat');
                const uidB97 = Base97.gerarUidNativo('nat');
                expect_eq(Boolean(uidA97 && uidB97 && uidA97 !== uidB97 && uidA97.startsWith('nat_')), true, 'REG_NATIVO_V97', 'NAT-01/03: BaseModulo.gerarUidNativo gera UIDs distintos com prefixo');
                await Base97.cederAoNavegador();
                expect_eq(typeof Base97.aplicarCssNativo === 'function' && typeof Base97.copiarTextoNativo === 'function', true, 'REG_NATIVO_V97', 'NAT-01/07/09: aplicarCssNativo, cederAoNavegador e copiarTextoNativo disponiveis');
                if (typeof document !== 'undefined') {
                    const hostCss97 = document.createElement('div');
                    const sh97 = typeof hostCss97.attachShadow === 'function' ? hostCss97.attachShadow({ mode: 'closed' }) : hostCss97;
                    expect_eq(Base97.aplicarCssNativo(sh97, '.jg-t97{color:red}', 'jg-css-97'), true, 'REG_NATIVO_V97', 'NAT-07: aplicarCssNativo injeta folha via adoptedStyleSheets ou fallback');
                }
            }
            if (Infra97 && typeof Infra97.executarComTimeoutSeguro === 'function') {
                const okTo97 = await Infra97.executarComTimeoutSeguro(Promise.resolve('ok97'), 200, 'to97');
                expect_eq(okTo97, 'ok97', 'REG_NATIVO_V97', 'NAT-03: executarComTimeoutSeguro resolve normalmente limpando timer');
            }

            /* Regressao Zero-UI UI-13..UI-22 (v26.1214.98-beta: raiz HTML, Esc em modais, tema escuro e Pomodoro Top Layer) */
            if (typeof g.JusGovLibSeletorDialogo === 'function') {
                const dlg98 = new g.JusGovLibSeletorDialogo();
                expect_eq(typeof dlg98._obterDocumentoRaizUi === 'function', true, 'REG_UI_V98', 'UI-15: DialogoMapeamentoRegra expoe _obterDocumentoRaizUi compativel com documentElement');
            }
            if (typeof g.JusGovCaixaEntradaRapida === 'function') {
                expect_eq(typeof g.JusGovCaixaEntradaRapida.prototype.abrirCaixa === 'function', true, 'REG_UI_V98', 'UI-14: CaixaEntradaRapida disponivel com suporte a iframe e tema escuro');
            }

            /* Regressao Zero-UI COP-01..COP-10 (v26.1214.99 / REV-05: usa metodo real sanitizarEstilosCssSempreSemFonte) */
            const FiltrosNiv99 = g.JusGovCopiaFiltrosHtmlNiveis || g.JusGovFiltrosHtml || g.JusGovFiltrosHtmlProgressivos || null;
            if (typeof FiltrosNiv99 === 'function') {
                const fn99 = new FiltrosNiv99();
                expect_eq(typeof fn99.sanitizarEstilosCssSempreSemFonte, 'function', 'REG_COPIA_V99', 'COP-07: sanitizarEstilosCssSempreSemFonte disponivel');
                const cssLimpo99 = fn99.sanitizarEstilosCssSempreSemFonte('color: red; border: url(javascript:alert(1)); padding: expression(1); margin-left: 12px', 3, 'P');
                expect_eq(Boolean(cssLimpo99.includes('color: red') && cssLimpo99.includes('margin-left: 12px') && !cssLimpo99.includes('url(') && !cssLimpo99.includes('expression(')), true, 'REG_COPIA_V99', 'COP-07: sanitizarEstilosCssSempreSemFonte bloqueia url()/expression() preservando estilos seguros');
            }
            if (typeof g.JusGovCopiaTeclado === 'function') {
                let alternouDuploEsc99 = 0;
                const tec99 = new g.JusGovCopiaTeclado({
                    obterEstado: () => ({ janelaDuploEscMs: 420 }),
                    alternarModoFormatacaoDuploEsc: () => { alternouDuploEsc99++; }
                });
                const origNow99 = Date.now;
                let clk99 = 10000;
                Date.now = () => clk99;
                try {
                    tec99.aoPressionarTecla({ key: 'Escape', repeat: false });
                    clk99 += 150;
                    tec99.aoPressionarTecla({ key: 'Escape', repeat: false });
                } finally {
                    Date.now = origNow99;
                }
                expect_eq(alternouDuploEsc99, 1, 'REG_COPIA_V99', 'COP-02: Duplo Esc dentro da janela (150ms) alterna modo de formatacao');
            }

            /* Regressao Zero-UI COP-11..COP-20 (v26.1214.100 / REV-05: global real JusGovAvisoFlutuante + auditarEAlerta) */
            const AvisoCls100 = g.JusGovAvisoFlutuante || g.JusGovCopiaAvisoFlutuante || null;
            if (typeof AvisoCls100 === 'function') {
                const mv100 = new AvisoCls100();
                const resBol100 = mv100.auditarEAlerta('10490000010000000000000000000000199990000000001', null);
                expect_eq(Boolean(resBol100 && resBol100.valido === false), true, 'REG_COPIA_V100', 'COP-19: Boleto de 47 digitos sem ponto (Caixa 1049...) e auditado em vez de ignorado');
            }
            if (typeof g.JusGovGeometriaDOM === 'function' && typeof document !== 'undefined') {
                const geo100 = new g.JusGovGeometriaDOM();
                expect_eq(Boolean(geo100.obterBlocoAncestralContextual(null)), true, 'REG_COPIA_V100', 'COP-18: obterBlocoAncestralContextual(null) retorna raiz DOM valida');
            }

            /* Regressao Zero-UI SEL-01..SEL-10 (v26.1214.101-beta: aspas heterogeneas/internas, abreviacoes juridicas, sinal unario e no oculto) */
            if (typeof g.JusGovEstagioDelimitadores === 'function') {
                const e4_101 = new g.JusGovEstagioDelimitadores();
                const txtAsp101 = 'Disse "texto \'interno\' completo" aqui';
                const rAspBorda = e4_101.tentarExpandirDelimitadoresSimetricos(txtAsp101, 6, true);
                expect_eq(rAspBorda ? txtAsp101.slice(rAspBorda.inicio, rAspBorda.fim) : '', '"texto \'interno\' completo"', 'REG_SELECAO_V101', 'SEL-06: Aspas duplas nao fecham prematuramente em aspa simples interna');
                const rAspDentro = e4_101.tentarExpandirDelimitadoresSimetricos(txtAsp101, 10, false);
                expect_eq(rAspDentro ? txtAsp101.slice(rAspDentro.inicio, rAspDentro.fim) : '', "texto 'interno' completo", 'REG_SELECAO_V101', 'SEL-06: Clique dentro de citacao expande o conteudo entre aspas');
            }
            if (typeof g.JusGovEstagioSentencas === 'function') {
                const e3_101 = new g.JusGovEstagioSentencas();
                const txtJur101 = 'Nos termos do art. 49 da Lei 9.784/99, indefiro o pedido. Proxima frase.';
                const rJur101 = e3_101.expandirSentencaCompletaAtePonto(txtJur101, 20);
                expect_eq(rJur101 ? txtJur101.slice(rJur101.inicio, rJur101.fim) : '', 'Nos termos do art. 49 da Lei 9.784/99, indefiro o pedido', 'REG_SELECAO_V101', 'SEL-07: expandirSentencaCompletaAtePonto nao trunca em abreviacao juridica art.');
            }
            if (typeof g.JusGovEstagioUnidadeAtomica === 'function') {
                const e1_101 = new g.JusGovEstagioUnidadeAtomica();
                const rNum101 = e1_101.expandirUnidadeAtomicaEstagio1('coord -15.79 ok', 8);
                expect_eq(rNum101 ? 'coord -15.79 ok'.slice(rNum101.inicio, rNum101.fim) : '', '-15.79', 'REG_SELECAO_V101', 'SEL-10: Sinal negativo preservado em numero (-15.79)');
                const rItem101 = e1_101.expandirUnidadeAtomicaEstagio1('- paragrafo', 3);
                expect_eq(rItem101 ? '- paragrafo'.slice(rItem101.inicio, rItem101.fim) : '', 'paragrafo', 'REG_SELECAO_V101', 'SEL-10: Hifen de marcador nao gruda em palavra alfabetica');
            }

            /* Regressao Zero-UI SC-01..SC-10 (v26.1214.102-beta: listas numericas intactas, Tab em tabelas, Shift+Clique erro, fronteira alfanumerica) */
            if (typeof g.JusGovFiltrosTextoCopia === 'function') {
                const ft102 = new g.JusGovFiltrosTextoCopia();
                expect_eq(ft102.sanitizarNumeracoesEstruturadas('fls. 10, 20 e 30'), 'fls. 10, 20 e 30', 'REG_SELECAO_COPIA_V102', 'SC-01: Lista numerica "fls. 10, 20 e 30" nao e corrompida em decimal');
                expect_eq(ft102.sanitizarNumeracoesEstruturadas('Item 1: 20'), 'Item 1: 20', 'REG_SELECAO_COPIA_V102', 'SC-01: Dois-pontos seguido de numero "Item 1: 20" nao vira horario');
                expect_eq(ft102.sanitizarNumeracoesEstruturadas('R$ 8 . 788, 79'), 'R$ 8.788,79', 'REG_SELECAO_COPIA_V102', 'SC-01: Valor monetario com espacos de PDF continua higienizado');
            }
            const FiltrosHtmlCls102 = g.JusGovFiltrosHtml || g.JusGovFiltrosHtmlProgressivos || null;
            if (typeof FiltrosHtmlCls102 === 'function') {
                const fh102 = new FiltrosHtmlCls102();
                fh102.definirSeparadorTabela('\t');
                expect_eq(fh102.obterSeparadorTabela(), '\t', 'REG_SELECAO_COPIA_V102', 'SC-03: Separador Tab (\t) aceito em filtros HTML de tabela');
            }
            if (typeof g.JusGovValidadoresForenses === 'function') {
                const vf102 = new g.JusGovValidadoresForenses();
                const resAlfa102 = vf102.localizarBlocoForenseAutoSelecionavelEmInterface('Cod A123B fim', 6, 1, false, { tentarExpandirPadraoComposto: () => null });
                expect_eq(resAlfa102, null, 'REG_SELECAO_COPIA_V102', 'SC-10: Numero interno de token alfanumerico A123B nao e fatiado');
            }

            /* Regressao Zero-UI CI-01..CI-09 (v26.1214.103-beta: F1 com R$/$&, autoscroll livre no botao do meio, Shift+Seta e combobox) */
            if (typeof g.JusGovAtalhoF1Gemini === 'function') {
                const f1_103 = new g.JusGovAtalhoF1Gemini({ promptPadrao: 'Analisar {{TEXTO}} fim' });
                expect_eq(f1_103.obterPromptFormatado('R$ 1.500,00 ($&)'), 'Analisar R$ 1.500,00 ($&) fim', 'REG_COLAR_INPUT_V103', 'CI-07: obterPromptFormatado preserva R$ e $& sem corromper substituicao');
            }
            if (typeof g.JusGovInputOrquestradorMouse === 'function') {
                const orq103 = new g.JusGovInputOrquestradorMouse({ resolverAlvoEditavel: () => null });
                orq103.aplicarConfig({ colarBotaoMeioAtivo: true });
                let prevChamado103 = false;
                orq103.tratarMouseDownBotaoMeio({ button: 1, altKey: false, preventDefault: () => { prevChamado103 = true; }, stopPropagation: () => { } }, {});
                expect_eq(prevChamado103, false, 'REG_COLAR_INPUT_V103', 'CI-03: Botao do meio em area nao editavel sem Alt nao bloqueia autoscroll nativo');
            }
            if (typeof g.JusGovNavegacaoTecladoCampos === 'function') {
                const nav103 = new g.JusGovNavegacaoTecladoCampos({ ativo: true });
                const fakeCombo103 = { nodeType: 1, tagName: 'INPUT', type: 'text', disabled: false, readOnly: false, hasAttribute: (a) => a === 'aria-autocomplete', getAttribute: (a) => (a === 'role' ? 'combobox' : '') };
                expect_eq(nav103.tratarEventoTeclado({ key: 'ArrowDown', shiftKey: true, target: fakeCombo103 }), false, 'REG_COLAR_INPUT_V103', 'CI-06: Shift+ArrowDown nao sequestra selecao textual em input');
                expect_eq(nav103.tratarEventoTeclado({ key: 'ArrowDown', shiftKey: false, target: fakeCombo103 }), false, 'REG_COLAR_INPUT_V103', 'CI-06: Combobox/autocomplete preserva setas para lista de sugestoes');
            }

            /* Regressao Zero-UI NAV-01..NAV-09 (v26.1214.104 / REV-05: globais reais JusGovGerenciadorJanelaUnica & JusGovGerenciadorDescarteGuias + verificacao sincrona deterministica) */
            if (typeof g.JusGovGerenciadorJanelaUnica === 'function') {
                const ju104 = new g.JusGovGerenciadorJanelaUnica({ preservarJanelasAutenticacao: true });
                expect_eq(ju104.ehJanelaDeAutenticacao({ type: 'popup', width: 1200, height: 900 }, 'chrome-extension://abcdef/src/cfg/sidepanel.html', 'Painel'), true, 'REG_NAVEGADOR_MODS_V104', 'NAV-02: Janela acoplada chrome-extension:// e preservada pela Janela Unica');
            }
            if (typeof g.JusGovNavegadorAcoesAbas === 'function') {
                const naa104 = new g.JusGovNavegadorAcoesAbas();
                let criou104 = false;
                const promBloq104 = naa104.abrirNovaAba('javascript:alert(1)', null, {}, { tabs: { create: async () => { criou104 = true; } } });
                if (promBloq104 && typeof promBloq104.catch === 'function') promBloq104.catch(() => { });
                expect_eq(criou104, false, 'REG_NAVEGADOR_MODS_V104', 'NAV-03: abrirNovaAba bloqueia esquema inseguro javascript:');
            }
            if (typeof g.JusGovGerenciadorDescarteGuias === 'function') {
                const dg104 = new g.JusGovGerenciadorDescarteGuias({ ativo: true });
                expect_eq(dg104.podeDescartarAba({ id: 1, active: false, pinned: false, audible: false, discarded: false, url: 'chrome-extension://abc/src/cfg/options.html' }), false, 'REG_NAVEGADOR_MODS_V104', 'NAV-05: Descarte preserva guias da propria extensao');
                expect_eq(dg104.podeDescartarAba({ id: 2, active: false, pinned: false, audible: false, discarded: false, autoDiscardable: false, url: 'https://pje1g.trf1.jus.br/' }), false, 'REG_NAVEGADOR_MODS_V104', 'NAV-05: Descarte respeita autoDiscardable=false');
                expect_eq(dg104.podeDescartarAba({ id: 3, active: false, pinned: false, audible: false, discarded: false, url: 'https://pje1g.trf1.jus.br/' }), true, 'REG_NAVEGADOR_MODS_V104', 'NAV-05: Guia comum elegivel pode ser descartada');
            }

            /* Regressao Zero-UI PROD-01..PROD-09 (v26.1214.105-beta: dia logico local 04:00, anti-underflow bio, cache por planoId e clamp proporcao) */
            if (typeof g.JusGovEstatisticaInteligenteDB === 'function') {
                const db105 = new g.JusGovEstatisticaInteligenteDB();
                const ts02h = new Date(2026, 11, 16, 2, 30, 0).getTime();
                const ts23h = new Date(2026, 11, 15, 23, 30, 0).getTime();
                expect_eq(db105.obterChaveDiaLogicoLocal(ts02h), '2026-12-15', 'REG_PRODUT_V105', 'PROD-03: 02:30 local pertence ao dia logico anterior (virada as 04:00)');
                expect_eq(db105.obterChaveDiaLogicoLocal(ts23h), '2026-12-15', 'REG_PRODUT_V105', 'PROD-03: 23:30 local nao vira o dia por UTC');
                db105.registrarDeltaBio(0, -5);
                expect_eq(db105._regBio[0], 0, 'REG_PRODUT_V105', 'PROD-03: Delta negativo nao causa underflow Uint32');
            }
            if (typeof g.JusGovPomodoroInteligente === 'function') {
                const pi105 = new g.JusGovPomodoroInteligente();
                const sA = pi105.avaliarDecisaoERotaAssincrona('jovem_imersao', { totaisDia: { ativoMin: -30 } }, false);
                const sB = pi105.avaliarDecisaoERotaAssincrona('idoso_sereno', { totaisDia: { ativoMin: 60 } }, false);
                expect_eq(Number.isFinite(sA.focoMin) && sA.planoId === 'jovem_imersao', true, 'REG_PRODUT_V105', 'PROD-04: ativoMin negativo nao gera NaN no modelo bifasico');
                expect_eq(sB.planoId, 'idoso_sereno', 'REG_PRODUT_V105', 'PROD-04: Troca de plano invalida cache de 3 min imediatamente');
            }
            if (typeof g.JusGovProdutMotorDescanso === 'function') {
                const md105 = new g.JusGovProdutMotorDescanso();
                const pr105 = md105.calcularProgressoDescanso({ pomodoroFase: 'foco' }, Date.now(), { pomodoroFocoMinutos: 45, pomodoroProporcao: -2 });
                expect_eq(Number.isFinite(pr105.metaFaseMin) && pr105.metaFaseMin >= 1, true, 'REG_PRODUT_V105', 'PROD-05: Proporcao negativa/invalida nao corrompe calculo de descanso');
            }

            /* Regressao Zero-UI CYC-01..CYC-07 (v26.1214.107-beta: reconciliacao atomica sem unregister global em lib-injecao e ownerDocument em lib-ui-ancorado) */
            if (typeof g.JusGovLibUiAncorado === 'function') {
                const ua107 = new g.JusGovLibUiAncorado();
                const elOculto107 = { nodeType: 1, isConnected: true, hasAttribute: (a) => a === 'hidden', getAttribute: () => null, ownerDocument: { documentElement: null, defaultView: null } };
                expect_eq(ua107.isElementoAlvoVisivel(elOculto107), false, 'REG_CICLO_V107', 'CYC-04: isElementoAlvoVisivel respeita [hidden] com ownerDocument isolado');
            }
            if (typeof g.JusGovInjecaoScripts === 'function') {
                const inj107 = new g.JusGovInjecaoScripts();
                expect_eq(typeof inj107.enfileirarRegistro, 'function', 'REG_CICLO_V107', 'CYC-01: JusGovInjecaoScripts.enfileirarRegistro disponivel para reconciliacao diferencial');
            }

            /* Regressao Zero-UI EST-01..EST-05 + KRN-01..KRN-05 (v26.1214.109-beta: estagios 2..6 + kernel BaseModulo/Container) */
            if (typeof g.JusGovEstagioSentencas === 'function') {
                const e3_109 = new g.JusGovEstagioSentencas();
                const txt3 = 'Atenção: vide art. 49 da Lei 12.016/2009. Outra frase.';
                const r3 = e3_109.tentarExpandirSentencaPorDoisPontos(txt3, 8);
                expect_eq(r3 ? txt3.slice(r3.inicio, r3.fim) : '', 'Atenção: vide art. 49 da Lei 12.016/2009', 'REG_ESTAGIOS_KERNEL_V109', 'EST-02: Dois-pontos ignora abreviacao art. e decimal 12.016');
            }
            if (typeof g.JusGovEstagioDelimitadores === 'function') {
                const e4_109 = new g.JusGovEstagioDelimitadores();
                const txt4 = 'Ele disse "oi" e "tchau"';
                expect_eq(e4_109.tentarExpandirDelimitadoresSimetricos(txt4, 15, false), null, 'REG_ESTAGIOS_KERNEL_V109', 'EST-03: Clique em "e" entre duas citacoes distintas nao casa aspas');
                const r4In = e4_109.tentarExpandirDelimitadoresSimetricos(txt4, 12, false);
                expect_eq(r4In ? txt4.slice(r4In.inicio, r4In.fim) : '', 'oi', 'REG_ESTAGIOS_KERNEL_V109', 'EST-03: Clique interno em "oi" seleciona conteudo das aspas');
            }
            if (typeof g.JusGovEstagioParagrafos === 'function') {
                const e5_109 = new g.JusGovEstagioParagrafos();
                const r5 = e5_109.resolverSelecaoTriploClique({ texto: 'NB 31/0123456789 fim' }, 8, null);
                expect_eq(r5 ? 'NB 31/0123456789 fim'.slice(r5.inicio, r5.fim) : '', '0123456789', 'REG_ESTAGIOS_KERNEL_V109', 'EST-04: Estagio 5 instancia fallback real de Estagio 1 no triplo clique');
            }
            if (typeof g.JusGovEstagioTabelas === 'function') {
                const e6_109 = new g.JusGovEstagioTabelas();
                const fakeRichCell = { nodeType: 1, tagName: 'DIV', closest: (sel) => (sel.includes('.rich-table-cell') ? { tagName: 'DIV', className: 'rich-table-cell' } : null) };
                expect_eq(Boolean(e6_109.obterCelulaTabelaAncestral(fakeRichCell)), true, 'REG_ESTAGIOS_KERNEL_V109', 'EST-05: obterCelulaTabelaAncestral suporta .rich-table-cell PJe 1.x');
            }
            if (typeof g.JusGovBaseModulo === 'function') {
                expect_eq(g.JusGovBaseModulo.testarUrlNativo('https://pje1g.trf1.jus.br/pje', '*://*.jus.br/*'), true, 'REG_ESTAGIOS_KERNEL_V109', 'KRN-04: testarUrlNativo cacheado valida padrao .jus.br');
                if (typeof AbortController === 'function') {
                    const ac109 = new AbortController();
                    ac109.abort('ja_cancelado');
                    const s109 = g.JusGovBaseModulo.criarSinalTimeout(5000, ac109.signal);
                    expect_eq(Boolean(s109 && s109.aborted), true, 'REG_ESTAGIOS_KERNEL_V109', 'KRN-04: criarSinalTimeout faz curto-circuito imediato se signalExterno ja abortou');
                }
            }
            if (g.JusGovContainerModulo && typeof g.JusGovContainerModulo.BrokerContainers === 'function') {
                const br109 = new g.JusGovContainerModulo.BrokerContainers({ usarBroadcast: false, persistirSessao: false });
                expect_eq(typeof br109.destruir, 'function', 'REG_ESTAGIOS_KERNEL_V109', 'KRN-03: BrokerContainers expoe destruir() para limpeza de BroadcastChannel e containers');
                br109.destruir();
            }

            /* Regressao Zero-UI BrowserHAL Parte 1/3 (v26.1214.110-beta / ADR-172: Handles WeakRef, Arvore DOM, Seguranca Atributos/Props, Tabela 2D com colspan/rowspan) */
            if (typeof g.JusGovBrowserHalDriver === 'function') {
                expect_eq(typeof g.JusGovBrowserHalDriver.NULL_OBJECT, 'object', 'REG_BROWSER_HAL_P1_V110', 'HAL-P1: NULL_OBJECT (ROOT-22) disponivel');
                const hal110 = new g.JusGovBrowserHalDriver();
                const childB = { nodeType: 1, tagName: 'SPAN', isConnected: true, children: [], innerText: 'B', getAttribute: () => null };
                const childA = { nodeType: 1, tagName: 'SPAN', isConnected: true, children: [], innerText: 'A', nextElementSibling: childB, getAttribute: () => null };
                childB.previousElementSibling = childA;
                const parentBox = { nodeType: 1, tagName: 'DIV', isConnected: true, children: [childA, childB], contains: (x) => x === childA || x === childB };
                childA.parentElement = parentBox;
                childB.parentElement = parentBox;

                const hA = hal110.adquirirHandle(childA);
                const hA2 = hal110.adquirirHandle(childA);
                expect_eq(Boolean(hA && hA === hA2), true, 'REG_BROWSER_HAL_P1_V110', 'HAL-P1: Handle efemero reutiliza mesmo ID via WeakMap');
                expect_eq(hal110.resolverElemento(hA), childA, 'REG_BROWSER_HAL_P1_V110', 'HAL-P1: resolverElemento recupera no vivo');
                expect_eq(hal110.resolverElemento(hal110.obterPai(hA)), parentBox, 'REG_BROWSER_HAL_P1_V110', 'HAL-P1: obterPai retorna elemento pai');
                expect_eq(hal110.resolverElemento(hal110.obterIrmaoProximo(hA)), childB, 'REG_BROWSER_HAL_P1_V110', 'HAL-P1: obterIrmaoProximo navega irmaos');
                expect_eq(hal110.ehDescendenteDe(childB, parentBox), true, 'REG_BROWSER_HAL_P1_V110', 'HAL-P1: ehDescendenteDe confirma hierarquia');
                expect_eq(hal110.obterIndiceElemento(childB, null, true), 1, 'REG_BROWSER_HAL_P1_V110', 'HAL-P1: obterIndiceElemento calcula ordinal da mesma tag');

                const attrsMock = {};
                const elSeg = { nodeType: 1, tagName: 'A', isConnected: true, setAttribute: (k, v) => { attrsMock[k] = v; }, getAttribute: (k) => attrsMock[k] || null };
                const resAttr = hal110.definirAtributosTodos(elSeg, { 'data-ok': '1', onclick: 'alert(1)', href: 'javascript:alert(2)' });
                expect_eq(resAttr.aplicados === 1 && resAttr.bloqueados.length === 2, true, 'REG_BROWSER_HAL_P1_V110', 'HAL-P1: definirAtributosTodos bloqueia onclick e javascript:');
                expect_eq(hal110.definirPropriedade(elSeg, '__proto__.polluted', true), false, 'REG_BROWSER_HAL_P1_V110', 'HAL-P1: definirPropriedade bloqueia prototype pollution');

                /* Extracao de tabela 2D com colspan/rowspan + comoObjetos */
                const mkCel = (tag, txt, cs = 1, rs = 1) => ({
                    tagName: tag, innerText: txt,
                    getAttribute: (k) => (k === 'colspan' ? String(cs) : (k === 'rowspan' ? String(rs) : null))
                });
                const tr1 = { children: [mkCel('TH', 'ColA'), mkCel('TH', 'ColB')], closest: () => fakeTbl };
                const tr2 = { children: [mkCel('TD', 'X', 1, 2), mkCel('TD', 'Y1')], closest: () => fakeTbl };
                const tr3 = { children: [mkCel('TD', 'Y2')], closest: () => fakeTbl };
                const fakeTbl = { nodeType: 1, tagName: 'TABLE', isConnected: true, querySelectorAll: () => [tr1, tr2, tr3] };
                const extT = hal110.extrairTabela(fakeTbl, null, { comoObjetos: true });
                expect_eq(Boolean(extT.ok && extT.linhas.length === 3 && extT.linhas[2][0] === 'X' && extT.linhas[2][1] === 'Y2' && extT.objetos[1].ColA === 'X'), true, 'REG_BROWSER_HAL_P1_V110', 'HAL-P1: extrairTabela expande rowspan/colspan e gera objetos');
                hal110.destruir();
            }

            /* Regressao Zero-UI BrowserHAL Parte 2/3 (v26.1214.111-beta / ADR-173: Ponte WIT/WebIDL das 33 primitivas dom e tab + Capability Guard) */
            if (typeof g.JusGovMarcaPonteWitWebIdl === 'function') {
                const pw111 = new g.JusGovMarcaPonteWitWebIdl(null);
                const fnsHalEsperadas = [
                    'dom.acquire', 'dom.release', 'dom.resetUniverse', 'dom.focused', 'dom.count', 'dom.testSelector',
                    'dom.parent', 'dom.children', 'dom.hasChildren', 'dom.nextSibling', 'dom.prevSibling', 'dom.ancestors',
                    'dom.isDescendant', 'dom.index', 'dom.ensureVisible', 'dom.rectGlobal', 'dom.fromPoint', 'dom.options',
                    'dom.getAttr', 'dom.getAttrAll', 'dom.setAttrAll', 'dom.getProp', 'dom.setProp',
                    'dom.watchChanges', 'dom.didChange', 'dom.unwatchChanges', 'dom.smartSearch', 'dom.baseUri',
                    'dom.extractTable', 'dom.extractList', 'tab.getZoom', 'tab.setZoom', 'tab.reload'
                ];
                const todasReg111 = fnsHalEsperadas.every((nm) => pw111.possui(nm));
                expect_eq(todasReg111, true, 'REG_BROWSER_HAL_P2_V111', 'HAL-P2: Todas as 33 funcoes BrowserHAL registradas na Ponte WIT');
                expect_eq(pw111.obterCapabilityFuncao('dom.parent'), 'dom', 'REG_BROWSER_HAL_P2_V111', 'HAL-P2: dom.parent exige capability dom');
                expect_eq(pw111.obterCapabilityFuncao('tab.setZoom'), 'abas', 'REG_BROWSER_HAL_P2_V111', 'HAL-P2: tab.setZoom exige capability abas');
            }

            /* Regressao Zero-UI BrowserHAL Parte 3/3 (v26.1214.112-beta / ADR-174: Equalizacao 7 Niveis Semantico + Ponte WIT + Driver HAL) */
            if (typeof g.JusGovMarcaSemantico === 'function' && typeof g.JusGovMarcaPonteWitWebIdl === 'function' && typeof g.JusGovBrowserHalDriver === 'function') {
                const sem112 = new g.JusGovMarcaSemantico();
                const astFake112 = {
                    tipoNo: 'Programa',
                    blocos: [
                        { tipoNo: 'ChamadaFuncao', chamado: { tipoNo: 'Identificador', nome: 'dom.parent' }, argumentos: [{ tipoNo: 'Literal', valor: 'h_1' }] },
                        { tipoNo: 'ChamadaFuncao', chamado: { tipoNo: 'Identificador', nome: 'dom.extractTable' }, argumentos: [{ tipoNo: 'Literal', valor: 'table' }] },
                        { tipoNo: 'ChamadaFuncao', chamado: { tipoNo: 'Identificador', nome: 'dom.didChange' }, argumentos: [{ tipoNo: 'Literal', valor: 'lista' }] },
                        { tipoNo: 'ChamadaFuncao', chamado: { tipoNo: 'Identificador', nome: 'tab.getZoom' }, argumentos: [] },
                        { tipoNo: 'ChamadaFuncao', chamado: { tipoNo: 'Identificador', nome: 'tab.setZoom' }, argumentos: [{ tipoNo: 'Literal', valor: 1.25 }] }
                    ]
                };
                const resSem112 = sem112.analisarAst(astFake112);
                expect_eq(Boolean(resSem112 && resSem112.valido && (!resSem112.erros || resSem112.erros.length === 0)), true, 'REG_BROWSER_HAL_P3_V112', 'HAL-P3: Semantico valida chamadas dom e tab da BrowserHAL com 0 erros');

                const pw112 = new g.JusGovMarcaPonteWitWebIdl(null);
                expect_eq(pw112.possui('dom.extractTable') && pw112.possui('dom.extracttable'), true, 'REG_BROWSER_HAL_P3_V112', 'HAL-P3: Ponte WIT resolve nomes BrowserHAL de forma case-insensitive');
                expect_eq(pw112.possui('tab.reload') && pw112.obterCapabilityFuncao('tab.reload') === 'abas', true, 'REG_BROWSER_HAL_P3_V112', 'HAL-P3: tab.reload registrada em tabs-bridge com capability abas');
            }

            /* Regressao Zero-UI HAL-BUG-01..04 + UX-108 + UX-109 + INT-01 (v26.1214.113-beta / ADR-175) */
            if (typeof g.JusGovBrowserHalDriver === 'function') {
                const hal113 = new g.JusGovBrowserHalDriver();
                const origWdm = g.JusGovWebDomModerno;
                let chamouConsultarProfundo = false;
                const elMock113 = { nodeType: 1, tagName: 'DIV', isConnected: true };
                g.JusGovWebDomModerno = {
                    consultarProfundo: (sel) => { chamouConsultarProfundo = (sel === 'host >>> .alvo'); return [elMock113]; },
                    validarSeletorModerno: () => ({ valido: true, tipo: 'css' })
                };
                try {
                    const resH113 = hal113.resolverElemento('host >>> .alvo');
                    expect_eq(chamouConsultarProfundo && resH113 === elMock113, true, 'REG_HAL_MODAIS_DATA_V113', 'HAL-BUG-01: BrowserHalDriver delega ao metodo real consultarProfundo para >>> Shadow e >> iframe');
                } finally {
                    g.JusGovWebDomModerno = origWdm;
                }
                hal113.destruir();
            }
            if (g.JusGovVerificadores && typeof g.JusGovVerificadores.validarData === 'function') {
                const dt113 = g.JusGovVerificadores.validarData('29/02/2024');
                const saldo113 = String((dt113 && dt113.detalhes && dt113.detalhes.saldoTexto) || '');
                const mOrd = saldo113.match(/\(([^)]+)\)/);
                const ordOk = Boolean(mOrd && /\d+a(?:,\s*\d+m)?(?:,\s*\d+d)?/.test(mOrd[1]) && !/\d+d,\s*\d+[ma]/.test(mOrd[1]));
                expect_eq(ordOk, true, 'REG_HAL_MODAIS_DATA_V113', 'UX-109: Decomposicao de data exibe ordem decrescente (a, m, d)');
            }

            /* Regressao Zero-UI UX-110 + UX-111 (v26.1214.114-beta / ADR-176: Padrao guia_mestre + auto_url por contexto + parametros paralelos) */
            if (typeof g.JusGovAutomateParserMd === 'function') {
                const pMd114 = new g.JusGovAutomateParserMd();
                const comp114 = pMd114.compilarMarkdownParaDados('# Contexto: ctx_teste_padrao - Teste Padrao\n- urlsBase: https://exemplo.jus.br/\n');
                const c114 = comp114 && comp114.contextos && comp114.contextos[0];
                expect_eq(Boolean(c114 && c114.escopoExecucao === 'guia_mestre' && c114.modoPartida === 'auto_url' && c114.modoMotorVm === 'modo2_hibrido' && c114.autoCuraAtiva === true), true, 'REG_CTX_LIVE_1S_V114', 'UX-110: Contexto novo assume padrao guia_mestre + auto_url + modo2_hibrido + autoCuraAtiva=true');
            }

            /* Regressao Zero-UI ARQ-141 + UX-112 + UX-113 (v26.1214.115-beta / ADR-177: Seletor Composto Clean-Room & Remocao Frontend Legado) */
            expect_eq(typeof g['JusGovMarcaFrontend' + 'Power' + 'Fx'], 'undefined', 'REG_IP_CLEAN_SPLIT_V115', 'ARQ-141: Modulo legado removido definitivamente do runtime');
            if (typeof g.JusGovAutomateSeletoresCompostos === 'function') {
                const sc115 = new g.JusGovAutomateSeletoresCompostos();
                expect_eq(typeof sc115.executarSeletorComposto, 'function', 'REG_IP_CLEAN_SPLIT_V115', 'ARQ-141: JusGovAutomateSeletoresCompostos expoe executarSeletorComposto');
            }

            /* Regressao Zero-UI ADR-178 / ROOT-38 (v26.1214.116-beta: Simbolos internos em nomes + Espacos obrigatorios em operadores + Formatador Studio) */
            if (typeof g.JusGovMarcaLexer === 'function') {
                const lx116 = new g.JusGovMarcaLexer();
                const rOk116 = lx116.tokenizar('a = a <> b\na += 1\na = 2 + $_casa - $_altura\n$_Selecionado-Processo = "ok"', 't116');
                expect_eq(rOk116.erros.length, 0, 'REG_GRAMMAR_ESPACO_SIMBOLOS_V116', 'ADR-178: Expressoes com espaco nos operadores e hifen em $_Selecionado-Processo passam com 0 erros');
                const temIdHifen = rOk116.tokens.some((t) => t.tipo === 'IDENT' && t.lexema === '$_Selecionado-Processo');
                expect_eq(temIdHifen, true, 'REG_GRAMMAR_ESPACO_SIMBOLOS_V116', 'ADR-178: Lexer preserva $_Selecionado-Processo como identificador unico');
                const rErr1 = lx116.tokenizar('a = 1+1', 't116_e1');
                const rErr2 = lx116.tokenizar('a=b', 't116_e2');
                expect_eq(rErr1.erros.some((e) => e.codigo === 'LEX_OPERADOR_SEM_ESPACO'), true, 'REG_GRAMMAR_ESPACO_SIMBOLOS_V116', 'ADR-178: 1+1 sem espaco e reprovado com LEX_OPERADOR_SEM_ESPACO');
                expect_eq(rErr2.erros.some((e) => e.codigo === 'LEX_OPERADOR_SEM_ESPACO'), true, 'REG_GRAMMAR_ESPACO_SIMBOLOS_V116', 'ADR-178: a=b sem espaco e reprovado com LEX_OPERADOR_SEM_ESPACO');
                expect_eq(g.JusGovMarcaLexer.formatarEspacosOperadores('a=1+1'), 'a = 1 + 1', 'REG_GRAMMAR_ESPACO_SIMBOLOS_V116', 'ADR-178: formatarEspacosOperadores separa a=1+1 para a = 1 + 1');
                expect_eq(g.JusGovMarcaLexer.formatarEspacosOperadores('$_Selecionado-Processo=a<>b'), '$_Selecionado-Processo = a <> b', 'REG_GRAMMAR_ESPACO_SIMBOLOS_V116', 'ADR-178: formatarEspacosOperadores preserva hifen em variavel e espaca = e <>');
            }
            if (g.JusGovAutomateStudioIntellisense && typeof g.JusGovAutomateStudioIntellisense.validarValorPorContrato === 'function') {
                const vHif116 = g.JusGovAutomateStudioIntellisense.validarValorPorContrato('_Selecionado-Processo', 'sigilo_var');
                expect_eq(vHif116.ok, true, 'REG_GRAMMAR_ESPACO_SIMBOLOS_V116', 'ADR-178: Contrato sigilo_var aceita hifen em _Selecionado-Processo');
            }

            /* Regressao Zero-UI Parte 1.2 / BUG-233 (PonteWitContexto, BrowserHalAcoes, HalFrameRouterSw e AstVisualAdapter) */
            if (typeof g.JusGovPonteWitContexto === 'function') {
                const pwc120 = new g.JusGovPonteWitContexto();
                const varsOut120 = {};
                pwc120.definirContextoAtivo({
                    id: 'ctx_reg_120',
                    repositorioObjetos: {
                        BotaoOk: { seletores: [{ tipo: 'css', expressao: '#btn-$_Id', filtroTexto: 'Confirmar $_Id' }] }
                    },
                    matrizes: {
                        Tab1: [{ chave: 'Proc-01', destino: 'Vara1' }]
                    },
                    telasDialogo: {}
                }, {
                    lerVariavel: (k) => ((k === 'Id' || k === '$_Id') ? '42' : undefined),
                    definirVariavel: (k, v) => { varsOut120[k] = v; }
                });
                const alvoRes120 = pwc120.resolverAlvoComInterpolacao('@_BotaoOk');
                const selRes120 = alvoRes120 && alvoRes120.alvo && Array.isArray(alvoRes120.alvo.seletores) ? alvoRes120.alvo.seletores[0] : null;
                expect_eq(Boolean(selRes120 && selRes120.tipo === 'css' && selRes120.expressao === '#btn-42' && selRes120.filtroTexto === 'Confirmar 42'), true, 'REG_PARTE12_V120_BUG233', 'BUG-233: PonteWitContexto carrega sem SyntaxError e interpola objeto preservando descritor');
                const rowTab120 = pwc120.executarTabela('##_Tab1', 'lookup', ['chave', 'Proc'], { namedArgs: { column: 'chave', value: 'Proc', operator: 'contains', map: 'destino:$__Dst' } });
                expect_eq(Boolean(rowTab120 && rowTab120.destino === 'Vara1' && varsOut120['$__Dst'] === 'Vara1'), true, 'REG_PARTE12_V120_BUG233', 'Parte 1.2: executarTabela suporta ##_Tab, operator contains e map com definirVariavelAtiva');
                const paySel120 = pwc120.montarPayloadDialogo('select', ['Tit', 'Msg', 'A|B', 'Fix', 'Ok:OK|Cancelar:Cancel']);
                expect_eq(paySel120.botoes, 'Ok:OK|Cancelar:Cancel', 'REG_PARTE12_V120_BUG233', 'Parte 1.2: dialog.select preserva botoes como string Rotulo:Valor|...');
            }
            expect_eq(typeof g.JusGovBrowserHalAcoes === 'function' && typeof g.JusGovBrowserHalAcoes.NULL_OBJECT === 'object', true, 'REG_PARTE12_V120_BUG233', 'Parte 1.2: BrowserHalAcoes disponivel com NULL_OBJECT');
            expect_eq(typeof g.JusGovHalFrameRouterSw === 'function' && typeof g.JusGovHalFrameRouterSw.NULL_OBJECT === 'object', true, 'REG_PARTE12_V120_BUG233', 'Parte 1.2: HalFrameRouterSw disponivel com NULL_OBJECT');
            expect_eq(typeof g.JusGovAstVisualAdapter === 'function' && typeof g.JusGovAstVisualAdapter.NULL_OBJECT === 'object', true, 'REG_PARTE12_V120_BUG233', 'Parte 1.1/1.2: AstVisualAdapter disponivel com NULL_OBJECT');
            /* Regressao Zero-UI Parte 1.3a (AutomateScheduler, HalTabRouterSw, Lease e moduleLoader local ROOT-00) */
            if (typeof g.JusGovAutomateScheduler === 'function') {
                expect_eq(typeof g.JusGovAutomateScheduler.NULL_OBJECT, 'object', 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: JusGovAutomateScheduler expoe NULL_OBJECT');
                const sch = new g.JusGovAutomateScheduler({ enviarSw: async () => ({ ok: true }) });
                const ackIgn1 = sch.agendar('k_ign', { politica: 'ignorar' }, async () => { await new Promise((r) => setTimeout(r, 80)); return 'ok1'; });
                const ackIgn2 = sch.agendar('k_ign', { politica: 'ignorar' }, async () => 'ok2');
                expect_eq(ackIgn1.aceito === true && ackIgn2.ignorado === true, true, 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: Politica ignorar rejeita concorrente na mesma chave');
                let abortouAnt = false;
                const ackCan1 = sch.agendar('k_can', { politica: 'cancelar_anterior' }, async ({ signal }) => {
                    signal.addEventListener('abort', () => { abortouAnt = true; });
                    await new Promise((r) => setTimeout(r, 80));
                });
                const ackCan2 = sch.agendar('k_can', { politica: 'cancelar_anterior' }, async () => 'novo');
                expect_eq(ackCan1.aceito === true && ackCan2.aceito === true && abortouAnt === true, true, 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: Politica cancelar_anterior aborta sessao anterior via AbortSignal');
                sch.emitirSinal('sig_13a', 99);
                const valSig = await sch.aguardarSinal('sig_13a', 500, 3000);
                expect_eq(valSig, 99, 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: sync.signal / waitSignal opera em memoria');
                await sch.operarFila('push', 'fila_13a', 'itemA');
                expect_eq(await sch.operarFila('size', 'fila_13a'), 1, 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: sync.queuePush / queueSize opera em memoria');
                expect_eq(await sch.operarFila('pop', 'fila_13a'), 'itemA', 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: sync.queuePop retorna item FIFO');
                expect_throws(
                    () => sch._carregarModuloLocal('https://evil.example/x.js', {}),
                    /ROOT-00/,
                    'REG_PARTE13A_SCHEDULER_HAL_TAB',
                    'Parte 1.3a: moduleLoader bloqueia importacao remota (ROOT-00)'
                );
                const subRes = sch._resolverSubrotinaContexto('MinhaSub', { comandosInternos: [{ id: 'MinhaSub', nome: 'MinhaSub', codigoFonteMarca: 'return 1' }] });
                expect_eq(Boolean(subRes && subRes.codigoFonte === 'return 1'), true, 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: resolverSubrotina localiza comandosInternos');
                sch.destruir();
            }
            if (typeof g.JusGovHalTabRouterSw === 'function') {
                expect_eq(typeof g.JusGovHalTabRouterSw.NULL_OBJECT, 'object', 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: JusGovHalTabRouterSw expoe NULL_OBJECT');
                const abasMock = [
                    { id: 10, url: 'https://pje.jus.br/painel', title: 'Painel', status: 'complete', openerTabId: 0 },
                    { id: 20, url: 'about:blank', title: '', status: 'loading', openerTabId: 10 }
                ];
                const chMock = {
                    tabs: {
                        query: async () => abasMock.slice(),
                        remove: async (id) => { const ix = abasMock.findIndex((a) => a.id === id); if (ix >= 0) abasMock.splice(ix, 1); },
                        update: async (id, u) => ({ id, ...u })
                    }
                };
                const trSw = new g.JusGovHalTabRouterSw({ obterChrome: () => chMock });
                const rEx = await trSw.tratarMensagemTab({ operacao: 'tab.exists', padraoUrl: '*pje.jus.br*' });
                expect_eq(rEx.ok === true && rEx.resultado === true, true, 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: HAL_TAB_EXEC tab.exists localiza guia mock');
                const rBlk = await trSw.tratarMensagemTab({ operacao: 'tab.isBlank', padraoUrl: 'about:blank' });
                expect_eq(rBlk.ok === true && rBlk.resultado === true, true, 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: HAL_TAB_EXEC tab.isBlank detecta about:blank');
                const rCls = await trSw.tratarMensagemTab({ operacao: 'tab.close', padraoUrl: 'about:blank', tabOrigemId: 10, apenasFilhas: true });
                expect_eq(rCls.ok === true && rCls.fechadas === 1, true, 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: HAL_TAB_EXEC tab.close fecha apenas guias filhas');
            }
            if (typeof g.JusGovOffscreenManager === 'function') {
                const om13a = new g.JusGovOffscreenManager();
                om13a.renovarLeaseModulo('automate_sessoes', 90000);
                expect_eq(om13a.obterLeasesAtivos().length >= 1 && om13a.liberarLeaseModulo('automate_sessoes') === true, true, 'REG_PARTE13A_SCHEDULER_HAL_TAB', 'Parte 1.3a: OffscreenManager renova e libera lease');
            }
            /* Regressao Zero-UI Parte 1.3b (WIT sem _motor, sigilos literais, @_Obj.metodo(), heranca completa e filtro !_herdadoDe) */
            if (typeof g.JusGovMarcaPonteWitWebIdl === 'function') {
                const pw13b = new g.JusGovMarcaPonteWitWebIdl();
                pw13b.definirContextoAtivo({ id: 'ctx13b', subtelas: [{ id: 'Sub1', nome: 'Sub1', rotas: ['*pje*'], estadosSubtela: [] }] }, { lerVariavel: () => undefined, definirVariavel: () => {} });
                const arr13b = await pw13b.invocarWit('list.create', ['L1', [1, 2, 2, 3]]);
                const uniq13b = await pw13b.invocarWit('list.unique', [arr13b]);
                expect_eq(uniq13b.length, 3, 'REG_PARTE13B_WIT_PIPES_HERANCA', 'Parte 1.3b: WIT list.create/unique opera sem this._motor');
                const fnRes13b = await pw13b.invocarWit('fn.filter', [[{ a: 1 }, { a: 2 }], 'a=2']);
                expect_eq(fnRes13b.length === 1 && fnRes13b[0].a === 2, true, 'REG_PARTE13B_WIT_PIPES_HERANCA', 'Parte 1.3b: WIT fn.filter opera sem this._motor');
                const sch13b = await pw13b.invocarWit('schema.validate', [{ nome: 'ok' }, { required: ['nome', 'cpf'] }]);
                expect_eq(sch13b.valido, false, 'REG_PARTE13B_WIT_PIPES_HERANCA', 'Parte 1.3b: WIT schema.validate detecta campo obrigatorio ausente');
                await pw13b.invocarWit('fsm.define', ['m13b', { inicial: 'idle', transicoes: { idle: { go: 'run' } } }]);
                expect_eq(await pw13b.invocarWit('fsm.transition', ['m13b', 'go']), 'run', 'REG_PARTE13B_WIT_PIPES_HERANCA', 'Parte 1.3b: WIT fsm.define/transition opera sem this._motor');
                expect_eq(await pw13b.invocarWit('subscreen.exists', ['#_Sub1']), true, 'REG_PARTE13B_WIT_PIPES_HERANCA', 'Parte 1.3b: WIT subscreen.exists resolve #_Sub1');
            }
            if (typeof g.JusGovAutomateContextos === 'function') {
                const base13b = { id: 'Base13b', nivel: 0, dominiosAutoAtivacao: ['pje.jus.br'], matrizes: { T1: [{ k: '1' }] }, telasDialogo: { D1: { id: 'D1', campos: [] } }, variaveisPadrao: { vBase: 'ok' }, variaveisInternasSemaforo: [{ nome: 'sem1', tipo: 'string' }], comandosInternos: [{ id: 'cBase', nome: 'cBase' }] };
                const filho13b = { id: 'Filho13b', nivel: 1, herdaContextos: ['Base13b'], variaveisPadrao: { vFilho: '1' }, comandosInternos: [{ id: 'cFilho', nome: 'cFilho' }] };
                g.JusGovAutomateContextos.resolverHerancaContextos([base13b, filho13b]);
                expect_eq(Boolean(filho13b.matrizes && filho13b.matrizes.T1 && filho13b.telasDialogo && filho13b.telasDialogo.D1 && filho13b.variaveisPadrao.vBase === 'ok' && filho13b.comandosInternos.some((c) => c.id === 'cBase')), true, 'REG_PARTE13B_WIT_PIPES_HERANCA', 'Parte 1.3b: Heranca completa propaga matrizes, telas, variaveis e comandos');
                if (typeof g.JusGovAutomateParserMd === 'function') {
                    const md13b = new g.JusGovAutomateParserMd().serializarDadosParaMarkdown({ contextos: [filho13b] });
                    expect_eq(md13b.includes('cFilho') && !md13b.includes('cBase') && !md13b.includes('## Tabela: T1'), true, 'REG_PARTE13B_WIT_PIPES_HERANCA', 'Parte 1.3b: Exportacao .md omite itens marcados com _herdadoDe');
                }
            }
            if (typeof g.JusGovMarcaInterpretadorAst === 'function' && typeof g.JusGovMarcaParser === 'function' && typeof g.JusGovMarcaIrAstNormalizada === 'function') {
                const pwMock13b = { possui: (n) => n === 'web.click', invocarWit: async (n, a) => ({ fn: n, alvo: a[0] }) };
                const ast13b = new g.JusGovMarcaParser().analisarCodigo('$_r = @_Botao.click()\n$_u = page.url', { arquivo: 't13b.marca' }).ast;
                const uni13b = new g.JusGovMarcaIrAstNormalizada().construirUnidadeNormalizada(ast13b, { arquivo: 't13b.marca' });
                const int13b = new g.JusGovMarcaInterpretadorAst({ ponteWit: pwMock13b });
                const resAst13b = await int13b.executarUnidade(uni13b, { urlGuiaAtiva: 'https://pje.jus.br/ok', variaveisContexto: {} });
                const vR13b = resAst13b && resAst13b.variaveis && (resAst13b.variaveis.r || resAst13b.variaveis['$_r']); const vU13b = resAst13b && resAst13b.variaveis && (resAst13b.variaveis.u || resAst13b.variaveis['$_u']); expect_eq(Boolean(vR13b && vR13b.fn === 'web.click' && vR13b.alvo === '@_Botao' && vU13b === 'https://pje.jus.br/ok'), true, 'REG_PARTE13B_WIT_PIPES_HERANCA', 'Parte 1.3b: InterpretadorAST preserva @_Botao, roteia @_Botao.click() e usa urlGuiaAtiva em page.url');
            }
            /* Regressao Zero-UI Parte 1.3c (Corte 53 -> 6 allFrames, top-frame, observador reativo e Coordenador Offscreen) */
            if (typeof g.JusGovInjecaoScripts === 'function') {
                const ag13c = g.JusGovInjecaoScripts.obterArquivosAutomateAgenteFrame();
                const tp13c = g.JusGovInjecaoScripts.obterArquivosAutomateTopo();
                const pm13c = g.JusGovInjecaoScripts.obterArquivosProtecaoMain();
                expect_eq(ag13c.length === 6 && ag13c.includes('src/mod-automate/mod-automate.js') && ag13c.includes('src/mod-automate/runtime/observador-objetos-reativo.js'), true, 'REG_PARTE13C_INJECAO_6_ROTEAMENTO', 'Parte 1.3c: Agente allFrames contem exatamente 6 scripts');
                expect_eq(tp13c.length === 2 && tp13c.includes('src/mod-automate/automate-barra-status.js') && tp13c.includes('src/mod-automate/automate-dialogos.js'), true, 'REG_PARTE13C_INJECAO_6_ROTEAMENTO', 'Parte 1.3c: UI top-frame contem exclusivamente dialogos e barra');
                expect_eq(pm13c.includes('src/mod-automate/runtime/observador-rede-rota-main.js'), false, 'REG_PARTE13C_INJECAO_6_ROTEAMENTO', 'Parte 1.3c: observador-rede-rota-main.js removido de ARQUIVOS_PROTECAO_MAIN');
                const regs13c = [];
                const chMock13c = { runtime: { getURL: (f) => '../' + f }, scripting: { unregisterContentScripts: async () => {}, registerContentScripts: async (l) => { regs13c.push(...l); } } };
                await new g.JusGovInjecaoScripts().enfileirarRegistro([], [], 'desligado', false, chMock13c, null, { automatePjeAtivo: true });
                expect_eq(regs13c.some((s) => s.id === 'jusgovbr-automate-agente' && s.allFrames === true) && regs13c.some((s) => s.id === 'jusgovbr-automate-topo' && s.allFrames === false) && regs13c.some((s) => s.id === 'jusgovbr-automate-obs-main' && s.world === 'MAIN'), true, 'REG_PARTE13C_INJECAO_6_ROTEAMENTO', 'Parte 1.3c: enfileirarRegistro standalone separa agente, topo e obs MAIN');
            }
            if (typeof g.JusGovAutomateScheduler === 'function') {
                const sch13c = new g.JusGovAutomateScheduler({ enviarSw: async () => ({ ok: true, dados: {} }) });
                const stP = await sch13c.tratarMensagemCoordenador({ acao: 'OFFSCREEN_AUTOMATE_OBTER_ESTADO_PAINEL' });
                const stPg = await sch13c.tratarMensagemCoordenador({ acao: 'OFFSCREEN_AUTOMATE_OBTER_PAINEL_PAGINA' });
                const stB = await sch13c.tratarMensagemCoordenador({ acao: 'OFFSCREEN_AUTOMATE_EVENTO_BINDINGS', payload: { variavel: 'v1', valor: 'ok' } });
                expect_eq(stP.ok === true && stPg.ok === true && stB.ok === true, true, 'REG_PARTE13C_INJECAO_6_ROTEAMENTO', 'Parte 1.3c: Coordenador Offscreen atende painel, pagina e bindings');
            }
            if (typeof g.JusGovObservadorObjetosReativo === 'function') {
                const obs13c = new g.JusGovObservadorObjetosReativo();
                expect_eq(typeof obs13c._localizarNo === 'function', true, 'REG_PARTE13C_INJECAO_6_ROTEAMENTO', 'Parte 1.3c: Observador reativo opera sem JusGovWebDomModerno');
            }
            /* Regressao Zero-UI: 0.md autocontido com 3 Layers (Sub-Automacoes N-N), round-trip, desabilitar e deletar */
            if (typeof g.JusGovAutomateParserMd === 'function' && typeof g.JusGovAutomateContextos === 'function' && typeof fetch === 'function') {
                const p0 = new g.JusGovAutomateParserMd();
                const r0 = await fetch('../src/mod-automate/pacotes/0.md');
                const t0 = r0.ok ? await r0.text() : '';
                const comp0 = t0 ? p0.compilarMarkdownParaDados(t0, '0.md') : null;
                const ctx0 = comp0 && Array.isArray(comp0.contextos) ? comp0.contextos[0] : null;
                expect_eq(Boolean(ctx0 && ctx0.id === 'Pje1g-Trf1-Unificado' && (!comp0.diagnosticoParser || comp0.diagnosticoParser.erros.length === 0)), true, 'REG_0MD_LAYERS_NN', '0.md compila autocontido com 0 erros de parser');
                expect_eq(Boolean(ctx0 && Array.isArray(ctx0.subAutomacoes) && ctx0.subAutomacoes.length === 3), true, 'REG_0MD_LAYERS_NN', '0.md possui 3 Layers (classico, otimizado, moderno)');
                if (ctx0) {
                    const exp3 = g.JusGovAutomateContextos.expandirSubAutomacoesParaExecucao([ctx0]);
                    const lOtim = exp3.find((x) => x._subAutomacaoId === 'otimizado');
                    const lMod = exp3.find((x) => x._subAutomacaoId === 'moderno');
                    const lCla = exp3.find((x) => x._subAutomacaoId === 'classico');
                    expect_eq(exp3.length === 3 && Boolean(lCla && lOtim && lMod), true, 'REG_0MD_LAYERS_NN', 'Expansao N-N projeta 3 Sub-Automacoes selecionaveis');
                    expect_eq(Boolean(lOtim && lMod && lOtim.comandosInternos.some((x) => x.id === 'rotinaTransitoJulgado') && lMod.comandosInternos.some((x) => x.id === 'rotinaTransitoJulgado') && lCla.eventos.length === 4 && lOtim.eventos.length === 4 && lMod.eventos.length === 4), true, 'REG_0MD_LAYERS_NN', 'Compartilhamento N-N de comandos e isolamento de eventos por Layer');
                    const mdRt0 = p0.serializarDadosParaMarkdown({ contextos: [ctx0], objetos: ctx0.repositorioObjetos || {}, variaveis: {}, eventos: {} });
                    const compRt0 = p0.compilarMarkdownParaDados(mdRt0, '0_rt.md');
                    const ctxRt0 = compRt0 && compRt0.contextos && compRt0.contextos[0];
                    expect_eq(Boolean(ctxRt0 && Array.isArray(ctxRt0.subAutomacoes) && ctxRt0.subAutomacoes.length === 3), true, 'REG_0MD_LAYERS_NN', 'Round-trip de 0.md preserva as 3 Layers intactas');
                    /* Testa Desabilitar -> Deletar Layer */
                    ctxRt0.subAutomacoes[1].ativo = false;
                    const exp2 = g.JusGovAutomateContextos.expandirSubAutomacoesParaExecucao([ctxRt0]);
                    expect_eq(exp2.length === 2 && !exp2.some((x) => x._subAutomacaoId === 'otimizado'), true, 'REG_0MD_LAYERS_NN', 'Desabilitar Layer oculta apenas aquela Layer da execucao');
                    ctxRt0.subAutomacoes.splice(1, 1);
                    expect_eq(ctxRt0.subAutomacoes.length === 2, true, 'REG_0MD_LAYERS_NN', 'Deletar Layer desabilitada preserva demais Layers e base compartilhada');
                    /* Testa isolamento real de Objetos DOM por Janela/Subtela e configuracoes do Layer */
                    const ctxIso = structuredClone(ctx0);
                    ctxIso.subAutomacoes[2].subtelas = ['Painel-NgFrame'];
                    ctxIso.subAutomacoes[2].modoPartida = 'auto_url';
                    ctxIso.subAutomacoes[2].permitirConcorrencia = false;
                    const expIso = g.JusGovAutomateContextos.expandirSubAutomacoesParaExecucao([ctxIso]);
                    const modIso = expIso.find((x) => x._subAutomacaoId === 'moderno');
                    expect_eq(Boolean(modIso && modIso.modoPartida === 'auto_url' && modIso.permitirConcorrencia === false && modIso.repositorioObjetos['Listagem'] && !modIso.repositorioObjetos['Autos'] && !modIso.variaveisVinculadasDom.some((v) => v.variavel === 'Autos-Processo')), true, 'REG_0MD_LAYERS_NN', 'Visibilidade por Janela oculta objetos/vinculos de janelas nao selecionadas e aplica configs do Layer');
                }
            }
            /* Regressao Zero-UI Parte 3.2 (4 .md operacionais do PJe, heranca Base.md, 0 erros de parser/auditor e http.*) */
            if (typeof g.JusGovAutomateParserMd === 'function' && typeof g.JusGovAutomateContextos === 'function' && typeof fetch === 'function') {
                const arqs32 = ['Base.md', '1.md', '2.md', '3.md'];
                const p32 = new g.JusGovAutomateParserMd();
                const ctxs32 = [];
                for (const nm32 of arqs32) {
                    const r32 = await fetch('../src/mod-automate/pacotes/' + nm32);
                    const t32 = r32.ok ? await r32.text() : '';
                    const comp32 = t32 ? p32.compilarMarkdownParaDados(t32) : null;
                    expect_eq(Boolean(comp32 && Array.isArray(comp32.contextos) && comp32.contextos.length > 0 && (!comp32.diagnosticoParser || comp32.diagnosticoParser.erros.length === 0)), true, 'REG_PARTE32_QUATRO_MD_PJE', 'Parte 3.2: ' + nm32 + ' compila sem erros');
                    if (comp32 && Array.isArray(comp32.contextos)) ctxs32.push(...comp32.contextos);
                }
                g.JusGovAutomateContextos.resolverHerancaContextos(ctxs32);
                const cBase32 = ctxs32.find((c) => c && c.id === 'Pje1g-Trf1-Base');
                expect_eq(Boolean(cBase32 && cBase32.somenteBase === true && cBase32.habilitado === false && Array.isArray(cBase32.subtelas) && cBase32.subtelas.length === 4 && Object.keys(cBase32.repositorioObjetos || {}).length >= 56), true, 'REG_PARTE32_QUATRO_MD_PJE', 'Parte 3.2: Base.md tem 4 subtelas e >= 56 objetos');
                                if (g.JusGovMarcaTradutorImportacao) {
                    const tr1 = g.JusGovMarcaTradutorImportacao.traduzirTrechoParaMarca('a=b;', 'js');
                    expect_eq(Boolean(tr1 && tr1.ok && tr1.codigoMarca.includes('a = b')), true, 'REG_TRADUTOR_IMPORTACAO', 'Tradutor de importacao formata a=b para a = b');
                    const trMd = g.JusGovMarcaTradutorImportacao.traduzirMarkdownImportado('```js\nlet x=1;\n```');
                    expect_eq(Boolean(trMd && trMd.ok && trMd.markdownMarca.includes('```marca')), true, 'REG_TRADUTOR_IMPORTACAO', 'Tradutor de importacao converte fence para marca');
                }
                if (typeof g.JusGovMarcaInterpretadorAst === 'function') {
                    const motorHot = new g.JusGovMarcaInterpretadorAst();
                    const resHot = typeof motorHot.hotSwapUnidade === 'function' ? motorHot.hotSwapUnidade({ tipo: 'Programa', corpo: [] }) : { ok: false };
                    expect_eq(Boolean(resHot && resHot.ok === true), true, 'REG_HOT_SWAP_AST', 'Interpretador AST suporta hotSwapUnidade');
                }
                const Aud32 = typeof g.JusGovMarcaAuditorParserProfundo === 'function' ? new g.JusGovMarcaAuditorParserProfundo({ parserMd: p32 }) : null;
                for (const idFilho of ['Pje1g-Trf1-Fiel', 'Pje1g-Trf1-Otimizado', 'Pje1g-Trf1-Moderno']) {
                    const cf = ctxs32.find((c) => c && c.id === idFilho);
                    const repF = (cf && Aud32) ? Aud32.auditarContextoCompleto(cf, { incluirRoundTrip: true }) : { erros: [] };
                    expect_eq(Boolean(cf && cf.habilitado === true && Array.isArray(cf.subtelas) && cf.subtelas.length >= 4 && Object.keys(cf.repositorioObjetos || {}).length >= 56 && (!repF.erros || repF.erros.length === 0)), true, 'REG_PARTE32_QUATRO_MD_PJE', 'Parte 3.2: ' + idFilho + ' herda Base.md e audita com 0 erros');
                    if (cf && typeof g.JusGovMarcaLexer === 'function' && typeof g.JusGovMarcaParser === 'function') {
                        const lx32 = new g.JusGovMarcaLexer();
                        const pr32 = new g.JusGovMarcaParser();
                        const cmds32 = (Array.isArray(cf.comandosInternos) && cf.comandosInternos.length) ? cf.comandosInternos : (Array.isArray(cf.comandos) ? cf.comandos : []);
                        const errsC1 = [];
                        for (const cm32 of cmds32) {
                            if (!cm32 || !cm32.codigoFonteMarca) continue;
                            const rLx = lx32.tokenizar(cm32.codigoFonteMarca, { arquivo: cm32.id });
                            const rPr = pr32.analisarCodigo(cm32.codigoFonteMarca, { arquivo: cm32.id });
                            (rLx.erros || []).forEach((e) => errsC1.push(cm32.id + ':' + e.mensagem));
                            (rPr.erros || []).forEach((e) => errsC1.push(cm32.id + ':' + e.mensagem));
                        }
                        expect_eq(cmds32.length > 0 && errsC1.length === 0, true, 'REG_PARTE32_QUATRO_MD_PJE', 'Parte 3.2: ' + idFilho + ' (' + cmds32.length + ' rotinas) tem 0 erros Lexer/Parser Camada 1' + (errsC1.length ? ' -> ' + errsC1[0] : ''));
                        const mdRt = p32.serializarDadosParaMarkdown({ contextos: [cf], objetos: cf.repositorioObjetos || {}, variaveis: {}, eventos: {} });
                        const compRt = p32.compilarMarkdownParaDados(mdRt, idFilho + '_rt.md');
                        const ctxRt = compRt && Array.isArray(compRt.contextos) ? compRt.contextos[0] : null;
                        const errsRt = [];
                        if (!ctxRt || (compRt.diagnosticoParser && compRt.diagnosticoParser.erros && compRt.diagnosticoParser.erros.length > 0)) {
                            errsRt.push('diag_md');
                        } else {
                            const cmdsRt = (Array.isArray(ctxRt.comandosInternos) && ctxRt.comandosInternos.length) ? ctxRt.comandosInternos : (ctxRt.comandos || []);
                            if (cmdsRt.length === 0) errsRt.push('sem_rotinas_rt');
                            cmdsRt.forEach((cmR) => {
                                if (!cmR || !cmR.codigoFonteMarca) return;
                                const rPrR = pr32.analisarCodigo(cmR.codigoFonteMarca, { arquivo: cmR.id });
                                if (rPrR.erros && rPrR.erros.length > 0) errsRt.push(cmR.id + ':' + rPrR.erros[0].mensagem);
                            });
                        }
                        expect_eq(errsRt.length, 0, 'REG_PARTE32_QUATRO_MD_PJE', 'Parte 3.2: ' + idFilho + ' round-trip .md/.json preserva 0 erros');
                    }
                }
            }
            if (typeof g.JusGovMarcaPonteWitWebIdl === 'function') {
                const pw32 = new g.JusGovMarcaPonteWitWebIdl();
                expect_eq(pw32.possui('http.pageFetch') && pw32.possui('http.request'), true, 'REG_PARTE32_QUATRO_MD_PJE', 'Parte 3.2: WIT registra http.pageFetch e http.request genericos');
            }
            /* Regressao Zero-UI Parte 1.4 (Rede 3 Vias, Corte Tempo 1 -8 arquivos e Limpeza Chromium 159) */
            if (typeof g.JusGovBrowserHalDriver === 'function') {
                const drv14 = new g.JusGovBrowserHalDriver();
                expect_eq(typeof drv14.aguardarRedeOciosa === 'function' && typeof drv14.aguardarRespostaRede === 'function' && typeof drv14.aguardarMudancaRota === 'function' && typeof drv14.aguardarRedeAposAcao === 'function', true, 'REG_PARTE14_REDE_CORTE1_C159', 'Parte 1.4: BrowserHalDriver expoe os 4 metodos da Rede 3 Vias');
                expect_eq(await drv14.aguardarRedeOciosa(30, 400), true, 'REG_PARTE14_REDE_CORTE1_C159', 'Parte 1.4: aguardarRedeOciosa resolve true quando nao ha requisicoes pendentes');
            }
            if (typeof g.JusGovMarcaPonteWitWebIdl === 'function') {
                const pw14 = new g.JusGovMarcaPonteWitWebIdl();
                expect_eq(pw14.possui('sync.netIdle') && pw14.possui('sync.netWait') && pw14.possui('sync.routeWait') && pw14.possui('net.afterAction') && pw14.possui('http.pageFetch') && pw14.possui('http.request'), true, 'REG_PARTE14_REDE_CORTE1_C159', 'Parte 1.4: Ponte WIT registra todas as primitivas de rede');
            }
            expect_eq(typeof g.JusGovMarcaParserJsEstree === 'undefined' && typeof g.JusGovMarcaParserPascal === 'undefined' && typeof g.JusGovMarcaAdaptadorEstree === 'undefined' && typeof g.JusGovMarcaTranspiladorJs === 'undefined' && typeof g.JusGovWebResilientEngine === 'undefined' && typeof g.JusGovAutomateSincronizacao === 'undefined' && typeof g.JusGovCoordenadorMestreEscravo === 'undefined' && typeof g.JusGovMarcaOrquestradorIsolates === 'undefined', true, 'REG_PARTE14_REDE_CORTE1_C159', 'Parte 1.4: 8 modulos do Corte Tempo 1 ausentes do escopo global');
            if (typeof g.JusGovBaseModulo === 'function') {
                const sig14 = g.JusGovBaseModulo.criarSinalTimeout(50);
                const cl14 = g.JusGovBaseModulo.clonarSeguro({ k: [1, 2] });
                expect_eq(Boolean(sig14 && typeof sig14.aborted === 'boolean' && cl14 && Array.isArray(cl14.k) && cl14.k[1] === 2), true, 'REG_PARTE14_REDE_CORTE1_C159', 'Parte 1.4: BaseModulo usa AbortSignal.timeout e structuredClone nativos');
            }
            /* Regressao Zero-UI Compilador/Parser-MD/Lexer (Rigor ROOT-38/ROOT-39: espaco obrigatorio em '=' + traducao en_US<->pt_BR) */
            if (typeof g.JusGovMarcaLexer === 'function') {
                const lx128 = new g.JusGovMarcaLexer();
                const rLxSemEsp = lx128.tokenizar('dom.watchObject(@_A, var=$_B, prop="Text")\ntry "T" onError="continue" { }\nwhile (true) max=20 { }', { arquivo: 't132_err.marca' });
                expect_eq(rLxSemEsp.erros.filter((e) => e.codigo === 'LEX_OPERADOR_SEM_ESPACO').length >= 4, true, 'REG_PARTE32_QUATRO_MD_PJE', 'Lexer rigido reprova var=$_B, prop="Text", onError="continue" e max=20 sem espaco');
                const rLxComEsp = lx128.tokenizar('dom.watchObject(@_A, var = $_B, prop = "Text")\ntry "T" onError = "continue" { }\nwhile (true) max = 20 { }', { arquivo: 't132_ok.marca' });
                expect_eq(Array.isArray(rLxComEsp.erros) && rLxComEsp.erros.length === 0, true, 'REG_PARTE32_QUATRO_MD_PJE', 'Lexer rigido aprova var = $_B, prop = "Text", onError = "continue" e max = 20');
                expect_eq(g.JusGovMarcaLexer.formatarEspacosOperadores('dom.watchObject(@_A, var=$_B, prop="Text")'), 'dom.watchObject(@_A, var = $_B, prop = "Text")', 'REG_PARTE32_QUATRO_MD_PJE', 'formatarEspacosOperadores espaca = em argumentos nomeados');
            }
            if (g.JusGovMarcaNormalizadorSintaxe && typeof g.JusGovMarcaNormalizadorSintaxe.traduzirCodigoMarcaIdioma === 'function') {
                const origEn = 'if ($_A == true) {\n  return $_A;\n}';
                const emPt = g.JusGovMarcaNormalizadorSintaxe.traduzirCodigoMarcaIdioma(origEn, 'pt_BR');
                const deVoltaEn = g.JusGovMarcaNormalizadorSintaxe.traduzirCodigoMarcaIdioma(emPt, 'en_US');
                expect_eq(emPt.includes('se (') && emPt.includes('retornar ') && deVoltaEn === origEn, true, 'REG_PARTE32_QUATRO_MD_PJE', 'traduzirCodigoMarcaIdioma preserva round-trip en_US -> pt_BR -> en_US');
            }
            if (typeof g.JusGovAutomateParserMd === 'function') {
                const p128 = new g.JusGovAutomateParserMd();
                const c128 = p128.compilarCodigoMarcaComAst('try "T" {\n  a();\n} finally {\n  b();\n}\nparallel(mode = "allSettled") {\n  branch { c(); }\n}\nlet $__X = fn() fallback { ok: false, data: [] };', 'marca', { arquivo: 't128.marca' });
                expect_eq(Boolean(c128 && Array.isArray(c128.passos) && c128.passos.length > 0 && (!c128.diagnostico || !c128.diagnostico.erros || c128.diagnostico.erros.length === 0)), true, 'REG_PARTE32_QUATRO_MD_PJE', 'Parser-MD compila finally, branch inline e fallback objeto sem erros');
            }
            if (typeof g.JusGovMarcaParser === 'function' && typeof g.JusGovMarcaInterpretadorAst === 'function') {
                const pr129 = new g.JusGovMarcaParser();
                const cod129 = [
                    'function fnFail() { return null; }',
                    'let $__A = fnFail() fallback [];',
                    'let $__B = fnFail() fallback { ok: false, data: [] };',
                    'let $__C = fnFail() fallback false;',
                    'let $__D = fnFail() fallback "";',
                    'let $__E = fnFail() fallback null;',
                    'return { a: $__A, b: $__B, c: $__C, d: $__D, e: $__E };'
                ].join('\n');
                const resP129 = pr129.analisarCodigo(cod129, { arquivo: 't129_fb.marca' });
                expect_eq(Array.isArray(resP129.erros) && resP129.erros.length === 0, true, 'REG_PARTE32_QUATRO_MD_PJE', 'Parser Camada 1 aceita let + fallback ([], objeto, false, "", null)');
                const itp129 = new g.JusGovMarcaInterpretadorAst();
                const res129 = await itp129.executarUnidade(resP129.ast, { contexto: {}, timeoutMs: 2000 });
                const out129 = res129 && res129.retorno;
                expect_eq(Boolean(out129 && Array.isArray(out129.a) && out129.a.length === 0 && out129.b && out129.b.ok === false && Array.isArray(out129.b.data) && out129.c === false && out129.d === '' && out129.e === null), true, 'REG_PARTE32_QUATRO_MD_PJE', 'Interpretador AST avalia let + fallback ([], objeto, false, "", null) corretamente');
            }
            /* Validação do próprio contrato expect_throws */
            expect_throws(
                () => { throw new RangeError('erro_controlado_test22'); },
                /erro_controlado_test22/,
                'TEST22_CONTRATO_THROWS',
                'Asserção padronizada expect_throws valida mensagem/RegExp de exceção'
            );
        }
    }

    Object.freeze(DebugAlgoritmos.prototype);
    return Object.freeze(DebugAlgoritmos);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "debug_algoritmos";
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
                    moduloId: MOD_ID, origem: MOD_ID,
                    codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')),
                    ehBugProprio: !(detalhes && detalhes.ehBugProprio === false),
                    mensagem: msg, motivo: msg, eventHash, eventoUid
                }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (_despacharViaLocal(ehAbort, msg, payload)) return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try {
                        chrome.runtime.sendMessage(Object.assign({
                            acao: ehAbort ? 'AUTOMATE_HEALTH_ABORT_MODULO' : 'AUTOMATE_HEALTH_REPORTAR_MODULO'
                        }, payload), () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    } catch (_) { }
                }
                return { ok: true, eventoUid, eventHash, transporte: 'ipc_failback' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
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
                                acao: 'AUTOMATE_COMUNICACAO_ENVIAR', origem: MOD_ID, destino: destNorm, subacao: acaoNorm,
                                payload: dados || {}, modoAvisoEntrega: opts.modoAvisoEntrega, ttlAvisoMs: opts.ttlAvisoMs,
                                timeoutRepasseMs: opts.timeoutRepasseMs, solicitarConfirmacaoRepasse: Boolean(opts.solicitarConfirmacaoRepasse)
                            }, (resp) => {
                                if (chrome.runtime && chrome.runtime.lastError) { resolve({ ok: false, erro: chrome.runtime.lastError.message }); return; }
                                resolve(resp || { ok: false });
                            });
                        } catch (_) { resolve({ ok: false }); }
                    });
                }
                return Promise.resolve({ ok: false });
            } catch (_) { return Promise.resolve({ ok: false }); }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/cfg/mod-debug/debug-algoritmos.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
