/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/frontend-powerfx.js
- Hash: 113b60dd0f0c8d99bfcdf1dd1512f45e
- Sign: 74688fe85bf26b6a3d1e7c7f421ca31c00f2562376857409b1cf1987e62b572d
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/frontend-powerfx.js
 * - Classe Exportada: JusGovMarcaFrontendPowerFx (self.JusGovMarcaFrontendPowerFx)
 * - Responsabilidade: Frontend declarativo dedicado para fórmulas estilo Power Fx
 *   (Set, If, Switch, IsBlank, IsBlankOrError, Coalesce, Concatenate, Filter, LookUp,
 *   CountIf, Sum, Trim, Upper, Lower, Split, Left, Right, Len, Substitute, Today, Now,
 *   DateDiff, operador `&` e vínculos reativos `:=`), emitindo diretamente para a
 *   única AST Normalizada / IR Tipada Unificada da linguagem Marca (zero bytecode).
 * - Referências: ADR-053, ROOT-22 (Safe-Delete / NULL_OBJECT), ROOT-23 (Pilar 3), TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovMarcaFrontendPowerFx = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    class JusGovMarcaFrontendPowerFx {
        static get NULL_OBJECT() {
            return Object.freeze({
                ehSintaxePowerFx: () => false,
                traduzirParaMarca: (src) => ({ ok: true, linhas: String(src || '').split(/\r?\n/), formulasReativas: [] }),
                analisarParaAstUnificada: () => ({ ok: false, ast: null, erros: [] })
            });
        }

        static ehSintaxePowerFx(codigo) {
            const txt = String(codigo || '').trim();
            if (!txt) return false;
            if (/(?:\b(?:global|web|dom|tab|sync|signal|const|env|crypto)\.[A-Za-z_]+\s*\(|\b(?:parallel\s*\(|fallback\s*\{))/.test(txt)) return false;
            return /(?<![.\w$@#%])\b(?:Set|UpdateContext|Concatenate|IsBlankOrError|LookUp|CountIf|ForAll|Patch|Substitute)\s*\(|:=\s*(?:If|Switch|Coalesce|Concatenate|Filter|LookUp|CountIf|Sum|Trim|Upper|Lower|IsBlank)\s*\(/i.test(txt);
        }

        static _substituirForaStrings(expr, fn) {
            const s = String(expr || '');
            let out = '', buf = '', aspa = null, esc = false;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (aspa) {
                    out += c;
                    if (esc) { esc = false; continue; }
                    if (c === '\\') { esc = true; continue; }
                    if (c === aspa) aspa = null;
                    continue;
                }
                if (c === '"' || c === "'") {
                    if (buf) { out += fn(buf); buf = ''; }
                    aspa = c; out += c; continue;
                }
                buf += c;
            }
            if (buf) out += fn(buf);
            return out;
        }

        static _dividirArgsTopo(texto) {
            const args = [];
            let cur = '', aspa = null, esc = false, pPar = 0, pCol = 0, pChv = 0;
            for (let i = 0; i < texto.length; i++) {
                const c = texto[i];
                if (aspa) {
                    cur += c;
                    if (esc) { esc = false; continue; }
                    if (c === '\\') { esc = true; continue; }
                    if (c === aspa) aspa = null;
                    continue;
                }
                if (c === '"' || c === "'") { aspa = c; cur += c; continue; }
                if (c === '(') pPar++;
                else if (c === ')') pPar = Math.max(0, pPar - 1);
                else if (c === '[') pCol++;
                else if (c === ']') pCol = Math.max(0, pCol - 1);
                else if (c === '{') pChv++;
                else if (c === '}') pChv = Math.max(0, pChv - 1);
                else if ((c === ',' || c === ';') && pPar === 0 && pCol === 0 && pChv === 0) {
                    args.push(cur.trim()); cur = ''; continue;
                }
                cur += c;
            }
            if (cur.trim()) args.push(cur.trim());
            return args;
        }

        static _converterIfTernario(expr) {
            let s = String(expr || '');
            let guard = 0;
            while (/\bIf\s*\(/i.test(s) && guard++ < 20) {
                const m = s.match(/\bIf\s*\(/i);
                if (!m) break;
                const idxIni = m.index;
                let p = idxIni + m[0].length, prof = 1, aspa = null, esc = false;
                while (p < s.length && prof > 0) {
                    const c = s[p];
                    if (aspa) {
                        if (esc) esc = false;
                        else if (c === '\\') esc = true;
                        else if (c === aspa) aspa = null;
                    } else if (c === '"' || c === "'") aspa = c;
                    else if (c === '(') prof++;
                    else if (c === ')') prof--;
                    p++;
                }
                if (prof !== 0) break;
                const corpo = s.slice(idxIni + m[0].length, p - 1);
                const args = this._dividirArgsTopo(corpo);
                if (args.length < 2) break;
                let tern = '';
                if (args.length === 2) {
                    tern = `((${args[0]}) ? (${args[1]}) : null)`;
                } else {
                    tern = `((${args[0]}) ? (${args[1]}) : (${args[2]}))`;
                    for (let k = 3; k + 1 < args.length; k += 2) {
                        tern = tern.slice(0, -1) + ` : ((${args[k]}) ? (${args[k + 1]}) : (${args[k + 2] || 'null'})))`;
                    }
                }
                s = s.slice(0, idxIni) + tern + s.slice(p);
            }
            return s;
        }

        static normalizarExpressaoPowerFx(exprBruta) {
            let e = String(exprBruta || '').trim();
            if (!e) return '""';
            e = this._substituirForaStrings(e, (seg) => seg
                .replace(/<>/g, '!==')
                .replace(/(?<![<>!=:])=(?!=)/g, '===')
                .replace(/\s&\s/g, ' + ')
                .replace(/\bAnd\b/gi, '&&')
                .replace(/\bOr\b/gi, '||')
                .replace(/\bNot\s*\(/gi, '!(')
                .replace(/\bBlank\s*\(\s*\)/gi, '""')
                .replace(/\bConcatenate\s*\(/gi, 'Concat(')
                .replace(/\bIsBlankOrError\s*\(/gi, 'isBlank(')
                .replace(/\bIsBlank\s*\(/gi, 'isBlank(')
                .replace(/\bCoalesce\s*\(/gi, 'coalesce(')
                .replace(/\bTrim\s*\(/gi, 'str.trim(')
                .replace(/\bUpper\s*\(/gi, 'str.upper(')
                .replace(/\bLower\s*\(/gi, 'str.lower(')
                .replace(/\bSplit\s*\(/gi, 'str.split(')
                .replace(/\bLeft\s*\(/gi, 'str.left(')
                .replace(/\bRight\s*\(/gi, 'str.right(')
                .replace(/\bLen\s*\(/gi, 'str.len(')
                .replace(/\bSubstitute\s*\(/gi, 'str.replace(')
                .replace(/\bToday\s*\(\s*\)/gi, 'date.today()')
                .replace(/\bNow\s*\(\s*\)/gi, 'date.now()')
                .replace(/\bDateDiff\s*\(/gi, 'date.diff(')
                .replace(/\bFilter\s*\(/gi, 'fn.filter(')
                .replace(/\bLookUp\s*\(/gi, 'fn.find(')
                .replace(/\bCountIf\s*\(/gi, 'fn.countIf(')
                .replace(/\bSum\s*\(/gi, 'math.sum(')
                .replace(/\bValue\s*\(/gi, 'toNumber(')
                .replace(/\bText\s*\(/gi, 'toString(')
            );
            e = this._converterIfTernario(e);
            return e;
        }

        static traduzirParaMarca(codigoOuLinhas) {
            const linhasIn = Array.isArray(codigoOuLinhas) ? codigoOuLinhas : String(codigoOuLinhas || '').split(/\r?\n/);
            const linhasOut = [];
            const formulasReativas = [];

            for (let i = 0; i < linhasIn.length; i++) {
                const raw = String(linhasIn[i] || '').trim();
                if (!raw) continue;
                if (raw.startsWith('//') || raw.startsWith('/*')) { linhasOut.push(raw); continue; }

                const mReat = raw.match(/^\$?([A-Za-z_][A-Za-z0-9_-]*)\s*:=\s*(.+?);?$/);
                if (mReat) {
                    const varAlvo = mReat[1];
                    const exprNorm = this.normalizarExpressaoPowerFx(mReat[2]);
                    linhasOut.push(`$${varAlvo} := ${exprNorm};`);
                    formulasReativas.push({ alvo: varAlvo, fonte: mReat[2], marca: exprNorm, linha: i + 1 });
                    continue;
                }

                const mSet = raw.match(/^Set\s*\(([\s\S]+)\)\s*;?$/i);
                if (mSet) {
                    const args = this._dividirArgsTopo(mSet[1]);
                    if (args.length >= 2) {
                        const nm = args[0].replace(/^\$/, '').trim();
                        linhasOut.push(`$${nm} = ${this.normalizarExpressaoPowerFx(args[1])};`);
                        continue;
                    }
                }

                /* Preserva atribuição imperativa `$v = expr` sem transformar `=` em `===` */
                const mAtribImp = raw.match(/^(\$?[A-Za-z_][A-Za-z0-9_-]*)\s*=(?!=)\s*(.+?);?$/);
                if (mAtribImp) {
                    const nmImp = mAtribImp[1].startsWith('$') ? mAtribImp[1] : ('$' + mAtribImp[1]);
                    linhasOut.push(`${nmImp} = ${this.normalizarExpressaoPowerFx(mAtribImp[2])};`);
                    continue;
                }
                linhasOut.push(this.normalizarExpressaoPowerFx(raw.replace(/;\s*$/, '')) + ';');
            }
            return { ok: true, linhas: linhasOut, formulasReativas };
        }

        static analisarParaAstUnificada(codigoPowerFx, opcoes = {}) {
            const trad = this.traduzirParaMarca(codigoPowerFx);
            const ParserCls = (root && root.JusGovMarcaParser) || null;
            if (typeof ParserCls !== 'function') {
                return { ok: false, ast: null, codigoMarca: trad.linhas.join('\n'), formulasReativas: trad.formulasReativas, erros: [{ codigo: 'PARSER_INDISPONIVEL', mensagem: 'JusGovMarcaParser indisponível.' }] };
            }
            const resP = new ParserCls().analisarCodigo(trad.linhas.join('\n'), {
                arquivo: (opcoes && opcoes.arquivo) || 'formula.fx.marca',
                linhaBase: (opcoes && opcoes.linhaBase) || 1
            });
            return {
                ok: (resP.erros || []).length === 0,
                ast: resP.ast,
                totalTokens: resP.totalTokens || 0,
                codigoMarca: trad.linhas.join('\n'),
                formulasReativas: trad.formulasReativas,
                erros: resP.erros || []
            };
        }
    }

    return JusGovMarcaFrontendPowerFx;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "frontend_powerfx";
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
            origem: "src/mod-automate/compiler/frontend-powerfx.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
