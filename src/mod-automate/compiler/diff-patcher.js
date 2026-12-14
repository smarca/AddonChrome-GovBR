/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/diff-patcher.js
- Hash: 7cb14c8e6dbc87d497af8ff2a108fe9d
- Sign: 3905f091e02faa2fec499e21417b9de20bc6121459d0bfb6d7bf5af2644e02b6
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/diff-patcher.js
 * - Classe Exportada: JusGovMarcaDiffPatcher (UMD/IIFE)
 * - Responsabilidade: Motor nativo de detecção e aplicação de Diffs para
 *   importação de arquivos .diff/.patch/.md ou respostas coladas de IAs externas
 *   no Studio (Unified Diff ---/+++/@@, blocos ```diff e Diff sintético -/+).
 * - Referências: ADR-018, ARQ-38.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaDiffPatcher = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* Classe principal do módulo: JusGovMarcaDiffPatcher */
    class JusGovMarcaDiffPatcher {
        static get NULL_OBJECT() { return Object.freeze({ aplicarPatch: (t) => ({ ok: true, texto: t, hunksAplicados: 0 }), gerarDiff: () => '' }); }
        /* Método: eh Formato Diff */
        static ehFormatoDiff(texto) {
            const s = String(texto || '').trim();
            if (!s) return false;
            if (/^```diff\b/im.test(s)) return true;
            if (/^@@\s*-\d+(?:,\d+)?\s+\+\d+(?:,\d+)?\s*@@/m.test(s)) return true;
            if (/^---\s+\S+/m.test(s) && /^\+\+\+\s+\S+/m.test(s)) return true;

            const linhas = s.split(/\r?\n/);
            let rem = 0, add = 0;
            for (let i = 0; i < linhas.length; i++) {
                const ln = linhas[i];
                if (/^-(?!-\s|\s*[a-zA-Z]+:\s|\s)/.test(ln) || /^-\s*(?:await |this\.|if |while |do |for |const |let |var |return |status|web\.|tab\.|\/\/)/.test(ln)) rem++;
                if (/^\+(?!\+\+)/.test(ln)) add++;
            }
            return (rem >= 1 && add >= 1);
        }

        /* Método: extrair Corpo Diff */
        static _extrairCorpoDiff(texto) {
            const s = String(texto || '');
            const m = s.match(/```diff\s*\r?\n([\s\S]*?)```/i);
            return m ? m[1] : s;
        }

        /* Método: encontrar Bloco */
        static _encontrarBloco(linhasBase, blocoAntigo, dicaLinha = 0) {
            if (blocoAntigo.length === 0) return Math.min(Math.max(0, dicaLinha), linhasBase.length);
            const norm = (x) => String(x || '').trim();
            const testar = (comparador) => {
                const maxIni = linhasBase.length - blocoAntigo.length;
                const indices = [];
                for (let i = 0; i <= maxIni; i++) indices.push(i);
                if (dicaLinha > 0) indices.sort((a, b) => Math.abs(a - dicaLinha) - Math.abs(b - dicaLinha));
                for (let idx = 0; idx < indices.length; idx++) {
                    const start = indices[idx];
                    let ok = true;
                    for (let j = 0; j < blocoAntigo.length; j++) {
                        if (!comparador(linhasBase[start + j], blocoAntigo[j])) { ok = false; break; }
                    }
                    if (ok) return start;
                }
                return -1;
            };
            const exato = testar((a, b) => a === b);
            return exato >= 0 ? exato : testar((a, b) => norm(a) === norm(b));
        }

        /* Método: aplicar Diff */
        static aplicarDiff(textoBase, textoDiff) {
            if (!this.ehFormatoDiff(textoDiff)) {
                return { ehDiff: false, aplicado: false, textoResultante: String(textoBase || ''), hunksAplicados: 0, hunksFalhos: 0, adicionadas: 0, removidas: 0, relatorio: 'Entrada não é Diff.' };
            }
            const corpo = this._extrairCorpoDiff(textoDiff);
            const linhasDiff = corpo.split(/\r?\n/);
            const linhasBase = String(textoBase || '').split(/\r?\n/);
            const hunks = [];
            let hunkAtual = null;
            const temUnified = /^@@\s*-\d+/m.test(corpo);

            const finalizarHunk = () => {
                if (hunkAtual && (hunkAtual.antigo.length > 0 || hunkAtual.novo.length > 0)) hunks.push(hunkAtual);
                hunkAtual = null;
            };

            if (temUnified) {
                for (let i = 0; i < linhasDiff.length; i++) {
                    const ln = linhasDiff[i];
                    if (/^(?:diff --git|index |--- |\+\+\+ )/.test(ln)) continue;
                    const mAt = ln.match(/^@@\s*-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s*@@/);
                    if (mAt) { finalizarHunk(); hunkAtual = { dicaLinha: Math.max(0, Number(mAt[1]) - 1), antigo: [], novo: [] }; continue; }
                    if (!hunkAtual) continue;
                    if (ln.startsWith('-')) hunkAtual.antigo.push(ln.slice(1));
                    else if (ln.startsWith('+')) hunkAtual.novo.push(ln.slice(1));
                    else if (ln.startsWith(' ')) { const ctx = ln.slice(1); hunkAtual.antigo.push(ctx); hunkAtual.novo.push(ctx); }
                    else if (ln === '') { hunkAtual.antigo.push(''); hunkAtual.novo.push(''); }
                }
                finalizarHunk();
            } else {
                for (let i = 0; i < linhasDiff.length; i++) {
                    const ln = linhasDiff[i];
                    if (/^(?:---|\+\+\+)/.test(ln)) continue;
                    if (ln.startsWith('-') && !ln.startsWith('--')) {
                        if (!hunkAtual) hunkAtual = { dicaLinha: 0, antigo: [], novo: [] };
                        hunkAtual.antigo.push(ln.slice(1));
                    } else if (ln.startsWith('+')) {
                        if (!hunkAtual) hunkAtual = { dicaLinha: 0, antigo: [], novo: [] };
                        hunkAtual.novo.push(ln.slice(1));
                    } else if (hunkAtual) {
                        finalizarHunk();
                    }
                }
                finalizarHunk();
            }

            let hunksAplicados = 0, hunksFalhos = 0, adicionadas = 0, removidas = 0;
            const resultado = linhasBase.slice();

            for (let h = 0; h < hunks.length; h++) {
                const hk = hunks[h];
                const pos = this._encontrarBloco(resultado, hk.antigo, hk.dicaLinha);
                if (pos >= 0) {
                    resultado.splice(pos, hk.antigo.length, ...hk.novo);
                    hunksAplicados++;
                    removidas += hk.antigo.length;
                    adicionadas += hk.novo.length;
                } else if (hk.antigo.length === 0 && hk.novo.length > 0) {
                    resultado.push(...hk.novo);
                    hunksAplicados++;
                    adicionadas += hk.novo.length;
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
    }

    return JusGovMarcaDiffPatcher;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "diff_patcher";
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
            origem: "src/mod-automate/compiler/diff-patcher.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
