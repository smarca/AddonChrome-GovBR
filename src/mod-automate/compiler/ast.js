/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/ast.js
- Hash: b84976df3c51ea5e7061f5a583f39c9e
- Sign: b90171d4d660cf27f6b1429d9e005461dcf12c89a394c4da392d68fbabc6ef40
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/ast.js
 * - Objeto Exportado: JusGovMarcaAst (UMD/IIFE)
 * - Responsabilidade: Camada 1 do Compilador Marca — Fábricas canônicas de nós
 *   da Árvore Sintática Abstrata (AST), percorredor genérico (Visitor/Walker)
 *   e gerador de resumo estrutural independente de Markdown ou Studio.
 * - Referências: ADR-012, ARQ-24, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaAst = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function criarNo(tipo, props, loc = null) {
        return Object.assign({
            tipoNo: tipo,
            loc: loc ? { linha: Number(loc.linha || 0), coluna: Number(loc.coluna || 0) } : { linha: 0, coluna: 0 }
        }, props || {});
    }

    const JusGovMarcaAst = {
        programa(corpo = [], metadados = {}, loc = null) {
            return criarNo('Programa', { corpo, metadados }, loc);
        },
        bloco(corpo = [], loc = null) {
            return criarNo('Bloco', { corpo }, loc);
        },
        declaracaoVar(nome, tipoDado, inicializador, escopo = 'local', loc = null) {
            return criarNo('DeclaracaoVar', { nome, tipoDado: tipoDado || 'auto', inicializador: inicializador || null, escopo }, loc);
        },
        atribuicao(alvo, operador, valor, loc = null) {
            return criarNo('Atribuicao', { alvo, operador: operador || '=', valor }, loc);
        },
        chamada(chamado, argumentos = [], assincrona = false, loc = null) {
            return criarNo('Chamada', { chamado, argumentos, assincrona: Boolean(assincrona) }, loc);
        },
        argumentoNomeado(nome, valor, loc = null) {
            return criarNo('ArgumentoNomeado', { nome, valor }, loc);
        },
        expressaoBinaria(operador, esquerda, direita, loc = null) {
            return criarNo('ExpressaoBinaria', { operador, esquerda, direita }, loc);
        },
        expressaoUnaria(operador, argumento, loc = null) {
            return criarNo('ExpressaoUnaria', { operador, argumento }, loc);
        },
        acessoMembro(objeto, propriedade, computado = false, loc = null) {
            return criarNo('AcessoMembro', { objeto, propriedade, computado: Boolean(computado) }, loc);
        },
        literal(valor, tipoLiteral, loc = null) {
            return criarNo('Literal', { valor, tipoLiteral }, loc);
        },
        identificador(nome, loc = null) {
            return criarNo('Identificador', { nome }, loc);
        },
        se(condicao, consequente, alternativo = null, loc = null) {
            return criarNo('Se', { condicao, consequente, alternativo }, loc);
        },
        switchNo(discriminante, casos = [], loc = null) {
            return criarNo('Switch', { discriminante, casos }, loc);
        },
        fazerEnquanto(condicao, corpo, maxIteracoes = null, loc = null) {
            return criarNo('FazerEnquanto', { condicao, corpo, maxIteracoes }, loc);
        },
        cadeiaFallback(ramos = [], loc = null) {
            return criarNo('CadeiaFallback', { ramos }, loc);
        },
        blocoCodigo(codigo, linguagem = 'ts', loc = null) {
            return criarNo('BlocoCodigo', { codigo: String(codigo || ''), linguagem }, loc);
        },
        enquanto(condicao, corpo, maxIteracoes = null, loc = null) {
            return criarNo('Enquanto', { condicao, corpo, maxIteracoes }, loc);
        },
        para(variavel, iteravel, corpo, loc = null) {
            return criarNo('Para', { variavel, iteravel, corpo }, loc);
        },
        loopNo(rotulo, corpo, loc = null) {
            return criarNo('Loop', { rotulo: rotulo || '', corpo }, loc);
        },
        tentar(rotulo, onError, blocoTry, varCatch, blocoCatch, blocoFinally, loc = null) {
            return criarNo('Tentar', { rotulo: rotulo || '', onError: onError || '', blocoTry, varCatch: varCatch || '', blocoCatch: blocoCatch || null, blocoFinally: blocoFinally || null }, loc);
        },
        retentar(opcoes, corpo, varErro, blocoFalha, loc = null) {
            return criarNo('Retentar', { opcoes: opcoes || [], corpo, varErro: varErro || '', blocoFalha: blocoFalha || null }, loc);
        },
        paralelo(opcoes, ramos = [], loc = null) {
            return criarNo('Paralelo', { opcoes: opcoes || [], ramos }, loc);
        },
        comLock(argumentos, corpo, loc = null) {
            return criarNo('ComLock', { argumentos: argumentos || [], corpo }, loc);
        },
        comTimeout(ms, corpo, loc = null) {
            return criarNo('ComTimeout', { ms, corpo }, loc);
        },
        escopoBloco(argumentos, corpo, loc = null) {
            return criarNo('Escopo', { argumentos: argumentos || [], corpo }, loc);
        },
        spawnBloco(argumentos, corpo, loc = null) {
            return criarNo('Spawn', { argumentos: argumentos || [], corpo }, loc);
        },
        eventoOn(alvo, corpo, loc = null) {
            return criarNo('EventoOn', { alvo, corpo }, loc);
        },
        retorno(valor = null, loc = null) {
            return criarNo('Retorno', { valor }, loc);
        },
        fluxoControle(comando, alvo = null, loc = null) {
            return criarNo('FluxoControle', { comando, alvo }, loc);
        },
        instrucaoDesabilitada(instrucao, loc = null) {
            return criarNo('InstrucaoDesabilitada', { instrucao }, loc);
        },
        /* ADR-053 / ROOT-23: Nós poliglotas da IR Tipada / AST Normalizada (Power Fx + Reatividade + Ponte WIT) */
        formulaReativa(alvo, dependencias = [], expressao = null, fonteOriginal = '', loc = null) {
            return criarNo('FormulaReativa', {
                alvo: String(alvo || '').replace(/^\$/, ''),
                dependencias: Array.isArray(dependencias) ? dependencias : [],
                expressao,
                fonteOriginal: String(fonteOriginal || ''),
                especializacao: 'GENERICO'
            }, loc);
        },
        sinalDecl(nome, valorInicial = null, loc = null) {
            return criarNo('SinalDecl', { nome: String(nome || '').replace(/^\$/, ''), valorInicial }, loc);
        },
        efeitoReativo(dependencias = [], corpo = null, loc = null) {
            return criarNo('EfeitoReativo', { dependencias: Array.isArray(dependencias) ? dependencias : [], corpo }, loc);
        },
        chamadaWit(iface, metodo, argumentos = [], capability = '', loc = null) {
            return criarNo('ChamadaWit', { iface: String(iface || ''), metodo: String(metodo || ''), argumentos: Array.isArray(argumentos) ? argumentos : [], capability: String(capability || '') }, loc);
        },
        /* ADR-058 / ARQ-75: Nós de Orientação a Objetos na AST Normalizada (JS/TS/Python/Pascal OO/C#/Java -> Marca) */
        declaracaoClasse(nome, classePai = '', metodos = [], loc = null) {
            return criarNo('DeclaracaoClasse', {
                nome: String(nome || '').trim(),
                classePai: String(classePai || '').trim(),
                metodos: Array.isArray(metodos) ? metodos : []
            }, loc);
        },
        metodoClasse(nome, parametros = [], corpo = null, assincrono = false, loc = null) {
            return criarNo('MetodoClasse', {
                nome: String(nome || '').trim(),
                parametros: Array.isArray(parametros) ? parametros : [],
                corpo: corpo || criarNo('Bloco', { corpo: [] }, loc),
                assincrono: Boolean(assincrono)
            }, loc);
        },
        novaInstancia(classeNome, argumentos = [], loc = null) {
            return criarNo('NovaInstancia', {
                classeNome: String(classeNome || '').trim(),
                argumentos: Array.isArray(argumentos) ? argumentos : []
            }, loc);
        },
        referenciaThis(loc = null) {
            return criarNo('ReferenciaThis', {}, loc);
        },
        /* ADR-100 / ARQ-126: Fábricas canônicas completas para 49/49 nós AST (ES2022 + Módulos) */
        referenciaSuper(loc = null) {
            return criarNo('ReferenciaSuper', {}, loc);
        },
        paraClassico(inicializador = null, condicao = null, atualizacao = null, corpo = null, maxIteracoes = null, loc = null) {
            return criarNo('ParaClassico', { inicializador, condicao, atualizacao, corpo: corpo || criarNo('Bloco', { corpo: [] }, loc), maxIteracoes }, loc);
        },
        literalArray(elementos = [], loc = null) {
            return criarNo('LiteralArray', { elementos: Array.isArray(elementos) ? elementos : [] }, loc);
        },
        literalObjeto(propriedades = [], loc = null) {
            return criarNo('LiteralObjeto', { propriedades: Array.isArray(propriedades) ? propriedades : [] }, loc);
        },
        expressaoCondicional(condicao, consequente, alternativo, loc = null) {
            return criarNo('ExpressaoCondicional', { condicao, consequente, alternativo }, loc);
        },
        esperar(argumento, loc = null) {
            return criarNo('Esperar', { argumento }, loc);
        },
        templateString(quasis = [''], expressoes = [], loc = null) {
            return criarNo('TemplateString', { quasis: Array.isArray(quasis) ? quasis : [''], expressoes: Array.isArray(expressoes) ? expressoes : [] }, loc);
        },
        espalhamento(argumento, loc = null) {
            return criarNo('Espalhamento', { argumento }, loc);
        },
        importacaoModulo(especificadores = [], origem = '', padrao = '', loc = null) {
            return criarNo('ImportacaoModulo', { especificadores: Array.isArray(especificadores) ? especificadores : [], origem: String(origem || ''), padrao: String(padrao || '') }, loc);
        },
        exportacaoModulo(declaracao = null, especificadores = [], loc = null) {
            return criarNo('ExportacaoModulo', { declaracao, especificadores: Array.isArray(especificadores) ? especificadores : [] }, loc);
        },
        exportacaoPadrao(declaracao = null, loc = null) {
            return criarNo('ExportacaoPadrao', { declaracao }, loc);
        },

        /**
         * Percorre recursivamente todos os 49 tipos de nós da AST invocando visitante(no, pai),
         * incluindo sub-estruturas compostas (casos de Switch com teste+corpo, propriedades de LiteralObjeto, etc.).
         */
        percorrer(no, visitante, pai = null) {
            if (!no || typeof no !== 'object') return;
            if (typeof visitante === 'function') visitante(no, pai);
            const chaves = Object.keys(no);
            for (let i = 0; i < chaves.length; i++) {
                const k = chaves[i];
                if (k === 'loc' || k === 'tipoNo') continue;
                const v = no[k];
                if (Array.isArray(v)) {
                    for (let j = 0; j < v.length; j++) {
                        const it = v[j];
                        if (!it || typeof it !== 'object') continue;
                        if (it.tipoNo) {
                            this.percorrer(it, visitante, no);
                        } else {
                            if (it.teste && typeof it.teste === 'object' && it.teste.tipoNo) this.percorrer(it.teste, visitante, no);
                            if (it.chaveExpr && typeof it.chaveExpr === 'object' && it.chaveExpr.tipoNo) this.percorrer(it.chaveExpr, visitante, no);
                            if (it.valor && typeof it.valor === 'object' && it.valor.tipoNo) this.percorrer(it.valor, visitante, no);
                            if (it.argumento && typeof it.argumento === 'object' && it.argumento.tipoNo) this.percorrer(it.argumento, visitante, no);
                            if (Array.isArray(it.corpo)) it.corpo.forEach((n2) => this.percorrer(n2, visitante, no));
                        }
                    }
                } else if (v && typeof v === 'object' && v.tipoNo) {
                    this.percorrer(v, visitante, no);
                }
            }
        },

        /**
         * Gera resumo métrico da AST para o Studio e para o Monitoramento Global.
         */
        resumirAst(ast) {
            const contagemPorTipo = {};
            let totalNos = 0;
            this.percorrer(ast, (no) => {
                totalNos++;
                contagemPorTipo[no.tipoNo] = (contagemPorTipo[no.tipoNo] || 0) + 1;
            });
            return { totalNos, contagemPorTipo };
        }
    };

    return Object.freeze(JusGovMarcaAst);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "ast";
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
            origem: "src/mod-automate/compiler/ast.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
