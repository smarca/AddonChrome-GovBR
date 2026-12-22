/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/diff-patcher.js
- Hash: 01640a85f934704c182af29043b121d4
- Sign: fa2416387b2ce105f42c1ef54ec8b7a6c87850b9f3df39ad1a6646dde10cc25b
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/diff-patcher.js
 * - Classe Exportada: JusGovMarcaDiffPatcher (UMD/IIFE)
 * - Responsabilidade: Motor nativo de detecção e aplicação de Diffs (Unified Diff, múltiplos blocos
 *   ```diff e Diff sintético -/+) com compensação automática de delta de linhas entre hunks.
 * - Referências: ADR-018, ADR-208, ARQ-38, ROOT-22.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaDiffPatcher = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NULL_DIFF = Object.freeze({
        ehFormatoDiff: () => false,
        aplicarDiff: (t) => ({ ehDiff: false, aplicado: false, textoResultante: String(t || ''), hunksAplicados: 0, hunksFalhos: 0, adicionadas: 0, removidas: 0, relatorio: 'null_object' }),
        aplicarPatch: (t) => ({ ok: true, texto: String(t || ''), hunksAplicados: 0 })
    });

    class JusGovMarcaDiffPatcher {
        static get NULL_OBJECT() { return NULL_DIFF; }

        static ehFormatoDiff(texto) {
            const s = String(texto || '').trim();
            if (!s) return false;
            if (/^```diff\b/im.test(s)) return true;
            if (/^@@\s*-\d+(?:,\d+)?\s+\+\d+(?:,\d+)?\s*@@/m.test(s)) return true;
            if (/^---\s+\S+/m.test(s) && /^\+\+\+\s+\S+/m.test(s)) return true;
            const linhas = s.split(/\r?\n/); let rem = 0, add = 0;
            for (let i = 0; i < linhas.length; i++) {
                const ln = linhas[i];
                if (/^-(?!-\s|\s*[a-zA-Z]+:\s|\s)/.test(ln) || /^-\s*(?:await |this\.|if |elseif |elif |else|guard |unless |while |until |repeat|do |for |times |every |measure |loop |match |switch |case |default|try|catch|finally|fallback|or|parallel|branch|retry|lock |unlock |defer |swap |inc |dec |toggle |zero |empty |push |pop |shift |unshift |clamp |assert |require |silent |unset |delete |expr |const |let |var |signal |effect |import |export |class |return|break|continue|throw |wait |click |fill |read |call |status |print |stop|g\.get |g\.set |dialog |function |begin|end|off |coalesce |concat |join |flow\.|web\.|tab\.|\/\/ |# |rem )/i.test(ln)) rem++;
                if (/^\+(?!\+\+)/.test(ln)) add++;
            }
            return (rem >= 1 && add >= 1);
        }

        /* ADR-208: Extrai e concatena TODOS os blocos ```diff presentes no texto */
        static _extrairCorpoDiff(texto) {
            const s = String(texto || ''), blocos = [], rx = /```diff\s*\r?\n([\s\S]*?)```/gi;
            let m;
            while ((m = rx.exec(s)) !== null) blocos.push(m[1]);
            return blocos.length > 0 ? blocos.join('\n') : s;
        }

        static _encontrarBloco(linhasBase, blocoAntigo, dicaLinha = 0) {
            if (blocoAntigo.length === 0) return Math.min(Math.max(0, dicaLinha), linhasBase.length);
            const norm = (x) => String(x || '').trim();
            const testar = (comparador) => {
                const maxIni = linhasBase.length - blocoAntigo.length, indices = [];
                for (let i = 0; i <= maxIni; i++) indices.push(i);
                if (dicaLinha > 0) indices.sort((a, b) => Math.abs(a - dicaLinha) - Math.abs(b - dicaLinha));
                for (let idx = 0; idx < indices.length; idx++) {
                    const start = indices[idx]; let ok = true;
                    for (let j = 0; j < blocoAntigo.length; j++) { if (!comparador(linhasBase[start + j], blocoAntigo[j])) { ok = false; break; } }
                    if (ok) return start;
                }
                return -1;
            };
            const exato = testar((a, b) => a === b);
            return exato >= 0 ? exato : testar((a, b) => norm(a) === norm(b));
        }

        static aplicarDiff(textoBase, textoDiff) {
            if (!this.ehFormatoDiff(textoDiff)) {
                return { ehDiff: false, aplicado: false, textoResultante: String(textoBase || ''), hunksAplicados: 0, hunksFalhos: 0, adicionadas: 0, removidas: 0, relatorio: 'Entrada não é Diff.' };
            }
            const corpo = this._extrairCorpoDiff(textoDiff);
            const linhasDiff = corpo.split(/\r?\n/), linhasBase = String(textoBase || '').split(/\r?\n/);
            const hunks = []; let hunkAtual = null;
            const temUnified = /^@@\s*-\d+/m.test(corpo);
            const finalizarHunk = () => { if (hunkAtual && (hunkAtual.antigo.length > 0 || hunkAtual.novo.length > 0)) hunks.push(hunkAtual); hunkAtual = null; };

            if (temUnified) {
                /* ADR-238: Remove linha vazia final resultante do \n antes do fechamento ```diff para não corromper o último hunk */
                while (linhasDiff.length > 0 && linhasDiff[linhasDiff.length - 1] === '') linhasDiff.pop();
                for (let i = 0; i < linhasDiff.length; i++) {
                    const ln = linhasDiff[i];
                    if (/^(?:diff --git|index |--- |\+\+\+ |\\ No newline)/.test(ln)) continue;
                    const mAt = ln.match(/^@@\s*-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s*@@/);
                    if (mAt) { finalizarHunk(); hunkAtual = { dicaLinha: Math.max(0, Number(mAt[1]) - 1), antigo: [], novo: [] }; continue; }
                    if (!hunkAtual) continue;
                    if (ln.startsWith('-')) hunkAtual.antigo.push(ln.slice(1));
                    else if (ln.startsWith('+')) hunkAtual.novo.push(ln.slice(1));
                    else if (ln.startsWith(' ')) { const ctx = ln.slice(1); hunkAtual.antigo.push(ctx); hunkAtual.novo.push(ctx); }
                    else if (ln === '' && i < linhasDiff.length - 1 && !/^@@\s*-\d+/.test(linhasDiff[i + 1])) { hunkAtual.antigo.push(''); hunkAtual.novo.push(''); }
                }
                finalizarHunk();
            } else {
                for (let i = 0; i < linhasDiff.length; i++) {
                    const ln = linhasDiff[i];
                    if (/^(?:---|\+\+\+)/.test(ln)) continue;
                    if (ln.startsWith('-') && !ln.startsWith('--')) { if (!hunkAtual) hunkAtual = { dicaLinha: 0, antigo: [], novo: [] }; hunkAtual.antigo.push(ln.slice(1)); }
                    else if (ln.startsWith('+')) { if (!hunkAtual) hunkAtual = { dicaLinha: 0, antigo: [], novo: [] }; hunkAtual.novo.push(ln.slice(1)); }
                    else if (hunkAtual) finalizarHunk();
                }
                finalizarHunk();
            }

            let hunksAplicados = 0, hunksFalhos = 0, adicionadas = 0, removidas = 0, deltaLinhas = 0;
            const resultado = linhasBase.slice();
            for (let h = 0; h < hunks.length; h++) {
                const hk = hunks[h];
                const dicaAjustada = Math.max(0, hk.dicaLinha + deltaLinhas);
                const pos = this._encontrarBloco(resultado, hk.antigo, dicaAjustada);
                if (pos >= 0) {
                    resultado.splice(pos, hk.antigo.length, ...hk.novo);
                    deltaLinhas += (hk.novo.length - hk.antigo.length);
                    hunksAplicados++; removidas += hk.antigo.length; adicionadas += hk.novo.length;
                } else if (hk.antigo.length === 0 && hk.novo.length > 0) {
                    resultado.push(...hk.novo);
                    hunksAplicados++; adicionadas += hk.novo.length;
                } else {
                    hunksFalhos++;
                }
            }

            return {
                ehDiff: true, aplicado: hunksAplicados > 0, textoResultante: resultado.join('\n'),
                hunksAplicados, hunksFalhos, adicionadas, removidas,
                relatorio: `Diff aplicado: ${hunksAplicados}/${hunks.length} bloco(s) (+${adicionadas}/-${removidas} linhas${hunksFalhos > 0 ? `, ${hunksFalhos} não localizado(s)` : ''}).`
            };
        }

        static aplicarPatch(textoBase, textoDiff) {
            const r = this.aplicarDiff(textoBase, textoDiff);
            return { ok: r.aplicado, texto: r.textoResultante, hunksAplicados: r.hunksAplicados };
        }
    }

    return JusGovMarcaDiffPatcher;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'diff_patcher';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/diff-patcher.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
