/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Auditoria e Testes (Debug)
- Origem: src/cfg/mod-debug/mod-debug.js
- Hash: 58847c51967cd0f21537209e8862a5f9
- Sign: b5fa5892324ad8f08c39277dd5d55f31f6cf86734c29820af7972b08388b77fc
- ============================================================================ */

/*
 * MÓDULO: Suíte Modularizada de Auditoria, Regressão e Fuzzing
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/mod-debug/mod-debug.js
 * - Classe Exportada: ModuloDebug (window.JusGovModuloDebug)
 * - Funções Globais Exportadas: window.JusGovExecutarAuditoria, window.JusGovExecutarAuditoriaAsync, window.JusGovExecutarFuzzing, window.JusGovExecutarFuzzingAsync
 * - Submódulos Injetados (Null Objects ADR-006): DebugGeradores, DebugVerificadores, DebugMascaras, DebugSelecao, DebugFuzzing, DebugIntegridade (+ JusGovExecutarIntegridadeAsync — ADR-026)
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

    /* Classe principal do módulo: ModuloDebug */
    class ModuloDebug {
        #geradores;
        #verificadores;
        #mascaras;
        #selecao;
        #fuzzing;
        #integridade;

        constructor(opcoes = {}) {
            this.#geradores = opcoes.geradores || instanciarSubmodulo('JusGovDebugGeradores', NULL_GERADORES);
            this.#verificadores = opcoes.verificadores || instanciarSubmodulo('JusGovDebugVerificadores', NULL_EXECUTOR);
            this.#mascaras = opcoes.mascaras || instanciarSubmodulo('JusGovDebugMascaras', NULL_EXECUTOR);
            this.#selecao = opcoes.selecao || instanciarSubmodulo('JusGovDebugSelecao', NULL_EXECUTOR);
            this.#fuzzing = opcoes.fuzzing || instanciarSubmodulo('JusGovDebugFuzzing', NULL_FUZZING);
            this.#integridade = opcoes.integridade || instanciarSubmodulo('JusGovDebugIntegridade', { executarAsync: async () => ({ ok: true, verificados: 0, falhas: [] }) });
        }

        static get NULL_OBJECTS() {
            return Object.freeze({
                geradores: NULL_GERADORES,
                verificadores: NULL_EXECUTOR,
                mascaras: NULL_EXECUTOR,
                selecao: NULL_EXECUTOR,
                fuzzing: NULL_FUZZING
            });
        }

        /* Método: executar Auditoria Completa */
        executarAuditoriaCompleta(opcoes = {}) {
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
                return { total: 1, aprovados: 0, logTexto: linhasLog.join('\n') };
            }

            const ctx = {
                C: g.JusGovConstantes,
                validador: new g.JusGovAvisoFlutuante(),
                acumulador: new g.JusGovAcumulador(),
                motorTeste: g.JusGovMotorSelecaoTeste,
                geradores: this.#geradores,
                registrar,
                linhasLog
            };

            this.#verificadores.executar(ctx);
            this.#mascaras.executar(ctx);
            this.#selecao.executar(ctx);
            this.#fuzzing.executarBateriaEstresse(ctx);

            if (opcoes && opcoes.fuzz) {
                linhasLog.push('\n--- BATERIA EXTENSIVA: FUZZING RANDÔMICO POR TEMPO (1s/T POR TIPO DE TESTE) ---');
                const duracao = typeof opcoes.duracaoMs === 'number' ? opcoes.duracaoMs : 1000;
                this.#fuzzing.executarBateriaFuzzing(duracao, registrar, this.#geradores);
            }

            linhasLog.push('\n======================================================================');
            linhasLog.push(`RESUMO FINAL: ${totalAprovados} DE ${totalTestes} TESTES APROVADOS.`);
            linhasLog.push('======================================================================');

            g.__JUSGOV_AUDITORIA_EM_CURSO__ = false;
            return {
                total: totalTestes,
                aprovados: totalAprovados,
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

            const etapasAuditoria = [
                { pct: 20, rotulo: 'debug-verificadores: Blocos CPF/CNPJ/CNJ, Datas, Boletos e Mutantes DV' },
                { pct: 45, rotulo: 'debug-mascaras: Catálogo de Exemplos, Negrito/Itálico/HTML 5 Níveis e Placeholders' },
                { pct: 70, rotulo: 'debug-selecao: Seleção em Muitas Etapas, Ciclo Anti-Estagnação, Tabelas e Acumulador' },
                { pct: 88, rotulo: 'debug-fuzzing: Estresse de Exemplos (Documentos, Cursor e Formatação)' },
                { pct: 100, rotulo: 'debug-integridade: Checagem Discreta de Integridade (Hash + Sign)' }
            ];

            for (const etapa of etapasAuditoria) {
                if (typeof onProgresso === 'function') {
                    onProgresso(etapa.pct, etapa.rotulo);
                }
                await new Promise(r => setTimeout(r, 60));
            }

            const resSync = this.executarAuditoriaCompleta(opcoes);
            if (this.#integridade && typeof this.#integridade.executarAsync === 'function') {
                const linhasExtra = [];
                let totExtra = 0;
                let okExtra = 0;
                const regInt = (passou, cat, desc, info = {}) => {
                    totExtra++;
                    if (passou) okExtra++;
                    const det = (info && info.detalhe) ? ` -> ${info.detalhe}` : '';
                    linhasExtra.push(`${passou ? '[OK]' : '[FALHA]'} [${cat}] ${desc}${det}`);
                };
                await this.#integridade.executarAsync({ registrar: regInt }, onProgresso);
                if (totExtra > 0) {
                    const totalFinal = resSync.total + totExtra;
                    const aprovFinal = resSync.aprovados + okExtra;
                    const logAtualizado = resSync.logTexto.replace(
                        /RESUMO FINAL: \d+ DE \d+ TESTES APROVADOS\./,
                        linhasExtra.join('\n') + `\n\n======================================================================\nRESUMO FINAL: ${aprovFinal} DE ${totalFinal} TESTES APROVADOS.`
                    );
                    return { total: totalFinal, aprovados: aprovFinal, logTexto: logAtualizado };
                }
            }
            return resSync;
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

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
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
