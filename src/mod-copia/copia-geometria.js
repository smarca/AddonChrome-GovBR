/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-geometria.js
- Hash: e1c2a8653b6f6a0c69a0333d9e26885f
- Sign: 7d8268bdaeed2bd89989709107da7511accad9022975aaf604f14881167c1265
- ============================================================================ */

/*
 * CLASSE: GeometriaDOM
 * 
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-geometria.js
 * - Classe Exportada: GeometriaDOM (window.JusGovGeometriaDOM)
 * - Métodos Públicos: obterBlocoAncestralContextual(noAlvo), obterPontoDoClique(x, y, docRef), localizarPontoTextoDentroDeElemento(elRaiz, x, y), construirMapaTextoBlocoComJanela(noAlvo, offsetNoAlvo), criarRangeDOMAPartirDeIndices(mapa, inicioRel, fimRel)
 * - Regras / Seções: Diretrizes 11/14/15, Seção 4 (Hot-Paths DOM e janela +-1000 chars), ADR-003/004, Seção 6.64 (blindagem POO)
 * 
 * FINALIDADE:
 * Resolução geométrica do ponto de clique no viewport (`caretRangeFromPoint`),
 * mapeamento linear de blocos ancestrais com janela deslizante O(1) de +-1000 caracteres,
 * segmentação de nós de texto do DOM e conversão bidirecional entre índices textuais e `Range`.
 * 
 * DOCUMENTAÇÃO RELACIONADA:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Diretrizes 11, 14 e 15)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Seção 4: Hot-Paths DOM e Geometria)
 * - docs/05_DECISOES_ARQUITETURAIS_ADR.md (ADR-003: Bitmask O(1) e ADR-004: Classes POO)
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovGeometriaDOM) {
        return;
    }

    const TAGS_BLOCO_CONTAINER = new Set([
        'P', 'DIV', 'TD', 'TH', 'LI', 'UL', 'OL', 'BLOCKQUOTE', 'PRE',
        'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'ARTICLE', 'SECTION', 'HEADER', 'FOOTER', 'DD', 'DT', 'TR',
        'BUTTON', 'SUMMARY', 'LABEL', 'NAV', 'MAIN', 'ASIDE'
    ]);

    const TAGS_SUBBLOCO_QUEBRA = new Set([
        'P', 'DIV', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
        'BLOCKQUOTE', 'PRE', 'TR', 'HR', 'SECTION', 'ARTICLE', 'DD', 'DT'
    ]);

    /* BUG-66: Seletores de controles/rótulos de interface nos quais cliques fora do alvo nunca devem entrar por fallback geométrico */
    const SELETOR_CONTROLE_OU_ROTULO_INTERATIVO = 'label, button, a[href], input, select, textarea, option, summary, [role="button"], [role="checkbox"], [role="radio"], [role="switch"], [role="option"], [role="tab"]';

    function pertenceAControleOuRotuloInterativo(no, raizLimite = null) {
        let atual = (no && no.nodeType === Node.TEXT_NODE) ? no.parentElement : no;
        while (atual && atual !== raizLimite) {
            if (typeof atual.matches === 'function' && atual.matches(SELETOR_CONTROLE_OU_ROTULO_INTERATIVO)) {
                return true;
            }
            atual = atual.parentElement;
        }
        return false;
    }

    function isQuebraOuEspaco(ch) {
        return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\u00A0';
    }

    class GeometriaDOM {
        /**
         * Localiza o elemento ancestral semântico de bloco que contém o nó clicado.
         */
        obterBlocoAncestralContextual(noAlvo) {
            if (!noAlvo) return document.body || document.documentElement;
            let atual = (noAlvo.nodeType === Node.ELEMENT_NODE) ? noAlvo : noAlvo.parentElement;
            const docOwner = (noAlvo.ownerDocument) || document;

            while (atual && atual !== docOwner.body && atual !== docOwner.documentElement) {
                if (TAGS_BLOCO_CONTAINER.has(atual.tagName)) {
                    return atual;
                }
                atual = atual.parentElement;
            }
            return docOwner.body || docOwner.documentElement || document.body || document.documentElement;
        }

        /**
         * Resolve o ponto de clique no DOM a partir de coordenadas físicas (x, y).
         */
        obterPontoDoClique(x, y, docRef = null) {
            const doc = docRef || document;
            const elSobPonto = (doc && typeof doc.elementFromPoint === 'function')
                ? doc.elementFromPoint(x, y)
                : null;

            let no = null;
            let offset = 0;

            if (doc && typeof doc.caretRangeFromPoint === 'function') {
                const r = doc.caretRangeFromPoint(x, y);
                if (r) {
                    no = r.startContainer;
                    offset = r.startOffset;
                }
            } else if (doc && typeof doc.caretPositionFromPoint === 'function') {
                const pos = doc.caretPositionFromPoint(x, y);
                if (pos) {
                    no = pos.offsetNode;
                    offset = pos.offset;
                }
            }

            const elControleSobPonto = (elSobPonto && typeof elSobPonto.closest === 'function')
                ? elSobPonto.closest(SELETOR_CONTROLE_OU_ROTULO_INTERATIVO)
                : null;

            /* COP-18: Descarta nos internos de overlays da propria extensao (data-jusgov-ignore="true") devolvidos por caretRangeFromPoint */
            const elNoRef = (no && no.nodeType === Node.TEXT_NODE) ? no.parentElement : no;
            if (elNoRef && typeof elNoRef.closest === 'function' && elNoRef.closest('[data-jusgov-ignore="true"]')) {
                no = null;
                offset = 0;
            }

            /* BUG-66: Se o ponteiro está fisicamente fora de <label>/controle (ex.: margem/espaço vazio de <td> ou <div>),
             * descartar TextNode interno de controle/rótulo devolvido por magnetismo de caretRangeFromPoint. */
            if (no && no.nodeType === Node.TEXT_NODE && (x > 0 || y > 0) && !elControleSobPonto && pertenceAControleOuRotuloInterativo(no)) {
                no = null;
                offset = 0;
            }

            /* BUG-42 / USAB-10 (Seção 6.109) + BUG-66: Trava de Proximidade Geométrica para Clique Único.
             * Quando o usuário clica longe do texto (ex.: áreas vazias acima/abaixo do parágrafo, margens laterais
             * ou espaços vazios ao lado de <label>/controles em tabelas), rejeitamos se exceder a tolerância física.
             * Nota: Coordenadas sintéticas (0, 0) usadas em testes unitários sem layout preservam o comportamento direto. */
            if (no && no.nodeType === Node.TEXT_NODE && (x > 0 || y > 0)) {
                try {
                    const txtNo = no.nodeValue || '';
                    const lenNo = txtNo.length;
                    if (lenNo > 0) {
                        const rProx = doc.createRange();
                        const idxIni = Math.max(0, Math.min(offset, lenNo - 1));
                        const idxFim = Math.min(lenNo, idxIni + 1);
                        rProx.setStart(no, idxIni);
                        rProx.setEnd(no, idxFim);
                        let rectProx = rProx.getBoundingClientRect();
                        if (!rectProx || (rectProx.width === 0 && rectProx.height === 0)) {
                            rProx.selectNodeContents(no);
                            rectProx = rProx.getBoundingClientRect();
                        }
                        if (rectProx && (rectProx.width > 0 || rectProx.height > 0)) {
                            const dx = x < rectProx.left ? (rectProx.left - x) : (x > rectProx.right ? (x - rectProx.right) : 0);
                            const dy = y < rectProx.top ? (rectProx.top - y) : (y > rectProx.bottom ? (y - rectProx.bottom) : 0);
                            const emCelulaComControle = Boolean(
                                elSobPonto && typeof elSobPonto.closest === 'function' &&
                                elSobPonto.closest('td, th, form, fieldset') &&
                                typeof elSobPonto.querySelector === 'function' &&
                                elSobPonto.querySelector(SELETOR_CONTROLE_OU_ROTULO_INTERATIVO)
                            );
                            const maxDx = emCelulaComControle ? 6 : 24;
                            const maxDy = emCelulaComControle ? 4 : 12;
                            if (dx > maxDx || dy > maxDy) {
                                no = null;
                                offset = 0;
                            }
                        }
                    }
                } catch (_) { }
            }

            if ((!no || no.nodeType !== Node.TEXT_NODE) && elSobPonto) {
                const ptLocalizado = this.localizarPontoTextoDentroDeElemento(elSobPonto, x, y);
                if (ptLocalizado) {
                    return ptLocalizado;
                }
                if (x > 0 || y > 0) {
                    return null;
                }
            }

            if (!no && elSobPonto) {
                return { no: elSobPonto, offset: 0 };
            }
            return no ? { no, offset } : null;
        }

        /**
         * Localiza o TextNode exato sob as coordenadas físicas quando caretRangeFromPoint retorna apenas o pai.
         */
        localizarPontoTextoDentroDeElemento(elRaiz, x, y) {
            if (!elRaiz) return null;
            /* SEL-08: Usa ownerDocument do elemento raiz para operar corretamente dentro de iframes same-origin */
            const docRaiz = elRaiz.ownerDocument || document;
            const raizEhControle = pertenceAControleOuRotuloInterativo(elRaiz);
            const walker = docRaiz.createTreeWalker(elRaiz, NodeFilter.SHOW_TEXT, null);
            let melhorNo = null;
            let melhorOffset = 0;
            let menorDist = Infinity;
            let melhorDx = Infinity;
            let melhorDy = Infinity;
            let n;
            let totalTestesRect = 0;
            const LIMITE_TESTES_RECT = 160;
            const r = docRaiz.createRange();

            while ((n = walker.nextNode())) {
                /* BUG-66: Nunca invadir <label>, <button>, <a> ou controles filhos ao procurar texto em célula/contêiner pai */
                if (!raizEhControle && pertenceAControleOuRotuloInterativo(n, elRaiz)) continue;

                const txt = n.nodeValue || '';
                const len = txt.length;
                if (len === 0) continue;

                try {
                    r.selectNodeContents(n);
                    const rectNo = r.getBoundingClientRect();
                    if (!rectNo || (rectNo.width === 0 && rectNo.height === 0)) continue;
                    const dxNo = x < rectNo.left ? (rectNo.left - x) : (x > rectNo.right ? (x - rectNo.right) : 0);
                    const dyNo = y < rectNo.top ? (rectNo.top - y) : (y > rectNo.bottom ? (y - rectNo.bottom) : 0);
                    if (dxNo > 12 || dyNo > 6) continue;
                } catch (_) { }

                for (let i = 0; i < len; i++) {
                    if (++totalTestesRect > LIMITE_TESTES_RECT) break;
                    try {
                        r.setStart(n, i);
                        r.setEnd(n, i + 1);
                        const rect = r.getBoundingClientRect();
                        if (!rect || (rect.width === 0 && rect.height === 0)) continue;

                        const dx = x < rect.left ? (rect.left - x) : (x > rect.right ? (x - rect.right) : 0);
                        const dy = y < rect.top ? (rect.top - y) : (y > rect.bottom ? (y - rect.bottom) : 0);
                        const dist = dx + dy * 2;
                        if (dist < menorDist) {
                            menorDist = dist;
                            melhorDx = dx;
                            melhorDy = dy;
                            melhorNo = n;
                            melhorOffset = i;
                            if (dx === 0 && dy === 0) {
                                return { no: melhorNo, offset: melhorOffset };
                            }
                        }
                    } catch (_) { }
                }
                if (totalTestesRect > LIMITE_TESTES_RECT) break;
            }

            if (melhorNo && melhorDx <= 6 && melhorDy <= 4) {
                return { no: melhorNo, offset: melhorOffset };
            }
            return null;
        }

        /**
         * Constrói mapa linearizado com janela deslizante O(1) de +-1000 caracteres em torno do ponto.
         */
        construirMapaTextoBlocoComJanela(noAlvo, offsetNoAlvo) {
            const bloco = this.obterBlocoAncestralContextual(noAlvo);
            const segmentos = [];
            let textoCompleto = '';
            let indiceGlobalClique = -1;

            const adicionarSeparadorVirtual = (strSep, elRef) => {
                if (!strSep) return;
                const iniSep = textoCompleto.length;
                textoCompleto += strSep;
                segmentos.push({
                    no: null,
                    ehBr: true,
                    elementoBr: elRef || null,
                    inicioGlobal: iniSep,
                    fimGlobal: iniSep + strSep.length,
                    comprimento: strSep.length
                });
            };

            /* SEL-08: Usa ownerDocument do bloco (iframes) e rejeita elementos ocultos (hidden / aria-hidden / display:none / checkVisibility) */
            const docBloco = (bloco && bloco.ownerDocument) || (noAlvo && noAlvo.ownerDocument) || document;
            const winBloco = (docBloco && docBloco.defaultView) || (typeof window !== 'undefined' ? window : null);
            const ehHeadlessGeo = Boolean(typeof window !== 'undefined' && window.__TESTE_HEADLESS__);
            const walker = docBloco.createTreeWalker(
                bloco,
                NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
                {
                    acceptNode(node) {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            const tag = node.tagName;
                            if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') {
                                return NodeFilter.FILTER_REJECT;
                            }
                            if (node.hasAttribute && (node.hasAttribute('data-jusgov-ignore') || node.hasAttribute('hidden') || node.getAttribute('aria-hidden') === 'true')) {
                                return NodeFilter.FILTER_REJECT;
                            }
                            if (node.style && (node.style.display === 'none' || node.style.visibility === 'hidden')) {
                                return NodeFilter.FILTER_REJECT;
                            }
                            if (!ehHeadlessGeo && node !== bloco && node.isConnected && typeof node.checkVisibility === 'function') {
                                try { if (!node.checkVisibility({ checkVisibilityCSS: true })) return NodeFilter.FILTER_REJECT; } catch (_) { }
                            }
                            if (node.className && typeof node.className === 'string' && /(?:^|\s)(?:label-copy|icone-copy|hidden)(?:\s|$)/i.test(node.className)) {
                                return NodeFilter.FILTER_REJECT;
                            }
                            if (tag === 'BR') {
                                return NodeFilter.FILTER_ACCEPT;
                            }
                            if (node !== bloco && (TAGS_SUBBLOCO_QUEBRA.has(tag) || (node.className && typeof node.className === 'string' && /(?:^|\s)(?:col-\S*|orgao|label|badge|tarefa)(?:\s|$)/i.test(node.className)))) {
                                return NodeFilter.FILTER_ACCEPT;
                            }
                            return NodeFilter.FILTER_SKIP;
                        }
                        return NodeFilter.FILTER_ACCEPT;
                    }
                }
            );

            let n;
            let ultimoTopSpanPosicionado = null;
            let ultimaAlturaSpanPosicionado = 16;

            while ((n = walker.nextNode())) {
                if (n.nodeType === Node.ELEMENT_NODE) {
                    const noLink = n.closest && n.closest('a, [role="link"]');
                    if (n.tagName === 'BR') {
                        if (noLink) {
                            adicionarSeparadorVirtual(' ', n);
                        } else {
                            adicionarSeparadorVirtual('\n', n);
                        }
                    } else if (n !== bloco && (TAGS_SUBBLOCO_QUEBRA.has(n.tagName) || (n.className && typeof n.className === 'string' && /(?:^|\s)(?:col-\S*|orgao|label|badge|tarefa)(?:\s|$)/i.test(n.className)))) {
                        const ehSpan = (n.tagName === 'SPAN');
                        if (noLink || ehSpan) {
                            if (textoCompleto.length > 0 && !textoCompleto.endsWith(' ')) {
                                adicionarSeparadorVirtual(' ', n);
                            }
                        } else {
                            if (textoCompleto.length > 0 && !textoCompleto.endsWith('\n\n')) {
                                adicionarSeparadorVirtual(textoCompleto.endsWith('\n') ? '\n' : '\n\n', n);
                            }
                        }
                    }
                    continue;
                }

                let valor = n.nodeValue || '';
                if (valor.length === 0) continue;

                /* BUG-36 / Seção 6.89: Normalizar quebras de linha brutas de indentação HTML em texto comum para espaço simples,
                 * mantendo comprimento 100% idêntico (1 caractere por 1 caractere) para não alterar índices nem ranges do DOM */
                const elPai = n.parentElement;
                let ehPreFormatado = false;
                try {
                    if (elPai) {
                        if (elPai.tagName === 'PRE' || elPai.tagName === 'TEXTAREA') {
                            ehPreFormatado = true;
                        } else if (winBloco && typeof winBloco.getComputedStyle === 'function') {
                            const ws = (winBloco.getComputedStyle(elPai).whiteSpace || '').toLowerCase();
                            if (ws.indexOf('pre') !== -1) ehPreFormatado = true;
                        }
                    }
                } catch (_) { }

                if (!ehPreFormatado && (valor.indexOf('\n') !== -1 || valor.indexOf('\r') !== -1)) {
                    valor = valor.replace(/[\r\n]/g, ' ');
                }
                if (elPai && elPai !== bloco && elPai.style && elPai.style.top) {
                    const topAtual = parseFloat(elPai.style.top);
                    const fontAtual = parseFloat(elPai.style.fontSize) || ultimaAlturaSpanPosicionado;
                    if (!Number.isNaN(topAtual)) {
                        if (ultimoTopSpanPosicionado !== null && valor.trim().length > 0) {
                            const deltaTop = Math.abs(topAtual - ultimoTopSpanPosicionado);
                            if (deltaTop > Math.max(24, fontAtual * 1.68)) {
                                if (textoCompleto.length > 0 && !textoCompleto.endsWith('\n\n')) {
                                    adicionarSeparadorVirtual(textoCompleto.endsWith('\n') ? '\n' : '\n\n', elPai);
                                }
                            } else if (deltaTop > 3) {
                                const ultimoCh = textoCompleto.length > 0 ? textoCompleto[textoCompleto.length - 1] : '';
                                if (ultimoCh && !isQuebraOuEspaco(ultimoCh) && !isQuebraOuEspaco(valor[0])) {
                                    adicionarSeparadorVirtual(' ', elPai);
                                }
                            }
                        }
                        if (valor.trim().length > 0) {
                            ultimoTopSpanPosicionado = topAtual;
                            ultimaAlturaSpanPosicionado = fontAtual;
                        }
                    }
                }

                const inicioGlobal = textoCompleto.length;
                const fimGlobal = inicioGlobal + valor.length;
                textoCompleto += valor;

                segmentos.push({
                    no: n,
                    ehBr: false,
                    inicioGlobal,
                    fimGlobal,
                    comprimento: valor.length
                });

                if (n === noAlvo && indiceGlobalClique === -1) {
                    const offClamped = Math.max(0, Math.min(valor.length, offsetNoAlvo));
                    indiceGlobalClique = inicioGlobal + offClamped;
                }
            }

            if (indiceGlobalClique === -1) {
                if (noAlvo && noAlvo.nodeType === Node.ELEMENT_NODE) {
                    for (let i = 0; i < segmentos.length; i++) {
                        const s = segmentos[i];
                        if (s.no && s.no.parentElement === noAlvo) {
                            indiceGlobalClique = s.inicioGlobal;
                            break;
                        }
                    }
                }
                if (indiceGlobalClique === -1) {
                    indiceGlobalClique = 0;
                }
            }

            const limiteTotal = 2000;
            const raio = 1000;
            let textoJanela = textoCompleto;
            let deslocamentoJanela = 0;

            if (textoCompleto.length > limiteTotal) {
                const iniJanela = Math.max(0, indiceGlobalClique - raio);
                const fimJanela = Math.min(textoCompleto.length, indiceGlobalClique + raio);
                deslocamentoJanela = iniJanela;
                textoJanela = textoCompleto.substring(iniJanela, fimJanela);
            }

            return {
                bloco,
                texto: textoJanela,
                idxCursor: indiceGlobalClique - deslocamentoJanela,
                deslocamentoJanela,
                segmentos,
                tamanhoTotalBloco: textoCompleto.length
            };
        }

        /**
         * Converte índices locais do mapa textual para um Range nativo do DOM.
         */
        criarRangeDOMAPartirDeIndices(mapa, inicioLocal, fimLocal) {
            if (!mapa || inicioLocal >= fimLocal) return null;

            let iniLimpo = inicioLocal;
            let fimLimpo = fimLocal;
            if (typeof mapa.texto === 'string') {
                while (iniLimpo < fimLimpo && isQuebraOuEspaco(mapa.texto[iniLimpo])) {
                    iniLimpo++;
                }
                while (fimLimpo > iniLimpo && isQuebraOuEspaco(mapa.texto[fimLimpo - 1])) {
                    fimLimpo--;
                }
            }
            if (iniLimpo >= fimLimpo) return null;

            const inicioGlobal = Math.max(0, iniLimpo + mapa.deslocamentoJanela);
            const fimGlobal = Math.min(mapa.tamanhoTotalBloco, fimLimpo + mapa.deslocamentoJanela);
            if (inicioGlobal >= fimGlobal) return null;

            let noIni = null, offIni = 0;
            let noFim = null, offFim = 0;

            for (let i = 0; i < mapa.segmentos.length; i++) {
                const seg = mapa.segmentos[i];
                if (seg.ehBr) continue;

                if (!noIni && inicioGlobal >= seg.inicioGlobal && inicioGlobal <= seg.fimGlobal) {
                    if (inicioGlobal < seg.fimGlobal || i === mapa.segmentos.length - 1) {
                        noIni = seg.no;
                        offIni = inicioGlobal - seg.inicioGlobal;
                    }
                }

                if (!noFim && fimGlobal >= seg.inicioGlobal && fimGlobal <= seg.fimGlobal) {
                    if (fimGlobal > seg.inicioGlobal || i === 0) {
                        noFim = seg.no;
                        offFim = fimGlobal - seg.inicioGlobal;
                        break;
                    }
                }
            }

            if (!noIni) {
                for (let i = 0; i < mapa.segmentos.length; i++) {
                    const seg = mapa.segmentos[i];
                    if (!seg.ehBr && seg.fimGlobal > inicioGlobal) {
                        noIni = seg.no;
                        offIni = Math.max(0, inicioGlobal - seg.inicioGlobal);
                        break;
                    }
                }
            }
            if (!noFim) {
                for (let i = mapa.segmentos.length - 1; i >= 0; i--) {
                    const seg = mapa.segmentos[i];
                    if (!seg.ehBr && seg.inicioGlobal < fimGlobal) {
                        noFim = seg.no;
                        offFim = Math.min(seg.comprimento, fimGlobal - seg.inicioGlobal);
                        break;
                    }
                }
            }

            if (!noIni || !noFim) return null;

            try {
                const docRange = (noIni && noIni.ownerDocument) || (mapa.bloco && mapa.bloco.ownerDocument) || document;
                const range = docRange.createRange();
                range.setStart(noIni, offIni);
                range.setEnd(noFim, offFim);
                return range;
            } catch (_) {
                return null;
            }
        }
    }

    Object.freeze(GeometriaDOM.prototype);
    window.JusGovGeometriaDOM = Object.freeze(GeometriaDOM);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_geometria";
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
            origem: "src/mod-copia/copia-geometria.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
