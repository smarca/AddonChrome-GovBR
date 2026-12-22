/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/ffi-bindings.js
- Hash: bec7590526c55ececa8aa537420bf5ce
- Sign: d714a8a381c9cf06dafa0f235af037d77a107bfb9c0e2a463736f2b432506a8a
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/ffi-bindings.js
 * - Classe Exportada: JusGovMarcaFfiBindings (UMD/IIFE)
 * - Responsabilidade: Camada 2 do Compilador/Runtime Marca - Interface de Funções Estrangeiras (FFI)
 *   com validação de contrato (tipos.js), paridade ROOT-40, ponte real para lib-verificadores,
 *   Statechart/Signals/PF e descarte determinístico destruir().
 * - Referências: ADR-012, ADR-013, ADR-014, ADR-207, ARQ-25, ROOT-22, ROOT-38, ROOT-40.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(require('./tipos.js')); }
    else { root.JusGovMarcaFfiBindings = factory(root.JusGovMarcaTipos); }
}(typeof self !== 'undefined' ? self : this, function (TiposCls) {
    'use strict';

    const NULL_FFI = Object.freeze({
        definirObservabilidade: () => { },
        possui: () => false,
        registrar: () => false,
        invocar: async () => null,
        listarCatalogo: () => [],
        listarContratos: () => [],
        destruir: () => true
    });

    class JusGovMarcaFfiBindings {
        static get NULL_OBJECT() { return NULL_FFI; }

        constructor(opcoes = {}) {
            this._tipos = opcoes.tipos || TiposCls;
            this._observabilidade = opcoes.observabilidade || null;
            this._bindings = new Map();
            this._instFsm = null;
            this._instParadigmas = null;
            this._registrarBindingsNativosPadrao();
        }

        definirObservabilidade(obs) { this._observabilidade = obs || null; }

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

        listarCatalogo() {
            const lista = [];
            this._bindings.forEach((b) => lista.push({ nome: b.nome, dominio: b.dominio, versao: b.versao, contrato: b.contrato, tipoRetorno: b.tipoRetorno, descricao: b.descricao }));
            return lista;
        }

        listarContratos() { return this.listarCatalogo(); }

        possui(nomeCompleto) { return this._bindings.has(String(nomeCompleto || '').trim().toLowerCase()); }

        async invocar(nomeCompleto, args = [], contextoExec = {}) {
            const chave = String(nomeCompleto || '').trim().toLowerCase();
            const binding = this._bindings.get(chave);
            if (!binding) throw Object.assign(new Error(`Função FFI "${chave}" não registrada no ambiente.`), { codigo: 'FFI_NAO_ENCONTRADA' });

            let argsValidados = Array.isArray(args) ? args : [args];
            if (this._tipos && binding.contrato.length > 0) {
                const v = this._tipos.validarContrato(argsValidados, binding.contrato);
                if (!v.ok) throw Object.assign(new Error(`Contrato FFI inválido em "${chave}": ${v.erros.join(' | ')}`), { codigo: 'FFI_CONTRATO_INVALIDO' });
                argsValidados = v.valores;
            }

            const tIni = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            try {
                const retorno = await binding.executar(argsValidados, contextoExec);
                const durMs = Math.max(0, ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - tIni);
                if (this._observabilidade && typeof this._observabilidade.registrarMetricaSpan === 'function') this._observabilidade.registrarMetricaSpan(`ffi:${chave}`, durMs, true, { dominio: binding.dominio });
                return retorno;
            } catch (err) {
                const durMs = Math.max(0, ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - tIni);
                if (this._observabilidade && typeof this._observabilidade.registrarMetricaSpan === 'function') this._observabilidade.registrarMetricaSpan(`ffi:${chave}`, durMs, false, { dominio: binding.dominio, erro: String((err && err.message) || err) });
                throw err;
            }
        }

        destruir() {
            if (this._instFsm && typeof this._instFsm.destruir === 'function') { try { this._instFsm.destruir(); } catch (_) { } }
            this._instFsm = null;
            this._instParadigmas = null;
            this._observabilidade = null;
            this._bindings.clear();
            return true;
        }

        _registrarBindingsNativosPadrao() {
            const registrarPura = (nomes, tipoRetorno, desc, fnExec) => {
                (Array.isArray(nomes) ? nomes : [nomes]).forEach((nm) => {
                    this.registrar(nm, { dominio: 'stdlib', tipoRetorno, descricao: desc, contrato: [], executar: fnExec });
                });
            };
            const _nums = (a) => (a || []).flatMap((x) => Array.isArray(x) ? x : [x]).map((v) => Number(String(v ?? 0).replace(',', '.')) || 0);

            const _ap1N = (args, fn) => (args && args.length > 1) ? args.map(fn) : fn(args ? args[0] : undefined);
            /* ROOT-40 + ADR-221/225: text.*, type.*, logic.*, list.*, flow.*, math.*, regex.* variádicos automáticos */
            registrarPura(['text.concat', 'str.concat', 'concat'], 'string', 'Concatena múltiplos valores em texto.', (args) => (args || []).flatMap((x) => Array.isArray(x) ? x : [x]).map((x) => (x === undefined || x === null ? '' : String(x))).join(''));
            registrarPura(['text.remove', 'str.remove', 'str.subtract'], 'string', 'Remove ocorrências de substrings do texto base.', (args) => { let base = String(args[0] ?? ''); for (let i = 1; i < args.length; i++) { const rm = String(args[i] ?? ''); if (rm) base = base.split(rm).join(''); } return base; });
            registrarPura(['text.trim', 'str.trim'], 'any', 'Remove espaços nas extremidades (1 ou N).', (a) => _ap1N(a, (s) => String(s ?? '').trim()));
            registrarPura(['text.upper', 'str.upper'], 'any', 'Converte texto para maiúsculas (1 ou N).', (a) => _ap1N(a, (s) => String(s ?? '').toUpperCase()));
            registrarPura(['text.lower', 'str.lower'], 'any', 'Converte texto para minúsculas (1 ou N).', (a) => _ap1N(a, (s) => String(s ?? '').toLowerCase()));
            registrarPura(['text.len', 'str.len'], 'any', 'Retorna tamanho de texto/lista (1 ou N).', (a) => _ap1N(a, (s) => Array.isArray(s) ? s.length : String(s ?? '').length));
            registrarPura(['text.replace', 'str.replace'], 'string', 'Substitui 1 ou N pares (de, para).', ([s, ...pares]) => { let t = String(s ?? ''); for (let k = 0; k < pares.length; k += 2) t = t.split(String(pares[k] ?? '')).join(String(pares[k + 1] ?? '')); return t; });
            registrarPura(['text.contains', 'str.contains', 'contains'], 'boolean', 'Verifica se o texto contém alguma substring.', ([a, ...bs]) => bs.some((b) => String(a ?? '').toLowerCase().includes(String(b ?? '').toLowerCase())));
            registrarPura(['text.startsWith', 'str.startsWith', 'startsWith'], 'boolean', 'Verifica se inicia com algum prefixo.', ([a, ...ps]) => ps.some((p) => String(a ?? '').toLowerCase().startsWith(String(p ?? '').toLowerCase())));
            registrarPura(['text.endsWith', 'str.endsWith', 'endsWith'], 'boolean', 'Verifica se termina com algum sufixo.', ([a, ...ss]) => ss.some((s) => String(a ?? '').toLowerCase().endsWith(String(s ?? '').toLowerCase())));
            registrarPura(['text.split', 'str.split', 'split'], 'list', 'Divide texto em lista pelo separador.', ([txt, sep]) => String(txt ?? '').split(sep !== undefined ? String(sep) : ',').map((s) => s.trim()).filter(Boolean));
            registrarPura(['type.isBlank', 'type.isBlankOrError', 'type.isEmpty', 'isBlank', 'isEmpty', 'isBlankOrError'], 'boolean', 'Verifica se todos os valores são nulos, indefinidos ou vazios.', (args) => (args && args.length > 0) ? args.every((v) => v === undefined || v === null || v instanceof Error || (Array.isArray(v) ? v.length === 0 : String(v).trim() === '')) : true);
            registrarPura(['type.toNumber', 'toNumber'], 'any', 'Converte 1 ou N valores para número.', (a) => _ap1N(a, (v) => { const r = this._tipos ? this._tipos.coagir(v, 'number') : { ok: true, valor: Number(v) || 0 }; return r.ok ? r.valor : 0; }));
            registrarPura(['type.toInt', 'toInt'], 'any', 'Converte 1 ou N valores para inteiro.', (a) => _ap1N(a, (v) => { const n = parseInt(String(v ?? ''), 10); return Number.isFinite(n) ? n : 0; }));
            registrarPura(['type.toString', 'toString'], 'any', 'Converte 1 ou N valores para texto.', (a) => _ap1N(a, (v) => (v === undefined || v === null ? '' : String(v))));
            registrarPura(['type.toBoolean', 'toBoolean'], 'any', 'Converte 1 ou N valores para booleano.', (a) => _ap1N(a, (v) => (v === true || /^(?:true|1|sim|yes|on)$/i.test(String(v ?? '').trim()))));
            registrarPura(['logic.coalesce', 'coalesce'], 'auto', 'Retorna o primeiro valor não vazio/nulo.', (args) => { for (let i = 0; i < args.length; i++) if (args[i] !== undefined && args[i] !== null && String(args[i]).trim() !== '') return args[i]; return ''; });
            registrarPura(['logic.all'], 'boolean', 'Verdadeiro se todos forem truthy.', (args) => (args || []).flat().every(Boolean));
            registrarPura(['logic.any'], 'boolean', 'Verdadeiro se algum for truthy.', (args) => (args || []).flat().some(Boolean));
            registrarPura(['logic.none'], 'boolean', 'Verdadeiro se nenhum for truthy.', (args) => !(args || []).flat().some(Boolean));
            registrarPura(['logic.xor'], 'boolean', 'OU exclusivo variádico.', (args) => (args || []).flat().reduce((acc, v) => Boolean(acc) !== Boolean(v), false));
            registrarPura(['list.merge'], 'list', 'Concatena múltiplas listas/itens.', (args) => (args || []).flatMap((x) => Array.isArray(x) ? x : [x]));
            registrarPura(['list.compact'], 'list', 'Remove nulos/vazios.', (args) => (args || []).flatMap((x) => Array.isArray(x) ? x : [x]).filter((x) => x !== null && x !== undefined && String(x).trim() !== ''));
            registrarPura(['list.unique'], 'list', 'Remove duplicatas.', (args) => Array.from(new Set((args || []).flatMap((x) => Array.isArray(x) ? x : [x]))));
            registrarPura(['list.zip'], 'list', 'Combina listas posição a posição.', (args) => { const ls = (args || []).filter(Array.isArray); const mn = ls.length ? Math.min(...ls.map((a) => a.length)) : 0; return Array.from({ length: mn }, (_, idx) => ls.map((a) => a[idx])); });
            registrarPura(['math.clamp'], 'number', 'Limita número ao intervalo [lo, hi].', ([x, lo, hi]) => Math.max(Number(lo) || 0, Math.min(Number(hi) || 0, Number(x) || 0)));
            const _inspFfi = (o, opts) => { const S = (typeof self !== 'undefined' && self.JusGovMarcaStdlibCryptoAmbiente) || (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente); return (S && typeof S.inspecionarObjeto === 'function') ? S.inspecionarObjeto(o, opts) : { attrs: [], methods: [], parents: [], children: [], mascaras: [] }; };
            registrarPura(['obj.attrs', 'reflect.attrs'], 'list', 'Lista atributos do objeto, pais ou filhos.', ([o, e]) => _inspFfi(o, { escopo: e || 'self' }).attrs);
            registrarPura(['obj.methods', 'reflect.methods'], 'list', 'Lista funções/métodos do objeto, pais ou filhos.', ([o, e]) => _inspFfi(o, { escopo: e || 'self' }).methods);
            registrarPura(['obj.members', 'reflect.members'], 'record', 'Lista membros completos + máscaras do objeto.', ([o, e]) => _inspFfi(o, { escopo: e || 'all' }));
            registrarPura(['obj.parents', 'reflect.parents'], 'list', 'Lista cadeia de pais/ancestrais do objeto.', ([o]) => _inspFfi(o, { escopo: 'parents' }).parents);
            registrarPura(['obj.children', 'reflect.children'], 'list', 'Lista filhos diretos/aninhados do objeto.', ([o, p]) => _inspFfi(o, { escopo: 'children', profundidade: p || 1 }).children);
            registrarPura(['obj.inspect', 'reflect.inspect'], 'record', 'Inspeção hierárquica completa (self, pais, filhos e máscaras).', ([o, e, p]) => _inspFfi(o, { escopo: e || 'all', profundidade: p || 2 }));
            registrarPura(['math.add', 'math.sum'], 'number', 'Soma valores numéricos.', (args) => _nums(args).reduce((x, y) => x + y, 0));
            registrarPura(['math.sub'], 'number', 'Subtrai valores numéricos.', (args) => { const ns = _nums(args); return ns.length ? ns.slice(1).reduce((x, y) => x - y, ns[0]) : 0; });
            registrarPura(['math.mul'], 'number', 'Multiplica valores numéricos.', (args) => { const ns = _nums(args); return ns.length ? ns.reduce((x, y) => x * y, 1) : 0; });
            registrarPura(['math.div'], 'number', 'Divide valores numéricos.', (args) => { const ns = _nums(args); return ns.length ? ns.slice(1).reduce((x, y) => (y === 0 ? 0 : x / y), ns[0]) : 0; });
            registrarPura(['math.avg'], 'number', 'Média aritmética.', (args) => { const ns = _nums(args); return ns.length ? ns.reduce((x, y) => x + y, 0) / ns.length : 0; });
            registrarPura(['math.max'], 'number', 'Maior valor numérico.', (args) => Math.max(..._nums(args)));
            registrarPura(['math.min'], 'number', 'Menor valor numérico.', (args) => Math.min(..._nums(args)));
            registrarPura(['math.round'], 'number', 'Arredonda valor.', ([v]) => Math.round(Number(v) || 0));
            registrarPura(['regex.parse'], 'string', 'Extrai captura de regex de um texto.', ([fonte, padrao, grupo]) => { try { const m = String(fonte ?? '').match(new RegExp(String(padrao || ''), 'i')); return m ? String(m[Number(grupo ?? 1)] ?? m[0] ?? '') : ''; } catch (_) { return ''; } });
            registrarPura(['regex.replace'], 'string', 'Substitui ocorrências por regex.', ([fonte, padrao, sub]) => { try { return String(fonte ?? '').replace(new RegExp(String(padrao || ''), 'gi'), String(sub ?? '')); } catch (_) { return String(fonte ?? ''); } });
            registrarPura(['flow.status', 'status', 'flow.log', 'print'], 'string', 'Registra status/log multi-parâmetro.', (args) => (args || []).map((x) => (x === null || x === undefined ? '' : String(x))).join(' '));
            registrarPura(['flow.wait', 'wait', 'waitMs', 'sleep'], 'boolean', 'Espera cooperativa segura (1 ou N durações).', async (args) => { const dur = Math.max(0, Math.min(2000, _nums(args).reduce((x, y) => x + Math.max(0, y), 0))); if (dur > 0) await new Promise((r) => setTimeout(r, dur)); return true; });

            this.registrar('date.now', {
                dominio: 'stdlib', tipoRetorno: 'string', descricao: 'Retorna data/hora atual DD/MM/AAAA HH:MM:SS.', contrato: [],
                executar: () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; }
            });
            this.registrar('clipboard.set', {
                dominio: 'browser', tipoRetorno: 'boolean', descricao: 'Grava texto na área de transferência.',
                contrato: [{ nome: 'texto', tipo: 'string', obrigatorio: true }],
                executar: async ([txt]) => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
                        try { await navigator.clipboard.writeText(txt); return true; } catch (_) { }
                    }
                    const r = await this.invocar('ipc.enviarBackground', ['COPIAR_CLIPBOARD_OFFSCREEN', { texto: txt, html: '' }]);
                    return Boolean(r && r.ok);
                }
            });
            this.registrar('ipc.enviarBackground', {
                dominio: 'extensao', tipoRetorno: 'record', descricao: 'Envia comando tipado ao Service Worker.',
                contrato: [{ nome: 'acao', tipo: 'string', obrigatorio: true }, { nome: 'payload', tipo: 'record', obrigatorio: false, padrao: {} }],
                executar: ([acao, payload]) => new Promise((resolve) => {
                    if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') { resolve({ ok: false, motivo: 'runtime_indisponivel' }); return; }
                    const enviar = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                    enviar('automate', Object.assign({ acao }, payload || {}), (resp) => resolve((chrome.runtime && chrome.runtime.lastError) ? { ok: false, erro: chrome.runtime.lastError.message } : (resp || { ok: true })));
                })
            });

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

            this.registrar('fsm.define', { dominio: 'automatos', tipoRetorno: 'record', descricao: 'Define Statechart.', contrato: [{ nome: 'id', tipo: 'string', obrigatorio: true }, { nome: 'definicao', tipo: 'record', obrigatorio: true }], executar: ([id, def]) => { const f = _obterFsm(); return f ? f.definir(id, def) : null; } });
            this.registrar('fsm.transition', { dominio: 'automatos', tipoRetorno: 'record', descricao: 'Executa transição no Statechart.', contrato: [{ nome: 'id', tipo: 'string', obrigatorio: true }, { nome: 'evento', tipo: 'string', obrigatorio: true }, { nome: 'payload', tipo: 'auto', obrigatorio: false }], executar: async ([id, ev, pay]) => { const f = _obterFsm(); return f ? await f.transicionar(id, ev, pay) : { ok: false }; } });
            this.registrar('fsm.state', { dominio: 'automatos', tipoRetorno: 'string', descricao: 'Estado atual do Statechart.', contrato: [{ nome: 'id', tipo: 'string', obrigatorio: true }], executar: ([id]) => { const f = _obterFsm(); return f ? f.obterEstado(id) : ''; } });
            this.registrar('fsm.can', { dominio: 'automatos', tipoRetorno: 'boolean', descricao: 'Verifica se evento é aceito.', contrato: [{ nome: 'id', tipo: 'string', obrigatorio: true }, { nome: 'evento', tipo: 'string', obrigatorio: true }], executar: ([id, ev]) => { const f = _obterFsm(); return f ? f.podeTransicionar(id, ev) : false; } });
            this.registrar('schema.validate', { dominio: 'automatos', tipoRetorno: 'record', descricao: 'Valida JSON Schema.', contrato: [{ nome: 'dados', tipo: 'auto', obrigatorio: true }, { nome: 'esquema', tipo: 'record', obrigatorio: true }], executar: ([dados, esquema]) => { const FsmCls = (typeof self !== 'undefined' && self.JusGovMarcaStatechart) || (typeof window !== 'undefined' && window.JusGovMarcaStatechart); return (FsmCls && typeof FsmCls.validarJsonSchema === 'function') ? FsmCls.validarJsonSchema(dados, esquema) : { valido: true, erros: [] }; } });
            this.registrar('signal.create', { dominio: 'reativo', tipoRetorno: 'auto', descricao: 'Cria Signal reativo.', contrato: [{ nome: 'nome', tipo: 'string', obrigatorio: true }, { nome: 'valorInicial', tipo: 'auto', obrigatorio: false }], executar: ([nome, val]) => { const p = _obterParadigmas(); return p ? p.signals.criar(nome, val) : val; } });
            this.registrar('signal.get', { dominio: 'reativo', tipoRetorno: 'auto', descricao: 'Lê Signal reativo.', contrato: [{ nome: 'nome', tipo: 'string', obrigatorio: true }], executar: ([nome]) => { const p = _obterParadigmas(); return p ? p.signals.obter(nome) : undefined; } });
            this.registrar('signal.set', { dominio: 'reativo', tipoRetorno: 'auto', descricao: 'Atualiza Signal reativo.', contrato: [{ nome: 'nome', tipo: 'string', obrigatorio: true }, { nome: 'valor', tipo: 'auto', obrigatorio: true }], executar: ([nome, val]) => { const p = _obterParadigmas(); return p ? p.signals.definir(nome, val) : val; } });
            this.registrar('fn.filter', { dominio: 'funcional', tipoRetorno: 'list', descricao: 'Filtra coleção imutavelmente.', contrato: [{ nome: 'lista', tipo: 'list', obrigatorio: true }, { nome: 'criterio', tipo: 'auto', obrigatorio: true }], executar: ([lista, crit]) => { const p = _obterParadigmas(); return p ? p.fn.filter(lista, crit) : lista; } });
            this.registrar('fn.map', { dominio: 'funcional', tipoRetorno: 'list', descricao: 'Mapeia coleção imutavelmente.', contrato: [{ nome: 'lista', tipo: 'list', obrigatorio: true }, { nome: 'chaveOuFn', tipo: 'auto', obrigatorio: true }], executar: ([lista, arg]) => { const p = _obterParadigmas(); return p ? p.fn.map(lista, arg) : lista; } });
            this.registrar('fn.reduce', { dominio: 'funcional', tipoRetorno: 'auto', descricao: 'Reduz coleção.', contrato: [{ nome: 'lista', tipo: 'list', obrigatorio: true }, { nome: 'modo', tipo: 'auto', obrigatorio: true }, { nome: 'inicial', tipo: 'auto', obrigatorio: false }], executar: ([lista, modo, ini]) => { const p = _obterParadigmas(); return p ? p.fn.reduce(lista, modo, ini) : ini; } });
            this.registrar('fn.unique', { dominio: 'funcional', tipoRetorno: 'list', descricao: 'Remove duplicatas.', contrato: [{ nome: 'lista', tipo: 'list', obrigatorio: true }, { nome: 'chave', tipo: 'string', obrigatorio: false, padrao: '' }], executar: ([lista, chave]) => { const p = _obterParadigmas(); return p ? p.fn.unique(lista, chave) : lista; } });
            this.registrar('fn.sortBy', { dominio: 'funcional', tipoRetorno: 'list', descricao: 'Ordena imutavelmente.', contrato: [{ nome: 'lista', tipo: 'list', obrigatorio: true }, { nome: 'chave', tipo: 'string', obrigatorio: false, padrao: '' }, { nome: 'desc', tipo: 'boolean', obrigatorio: false, padrao: false }], executar: ([lista, chave, desc]) => { const p = _obterParadigmas(); return p ? p.fn.sortBy(lista, chave, desc) : lista; } });
            this.registrar('fn.freeze', { dominio: 'funcional', tipoRetorno: 'auto', descricao: 'Congela recursivamente.', contrato: [{ nome: 'valor', tipo: 'auto', obrigatorio: true }], executar: ([v]) => { const p = _obterParadigmas(); return p ? p.fn.freeze(v) : v; } });

            /* ADR-207: Ponte real com JusGovAvisoFlutuante / JusGovVerificadores (elimina chamada a auditarTextoAutomatico inexistente) */
            this.registrar('mod.copia.validarDado', {
                dominio: 'modulo_irmao', tipoRetorno: 'record', descricao: 'Audita CPF/CNPJ/CNJ/Data/NB/PIS/Boleto via lib-verificadores.',
                contrato: [{ nome: 'dado', tipo: 'string', obrigatorio: true }],
                executar: ([dado]) => {
                    const txt = String(dado || '').trim();
                    const g = (typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : null));
                    if (g && typeof g.JusGovAvisoFlutuante === 'function') {
                        const av = new g.JusGovAvisoFlutuante();
                        if (typeof av.auditarEAlerta === 'function') return av.auditarEAlerta(txt, null);
                    }
                    const VerCls = g && g.JusGovVerificadores;
                    if (typeof VerCls === 'function') {
                        const v = new VerCls();
                        if (/^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|^\d{4}[\/.-]\d{1,2}[\/.-]\d{1,2}/.test(txt)) return v.validarData(txt);
                        if (/^\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}$/.test(txt) && typeof v.validarCNJ === 'function') return v.validarCNJ(txt);
                        const dig = txt.replace(/\D/g, '');
                        if (dig.length === 11 && typeof v.validarCPF === 'function') return v.validarCPF(txt);
                        if (dig.length === 14 && typeof v.validarCNPJ === 'function') return v.validarCNPJ(txt);
                        if (typeof v.validarNumeroGenericoFallback === 'function') return v.validarNumeroGenericoFallback(txt);
                    }
                    return { valido: false, motivo: 'modulo_verificador_nao_carregado' };
                }
            });
        }
    }

    return JusGovMarcaFfiBindings;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'ffi_bindings';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/ffi-bindings.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
