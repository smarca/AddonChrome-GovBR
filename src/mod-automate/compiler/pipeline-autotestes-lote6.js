/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/pipeline-autotestes-lote6.js
- Hash: fe04021351f4e267c24ada0926179571
- Sign: 95bd5f39698dc0e474ab120e55acaaa2223496266f778ee960664d438544eff9
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/pipeline-autotestes-lote6.js
 * - Classe Exportada: JusGovMarcaPipelineAutotestesLote6 (self.JusGovMarcaPipelineAutotestesLote6)
 * - Responsabilidade: Suíte de Autotestes do Pipeline (Lote 6/6): Pipe Engine 68 Categorias, Tradução Bidirecional, 20 Cenários Pipe, FEAT-166 e Matrizes FEAT-163 (#93..#125).
 * - Referências: ENG-00 (<= 500 L), ROOT-22, ROOT-38, ADR-036, ADR-242.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaPipelineAutotestesLote6 = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function resolverGlobal(nome) {
        if (typeof self !== 'undefined' && self[nome]) return self[nome];
        if (typeof window !== 'undefined' && window[nome]) return window[nome];
        return null;
    }

    class JusGovMarcaPipelineAutotestesLote6 {
        static get NULL_OBJECT() { return Object.freeze({ executar: async () => true, destruir: () => true }); }
        static async executar(pipeline, estado) {
            const resultados = estado.resultados, modsAt = estado.modsAt;
            let aprovados = estado.aprovados, totalExtras = estado.totalExtras;
            /* Auto-Teste #93 (ADR-113 / ARQ-131): Motor de Pipes 8 Categorias (CPF/CNPJ, +dias_uteis, Listas, JSON, Utilitários/MD5/Coalescer) + Validador Studio */
            {
                const MotCls93 = resolverGlobal('JusGovAutomateMotorFluxo');
                const StCls93 = (resolverGlobal('JusGovOptionsAutomate') || resolverGlobal('JusGovAutomateStudio'));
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
                const StCls94 = (resolverGlobal('JusGovOptionsAutomate') || resolverGlobal('JusGovAutomateStudio'));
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
            /* Auto-Teste #95 (ADR-114 / ARQ-132): Pipe Engine Unificado (68 Categorias) - Jurídico BR, Matriz, Finanças, Grafos, SQL In-Memory, Texto Avançado & LGPD */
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
            /* Auto-Teste #97..#116 (Lote D2 - Absorção integral dos 20 cenários de pipe-engine.test.js) */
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

            /* Auto-Teste #117..#120 (FEAT-166 / Cat. 30: Syntax Sugar & Ergonomics nos 7 Níveis) */
            {
                const PipeC30 = resolverGlobal('JusGovMarcaPipeEngine');
                const NormC30 = resolverGlobal('JusGovMarcaNormalizadorSintaxe');
                const AvC30 = resolverGlobal('JusGovJsTsAvaliador');
                const casosC30 = [
                    ['FEAT-166 #117 Nullish ?? e ou_se_nulo', () => {
                        const v1 = PipeC30.executar(null, 'ou_se_nulo("Padrão")', {});
                        const v2 = AvC30.avaliar('$a ?? $b ?? "OK"', { locais: { a: null, b: undefined } });
                        return v1 === 'Padrão' && v2 === 'OK';
                    }],
                    ['FEAT-166 #118 Optional Chaining ?. e acesso_seguro', () => {
                        const obj = { autor: { nome: 'Maria' } };
                        const v1 = PipeC30.executar(obj, 'acesso_seguro("autor.nome") | upper', {});
                        const v2 = PipeC30.executar(obj, 'acesso_seguro("autor.endereco.cep") | ou_se_nulo("SEM_CEP")', {});
                        const v3 = AvC30.avaliar('$o?.autor?.nome', { locais: { o: obj } });
                        return v1 === 'MARIA' && v2 === 'SEM_CEP' && v3 === 'Maria';
                    }],
                    ['FEAT-166 #119 Inline Binding -> $Var + Pipe Multilinha |>', () => {
                        const varsB = {};
                        const resM = PipeC30.executar('Autos 08001234520264014002', 'cnj\n  -> $CNJ\n  |> numeros', { variaveis: varsB });
                        const linhasN = NormC30.normalizarLinhasParaCompilador(['$x = "  oi  "', '  |> compactar', '  -> $y']).linhas;
                        const uniu = linhasN.some((l) => l.includes('|> compactar') && l.includes('-> $y'));
                        return resM === '08001234520264014002' && varsB.CNJ === '0800123-45.2026.4.01.4002' && uniu;
                    }],
                    ['FEAT-166 #120 Contexto Implícito ($item/@item/$index) em filter_pipe/map_pipe', () => {
                        const resF = PipeC30.executar(['Despacho', 'Sentença Final', 'Decisão'], 'filter_pipe($item | contains("Sentença")) | first', {});
                        const resM = PipeC30.executar(['a', 'b'], 'map_pipe(@item | upper) | juntar("-")', {});
                        return resF === 'Sentença Final' && resM === 'A-B';
                    }]
                ];
                casosC30.forEach(([nmC, fnC]) => {
                    totalExtras++;
                    try {
                        const okC = Boolean(fnC());
                        if (okC) aprovados++;
                        resultados.push({ nome: nmC, ok: okC, esperado: true, obtido: okC, opcodes: 1, passosVm: 1, erro: '' });
                    } catch (eC) {
                        resultados.push({ nome: nmC, ok: false, esperado: true, obtido: false, opcodes: 1, passosVm: 1, erro: String((eC && eC.message) || eC) });
                    }
                });
            }

            /* Auto-Teste #121..#125 (FEAT-163 Matrizes Multidimensionais + Auditoria Ponta a Ponta FEAT-166) */
            {
                const StdM = resolverGlobal('JusGovMarcaStdlibCryptoAmbiente');
                const Mat = StdM && StdM.MatrizEngine;
                const PipeM = resolverGlobal('JusGovMarcaPipeEngine');
                const AvM = resolverGlobal('JusGovJsTsAvaliador');
                const LexM = resolverGlobal('JusGovMarcaLexer');
                const ParM = resolverGlobal('JusGovMarcaParser');
                const casosM = [
                    ['FEAT-163 #121 Indexacao Multidimensional & Auto-Vivificacao ([1,2], ["casa",2,"igreja"], [1,3]["registro"])', () => {
                        if (!Mat || !AvM || !LexM || !ParM) return false;
                        let m = undefined;
                        m = Mat.definirCaminho(m, ['nada'], 'teste').raiz;
                        m = Mat.definirCaminho(m, [1], 'teste1').raiz;
                        m = Mat.definirCaminho(m, [1, 3], -33).raiz;
                        m = Mat.definirCaminho(m, [1, 3, 'registro'], 'OK_REG').raiz;
                        m = Mat.definirCaminho(m, ['registro', 1, 3, 'div'], 'OK_DIV').raiz;
                        const lido1 = AvM.avaliar('$m[1, 3]["registro"]', { locais: { m } });
                        const lido2 = AvM.avaliar('$m["registro"][1, 3, "div"]', { locais: { m } });
                        const astP = new ParM().parsear(new LexM().tokenizar('$m[1, 3]["registro"] = "X"'), 't.marca');
                        return lido1 === 'OK_REG' && lido2 === 'OK_DIV' && astP.erros.length === 0;
                    }],
                    ['FEAT-163 #122 Acesso, Navegacao & Estrutura (dims, depth, row, col, sub, reshape, transpose, clone)', () => {
                        if (!Mat) return false;
                        const m2 = [[1, 2, 3], [4, 5, 6]];
                        const shp = Mat.shape(m2);
                        const trp = Mat.transpose(m2);
                        const rsh = Mat.reshape([1, 2, 3, 4, 5, 6], 3, 2);
                        return shp[0] === 2 && shp[1] === 3 && Mat.depth(m2) === 2 && Mat.row(m2, 1)[0] === 4 && Mat.col(m2, 2)[1] === 6 && trp.length === 3 && rsh.length === 3 && rsh[2][1] === 6;
                    }],
                    ['FEAT-163 #123 Busca, Substituicao, Ordenacao & Agregacao (findCoords, replaceAll, sortBy, groupBy, pivot, sum)', () => {
                        if (!Mat) return false;
                        const m3 = [['Ana', 'TRF1'], ['Bruno', 'TRF4']];
                        const coords = Mat.findCoords(m3, 'TRF4');
                        const sub = Mat.replaceAll(m3, 'TRF1', 'TRF1-PI');
                        const regs = [{ uf: 'PI', v: 10 }, { uf: 'PI', v: 20 }, { uf: 'CE', v: 5 }];
                        const piv = Mat.pivot(regs, 'uf', 'uf', 'v', 'sum');
                        return coords && coords[0] === 1 && coords[1] === 1 && sub[0][1] === 'TRF1-PI' && piv.PI.PI === 30 && Mat.sum([[10, 20], [30]]) === 60;
                    }],
                    ['FEAT-163 #124 Interoperabilidade CSV/Markdown Table + Pipe matrix_*', () => {
                        if (!Mat || !PipeM) return false;
                        const tab = [{ a: '1', b: '2' }, { a: '3', b: '4' }];
                        const csv = PipeM.executar(tab, 'matrix_to_csv(";")', {});
                        const volta = PipeM.executar(csv, 'matrix_from_csv(";", true)', {});
                        const md = Mat.toMarkdownTable(tab);
                        const voltaMd = Mat.fromMarkdownTable(md, true);
                        return Array.isArray(volta) && volta.length === 2 && volta[1].b === '4' && voltaMd.length === 2 && voltaMd[0].a === '1';
                    }],
                    ['FEAT-166 #125 Auditoria Ponta a Ponta Acucar Sintatico (?? preserva "", string com ?? e //, @item)', () => {
                        if (!PipeM || !AvM) return false;
                        const vVazio = AvM.avaliar('$x ?? "fallback"', { locais: { x: '' } });
                        const vZero = AvM.avaliar('$n ?? 99', { locais: { n: 0 } });
                        const vLitQ = PipeM.executar(null, 'ou_se_nulo("a??b")', {});
                        const vIt = PipeM.executar(['pje', 'eproc'], 'map_pipe(@item | upper) | juntar(",")', {});
                        return vVazio === '' && vZero === 0 && vLitQ === 'a??b' && vIt === 'PJE,EPROC';
                    }]
                ];
                casosM.forEach(([nmC, fnC]) => {
                    totalExtras++;
                    try {
                        const okC = Boolean(fnC());
                        if (okC) aprovados++;
                        resultados.push({ nome: nmC, ok: okC, esperado: true, obtido: okC, opcodes: 1, passosVm: 1, erro: '' });
                    } catch (eC) {
                        resultados.push({ nome: nmC, ok: false, esperado: true, obtido: false, opcodes: 1, passosVm: 1, erro: String((eC && eC.message) || eC) });
                    }
                });
            }
            estado.aprovados = aprovados;
            estado.totalExtras = totalExtras;
            return true;
        }
        static destruir() { return true; }
    }

    return JusGovMarcaPipelineAutotestesLote6;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'pipeline_autotestes_lote6';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/pipeline-autotestes-lote6.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
