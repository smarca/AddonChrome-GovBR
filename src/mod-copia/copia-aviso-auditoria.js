/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-aviso-auditoria.js
- Hash: 84323ef2383121781a21b7e2463b718a
- Sign: 1b7d5db82185bcaa7bb8471829d910faa1971ea716a5162dc3c1b4d7368579c0
- ============================================================================ */

/*
 * MÓDULO: Cópia - Auditoria Forense de Trechos e Rolagem de Alertas
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-aviso-auditoria.js
 * - Classe Exportada: CopiaAvisoAuditoria (self.JusGovCopiaAvisoAuditoria) extends BaseModulo
 * - Métodos Públicos: auditarEAlerta, auditarTrechoSelecionado, atualizarPosicaoAlertaSobRolagem, registrarOuvinteScrollAlerta, removerOuvinteScrollAlerta, static instalarEm(proto)
 * - Regras / Seções: ENG-00, ARQ-10 (Seção 6.259), FEAT-169 (ADR-204), ROOT-22
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovCopiaAvisoAuditoria = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'BaseFallback'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const NULL_AVISO_AUDITORIA = Object.freeze({
        auditarEAlerta: () => ({ valido: true, msg: '' }),
        auditarTrechoSelecionado: () => null,
        atualizarPosicaoAlertaSobRolagem: () => undefined,
        registrarOuvinteScrollAlerta: () => undefined,
        removerOuvinteScrollAlerta: () => undefined
    });

    const escaparTextoHtml = (str) => (typeof self !== 'undefined' && self.JusGovConstantes && typeof self.JusGovConstantes.escaparTextoHtml === 'function')
        ? self.JusGovConstantes.escaparTextoHtml(str)
        : String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    class CopiaAvisoAuditoria extends Base {
        constructor() {
            super('CopiaAvisoAuditoria');
        }

        static get NULL_OBJECT() { return NULL_AVISO_AUDITORIA; }

        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(CopiaAvisoAuditoria.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(CopiaAvisoAuditoria.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        auditarEAlerta(texto, rangeDOM, opcoesExtras = {}) {
            if (!texto || typeof texto !== 'string') {
                return { valido: true, msg: '' };
            }
            let t = texto.trim();
            const textoRangeDOM = (rangeDOM && typeof rangeDOM.toString === 'function') ? rangeDOM.toString().trim() : '';
            let textoSobrescritoEfetivo = (opcoesExtras && (opcoesExtras.textoSobrescrito || opcoesExtras.textoExibicao))
                ? String(opcoesExtras.textoSobrescrito || opcoesExtras.textoExibicao).trim()
                : null;

            if (!textoSobrescritoEfetivo && textoRangeDOM && textoRangeDOM !== t) {
                const digitosT = t.replace(/\D/g, '');
                const digitosRange = textoRangeDOM.replace(/\D/g, '');
                if (digitosT.length > 0 && digitosT === digitosRange) {
                    textoSobrescritoEfetivo = t;
                    t = textoRangeDOM;
                }
            }

            let resultado = { valido: true, msg: '' };
            const rxAud = (typeof window !== 'undefined' && window.JusGovConstantes && window.JusGovConstantes.REGEX_AUDITORIA) || {};

            const matchDataHora = rxAud.DATA_NUMERICA_COM_HORARIO_AUDITORIA ? t.match(rxAud.DATA_NUMERICA_COM_HORARIO_AUDITORIA) : null;
            const matchDataIso = (!matchDataHora && rxAud.DATA_ISOLADA) ? t.match(rxAud.DATA_ISOLADA) : null;
            const matchDataExt = (!matchDataHora && !matchDataIso && rxAud.DATA_EXTENSO_OU_ABREV) ? t.match(rxAud.DATA_EXTENSO_OU_ABREV) : null;
            const matchDataIsoAno = (!matchDataHora && !matchDataIso && !matchDataExt)
                ? t.match(/^(?:data\s*[:\-]?\s*)?(\d{4}[\/.\-]\d{1,2}[\/.\-]\d{1,2}(?:[\sT]\d{1,2}:\d{2}(?::\d{2})?)?)$/i)
                : null;
            const matchHorarioIso = (!matchDataHora && !matchDataIso && !matchDataExt && !matchDataIsoAno && rxAud.HORARIO_ISOLADO) ? t.match(rxAud.HORARIO_ISOLADO) : null;
            const matchInssEsp = rxAud.BENEFICIO_INSS_COM_ESPECIE ? t.match(rxAud.BENEFICIO_INSS_COM_ESPECIE) : null;
            const matchInssIso = (!matchInssEsp && rxAud.BENEFICIO_INSS_ISOLADO) ? t.match(rxAud.BENEFICIO_INSS_ISOLADO) : null;
            const matchCpfIso = rxAud.CPF_ISOLADO ? t.match(rxAud.CPF_ISOLADO) : null;
            const matchCnpjIso = rxAud.CNPJ_ISOLADO ? t.match(rxAud.CNPJ_ISOLADO) : null;
            const matchCnjIso = rxAud.CNJ_ISOLADO ? t.match(rxAud.CNJ_ISOLADO) : null;
            const matchPisIso = rxAud.PIS_ISOLADO ? t.match(rxAud.PIS_ISOLADO) : null;

            if (matchDataHora) {
                const resData = this.validarData(matchDataHora[1]);
                if (!resData.valido) {
                    resultado = resData;
                } else {
                    const resHora = this.validarHorario(matchDataHora[2]);
                    if (!resHora.valido) {
                        resultado = resHora;
                    } else {
                        const ehFimDeSemana = Boolean(resData.ehFimDeSemana);
                        const ehFeriado = Boolean(resData.ehFeriado);
                        const diaSemana = resData.diaSemana || '';
                        const sufixoFuturo = (resData && resData.ehDataFutura) ? ' - Data Futura' : '';
                        const subDataHora = `${resData.subtitulo || (diaSemana + (ehFeriado ? ` (Feriado${sufixoFuturo})` : (ehFimDeSemana ? ` (Final de Semana${sufixoFuturo})` : ` (Dia Útil${sufixoFuturo})`)))} • Horário: ${matchDataHora[2]}h`;
                        resultado = this.verificadores && typeof this.verificadores.formatarRespostaWiki === 'function'
                            ? this.verificadores.formatarRespostaWiki(
                                'Data e Horário',
                                '',
                                `${(resData && resData.dado) ? resData.dado : ((resData && resData.valor) ? resData.valor : matchDataHora[1])} ${matchDataHora[2]}`,
                                subDataHora,
                                {
                                    ...((resData && resData.detalhes) || {}),
                                    horario: matchDataHora[2],
                                    ehFimDeSemana: ehFimDeSemana,
                                    ehFeriado: ehFeriado,
                                    feriadoInfo: (resData && resData.feriadoInfo) || null,
                                    diaSemana: diaSemana,
                                    ehDataFutura: Boolean(resData && resData.ehDataFutura)
                                }
                            )
                            : { valido: true, categoria: 'Data e Horário', ehFeriado, msg: subDataHora };
                    }
                }
            } else if (matchDataIso) {
                resultado = this.validarData(matchDataIso[1]);
            } else if (matchDataExt) {
                resultado = this.validarData(t);
            } else if (matchDataIsoAno) {
                resultado = this.validarData(matchDataIsoAno[1]);
            } else if (matchHorarioIso) {
                resultado = this.validarHorario(matchHorarioIso[1]);
            } else if (matchInssEsp) {
                resultado = this.validarNumeroBeneficioINSS(matchInssEsp[2], matchInssEsp[1]);
            } else if (matchInssIso) {
                resultado = this.validarNumeroBeneficioINSS(matchInssIso[1] || matchInssIso[2], null);
            } else if (matchCpfIso) {
                resultado = this.validarCPF(matchCpfIso[1]);
            } else if (matchCnpjIso) {
                resultado = this.validarCNPJ(matchCnpjIso[1]);
            } else if (matchCnjIso) {
                resultado = this.validarCNJ(matchCnjIso[1]);
            } else if (matchPisIso) {
                resultado = this.validarPIS(matchPisIso[1] || matchPisIso[2]);
            } else if (rxAud.BOLETO_ARRECADACAO_ISOLADO && rxAud.BOLETO_ARRECADACAO_ISOLADO.test(t)) {
                resultado = this.validarLinhaArrecadacaoTributos(t);
            } else if (rxAud.BOLETO_BANCARIO_ISOLADO && rxAud.BOLETO_BANCARIO_ISOLADO.test(t)) {
                resultado = this.validarBoletoBancario(t);
            } else {
                const digitosPuros = t.replace(/\D/g, '');
                if (digitosPuros.length === 48 && digitosPuros[0] === '8') {
                    resultado = this.validarLinhaArrecadacaoTributos(t);
                } else if (digitosPuros.length === 47 && (digitosPuros[3] === '9' || t.includes('.'))) {
                    resultado = this.validarBoletoBancario(t);
                }

                if (resultado.valido && !resultado.ehWiki) {
                    let especiePrefixo = null;
                    if (rangeDOM && rangeDOM.startContainer && rangeDOM.startContainer.nodeType === 3) {
                        const textoNo = rangeDOM.startContainer.textContent || '';
                        const offset = rangeDOM.startOffset;
                        const trechoAntes = textoNo.substring(Math.max(0, offset - 5), offset);
                        const mEsp = trechoAntes.match(/(\d{2})\/$/);
                        if (mEsp) especiePrefixo = mEsp[1];
                    }
                    if ((especiePrefixo && digitosPuros.length === 10) || (/^\d{3}\.\d{3}\.\d{3}-\d$/.test(t))) {
                        resultado = this.validarNumeroBeneficioINSS(t, especiePrefixo);
                    }
                }

                if (resultado.valido && !resultado.ehWiki) {
                    const resGenerico = this.validarNumeroGenericoFallback(t);
                    if (resGenerico && resGenerico.ehGenericoCinza) {
                        resultado = resGenerico;
                    }
                }
            }

            if (textoSobrescritoEfetivo && textoSobrescritoEfetivo.length > 0 && (resultado.ehWiki || !resultado.valido)) {
                const dadoOriginal = resultado.dado || t;
                resultado.dado = textoSobrescritoEfetivo;
                if (typeof resultado.html === 'string') {
                    resultado.html = resultado.html.replace(
                        /<u style="text-decoration:underline;font-weight:(400|700);">[^<]*<\/u>/i,
                        (_, peso) => `<u style="text-decoration:underline;font-weight:${peso};">${escaparTextoHtml(textoSobrescritoEfetivo)}</u>`
                    );
                }
                if (typeof resultado.msg === 'string' && dadoOriginal) {
                    resultado.msg = resultado.msg.replace(dadoOriginal, textoSobrescritoEfetivo);
                }
                if (resultado.detalhes && typeof resultado.detalhes === 'object') {
                    resultado.detalhes.digitos = textoSobrescritoEfetivo;
                }
            }

            if (this.tempoConferenciaDocumentosMs !== 0) {
                if (!resultado.valido && rangeDOM) {
                    this.projetarAlertaVisual(rangeDOM, resultado, true);
                } else if (resultado.ehWiki && rangeDOM && this.modoExibicaoValidacao !== 'apenas_erros') {
                    this.projetarAlertaVisual(rangeDOM, resultado, false);
                }
            }

            return resultado;
        }

        auditarTrechoSelecionado(texto) {
            const res = this.auditarEAlerta(texto, null);
            return (res && !res.valido) ? res : null;
        }

        atualizarPosicaoAlertaSobRolagem() {
            if (!this.avisoVisivel || !this.rangeAtivoAlerta || !this.elementoCartaoAviso || this.elementoCartaoAviso.style.display === 'none') {
                return;
            }
            const range = this.rangeAtivoAlerta;
            let rect = null;
            try {
                rect = range.getBoundingClientRect();
                if (!rect || (rect.width === 0 && rect.height === 0)) {
                    const rectsLista = typeof range.getClientRects === 'function' ? range.getClientRects() : null;
                    if (rectsLista && rectsLista.length > 0) rect = rectsLista[0];
                }
            } catch (_) { }
            if (!rect || (rect.width === 0 && rect.height === 0)) return;

            const ctxUi = this._p_obterContextoRaizUi();
            const winUi = ctxUi.winUi || window;
            const docUi = ctxUi.docUi || document;
            const ox = ctxUi.offsetX;
            const oy = ctxUi.offsetY;

            const FOLGA_CONTORNO_FLASH = 1;
            let boxTop = rect.top + oy;
            let boxBottom = rect.bottom + oy;
            let boxLeft = rect.left + ox;
            let refLeftFirst = rect.left + ox;

            try {
                const clientRects = typeof range.getClientRects === 'function' ? range.getClientRects() : null;
                if (clientRects && clientRects.length > 0) {
                    let minT = Infinity, maxB = -Infinity, minL = Infinity;
                    for (let i = 0; i < clientRects.length; i++) {
                        const r = clientRects[i];
                        if (!r || (r.width < 0.5 && r.height < 0.5)) continue;
                        if (r.top < minT) { minT = r.top; refLeftFirst = r.left + ox; }
                        if (r.bottom > maxB) maxB = r.bottom;
                        if (r.left < minL) minL = r.left;
                    }
                    if (Number.isFinite(minT) && Number.isFinite(maxB)) {
                        boxTop = minT + oy; boxBottom = maxB + oy; boxLeft = minL + ox;
                    }
                }
            } catch (_) { }

            if (this.destacarSelecaoAmarelaAtiva && this.elementoDestaqueAmarelo) {
                this.elementoDestaqueAmarelo.style.top = `${rect.top + oy - 1}px`;
                this.elementoDestaqueAmarelo.style.left = `${rect.left + ox - 1}px`;
                this.elementoDestaqueAmarelo.style.width = `${rect.width + 2}px`;
                this.elementoDestaqueAmarelo.style.height = `${rect.height + 2}px`;
            }

            const rectCartaoMedido = this.elementoCartaoAviso.getBoundingClientRect();
            const larguraCartao = (rectCartaoMedido && rectCartaoMedido.width > 0) ? Math.ceil(rectCartaoMedido.width) : 230;
            const alturaFinalCartao = (rectCartaoMedido && rectCartaoMedido.height > 0) ? Math.ceil(rectCartaoMedido.height) : 46;

            const vw = Math.max(winUi.innerWidth || 0, docUi.documentElement ? docUi.documentElement.clientWidth : 0, 320);
            const vh = Math.max(winUi.innerHeight || 0, docUi.documentElement ? docUi.documentElement.clientHeight : 0, 240);
            const MARGEM_JANELA = 8;
            const DISTANCIA_SEGURANCA_ABAIXO = 4;
            const DISTANCIA_SEGURANCA_SUPERIOR = 2;

            const refLeft = Number.isFinite(refLeftFirst) ? refLeftFirst : (Number.isFinite(boxLeft) ? boxLeft : MARGEM_JANELA);
            const leftPos = Math.max(MARGEM_JANELA, Math.min(refLeft, vw - larguraCartao - MARGEM_JANELA));

            const limiteSuperiorProibido = boxTop - FOLGA_CONTORNO_FLASH;
            const limiteInferiorProibido = boxBottom + FOLGA_CONTORNO_FLASH;
            const candidatoAbaixo = limiteInferiorProibido + DISTANCIA_SEGURANCA_ABAIXO;
            const candidatoAcima = limiteSuperiorProibido - alturaFinalCartao - DISTANCIA_SEGURANCA_SUPERIOR;

            const preferenciaPosicao = this.posicaoAvisosValidacao || 'abaixo';
            let topPos = (preferenciaPosicao === 'acima') ? candidatoAcima : candidatoAbaixo;
            if (preferenciaPosicao === 'abaixo' && (candidatoAbaixo + alturaFinalCartao > vh - MARGEM_JANELA) && (candidatoAcima >= MARGEM_JANELA)) {
                topPos = candidatoAcima;
            } else if (preferenciaPosicao === 'acima' && (candidatoAcima < MARGEM_JANELA) && (candidatoAbaixo + alturaFinalCartao <= vh - MARGEM_JANELA)) {
                topPos = candidatoAbaixo;
            }

            this.elementoCartaoAviso.style.left = `${Math.round(leftPos)}px`;
            this.elementoCartaoAviso.style.top = `${Math.round(topPos)}px`;
        }

        registrarOuvinteScrollAlerta() {
            this.removerOuvinteScrollAlerta();
            const ctxUi = this._p_obterContextoRaizUi();
            const winUi = ctxUi.winUi || window;
            const docUi = ctxUi.docUi || document;
            let rafAlertaScroll = 0;
            const aoRolarOuRedimensionar = () => {
                if (typeof requestAnimationFrame === 'function') {
                    if (rafAlertaScroll) return;
                    rafAlertaScroll = requestAnimationFrame(() => {
                        rafAlertaScroll = 0;
                        this.atualizarPosicaoAlertaSobRolagem();
                    });
                } else {
                    this.atualizarPosicaoAlertaSobRolagem();
                }
            };
            const opts = { capture: true, passive: true };
            document.addEventListener('scroll', aoRolarOuRedimensionar, opts);
            window.addEventListener('resize', aoRolarOuRedimensionar, opts);
            if (docUi !== document) docUi.addEventListener('scroll', aoRolarOuRedimensionar, opts);
            if (winUi !== window) winUi.addEventListener('resize', aoRolarOuRedimensionar, opts);
            this.limparOuvinteScrollAlerta = () => {
                if (rafAlertaScroll && typeof cancelAnimationFrame === 'function') {
                    cancelAnimationFrame(rafAlertaScroll);
                    rafAlertaScroll = 0;
                }
                document.removeEventListener('scroll', aoRolarOuRedimensionar, opts);
                window.removeEventListener('resize', aoRolarOuRedimensionar, opts);
                if (docUi !== document) docUi.removeEventListener('scroll', aoRolarOuRedimensionar, opts);
                if (winUi !== window) winUi.removeEventListener('resize', aoRolarOuRedimensionar, opts);
                this.limparOuvinteScrollAlerta = null;
            };
        }

        removerOuvinteScrollAlerta() {
            if (typeof this.limparOuvinteScrollAlerta === 'function') {
                this.limparOuvinteScrollAlerta();
            }
        }
    }

    Object.freeze(CopiaAvisoAuditoria.prototype);
    return Object.freeze(CopiaAvisoAuditoria);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_aviso_auditoria";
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
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), ehBugProprio: !(detalhes && detalhes.ehBugProprio === false), mensagem: msg, motivo: msg, eventHash, eventoUid }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload);
                    return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try { chrome.runtime.sendMessage(Object.assign({ acao: ehAbort ? 'AUTOMATE_HEALTH_ABORT_MODULO' : 'AUTOMATE_HEALTH_REPORTAR_MODULO' }, payload), () => { if (chrome.runtime) void chrome.runtime.lastError; }); } catch (_) { }
                }
                return { ok: true, eventoUid, eventHash, transporte: 'ipc_failback' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/mod-copia/copia-aviso-auditoria.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx)
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
