/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Produtividade e Pomodoro
- Origem: src/mod-produt/produt-resumo-ui.js
- Hash: 9c99c0d94179feffa35bac0e237d61ec
- Sign: e54b1c163fb27236fd52f2d9e00f77ad579e582670efac32242530184a214baf
- ============================================================================ */

/*
 * MÓDULO: Produtividade - Formatador de Texto e Renderizador DOM do Resumo
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-produt/produt-resumo-ui.js
 * - Classe Exportada: ProdutResumoUi (self.JusGovProdutResumoUi) extends BaseModulo
 * - Métodos Públicos: formatarResumoProdutividadeTexto(provedor, estado, config, agora, nuvemMeta),
 *   renderizarResumoProdutividadeDom(provedor, containerPrincipal, estado, config, agora, opcoes),
 *   static get NULL_OBJECT
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP, Null Object), ARQ-10 (Seção 6.281)
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO:
 * 1) FINALIDADE:
 *    Encapsula a formatação textual e a renderização DOM segura (zero innerHTML)
 *    do resumo de produtividade (Ligado, Tempo de Atividade, Pausas, Pomodoro com
 *    segmentos coloridos, banco de minutos `*` e alerta de múltiplos computadores),
 *    compartilhado entre Popup, Opções e Tooltip do ícone da extensão.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovProdutResumoUi = fabrica(raiz);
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

    const NULL_PRODUT_RESUMO_UI = Object.freeze({
        formatarResumoProdutividadeTexto: () => ({
            dataBR: '',
            horaInicio: '',
            linhaDataInicio: '',
            linhaTempos: '',
            linhaPomodoro: '',
            segmentosPomodoro: [],
            alertaMultiplosComputadores: '',
            tooltipTitle: ''
        }),
        renderizarResumoProdutividadeDom: () => null,
        inicializar: () => false,
        destruir: () => false
    });

    class ProdutResumoUi extends Base {
        static get NULL_OBJECT() {
            return NULL_PRODUT_RESUMO_UI;
        }

        constructor() {
            super('ProdutResumoUi');
        }

        /**
         * Formata os textos de resumo de produtividade para Popup, Opções e Tooltip.
         * @param {Object} provedor Instância de ModuloProdutividade (mesclarEstadoComNuvemMeta, formatarHoraHHMM, calcularResumoPomodoro)
         * @param {Object} [estado]
         * @param {Object} [config]
         * @param {number} [agora]
         * @param {Object|null} [nuvemMeta]
         * @returns {{ dataBR: string, horaInicio: string, linhaDataInicio: string, linhaTempos: string, linhaPomodoro: string, segmentosPomodoro: Array<{texto: string, destaque: string, semSeparadorApos?: boolean}>, alertaMultiplosComputadores: string, tooltipTitle: string }}
         */
        formatarResumoProdutividadeTexto(provedor, estado = {}, config = {}, agora = Date.now(), nuvemMeta = null) {
            if (!provedor || typeof provedor.mesclarEstadoComNuvemMeta !== 'function') {
                return NULL_PRODUT_RESUMO_UI.formatarResumoProdutividadeTexto();
            }

            const { stEfetivo, meta, inicioCombinado, corridoTotalMin, ativoTotalMin, pausasTotais } = provedor.mesclarEstadoComNuvemMeta(estado, nuvemMeta, agora);

            let dataBR = '';
            if (typeof stEfetivo.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(stEfetivo.data)) {
                const [ano, mes, dia] = stEfetivo.data.split('-');
                dataBR = `${dia}/${mes}/${ano}`;
            } else {
                const d = new Date(agora);
                dataBR = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
            }

            const horaInicio = typeof provedor.formatarHoraHHMM === 'function'
                ? provedor.formatarHoraHHMM(inicioCombinado)
                : '';
            const fmtHM = (min) => {
                const m = Math.max(0, Math.floor(Number(min) || 0));
                return `${String(Math.floor(m / 60)).padStart(2, '0')}h:${String(m % 60).padStart(2, '0')}m`;
            };

            const duracaoCorridoStr = corridoTotalMin > 0 ? ` (${fmtHM(corridoTotalMin)})` : '';
            const linhaDataInicio = `🕒 Ligado ${dataBR}${horaInicio ? ` desde ${horaInicio}hs` : ''}${duracaoCorridoStr}`;

            const partesTempo = [];
            if (ativoTotalMin > 0) partesTempo.push(`${fmtHM(ativoTotalMin)}`);
            const linhaTempos = partesTempo.length > 0 ? `👉 Tempo de Atividade: ${partesTempo.join(' • ')}` : '';

            const resumo = typeof provedor.calcularResumoPomodoro === 'function'
                ? provedor.calcularResumoPomodoro(stEfetivo, config, agora, meta)
                : { ativo: false };

            const segmentosPomodoro = [];
            const unirSegmentosPomodoro = (lista) => {
                let out = '';
                for (let i = 0; i < lista.length; i++) {
                    const seg = lista[i];
                    if (i === 0) {
                        out = seg.texto;
                    } else if (lista[i - 1] && lista[i - 1].semSeparadorApos) {
                        out += ` ${seg.texto}`;
                    } else {
                        out += ` • ${seg.texto}`;
                    }
                }
                return out;
            };

            let linhaPomodoro = '';
            const fmtParBanco = (atual, metaVal, origem, compMin = 0) => {
                const delta = Math.round(Number(compMin) || 0);
                const metaEfetiva = Math.max(1, Math.round(Number(metaVal || 0) + delta));
                return `${atual}/${metaEfetiva}m`;
            };
            const necAtivMs = (typeof resumo.necessidadeAtividadeMs === 'number') ? resumo.necessidadeAtividadeMs : Number(stEfetivo.necessidadeAtividadeMs || 0);
            const necPausaMs = (typeof resumo.necessidadePausaMs === 'number') ? resumo.necessidadePausaMs : Number(stEfetivo.necessidadePausaMs || 0);
            const origemFoco = String(stEfetivo.pomodoroBancoOrigemFoco || '');
            const origemDesc = String(stEfetivo.pomodoroBancoOrigemDescanso || '');
            const compFocoMin = Number(stEfetivo.pomodoroCompensacaoFocoMin || 0);
            const compDescMin = Number(stEfetivo.pomodoroCompensacaoDescansoMin || 0);
            const deslocPausaMaior = Math.max(0, Math.floor(Number(stEfetivo.pausaMaiorDeslocamentos || 0)));

            if (resumo.ativo) {
                segmentosPomodoro.push({ texto: '🍅 Pomodoro:', destaque: 'prefixo', semSeparadorApos: true });
                if (resumo.fase === 'foco') {
                    const focoAjustado = compFocoMin !== 0;
                    segmentosPomodoro.push({
                        texto: `${focoAjustado ? 'Foco Ajustado' : 'Foco'} ${fmtParBanco(resumo.minutosNaFase, resumo.focoMin, origemFoco, compFocoMin)}`,
                        destaque: stEfetivo.emPausa ? 'pausado' : 'foco'
                    });
                    const saldoRestMs = Math.max(Number(resumo.descansoSaldoRestanteMs || 0), Number(stEfetivo.pomodoroDescansoSaldoRestanteMs || 0));
                    if (stEfetivo.pomodoroDescansoPulado && saldoRestMs > 0) {
                        const ehPausaMaiorPausada = (stEfetivo.pomodoroDescansoSaldoTipo === 'pausa_maior') || (saldoRestMs >= (resumo.pausaMaiorMin * 60000));
                        const rotuloPausadoBase = ehPausaMaiorPausada ? 'Descanso' : 'Alívio';
                        const metaPadraoPausadoMin = ehPausaMaiorPausada ? resumo.pausaMaiorMin : resumo.alivioMin;
                        const restanteMin = Math.max(1, Math.round(saldoRestMs / 60000));
                        const metaPausadoMin = Math.max(metaPadraoPausadoMin, restanteMin);
                        const pausadoAjustado = compDescMin !== 0;
                        const rotuloPausado = pausadoAjustado ? `${rotuloPausadoBase} Ajustado` : rotuloPausadoBase;
                        const feitoPausadoMin = Math.max(0, metaPausadoMin - restanteMin);
                        segmentosPomodoro.push({
                            texto: `${rotuloPausado} ${fmtParBanco(feitoPausadoMin, metaPausadoMin, origemDesc, compDescMin)}`,
                            destaque: 'pausado'
                        });
                    }
                } else {
                    const focoSalvoMs = Number(stEfetivo.pomodoroFocoAcumuladoAntesPausaMs || 0);
                    const focoSalvoMin = Math.floor(focoSalvoMs / 60000);
                    if (focoSalvoMin > 0 && focoSalvoMin < resumo.focoMin) {
                        const focoSalvoAj = compFocoMin !== 0;
                        segmentosPomodoro.push({
                            texto: `${focoSalvoAj ? 'Foco Ajustado' : 'Foco'} ${fmtParBanco(focoSalvoMin, resumo.focoMin, origemFoco, compFocoMin)}`,
                            destaque: 'pausado'
                        });
                    }
                    const rotuloDescBase = (resumo.fase === 'pausa_maior') ? 'Descanso' : 'Alívio';
                    const metaDescPadraoMin = (resumo.fase === 'pausa_maior') ? resumo.pausaMaiorMin : resumo.alivioMin;
                    const metaDescMin = (Number(resumo.metaFaseMin || 0) > 0) ? resumo.metaFaseMin : metaDescPadraoMin;
                    const descAjustado = compDescMin !== 0;
                    const rotuloDesc = descAjustado ? `${rotuloDescBase} Ajustado` : rotuloDescBase;
                    segmentosPomodoro.push({
                        texto: `${rotuloDesc} ${fmtParBanco(resumo.minutosNaFase, metaDescMin, origemDesc, compDescMin)}`,
                        destaque: 'descanso'
                    });
                }
                segmentosPomodoro.push({
                    texto: `Ciclo ${resumo.cicloAtual}/${resumo.ciclosMax}${deslocPausaMaior > 0 ? `+${deslocPausaMaior}` : ''}`,
                    destaque: 'normal'
                });
                let temAlertaSaldo = false;
                if (necAtivMs < -60000) {
                    const minExcFoco = Math.max(1, Math.floor(Math.abs(necAtivMs) / 60000));
                    segmentosPomodoro.push({ texto: `Foco Excessivo +${minExcFoco}m`, destaque: 'pendente', linhaExtra: true });
                    temAlertaSaldo = true;
                }
                if (necPausaMs > 0 && (resumo.descansoPendente || resumo.descansoPulado)) {
                    const minPend = Math.max(1, Math.round(necPausaMs / 60000));
                    const rotuloPend = (resumo.fase === 'pausa_maior' || stEfetivo.pomodoroDescansoSaldoTipo === 'pausa_maior' || necPausaMs >= (resumo.pausaMaiorMin * 60000)) ? 'Descanso' : 'Alívio';
                    segmentosPomodoro.push({ texto: `${rotuloPend} Pendente -${minPend}m`, destaque: 'pendente', linhaExtra: true });
                    temAlertaSaldo = true;
                } else if (necPausaMs < -60000) {
                    const minExc = Math.max(1, Math.floor(Math.abs(necPausaMs) / 60000));
                    const rotuloExc = (resumo.fase === 'pausa_maior') ? 'Descanso' : 'Alívio';
                    segmentosPomodoro.push({ texto: `${rotuloExc} Excessivo +${minExc}m`, destaque: 'realizado', linhaExtra: true });
                    temAlertaSaldo = true;
                }
                if (!temAlertaSaldo && resumo.ultimoDescansoTexto) {
                    segmentosPomodoro.push({ texto: `${resumo.ultimoDescansoTexto}`, destaque: 'realizado', linhaExtra: true });
                }
                linhaPomodoro = unirSegmentosPomodoro(segmentosPomodoro);
            }

            const segsTooltip = segmentosPomodoro.filter(s => s && s.destaque !== 'realizado');
            const segsTooltipL1 = segsTooltip.filter(s => !s.linhaExtra);
            const segsTooltipL2 = segsTooltip.filter(s => s.linhaExtra);
            const linhaPomodoroTooltipL1 = unirSegmentosPomodoro(segsTooltipL1);
            const linhaPomodoroTooltipL2 = unirSegmentosPomodoro(segsTooltipL2);
            const larguraRefTooltip = Math.max(linhaDataInicio.length, linhaTempos.length, linhaPomodoroTooltipL1.length);
            const padCentroTooltip = linhaPomodoroTooltipL2
                ? Math.max(0, Math.round(((larguraRefTooltip - linhaPomodoroTooltipL2.length) / 2) * 1.45))
                : 0;
            const linhaPomodoroTooltip = linhaPomodoroTooltipL2
                ? `${linhaPomodoroTooltipL1}\n${' '.repeat(padCentroTooltip)}${linhaPomodoroTooltipL2}`
                : linhaPomodoroTooltipL1;

            const alertaMultiplosComputadores = (meta && meta.multiplosComputadoresSimultaneos)
                ? '⚠️ Múltiplos computadores em uso simultâneo.'
                : '';

            const tooltipTitle = [linhaDataInicio, linhaTempos, linhaPomodoroTooltip, alertaMultiplosComputadores]
                .filter(Boolean)
                .join('\n');

            return {
                dataBR,
                horaInicio,
                linhaDataInicio,
                linhaTempos,
                linhaPomodoro,
                segmentosPomodoro,
                alertaMultiplosComputadores,
                tooltipTitle
            };
        }

        /**
         * Renderizador DOM compartilhado entre Popup, Opções e demais telas (SRP / Reúso UI).
         * Constrói linhas empilhadas com .textContent seguro (zero innerHTML).
         * @param {Object} provedor
         * @param {HTMLElement|null} containerPrincipal
         * @param {Object} [estado]
         * @param {Object} [config]
         * @param {number} [agora]
         * @param {{ containerPomodoro?: HTMLElement|null, ocultarPomodoroQuandoInativo?: boolean, nuvemMeta?: Object|null }} [opcoes]
         */
        renderizarResumoProdutividadeDom(provedor, containerPrincipal, estado = {}, config = {}, agora = Date.now(), opcoes = {}) {
            if (!containerPrincipal || typeof document === 'undefined') return null;
            const nuvemMeta = (opcoes && opcoes.nuvemMeta) ? opcoes.nuvemMeta : null;
            const info = this.formatarResumoProdutividadeTexto(provedor, estado, config, agora, nuvemMeta);
            const contPomCheck = (opcoes && opcoes.containerPomodoro) ? opcoes.containerPomodoro : null;
            const sigProd = `${info.linhaDataInicio}|${info.linhaTempos}|${info.linhaPomodoro}|${info.alertaMultiplosComputadores}|${contPomCheck ? 'sep' : 'inc'}`;
            if (containerPrincipal.dataset && containerPrincipal.dataset.sigProdResumo === sigProd) return info;
            if (containerPrincipal.dataset) containerPrincipal.dataset.sigProdResumo = sigProd;

            const divData = document.createElement('div');
            divData.textContent = info.linhaDataInicio;
            const nosTrabalho = [divData];
            if (info.linhaTempos) {
                const divTempos = document.createElement('div');
                divTempos.style.marginTop = '2px';
                divTempos.textContent = info.linhaTempos;
                nosTrabalho.push(divTempos);
            }

            const criarSpanSegmento = (seg) => {
                const sp = document.createElement('span');
                sp.textContent = seg.texto;
                if (seg.destaque === 'prefixo' || seg.destaque === 'foco') sp.style.cssText = 'font-weight:600;';
                else if (seg.destaque === 'descanso') sp.style.cssText = 'font-weight:600;color:#0284c7;';
                else if (seg.destaque === 'pausado') sp.style.cssText = 'font-weight:500;color:#94a3b8;';
                else if (seg.destaque === 'pendente') sp.style.cssText = 'font-weight:700;color:#dc2626;';
                else if (seg.destaque === 'realizado') sp.style.cssText = 'font-weight:700;color:#0d9488;';
                return sp;
            };

            const criarLinhaSegmentos = (lista) => {
                const linha = document.createElement('div');
                linha.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:5px;';
                for (let i = 0; i < lista.length; i++) {
                    if (i > 0) {
                        const sep = document.createElement('span');
                        sep.textContent = '•';
                        sep.style.opacity = '0.5';
                        linha.appendChild(sep);
                    }
                    linha.appendChild(criarSpanSegmento(lista[i]));
                }
                return linha;
            };

            const construirLinhaPomodoro = (destinoEl) => {
                if (!destinoEl) return;
                if (info.segmentosPomodoro.length === 0) {
                    destinoEl.replaceChildren();
                    if (opcoes && opcoes.ocultarPomodoroQuandoInativo) {
                        destinoEl.style.display = 'none';
                    }
                    return;
                }
                const prefixoSeg = info.segmentosPomodoro.find(s => s && s.destaque === 'prefixo') || null;
                const segsLinha1 = info.segmentosPomodoro.filter(s => s && s.destaque !== 'prefixo' && !s.linhaExtra);
                const segsLinha2 = info.segmentosPomodoro.filter(s => s && s.destaque !== 'prefixo' && s.linhaExtra);

                const linha1 = document.createElement('div');
                linha1.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:5px;';
                if (prefixoSeg) {
                    const spPref = criarSpanSegmento(prefixoSeg);
                    spPref.style.whiteSpace = 'nowrap';
                    linha1.appendChild(spPref);
                }
                for (let i = 0; i < segsLinha1.length; i++) {
                    if (i > 0) {
                        const sep = document.createElement('span');
                        sep.textContent = '•';
                        sep.style.opacity = '0.5';
                        linha1.appendChild(sep);
                    }
                    linha1.appendChild(criarSpanSegmento(segsLinha1[i]));
                }

                const filhos = [linha1];
                if (segsLinha2.length > 0) {
                    const linha2 = criarLinhaSegmentos(segsLinha2);
                    linha2.style.justifyContent = 'center';
                    linha2.style.width = '100%';
                    filhos.push(linha2);
                }

                destinoEl.replaceChildren(...filhos);
                destinoEl.style.display = 'flex';
                destinoEl.style.flexDirection = 'column';
                destinoEl.style.alignItems = 'stretch';
                destinoEl.style.gap = '2px';
            };

            const appendAlertaSimultaneo = (nosDestino) => {
                if (!info.alertaMultiplosComputadores) return;
                const divAlerta = document.createElement('div');
                divAlerta.setAttribute('data-jusgov-alerta-simultaneo', 'true');
                divAlerta.style.cssText = 'margin-top:3px;color:#b45309;font-weight:700;font-size:11px;';
                divAlerta.textContent = info.alertaMultiplosComputadores;
                nosDestino.push(divAlerta);
            };

            const contPom = (opcoes && opcoes.containerPomodoro) ? opcoes.containerPomodoro : null;
            if (contPom) {
                construirLinhaPomodoro(contPom);
                appendAlertaSimultaneo(nosTrabalho);
                containerPrincipal.replaceChildren(...nosTrabalho);
            } else {
                if (info.segmentosPomodoro.length > 0) {
                    const divPom = document.createElement('div');
                    divPom.style.cssText = 'margin-top:2px;display:flex;flex-wrap:wrap;align-items:center;gap:5px;';
                    construirLinhaPomodoro(divPom);
                    nosTrabalho.push(divPom);
                }
                appendAlertaSimultaneo(nosTrabalho);
                containerPrincipal.replaceChildren(...nosTrabalho);
            }
            return info;
        }
    }

    Object.freeze(ProdutResumoUi.prototype);
    return Object.freeze(ProdutResumoUi);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "produt_resumo_ui";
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
            origem: "src/mod-produt/produt-resumo-ui.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
