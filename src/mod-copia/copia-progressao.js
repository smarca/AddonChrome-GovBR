/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-progressao.js
- Hash: f9cbad7efbe1bb28375135dcfc14e5b3
- Sign: 3556b2b774acc3ca395b6a821dc336f8d09ba2dc9db7c8276b84dc040dde3d1a
- ============================================================================ */

/*
 * CLASSE: ProgressaoAtalhosSelecao
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-progressao.js
 * - Classe Exportada: ProgressaoAtalhosSelecao (window.JusGovProgressaoAtalhosSelecao)
 * - Métodos Públicos: resolverLimitesBlocoAtivoNaJanela, resolverSubSegmentoNoBlocoComposto, isPontoDentroDoRange, construirDegrausCicloSelecao, isSelecaoExtensaOuMultipage, executarMotorElastico, atualizarArrastoElasticoNoMovimento, tentarSelecionarTabelaLinhaOuColuna, obterEstadoCiclo, resetarEstadoCiclo, definirRangeAncoraElastico, obterRangeAncoraElastico, definirUltimoBlocoCompostoAtivo, obterUltimoBlocoCompostoAtivo
 * - Dependências Injetadas: Estagios 1..5, GeometriaDOM, FiltrosHtml, AcumuladorCopia, GerenciadorCopia, AvisoFlutuante
 * - Regras / Seções: ROOT-05 (Ciclo Circular 5 Degraus + Encolhimento Intra-Bloco), FEAT-63 (Seleção extensa), Seção 6.21 (Elástico), Seção 6.29 (Tabela), ARQ-09 / FEAT-73
 *
 * FINALIDADE:
 * Classe POO dedicada à "Progressão em 6 Estágios e Atalhos Práticos": gerencia o
 * ciclo progressivo/regressivo sobre a mesma seleção, sub-segmentação intra-bloco,
 * seleção contínua por modificadores, motor elástico de arraste (Ctrl), seleção
 * de linhas/colunas de tabelas e proteção leve para seleções extensas/multipágina.
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovProgressaoAtalhosSelecao) {
        return;
    }

    /* Classe principal do módulo: ProgressaoAtalhosSelecao */
    class ProgressaoAtalhosSelecao {
        #deps;
        #estadoCicloSelecao;
        #ultimoBlocoCompostoAtivo;
        #rangeAncoraArrastoElastico;

        constructor(dependencias = {}) {
            this.#deps = dependencias || {};
            this.#estadoCicloSelecao = { direcao: 1, textoAtual: '' };
            this.#ultimoBlocoCompostoAtivo = null;
            this.#rangeAncoraArrastoElastico = null;
        }

        /* Método: obter Estado Ciclo */
        obterEstadoCiclo() {
            return this.#estadoCicloSelecao;
        }

        /* Método: definir Estado Ciclo */
        definirEstadoCiclo(novoEstado = {}) {
            if (novoEstado && typeof novoEstado === 'object') {
                if (typeof novoEstado.direcao === 'number') this.#estadoCicloSelecao.direcao = novoEstado.direcao;
                if (typeof novoEstado.textoAtual === 'string') this.#estadoCicloSelecao.textoAtual = novoEstado.textoAtual;
            }
            return this.#estadoCicloSelecao;
        }

        /* Método: resetar Estado Ciclo */
        resetarEstadoCiclo() {
            this.#estadoCicloSelecao = { direcao: 1, textoAtual: '' };
        }

        /* Método: definir Ultimo Bloco Composto Ativo */
        definirUltimoBlocoCompostoAtivo(bloco) {
            this.#ultimoBlocoCompostoAtivo = bloco || null;
        }

        /* Método: obter Ultimo Bloco Composto Ativo */
        obterUltimoBlocoCompostoAtivo() {
            return this.#ultimoBlocoCompostoAtivo;
        }

        /* Método: definir Range Ancora Elastico */
        definirRangeAncoraElastico(range) {
            this.#rangeAncoraArrastoElastico = range || null;
        }

        /* Método: obter Range Ancora Elastico */
        obterRangeAncoraElastico() {
            return this.#rangeAncoraArrastoElastico;
        }

        /* Método: resolver Limites Bloco Ativo Na Janela */
        resolverLimitesBlocoAtivoNaJanela(mapa, idxCursor, blocoAtivo = null, textoCicloAtual = '') {
            if (!mapa || typeof mapa.texto !== 'string' || typeof idxCursor !== 'number') return null;
            const texto = mapa.texto;
            const refBloco = blocoAtivo || this.#ultimoBlocoCompostoAtivo;
            const refTexto = textoCicloAtual || this.#estadoCicloSelecao.textoAtual;
            const alvo = (refBloco && refBloco.texto) ? refBloco.texto.trim() : '';
            if (alvo) {
                let pos = texto.indexOf(alvo);
                while (pos !== -1) {
                    const fim = pos + alvo.length;
                    if (idxCursor >= pos && idxCursor <= fim) {
                        return { inicio: pos, fim, texto: alvo };
                    }
                    pos = texto.indexOf(alvo, pos + 1);
                }
            }
            if (typeof this.#deps.tentarExpandirPadraoComposto === 'function') {
                const resPadrao = this.#deps.tentarExpandirPadraoComposto(texto, idxCursor, false, false)
                    || this.#deps.tentarExpandirPadraoComposto(texto, idxCursor, true, false);
                if (resPadrao) {
                    const trecho = texto.slice(resPadrao.inicio, resPadrao.fim).trim();
                    if (trecho && (
                        (alvo && alvo === trecho) ||
                        (refTexto && (refTexto === trecho || trecho.includes(refTexto)))
                    )) {
                        return { inicio: resPadrao.inicio, fim: resPadrao.fim, texto: trecho };
                    }
                }
            }
            return null;
        }

        /* Método: resolver Sub Segmento No Bloco Composto */
        resolverSubSegmentoNoBlocoComposto(texto, idxCursor, blocoInicio, blocoFim) {
            if (!texto || typeof idxCursor !== 'number' || blocoInicio >= blocoFim) return null;
            const idx = Math.max(blocoInicio, Math.min(blocoFim - 1, idxCursor));
            if (!/[\p{L}\p{N}]/u.test(texto[idx] || '')) {
                return { ehSubSegmento: false, inicio: blocoInicio, fim: blocoFim };
            }
            let ini = idx;
            let fim = idx + 1;
            while (ini > blocoInicio && /[\p{L}\p{N}]/u.test(texto[ini - 1] || '')) ini--;
            while (fim < blocoFim && /[\p{L}\p{N}]/u.test(texto[fim] || '')) fim++;
            return {
                ehSubSegmento: (ini > blocoInicio || fim < blocoFim),
                inicio: ini,
                fim: fim
            };
        }

        /* Método: is Ponto Dentro Do Range */
        isPontoDentroDoRange(ponto, range) {
            if (!ponto || !ponto.no || !range) return false;
            try {
                const rPonto = document.createRange();
                rPonto.setStart(ponto.no, ponto.offset);
                rPonto.setEnd(ponto.no, ponto.offset);
                return (
                    range.compareBoundaryPoints(Range.START_TO_START, rPonto) <= 0 &&
                    range.compareBoundaryPoints(Range.END_TO_END, rPonto) >= 0
                );
            } catch (_) {
                return false;
            }
        }

        /* Método: construir Degraus Ciclo Selecao (ADR-038: coleta TODOS os degraus distintos para progressão em muitas etapas) */
        construirDegrausCicloSelecao(mapa, idxCursor) {
            if (!mapa || typeof mapa.texto !== 'string') return [];
            const { texto } = mapa;
            const degraus = [];
            const extrairTexto = this.#deps.extrairTextoPuroSanitizado || ((r) => (r ? r.toString() : ''));
            const criarRange = this.#deps.criarRangeDOMAPartirDeIndices;
            if (typeof criarRange !== 'function') return [];

            const adicionarDegrau = (rangeCandidato) => {
                if (!rangeCandidato) return;
                const txt = (extrairTexto(rangeCandidato) || rangeCandidato.toString()).trim();
                if (!txt) return;
                if (degraus.some(d => d.texto === txt)) return;
                degraus.push({ range: rangeCandidato, texto: txt });
            };
            const adicionarIndices = (res) => {
                if (!res || typeof res.inicio !== 'number' || typeof res.fim !== 'number' || res.fim <= res.inicio) return;
                adicionarDegrau(criarRange(mapa, res.inicio, res.fim));
            };

            /* 1) Padrão composto verificável + eventual sub-segmento interno (ex.: parte de CPF/Data) */
            let resPadraoComp = null;
            if (typeof this.#deps.tentarExpandirPadraoComposto === 'function') {
                resPadraoComp = this.#deps.tentarExpandirPadraoComposto(texto, idxCursor, true, true);
                if (resPadraoComp) {
                    const subSeg = this.resolverSubSegmentoNoBlocoComposto(texto, idxCursor, resPadraoComp.inicio, resPadraoComp.fim);
                    if (subSeg && subSeg.ehSubSegmento) adicionarIndices(subSeg);
                    adicionarIndices(resPadraoComp);
                }
            }

            /* 2) Unidade atômica / palavra (Estágio 1) */
            if (typeof this.#deps.expandirUnidadeAtomicaEstagio1 === 'function') {
                adicionarIndices(this.#deps.expandirUnidadeAtomicaEstagio1(texto, idxCursor));
            }

            /* 3) Todos os blocos intermediários distintos (maiúsculas, negrito/itálico/destaque, delimitadores simétricos) */
            if (typeof this.#deps.tentarExpandirBlocoMaiusculasComQuebraSuave === 'function') {
                adicionarIndices(this.#deps.tentarExpandirBlocoMaiusculasComQuebraSuave(texto, idxCursor));
            }
            if (typeof this.#deps.tentarExpandirBlocoFormatadoDestaque === 'function') {
                adicionarIndices(this.#deps.tentarExpandirBlocoFormatadoDestaque(mapa, idxCursor));
            }
            if (typeof this.#deps.tentarExpandirDelimitadoresSimetricos === 'function') {
                adicionarIndices(this.#deps.tentarExpandirDelimitadoresSimetricos(texto, idxCursor, true));
            }

            /* 4) Frase até pontuação (vírgula/ponto-e-vírgula) e Sentença completa até ponto final */
            if (typeof this.#deps.expandirFraseAtePontuacaoEstagio3 === 'function') {
                adicionarIndices(this.#deps.expandirFraseAtePontuacaoEstagio3(texto, idxCursor));
            }
            if (typeof this.#deps.expandirSentencaCompletaAtePonto === 'function') {
                adicionarIndices(this.#deps.expandirSentencaCompletaAtePonto(texto, idxCursor));
            }

            /* 5) Parágrafo localizado (teto estrito) */
            if (typeof this.#deps.delimitarParagrafoLocalizado === 'function') {
                adicionarIndices(this.#deps.delimitarParagrafoLocalizado(mapa.texto, idxCursor, true));
            }
            if (typeof this.#deps.resolverSelecaoTriploClique === 'function') {
                adicionarIndices(this.#deps.resolverSelecaoTriploClique(mapa, idxCursor));
            }

            degraus.sort((a, b) => a.texto.length - b.texto.length);
            return degraus;
        }

        /* ADR-038 (Regra Invariante Anti-Estagnação Cíclica):
         * Ao tentar selecionar em seguida sobre o mesmo ponto/seleção, NUNCA deve ficar na mesma seleção:
         * sempre expande até o teto e contrai de volta em ciclo contínuo. */
        resolverProximoDegrauCiclico(mapa, idxCursor, textoAtivoAtual = '') {
            const degraus = this.construirDegrausCicloSelecao(mapa, idxCursor);
            if (degraus.length === 0) return null;
            const atualNorm = String(textoAtivoAtual || this.#estadoCicloSelecao.textoAtual || '').trim();
            if (degraus.length === 1) {
                return (atualNorm && degraus[0].texto === atualNorm) ? null : { degrau: degraus[0], degraus, idxAnterior: -1, idxNovo: 0, direcao: 1 };
            }

            let idxAtual = degraus.findIndex(d => d.texto === atualNorm);
            if (idxAtual === -1 && atualNorm) {
                /* Localiza o degrau mais próximo em comprimento quando o texto ativo está entre dois degraus */
                let melhorIdx = 0;
                let menorDif = Infinity;
                for (let i = 0; i < degraus.length; i++) {
                    if (degraus[i].texto.includes(atualNorm) || atualNorm.includes(degraus[i].texto)) {
                        const dif = Math.abs(degraus[i].texto.length - atualNorm.length);
                        if (dif < menorDif) { menorDif = dif; melhorIdx = i; }
                    }
                }
                idxAtual = melhorIdx;
            }
            if (idxAtual === -1) idxAtual = 0;

            let dir = this.#estadoCicloSelecao.direcao === -1 ? -1 : 1;
            if (idxAtual >= degraus.length - 1) dir = -1;
            else if (idxAtual <= 0) dir = 1;

            let proxIdx = Math.max(0, Math.min(degraus.length - 1, idxAtual + dir));
            /* Invariante estrita: jamais retorna um degrau idêntico ao texto ativo atual */
            if (degraus[proxIdx].texto === atualNorm) {
                const candAlt = (proxIdx + 1) < degraus.length ? (proxIdx + 1) : Math.max(0, proxIdx - 1);
                if (candAlt !== proxIdx && degraus[candAlt].texto !== atualNorm) {
                    dir = candAlt > proxIdx ? 1 : -1;
                    proxIdx = candAlt;
                }
            }

            if (proxIdx >= degraus.length - 1) this.#estadoCicloSelecao.direcao = -1;
            else if (proxIdx <= 0) this.#estadoCicloSelecao.direcao = 1;
            else this.#estadoCicloSelecao.direcao = dir;

            this.#estadoCicloSelecao.textoAtual = degraus[proxIdx].texto;
            return {
                degrau: degraus[proxIdx],
                degraus,
                idxAnterior: idxAtual,
                idxNovo: proxIdx,
                direcao: this.#estadoCicloSelecao.direcao
            };
        }

        isSelecaoExtensaOuMultipage(rangeAlvo, textoRef = '') {
            try {
                const txt = String(textoRef || (rangeAlvo && typeof rangeAlvo.toString === 'function' ? rangeAlvo.toString() : '') || '');
                if (txt.length >= 1200) return true;
                if (txt.split(/\r?\n/).length >= 12) return true;
                if (rangeAlvo && typeof rangeAlvo.getClientRects === 'function') {
                    const rects = rangeAlvo.getClientRects();
                    if (rects && rects.length >= 25) return true;
                }
                if (rangeAlvo && typeof rangeAlvo.getBoundingClientRect === 'function') {
                    const br = rangeAlvo.getBoundingClientRect();
                    const winH = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 768;
                    if (br && br.height > winH * 0.9) return true;
                }
            } catch (_) { }
            return false;
        }

        /* SEL-05: Coleta apenas celulas diretas e visiveis de <tr> (ignora colunas ocultas e sub-tabelas aninhadas) */
        #coletarCelulasVisiveisDiretasDaLinha(linhaTr, rx) {
            if (!linhaTr || typeof linhaTr.querySelectorAll !== 'function') return [];
            const rxEsp = (rx && rx.ESPACOS_MULTIPLOS) || /[ ]{2,}/g;
            return Array.from(linhaTr.querySelectorAll('th, td'))
                .filter((td) => {
                    if (!td || (typeof td.closest === 'function' && td.closest('tr') !== linhaTr)) return false;
                    if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.elementoVisivelNativo === 'function') {
                        return JusGovBaseModulo.elementoVisivelNativo(td);
                    }
                    if (typeof td.checkVisibility === 'function') {
                        try { if (!td.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; } catch (_) { }
                    }
                    return true;
                })
                .map((td) => (td.innerText || td.textContent || '').replace(rxEsp, ' ').trim())
                .filter(Boolean);
        }

        async executarMotorElastico(e) {
            const ehModoElastico = Boolean(e && e.ctrlKey && !e.altKey && !e.shiftKey);
            if (!e || e.button !== 0 || !ehModoElastico) return false;

            const selection = window.getSelection();
            if (!selection) return false;

            const cExt = (typeof window !== 'undefined' && window.JusGovConstantes) ? window.JusGovConstantes : {};
            const rx = cExt.EXPRESSOES_REGULARES || {};
            const aplicarSelecaoECopiar = this.#deps.aplicarSelecaoECopiar;

            if (e.detail >= 2 && e.target && typeof e.target.closest === 'function') {
                const linhaTr = e.target.closest('tr');
                if (linhaTr) {
                    e.preventDefault();
                    e.stopPropagation();
                    const celulasVisiveis = this.#coletarCelulasVisiveisDiretasDaLinha(linhaTr, rx);
                    if (celulasVisiveis.length > 0) {
                        const separadorTabelas = (typeof this.#deps.obterSeparadorTabelas === 'function') ? this.#deps.obterSeparadorTabelas() : ';';
                        const sepLinha = separadorTabelas === '\t' ? '\t' : (separadorTabelas === ';' ? '; ' : ' | ');
                        const textoLinha = celulasVisiveis.join(sepLinha);
                        const rangeLinha = document.createRange();
                        rangeLinha.selectNodeContents(linhaTr);
                        this.#rangeAncoraArrastoElastico = rangeLinha.cloneRange();
                        await aplicarSelecaoECopiar(rangeLinha, false, textoLinha, { temModificador: true });
                        return true;
                    }
                }
            }

            const infoAlvo = this.#deps.obterRangePalavraOuBlocoNoPonto(e.clientX, e.clientY);
            if (!infoAlvo) return false;

            const { range: clickedRange, mapa } = infoAlvo;
            const resultadoIndices = { inicio: infoAlvo.inicio, fim: infoAlvo.fim };

            e.preventDefault();
            e.stopPropagation();

            if (selection.rangeCount === 0 || selection.isCollapsed || selection.toString().trim() === '') {
                this.#rangeAncoraArrastoElastico = clickedRange.cloneRange();
                await aplicarSelecaoECopiar(clickedRange, false);
                return true;
            }

            const currentRange = selection.getRangeAt(0).cloneRange();
            const isBefore = currentRange.compareBoundaryPoints(Range.START_TO_START, clickedRange) > 0;
            const isAfter = currentRange.compareBoundaryPoints(Range.END_TO_END, clickedRange) < 0;
            const isInside = !isBefore && !isAfter;
            const newRange = document.createRange();
            const sepLivre = rx.SEPARADOR_PONTUACAO_LIVRE || /[\s\p{P}\p{S}]+/gu;
            const sepBorda = rx.SEPARADOR_BORDA_RECUO || /[\s,.;:!?]/;

            try {
                if (isAfter) {
                    newRange.setStart(currentRange.startContainer, currentRange.startOffset);
                    newRange.setEnd(clickedRange.endContainer, clickedRange.endOffset);
                    const ancoraIni = document.createRange();
                    ancoraIni.setStart(currentRange.startContainer, currentRange.startOffset);
                    ancoraIni.setEnd(currentRange.startContainer, currentRange.startOffset);
                    this.#rangeAncoraArrastoElastico = ancoraIni;
                } else if (isBefore) {
                    newRange.setStart(clickedRange.startContainer, clickedRange.startOffset);
                    newRange.setEnd(currentRange.endContainer, currentRange.endOffset);
                    const ancoraFim = document.createRange();
                    ancoraFim.setStart(currentRange.endContainer, currentRange.endOffset);
                    ancoraFim.setEnd(currentRange.endContainer, currentRange.endOffset);
                    this.#rangeAncoraArrastoElastico = ancoraFim;
                } else if (isInside) {
                    const leftSide = document.createRange();
                    leftSide.setStart(currentRange.startContainer, currentRange.startOffset);
                    leftSide.setEnd(clickedRange.startContainer, clickedRange.startOffset);

                    const rightSide = document.createRange();
                    rightSide.setStart(clickedRange.endContainer, clickedRange.endOffset);
                    rightSide.setEnd(currentRange.endContainer, currentRange.endOffset);

                    const leftTextLivre = leftSide.toString().replace(sepLivre, '');
                    const rightTextLivre = rightSide.toString().replace(sepLivre, '');

                    if (leftTextLivre === '' && rightTextLivre === '') {
                        selection.removeAllRanges();
                        if (typeof this.#deps.limparUltimoTexto === 'function') this.#deps.limparUltimoTexto();
                        this.#rangeAncoraArrastoElastico = clickedRange.cloneRange();
                        return true;
                    } else if (leftTextLivre === '') {
                        let newStart = resultadoIndices.fim;
                        while (newStart < mapa.texto.length && sepBorda.test(mapa.texto[newStart])) newStart++;
                        const ptIni = this.#deps.obterPontoDOMNoMapa(mapa, newStart);
                        if (ptIni) {
                            newRange.setStart(ptIni.no, ptIni.offset);
                            newRange.setEnd(currentRange.endContainer, currentRange.endOffset);
                        } else {
                            /* COP-06: Preserva o final original (currentRange.end) ao encolher pela esquerda sem colapsar o Range */
                            newRange.setStart(clickedRange.endContainer, clickedRange.endOffset);
                            newRange.setEnd(currentRange.endContainer, currentRange.endOffset);
                        }
                        const ancoraFim = document.createRange();
                        ancoraFim.setStart(currentRange.endContainer, currentRange.endOffset);
                        ancoraFim.setEnd(currentRange.endContainer, currentRange.endOffset);
                        this.#rangeAncoraArrastoElastico = ancoraFim;
                    } else if (rightTextLivre === '') {
                        let newEnd = resultadoIndices.inicio;
                        while (newEnd > 0 && sepBorda.test(mapa.texto[newEnd - 1])) newEnd--;
                        const ptFim = this.#deps.obterPontoDOMNoMapa(mapa, newEnd);
                        if (ptFim) {
                            newRange.setStart(currentRange.startContainer, currentRange.startOffset);
                            newRange.setEnd(ptFim.no, ptFim.offset);
                        } else {
                            newRange.setStart(currentRange.startContainer, currentRange.startOffset);
                            newRange.setEnd(clickedRange.startContainer, clickedRange.startOffset);
                        }
                        const ancoraIni = document.createRange();
                        ancoraIni.setStart(currentRange.startContainer, currentRange.startOffset);
                        ancoraIni.setEnd(currentRange.startContainer, currentRange.startOffset);
                        this.#rangeAncoraArrastoElastico = ancoraIni;
                    } else if (leftSide.toString().length <= rightSide.toString().length) {
                        newRange.setStart(clickedRange.startContainer, clickedRange.startOffset);
                        newRange.setEnd(currentRange.endContainer, currentRange.endOffset);
                        const ancoraFim = document.createRange();
                        ancoraFim.setStart(currentRange.endContainer, currentRange.endOffset);
                        ancoraFim.setEnd(currentRange.endContainer, currentRange.endOffset);
                        this.#rangeAncoraArrastoElastico = ancoraFim;
                    } else {
                        newRange.setStart(currentRange.startContainer, currentRange.startOffset);
                        newRange.setEnd(clickedRange.endContainer, clickedRange.endOffset);
                        const ancoraIni = document.createRange();
                        ancoraIni.setStart(currentRange.startContainer, currentRange.startOffset);
                        ancoraIni.setEnd(currentRange.startContainer, currentRange.startOffset);
                        this.#rangeAncoraArrastoElastico = ancoraIni;
                    }
                }

                await aplicarSelecaoECopiar(newRange, false, null, { preservarHistorico: true, temModificador: true, minimoCaracteres: 1 });
                return true;
            } catch (_) {
                return false;
            }
        }

        atualizarArrastoElasticoNoMovimento(e) {
            if (!this.#rangeAncoraArrastoElastico) return;
            const infoHover = this.#deps.obterRangePalavraOuBlocoNoPonto(e.clientX, e.clientY);
            if (!infoHover || !infoHover.range) return;

            const hoverRange = infoHover.range;
            const selection = window.getSelection();
            if (!selection) return;

            try {
                const novoRange = document.createRange();
                const compInicio = this.#rangeAncoraArrastoElastico.compareBoundaryPoints(Range.START_TO_START, hoverRange);
                const compFim = this.#rangeAncoraArrastoElastico.compareBoundaryPoints(Range.END_TO_END, hoverRange);

                if (compInicio <= 0 && compFim <= 0) {
                    novoRange.setStart(this.#rangeAncoraArrastoElastico.startContainer, this.#rangeAncoraArrastoElastico.startOffset);
                    novoRange.setEnd(hoverRange.endContainer, hoverRange.endOffset);
                } else if (compInicio >= 0 && compFim >= 0) {
                    novoRange.setStart(hoverRange.startContainer, hoverRange.startOffset);
                    novoRange.setEnd(this.#rangeAncoraArrastoElastico.endContainer, this.#rangeAncoraArrastoElastico.endOffset);
                } else {
                    novoRange.setStart(hoverRange.startContainer, hoverRange.startOffset);
                    novoRange.setEnd(hoverRange.endContainer, hoverRange.endOffset);
                }

                selection.removeAllRanges();
                selection.addRange(novoRange);
            } catch (_) { }
        }

        async tentarSelecionarTabelaLinhaOuColuna(e) {
            const alvo = e.target;
            if (!alvo || typeof alvo.closest !== 'function') return false;

            const celula = alvo.closest('td, th');
            if (!celula) return false;
            const tabela = celula.closest('table');
            if (!tabela) return false;
            const linhaTr = celula.closest('tr');

            const modoAcumulador = (e.ctrlKey && e.altKey);
            const rectLinha = linhaTr ? linhaTr.getBoundingClientRect() : null;
            const clicouNaBordaEsquerdaDaLinha = rectLinha && (e.clientX - rectLinha.left) <= 14;
            const ehCabecalhoTh = celula.tagName.toUpperCase() === 'TH';
            const acumulador = this.#deps.acumulador;
            const cExt = (typeof window !== 'undefined' && window.JusGovConstantes) ? window.JusGovConstantes : {};
            const rx = cExt.EXPRESSOES_REGULARES || {};
            const validador = (typeof this.#deps.obterValidador === 'function') ? this.#deps.obterValidador() : this.#deps.validador;

            if (modoAcumulador && acumulador && typeof acumulador.acumularSelecaoTabelaPorColunasOuLinhas === 'function' &&
                (ehCabecalhoTh || clicouNaBordaEsquerdaDaLinha || e.shiftKey)) {
                const modoTab = clicouNaBordaEsquerdaDaLinha ? 'LINHA' : 'COLUNA';
                const alvoTab = clicouNaBordaEsquerdaDaLinha ? linhaTr : celula;
                const resTab = acumulador.acumularSelecaoTabelaPorColunasOuLinhas(alvoTab, modoTab, e.shiftKey);
                if (resTab) {
                    await this.#deps.gravarNaAreaDeTransferencia(resTab.consolidado || '', null);
                    if (resTab.consolidado && typeof this.#deps.registrarEstatisticaOperacional === 'function') {
                        this.#deps.registrarEstatisticaOperacional(false);
                    }
                    if (validador) {
                        const rangeRef = document.createRange();
                        rangeRef.selectNodeContents(alvoTab);
                        const numIntervalos = resTab.quantidade !== undefined ? resTab.quantidade : 0;
                        const numColunas = resTab.colunas !== undefined ? resTab.colunas : numIntervalos;
                        const numLinhas = resTab.linhas !== undefined ? resTab.linhas : numIntervalos;
                        const numCelulas = resTab.celulas !== undefined ? resTab.celulas : (numColunas * numLinhas);
                        const numCaracteres = resTab.caracteres !== undefined ? resTab.caracteres : (resTab.consolidado ? resTab.consolidado.length : 0);
                        const estatisticaTabela = modoTab === 'COLUNA'
                            ? `TABELA: ${numIntervalos} ${numIntervalos === 1 ? 'intervalo' : 'intervalos'} | ${numColunas} ${numColunas === 1 ? 'coluna' : 'colunas'} (${numCelulas} celulas) | ${numCaracteres} caracteres`
                            : `TABELA: ${numIntervalos} ${numIntervalos === 1 ? 'intervalo' : 'intervalos'} | ${numLinhas} ${numLinhas === 1 ? 'linha' : 'linhas'} (${numCelulas} celulas) | ${numCaracteres} caracteres`;
                        validador.projetarAlertaVisual(rangeRef, estatisticaTabela, false);
                    }
                    return true;
                }
            }

            if (!modoAcumulador && clicouNaBordaEsquerdaDaLinha && linhaTr) {
                const celulasVisiveis = this.#coletarCelulasVisiveisDiretasDaLinha(linhaTr, rx);
                if (celulasVisiveis.length > 0) {
                    const separadorTabelas = (typeof this.#deps.obterSeparadorTabelas === 'function') ? this.#deps.obterSeparadorTabelas() : ';';
                    const sepLinha = separadorTabelas === '\t' ? '\t' : (separadorTabelas === ';' ? '; ' : ' | ');
                    const textoLinha = celulasVisiveis.join(sepLinha);
                    const rangeLinha = document.createRange();
                    rangeLinha.selectNodeContents(linhaTr);
                    await this.#deps.aplicarSelecaoECopiar(rangeLinha, false, textoLinha);
                    return true;
                }
            }

            return false;
        }
    }

    Object.freeze(ProgressaoAtalhosSelecao.prototype);
    window.JusGovProgressaoAtalhosSelecao = Object.freeze(ProgressaoAtalhosSelecao);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_progressao";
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
            origem: "src/mod-copia/copia-progressao.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
