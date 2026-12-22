/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/tipos.js
- Hash: 5daceb0ec8662f9269e8292b52bda63a
- Sign: 0e7b8adad6568f08d9bb8fa0e5af7cc7bb60f17904bb5ddc2d1b9f848e55d525
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/tipos.js
 * - Classe Exportada: JusGovMarcaTipos (UMD/IIFE)
 * - Responsabilidade: Camada 2 do Compilador Marca - Sistema de Tipos formal (16 identificadores / 14 canônicos).
 *   Fornece ehTipoValido, inferirTipo, ehCompativel, coagir (decimais BR/ISO seguros e datas sem overflow),
 *   converterValor e validarContrato (com suporte a opcionais e argumentos variádicos).
 * - Referências: ADR-012, ADR-014, ADR-097, ADR-207, ARQ-25, ROOT-22, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaTipos = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const TIPOS_VALIDOS = Object.freeze([
        'auto', 'any', 'objeto', 'object', 'void', 'string', 'number', 'boolean', 'date', 'list', 'record', 'table', 'tabRef', 'error', 'signal', 'stream'
    ]);

    const RX_DATA_BR = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/;
    const RX_DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/;

    function _parsearNumeroSeguro(valor) {
        if (typeof valor === 'number') return Number.isFinite(valor) ? valor : NaN;
        let s = String(valor ?? '').trim();
        if (!s) return NaN;
        /* ADR-226: Suporta separador visual `_`, hex/bin/oct e durações ms/s/m/h/d */
        const sLimpo = s.replace(/_/g, '');
        if (/^0x[0-9a-f]+$/i.test(sLimpo)) return parseInt(sLimpo.slice(2), 16);
        if (/^0b[01]+$/i.test(sLimpo)) return parseInt(sLimpo.slice(2), 2);
        if (/^0o[0-7]+$/i.test(sLimpo)) return parseInt(sLimpo.slice(2), 8);
        const mDur = sLimpo.match(/^(-?\d+(?:\.\d+)?)(ms|s|m|h|d)$/i);
        if (mDur) {
            const mult = { ms: 1, s: 1000, m: 60000, h: 3600000, d: 86400000 }[mDur[2].toLowerCase()] || 1;
            return Math.round(Number(mDur[1]) * mult);
        }
        s = sLimpo;
        if (s.includes(',')) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(s)) {
            s = s.replace(/\./g, '');
        }
        return Number(s);
    }

    function _criarDataValidada(ano, mes, dia, h = 0, mi = 0, seg = 0) {
        if (mes < 1 || mes > 12 || dia < 1 || dia > 31 || h < 0 || h > 23 || mi < 0 || mi > 59 || seg < 0 || seg > 59) return null;
        const dt = new Date(ano, mes - 1, dia, h, mi, seg);
        if (Number.isNaN(dt.getTime())) return null;
        if (dt.getFullYear() !== ano || dt.getMonth() !== (mes - 1) || dt.getDate() !== dia) return null;
        return dt;
    }

    class JusGovMarcaTipos {
        static get NULL_OBJECT() {
            return Object.freeze({
                ehTipoValido: () => true,
                inferirTipo: () => 'auto',
                ehCompativel: () => true,
                coagir: (v, tp = 'auto') => ({ ok: true, tipo: tp, valor: v }),
                converterValor: (v) => v,
                validarContrato: (vals = []) => ({ ok: true, erros: [], valores: Array.isArray(vals) ? vals.slice() : [vals] })
            });
        }

        static ehTipoValido(tipo) {
            const tNorm = String(tipo || '').trim().toLowerCase();
            return TIPOS_VALIDOS.some((x) => x.toLowerCase() === tNorm);
        }

        static inferirTipo(valor) {
            if (valor === null || valor === undefined) return 'auto';
            if (valor instanceof Error || (typeof valor === 'object' && valor.__tipoMarca === 'error')) return 'error';
            if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? 'error' : 'date';
            if (Array.isArray(valor)) {
                if (valor.length > 0 && valor.every((it) => it && typeof it === 'object' && !Array.isArray(it))) return 'table';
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

        static ehCompativel(tipoAlvo, tipoValor) {
            const a = String(tipoAlvo || 'auto').trim().toLowerCase();
            const b = String(tipoValor || 'auto').trim().toLowerCase();
            if (!a || !b || a === 'auto' || a === 'any' || a === 'objeto' || a === 'object' || b === 'auto' || b === 'any' || b === 'null' || b === 'error') return true;
            if (a === b) return true;
            if ((a === 'table' && b === 'list') || (a === 'list' && b === 'table')) return true;
            if ((a === 'date' && (b === 'string' || b === 'number')) || ((a === 'string' || a === 'number') && b === 'date')) return true;
            return false;
        }

        static converterValor(valor, tipoAlvo = 'auto') {
            const res = this.coagir(valor, tipoAlvo);
            return res.ok ? res.valor : valor;
        }

        static coagir(valor, tipoAlvo = 'auto') {
            const tpRaw = String(tipoAlvo || 'auto').trim();
            const tp = tpRaw.toLowerCase();
            if (!this.ehTipoValido(tpRaw)) {
                return { ok: false, tipo: 'error', valor: null, erro: `Tipo desconhecido "${tpRaw}".` };
            }
            if (tp === 'objeto' || tp === 'object' || tp === 'any') {
                return { ok: true, tipo: tp === 'any' ? 'any' : 'objeto', valor };
            }
            if (tp === 'auto') {
                return { ok: true, tipo: this.inferirTipo(valor), valor };
            }
            if (tp === 'string') {
                if (valor === null || valor === undefined) return { ok: true, tipo: 'string', valor: '' };
                if (typeof valor === 'object') {
                    try { return { ok: true, tipo: 'string', valor: JSON.stringify(valor) }; }
                    catch (_) { return { ok: true, tipo: 'string', valor: String(valor) }; }
                }
                return { ok: true, tipo: 'string', valor: String(valor) };
            }
            if (tp === 'number') {
                const num = _parsearNumeroSeguro(valor);
                if (!Number.isFinite(num)) {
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
                if (typeof valor === 'number' && Number.isFinite(valor)) {
                    const dtN = new Date(valor);
                    if (!Number.isNaN(dtN.getTime())) return { ok: true, tipo: 'date', valor: dtN };
                }
                const s = String(valor || '').trim();
                const mBr = s.match(RX_DATA_BR);
                if (mBr) {
                    const dt = _criarDataValidada(Number(mBr[3]), Number(mBr[2]), Number(mBr[1]), Number(mBr[4] || 0), Number(mBr[5] || 0), Number(mBr[6] || 0));
                    if (dt) return { ok: true, tipo: 'date', valor: dt };
                    return { ok: false, tipo: 'error', valor: null, erro: `Data "${valor}" inexistente no calendário.` };
                }
                const mIso = s.match(RX_DATA_ISO);
                if (mIso) {
                    const dt = _criarDataValidada(Number(mIso[1]), Number(mIso[2]), Number(mIso[3]), Number(mIso[4] || 0), Number(mIso[5] || 0), Number(mIso[6] || 0));
                    if (!dt) return { ok: false, tipo: 'error', valor: null, erro: `Data ISO "${valor}" inexistente no calendário.` };
                    if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
                        const dtTz = new Date(s);
                        if (!Number.isNaN(dtTz.getTime())) return { ok: true, tipo: 'date', valor: dtTz };
                    }
                    return { ok: true, tipo: 'date', valor: dt };
                }
                return { ok: false, tipo: 'error', valor: null, erro: `Data "${valor}" fora dos formatos DD/MM/AAAA, ISO ou timestamp.` };
            }
            if (tp === 'list' || tp === 'table') {
                if (Array.isArray(valor)) return { ok: true, tipo: tp, valor };
                if (typeof valor === 'string' && valor.trim()) {
                    try { const parsed = JSON.parse(valor); if (Array.isArray(parsed)) return { ok: true, tipo: tp, valor: parsed }; } catch (_) { }
                }
                return { ok: false, tipo: 'error', valor: [], erro: `Valor incompatível com o tipo ${tp}.` };
            }
            if (tp === 'record') {
                if (valor && typeof valor === 'object' && !Array.isArray(valor)) return { ok: true, tipo: 'record', valor };
                if (typeof valor === 'string' && valor.trim()) {
                    try { const parsed = JSON.parse(valor); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { ok: true, tipo: 'record', valor: parsed }; } catch (_) { }
                }
                return { ok: false, tipo: 'error', valor: {}, erro: 'Valor incompatível com o tipo record.' };
            }
            if (tp === 'tabref') {
                if (typeof valor === 'number' && Number.isInteger(valor) && valor > 0) {
                    return { ok: true, tipo: 'tabRef', valor: { __tipoMarca: 'tabRef', tabId: valor } };
                }
                if (valor && typeof valor === 'object' && valor.tabId !== '' && valor.tabId !== null && valor.tabId !== undefined) {
                    const tidObj = Number(valor.tabId);
                    if (Number.isInteger(tidObj) && tidObj > 0) {
                        return { ok: true, tipo: 'tabRef', valor: Object.assign({ __tipoMarca: 'tabRef' }, valor, { tabId: tidObj }) };
                    }
                }
                return { ok: false, tipo: 'error', valor: null, erro: 'Referência de guia (tabRef) inválida.' };
            }
            if (tp === 'error') {
                return {
                    ok: true,
                    tipo: 'error',
                    valor: { __tipoMarca: 'error', codigo: (valor && valor.codigo) || 'ERR_MARCA', mensagem: (valor && valor.mensagem) || String(valor || 'Erro desconhecido') }
                };
            }
            return { ok: true, tipo: tpRaw, valor };
        }

        static validarContrato(valores, contrato = []) {
            const listaIn = Array.isArray(valores) ? valores : [valores];
            const erros = [], normalizados = [];
            for (let i = 0; i < contrato.length; i++) {
                const param = contrato[i] || {};
                const raw = listaIn[i];
                if (raw === undefined || raw === null) {
                    if (param.obrigatorio) {
                        erros.push(`Parâmetro obrigatório "${param.nome}" ausente.`);
                        normalizados.push(undefined);
                    } else if (Object.prototype.hasOwnProperty.call(param, 'padrao')) {
                        normalizados.push(param.padrao);
                    } else {
                        normalizados.push(raw);
                    }
                    continue;
                }
                const res = this.coagir(raw, param.tipo || 'auto');
                if (!res.ok) { erros.push(`Parâmetro "${param.nome}": ${res.erro}`); normalizados.push(raw); }
                else normalizados.push(res.valor);
            }
            if (listaIn.length > contrato.length) {
                for (let j = contrato.length; j < listaIn.length; j++) normalizados.push(listaIn[j]);
            }
            return { ok: erros.length === 0, erros, valores: normalizados };
        }
    }

    JusGovMarcaTipos.TIPOS_VALIDOS = TIPOS_VALIDOS;
    return JusGovMarcaTipos;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'tipos';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/tipos.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
