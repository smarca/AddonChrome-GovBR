/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-filtros.js
- Hash: e8fd4311021c76eb30378684bdcde495
- Sign: ddb44f8ceaf0cd959fe3ede499ad13531597bd7c727724cfaa57890e273f52b0
- ============================================================================ */

/*
 * CLASSE: FiltrosHtml
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-filtros.js
 * - Classe Exportada: FiltrosHtml (window.JusGovFiltrosHtml)
 * - Métodos Públicos: aplicarFiltro1DadosLixo(t), unificarLinhasComEspacamentoAntiTruncamento(t), aplicarFiltro3InformacoesELinhas(t), higienizarTextoParaCopia(t), extrairTextoPuroSanitizado(origem), aplicarFiltroHtmlPorNivel(origem, nivel), envolverHtmlComResetDeCursorParaWord(html), gerarMapaFormatosClipboard(...)
 * - Dependências Injetadas: FiltrosTextoCopia (src/mod-copia/lib-copia-filtros-texto.js), FiltrosHtmlProgressivos (src/mod-copia/copia-filtros-html.js)
 * - Regras / Seções: Regra 2.13 (Filtros HTML 5 Níveis), ARQ-09 / FEAT-73, ENG-01 (Composição + Null Object)
 *
 * FINALIDADE:
 * Fachada orquestradora unificada de filtros que compõe:
 * 1. FiltrosTextoCopia (`lib-copia-filtros-texto.js`): Pré-higienização Nível -1,
 *    remoção de linhas duplas/lixo/zero-width e pós-checagem defensiva (+99).
 * 2. FiltrosHtmlProgressivos (`copia-filtros-html.js`): Arquitetura Progressiva
 *    em 5 Níveis Estritos + sanitização DOMParser + Multi-MIME.
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovFiltrosHtml) {
        return;
    }

    const NULL_TEXTO = Object.freeze({
        converterCabecalhoPjeAtivo: true,
        /* Método: aplicar Pre Higienizacao Texto */
        aplicarPreHigienizacaoTexto(t) { return String(t || ''); },
        /* Método: aplicar Filtro1 Dados Lixo */
        aplicarFiltro1DadosLixo(t) { return String(t || ''); },
        /* Método: unificar Linhas Com Espacamento Anti Truncamento */
        unificarLinhasComEspacamentoAntiTruncamento(t) { return String(t || '').trim(); },
        /* Método: aplicar Filtro3 Informacoes ELinhas */
        aplicarFiltro3InformacoesELinhas(t) { return String(t || '').trim(); },
        /* Método: aplicar Pos Limpeza Defensiva */
        aplicarPosLimpezaDefensiva(t) { return String(t || '').trim(); },
        /* Método: higienizar Texto Para Copia */
        higienizarTextoParaCopia(t) { return String(t || '').trim(); }
    });

    const NULL_HTML = Object.freeze({
        separadorTabela: ';',
        /* Método: definir Separador Tabela */
        definirSeparadorTabela() { },
        /* Método: definir Padrao Fonte Copia */
        definirPadraoFonteCopia() { },
        /* Método: gerar Html Texto Puro Com Fonte Padrao */
        gerarHtmlTextoPuroComFontePadrao() { return ''; },
        /* Método: obter Separador Tabela */
        obterSeparadorTabela() { return ';'; },
        /* Método: escapar Texto Html Basico */
        escaparTextoHtmlBasico(s) { return String(s || ''); },
        /* Método: obter Ancestral Bloco Linha Formatacao */
        obterAncestralBlocoLinhaFormatacao(el) { return el; },
        extrairFormatosBasicosDoElementoVivo() { return { b: false, i: false, u: false, s: false, sup: false, sub: false }; },
        construirHtmlFormatacaoBasica() { return ''; },
        extrairTextoPuroSanitizado(origem) { return typeof origem === 'string' ? origem : ''; },
        limparPropriedadesWordEMso(h) { return String(h || ''); },
        podarTagsVaziasRecursivo() { },
        sanitizarEstilosCssSempreSemFonte(s) { return String(s || ''); },
        preSanitizarDomBase() { return typeof document !== 'undefined' ? document.createElement('div') : null; },
        construirHtmlNivel1Basico() { return ''; },
        construirHtmlNivel2Intermediario() { return ''; },
        construirHtmlNivel3Avancado() { return ''; },
        construirHtmlNivel4Estendido() { return ''; },
        normalizarNivelFiltro() { return 'basico'; },
        converterNivelFiltroParaIndice() { return 1; },
        converterIndiceParaNivelFiltro() { return 'basico'; },
        aplicarFiltroHtmlPorNivel() { return ''; },
        envolverHtmlComResetDeCursorParaWord(c) { return String(c || ''); },
        _parsearHtmlSeguro() { return null; },
        extrairListaUrlsDeOrigem() { return ''; },
        detectarFormatoEstruturado() { return null; },
        converterHtmlParaMarkdown(h, f) { return String(f || '').trim(); },
        converterHtmlParaRtf(h, f) { return String(f || ''); },
        extrairImagensDeRangeParaClipboard() { return { svgMarkup: '', dataUrlPng: '', dataUrlJpeg: '' }; },
        gerarMapaFormatosClipboard(o, n, opts) {
            const fb = (opts && opts.textoFallback) ? opts.textoFallback : '';
            return { nivelNorm: 'basico', nivelIdx: 1, textoPlano: fb, htmlClipboard: '', uriList: '', estruturado: null, markdown: '', rtf: '', imagens: { svgMarkup: '', dataUrlPng: '', dataUrlJpeg: '' } };
        }
    });

    class FiltrosHtml {
        #texto;
        #html;

        constructor(opcoes = {}) {
            this.#texto = opcoes.filtrosTexto ||
                (typeof window !== 'undefined' && window.JusGovFiltrosTextoCopia ? new window.JusGovFiltrosTextoCopia() : NULL_TEXTO);
            this.#html = opcoes.filtrosHtml ||
                (typeof window !== 'undefined' && window.JusGovFiltrosHtmlProgressivos
                    ? new window.JusGovFiltrosHtmlProgressivos({ filtrosTexto: this.#texto })
                    : NULL_HTML);
        }

        get filtrosTexto() { return this.#texto; }
        get filtrosHtml() { return this.#html; }
        get converterCabecalhoPjeAtivo() { return Boolean(this.#texto.converterCabecalhoPjeAtivo); }
        set converterCabecalhoPjeAtivo(valor) {
            if (this.#texto !== NULL_TEXTO) this.#texto.converterCabecalhoPjeAtivo = Boolean(valor);
        }
        get separadorTabela() { return this.#html.separadorTabela; }
        set separadorTabela(valor) {
            if (this.#html !== NULL_HTML) this.#html.separadorTabela = valor;
        }

        definirSeparadorTabela(sep) { return this.#html.definirSeparadorTabela(sep); }
        definirPadraoFonteCopia(cfg) { return (typeof this.#html.definirPadraoFonteCopia === 'function') ? this.#html.definirPadraoFonteCopia(cfg) : undefined; }
        gerarHtmlTextoPuroComFontePadrao(txt) { return (typeof this.#html.gerarHtmlTextoPuroComFontePadrao === 'function') ? this.#html.gerarHtmlTextoPuroComFontePadrao(txt) : ''; }
        obterSeparadorTabela() { return this.#html.obterSeparadorTabela(); }

        aplicarPreHigienizacaoTexto(t) { return this.#texto.aplicarPreHigienizacaoTexto(t); }
        aplicarFiltro1DadosLixo(t) { return this.#texto.aplicarFiltro1DadosLixo(t); }
        unificarLinhasComEspacamentoAntiTruncamento(t) { return this.#texto.unificarLinhasComEspacamentoAntiTruncamento(t); }
        aplicarFiltro3InformacoesELinhas(t) { return this.#texto.aplicarFiltro3InformacoesELinhas(t); }
        aplicarPosLimpezaDefensiva(t) { return this.#texto.aplicarPosLimpezaDefensiva(t); }
        higienizarTextoParaCopia(t) { return this.#texto.higienizarTextoParaCopia(t); }

        escaparTextoHtmlBasico(s) { return this.#html.escaparTextoHtmlBasico(s); }
        obterAncestralBlocoLinhaFormatacao(el) { return this.#html.obterAncestralBlocoLinhaFormatacao(el); }
        extrairFormatosBasicosDoElementoVivo(el) { return this.#html.extrairFormatosBasicosDoElementoVivo(el); }
        construirHtmlFormatacaoBasica(r) { return this.#html.construirHtmlFormatacaoBasica(r); }
        extrairTextoPuroSanitizado(o) { return this.#html.extrairTextoPuroSanitizado(o); }
        limparPropriedadesWordEMso(h) { return this.#html.limparPropriedadesWordEMso(h); }
        podarTagsVaziasRecursivo(c) { return this.#html.podarTagsVaziasRecursivo(c); }
        sanitizarEstilosCssSempreSemFonte(s, n, t) { return this.#html.sanitizarEstilosCssSempreSemFonte(s, n, t); }
        preSanitizarDomBase(o) { return this.#html.preSanitizarDomBase(o); }
        construirHtmlNivel1Basico(o) { return this.#html.construirHtmlNivel1Basico(o); }
        construirHtmlNivel2Intermediario(o) { return this.#html.construirHtmlNivel2Intermediario(o); }
        construirHtmlNivel3Avancado(o) { return this.#html.construirHtmlNivel3Avancado(o); }
        construirHtmlNivel4Estendido(o) { return this.#html.construirHtmlNivel4Estendido(o); }
        normalizarNivelFiltro(n) { return this.#html.normalizarNivelFiltro(n); }
        converterNivelFiltroParaIndice(n) { return this.#html.converterNivelFiltroParaIndice(n); }
        converterIndiceParaNivelFiltro(i) { return this.#html.converterIndiceParaNivelFiltro(i); }
        aplicarFiltroHtmlPorNivel(o, n) { return this.#html.aplicarFiltroHtmlPorNivel(o, n); }
        envolverHtmlComResetDeCursorParaWord(c) { return this.#html.envolverHtmlComResetDeCursorParaWord(c); }
        _parsearHtmlSeguro(h) { return this.#html._parsearHtmlSeguro(h); }
        extrairListaUrlsDeOrigem(o, f) { return this.#html.extrairListaUrlsDeOrigem(o, f); }
        detectarFormatoEstruturado(t) { return this.#html.detectarFormatoEstruturado(t); }
        converterHtmlParaMarkdown(h, f) { return this.#html.converterHtmlParaMarkdown(h, f); }
        converterHtmlParaRtf(h, f) { return this.#html.converterHtmlParaRtf(h, f); }
        extrairImagensDeRangeParaClipboard(o) { return this.#html.extrairImagensDeRangeParaClipboard(o); }
        gerarMapaFormatosClipboard(o, n, opts) { return this.#html.gerarMapaFormatosClipboard(o, n, opts); }
    }

    Object.freeze(FiltrosHtml.prototype);
    window.JusGovFiltrosHtml = Object.freeze(FiltrosHtml);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_filtros";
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
            origem: "src/mod-copia/copia-filtros.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
