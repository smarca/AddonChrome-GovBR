/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Auditoria e Testes (Debug)
- Origem: src/cfg/mod-debug/mod-debug.js
- Hash: 4103b0a78100524d5b97aee466124737
- Sign: 20bb2367a8b6e0c753179f08bbbf5ef644c93720cc41e812bff499ed17ad85c8
- ============================================================================ */

/*
 * MÓDULO: Suíte Modularizada de Auditoria, Regressão e Fuzzing
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/mod-debug/mod-debug.js
 * - Classe Exportada: ModuloDebug (window.JusGovModuloDebug)
 * - Funções Globais Exportadas: window.JusGovExecutarAuditoria, window.JusGovExecutarAuditoriaAsync, window.JusGovExecutarFuzzing, window.JusGovExecutarFuzzingAsync
 * - Submódulos Injetados (Null Objects ADR-006): DebugGeradores, DebugVerificadores, DebugMascaras, DebugSelecao, DebugFuzzing, DebugIntegridade (+ JusGovExecutarIntegridadeAsync - ADR-026)
 * - Regras / Seções: Diretrizes 5/7/14/16, ADR-006 (Null Object Pattern), Seção 6.165
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Fachada Principal (Facade) da suíte automatizada de auditoria e fuzzing em Chrome Headless
 *    e na aba Laboratório de Opções. Orquestra os submódulos especializados:
 *    - debug-geradores.js    : Geradores determinísticos e aleatórios (CPF/CNPJ/CNJ/Data/INSS/PIS) + diagnóstico
 *    - debug-verificadores.js: Validadores de cálculo (Mod10/Mod11/Mod97, datas bissextas, mutantes de DV)
 *    - debug-mascaras.js     : Máscaras e 13 grupos forenses, filtros HTML (5 níveis), catálogo JSON e DOMParser XSS
 *    - debug-selecao.js      : Seleção DOM, acumulador, tabelas, cursor, limites, geometria, Flash Border e marcador
 *    - Escopo Restrito (ADR-038): Apenas módulos funcionais que dependem de exemplos (blocos CPF/CNPJ/CNJ/datas/boletos, negrito/itálico/filtros HTML, seleção em muitas etapas/ciclo, fuzzing de exemplos e integridade).
 *    - debug-fuzzing.js      : Fuzzing mutacional e estresse por tempo (1s/tipo)
 * 2) TOLERÂNCIA A FALHAS (ADR-006):
 *    Qualquer submódulo ausente é substituído automaticamente por um Null Object imutável seguro,
 *    impedindo ReferenceError ou TypeError durante execuções parciais ou em manutenção.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        const Modulo = fabrica();
        raiz.JusGovModuloDebug = Modulo;
        const instanciaPadrao = new Modulo();
        raiz.JusGovExecutarAuditoria = (opcoes = {}) => instanciaPadrao.executarAuditoriaCompleta(opcoes);
        raiz.JusGovExecutarAuditoriaAsync = (opcoes = {}, onProgresso) => instanciaPadrao.executarAuditoriaCompletaAsync(opcoes, onProgresso);
        raiz.JusGovExecutarFuzzing = (duracaoMsPorTipo = 1000) => instanciaPadrao.executarAuditoriaCompleta({ fuzz: true, duracaoMs: duracaoMsPorTipo });
        raiz.JusGovExecutarFuzzingAsync = async (duracaoMsPorTipo = 1000, onProgresso) => instanciaPadrao.executarAuditoriaCompletaAsync({ fuzz: true, duracaoMs: duracaoMsPorTipo }, onProgresso);
        raiz.JusGovExecutarIntegridadeAsync = async (onProgresso) => instanciaPadrao.executarChecagemIntegridadeAsync(onProgresso);
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NULL_GERADORES = Object.freeze({
        randInt: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min,
        gerarCpfValido: () => '',
        gerarCpfInvalido: () => '',
        gerarCnpjTradicionalValido: () => '',
        gerarCnpjTradicionalInvalido: () => '',
        gerarCnpjAlfanumericoValido: () => '',
        gerarCnpjAlfanumericoInvalido: () => '',
        gerarCnjValido: () => '',
        gerarCnjInvalido: () => '',
        gerarDataValida: () => '01/01/2026',
        gerarDataInvalida: () => '31/02/2026',
        gerarInssNbValido: () => '',
        gerarPisValido: () => '',
        mutarDigitoAleatorio: (s) => s,
        mutarDigitoParaInvalido: (s) => s,
        mutarDataParaInvalida: (s) => s,
        calcularPosicaoCursorHumana: () => ({ rotulo: '1..0', charAlvo: 'STRING_INTEIRA' }),
        obterCabecalhoAmbienteDiagnostico: () => ['RELATORIO DE AUDITORIA - JUSGOVBR']
    });

    const NULL_EXECUTOR = Object.freeze({
        executar: () => { }
    });

    const NULL_FUZZING = Object.freeze({
        executarBateriaEstresse: () => { },
        executarBateriaFuzzing: () => { },
        executarBateriaFuzzingAsync: async () => { }
    });

    /* Rotina auxiliar: instanciar Submodulo */
    function instanciarSubmodulo(globalNome, fallback) {
        const g = (typeof window !== 'undefined') ? window : ((typeof self !== 'undefined') ? self : null);
        const Ctor = g && g[globalNome];
        if (typeof Ctor === 'function') {
            try { return new Ctor(); } catch (_) { }
        }
        return fallback;
    }


    /* TEST-22: Comparação profunda estrita e formatador seguro para expect_eq / expect_throws */
    function _igualEstritoProfundo(a, b, prof = 0, vistos = null) {
        if (Object.is(a, b)) return true;
        if (a === 0 && b === 0) return true;
        if (a === null || b === null || a === undefined || b === undefined) return false;
        if (typeof a !== typeof b) return false;
        if (typeof a !== 'object') return false;
        if (prof >= 20) return false;
        if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
        if (a instanceof RegExp && b instanceof RegExp) return a.source === b.source && a.flags === b.flags;
        if (Array.isArray(a) !== Array.isArray(b)) return false;
        const sv = vistos || new WeakSet();
        if (sv.has(a)) return true;
        sv.add(a);
        try {
            if (Array.isArray(a)) {
                if (a.length !== b.length) return false;
                for (let i = 0; i < a.length; i++) {
                    if (!_igualEstritoProfundo(a[i], b[i], prof + 1, sv)) return false;
                }
                return true;
            }
            const ka = Object.keys(a), kb = Object.keys(b);
            if (ka.length !== kb.length) return false;
            for (let i = 0; i < ka.length; i++) {
                const k = ka[i];
                if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
                if (!_igualEstritoProfundo(a[k], b[k], prof + 1, sv)) return false;
            }
            return true;
        } finally {
            sv.delete(a);
        }
    }

    function _formatarValorAssercao(v) {
        if (v === undefined) return 'undefined';
        if (v === null) return 'null';
        if (typeof v === 'string') return v.length > 200 ? (v.slice(0, 200) + '...') : v;
        if (typeof v === 'number' || typeof v === 'boolean') return String(v);
        try {
            const j = JSON.stringify(v);
            return j && j.length > 240 ? (j.slice(0, 240) + '...') : String(j);
        } catch (_) {
            return String(v);
        }
    }

    function criarAssercoesPadronizadas(registrar) {
        const expect_eq = (obtido, esperado, categoria, descricao, info = {}) => {
            const opts = (info && typeof info === 'object') ? info : { detalhe: String(info || '') };
            let passou = false;
            if (typeof opts.tolerancia === 'number' && typeof obtido === 'number' && typeof esperado === 'number') {
                passou = Math.abs(obtido - esperado) <= opts.tolerancia;
            } else {
                passou = _igualEstritoProfundo(obtido, esperado);
            }
            registrar(
                passou,
                String(categoria || 'ASSERT_EQ'),
                String(descricao || 'Asserção expect_eq'),
                Object.assign({
                    esperado: _formatarValorAssercao(esperado),
                    obtido: _formatarValorAssercao(obtido)
                }, opts)
            );
            return passou;
        };

        const expect_throws = (fn, filtroErro, categoria, descricao, info = {}) => {
            const opts = (info && typeof info === 'object') ? info : { detalhe: String(info || '') };
            let lancou = false;
            let erroCapturado = null;
            try {
                if (typeof fn !== 'function') throw new TypeError('expect_throws requer função executável');
                fn();
            } catch (e) {
                lancou = true;
                erroCapturado = e;
            }
            let okFiltro = lancou;
            if (lancou && filtroErro !== undefined && filtroErro !== null) {
                const msg = String((erroCapturado && erroCapturado.message) || erroCapturado || '');
                const cod = String((erroCapturado && (erroCapturado.codigo || erroCapturado.code || erroCapturado.name)) || '');
                if (filtroErro instanceof RegExp) okFiltro = filtroErro.test(msg) || filtroErro.test(cod);
                else if (typeof filtroErro === 'function') { try { okFiltro = Boolean(filtroErro(erroCapturado)); } catch (_) { okFiltro = false; } }
                else okFiltro = msg.includes(String(filtroErro)) || cod.includes(String(filtroErro));
            }
            const descFiltro = filtroErro instanceof RegExp ? filtroErro.toString() : (typeof filtroErro === 'function' ? 'predicado(erro)' : (filtroErro ? String(filtroErro) : 'qualquer exceção'));
            const msgObt = lancou
                ? `${(erroCapturado && (erroCapturado.codigo || erroCapturado.name)) || 'Error'}: ${String((erroCapturado && erroCapturado.message) || erroCapturado).slice(0, 160)}`
                : 'Nenhuma exceção lançada';
            registrar(
                okFiltro,
                String(categoria || 'ASSERT_THROWS'),
                String(descricao || 'Asserção expect_throws'),
                Object.assign({
                    esperado: `Exceção (${descFiltro})`,
                    obtido: msgObt
                }, opts)
            );
            return okFiltro;
        };

        return { expect_eq, expect_throws };
    }

    /* Classe principal do módulo: ModuloDebug */
    class ModuloDebug {
        #geradores;
        #verificadores;
        #mascaras;
        #selecao;
        #fuzzing;
        #integridade;
        #algoritmos;

        constructor(opcoes = {}) {
            this.#geradores = opcoes.geradores || instanciarSubmodulo('JusGovDebugGeradores', NULL_GERADORES);
            this.#verificadores = opcoes.verificadores || instanciarSubmodulo('JusGovDebugVerificadores', NULL_EXECUTOR);
            this.#mascaras = opcoes.mascaras || instanciarSubmodulo('JusGovDebugMascaras', NULL_EXECUTOR);
            this.#selecao = opcoes.selecao || instanciarSubmodulo('JusGovDebugSelecao', NULL_EXECUTOR);
            this.#fuzzing = opcoes.fuzzing || instanciarSubmodulo('JusGovDebugFuzzing', NULL_FUZZING);
            this.#integridade = opcoes.integridade || instanciarSubmodulo('JusGovDebugIntegridade', { executarAsync: async () => ({ ok: true, verificados: 0, falhas: [] }) });
            this.#algoritmos = opcoes.algoritmos || instanciarSubmodulo('JusGovDebugAlgoritmos', NULL_EXECUTOR);
        }

        static criarAssercoes(registrar) { return criarAssercoesPadronizadas(registrar); }

        static get NULL_OBJECTS() {
            return Object.freeze({
                geradores: NULL_GERADORES,
                verificadores: NULL_EXECUTOR,
                mascaras: NULL_EXECUTOR,
                selecao: NULL_EXECUTOR,
                fuzzing: NULL_FUZZING,
                algoritmos: NULL_EXECUTOR
            });
        }

        /* Prepara contexto compartilhado de auditoria (sincrono e assincrono) */
        #prepararSessaoAuditoria() {
            const g = (typeof window !== 'undefined') ? window : globalThis;
            g.__JUSGOV_AUDITORIA_EM_CURSO__ = true;
            const linhasLog = this.#geradores.obterCabecalhoAmbienteDiagnostico();
            let totalTestes = 0;
            let totalAprovados = 0;

            const registrar = (passou, categoria, descricao, info = {}) => {
                totalTestes++;
                if (passou) totalAprovados++;
                const status = passou ? '[OK]' : '[FALHA]';

                const infoObj = typeof info === 'string' ? { detalhe: info } : (info || {});
                const textoTestado = infoObj.textoTestado !== undefined ? String(infoObj.textoTestado) : '';
                const tam = textoTestado.length;
                const infoPos = this.#geradores.calcularPosicaoCursorHumana(textoTestado, infoObj.idxCursor);
                const posResumo = textoTestado
                    ? ` | Texto="${textoTestado}" (tam=${tam}) | Cursor=${infoPos.rotulo} (${infoPos.charAlvo})`
                    : '';
                const espObtResumo = (infoObj.esperado !== undefined || infoObj.obtido !== undefined)
                    ? ` | Esperado="${infoObj.esperado !== undefined ? infoObj.esperado : ''}" | Obtido="${infoObj.obtido !== undefined ? infoObj.obtido : ''}"`
                    : '';
                const complemento = infoObj.detalhe ? ` -> ${infoObj.detalhe}` : '';

                linhasLog.push(`${status} [${categoria}] ${descricao}${posResumo}${espObtResumo}${complemento}`);

                if (!passou) {
                    linhasLog.push(`   |-- DIAGNOSTICO DE ERRO:`);
                    linhasLog.push(`   |   * Texto testado            : "${textoTestado}" (tamanho=${tam})`);
                    linhasLog.push(`   |   * Posicao clique do cursor : ${infoPos.rotulo}`);
                    linhasLog.push(`   |   * Caractere no ponto       : ${infoPos.charAlvo}`);
                    if (infoObj.esperado !== undefined) {
                        linhasLog.push(`   |   * Esperado                 : "${infoObj.esperado}"`);
                    }
                    if (infoObj.obtido !== undefined) {
                        linhasLog.push(`   |   * Obtido                   : "${infoObj.obtido}"`);
                    }
                    if (infoObj.detalhe) {
                        linhasLog.push(`   |   * Detalhe adicional        : ${infoObj.detalhe}`);
                    }
                }
            };

            if (!g.JusGovConstantes || !g.JusGovAvisoFlutuante || !g.JusGovAcumulador) {
                linhasLog.push('[ERRO CRITICO] Modulos base nao encontrados no contexto atual.');
                g.__JUSGOV_AUDITORIA_EM_CURSO__ = false;
                return { erroBase: true, total: 1, aprovados: 0, logTexto: linhasLog.join('\n') };
            }

            const { expect_eq, expect_throws } = criarAssercoesPadronizadas(registrar);
            const suportaLayoutUi = Boolean(
                typeof document !== 'undefined' && document.body && document.visibilityState !== 'hidden'
                && typeof window !== 'undefined' && Number(window.innerWidth || 0) > 0 && Number(window.innerHeight || 0) > 0
            );
            const ctx = {
                C: g.JusGovConstantes,
                validador: new g.JusGovAvisoFlutuante(),
                acumulador: new g.JusGovAcumulador(),
                motorTeste: g.JusGovMotorSelecaoTeste,
                geradores: this.#geradores,
                registrar,
                expect_eq,
                expect_throws,
                suportaLayoutUi,
                linhasLog
            };

            return {
                erroBase: false,
                g,
                linhasLog,
                registrar,
                obterTotais: () => ({ total: totalTestes, aprovados: totalAprovados }),
                ctx
            };
        }

        /* Método: executar Auditoria Completa */
        executarAuditoriaCompleta(opcoes = {}) {
            const sessao = this.#prepararSessaoAuditoria();
            if (sessao.erroBase) {
                return { total: sessao.total, aprovados: sessao.aprovados, logTexto: sessao.logTexto };
            }
            const { g, linhasLog, obterTotais, ctx } = sessao;

            this.#verificadores.executar(ctx);
            this.#mascaras.executar(ctx);
            this.#selecao.executar(ctx);
            this.#fuzzing.executarBateriaEstresse(ctx);
            const retAlg = this.#algoritmos.executar(ctx);
            if (retAlg && typeof retAlg.catch === 'function') retAlg.catch(() => { });

            if (opcoes && opcoes.fuzz) {
                linhasLog.push('\n--- BATERIA EXTENSIVA: FUZZING RANDÔMICO POR TEMPO (1s/T POR TIPO DE TESTE) ---');
                const duracao = typeof opcoes.duracaoMs === 'number' ? opcoes.duracaoMs : 1000;
                this.#fuzzing.executarBateriaFuzzing(duracao, sessao.registrar, this.#geradores);
            }

            const { total, aprovados } = obterTotais();
            linhasLog.push('\n======================================================================');
            linhasLog.push(`RESUMO FINAL: ${aprovados} DE ${total} TESTES APROVADOS.`);
            linhasLog.push('======================================================================');

            g.__JUSGOV_AUDITORIA_EM_CURSO__ = false;
            return {
                total,
                aprovados,
                logTexto: linhasLog.join('\n')
            };
        }

        /* Método: executar Auditoria Completa Async */
        async executarAuditoriaCompletaAsync(opcoes = {}, onProgresso) {
            if (opcoes && opcoes.fuzz) {
                const linhasLog = this.#geradores.obterCabecalhoAmbienteDiagnostico();
                let totalTestes = 0;
                let totalAprovados = 0;
                const registrar = (passou, categoria, descricao, info = {}) => {
                    totalTestes++;
                    if (passou) totalAprovados++;
                    const status = passou ? '[OK]' : '[FALHA]';
                    const comp = (info && info.detalhe) ? ` | ${info.detalhe}` : '';
                    linhasLog.push(`${status} [${categoria}] ${descricao}${comp}`);
                };
                linhasLog.push('\n--- BATERIA EXTENSIVA: FUZZING RANDÔMICO POR TEMPO (1s/T POR TIPO DE TESTE) ---');
                const duracao = typeof opcoes.duracaoMs === 'number' ? opcoes.duracaoMs : 1000;
                await this.#fuzzing.executarBateriaFuzzingAsync(duracao, registrar, onProgresso, this.#geradores);
                linhasLog.push('\n======================================================================');
                linhasLog.push(`RESUMO FINAL DO FUZZING: ${totalAprovados} DE ${totalTestes} BATERIAS APROVADAS.`);
                linhasLog.push('======================================================================');
                return {
                    total: totalTestes,
                    aprovados: totalAprovados,
                    logTexto: linhasLog.join('\n')
                };
            }

            if (!(opcoes && opcoes.semPausaProgresso)) {
                const etapasAuditoria = [
                    { pct: 20, rotulo: 'debug-verificadores: Blocos CPF/CNPJ/CNJ, Datas, Boletos e Mutantes DV' },
                    { pct: 45, rotulo: 'debug-mascaras: Catálogo de Exemplos, Negrito/Itálico/HTML 5 Níveis e Placeholders' },
                    { pct: 70, rotulo: 'debug-selecao: Seleção em Muitas Etapas, Ciclo Anti-Estagnação, Tabelas e Acumulador' },
                    { pct: 80, rotulo: 'debug-fuzzing: Estresse de Exemplos (Documentos, Cursor e Formatação)' },
                    { pct: 90, rotulo: 'debug-algoritmos: Regressão Pura Zero-UI (Matrizes, Açúcar, Pipe, Compilador & Infra)' },
                    { pct: 100, rotulo: 'debug-integridade: Checagem Discreta de Integridade (Hash + Sign)' }
                ];
                for (const etapa of etapasAuditoria) {
                    if (typeof onProgresso === 'function') {
                        onProgresso(etapa.pct, etapa.rotulo);
                    }
                    await new Promise(r => setTimeout(r, 60));
                }
            }

            const sessao = this.#prepararSessaoAuditoria();
            if (sessao.erroBase) {
                return { total: sessao.total, aprovados: sessao.aprovados, logTexto: sessao.logTexto };
            }
            const { g, linhasLog, registrar, obterTotais, ctx } = sessao;

            try {
                this.#verificadores.executar(ctx);
                this.#mascaras.executar(ctx);
                this.#selecao.executar(ctx);
                this.#fuzzing.executarBateriaEstresse(ctx);
                try {
                    await this.#algoritmos.executar(ctx);
                } catch (errAlg) {
                    registrar(false, 'DEBUG_ALGORITMOS_EXCECAO', 'Excecao nao tratada na suite algoritmica', { detalhe: String((errAlg && errAlg.stack) || errAlg) });
                }

                if (!(opcoes && opcoes.incluirIntegridade === false) && this.#integridade && typeof this.#integridade.executarAsync === 'function') {
                    await this.#integridade.executarAsync({ registrar }, onProgresso);
                }
            } finally {
                g.__JUSGOV_AUDITORIA_EM_CURSO__ = false;
            }

            const { total, aprovados } = obterTotais();
            linhasLog.push('\n======================================================================');
            linhasLog.push(`RESUMO FINAL: ${aprovados} DE ${total} TESTES APROVADOS.`);
            linhasLog.push('======================================================================');
            return {
                total,
                aprovados,
                logTexto: linhasLog.join('\n')
            };
        }

        /* Método: executar Checagem Integridade Async */
        async executarChecagemIntegridadeAsync(onProgresso) {
            const linhasLog = ['CHECAGEM DE INTEGRIDADE DOS COMPONENTES - JUSGOVBR'];
            let total = 0;
            let aprovados = 0;
            const registrar = (passou, cat, desc, info = {}) => {
                total++;
                if (passou) aprovados++;
                const det = (info && info.detalhe) ? ` -> ${info.detalhe}` : '';
                linhasLog.push(`${passou ? '[OK]' : '[FALHA]'} [${cat}] ${desc}${det}`);
            };
            if (this.#integridade && typeof this.#integridade.executarAsync === 'function') {
                await this.#integridade.executarAsync({ registrar }, onProgresso);
            } else {
                registrar(false, 'INTEGRIDADE', 'Módulo de verificação de integridade indisponível.');
            }
            linhasLog.push('======================================================================');
            linhasLog.push(`RESUMO INTEGRIDADE: ${aprovados} DE ${total} VERIFICAÇÕES APROVADAS.`);
            return { total, aprovados, logTexto: linhasLog.join('\n') };
        }
    }

    Object.freeze(ModuloDebug.prototype);
    return Object.freeze(ModuloDebug);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "mod_debug";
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
            origem: "src/cfg/mod-debug/mod-debug.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
