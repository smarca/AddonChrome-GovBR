/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/ffi-bindings.js
- Hash: f8ab6b2f697f875ccbf114c07098d13b
- Sign: 0af85ff5fd4d0508cb9c8b550c5c5da1cb1ff4cd486902fda94b8f71c306b6c9
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/ffi-bindings.js
 * - Classe Exportada: JusGovMarcaFfiBindings (UMD/IIFE)
 * - Responsabilidade: Camada 2 do Compilador/Runtime Marca — Interface de Funções
 *   Estrangeiras (FFI) e Bindings tipados. Centraliza pontes seguras e versionadas
 *   entre scripts Marca, DOM/iframes, APIs do navegador (chrome.*), Monitor Global
 *   e módulos irmãos da extensão (mod-copia, mod-navegador, mod-XPath, mod-anti-ampulheta),
 *   com validação de contrato (tipos.js) e medição automática de latência.
 * - Referências: ADR-012, ADR-013, ADR-014, ARQ-25.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./tipos.js'));
    } else {
        root.JusGovMarcaFfiBindings = factory(root.JusGovMarcaTipos);
    }
}(typeof self !== 'undefined' ? self : this, function (TiposCls) {
    'use strict';

    /**
     * Registro central de pontes FFI tipadas entre a VM Marca e o ambiente hospedeiro MV3.
     */
    class JusGovMarcaFfiBindings {
        static get NULL_OBJECT() { return Object.freeze({ possui: () => false, registrar: () => false, invocar: async () => null, listarContratos: () => [] }); }
        constructor(opcoes = {}) {
            this._tipos = opcoes.tipos || TiposCls;
            this._observabilidade = opcoes.observabilidade || null;
            this._bindings = new Map();
            this._registrarBindingsNativosPadrao();
        }

        definirObservabilidade(obs) {
            this._observabilidade = obs || null;
        }

        /**
         * Registra uma função FFI com domínio, contrato de entrada/saída e manipulador assíncrono.
         */
        registrar(nomeCompleto, definicao) {
            const chaveOrig = String(nomeCompleto || '').trim();
            const chave = chaveOrig.toLowerCase();
            if (!chave || !definicao || typeof definicao.executar !== 'function') return false;
            this._bindings.set(chave, {
                nome: chaveOrig,
                dominio: String(definicao.dominio || chave.split('.')[0] || 'nativo'),
                versao: String(definicao.versao || '1.0'),
                contrato: Array.isArray(definicao.contrato) ? definicao.contrato : [],
                tipoRetorno: String(definicao.tipoRetorno || 'auto'),
                descricao: String(definicao.descricao || ''),
                executar: definicao.executar
            });
            return true;
        }

        /**
         * Lista o catálogo completo de pontes FFI disponíveis (consumido pelo Studio e Análise Semântica).
         */
        listarCatalogo() {
            const lista = [];
            this._bindings.forEach((b) => {
                lista.push({
                    nome: b.nome,
                    dominio: b.dominio,
                    versao: b.versao,
                    contrato: b.contrato,
                    tipoRetorno: b.tipoRetorno,
                    descricao: b.descricao
                });
            });
            return lista;
        }

        possui(nomeCompleto) {
            return this._bindings.has(String(nomeCompleto || '').trim().toLowerCase());
        }

        /**
         * Invoca uma ponte FFI com validação de contrato, medição de latência e captura estruturada.
         */
        async invocar(nomeCompleto, args = [], contextoExec = {}) {
            const chaveOrig = String(nomeCompleto || '').trim();
            const chave = chaveOrig.toLowerCase();
            const binding = this._bindings.get(chave);
            if (!binding) {
                throw Object.assign(new Error(`Função FFI "${chave}" não registrada no ambiente.`), { codigo: 'FFI_NAO_ENCONTRADA' });
            }

            let argsValidados = Array.isArray(args) ? args : [args];
            if (this._tipos && binding.contrato.length > 0) {
                const v = this._tipos.validarContrato(argsValidados, binding.contrato);
                if (!v.ok) {
                    throw Object.assign(new Error(`Contrato FFI inválido em "${chave}": ${v.erros.join(' | ')}`), { codigo: 'FFI_CONTRATO_INVALIDO' });
                }
                argsValidados = v.valores;
            }

            const tIni = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            try {
                const retorno = await binding.executar(argsValidados, contextoExec);
                const durMs = Math.max(0, ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - tIni);
                if (this._observabilidade && typeof this._observabilidade.registrarMetricaSpan === 'function') {
                    this._observabilidade.registrarMetricaSpan(`ffi:${chave}`, durMs, true, { dominio: binding.dominio });
                }
                return retorno;
            } catch (err) {
                const durMs = Math.max(0, ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - tIni);
                if (this._observabilidade && typeof this._observabilidade.registrarMetricaSpan === 'function') {
                    this._observabilidade.registrarMetricaSpan(`ffi:${chave}`, durMs, false, { dominio: binding.dominio, erro: String(err && err.message || err) });
                }
                throw err;
            }
        }

        /**
         * Registra bindings nativos essenciais de StdLib, Navegador, Clipboard e Módulos Irmãos.
         */
        _registrarBindingsNativosPadrao() {
                        /* ADR-036: Funções puras padrão da Linguagem Marca disponíveis diretamente na VM e Sandbox */
            const registrarPura = (nomes, tipoRetorno, desc, fnExec) => {
                (Array.isArray(nomes) ? nomes : [nomes]).forEach((nm) => {
                    this.registrar(nm, { dominio: 'stdlib', tipoRetorno, descricao: desc, contrato: [], executar: fnExec });
                });
            };
            registrarPura(['concat', 'concatenar', 'str.concat'], 'string', 'Concatena múltiplos valores em texto.', (args) => args.map((x) => (x === undefined || x === null ? '' : String(x))).join(''));
            registrarPura(['str.remove', 'str.subtract', 'removerTexto', 'remover'], 'string', 'Remove ocorrências de substrings do texto base.', (args) => {
                let base = String(args[0] ?? '');
                for (let i = 1; i < args.length; i++) { const rm = String(args[i] ?? ''); if (rm) base = base.split(rm).join(''); }
                return base;
            });
            registrarPura(['isBlank', 'isEmpty', 'isBlankOrError'], 'boolean', 'Verifica se o valor é nulo, indefinido ou vazio.', ([v]) => v === undefined || v === null || String(v).trim() === '');
            registrarPura(['coalesce'], 'auto', 'Retorna o primeiro valor não vazio/nulo.', (args) => { for (let i = 0; i < args.length; i++) if (args[i] !== undefined && args[i] !== null && args[i] !== '') return args[i]; return ''; });
            registrarPura(['contains'], 'boolean', 'Verifica se o texto contém a substring (case-insensitive).', ([a, b]) => String(a ?? '').toLowerCase().includes(String(b ?? '').toLowerCase()));
            registrarPura(['startsWith'], 'boolean', 'Verifica se o texto inicia com o prefixo.', ([a, b]) => String(a ?? '').toLowerCase().startsWith(String(b ?? '').toLowerCase()));
            registrarPura(['endsWith'], 'boolean', 'Verifica se o texto termina com o sufixo.', ([a, b]) => String(a ?? '').toLowerCase().endsWith(String(b ?? '').toLowerCase()));
            registrarPura(['split', 'str.split'], 'list', 'Divide texto em lista pelo separador.', ([txt, sep]) => String(txt ?? '').split(sep !== undefined ? String(sep) : ',').map((s) => s.trim()).filter(Boolean));
            registrarPura(['toNumber'], 'number', 'Converte valor para número.', ([v]) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; });
            registrarPura(['toInt'], 'number', 'Converte valor para inteiro.', ([v]) => { const n = parseInt(String(v ?? ''), 10); return Number.isFinite(n) ? n : 0; });
            registrarPura(['toString'], 'string', 'Converte valor para texto.', ([v]) => (v === undefined || v === null ? '' : String(v)));
            registrarPura(['toBoolean'], 'boolean', 'Converte valor para booleano.', ([v]) => (v === true || String(v).trim().toLowerCase() === 'true' || v === 1 || v === '1'));
            registrarPura(['math.max'], 'number', 'Maior valor numérico.', (args) => Math.max(...args.map((x) => Number(x) || 0)));
            registrarPura(['math.min'], 'number', 'Menor valor numérico.', (args) => Math.min(...args.map((x) => Number(x) || 0)));
            registrarPura(['math.round'], 'number', 'Arredonda valor.', ([v]) => Math.round(Number(v) || 0));
            registrarPura(['regex.parse'], 'string', 'Extrai captura de regex de um texto.', ([fonte, padrao, grupo]) => {
                try { const m = String(fonte ?? '').match(new RegExp(String(padrao || ''), 'i')); return m ? String(m[Number(grupo ?? 1)] ?? m[0] ?? '') : ''; } catch (_) { return ''; }
            });
            registrarPura(['regex.replace'], 'string', 'Substitui ocorrências por regex.', ([fonte, padrao, sub]) => {
                try { return String(fonte ?? '').replace(new RegExp(String(padrao || ''), 'gi'), String(sub ?? '')); } catch (_) { return String(fonte ?? ''); }
            });
            registrarPura(['status'], 'string', 'Registra status informativo no runtime/sandbox.', ([msg]) => String(msg ?? ''));
            registrarPura(['wait', 'waitMs', 'sleep'], 'boolean', 'Espera cooperativa segura (limitada em sandbox).', async ([ms]) => {
                const dur = Math.max(0, Math.min(2000, Number(ms) || 0));
                if (dur > 0) await new Promise((r) => setTimeout(r, dur));
                return true;
            });

            this.registrar('str.trim', {
                dominio: 'stdlib', tipoRetorno: 'string', descricao: 'Remove espaços nas extremidades do texto.',
                contrato: [{ nome: 'texto', tipo: 'string', obrigatorio: true }],
                executar: ([s]) => s.trim()
            });
            this.registrar('str.upper', {
                dominio: 'stdlib', tipoRetorno: 'string', descricao: 'Converte texto para maiúsculas.',
                contrato: [{ nome: 'texto', tipo: 'string', obrigatorio: true }],
                executar: ([s]) => s.toUpperCase()
            });
            this.registrar('str.lower', {
                dominio: 'stdlib', tipoRetorno: 'string', descricao: 'Converte texto para minúsculas.',
                contrato: [{ nome: 'texto', tipo: 'string', obrigatorio: true }],
                executar: ([s]) => s.toLowerCase()
            });
            this.registrar('str.contains', {
                dominio: 'stdlib', tipoRetorno: 'boolean', descricao: 'Verifica se o texto contém trecho especificado.',
                contrato: [{ nome: 'texto', tipo: 'string', obrigatorio: true }, { nome: 'trecho', tipo: 'string', obrigatorio: true }],
                executar: ([s, q]) => s.includes(q)
            });
            this.registrar('isBlank', {
                dominio: 'stdlib', tipoRetorno: 'boolean', descricao: 'Retorna verdadeiro para valor nulo, indefinido ou vazio.',
                contrato: [{ nome: 'valor', tipo: 'auto', obrigatorio: false }],
                executar: ([v]) => v === null || v === undefined || String(v).trim() === ''
            });
            this.registrar('date.now', {
                dominio: 'stdlib', tipoRetorno: 'string', descricao: 'Retorna data/hora atual no padrão DD/MM/AAAA HH:MM:SS.',
                contrato: [],
                executar: () => {
                    const d = new Date();
                    const p = (n) => String(n).padStart(2, '0');
                    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
                }
            });
            this.registrar('clipboard.set', {
                dominio: 'browser', tipoRetorno: 'boolean', descricao: 'Grava texto na área de transferência do navegador.',
                contrato: [{ nome: 'texto', tipo: 'string', obrigatorio: true }],
                executar: async ([txt]) => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(txt);
                        return true;
                    }
                    return false;
                }
            });
            this.registrar('ipc.enviarBackground', {
                dominio: 'extensao', tipoRetorno: 'record', descricao: 'Envia comando tipado ao Service Worker (Mestre).',
                contrato: [{ nome: 'acao', tipo: 'string', obrigatorio: true }, { nome: 'payload', tipo: 'record', obrigatorio: false, padrao: {} }],
                executar: ([acao, payload]) => new Promise((resolve) => {
                    if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') {
                        resolve({ ok: false, motivo: 'runtime_indisponivel' });
                        return;
                    }
                    chrome.runtime.sendMessage(Object.assign({ acao }, payload || {}), (resp) => {
                        if (chrome.runtime && chrome.runtime.lastError) {
                            resolve({ ok: false, erro: chrome.runtime.lastError.message });
                            return;
                        }
                        resolve(resp || { ok: true });
                    });
                })
            });
            /* === Autômatos / Statecharts (FSM), JSON Schema, Programação Funcional (PF) e Signals Reativos (FRP) === */
            const _obterFsm = () => {
                if (!this._instFsm) {
                    const FsmCls = (typeof self !== 'undefined' && self.JusGovMarcaStatechart) || (typeof window !== 'undefined' && window.JusGovMarcaStatechart);
                    if (typeof FsmCls === 'function') this._instFsm = new FsmCls();
                }
                return this._instFsm || null;
            };
            const _obterParadigmas = () => {
                if (!this._instParadigmas) {
                    const ParCls = (typeof self !== 'undefined' && self.JusGovMarcaParadigmas) || (typeof window !== 'undefined' && window.JusGovMarcaParadigmas);
                    if (typeof ParCls === 'function') this._instParadigmas = new ParCls();
                }
                return this._instParadigmas || null;
            };

            this.registrar('fsm.define', {
                dominio: 'automatos', tipoRetorno: 'record', descricao: 'Define uma Máquina de Estados Finitos / Statechart.',
                contrato: [{ nome: 'id', tipo: 'string', obrigatorio: true }, { nome: 'definicao', tipo: 'record', obrigatorio: true }],
                executar: ([id, def]) => { const f = _obterFsm(); return f ? f.definir(id, def) : null; }
            });
            this.registrar('fsm.transition', {
                dominio: 'automatos', tipoRetorno: 'record', descricao: 'Dispara transição determinística em um Statechart.',
                contrato: [{ nome: 'id', tipo: 'string', obrigatorio: true }, { nome: 'evento', tipo: 'string', obrigatorio: true }, { nome: 'payload', tipo: 'auto', obrigatorio: false }],
                executar: async ([id, ev, pay]) => { const f = _obterFsm(); return f ? await f.transicionar(id, ev, pay) : { ok: false }; }
            });
            this.registrar('fsm.state', {
                dominio: 'automatos', tipoRetorno: 'string', descricao: 'Retorna o estado atual de um Statechart.',
                contrato: [{ nome: 'id', tipo: 'string', obrigatorio: true }],
                executar: ([id]) => { const f = _obterFsm(); return f ? f.obterEstado(id) : ''; }
            });
            this.registrar('fsm.can', {
                dominio: 'automatos', tipoRetorno: 'boolean', descricao: 'Consulta se um evento é aceito no estado atual.',
                contrato: [{ nome: 'id', tipo: 'string', obrigatorio: true }, { nome: 'evento', tipo: 'string', obrigatorio: true }],
                executar: ([id, ev]) => { const f = _obterFsm(); return f ? f.podeTransicionar(id, ev) : false; }
            });
            this.registrar('schema.validate', {
                dominio: 'automatos', tipoRetorno: 'record', descricao: 'Valida dados contra um JSON Schema formal (autômato estruturado).',
                contrato: [{ nome: 'dados', tipo: 'auto', obrigatorio: true }, { nome: 'esquema', tipo: 'record', obrigatorio: true }],
                executar: ([dados, esquema]) => {
                    const FsmCls = (typeof self !== 'undefined' && self.JusGovMarcaStatechart) || (typeof window !== 'undefined' && window.JusGovMarcaStatechart);
                    return (FsmCls && typeof FsmCls.validarJsonSchema === 'function') ? FsmCls.validarJsonSchema(dados, esquema) : { valido: true, erros: [] };
                }
            });
            this.registrar('signal.create', {
                dominio: 'reativo', tipoRetorno: 'auto', descricao: 'Cria um Signal reativo (FRP) com propagação automática.',
                contrato: [{ nome: 'nome', tipo: 'string', obrigatorio: true }, { nome: 'valorInicial', tipo: 'auto', obrigatorio: false }],
                executar: ([nome, val]) => { const p = _obterParadigmas(); return p ? p.signals.criar(nome, val) : val; }
            });
            this.registrar('signal.get', {
                dominio: 'reativo', tipoRetorno: 'auto', descricao: 'Lê o valor atual de um Signal reativo.',
                contrato: [{ nome: 'nome', tipo: 'string', obrigatorio: true }],
                executar: ([nome]) => { const p = _obterParadigmas(); return p ? p.signals.obter(nome) : undefined; }
            });
            this.registrar('signal.set', {
                dominio: 'reativo', tipoRetorno: 'auto', descricao: 'Atualiza um Signal reativo e propaga automaticamente para derivados.',
                contrato: [{ nome: 'nome', tipo: 'string', obrigatorio: true }, { nome: 'valor', tipo: 'auto', obrigatorio: true }],
                executar: ([nome, val]) => { const p = _obterParadigmas(); return p ? p.signals.definir(nome, val) : val; }
            });
            this.registrar('fn.filter', {
                dominio: 'funcional', tipoRetorno: 'list', descricao: 'Filtra uma coleção de forma pura e imutável.',
                contrato: [{ nome: 'lista', tipo: 'list', obrigatorio: true }, { nome: 'criterio', tipo: 'auto', obrigatorio: true }],
                executar: ([lista, crit]) => { const p = _obterParadigmas(); return p ? p.fn.filter(lista, crit) : lista; }
            });
            this.registrar('fn.map', {
                dominio: 'funcional', tipoRetorno: 'list', descricao: 'Transforma uma coleção de forma pura e imutável.',
                contrato: [{ nome: 'lista', tipo: 'list', obrigatorio: true }, { nome: 'chaveOuFn', tipo: 'auto', obrigatorio: true }],
                executar: ([lista, arg]) => { const p = _obterParadigmas(); return p ? p.fn.map(lista, arg) : lista; }
            });
            this.registrar('fn.reduce', {
                dominio: 'funcional', tipoRetorno: 'auto', descricao: 'Reduz coleção de forma pura (sum, count, join ou função).',
                contrato: [{ nome: 'lista', tipo: 'list', obrigatorio: true }, { nome: 'modo', tipo: 'auto', obrigatorio: true }, { nome: 'inicial', tipo: 'auto', obrigatorio: false }],
                executar: ([lista, modo, ini]) => { const p = _obterParadigmas(); return p ? p.fn.reduce(lista, modo, ini) : ini; }
            });
            this.registrar('fn.unique', {
                dominio: 'funcional', tipoRetorno: 'list', descricao: 'Remove duplicatas de lista preservando imutabilidade.',
                contrato: [{ nome: 'lista', tipo: 'list', obrigatorio: true }, { nome: 'chave', tipo: 'string', obrigatorio: false, padrao: '' }],
                executar: ([lista, chave]) => { const p = _obterParadigmas(); return p ? p.fn.unique(lista, chave) : lista; }
            });
            this.registrar('fn.sortBy', {
                dominio: 'funcional', tipoRetorno: 'list', descricao: 'Ordena coleção de forma pura sem mutar a lista original.',
                contrato: [{ nome: 'lista', tipo: 'list', obrigatorio: true }, { nome: 'chave', tipo: 'string', obrigatorio: false, padrao: '' }, { nome: 'desc', tipo: 'boolean', obrigatorio: false, padrao: false }],
                executar: ([lista, chave, desc]) => { const p = _obterParadigmas(); return p ? p.fn.sortBy(lista, chave, desc) : lista; }
            });
            this.registrar('fn.freeze', {
                dominio: 'funcional', tipoRetorno: 'auto', descricao: 'Congela recursivamente estrutura de dados garantindo imutabilidade.',
                contrato: [{ nome: 'valor', tipo: 'auto', obrigatorio: true }],
                executar: ([v]) => { const p = _obterParadigmas(); return p ? p.fn.freeze(v) : v; }
            });

            this.registrar('mod.copia.validarDado', {
                dominio: 'modulo_irmao', tipoRetorno: 'record', descricao: 'Ponte FFI com lib-verificadores para auditar CPF/CNPJ/CNJ/Data.',
                contrato: [{ nome: 'dado', tipo: 'string', obrigatorio: true }],
                executar: ([dado]) => {
                    const VerCls = (typeof window !== 'undefined' && window.JusGovVerificadores) || (typeof self !== 'undefined' && self.JusGovVerificadores);
                    if (typeof VerCls === 'function') {
                        const inst = new VerCls();
                        if (typeof inst.auditarTextoAutomatico === 'function') return inst.auditarTextoAutomatico(dado);
                    }
                    return { valido: false, motivo: 'modulo_verificador_nao_carregado' };
                }
            });
        }
    }

    return JusGovMarcaFfiBindings;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "ffi_bindings";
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
            origem: "src/mod-automate/compiler/ffi-bindings.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
