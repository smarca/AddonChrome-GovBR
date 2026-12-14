/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/automatos-statechart.js
- Hash: 61eee153b62d0847698df1321aaa33fe
- Sign: deb66740df851a4bdc025a70f09e51affa0f3331fb602f7cb5dc6aee50d9d153
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/automatos-statechart.js
 * - Classe Exportada: JusGovMarcaStatechart (UMD/IIFE)
 * - Responsabilidade: Aplicação prática de Linguagens Formais e Autômatos no
 *   módulo de automação:
 *   (1) Statecharts / Máquinas de Estados Finitos (FSM) previsíveis com estados
 *       hierárquicos, guardas condicionais, hooks onEnter/onExit e histórico;
 *   (2) Validador Estrutural JSON Schema (autômato determinístico de validação de
 *       payloads, diálogos, variáveis e saídas estruturadas de IA/LLMs);
 *   (3) Máquina de Estados de Rede/Protocolo (IDLE -> REQUESTING -> COMPLETED|FAILED -> CLOSED).
 * - Referências: ADR-015, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaStatechart = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Gerenciador de Statecharts (FSM), Validação JSON Schema e Estados de Protocolo.
     */
    class JusGovMarcaStatechart {
        static get NULL_OBJECT() { return Object.freeze({ definir: () => null, transicionar: () => '', obterEstado: () => '', listarMaquinas: () => [] }); }
        constructor(opcoes = {}) {
            this._maquinas = new Map();
            this._onTransicao = typeof opcoes.onTransicao === 'function' ? opcoes.onTransicao : null;
        }

        /**
         * Define e inicializa uma Máquina de Estados Finitos / Statechart nomeada.
         * @param {string} id
         * @param {{ inicial: string, estados: Object, contexto?: Object }} definicao
         */
        definir(id, definicao = {}) {
            const chaveOrig = String(id || '').trim(); const chave = chaveOrig.toLowerCase();
            if (!chave || !definicao || typeof definicao !== 'object') {
                throw new Error('Definição de Statechart inválida.');
            }
            const estados = (definicao.estados && typeof definicao.estados === 'object') ? definicao.estados : {};
            const inicial = String(definicao.inicial || Object.keys(estados)[0] || 'ocioso');
            const maquina = {
                id: chaveOrig,
                inicial,
                atual: inicial,
                estados,
                contexto: Object.assign({}, definicao.contexto || {}),
                historico: [{ ts: Date.now(), de: null, para: inicial, evento: '__INIT__' }],
                ouvintes: new Set()
            };
            this._maquinas.set(chave, maquina);
            return this.obterSnapshot(chave);
        }

        /**
         * Verifica se um evento pode ser disparado a partir do estado atual (incluindo guarda opcional).
         */
        podeTransicionar(id, evento, payload = null) {
            const m = this._maquinas.get(String(id || '').trim().toLowerCase());
            if (!m) return false;
            const cfgAtual = m.estados[m.atual];
            if (!cfgAtual || !cfgAtual.on || !cfgAtual.on[evento]) return false;
            const regra = cfgAtual.on[evento];
            if (typeof regra === 'object' && typeof regra.guard === 'function') {
                try { return Boolean(regra.guard(m.contexto, payload)); } catch (_) { return false; }
            }
            return true;
        }

        /**
         * Executa transição determinística na FSM, acionando onExit, guarda, atualização e onEnter.
         */
        async transicionar(id, evento, payload = null) {
            const m = this._maquinas.get(String(id || '').trim().toLowerCase());
            if (!m) {
                return { ok: false, motivo: `Statechart "${id}" não encontrado.`, estado: '' };
            }
            const cfgAtual = m.estados[m.atual] || {};
            const evLow = String(evento || '').toLowerCase();
            const evKeyReal = cfgAtual.on ? Object.keys(cfgAtual.on).find((k) => k.toLowerCase() === evLow) : null;
            const regra = evKeyReal ? cfgAtual.on[evKeyReal] : null;
            if (!regra) {
                return { ok: false, motivo: `Evento "${evento}" não permitido no estado "${m.atual}".`, estado: m.atual };
            }

            const destino = typeof regra === 'string' ? regra : String(regra.target || regra.destino || '');
            if (!destino || !Object.prototype.hasOwnProperty.call(m.estados, destino)) {
                return { ok: false, motivo: `Estado destino "${destino}" inexistente em "${id}".`, estado: m.atual };
            }
            if (typeof regra === 'object' && typeof regra.guard === 'function') {
                const passou = await regra.guard(m.contexto, payload);
                if (!passou) {
                    return { ok: false, motivo: `Guarda bloqueou transição "${m.atual}" --(${evento})--> "${destino}".`, estado: m.atual };
                }
            }

            const estadoAnterior = m.atual;
            if (typeof cfgAtual.onExit === 'function') {
                await cfgAtual.onExit(m.contexto, payload);
            }
            if (typeof regra === 'object' && typeof regra.action === 'function') {
                await regra.action(m.contexto, payload);
            }
            m.atual = destino;
            const regHist = { ts: Date.now(), de: estadoAnterior, para: destino, evento, payload };
            m.historico.push(regHist);
            if (m.historico.length > 100) m.historico.shift();

            const cfgNovo = m.estados[destino] || {};
            if (typeof cfgNovo.onEnter === 'function') {
                await cfgNovo.onEnter(m.contexto, payload);
            }

            m.ouvintes.forEach((fn) => { try { fn(regHist, m); } catch (_) { } });
            if (this._onTransicao) { try { this._onTransicao(m.id, regHist); } catch (_) { } }

            return { ok: true, de: estadoAnterior, estado: destino, evento, contexto: Object.assign({}, m.contexto) };
        }

        obterEstado(id) {
            const m = this._maquinas.get(String(id || '').trim().toLowerCase());
            return m ? m.atual : '';
        }

        obterHistorico(id) {
            const m = this._maquinas.get(String(id || '').trim().toLowerCase());
            return m ? m.historico.slice() : [];
        }

        obterSnapshot(id) {
            const m = this._maquinas.get(String(id || '').trim().toLowerCase());
            if (!m) return null;
            return {
                id: m.id,
                estado: m.atual,
                inicial: m.inicial,
                estadosDisponiveis: Object.keys(m.estados),
                transicoesPermitidas: Object.keys((m.estados[m.atual] && m.estados[m.atual].on) || {}),
                totalTransicoes: m.historico.length - 1
            };
        }

        listarMaquinas() {
            const out = [];
            this._maquinas.forEach((_m, id) => out.push(this.obterSnapshot(id)));
            return out;
        }

        /**
         * Cria rapidamente uma FSM padrão de protocolo de rede/requisição (HTTP/WebSocket/Navegação).
         */
        criarMaquinaProtocoloRede(id = 'rede_padrao') {
            return this.definir(id, {
                inicial: 'IDLE',
                estados: {
                    IDLE: { on: { CONECTAR: 'CONNECTING', REQUISITAR: 'REQUESTING' } },
                    CONNECTING: { on: { CONECTADO: 'OPEN', FALHA: 'FAILED', FECHAR: 'CLOSED' } },
                    OPEN: { on: { REQUISITAR: 'REQUESTING', FECHAR: 'CLOSED', FALHA: 'FAILED' } },
                    REQUESTING: { on: { RESPOSTA: 'COMPLETED', TIMEOUT: 'FAILED', FALHA: 'FAILED', ABORTAR: 'CLOSED' } },
                    COMPLETED: { on: { REQUISITAR: 'REQUESTING', REINICIAR: 'IDLE', FECHAR: 'CLOSED' } },
                    FAILED: { on: { TENTAR_NOVAMENTE: 'REQUESTING', REINICIAR: 'IDLE', FECHAR: 'CLOSED' } },
                    CLOSED: { on: { REINICIAR: 'IDLE' } }
                }
            });
        }

        /**
         * Validador determinístico de JSON Schema (gramática estruturada via autômato),
         * garantindo integridade de dados, formulários e saídas estruturadas de IA/LLMs.
         * @param {*} dados
         * @param {Object} schema
         * @param {string} [caminho]
         */
        static validarJsonSchema(dados, schema, caminho = '$') {
            const erros = [];
            if (!schema || typeof schema !== 'object') return { valido: true, erros };

            const tipoEsperado = schema.type;
            if (tipoEsperado) {
                const tipos = Array.isArray(tipoEsperado) ? tipoEsperado : [tipoEsperado];
                const tipoReal = dados === null ? 'null' : (Array.isArray(dados) ? 'array' : typeof dados);
                const bate = tipos.some((t) => (t === 'integer' ? (typeof dados === 'number' && Number.isInteger(dados)) : (t === tipoReal)));
                if (!bate) {
                    erros.push({ caminho, codigo: 'SCHEMA_TIPO', mensagem: `Esperado tipo "${tipos.join('|')}", recebido "${tipoReal}".` });
                    return { valido: false, erros };
                }
            }

            if (Array.isArray(schema.enum) && !schema.enum.includes(dados)) {
                erros.push({ caminho, codigo: 'SCHEMA_ENUM', mensagem: `Valor "${dados}" não pertence aos valores permitidos [${schema.enum.join(', ')}].` });
            }

            if (typeof dados === 'string') {
                if (typeof schema.minLength === 'number' && dados.length < schema.minLength) {
                    erros.push({ caminho, codigo: 'SCHEMA_MIN_LEN', mensagem: `Comprimento mínimo é ${schema.minLength}.` });
                }
                if (typeof schema.maxLength === 'number' && dados.length > schema.maxLength) {
                    erros.push({ caminho, codigo: 'SCHEMA_MAX_LEN', mensagem: `Comprimento máximo é ${schema.maxLength}.` });
                }
                if (typeof schema.pattern === 'string') {
                    try {
                        const rx = new RegExp(schema.pattern);
                        if (!rx.test(dados)) {
                            erros.push({ caminho, codigo: 'SCHEMA_PATTERN', mensagem: `Texto não corresponde ao padrão /${schema.pattern}/.` });
                        }
                    } catch (_) { }
                }
            }

            if (typeof dados === 'number') {
                if (typeof schema.minimum === 'number' && dados < schema.minimum) {
                    erros.push({ caminho, codigo: 'SCHEMA_MIN', mensagem: `Valor mínimo permitido é ${schema.minimum}.` });
                }
                if (typeof schema.maximum === 'number' && dados > schema.maximum) {
                    erros.push({ caminho, codigo: 'SCHEMA_MAX', mensagem: `Valor máximo permitido é ${schema.maximum}.` });
                }
            }

            if (Array.isArray(dados) && schema.items) {
                dados.forEach((item, idx) => {
                    const rItem = this.validarJsonSchema(item, schema.items, `${caminho}[${idx}]`);
                    if (!rItem.valido) erros.push(...rItem.erros);
                });
            }

            if (dados && typeof dados === 'object' && !Array.isArray(dados)) {
                if (Array.isArray(schema.required)) {
                    schema.required.forEach((reqKey) => {
                        if (!Object.prototype.hasOwnProperty.call(dados, reqKey) || dados[reqKey] === undefined) {
                            erros.push({ caminho: `${caminho}.${reqKey}`, codigo: 'SCHEMA_OBRIGATORIO', mensagem: `Propriedade obrigatória "${reqKey}" ausente.` });
                        }
                    });
                }
                if (schema.properties && typeof schema.properties === 'object') {
                    Object.keys(schema.properties).forEach((k) => {
                        if (Object.prototype.hasOwnProperty.call(dados, k)) {
                            const rProp = this.validarJsonSchema(dados[k], schema.properties[k], `${caminho}.${k}`);
                            if (!rProp.valido) erros.push(...rProp.erros);
                        }
                    });
                }
            }

            return { valido: erros.length === 0, erros };
        }
    }

    return JusGovMarcaStatechart;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automatos_statechart";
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
            origem: "src/mod-automate/runtime/automatos-statechart.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
