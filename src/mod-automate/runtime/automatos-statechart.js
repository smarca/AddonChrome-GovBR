/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/automatos-statechart.js
- Hash: 509131d8216b775d3145a9553966917f
- Sign: 7fd7e426112848ab112eba50fbf3594ce00afe7ff9ed5bceac0a4e9112039c3c
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/automatos-statechart.js
 * - Classe Exportada: JusGovMarcaStatechart (UMD/IIFE)
 * - Responsabilidade: Statecharts / Máquinas de Estados Finitos (FSM) determinísticas,
 *   validador formal JSON Schema (rejeitando NaN/Infinity, com minItems/maxItems/additionalProperties)
 *   e FSM de protocolo de rede, com NULL_OBJECT 1:1 e destruir() ROOT-38.
 * - Referências: ADR-015, ADR-207, ROOT-22, ROOT-38, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaStatechart = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NULL_STATECHART = Object.freeze({
        definir: () => null,
        podeTransicionar: () => false,
        transicionar: async () => ({ ok: false, motivo: 'null_object', estado: '' }),
        obterEstado: () => '',
        obterHistorico: () => [],
        obterSnapshot: () => null,
        observar: () => (() => { }),
        listarMaquinas: () => [],
        criarMaquinaProtocoloRede: () => null,
        destruir: () => true
    });

    function _buscarRegraEvento(cfgAtual, evento) {
        if (!cfgAtual || !cfgAtual.on) return null;
        if (Object.prototype.hasOwnProperty.call(cfgAtual.on, evento)) return cfgAtual.on[evento];
        const evLow = String(evento || '').toLowerCase();
        const k = Object.keys(cfgAtual.on).find((x) => x.toLowerCase() === evLow);
        return k ? cfgAtual.on[k] : null;
    }

    class JusGovMarcaStatechart {
        static get NULL_OBJECT() { return NULL_STATECHART; }

        constructor(opcoes = {}) {
            this._maquinas = new Map();
            this._onTransicao = typeof opcoes.onTransicao === 'function' ? opcoes.onTransicao : null;
        }

        definir(id, definicao = {}) {
            const chaveOrig = String(id || '').trim(), chave = chaveOrig.toLowerCase();
            if (!chave || !definicao || typeof definicao !== 'object') throw new Error('Definição de Statechart inválida.');
            const estados = (definicao.estados && typeof definicao.estados === 'object') ? definicao.estados : {};
            const inicial = String(definicao.inicial || Object.keys(estados)[0] || 'ocioso');
            const maquina = {
                id: chaveOrig, inicial, atual: inicial, estados,
                contexto: Object.assign({}, definicao.contexto || {}),
                historico: [{ ts: Date.now(), de: null, para: inicial, evento: '__INIT__' }],
                ouvintes: new Set()
            };
            this._maquinas.set(chave, maquina);
            return this.obterSnapshot(chave);
        }

        /* ADR-207: Lookup case-insensitive consistente com transicionar() */
        podeTransicionar(id, evento, payload = null) {
            const m = this._maquinas.get(String(id || '').trim().toLowerCase());
            if (!m) return false;
            const regra = _buscarRegraEvento(m.estados[m.atual], evento);
            if (!regra) return false;
            if (typeof regra === 'object' && typeof regra.guard === 'function') {
                try { return Boolean(regra.guard(m.contexto, payload)); } catch (_) { return false; }
            }
            return true;
        }

        async transicionar(id, evento, payload = null) {
            const m = this._maquinas.get(String(id || '').trim().toLowerCase());
            if (!m) return { ok: false, motivo: `Statechart "${id}" não encontrado.`, estado: '' };
            const cfgAtual = m.estados[m.atual] || {};
            const regra = _buscarRegraEvento(cfgAtual, evento);
            if (!regra) return { ok: false, motivo: `Evento "${evento}" não permitido no estado "${m.atual}".`, estado: m.atual };

            const destino = typeof regra === 'string' ? regra : String(regra.target || regra.destino || '');
            if (!destino || !Object.prototype.hasOwnProperty.call(m.estados, destino)) {
                return { ok: false, motivo: `Estado destino "${destino}" inexistente em "${id}".`, estado: m.atual };
            }
            if (typeof regra === 'object' && typeof regra.guard === 'function') {
                const passou = await regra.guard(m.contexto, payload);
                if (!passou) return { ok: false, motivo: `Guarda bloqueou transição "${m.atual}" --(${evento})--> "${destino}".`, estado: m.atual };
            }

            const estadoAnterior = m.atual;
            if (typeof cfgAtual.onExit === 'function') await cfgAtual.onExit(m.contexto, payload);
            if (typeof regra === 'object' && typeof regra.action === 'function') await regra.action(m.contexto, payload);
            m.atual = destino;
            const regHist = { ts: Date.now(), de: estadoAnterior, para: destino, evento, payload };
            m.historico.push(regHist);
            if (m.historico.length > 100) m.historico.shift();

            const cfgNovo = m.estados[destino] || {};
            if (typeof cfgNovo.onEnter === 'function') await cfgNovo.onEnter(m.contexto, payload);
            m.ouvintes.forEach((fn) => { try { fn(regHist, m); } catch (_) { } });
            if (this._onTransicao) { try { this._onTransicao(m.id, regHist); } catch (_) { } }

            return { ok: true, de: estadoAnterior, estado: destino, evento, contexto: Object.assign({}, m.contexto) };
        }

        observar(id, fn) {
            const m = this._maquinas.get(String(id || '').trim().toLowerCase());
            if (!m || typeof fn !== 'function') return () => { };
            m.ouvintes.add(fn);
            return () => { try { m.ouvintes.delete(fn); } catch (_) { } };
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
                id: m.id, estado: m.atual, inicial: m.inicial,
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

        destruir() {
            this._maquinas.forEach((m) => { if (m && m.ouvintes) m.ouvintes.clear(); });
            this._maquinas.clear();
            this._onTransicao = null;
            return true;
        }

        static validarJsonSchema(dados, schema, caminho = '$') {
            const erros = [];
            if (!schema || typeof schema !== 'object') return { valido: true, erros };

            const tipoEsperado = schema.type;
            if (tipoEsperado) {
                const tipos = Array.isArray(tipoEsperado) ? tipoEsperado : [tipoEsperado];
                const tipoReal = dados === null ? 'null' : (Array.isArray(dados) ? 'array' : typeof dados);
                const bate = tipos.some((t) => {
                    if (t === 'integer') return typeof dados === 'number' && Number.isInteger(dados);
                    if (t === 'number') return typeof dados === 'number' && Number.isFinite(dados);
                    return t === tipoReal;
                });
                if (!bate) {
                    erros.push({ caminho, codigo: 'SCHEMA_TIPO', mensagem: `Esperado tipo "${tipos.join('|')}", recebido "${tipoReal}".` });
                    return { valido: false, erros };
                }
            }

            if (Array.isArray(schema.enum) && !schema.enum.includes(dados)) {
                erros.push({ caminho, codigo: 'SCHEMA_ENUM', mensagem: `Valor "${dados}" não pertence aos valores permitidos [${schema.enum.join(', ')}].` });
            }
            if (typeof dados === 'string') {
                if (typeof schema.minLength === 'number' && dados.length < schema.minLength) erros.push({ caminho, codigo: 'SCHEMA_MIN_LEN', mensagem: `Comprimento mínimo é ${schema.minLength}.` });
                if (typeof schema.maxLength === 'number' && dados.length > schema.maxLength) erros.push({ caminho, codigo: 'SCHEMA_MAX_LEN', mensagem: `Comprimento máximo é ${schema.maxLength}.` });
                if (typeof schema.pattern === 'string') {
                    try { if (!new RegExp(schema.pattern).test(dados)) erros.push({ caminho, codigo: 'SCHEMA_PATTERN', mensagem: `Texto não corresponde ao padrão /${schema.pattern}/.` }); } catch (_) { }
                }
            }
            if (typeof dados === 'number' && Number.isFinite(dados)) {
                if (typeof schema.minimum === 'number' && dados < schema.minimum) erros.push({ caminho, codigo: 'SCHEMA_MIN', mensagem: `Valor mínimo permitido é ${schema.minimum}.` });
                if (typeof schema.maximum === 'number' && dados > schema.maximum) erros.push({ caminho, codigo: 'SCHEMA_MAX', mensagem: `Valor máximo permitido é ${schema.maximum}.` });
            }
            if (Array.isArray(dados)) {
                if (typeof schema.minItems === 'number' && dados.length < schema.minItems) erros.push({ caminho, codigo: 'SCHEMA_MIN_ITEMS', mensagem: `Mínimo de ${schema.minItems} itens.` });
                if (typeof schema.maxItems === 'number' && dados.length > schema.maxItems) erros.push({ caminho, codigo: 'SCHEMA_MAX_ITEMS', mensagem: `Máximo de ${schema.maxItems} itens.` });
                if (schema.items) dados.forEach((item, idx) => { const rItem = this.validarJsonSchema(item, schema.items, `${caminho}[${idx}]`); if (!rItem.valido) erros.push(...rItem.erros); });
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
                    if (schema.additionalProperties === false) {
                        Object.keys(dados).forEach((k) => {
                            if (!Object.prototype.hasOwnProperty.call(schema.properties, k)) {
                                erros.push({ caminho: `${caminho}.${k}`, codigo: 'SCHEMA_PROP_EXTRA', mensagem: `Propriedade adicional não permitida: "${k}".` });
                            }
                        });
                    }
                }
            }
            return { valido: erros.length === 0, erros };
        }
    }

    return JusGovMarcaStatechart;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'automatos_statechart';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/automatos-statechart.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
