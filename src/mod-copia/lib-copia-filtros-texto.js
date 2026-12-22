/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/lib-copia-filtros-texto.js
- Hash: 09090fbd134800ae8fab9aad5c425461
- Sign: d5b3d59f30b531cda801e4a746b291f7304d52138ae8ded4553021e4cbcca896
- ============================================================================ */

/*
 * CLASSE: FiltrosTextoCopia
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/lib-copia-filtros-texto.js
 * - Classe Exportada: FiltrosTextoCopia (window.JusGovFiltrosTextoCopia)
 * - Métodos Públicos: aplicarPreHigienizacaoTexto(t), aplicarFiltro1DadosLixo(t), unificarLinhasComEspacamentoAntiTruncamento(t), aplicarFiltro3InformacoesELinhas(t), aplicarPosLimpezaDefensiva(t), higienizarTextoParaCopia(t)
 * - Dependências Injetadas: window.JusGovConstantes (EXPRESSOES_REGULARES)
 * - Regras / Seções: ENG-02 (lib-<módulo>-*), ARQ-09 / FEAT-73 (Estágio Prévio Nível -1 e Pós-Checagem Defensiva +99), Seção 6.3 (anti-truncamento)
 *
 * FINALIDADE:
 * Biblioteca interna exclusiva do módulo de Cópia responsável pela higienização
 * textual de entrada (Nível -1) e defesa final (Pós +99): remoção de lixo de PDF,
 * caracteres invisíveis zero-width, espaços não quebráveis (NBSP), supressão de
 * linhas duplas/em branco excessivas, anti-truncamento entre blocos inline e
 * conversão de cabeçalhos de páginas do PJe.
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovFiltrosTextoCopia) {
        return;
    }

    /* SC-01: Regexes pre-compiladas com espaco estritamente horizontal (nunca engole quebras de linha nem corrompe listas "10, 20") */
    const _SP_H = '[\t \u00A0\u2000-\u200A\u202F\u205F\u3000]*';
    const _SP_H1 = '[\t \u00A0\u2000-\u200A\u202F\u205F\u3000]+';
    const _RX_CNJ_SP = new RegExp(`(\\d{1,7})${_SP_H}[-\\u2010-\\u2015\\u2212]${_SP_H}(\\d{2})${_SP_H}\\.${_SP_H}(\\d{4})${_SP_H}\\.${_SP_H}(\\d)${_SP_H}\\.${_SP_H}(\\d{2})${_SP_H}\\.${_SP_H}(\\d{4})`, 'g');
    const _RX_SEI_SP = new RegExp(`(\\d{5})${_SP_H}\\.${_SP_H}(\\d{6})${_SP_H}\\/${_SP_H}(\\d{4})${_SP_H}[-\\u2010-\\u2015\\u2212]${_SP_H}(\\d{2})`, 'g');
    const _RX_CNPJ_SP = new RegExp(`([A-Z0-9]{2,3})${_SP_H}\\.${_SP_H}([A-Z0-9]{3})${_SP_H}\\.${_SP_H}([A-Z0-9]{3})${_SP_H}\\/${_SP_H}([A-Z0-9]{4})${_SP_H}[-\\u2010-\\u2015\\u2212]${_SP_H}(\\d{2})`, 'gi');
    const _RX_CPF_SP = new RegExp(`(?<!\\d)(\\d{3})${_SP_H}\\.${_SP_H}(\\d{3})${_SP_H}\\.${_SP_H}(\\d{3})${_SP_H}[-\\u2010-\\u2015\\u2212]${_SP_H}(\\d{2})(?!\\d)`, 'g');
    const _RX_PIS_SP = new RegExp(`(?<!\\d)(\\d{3})${_SP_H}\\.${_SP_H}(\\d{5})${_SP_H}\\.${_SP_H}(\\d{2})${_SP_H}[-\\u2010-\\u2015\\u2212]${_SP_H}(\\d)(?!\\d)`, 'g');
    const _RX_DATA_SP = new RegExp(`(?<!\\d)(\\d{1,2})${_SP_H}([\\/.\\-])${_SP_H}(\\d{1,2})${_SP_H}\\2${_SP_H}(\\d{2,4})(?!\\d)`, 'g');
    const _RX_HORA_SP_ANTES = new RegExp(`(?<!\\d)([01]?\\d|2[0-3])${_SP_H1}:${_SP_H}([0-5]\\d)(?:${_SP_H}:${_SP_H}([0-5]\\d))?(?!\\d)`, 'g');
    const _RX_HORA_3PARTES_SP = new RegExp(`(?<!\\d)([01]?\\d|2[0-3])${_SP_H}:${_SP_H}([0-5]\\d)${_SP_H}:${_SP_H}([0-5]\\d)(?!\\d)`, 'g');
    const _RX_CEP_PT_SP = new RegExp(`(?<!\\d)(\\d{2})${_SP_H}\\.${_SP_H}(\\d{3})${_SP_H}-${_SP_H}(\\d{3})(?!\\d)`, 'g');
    const _RX_CEP_EXATO_SP = new RegExp(`^(?:(\\d{5})${_SP_H}-${_SP_H}(\\d{3}))$`, 'g');
    const _RX_MILHAR_SP = new RegExp(`(?<!\\d)(\\d{1,3})${_SP_H}\\.${_SP_H}(\\d{3})(?=(?:${_SP_H}\\.${_SP_H}\\d{3})*(?:${_SP_H},${_SP_H}\\d{1,4})?(?!\\d))`, 'g');
    const _RX_DEC_SP_ANTES = new RegExp(`(\\d)${_SP_H1},${_SP_H}(\\d{2})(?!\\d)`, 'g');
    const _RX_DEC_MILHAR_SP = new RegExp(`(\\d\\.\\d{3}),${_SP_H1}(\\d{2})(?!\\d)`, 'g');
    const _RX_DEC_MOEDA_SP = new RegExp(`((?:R\\$|US\\$|€)\\s*\\d+),${_SP_H1}(\\d{2})(?!\\d)`, 'g');
    const _RX_MOEDA_SP = new RegExp(`(R\\$|US\\$|€)${_SP_H}(\\d)`, 'g');

    class FiltrosTextoCopia {
        constructor(opcoes = {}) {
            this.converterCabecalhoPjeAtivo = (typeof opcoes.converterCabecalhoPjeAtivo === 'boolean')
                ? opcoes.converterCabecalhoPjeAtivo
                : true;
        }

        /**
         * NÍVEL -1 / FILTRO 1 (Pré-Higienização):
         * Limpa caracteres invisíveis de PDF (zero-width, BOM interno, soft-hyphen, controle)
         * e normaliza espaços não quebráveis antes de qualquer processamento semântico ou HTML.
         */
        aplicarFiltro1DadosLixo(textoBruto) {
            if (!textoBruto || typeof textoBruto !== 'string') return '';
            const cExt = (typeof window !== 'undefined' && window.JusGovConstantes) ? window.JusGovConstantes : {};
            const rxLixo = (cExt.EXPRESSOES_REGULARES && cExt.EXPRESSOES_REGULARES.CARACTERES_LIXO_PDF)
                ? cExt.EXPRESSOES_REGULARES.CARACTERES_LIXO_PDF
                : /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD\u034F\u061C\u180E\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;
            return textoBruto
                .replace(rxLixo, '')
                .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD\u034F\u061C\u180E]/g, '')
                .replace(/\u00A0/g, ' ')
                .replace(/&nbsp;/gi, ' ');
        }

        /**
         * Alias explícito para a camada de pré-higienização estrutural (Nível -1).
         */
        aplicarPreHigienizacaoTexto(textoBruto) {
            return this.aplicarFiltro1DadosLixo(textoBruto);
        }

        /**
         * DIRETRIZ SEÇÃO 6.3: Supressão de quebras de linha em linha única com espaçamento obrigatório anti-truncamento.
         * Garante que a unificação de quebras (\r\n, \r, \n) sempre insira espaço simples entre blocos,
         * impedindo fusão acidental (ex.: "FEDERAL" + "CÍVEL" -> "FEDERAL CÍVEL").
         */
        unificarLinhasComEspacamentoAntiTruncamento(texto) {
            if (!texto || typeof texto !== 'string') return '';
            return texto
                .replace(/[\r\n\t\f\v]+/g, ' ')
                .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]+/gu, ' ')
                .replace(/ {2,}/g, ' ')
                .trim();
        }

        /**
         * FILTRO 3: Normalização de linhas, eliminação de linhas duplas/vazias e cabeçalhos PJe.
         * Converte blocos únicos de cabeçalho PJe em "id X, pg. Y" e limpa pontuação final isolada.
         */
        aplicarFiltro3InformacoesELinhas(textoBruto) {
            if (!textoBruto || typeof textoBruto !== 'string') return '';
            const cExt = (typeof window !== 'undefined' && window.JusGovConstantes) ? window.JusGovConstantes : {};
            const rx = cExt.EXPRESSOES_REGULARES || {};

            const normalizado = textoBruto
                .replace(/\r\n/g, '\n')
                .replace(/\r/g, '\n');

            const linhasBrutas = normalizado.split('\n');
            const linhasUteis = [];

            for (let i = 0; i < linhasBrutas.length; i++) {
                const linha = linhasBrutas[i]
                    .replace(/^[ \t]+|[ \t]+$/g, '')
                    .replace(/[ \t]{2,}/g, ' ');

                if (linha.length > 0) {
                    linhasUteis.push(linha);
                }
            }

            let resultado = linhasUteis.join('\n');

            if (linhasUteis.length === 1) {
                if (this.converterCabecalhoPjeAtivo && rx.CABECALHO_ID_PJE) {
                    const matchCabecalhoPje = resultado.match(rx.CABECALHO_ID_PJE);
                    if (matchCabecalhoPje) {
                        const idDoc = matchCabecalhoPje[1];
                        const pgDoc = matchCabecalhoPje[2];
                        return pgDoc ? `id ${idDoc}, pg. ${pgDoc}` : `id ${idDoc}`;
                    }
                }

                // Pontuação final (. ; , ! ?) preservada integralmente na cópia.
            }

            return this.aplicarPosLimpezaDefensiva(resultado);
        }

        /**
         * PÓS-CHECAGEM DEFENSIVA (+99):
         * Varredura final por cautela sobre espaços múltiplos, invisíveis remanescentes e bordas.
         */
        /**
         * BUG-134 (Seção 6.310): Remove espaços em branco e caracteres ocultos dentro de
         * numerações estruturadas (CNJ, SEI, CPF, CNPJ, PIS/NIT, CEP, datas e horários),
         * ex.: "1001066 - 44.2026.4.01.4002" -> "1001066-44.2026.4.01.4002".
         */
        sanitizarNumeracoesEstruturadas(texto) {
            if (!texto || typeof texto !== 'string') return '';
            let res = texto.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD\u034F\u061C\u180E\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
            /* Processo Judicial CNJ (NNNNNNN - DD . AAAA . J . TR . OOOO) */
            res = res.replace(_RX_CNJ_SP, '$1-$2.$3.$4.$5.$6');
            /* Processo Administrativo SEI (NNNNN . NNNNNN / AAAA - DD) */
            res = res.replace(_RX_SEI_SP, '$1.$2/$3-$4');
            /* CNPJ numérico/alfanumérico (AA . AAA . AAA / AAAA - DD) */
            res = res.replace(_RX_CNPJ_SP, '$1.$2.$3/$4-$5');
            /* CPF (NNN . NNN . NNN - NN) */
            res = res.replace(_RX_CPF_SP, '$1.$2.$3-$4');
            /* PIS / PASEP / NIT (NNN . NNNNN . NN - N) */
            res = res.replace(_RX_PIS_SP, '$1.$2.$3-$4');
            /* Datas numéricas com espaços horizontais em torno de '/', '.' ou '-' (ex.: 26 / 11 / 2026) */
            res = res.replace(_RX_DATA_SP, '$1$2$3$2$4');
            /* SC-01: Horários com espaços em PDF ("14 : 30", "14: 30: 00") sem corromper "Item 1: 20" */
            res = res.replace(_RX_HORA_SP_ANTES, (m, h, min, seg) => (seg !== undefined ? `${h}:${min}:${seg}` : `${h}:${min}`));
            res = res.replace(_RX_HORA_3PARTES_SP, '$1:$2:$3');
            /* CEP (NN.NNN - NNN ou NNNNN - NNN) */
            res = res.replace(_RX_CEP_PT_SP, '$1.$2-$3');
            res = res.replace(_RX_CEP_EXATO_SP, '$1-$2');
            /* UX-40 / SC-01: Valores monetários com espaços ("8 . 788, 79", "R$ 10, 50", "10 , 50") sem corromper listas ("fls. 10, 20 e 30") */
            let prevVal = '';
            let guardMilhar = 0;
            while (prevVal !== res && guardMilhar++ < 8) {
                prevVal = res;
                res = res.replace(_RX_MILHAR_SP, '$1.$2');
            }
            res = res.replace(_RX_DEC_SP_ANTES, '$1,$2');
            res = res.replace(_RX_DEC_MILHAR_SP, '$1,$2');
            res = res.replace(_RX_DEC_MOEDA_SP, '$1,$2');
            res = res.replace(_RX_MOEDA_SP, '$1 $2');
            return res;
        }

        aplicarPosLimpezaDefensiva(texto) {
            if (!texto || typeof texto !== 'string') return '';
            return this.sanitizarNumeracoesEstruturadas(texto)
                .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g, '')
                .replace(/[ ]{2,}/g, ' ')
                .trim();
        }

        /**
         * Pipeline completo (Nível -1 -> Normalização de Linhas Duplas -> Pós-Cautela +99).
         */
        higienizarTextoParaCopia(textoBruto) {
            if (!textoBruto || typeof textoBruto !== 'string') return '';
            const preLimpo = this.aplicarPreHigienizacaoTexto(textoBruto);
            /* SC-01: aplicarFiltro3InformacoesELinhas ja executa aplicarPosLimpezaDefensiva internamente */
            return this.aplicarFiltro3InformacoesELinhas(preLimpo);
        }
    }

    Object.freeze(FiltrosTextoCopia.prototype);
    window.JusGovFiltrosTextoCopia = Object.freeze(FiltrosTextoCopia);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_copia_filtros_texto";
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
            origem: "src/mod-copia/lib-copia-filtros-texto.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
