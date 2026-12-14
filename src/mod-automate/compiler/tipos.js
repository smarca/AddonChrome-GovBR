/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/tipos.js
- Hash: afd18efab782f51dd8a58553161c0e71
- Sign: 80be3c1324d67f1ba38c07fdb529c6ae9f3c3f59beb6f038e1367659b16c5993
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/tipos.js
 * - Classe Exportada: JusGovMarcaTipos (UMD/IIFE)
 * - Responsabilidade: Camada 2 do Compilador Marca — Sistema de Tipos formal.
 *   Fornece inferência, validação rigorosa e coerção controlada em memória
 *   para os tipos canônicos da Linguagem Marca (string, number, boolean, date,
 *   list, record, table, tabRef, error), impedindo coerções silenciosas ou NaN.
 * - Referências: ADR-012, ADR-014, ARQ-25, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaTipos = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* ADR-097: Paridade 1:1 com definicao-linguagem-marca.json#tiposCanonicos e compiler/semantico.js (14 tipos canônicos) */
    const TIPOS_VALIDOS = Object.freeze([
        'auto', 'any', 'objeto', 'object', 'void', 'string', 'number', 'boolean', 'date', 'list', 'record', 'table', 'tabRef', 'error', 'signal', 'stream'
    ]);

    const RX_DATA_BR = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/;
    const RX_DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/;

    /**
     * Motor formal de tipos da Linguagem Marca para compilação e execução em VM.
     */
    class JusGovMarcaTipos {
        static get NULL_OBJECT() {
            return Object.freeze({ ehTipoValido: () => true, inferirTipo: () => 'auto', ehCompativel: () => true, converterValor: (v) => v });
        }
        /**
         * Verifica se o identificador de tipo pertence ao conjunto canônico.
         */
        static ehTipoValido(tipo) {
            const tNorm = String(tipo || '').trim().toLowerCase(); return TIPOS_VALIDOS.some((x) => x.toLowerCase() === tNorm);
        }

        /**
         * Infere o tipo canônico Marca a partir de um valor JavaScript em memória.
         */
        static inferirTipo(valor) {
            if (valor === null || valor === undefined) return 'auto';
            if (valor instanceof Error || (typeof valor === 'object' && valor.__tipoMarca === 'error')) return 'error';
            if (valor instanceof Date) return 'date';
            if (Array.isArray(valor)) {
                if (valor.length > 0 && valor.every((it) => it && typeof it === 'object' && !Array.isArray(it))) {
                    return 'table';
                }
                return 'list';
            }
            const t = typeof valor;
            if (t === 'string') return 'string';
            if (t === 'number') return Number.isFinite(valor) ? 'number' : 'error';
            if (t === 'boolean') return 'boolean';
            if (t === 'object') {
                if (valor.__tipoMarca === 'tabRef' || (typeof valor.tabId === 'number' && valor.tabId > 0)) return 'tabRef';
                return 'record';
            }
            return 'auto';
        }

        /**
         * Converte um valor para o tipo canônico declarado com validação rigorosa.
         * @returns {{ ok: boolean, tipo: string, valor: *, erro?: string }}
         */
        static coagir(valor, tipoAlvo = 'auto') {
            const tp = String(tipoAlvo || 'auto').trim();
            if (!this.ehTipoValido(tp)) {
                return { ok: false, tipo: 'error', valor: null, erro: `Tipo desconhecido "${tp}".` };
            }
            /* Tipo universal objeto/object aceita qualquer valor preservando propriedades e metodos */
            if (tp === 'objeto' || tp === 'object' || tp === 'any') {
                return { ok: true, tipo: tp === 'any' ? 'any' : 'objeto', valor };
            }
            if (tp === 'auto') {
                return { ok: true, tipo: this.inferirTipo(valor), valor };
            }
            if (tp === 'string') {
                if (valor === null || valor === undefined) return { ok: true, tipo: 'string', valor: '' };
                return { ok: true, tipo: 'string', valor: typeof valor === 'object' ? JSON.stringify(valor) : String(valor) };
            }
            if (tp === 'number') {
                if (typeof valor === 'number' && Number.isFinite(valor)) return { ok: true, tipo: 'number', valor };
                const limpo = String(valor ?? '').trim().replace(/\./g, '').replace(',', '.');
                const num = Number(limpo);
                if (!limpo || !Number.isFinite(num)) {
                    return { ok: false, tipo: 'error', valor: 0, erro: `Valor "${valor}" não é conversível em número válido.` };
                }
                return { ok: true, tipo: 'number', valor: num };
            }
            if (tp === 'boolean') {
                if (typeof valor === 'boolean') return { ok: true, tipo: 'boolean', valor };
                const s = String(valor ?? '').trim().toLowerCase();
                if (['true', '1', 'sim', 's', 'on', 'yes'].includes(s)) return { ok: true, tipo: 'boolean', valor: true };
                if (['false', '0', 'nao', 'não', 'n', 'off', 'no', ''].includes(s)) return { ok: true, tipo: 'boolean', valor: false };
                return { ok: false, tipo: 'error', valor: false, erro: `Valor "${valor}" inválido para tipo boolean.` };
            }
            if (tp === 'date') {
                if (valor instanceof Date && !Number.isNaN(valor.getTime())) return { ok: true, tipo: 'date', valor };
                const s = String(valor || '').trim();
                const mBr = s.match(RX_DATA_BR);
                if (mBr) {
                    const dt = new Date(Number(mBr[3]), Number(mBr[2]) - 1, Number(mBr[1]), Number(mBr[4] || 0), Number(mBr[5] || 0), Number(mBr[6] || 0));
                    return { ok: true, tipo: 'date', valor: dt };
                }
                const mIso = s.match(RX_DATA_ISO);
                if (mIso) {
                    const dt = new Date(Number(mIso[1]), Number(mIso[2]) - 1, Number(mIso[3]), Number(mIso[4] || 0), Number(mIso[5] || 0), Number(mIso[6] || 0));
                    return { ok: true, tipo: 'date', valor: dt };
                }
                return { ok: false, tipo: 'error', valor: null, erro: `Data "${valor}" fora dos formatos DD/MM/AAAA ou ISO.` };
            }
            if (tp === 'list' || tp === 'table') {
                if (Array.isArray(valor)) return { ok: true, tipo: tp, valor };
                if (typeof valor === 'string' && valor.trim()) {
                    try {
                        const parsed = JSON.parse(valor);
                        if (Array.isArray(parsed)) return { ok: true, tipo: tp, valor: parsed };
                    } catch (_) { }
                }
                return { ok: false, tipo: 'error', valor: [], erro: `Valor incompatível com o tipo ${tp}.` };
            }
            if (tp === 'record') {
                if (valor && typeof valor === 'object' && !Array.isArray(valor)) return { ok: true, tipo: 'record', valor };
                if (typeof valor === 'string' && valor.trim()) {
                    try {
                        const parsed = JSON.parse(valor);
                        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { ok: true, tipo: 'record', valor: parsed };
                    } catch (_) { }
                }
                return { ok: false, tipo: 'error', valor: {}, erro: 'Valor incompatível com o tipo record.' };
            }
            if (tp === 'tabRef') {
                if (typeof valor === 'number' && Number.isInteger(valor) && valor > 0) {
                    return { ok: true, tipo: 'tabRef', valor: { __tipoMarca: 'tabRef', tabId: valor } };
                }
                if (valor && typeof valor === 'object' && Number.isInteger(Number(valor.tabId))) {
                    return { ok: true, tipo: 'tabRef', valor: Object.assign({ __tipoMarca: 'tabRef' }, valor, { tabId: Number(valor.tabId) }) };
                }
                return { ok: false, tipo: 'error', valor: null, erro: 'Referência de guia (tabRef) inválida.' };
            }
            if (tp === 'error') {
                return {
                    ok: true,
                    tipo: 'error',
                    valor: {
                        __tipoMarca: 'error',
                        codigo: (valor && valor.codigo) || 'ERR_MARCA',
                        mensagem: (valor && valor.mensagem) || String(valor || 'Erro desconhecido')
                    }
                };
            }
            return { ok: true, tipo: tp, valor };
        }

        /**
         * Valida um mapa de argumentos contra um contrato de assinatura tipado (usado pela camada FFI).
         */
        static validarContrato(valores, contrato = []) {
            const erros = [];
            const normalizados = [];
            for (let i = 0; i < contrato.length; i++) {
                const param = contrato[i];
                const raw = valores[i];
                if ((raw === undefined || raw === null) && param.obrigatorio) {
                    erros.push(`Parâmetro obrigatório "${param.nome}" ausente.`);
                    normalizados.push(undefined);
                    continue;
                }
                if (raw === undefined && Object.prototype.hasOwnProperty.call(param, 'padrao')) {
                    normalizados.push(param.padrao);
                    continue;
                }
                const res = this.coagir(raw, param.tipo || 'auto');
                if (!res.ok) {
                    erros.push(`Parâmetro "${param.nome}": ${res.erro}`);
                    normalizados.push(raw);
                } else {
                    normalizados.push(res.valor);
                }
            }
            return { ok: erros.length === 0, erros, valores: normalizados };
        }
    }

    JusGovMarcaTipos.TIPOS_VALIDOS = TIPOS_VALIDOS;
    return JusGovMarcaTipos;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "tipos";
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
            origem: "src/mod-automate/compiler/tipos.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
