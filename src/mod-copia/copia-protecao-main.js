/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-protecao-main.js
- Hash: b4cc8b27198e20cacf2c54a88dce2464
- Sign: 084542c4f906c05a24a304c7fe465e28c8908b0788e494311aaac3085240fefe
- ============================================================================ */

/*
 * MÓDULO: MOD-COPIA - Escudo MAIN World Contra Bloqueios de Seleção e Cópia
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-protecao-main.js
 * - API Exportada: window.JusGovProtecaoCopiaMain (instalarProtecao, removerProtecao, ehContextoEditavelOuExtensao, estaAtivaNaPagina)
 * - Execução: Mundo MAIN em document_start (allFrames: true) via lib-injecao.js
 * - Regras / Seções: FEAT-56 (Supremacia anti-cópia e anti-desseleção forçada)
 */

(function (raiz) {
    'use strict';

    const CHAVE_INSTALADA = '__JUSGOV_PROTECAO_MAIN_INSTALADA__';
    const SELETOR_EDITAVEL_OU_EXT = 'input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"], .cke_editable, .ck-editor__editable, .ProseMirror, .CodeMirror, .monaco-editor, .tox-edit-area, [data-jusgov-ignore="true"]';

    /* Rotina auxiliar: no Esta Em Contexto Editavel Ou Extensao */
    function noEstaEmContextoEditavelOuExtensao(no, doc) {
        if (!no) return false;
        let el = (no.nodeType === 1) ? no : no.parentElement;
        if (!el && no.nodeType === 9 && doc) el = doc.activeElement;
        if (!el || el.nodeType !== 1) return false;
        const tag = el.tagName ? el.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
        if (el.isContentEditable) return true;
        if (typeof el.closest === 'function' && el.closest(SELETOR_EDITAVEL_OU_EXT)) return true;
        return false;
    }

    /* Rotina auxiliar: eh Contexto Editavel Ou Extensao */
    function ehContextoEditavelOuExtensao(docParam, selParam) {
        try {
            const doc = docParam || (typeof document !== 'undefined' ? document : null);
            if (!doc) return false;
            if (doc.designMode === 'on' || (doc.body && (doc.body.isContentEditable || (doc.body.classList && doc.body.classList.contains('cke_editable'))))) {
                return true;
            }
            if (noEstaEmContextoEditavelOuExtensao(doc.activeElement, doc)) return true;
            if (selParam) {
                if (noEstaEmContextoEditavelOuExtensao(selParam.anchorNode, doc)) return true;
                if (noEstaEmContextoEditavelOuExtensao(selParam.focusNode, doc)) return true;
            }
        } catch (_) { }
        return false;
    }

    /* Rotina auxiliar: eh App Web Confiavel */
    function ehAppWebConfiavel(docParam) {
        try {
            const loc = (docParam && docParam.defaultView && docParam.defaultView.location)
                || (typeof window !== 'undefined' ? window.location : null);
            const host = String((loc && loc.hostname) || '').toLowerCase();
            if (!host) return false;
            return /(?:^|\.)(?:gemini\.google\.com|bard\.google\.com|docs\.google\.com|chatgpt\.com|chat\.openai\.com|claude\.ai|copilot\.microsoft\.com|notion\.so|web\.whatsapp\.com|github\.com)$/i.test(host);
        } catch (_) {
            return false;
        }
    }

    /* Rotina auxiliar: esta Ativa Na Pagina */
    function estaAtivaNaPagina(docParam) {
        try {
            const doc = docParam || (typeof document !== 'undefined' ? document : null);
            if (!doc || !doc.documentElement) return true;
            const flag = doc.documentElement.getAttribute('data-jusgov-ativo');
            if (flag === '0') return false;
            if (doc.documentElement.hasAttribute('data-jusgov-permitir-desselecao')) return false;
            return true;
        } catch (_) {
            return true;
        }
    }

    /* Rotina auxiliar: tem Selecao Leitura Ativa */
    function temSelecaoLeituraAtiva(docParam, selParam) {
        try {
            if (!selParam || selParam.isCollapsed) return false;
            if (ehContextoEditavelOuExtensao(docParam, selParam)) return false;
            return String(selParam.toString() || '').trim().length > 0;
        } catch (_) {
            return false;
        }
    }

    /* Rotina auxiliar: instalar Protecao */
    function instalarProtecao(winParam) {
        const win = winParam || raiz || (typeof window !== 'undefined' ? window : null);
        if (!win) return false;
        if (win[CHAVE_INSTALADA]) return true;

        const doc = win.document || (typeof document !== 'undefined' ? document : null);
        const SelProto = win.Selection && win.Selection.prototype;
        const DocProto = win.Document && win.Document.prototype;

        /* ADR-067: Verifica Permissions Policy antes de tocar em navigator.clipboard (evita violation em iframes/documentos restritos) */
        const clipboardPermitidoNaPolitica = (() => {
            try {
                if (doc && doc.featurePolicy && typeof doc.featurePolicy.allowsFeature === 'function' && !doc.featurePolicy.allowsFeature('clipboard-write')) return false;
                if (doc && doc.permissionsPolicy && typeof doc.permissionsPolicy.allowsFeature === 'function' && !doc.permissionsPolicy.allowsFeature('clipboard-write')) return false;
                if (win !== win.top) return false;
            } catch (_) { return false; }
            return true;
        })();
        let instClipboard = null;
        if (clipboardPermitidoNaPolitica) {
            try { instClipboard = (win.navigator && win.navigator.clipboard) ? win.navigator.clipboard : null; } catch (_) { instClipboard = null; }
        }
        const ClipProto = (win.Clipboard && win.Clipboard.prototype) || (instClipboard ? Object.getPrototypeOf(instClipboard) : null);

        const originais = {
            removeAllRanges: SelProto ? SelProto.removeAllRanges : null,
            empty: SelProto ? SelProto.empty : null,
            collapse: SelProto ? SelProto.collapse : null,
            collapseToStart: SelProto ? SelProto.collapseToStart : null,
            collapseToEnd: SelProto ? SelProto.collapseToEnd : null,
            setBaseAndExtent: SelProto ? SelProto.setBaseAndExtent : null,
            execCommand: DocProto ? DocProto.execCommand : null,
            writeTextProto: ClipProto ? ClipProto.writeText : null,
            writeProto: ClipProto ? ClipProto.write : null,
            writeTextInst: (instClipboard && Object.prototype.hasOwnProperty.call(instClipboard, 'writeText')) ? instClipboard.writeText : null,
            writeInst: (instClipboard && Object.prototype.hasOwnProperty.call(instClipboard, 'write')) ? instClipboard.write : null
        };

        const obterDocVivo = () => (win && win.document) ? win.document : doc;

        /* COP-12: Le flags cross-world via atributos DOM em documentElement (ISOLATED <-> MAIN) com fallback win.* para headless */
        const ehCopiaProgramaticaAtiva = (dRef) => {
            if (win.__JUSGOV_COPIA_PROGRAMATICA_ATIVA__) return true;
            const dAlvo = dRef || obterDocVivo();
            return Boolean(dAlvo && dAlvo.documentElement && dAlvo.documentElement.hasAttribute('data-jusgov-copia-programatica'));
        };
        const ehColagemInternaAtiva = (dRef) => {
            if (win.__JUSGOV_COLAGEM_INTERNA_ATIVA__) return true;
            const dAlvo = dRef || obterDocVivo();
            return Boolean(dAlvo && dAlvo.documentElement && dAlvo.documentElement.hasAttribute('data-jusgov-colagem-interna'));
        };

        const notificarCopiaNativaPagina = (texto, html = '', origem = 'pagina') => {
            try {
                const dVivo = obterDocVivo();
                if (!estaAtivaNaPagina(dVivo)) return;
                if (ehCopiaProgramaticaAtiva(dVivo)) return;
                const txt = String(texto || '').trim();
                const htm = String(html || '').trim();
                if (!txt && !htm) return;
                if (typeof win.CustomEvent === 'function' && typeof win.dispatchEvent === 'function') {
                    win.dispatchEvent(new win.CustomEvent('jusgov:copia-nativa-interceptada', {
                        detail: { texto: txt, html: htm, origem }
                    }));
                }
            } catch (_) { }
        };

        const bloquearSeLeitura = function (selObj) {
            const dVivo = obterDocVivo();
            if (ehColagemInternaAtiva(dVivo)) return false;
            return !ehAppWebConfiavel(dVivo) && estaAtivaNaPagina(dVivo) && temSelecaoLeituraAtiva(dVivo, selObj);
        };

        if (SelProto) {
            if (typeof originais.removeAllRanges === 'function') {
                SelProto.removeAllRanges = function () {
                    if (bloquearSeLeitura(this)) return;
                    return originais.removeAllRanges.apply(this, arguments);
                };
            }
            if (typeof originais.empty === 'function') {
                SelProto.empty = function () {
                    if (bloquearSeLeitura(this)) return;
                    return originais.empty.apply(this, arguments);
                };
            }
            if (typeof originais.collapse === 'function') {
                SelProto.collapse = function () {
                    if (bloquearSeLeitura(this)) return;
                    return originais.collapse.apply(this, arguments);
                };
            }
            if (typeof originais.collapseToStart === 'function') {
                SelProto.collapseToStart = function () {
                    if (bloquearSeLeitura(this)) return;
                    return originais.collapseToStart.apply(this, arguments);
                };
            }
            if (typeof originais.collapseToEnd === 'function') {
                SelProto.collapseToEnd = function () {
                    if (bloquearSeLeitura(this)) return;
                    return originais.collapseToEnd.apply(this, arguments);
                };
            }
            if (typeof originais.setBaseAndExtent === 'function') {
                SelProto.setBaseAndExtent = function (anchorNode, anchorOffset, focusNode, focusOffset) {
                    const colapsando = (anchorNode === focusNode && anchorOffset === focusOffset);
                    if (colapsando && bloquearSeLeitura(this)) return;
                    return originais.setBaseAndExtent.apply(this, arguments);
                };
            }
        }

        if (DocProto && typeof originais.execCommand === 'function') {
            DocProto.execCommand = function (commandId) {
                const cmd = String(commandId || '').toLowerCase();
                try {
                    if (cmd === 'unselect' && estaAtivaNaPagina(this)) {
                        const selAtual = (win && typeof win.getSelection === 'function') ? win.getSelection() : null;
                        if (temSelecaoLeituraAtiva(this, selAtual)) {
                            return false;
                        }
                    }
                } catch (_) { }
                let textoCapturadoAntes = '';
                if (cmd === 'copy' && estaAtivaNaPagina(this) && !ehCopiaProgramaticaAtiva(this)) {
                    try {
                        const elAtv = this.activeElement;
                        if (elAtv && (elAtv.tagName === 'INPUT' || elAtv.tagName === 'TEXTAREA') && typeof elAtv.value === 'string') {
                            const sIni = typeof elAtv.selectionStart === 'number' ? elAtv.selectionStart : 0;
                            const sFim = typeof elAtv.selectionEnd === 'number' ? elAtv.selectionEnd : elAtv.value.length;
                            textoCapturadoAntes = (sFim > sIni) ? elAtv.value.substring(sIni, sFim) : elAtv.value;
                        }
                        if (!textoCapturadoAntes && win && typeof win.getSelection === 'function') {
                            const sel = win.getSelection();
                            if (sel) textoCapturadoAntes = sel.toString();
                        }
                    } catch (_) { }
                }
                let resCmd = false;
                if (cmd === 'copy') {
                    const prevExecApp = Boolean(win.__JUSGOV_EXEC_COPY_APP_ATIVO__);
                    win.__JUSGOV_EXEC_COPY_APP_ATIVO__ = true;
                    try {
                        resCmd = originais.execCommand.apply(this, arguments);
                    } finally {
                        win.__JUSGOV_EXEC_COPY_APP_ATIVO__ = prevExecApp;
                    }
                } else {
                    resCmd = originais.execCommand.apply(this, arguments);
                }
                /* COP-12: So notifica copia nativa quando execCommand('copy') teve sucesso real */
                if (cmd === 'copy' && resCmd && !ehCopiaProgramaticaAtiva(this) && textoCapturadoAntes && String(textoCapturadoAntes).trim()) {
                    notificarCopiaNativaPagina(textoCapturadoAntes, '', 'execCommand');
                }
                return resCmd;
            };
        }

        const empacotarWriteText = (fnOriginal) => function (texto) {
            const dVivo = obterDocVivo();
            if (estaAtivaNaPagina(dVivo) && !ehCopiaProgramaticaAtiva(dVivo)) {
                notificarCopiaNativaPagina(texto, '', 'writeText');
            }
            return fnOriginal.apply(this, arguments);
        };

        const empacotarWrite = (fnOriginal) => function (itens) {
            const dVivo = obterDocVivo();
            if (estaAtivaNaPagina(dVivo) && !ehCopiaProgramaticaAtiva(dVivo) && Array.isArray(itens)) {
                (async () => {
                    try {
                        for (let i = 0; i < itens.length; i++) {
                            const it = itens[i];
                            if (!it || typeof it.getType !== 'function' || !Array.isArray(it.types)) continue;
                            let txt = '';
                            let htm = '';
                            if (it.types.includes('text/plain')) {
                                const bTxt = await it.getType('text/plain');
                                if (bTxt && typeof bTxt.text === 'function') txt = await bTxt.text();
                            }
                            if (it.types.includes('text/html')) {
                                const bHtm = await it.getType('text/html');
                                if (bHtm && typeof bHtm.text === 'function') htm = await bHtm.text();
                            }
                            if (txt || htm) {
                                notificarCopiaNativaPagina(txt, htm, 'write');
                                break;
                            }
                        }
                    } catch (_) { }
                })();
            }
            return fnOriginal.apply(this, arguments);
        };

        try {
            if (ClipProto) {
                if (typeof originais.writeTextProto === 'function') {
                    ClipProto.writeText = empacotarWriteText(originais.writeTextProto);
                }
                if (typeof originais.writeProto === 'function') {
                    ClipProto.write = empacotarWrite(originais.writeProto);
                }
            }
            if (instClipboard) {
                if (typeof originais.writeTextInst === 'function') {
                    instClipboard.writeText = empacotarWriteText(originais.writeTextInst);
                }
                if (typeof originais.writeInst === 'function') {
                    instClipboard.write = empacotarWrite(originais.writeInst);
                }
            }
        } catch (_) { }

        const aoInterceptarEventoLeituraMain = (ev) => {
            try {
                const dVivo = obterDocVivo();
                if (!estaAtivaNaPagina(dVivo)) return;
                if (ehColagemInternaAtiva(dVivo) || ehCopiaProgramaticaAtiva(dVivo) || win.__JUSGOV_EXEC_COPY_APP_ATIVO__ || ehAppWebConfiavel(dVivo)) return;
                const alvo = ev && ev.target;
                if (alvo && typeof alvo.closest === 'function' && alvo.closest('[data-jusgov-ignore="true"]')) return;
                if (ehContextoEditavelOuExtensao(dVivo, null) || noEstaEmContextoEditavelOuExtensao(alvo, dVivo)) return;
                if (ev && ev.type === 'copy') {
                    if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
                    if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
                    return;
                }
                if (ev && (ev.type === 'beforecopy' || ev.type === 'selectstart')) {
                    if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
                    if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
                }
            } catch (_) { }
        };

        if (doc && typeof doc.addEventListener === 'function') {
            doc.addEventListener('beforecopy', aoInterceptarEventoLeituraMain, true);
            doc.addEventListener('copy', aoInterceptarEventoLeituraMain, true);
            doc.addEventListener('selectstart', aoInterceptarEventoLeituraMain, true);
        }

        win[CHAVE_INSTALADA] = {
            remover: () => {
                try {
                    if (SelProto) {
                        if (originais.removeAllRanges) SelProto.removeAllRanges = originais.removeAllRanges;
                        if (originais.empty) SelProto.empty = originais.empty;
                        if (originais.collapse) SelProto.collapse = originais.collapse;
                        if (originais.collapseToStart) SelProto.collapseToStart = originais.collapseToStart;
                        if (originais.collapseToEnd) SelProto.collapseToEnd = originais.collapseToEnd;
                        if (originais.setBaseAndExtent) SelProto.setBaseAndExtent = originais.setBaseAndExtent;
                    }
                    if (DocProto && originais.execCommand) {
                        DocProto.execCommand = originais.execCommand;
                    }
                    if (ClipProto) {
                        if (originais.writeTextProto) ClipProto.writeText = originais.writeTextProto;
                        if (originais.writeProto) ClipProto.write = originais.writeProto;
                    }
                    if (instClipboard) {
                        if (originais.writeTextInst) instClipboard.writeText = originais.writeTextInst;
                        if (originais.writeInst) instClipboard.write = originais.writeInst;
                    }
                    if (doc && typeof doc.removeEventListener === 'function') {
                        doc.removeEventListener('beforecopy', aoInterceptarEventoLeituraMain, true);
                        doc.removeEventListener('copy', aoInterceptarEventoLeituraMain, true);
                        doc.removeEventListener('selectstart', aoInterceptarEventoLeituraMain, true);
                    }
                } catch (_) { }
                delete win[CHAVE_INSTALADA];
            }
        };
        return true;
    }

    /* Rotina auxiliar: remover Protecao */
    function removerProtecao(winParam) {
        const win = winParam || raiz || (typeof window !== 'undefined' ? window : null);
        if (!win || !win[CHAVE_INSTALADA]) return false;
        win[CHAVE_INSTALADA].remover();
        return true;
    }

    try {
        const protoLoc = (raiz && raiz.location && raiz.location.protocol) ? raiz.location.protocol : '';
        if (/^https?:$/i.test(protoLoc)) {
            instalarProtecao(raiz);
        }
    } catch (_) { }

    raiz.JusGovProtecaoCopiaMain = Object.freeze({
        instalarProtecao,
        removerProtecao,
        ehContextoEditavelOuExtensao,
        estaAtivaNaPagina
    });
}(typeof window !== 'undefined' ? window : self));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_protecao_main";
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
            origem: "src/mod-copia/copia-protecao-main.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
