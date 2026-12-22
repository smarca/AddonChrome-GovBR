/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-copiar-nativo.js
- Hash: 25f16f84f62560aed2d23d9c4a6bb3f5
- Sign: 825881fe1556d35d537a4c3e8f0b1d02d9c2081ea8a4a62415337867095dee4c
- ============================================================================ */

/*
 * MÓDULO: Cópia - Interceptação de Botões Copiar Nativos e Apps Confiáveis
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-copiar-nativo.js
 * - Classe Exportada: CopiaCopiarNativo (self.JusGovCopiaCopiarNativo) extends BaseModulo
 * - Métodos Públicos: ehAppWebConfiavel, localizarBotaoCopiarNativo, extrairDadosAlvoDeBotaoCopiarNativo, processarTextoCopiaNativaInterceptada, interceptarCliqueBotaoCopiarNativo, static instalarEm(proto)
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP), ARQ-10 (Seção 6.259)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovCopiaCopiarNativo = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const _JGC = (raiz && raiz.JusGovConstantes) || {};
    const EXPRESSOES_REGULARES = _JGC.EXPRESSOES_REGULARES || {};
    const REGEX_AUDITORIA = _JGC.REGEX_AUDITORIA || {};
    const CONFIGURACAO_MOTOR = _JGC.CONFIGURACAO_MOTOR || {};
    const CATALOGO_PADROES_JURIDICOS = _JGC.CATALOGO_PADROES_JURIDICOS || [];
    const ESTILOS_BADGE_MARCADOR_COLADO = _JGC.ESTILOS_BADGE_MARCADOR_COLADO || [];

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'BaseFallback'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const SELETOR_BOTAO_COPIAR_NATIVO = [
        '.icone-copy', '.label-copy', '[class*="icone-copy"]', '[class*="label-copy"]',
        '[class*="copy-to-clipboard"]', '[class*="btn-copy"]', '[class*="copy-btn"]',
        '[data-clipboard-text]', '[data-clipboard-target]', '[cdkcopytoclipboard]',
        'button[title*="Copiar" i]', 'a[title*="Copiar" i]', 'span[title*="Copiar" i]',
        'i[title*="Copiar" i]', 'mat-icon[title*="Copiar" i]', '[aria-label*="Copiar" i]',
        'button[title*="Copy" i]', 'a[title*="Copy" i]', '[aria-label*="Copy" i]'
    ].join(', ');

    const REGEX_DOMINIO_APP_CONFIÁVEL = /(?:^|\.)(?:gemini\.google\.com|bard\.google\.com|docs\.google\.com|chatgpt\.com|chat\.openai\.com|claude\.ai|copilot\.microsoft\.com|notion\.so|web\.whatsapp\.com|github\.com)$/i;

    /* Classe principal do módulo: CopiaCopiarNativo */
    class CopiaCopiarNativo extends Base {
        constructor() {
            super('CopiaCopiarNativo');
        }

        /* Método: instalar Em */
        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(CopiaCopiarNativo.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(CopiaCopiarNativo.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        /* Método: eh App Web Confiavel */
        ehAppWebConfiavel(winOpt = null) {
            try {
                const refWin = winOpt || (typeof window !== 'undefined' ? window : null);
                const host = String((refWin && refWin.location && refWin.location.hostname) || '').toLowerCase();
                return REGEX_DOMINIO_APP_CONFIÁVEL.test(host);
            } catch (_) {
                return false;
            }
        }

        /* Método: localizar Botao Copiar Nativo */
        localizarBotaoCopiarNativo(alvo) {
            if (!alvo) return null;
            const base = (alvo.nodeType === 1) ? alvo : (alvo.parentElement || null);
            if (!base || typeof base.closest !== 'function') return null;
            try {
                const direto = base.closest(SELETOR_BOTAO_COPIAR_NATIVO);
                if (direto) return direto;
                let atual = base;
                let passos = 0;
                while (atual && atual !== document.body && passos < 3) {
                    const tit = String(atual.getAttribute('title') || atual.getAttribute('aria-label') || '');
                    if (/\b(?:copiar|copy)\b/i.test(tit)) return atual;
                    atual = atual.parentElement;
                    passos++;
                }
            } catch (_) { }
            return null;
        }

        /* Método: extrair Dados Alvo De Botao Copiar Nativo */
        extrairDadosAlvoDeBotaoCopiarNativo(btnEl) {
            if (!btnEl) return null;
            try {
                const doc = btnEl.ownerDocument || document;
                const dadosDiretos = (btnEl.getAttribute('data-clipboard-text') || btnEl.getAttribute('cdkcopytoclipboard') || '').trim();
                if (dadosDiretos) {
                    return { texto: dadosDiretos, range: null, elementoFonte: btnEl };
                }

                const seletorTarget = (btnEl.getAttribute('data-clipboard-target') || '').trim();
                if (seletorTarget) {
                    const elTarget = doc.querySelector(seletorTarget);
                    if (elTarget) {
                        const txtTarget = (elTarget.value !== undefined ? String(elTarget.value) : (elTarget.innerText || elTarget.textContent || '')).trim();
                        if (txtTarget) {
                            let rTarget = null;
                            if (elTarget.nodeType === 1 && elTarget.tagName !== 'INPUT' && elTarget.tagName !== 'TEXTAREA' && typeof doc.createRange === 'function') {
                                rTarget = doc.createRange();
                                rTarget.selectNodeContents(elTarget);
                            }
                            return { texto: txtTarget, range: rTarget, elementoFonte: elTarget };
                        }
                    }
                }

                const cExt = (typeof window !== 'undefined' && window.JusGovConstantes) ? window.JusGovConstantes : {};
                const regexAud = cExt.REGEX_AUDITORIA || {};
                const ehTextoEstruturadoValido = (txt) => {
                    const t = String(txt || '').trim();
                    if (!t) return false;
                    return Boolean(
                        (regexAud.CNJ_ISOLADO && regexAud.CNJ_ISOLADO.test(t)) ||
                        (regexAud.CPF_ISOLADO && regexAud.CPF_ISOLADO.test(t)) ||
                        (regexAud.CNPJ_ISOLADO && regexAud.CNPJ_ISOLADO.test(t)) ||
                        /\d{6,7}-?\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/.test(t) ||
                        /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(t) ||
                        /\b[0-9A-Za-z]{2}\.[0-9A-Za-z]{3}\.[0-9A-Za-z]{3}\/[0-9A-Za-z]{4}-\d{2}\b/.test(t)
                    );
                };

                const extrairCandidatoDeContainer = (containerEl) => {
                    if (!containerEl) return null;
                    const walker = doc.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT, {
                        acceptNode(n) {
                            const p = n.parentElement;
                            if (!p) return NodeFilter.FILTER_REJECT;
                            if (p === btnEl || btnEl.contains(p)) return NodeFilter.FILTER_REJECT;
                            if (typeof p.matches === 'function' && p.matches(SELETOR_BOTAO_COPIAR_NATIVO)) return NodeFilter.FILTER_REJECT;
                            const s = String(n.nodeValue || '').trim();
                            return s ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
                        }
                    });
                    const nosTexto = [];
                    let no;
                    while ((no = walker.nextNode())) {
                        nosTexto.push(no);
                    }
                    if (nosTexto.length === 0) return null;

                    for (let i = nosTexto.length - 1; i >= 0; i--) {
                        const nAtual = nosTexto[i];
                        const val = String(nAtual.nodeValue || '');
                        const matchCnj = val.match(/\d{6,7}[\t \u00A0\u200B]*[-\u2010-\u2015\u2212][\t \u00A0\u200B]*\d{2}[\t \u00A0\u200B]*\.[\t \u00A0\u200B]*\d{4}[\t \u00A0\u200B]*\.[\t \u00A0\u200B]*\d[\t \u00A0\u200B]*\.[\t \u00A0\u200B]*\d{2}[\t \u00A0\u200B]*\.[\t \u00A0\u200B]*\d{4}/);
                        if (matchCnj) {
                            const rCnj = doc.createRange();
                            const idxIni = val.indexOf(matchCnj[0]);
                            rCnj.setStart(nAtual, idxIni);
                            rCnj.setEnd(nAtual, idxIni + matchCnj[0].length);
                            const cnjCompacto = matchCnj[0].replace(/[\s\u00A0\u200B-\u200F\uFEFF\u2060\u00AD]+/g, '').replace(/[\u2010-\u2015\u2212]/g, '-');
                            return { texto: cnjCompacto, range: rCnj, elementoFonte: nAtual.parentElement || containerEl };
                        }
                        if (ehTextoEstruturadoValido(val)) {
                            const trimVal = val.trim();
                            const rEst = doc.createRange();
                            const idxIni = val.indexOf(trimVal);
                            rEst.setStart(nAtual, idxIni);
                            rEst.setEnd(nAtual, idxIni + trimVal.length);
                            return { texto: trimVal, range: rEst, elementoFonte: nAtual.parentElement || containerEl };
                        }
                    }

                    const textoAcum = nosTexto.map(n => String(n.nodeValue || '').trim()).filter(Boolean).join(' ').trim();
                    if (textoAcum && textoAcum.length <= 160) {
                        const rCont = doc.createRange();
                        rCont.setStart(nosTexto[0], 0);
                        rCont.setEnd(nosTexto[nosTexto.length - 1], nosTexto[nosTexto.length - 1].nodeValue.length);
                        return { texto: textoAcum, range: rCont, elementoFonte: containerEl };
                    }
                    return null;
                };

                const elIrmaoAnt = btnEl.previousElementSibling;
                if (elIrmaoAnt && !elIrmaoAnt.matches('input[type="checkbox"], input[type="radio"]')) {
                    const candIrmao = extrairCandidatoDeContainer(elIrmaoAnt);
                    if (candIrmao && candIrmao.texto) return candIrmao;
                }

                let ancestral = btnEl.parentElement;
                let passos = 0;
                while (ancestral && ancestral !== doc.body && ancestral !== doc.documentElement && passos < 3) {
                    const candPai = extrairCandidatoDeContainer(ancestral);
                    if (candPai && candPai.texto) return candPai;
                    ancestral = ancestral.parentElement;
                    passos++;
                }
            } catch (_) { }
            return null;
        }

        /* Método: processar Texto Copia Nativa Interceptada */
        async processarTextoCopiaNativaInterceptada(textoBruto, opcoes = {}) {
            if (typeof textoBruto !== 'string') return false;
            const estado = (typeof this._p_deps.obterEstado === 'function') ? this._p_deps.obterEstado() : {};
            const setEstado = (typeof this._p_deps.atualizarEstado === 'function') ? this._p_deps.atualizarEstado : (() => { });

            if (opcoes && opcoes.preservarBruto === true) {
                const bruto = textoBruto;
                if (!bruto.trim()) return false;
                setEstado({ ultimoTextoSelecionadoLimpo: bruto.trim() });
                const htmlBruto = typeof opcoes.html === 'string' ? opcoes.html : '';
                const normFn = this._p_deps.normalizarNivelFiltro;
                const nivelRaw = (typeof normFn === 'function') ? normFn(estado.nivelFiltroFormatacao) : (estado.nivelFiltroFormatacao || 'basico');
                const temHtml = Boolean(htmlBruto && nivelRaw !== 'texto_puro');
                this._p_deps.salvarClipboardInternoComBackup({
                    texto: bruto,
                    html: temHtml ? htmlBruto : '',
                    formatado: temHtml,
                    nivelCopia: temHtml ? nivelRaw : 'texto_puro'
                });
                return true;
            }

            let textoLimpo = this._p_deps.higienizarTextoParaCopia(textoBruto);
            if (!textoLimpo) return false;

            const matchDataSep = textoLimpo.match(/^(\d{1,2})[\.\-](\d{1,2})[\.\-](\d{2,4})((?:\s+\d{1,2}:\d{2}(?::\d{2})?)?)$/);
            if (matchDataSep) {
                textoLimpo = `${matchDataSep[1]}/${matchDataSep[2]}/${matchDataSep[3]}${matchDataSep[4] || ''}`;
            }

            if (opcoes && opcoes.comShift) {
                const cExt = (typeof window !== 'undefined' && window.JusGovConstantes) ? window.JusGovConstantes : {};
                const regexAud = cExt.REGEX_AUDITORIA || {};
                const rx = cExt.EXPRESSOES_REGULARES || {};
                const ehCnpjAlfa = regexAud.CNPJ_ISOLADO && regexAud.CNPJ_ISOLADO.test(textoLimpo);
                let digitos = ehCnpjAlfa
                    ? textoLimpo.toUpperCase().replace(rx.NAO_ALFANUMERICO_UPPER || /[^0-9A-Z]/g, '')
                    : this._p_deps.aplicarLimpezaNumericaComTravaAlfabetica(textoLimpo);
                if (rx.ESTRUTURA_CNJ_COMPLETA_OU_PARCIAL) {
                    const matchCnj = textoLimpo.match(rx.ESTRUTURA_CNJ_COMPLETA_OU_PARCIAL);
                    if (matchCnj && estado.modoShiftCnj !== 'semZeros') {
                        const seqPad = matchCnj[1].padStart(7, '0');
                        const soDigitos = textoLimpo.replace(rx.NAO_DIGITOS || /\D+/g, '');
                        digitos = seqPad + soDigitos.substring(matchCnj[1].length);
                    }
                }
                if (digitos) textoLimpo = digitos;
            }

            const agora = Date.now();
            if (textoLimpo === this._p_ultimoTextoBotaoCopiarNativo && (agora - this._p_ultimoTimestampBotaoCopiarNativo) < 350) {
                return true;
            }
            this._p_ultimoTextoBotaoCopiarNativo = textoLimpo;
            this._p_ultimoTimestampBotaoCopiarNativo = agora;

            const rangeAlvo = (opcoes && opcoes.range) ? opcoes.range : null;
            const modoAcum = Boolean(opcoes && opcoes.modoAcumulador);

            if (!modoAcum) {
                setEstado({ ultimoTextoSelecionadoLimpo: textoLimpo });
                this._p_deps.salvarClipboardInternoComBackup({ texto: textoLimpo, html: '', formatado: false, nivelCopia: 'texto_puro' });
            }
            if (opcoes && opcoes.apenasInterno === true) {
                return true;
            }

            if (rangeAlvo) {
                if ((estado.tempoFlashBorderMs || 0) !== 0) {
                    setEstado({ flashExclusivoSemSelecao: true });
                    this._p_deps.dispararFlashBorderVisual(rangeAlvo);
                }
                await this.executarCopiaDeSelecao(rangeAlvo, modoAcum, textoLimpo, { forcarUmaLinha: true });
            } else {
                setEstado({ ultimoTextoSelecionadoLimpo: textoLimpo });
                await this._p_deps.gravarNaAreaDeTransferencia(textoLimpo, null);
                const validador = (typeof this._p_deps.obterValidador === 'function') ? this._p_deps.obterValidador() : this._p_deps.validador;
                if (validador && estado.validacaoMatematicaAtiva) {
                    try {
                        const rFallback = (opcoes && opcoes.elementoFonte && document.createRange) ? (() => {
                            const r = document.createRange();
                            r.selectNode(opcoes.elementoFonte);
                            return r;
                        })() : null;
                        if (rFallback) {
                            const check = validador.auditarEAlerta(textoBruto.trim(), rFallback, { textoSobrescrito: textoLimpo });
                            this.registrarEstatisticaOperacional(!check.valido);
                        } else {
                            this.registrarEstatisticaOperacional(false);
                        }
                    } catch (_) { }
                } else {
                    this.registrarEstatisticaOperacional(false);
                }
            }

            /* COP-03: No modo Acumulador (Ctrl+Alt), nao sobrescrever a lista consolidada gravada no clipboard com apenas o ultimo item */
            if (!modoAcum) {
                setTimeout(() => {
                    if (this._p_ultimoTextoBotaoCopiarNativo === textoLimpo) {
                        this._p_deps.gravarNaAreaDeTransferencia(textoLimpo, null, { preservarHistorico: true }).catch(() => { });
                    }
                }, 65);
            }

            return true;
        }

        /* Método: interceptar Clique Botao Copiar Nativo */
        async interceptarCliqueBotaoCopiarNativo(elAlvo, eventoMouse = null) {
            const btnCopiar = this.localizarBotaoCopiarNativo(elAlvo);
            if (!btnCopiar) return false;
            const dados = this.extrairDadosAlvoDeBotaoCopiarNativo(btnCopiar);
            if (!dados || !dados.texto) return false;
            const comShift = Boolean(eventoMouse && eventoMouse.shiftKey);
            const modoAcum = Boolean(eventoMouse && eventoMouse.ctrlKey && eventoMouse.altKey);
            return this.processarTextoCopiaNativaInterceptada(dados.texto, {
                range: dados.range || null,
                elementoFonte: dados.elementoFonte || btnCopiar,
                comShift,
                modoAcumulador: modoAcum
            });
        }
    }

    Object.freeze(CopiaCopiarNativo.prototype);
    return Object.freeze(CopiaCopiarNativo);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_copiar_nativo";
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
            origem: "src/mod-copia/copia-copiar-nativo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
