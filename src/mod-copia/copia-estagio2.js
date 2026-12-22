/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-estagio2.js
- Hash: f5d0e7db54cbd508eee7891701e4f9df
- Sign: 026a174f391565330b1b48f95ca923dc14795f56a2e3eb2163b66e9a5c69a712
- ============================================================================ */

/*
 * CLASSE: EstagioExpressoes
 * 
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-estagio2.js
 * - Classe Exportada: EstagioExpressoes (window.JusGovEstagioExpressoes)
 * - Métodos Públicos: tentarExpandirBlocoMaiusculasComQuebraSuave(texto, idx), tentarExpandirPadraoJuridico(texto, idx, forcarCompostos, ehDuploClique), extrairPalavraSobCursor(texto, idx), linhaEhTodaMaiuscula(strLinha)
 * - Dependências Injetadas: window.JusGovConstantes (CATALOGO_PADROES_JURIDICOS, EXPRESSOES_REGULARES, TABELA_MASCARA_ASCII)
 * - Regras / Seções: Regra 2.2 (Estágio 2), Seção 6.5, Seção 6.36, BUG-06, Seção 6.60, Seção 6.64 (blindagem POO)
 * 
 * FINALIDADE:
 * Implementação do Estágio 2 do Motor de Expansão Contextual:
 * - Entidades Forenses Compostas do Catálogo Jurídico (CPF, CNPJ, CNJ, PJe IDs, OAB, Leis/Artigos,
 *   Datas e Horários, Moedas com extenso, Coordenadas GPS, Chaves NFe).
 * - Blocos contíguos em LETRAS MAIÚSCULAS com suporte a quebras suaves de linha (ex: títulos e cabeçalhos).
 * - Blocos destacados por formatação inline (<b>, <i>, <u>, <s>, <mark>, etc.) ou background CSS diferenciado.
 * 
 * REGRAS DE NEGÓCIO E PORQUÊS:
 * 1. Padrões Compostos: Quando forçado (duplo clique, clique em espaço ou rótulo), captura
 *    a expressão inteira ("Art. 1.022, II, do CPC", "R$ 1.500,00 (mil e quinhentos reais)").
 * 2. Precedência de Data/Hora: Em "23/10/2026 10:14:18", 1 clique na data seleciona a data,
 *    1 clique no horário seleciona a hora, e clique no espaço/conector ou 2 cliques seleciona ambos.
 * 3. Tag <mark> e Destaques Inline: Contêineres de marca-texto ou tags inline selecionam o bloco
 *    destacado integral sem transbordar para espaços conectores externos.
 * 
 * DOCUMENTAÇÃO RELACIONADA:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Regra 2.2: Estágio 2 - Expressões Compostas)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Seção 3.2: Estágio 2)
 * - docs/05_DECISOES_ARQUITETURAIS_ADR.md (ADR-004: Modularização em Classes POO)
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovEstagioExpressoes) {
        return;
    }

    class EstagioExpressoes {
        #constantes;

        constructor(constantes = null) {
            this.#constantes = constantes || (typeof window !== 'undefined' && window.JusGovConstantes ? window.JusGovConstantes : {});
        }

        eAlfanumericoUnicode(ch) {
            if (typeof this.#constantes.eAlfanumericoUnicode === 'function') return this.#constantes.eAlfanumericoUnicode(ch);
            if (!ch) return false;
            const c = ch.charCodeAt(0);
            const tab = this.#constantes.TABELA_MASCARA_ASCII;
            const masc = this.#constantes.MASCARA_CARACTERE || {};
            if (tab && c < 128) return (tab[c] & (masc.DIGITO | masc.LETRA_ASCII)) !== 0;
            return /[\p{L}\p{N}]/u.test(ch);
        }

        eEspacoBranco(ch) {
            if (typeof this.#constantes.eEspacoBranco === 'function') return this.#constantes.eEspacoBranco(ch);
            if (!ch) return false;
            const c = ch.charCodeAt(0);
            const tab = this.#constantes.TABELA_MASCARA_ASCII;
            const masc = this.#constantes.MASCARA_CARACTERE || {};
            if (tab && c < 128) return (tab[c] & masc.ESPACO_BRANCO) !== 0;
            return c === 160 || /\s/.test(ch);
        }

        eQuebraDeLinha(ch) {
            return typeof this.#constantes.eQuebraDeLinha === 'function' ? this.#constantes.eQuebraDeLinha(ch) : (ch === '\n' || ch === '\r');
        }

        ePontuacaoFim(ch) {
            if (typeof this.#constantes.ePontuacaoFim === 'function') return this.#constantes.ePontuacaoFim(ch);
            if (!ch) return false;
            const c = ch.charCodeAt(0);
            const tab = this.#constantes.TABELA_MASCARA_ASCII;
            const masc = this.#constantes.MASCARA_CARACTERE || {};
            if (tab && c < 128) return (tab[c] & masc.PONTUACAO_FIM) !== 0;
            return c === 8212 || c === 8211 || c === 8230;
        }

        linhaEhTodaMaiuscula(strLinha) {
            if (!strLinha) return false;
            const limpa = strLinha.trim();
            if (limpa.length < 2) return false;
            const rx = this.#constantes.EXPRESSOES_REGULARES || {};
            const rxLetra = rx.CHAR_LETRA_GERAL || /\p{L}/u;
            const rxMinuscula = rx.CHAR_LETRA_MINUSCULA || /\p{Ll}/u;
            return rxLetra.test(limpa) && !rxMinuscula.test(limpa);
        }

        extrairPalavraSobCursor(texto, idx) {
            if (idx < 0 || idx >= texto.length) return '';
            let pos = idx;
            if (!this.eAlfanumericoUnicode(texto[pos]) && pos > 0 && this.eAlfanumericoUnicode(texto[pos - 1])) {
                pos--;
            }
            if (!this.eAlfanumericoUnicode(texto[pos])) return '';

            let ini = pos;
            while (ini > 0 && (this.eAlfanumericoUnicode(texto[ini - 1]) || texto[ini - 1] === '\u00BA' || texto[ini - 1] === '\u00B0')) {
                ini--;
            }
            let fim = pos + 1;
            while (fim < texto.length && (this.eAlfanumericoUnicode(texto[fim]) || texto[fim] === '\u00BA' || texto[fim] === '\u00AA' || texto[fim] === '\u00B0')) {
                fim++;
            }
            return texto.substring(ini, fim);
        }

        tentarExpandirBlocoMaiusculasComQuebraSuave(texto, idx) {
            if (!texto || typeof idx !== 'number' || idx < 0 || idx > texto.length) return null;

            /* BUG-83 / Seção 6.195: Toda procura de blocos (maiúsculas, negrito, etc.) é restrita
             * estritamente à linha ou parágrafo corrente, parando imediatamente em qualquer quebra de linha antes ou depois. */
            let iniLinha = Math.min(idx, texto.length);
            while (iniLinha > 0 && !this.eQuebraDeLinha(texto[iniLinha - 1])) {
                iniLinha--;
            }
            let fimLinha = Math.max(0, Math.min(idx, texto.length));
            while (fimLinha < texto.length && !this.eQuebraDeLinha(texto[fimLinha])) {
                fimLinha++;
            }

            const rx = this.#constantes.EXPRESSOES_REGULARES || {};
            if (rx.SEQUENCIA_PALAVRAS_MAIUSCULAS) {
                /* EST-01: Executa apenas na fatia da linha atual com guarda anti-loop de largura zero */
                const fatiaLinhaM = texto.substring(iniLinha, fimLinha);
                const regexSeqMaiusculas = new RegExp(rx.SEQUENCIA_PALAVRAS_MAIUSCULAS.source, 'gu');
                let mSeq;
                while ((mSeq = regexSeqMaiusculas.exec(fatiaLinhaM)) !== null) {
                    if (mSeq[0].length === 0) { regexSeqMaiusculas.lastIndex++; continue; }
                    const iniSeq = iniLinha + mSeq.index;
                    const fimSeq = iniSeq + mSeq[0].length;
                    if (fimSeq <= iniSeq) continue;
                    if (idx >= (iniSeq - 1) && idx <= (fimSeq + 1)) {
                        const trecho = texto.substring(iniSeq, fimSeq).trim();
                        const temPeloMenosDuasLetrasSeguidas = rx.CONTEM_DUAS_PALAVRAS_MAIUSCULAS
                            ? rx.CONTEM_DUAS_PALAVRAS_MAIUSCULAS.test(trecho)
                            : trecho.indexOf(' ') !== -1;
                        if (temPeloMenosDuasLetrasSeguidas) {
                            let iniLimpo = iniSeq;
                            let fimLimpo = fimSeq;
                            while (iniLimpo < fimLimpo && this.eEspacoBranco(texto[iniLimpo])) iniLimpo++;
                            while (fimLimpo > iniLimpo && this.eEspacoBranco(texto[fimLimpo - 1])) fimLimpo--;
                            if (fimLimpo > iniLimpo) {
                                return { inicio: iniLimpo, fim: fimLimpo };
                            }
                        }
                    }
                }
            }

            const linhaAtual = texto.substring(iniLinha, fimLinha);
            if (!this.linhaEhTodaMaiuscula(linhaAtual)) {
                return null;
            }

            let iniBloco = iniLinha;
            let fimBloco = fimLinha;
            while (iniBloco < fimBloco && this.eEspacoBranco(texto[iniBloco])) iniBloco++;
            while (fimBloco > iniBloco && this.eEspacoBranco(texto[fimBloco - 1])) fimBloco--;

            return (fimBloco > iniBloco) ? { inicio: iniBloco, fim: fimBloco } : null;
        }

        tentarExpandirBlocoFormatadoDestaque(mapa, idx) {
            if (!mapa || !Array.isArray(mapa.segmentos) || mapa.segmentos.length === 0) return null;

            const idxGlobal = idx + mapa.deslocamentoJanela;
            const blocoBase = mapa.bloco;
            const TAGS_DESTAQUE = new Set([
                'B', 'STRONG', 'I', 'EM', 'DFN', 'VAR', 'U', 'INS', 'MARK', 'S', 'STRIKE', 'DEL', 'SUP', 'SUB', 'CODE', 'KBD', 'SAMP', 'CITE', 'Q', 'ABBR'
            ]);

            /* SEL-10: Usa defaultView/ownerDocument do blocoBase para funcionar tambem em iframes same-origin */
            const docBase = (blocoBase && blocoBase.ownerDocument) || (typeof document !== 'undefined' ? document : null);
            const winBase = (docBase && docBase.defaultView) || (typeof window !== 'undefined' ? window : null);
            let pesoBase = 400;
            let italicoBase = false;
            let sublinhadoBase = false;
            let bgBase = '';
            try {
                if (blocoBase && blocoBase.nodeType === Node.ELEMENT_NODE && winBase && typeof winBase.getComputedStyle === 'function') {
                    const stBase = winBase.getComputedStyle(blocoBase);
                    if (stBase) {
                        pesoBase = parseInt(stBase.fontWeight, 10) || (stBase.fontWeight === 'bold' ? 700 : 400);
                        italicoBase = stBase.fontStyle === 'italic' || stBase.fontStyle === 'oblique';
                        const decBase = (stBase.textDecorationLine || stBase.textDecoration || '').toLowerCase();
                        sublinhadoBase = decBase.indexOf('underline') !== -1 || decBase.indexOf('line-through') !== -1;
                        bgBase = stBase.backgroundColor || '';
                    }
                }
            } catch (_) { }

            const verificarDestaqueSegmento = (seg) => {
                if (!seg || seg.ehBr || !seg.no) return { destacado: false, porTagInline: false };
                let atual = seg.no.parentElement;
                let porTagInline = false;

                while (atual && atual !== blocoBase && (!docBase || (atual !== docBase.body && atual !== docBase.documentElement))) {
                    if (TAGS_DESTAQUE.has(atual.tagName)) {
                        porTagInline = true;
                        break;
                    }
                    atual = atual.parentElement;
                }
                if (porTagInline) {
                    return { destacado: true, porTagInline: true };
                }

                const elPai = seg.no.parentElement;
                if (!elPai || elPai === blocoBase) return { destacado: false, porTagInline: false };
                if (elPai.classList && elPai.classList.contains('sample-token')) {
                    return { destacado: false, porTagInline: false };
                }

                try {
                    const st = (winBase && typeof winBase.getComputedStyle === 'function') ? winBase.getComputedStyle(elPai) : null;
                    if (st) {
                        const peso = parseInt(st.fontWeight, 10) || (st.fontWeight === 'bold' || st.fontWeight === 'bolder' ? 700 : 400);
                        const fam = (st.fontFamily || '').toLowerCase();
                        const ehNegritoCss = (peso >= 600 && pesoBase < 600) || (fam.indexOf('bold') !== -1);
                        const ehItalicoCss = ((st.fontStyle === 'italic' || st.fontStyle === 'oblique') && !italicoBase) || (fam.indexOf('italic') !== -1);
                        const dec = (st.textDecorationLine || st.textDecoration || '').toLowerCase();
                        const ehSublinhadoCss = (dec.indexOf('underline') !== -1 || dec.indexOf('line-through') !== -1) && !sublinhadoBase;
                        const bg = st.backgroundColor || '';
                        const ehMarcaTextoCss = Boolean(bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent' && bg !== bgBase);

                        if (ehNegritoCss || ehItalicoCss || ehSublinhadoCss || ehMarcaTextoCss) {
                            return { destacado: true, porTagInline: false };
                        }
                    }
                } catch (_) { }

                return { destacado: false, porTagInline: false };
            };

            const segmentoEhApenasEspacoConector = (seg) => {
                if (!seg || seg.ehBr || !seg.no) return false;
                const v = seg.no.nodeValue || '';
                if (v.indexOf('\n') !== -1 || v.indexOf('\r') !== -1) return false;
                return v.trim().length === 0;
            };

            let idxSegAlvo = -1;
            for (let i = 0; i < mapa.segmentos.length; i++) {
                const s = mapa.segmentos[i];
                if (idxGlobal >= s.inicioGlobal && idxGlobal <= s.fimGlobal) {
                    idxSegAlvo = i;
                    const infoS = verificarDestaqueSegmento(s);
                    if (infoS.destacado) break;
                }
            }
            if (idxSegAlvo === -1) return null;

            let infoAlvo = verificarDestaqueSegmento(mapa.segmentos[idxSegAlvo]);
            if (!infoAlvo.destacado && segmentoEhApenasEspacoConector(mapa.segmentos[idxSegAlvo])) {
                const infoAnt = idxSegAlvo > 0 ? verificarDestaqueSegmento(mapa.segmentos[idxSegAlvo - 1]) : { destacado: false };
                const infoProx = (idxSegAlvo + 1) < mapa.segmentos.length ? verificarDestaqueSegmento(mapa.segmentos[idxSegAlvo + 1]) : { destacado: false };
                if (infoAnt.destacado && infoProx.destacado) {
                    infoAlvo = { destacado: true, porTagInline: infoAnt.porTagInline || infoProx.porTagInline };
                } else if (infoAnt.destacado) {
                    idxSegAlvo = idxSegAlvo - 1;
                    infoAlvo = infoAnt;
                } else if (infoProx.destacado) {
                    idxSegAlvo = idxSegAlvo + 1;
                    infoAlvo = infoProx;
                }
            }
            if (!infoAlvo.destacado) return null;

            let segIni = idxSegAlvo;
            let usouTagInline = infoAlvo.porTagInline;
            while (segIni > 0) {
                const sAnt = mapa.segmentos[segIni - 1];
                const infoAnt = verificarDestaqueSegmento(sAnt);
                if (infoAnt.destacado) {
                    if (infoAnt.porTagInline) usouTagInline = true;
                    segIni--;
                } else if (segmentoEhApenasEspacoConector(sAnt) && segIni >= 2) {
                    const infoAntesEspaco = verificarDestaqueSegmento(mapa.segmentos[segIni - 2]);
                    if (infoAntesEspaco.destacado) {
                        if (infoAntesEspaco.porTagInline) usouTagInline = true;
                        segIni -= 2;
                    } else {
                        break;
                    }
                } else {
                    break;
                }
            }

            let segFim = idxSegAlvo;
            while ((segFim + 1) < mapa.segmentos.length) {
                const sProx = mapa.segmentos[segFim + 1];
                const infoProx = verificarDestaqueSegmento(sProx);
                if (infoProx.destacado) {
                    if (infoProx.porTagInline) usouTagInline = true;
                    segFim++;
                } else if (segmentoEhApenasEspacoConector(sProx) && (segFim + 2) < mapa.segmentos.length) {
                    const infoDepoisEspaco = verificarDestaqueSegmento(mapa.segmentos[segFim + 2]);
                    if (infoDepoisEspaco.destacado) {
                        if (infoDepoisEspaco.porTagInline) usouTagInline = true;
                        segFim += 2;
                    } else {
                        break;
                    }
                } else {
                    break;
                }
            }

            let iniLocal = Math.max(0, mapa.segmentos[segIni].inicioGlobal - mapa.deslocamentoJanela);
            let fimLocal = Math.min(mapa.texto.length, mapa.segmentos[segFim].fimGlobal - mapa.deslocamentoJanela);

            /* BUG-83 / Seção 6.195: Restringir qualquer bloco formatado (negrito, itálico, sublinhado, combinações)
             * estritamente à linha/parágrafo corrente do clique, sem atravessar quebras de linha antes ou depois. */
            let iniLinha = Math.min(Math.max(0, idx), mapa.texto.length);
            while (iniLinha > 0 && !this.eQuebraDeLinha(mapa.texto[iniLinha - 1])) {
                iniLinha--;
            }
            let fimLinha = Math.max(0, Math.min(idx, mapa.texto.length));
            while (fimLinha < mapa.texto.length && !this.eQuebraDeLinha(mapa.texto[fimLinha])) {
                fimLinha++;
            }
            if (iniLocal < iniLinha) iniLocal = iniLinha;
            if (fimLocal > fimLinha) fimLocal = fimLinha;

            while (iniLocal < fimLocal && (this.eEspacoBranco(mapa.texto[iniLocal]) || this.eQuebraDeLinha(mapa.texto[iniLocal]))) {
                iniLocal++;
            }
            while (fimLocal > iniLocal && (this.eEspacoBranco(mapa.texto[fimLocal - 1]) || this.eQuebraDeLinha(mapa.texto[fimLocal - 1]) || this.ePontuacaoFim(mapa.texto[fimLocal - 1]))) {
                fimLocal--;
            }

            if (fimLocal <= iniLocal) return null;

            const trechoDestacado = mapa.texto.substring(iniLocal, fimLocal).trim();
            if (!usouTagInline && !/\S+\s+\S+/.test(trechoDestacado)) {
                return null;
            }

            if (!usouTagInline && iniLocal === 0 && fimLocal >= mapa.texto.trim().length) {
                return null;
            }

            return { inicio: iniLocal, fim: fimLocal };
        }

        tentarExpandirPadraoComposto(texto, idx, forcarCompostos = false, ehDuploClique = false) {
            const catalogo = this.#constantes.CATALOGO_PADROES_JURIDICOS || [];
            const rx = this.#constantes.EXPRESSOES_REGULARES || {};

            const palavraSobCursor = this.extrairPalavraSobCursor(texto, idx);
            const clicouEmRotuloInicial = palavraSobCursor.length > 0 && rx.PALAVRA_ROTULO_INICIAL && rx.PALAVRA_ROTULO_INICIAL.test(palavraSobCursor);
            const clicouEmConectorIntervalo = palavraSobCursor.length > 0 && rx.PALAVRA_CONECTORA_INTERVALO && rx.PALAVRA_CONECTORA_INTERVALO.test(palavraSobCursor);

            let iniLinhaPadrao = Math.min(Math.max(0, idx), texto.length);
            while (iniLinhaPadrao > 0 && !this.eQuebraDeLinha(texto[iniLinhaPadrao - 1])) {
                iniLinhaPadrao--;
            }
            let fimLinhaPadrao = Math.max(0, Math.min(idx, texto.length));
            while (fimLinhaPadrao < texto.length && !this.eQuebraDeLinha(texto[fimLinhaPadrao])) {
                fimLinhaPadrao++;
            }

            const finalizarMatchSemTransbordo = (iniBruto, fimBruto, nomeGrupo, supShift) => {
                /* BUG-83 / Seção 6.195: Toda procura de blocos (verificáveis numericamente ou não) é restrita
                 * estritamente à mesma linha ou parágrafo, parando na nova linha antes ou depois. */
                let ini = Math.max(iniLinhaPadrao, iniBruto);
                let fim = Math.min(fimLinhaPadrao, fimBruto);
                while (ini < fim && (this.eEspacoBranco(texto[ini]) || this.eQuebraDeLinha(texto[ini]))) {
                    ini++;
                }
                while (fim > ini && (this.eEspacoBranco(texto[fim - 1]) || this.eQuebraDeLinha(texto[fim - 1]))) {
                    fim--;
                }
                if (nomeGrupo === 'LEGISLACAO_JURISPRUDENCIA_E_ATOS' || nomeGrupo === 'INTERVALOS_E_REFERENCIAS_ID_FOLHAS') {
                    const trechoAtual = texto.substring(ini, fim);
                    const mSufixoSolto = trechoAtual.match(/(?:[\s,;:\-]+(?:e|ou|c\/c|cumulado\s+com|combinado\s+com|de|do|da|dos|das|no|na|nos|nas|ao|aos|a|o|as|os|em|por|para|com))+$/iu);
                    if (mSufixoSolto && mSufixoSolto[0].length < trechoAtual.length) {
                        fim -= mSufixoSolto[0].length;
                    }
                    while (fim > ini && (this.eEspacoBranco(texto[fim - 1]) || this.eQuebraDeLinha(texto[fim - 1]) || texto[fim - 1] === ',' || texto[fim - 1] === ';' || texto[fim - 1] === ':')) {
                        fim--;
                    }
                }
                if (ini >= fim || idx < ini || idx > fim) return null;
                return { inicio: ini, fim, grupo: nomeGrupo, suportaFiltroShift: supShift };
            };

            for (let g = 0; g < catalogo.length; g++) {
                const grupo = catalogo[g];
                const suportaShift = Boolean(grupo.suportaFiltroShiftDigitos);

                if (grupo.exigeEspacoOuDuploClique && !forcarCompostos && !clicouEmRotuloInicial && !clicouEmConectorIntervalo) {
                    continue;
                }

                for (let r = 0; r < grupo.regexes.length; r++) {
                    const padraoOriginal = grupo.regexes[r];
                    /* EST-01: Garante flag 'g' + guarda de largura zero + corte antecipado apos fimLinhaPadrao */
                    const flagsSeg = padraoOriginal.flags && padraoOriginal.flags.includes('g')
                        ? padraoOriginal.flags
                        : ((padraoOriginal.flags || '') + 'g');
                    const regex = new RegExp(padraoOriginal.source, flagsSeg);
                    let match;

                    while ((match = regex.exec(texto)) !== null) {
                        const textoMatch = match[0];
                        if (textoMatch.length === 0) { regex.lastIndex++; continue; }
                        const inicioMatch = match.index;
                        if (inicioMatch > fimLinhaPadrao) break;
                        const fimMatch = inicioMatch + textoMatch.length;

                        if (idx < inicioMatch || idx > fimMatch) continue;
                        const idxRelativo = idx - inicioMatch;

                        if (grupo.grupo === 'FINANCEIRO_E_DECIMAIS' && !textoMatch.endsWith('%')) {
                            const idxAbrePar = textoMatch.indexOf('(');

                            if (idxAbrePar !== -1) {
                                if (idxRelativo > idxAbrePar) {
                                    continue;
                                }

                                const textoAntesPar = textoMatch.substring(0, idxAbrePar).trimEnd();
                                const compValor = textoAntesPar.length;

                                if (ehDuploClique || (idxRelativo >= compValor && idxRelativo <= idxAbrePar)) {
                                    const resFin = finalizarMatchSemTransbordo(inicioMatch, fimMatch, grupo.grupo, suportaShift);
                                    if (resFin) return resFin;
                                    continue;
                                }

                                const matchPrefixoRS = rx.PREFIXO_MOEDA_RS ? textoAntesPar.match(rx.PREFIXO_MOEDA_RS) : null;
                                if (matchPrefixoRS) {
                                    const compPrefixoRS = matchPrefixoRS[0].length;
                                    if (idxRelativo < compPrefixoRS) {
                                        const resFin = finalizarMatchSemTransbordo(inicioMatch, inicioMatch + compValor, grupo.grupo, suportaShift);
                                        if (resFin) return resFin;
                                        continue;
                                    }
                                    const resFin = finalizarMatchSemTransbordo(inicioMatch + compPrefixoRS, inicioMatch + compValor, grupo.grupo, suportaShift);
                                    if (resFin) return resFin;
                                    continue;
                                }
                                const resFin = finalizarMatchSemTransbordo(inicioMatch, inicioMatch + compValor, grupo.grupo, suportaShift);
                                if (resFin) return resFin;
                                continue;
                            } else {
                                const matchPrefixoRS = rx.PREFIXO_MOEDA_RS ? textoMatch.match(rx.PREFIXO_MOEDA_RS) : null;
                                if (matchPrefixoRS) {
                                    const compPrefixoRS = matchPrefixoRS[0].length;
                                    if (ehDuploClique || forcarCompostos || idxRelativo < compPrefixoRS) {
                                        const resFin = finalizarMatchSemTransbordo(inicioMatch, fimMatch, grupo.grupo, suportaShift);
                                        if (resFin) return resFin;
                                        continue;
                                    }
                                    const resFin = finalizarMatchSemTransbordo(inicioMatch + compPrefixoRS, fimMatch, grupo.grupo, suportaShift);
                                    if (resFin) return resFin;
                                    continue;
                                }
                                const resFin = finalizarMatchSemTransbordo(inicioMatch, fimMatch, grupo.grupo, suportaShift);
                                if (resFin) return resFin;
                                continue;
                            }
                        }

                        if (grupo.grupo === 'INTERVALOS_E_REFERENCIAS_ID_FOLHAS') {
                            const idxAbrePar = textoMatch.indexOf('(');
                            if (idxAbrePar !== -1 && rx.INICIO_DIGITO && rx.INICIO_DIGITO.test(textoMatch)) {
                                const trechoAnterior = texto.substring(Math.max(0, inicioMatch - 6), inicioMatch);
                                if (rx.SUFIXO_MOEDA_RS_ANTERIOR && rx.SUFIXO_MOEDA_RS_ANTERIOR.test(trechoAnterior)) {
                                    continue;
                                }
                                if (idxRelativo > idxAbrePar) {
                                    continue;
                                }
                                const textoAntesPar = textoMatch.substring(0, idxAbrePar).trimEnd();
                                const compNum = textoAntesPar.length;
                                if (ehDuploClique || (idxRelativo >= compNum && idxRelativo <= idxAbrePar)) {
                                    const resInt = finalizarMatchSemTransbordo(inicioMatch, fimMatch, grupo.grupo, suportaShift);
                                    if (resInt) return resInt;
                                    continue;
                                }
                                const resInt = finalizarMatchSemTransbordo(inicioMatch, inicioMatch + compNum, grupo.grupo, suportaShift);
                                if (resInt) return resInt;
                                continue;
                            }
                        }

                        if (grupo.grupo === 'DOCUMENTOS_PESSOAIS_FISCAIS_E_CIDADAO') {
                            const matchInssComEspecie = textoMatch.match(/^(\d{2})\/(\d{10}|\d{1,3}\.\d{3}\.\d{3}-\d)$/);
                            if (matchInssComEspecie) {
                                const idxBarra = textoMatch.indexOf('/');
                                if (ehDuploClique || forcarCompostos) {
                                    const resInss = finalizarMatchSemTransbordo(inicioMatch, fimMatch, grupo.grupo, suportaShift);
                                    if (resInss) return resInss;
                                    continue;
                                }
                                if (idxRelativo <= idxBarra) {
                                    const resInss = finalizarMatchSemTransbordo(inicioMatch, fimMatch, grupo.grupo, suportaShift);
                                    if (resInss) return resInss;
                                    continue;
                                }
                                if (idxRelativo > idxBarra) {
                                    const resInss = finalizarMatchSemTransbordo(inicioMatch + idxBarra + 1, fimMatch, grupo.grupo, suportaShift);
                                    if (resInss) return resInss;
                                    continue;
                                }
                            }
                        }

                        if (!forcarCompostos && !ehDuploClique && grupo.grupo === 'DATA_COM_HORARIO_CONTIGUO') {
                            if (rx.DATA_NUMERICA_COM_HORARIO &&
                                rx.DATA_NUMERICA_COM_HORARIO.test(textoMatch) &&
                                rx.SUFIXO_HORARIO_EM_DATA) {
                                const matchHorario = textoMatch.match(rx.SUFIXO_HORARIO_EM_DATA);
                                if (matchHorario) {
                                    const compDataSemHorario = matchHorario.index !== undefined ? matchHorario.index : (textoMatch.length - matchHorario[0].length);
                                    const matchRelHora = matchHorario[0].search(/\d{1,2}:\d{2}/);
                                    const idxInicioHora = compDataSemHorario + (matchRelHora >= 0 ? matchRelHora : matchHorario[0].length);

                                    if (idxRelativo < compDataSemHorario) {
                                        const resDt = finalizarMatchSemTransbordo(inicioMatch, inicioMatch + compDataSemHorario, grupo.grupo, suportaShift);
                                        if (resDt) return resDt;
                                        continue;
                                    }
                                    if (idxRelativo >= idxInicioHora) {
                                        const resTm = finalizarMatchSemTransbordo(inicioMatch + idxInicioHora, fimMatch, grupo.grupo, suportaShift);
                                        if (resTm) return resTm;
                                        continue;
                                    }
                                    const resComp = finalizarMatchSemTransbordo(inicioMatch, fimMatch, grupo.grupo, suportaShift);
                                    if (resComp) return resComp;
                                    continue;
                                }
                            }
                        }

                        if (!forcarCompostos && grupo.grupo === 'NUMERACOES_ID_E_PUBLICAS' && rx.PROTOCOLO_BARRA_ANO) {
                            const matchAtoBarra = textoMatch.match(rx.PROTOCOLO_BARRA_ANO);
                            if (matchAtoBarra) {
                                const idxBarra = textoMatch.indexOf('/');
                                if (idxRelativo < idxBarra) {
                                    const resAt = finalizarMatchSemTransbordo(inicioMatch, inicioMatch + idxBarra, grupo.grupo, suportaShift);
                                    if (resAt) return resAt;
                                    continue;
                                }
                                if (idxRelativo > idxBarra) {
                                    const resAt = finalizarMatchSemTransbordo(inicioMatch + idxBarra + 1, fimMatch, grupo.grupo, suportaShift);
                                    if (resAt) return resAt;
                                    continue;
                                }
                            }
                        }

                        const resFinal = finalizarMatchSemTransbordo(inicioMatch, fimMatch, grupo.grupo, suportaShift);
                        if (resFinal) return resFinal;
                    }
                }
            }

            if (forcarCompostos && rx.MULTIPLOS_NUMEROS_ESPACADOS) {
                const regexMultiNum = new RegExp(rx.MULTIPLOS_NUMEROS_ESPACADOS.source, 'gu');
                let mNum;
                while ((mNum = regexMultiNum.exec(texto)) !== null) {
                    if (mNum[0].length === 0) { regexMultiNum.lastIndex++; continue; }
                    const iniM = mNum.index;
                    if (iniM > fimLinhaPadrao) break;
                    const fimM = iniM + mNum[0].length;
                    if (idx >= iniM && idx <= fimM) {
                        const resMulti = finalizarMatchSemTransbordo(iniM, fimM, 'MULTIPLOS_NUMEROS_ESPACADOS', true);
                        if (resMulti) return resMulti;
                    }
                }
            }

            return null;
        }
    }

    Object.freeze(EstagioExpressoes.prototype);
    window.JusGovEstagioExpressoes = Object.freeze(EstagioExpressoes);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_estagio2";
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
            origem: "src/mod-copia/copia-estagio2.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
