/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/tradutor-importacao.js
- Hash: d721a246f515af7a1767d355c07664b5
- Sign: 6ca8a143c891d61758d29a81237777d6e1c84d7344c0e17fafd5d8a6a2c23933
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/tradutor-importacao.js
 * - Objeto Exportado: JusGovMarcaTradutorImportacao (UMD/IIFE)
 * - Responsabilidade: Tradutor exclusivo no momento da importação para Linguagem Marca canônica
 *   em en_US (ROOT-39 / ROOT-40), preservando blocos ```css, ```json, ```json5, ```yaml e ```yml.
 * - Referências: ENG-03, ROOT-22, ROOT-38, ROOT-39, ROOT-40, ADR-210.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovMarcaTradutorImportacao = factory(root); }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function (root) {
    'use strict';

    const _Base = (root && root.JusGovBaseModulo) || null;
    const _MOD_ID = 'automate_tradutor_importacao';
    const FENCES_PRESERVADAS = new Set(['css', 'json', 'json5', 'yaml', 'yml', 'diff', 'html', 'xml', 'svg', 'sql', 'txt', 'text']);

    const NULL_TRADUTOR = Object.freeze({
        moduloId: _MOD_ID,
        traduzirTrechoParaMarca: (c) => ({ ok: true, codigoMarca: String(c ?? ''), dialetoDetectado: 'marca', convertido: false, avisos: [] }),
        traduzirMarkdownImportado: (m) => ({ ok: true, markdownMarca: String(m ?? ''), blocosConvertidos: 0, avisos: [] }),
        destruir: () => true
    });

    function traduzirTrechoParaMarca(codigoBruto, dicaExtensao) {
        const avisos = [];
        const texto = String(codigoBruto == null ? '' : codigoBruto).replace(/\r\n/g, '\n');
        if (!texto.trim()) return { ok: true, codigoMarca: '', dialetoDetectado: 'marca', convertido: false, avisos };

        const norm = (root && root.JusGovMarcaNormalizadorSintaxe) || null;
        const lexer = (root && root.JusGovMarcaLexer) || null;
        let dialeto = 'marca', codigoSaida = texto, convertido = false;

        try {
            if (norm && typeof norm.detectarDialeto === 'function') dialeto = norm.detectarDialeto(texto, dicaExtensao || '') || 'marca';
            if (norm && typeof norm.normalizarLinhasParaCompilador === 'function' && dialeto !== 'marca') {
                const resNorm = norm.normalizarLinhasParaCompilador(codigoSaida.split('\n'), dialeto);
                if (resNorm && Array.isArray(resNorm.linhas)) {
                    codigoSaida = resNorm.linhas.join('\n');
                    convertido = true;
                    avisos.push(`Código importado de "${dialeto}" e convertido para Marca.`);
                }
            }
            if (norm && typeof norm.removerChavesSigilos === 'function') {
                const semChaves = norm.removerChavesSigilos(codigoSaida, true);
                if (semChaves !== codigoSaida) { codigoSaida = semChaves; convertido = true; }
            }
            if (norm && typeof norm.traduzirCodigoMarcaIdioma === 'function') {
                const emIngles = norm.traduzirCodigoMarcaIdioma(codigoSaida, 'en_US');
                if (emIngles && emIngles !== codigoSaida) { codigoSaida = emIngles; convertido = true; }
            }
            if (norm && typeof norm.converterParaMarcaCondensada === 'function') {
                const emV23 = norm.converterParaMarcaCondensada(codigoSaida);
                if (emV23 && emV23 !== codigoSaida) { codigoSaida = emV23; convertido = true; }
            }
            if (lexer && typeof lexer.formatarEspacosOperadores === 'function') {
                const formatado = lexer.formatarEspacosOperadores(codigoSaida);
                if (formatado && formatado !== codigoSaida) { codigoSaida = formatado; convertido = true; }
            }
            return { ok: true, codigoMarca: codigoSaida, dialetoDetectado: dialeto, convertido, avisos };
        } catch (err) {
            avisos.push('Falha controlada na tradução de importação: ' + ((err && err.message) || String(err)));
            return { ok: false, codigoMarca: texto, dialetoDetectado: dialeto, convertido: false, avisos };
        }
    }

    /* ADR-210: Preserva ```css, ```json, ```json5, ```yaml, ```yml intactos (ROOT-40) */
    function traduzirMarkdownImportado(markdownBruto) {
        const avisos = [];
        const md = String(markdownBruto == null ? '' : markdownBruto).replace(/\r\n/g, '\n');
        if (!md.trim()) return { ok: true, markdownMarca: '', blocosConvertidos: 0, avisos };

        let blocosConvertidos = 0;
        const regexBloco = /```([a-zA-Z0-9_#+-]*)[ \t]*\n([\s\S]*?)```/g;
        const markdownMarca = md.replace(regexBloco, (match, fence, corpo) => {
            const lang = String(fence || '').trim().toLowerCase();
            if (FENCES_PRESERVADAS.has(lang)) return match;
            const res = traduzirTrechoParaMarca(corpo, lang);
            if (res.convertido || (lang && lang !== 'marca')) blocosConvertidos += 1;
            if (Array.isArray(res.avisos) && res.avisos.length) avisos.push(...res.avisos);
            return '```marca\n' + res.codigoMarca.replace(/\n+$/, '') + '\n```';
        });
        return { ok: true, markdownMarca, blocosConvertidos, avisos };
    }

    const API = Object.freeze({
        moduloId: _MOD_ID,
        NULL_OBJECT: NULL_TRADUTOR,
        traduzirTrechoParaMarca,
        traduzirMarkdownImportado,
        destruir: () => true
    });

    if (_Base && typeof _Base.registrar === 'function') { try { _Base.registrar(_MOD_ID, API); } catch (_) { } }
    return API;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'automate_tradutor_importacao';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/tradutor-importacao.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
