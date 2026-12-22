/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-valor-extenso.js
- Hash: 689e2992d544b8d52b1a167f9dc0582e
- Sign: 1de1a5c9aebcc360e1e1944bb667f2dda44e99cf74256217f68d18cba63e666a
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-valor-extenso.js
 * - Classe Exportada: LibValorExtenso (self.JusGovLibValorExtenso / self.JusGovInstanciaValorExtenso) extends BaseModulo
 * - Responsabilidade: Conversão exata de valores para extenso em Português do Brasil (PT-BR) usando
 *   aritmética BigInt sem perda de precisão: moeda (Reais e centavos), números cardinais/decimais com
 *   ou sem separador de milhar, porcentagens, ordinais (1º/1ª), detector de bloco numérico/moeda (DEC-16),
 *   formato cartorial "<lido> (<extenso>)" e auto-registro WIT (ROOT-22 Safe-Delete).
 * - Referências: FEAT-170, DEC-16, ADR-192, ROOT-00, ROOT-21, ROOT-22, ROOT-38, ENG-00, ENG-03, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        /* ENG-03: Guarda de idempotência preservando instância única em re-injeções */
        if (root && typeof root.JusGovLibValorExtenso === 'function') return;
        const Cls = factory(root);
        root.JusGovLibValorExtenso = Cls;
        if (!root.JusGovInstanciaValorExtenso) {
            try { root.JusGovInstanciaValorExtenso = new Cls(); } catch (_) { }
        }
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const BasePai = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'LibValorExtenso'; } inicializar() { return true; } destruir() { return true; } };

    const UNID_M = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
    const UNID_F = ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
    const DEZ_ESPECIAIS = ['dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
    const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
    const CENTENAS_M = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
    const CENTENAS_F = ['', 'cento', 'duzentas', 'trezentas', 'quatrocentas', 'quinhentas', 'seiscentas', 'setecentas', 'oitocentas', 'novecentas'];
    const ESCALAS = [
        ['', ''],
        ['mil', 'mil'],
        ['milhão', 'milhões'],
        ['bilhão', 'bilhões'],
        ['trilhão', 'trilhões'],
        ['quatrilhão', 'quatrilhões'],
        ['quintilhão', 'quintilhões'],
        ['sextilhão', 'sextilhões']
    ];
    const DECIMAIS_UNID = [
        null,
        ['décimo', 'décimos'],
        ['centésimo', 'centésimos'],
        ['milésimo', 'milésimos'],
        ['décimo de milésimo', 'décimos de milésimo'],
        ['centésimo de milésimo', 'centésimos de milésimo'],
        ['milionésimo', 'milionésimos']
    ];
    const ORD_UNID_M = ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono'];
    const ORD_DEZ_M = ['', 'décimo', 'vigésimo', 'trigésimo', 'quadragésimo', 'quinquagésimo', 'sexagésimo', 'septuagésimo', 'octogésimo', 'nonagésimo'];
    const ORD_CENT_M = ['', 'centésimo', 'ducentésimo', 'trecentésimo', 'quadringentésimo', 'quingentésimo', 'sexcentésimo', 'septingentésimo', 'octingentésimo', 'nongentésimo'];

    const NULL_VALOR_EXTENSO = Object.freeze({
        ehBlocoNumericoOuMoeda: () => false,
        parsearEntrada: () => ({ valido: false, tipo: 'invalido', textoLido: '' }),
        inteiroParaExtenso: () => '',
        moedaParaExtenso: () => '',
        numeroParaExtenso: () => '',
        porcentagemParaExtenso: () => '',
        ordinalParaExtenso: () => '',
        converterParaExtenso: () => '',
        formatarCartorial: () => '',
        registrarFuncoesWit: () => 0
    });

    const _paraFemininoOrdinal = (palavra) => String(palavra || '').replace(/o$/, 'a');
    function _ordinalAte999(n, fem = false) {
        const c = Math.floor(n / 100), d = Math.floor((n % 100) / 10), u = n % 10, out = [];
        if (c > 0) out.push(fem ? _paraFemininoOrdinal(ORD_CENT_M[c]) : ORD_CENT_M[c]);
        if (d > 0) out.push(fem ? _paraFemininoOrdinal(ORD_DEZ_M[d]) : ORD_DEZ_M[d]);
        if (u > 0) out.push(fem ? _paraFemininoOrdinal(ORD_UNID_M[u]) : ORD_UNID_M[u]);
        return out.join(' ');
    }
    function _numeroJsParaDecimalStr(num) {
        const s = String(num);
        if (!/[eE]/.test(s)) return s;
        const neg = num < 0;
        const m = String(Math.abs(num)).match(/^(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
        if (!m) return '';
        const digs = m[1] + (m[2] || ''), exp = Number(m[3]) - (m[2] ? m[2].length : 0);
        if (exp >= 0) return (neg ? '-' : '') + digs + '0'.repeat(Math.min(exp, 30));
        const pos = digs.length + exp;
        if (pos > 0) return (neg ? '-' : '') + digs.slice(0, pos) + '.' + digs.slice(pos);
        return (neg ? '-' : '') + '0.' + '0'.repeat(Math.min(-pos, 18)) + digs;
    }

    /* Converte grupo 0..999 em PT-BR com concordância de gênero */
    function _centenaParaExtenso(n, feminino = false) {
        const val = Math.trunc(Number(n) || 0);
        if (val <= 0 || val > 999) return '';
        if (val === 100) return 'cem';
        const c = Math.floor(val / 100);
        const resto = val % 100;
        const partes = [];
        if (c > 0) partes.push((feminino ? CENTENAS_F : CENTENAS_M)[c]);
        if (resto >= 10 && resto <= 19) {
            partes.push(DEZ_ESPECIAIS[resto - 10]);
        } else {
            const d = Math.floor(resto / 10);
            const u = resto % 10;
            if (d > 0) partes.push(DEZENAS[d]);
            if (u > 0) partes.push((feminino ? UNID_F : UNID_M)[u]);
        }
        return partes.join(' e ');
    }

    /* Converte BigInt >= 0 para extenso cardinal em PT-BR */
    function _bigIntParaExtenso(numBig, opcoes = {}) {
        const n = typeof numBig === 'bigint' ? numBig : BigInt(numBig);
        if (n === 0n) return 'zero';
        const fem = Boolean(opcoes && opcoes.feminino === true);
        const usarUmMil = Boolean(opcoes && opcoes.umMil === true);

        const grupos = [];
        let cur = n;
        let idx = 0;
        while (cur > 0n && idx < ESCALAS.length) {
            const g = Number(cur % 1000n);
            if (g > 0) grupos.push({ idx, val: g });
            cur /= 1000n;
            idx++;
        }
        if (cur > 0n) return n.toString();
        grupos.reverse();

        const fragmentos = grupos.map((g, posG) => {
            if (g.idx === 1 && g.val === 1 && !usarUmMil && posG === 0) return 'mil';
            const femGrupo = g.idx <= 1 ? fem : false;
            const txt = _centenaParaExtenso(g.val, femGrupo);
            if (g.idx === 0) return txt;
            const esc = ESCALAS[g.idx][g.val === 1 ? 0 : 1];
            return `${txt} ${esc}`;
        });

        if (fragmentos.length === 1) return fragmentos[0];
        let out = fragmentos[0];
        for (let i = 1; i < fragmentos.length; i++) {
            const atual = grupos[i];
            const ehUltimo = i === fragmentos.length - 1;
            const usaConectorE = ehUltimo && (
                (atual.idx === 0 && (atual.val < 100 || atual.val % 100 === 0))
                || (fragmentos.length === 2 && (atual.val < 100 || atual.val % 100 === 0))
            );
            if (usaConectorE) out += ' e ' + fragmentos[i];
            else if (grupos[i - 1].idx === 1 && atual.idx === 0) out += ' ' + fragmentos[i];
            else out += ', ' + fragmentos[i];
        }
        return out;
    }

    /* Normaliza string numérica PT-BR (ou número JS) separando parte inteira e fração exata em dígitos */
    function _extrairDigitosNumero(numStrRaw, formato = 'pt') {
        const limpo = String(numStrRaw || '').replace(/\u2212/g, '-').replace(/[\u00A0\s]/g, '');
        if (!limpo) return null;
        let negativo = false;
        let corpo = limpo;
        if (corpo.startsWith('-')) { negativo = true; corpo = corpo.slice(1); }
        else if (corpo.startsWith('+')) { corpo = corpo.slice(1); }
        if (!corpo || !/\d/.test(corpo) || /[^0-9.,]/.test(corpo)) return null;

        let intStr = '';
        let fracStr = '';
        const temVirg = corpo.includes(',');
        const temPonto = corpo.includes('.');

        if (temVirg && temPonto) {
            if (corpo.lastIndexOf(',') > corpo.lastIndexOf('.')) {
                /* Padrão PT-BR: 1.234,56 */
                const p = corpo.split(',');
                if (p.length !== 2) return null;
                if (!/^\d{1,3}(?:\.\d{3})+$/.test(p[0])) return null;
                intStr = p[0].replace(/\./g, '');
                fracStr = p[1];
            } else {
                /* Padrão EN-US: 1,234.56 */
                const p = corpo.split('.');
                if (p.length !== 2) return null;
                if (!/^\d{1,3}(?:,\d{3})+$/.test(p[0])) return null;
                intStr = p[0].replace(/,/g, '');
                fracStr = p[1];
            }
        } else if (temVirg) {
            const p = corpo.split(',');
            const pareceMilharEn = formato === 'en' && p.length >= 2 && /^[1-9]\d{0,2}$/.test(p[0]) && p.slice(1).every((g) => /^\d{3}$/.test(g));
            if (pareceMilharEn) {
                intStr = p.join('');
            } else if (p.length === 2 && /^\d+$/.test(p[0]) && /^\d+$/.test(p[1])) {
                intStr = p[0];
                fracStr = p[1];
            } else {
                return null;
            }
        } else if (temPonto) {
            const partesP = corpo.split('.');
            const pareceMilharPt = formato !== 'en' && partesP.length >= 2 && /^[1-9]\d{0,2}$/.test(partesP[0]) && partesP.slice(1).every((g) => /^\d{3}$/.test(g));
            if (pareceMilharPt) {
                intStr = partesP.join('');
            } else if (partesP.length === 2 && /^\d+$/.test(partesP[0]) && /^\d+$/.test(partesP[1])) {
                intStr = partesP[0];
                fracStr = partesP[1];
            } else {
                return null;
            }
        } else {
            if (!/^\d+$/.test(corpo)) return null;
            intStr = corpo;
        }

        if (!intStr || !/^\d+$/.test(intStr) || (fracStr && !/^\d+$/.test(fracStr))) return null;
        return { negativo, inteiro: BigInt(intStr), fracStr };
    }

    function _fracaoVirgulaParaExtenso(fracStr) {
        const limpa = String(fracStr || '').replace(/0+$/, '');
        if (!limpa) return '';
        let zerosIni = 0;
        while (zerosIni < limpa.length && limpa[zerosIni] === '0') zerosIni++;
        const resto = limpa.slice(zerosIni);
        const prefixoZeros = zerosIni > 0 ? Array(zerosIni).fill('zero').join(' ') + ' ' : '';
        return prefixoZeros + _bigIntParaExtenso(BigInt(resto));
    }

    class LibValorExtenso extends BasePai {
        constructor() { super('LibValorExtenso'); }
        static get NULL_OBJECT() { return NULL_VALOR_EXTENSO; }

        /* Detector reutilizável por mod-copia (DEC-16: Ctrl+Shift+Clique em texto ou links <a>) */
        static ehBlocoNumericoOuMoeda(texto) {
            return LibValorExtenso.parsearEntrada(texto).valido;
        }

        /* Analisa entrada (string ou número) identificando moeda, porcentagem, ordinal ou número */
        static parsearEntrada(entrada, opcoes = {}) {
            if (typeof entrada === 'number') {
                if (!Number.isFinite(entrada)) return { valido: false, tipo: 'invalido', textoLido: '' };
                const sNum = _numeroJsParaDecimalStr(entrada);
                const parsed = _extrairDigitosNumero(sNum, 'en');
                if (!parsed) return { valido: false, tipo: 'invalido', textoLido: '' };
                return Object.assign({ valido: true, tipo: (opcoes && opcoes.tipo) || 'numero', textoLido: sNum }, parsed);
            }
            if (typeof entrada === 'bigint') {
                const neg = entrada < 0n;
                return { valido: true, tipo: (opcoes && opcoes.tipo) || 'numero', textoLido: entrada.toString(), negativo: neg, inteiro: neg ? -entrada : entrada, fracStr: '' };
            }
            const lido = String(entrada ?? '').trim();
            const lidoNorm = lido.replace(/\u2212/g, '-');
            if (!lido) return { valido: false, tipo: 'invalido', textoLido: '' };

            /* 1) Ordinal: 1º, 1ª, 23°, 1.234ª */
            const mOrd = lido.match(/^(\d{1,3}(?:\.\d{3})*|\d+)\.?\s*([º°ª])$/);
            if (mOrd) {
                const nOrd = BigInt(mOrd[1].replace(/\./g, ''));
                if (nOrd >= 1n && nOrd <= 999999999n) {
                    return { valido: true, tipo: 'ordinal', textoLido: lido, negativo: false, inteiro: nOrd, fracStr: '', feminino: mOrd[2] === 'ª' };
                }
            }

            /* 2) Moeda (R$ ... ou ... reais/real) */
            let ehMoeda = false;
            let corpo = lidoNorm;
            let negMoeda = false;
            if (/^-\s*R\$/i.test(corpo)) { ehMoeda = true; negMoeda = true; corpo = corpo.replace(/^-\s*R\$\s*/i, ''); }
            else if (/^R\$\s*-/i.test(corpo)) { ehMoeda = true; negMoeda = true; corpo = corpo.replace(/^R\$\s*-\s*/i, ''); }
            else if (/^R\$/i.test(corpo)) { ehMoeda = true; corpo = corpo.replace(/^R\$\s*/i, ''); }
            else if (/\brea(?:l|is)\s*$/i.test(corpo)) { ehMoeda = true; corpo = corpo.replace(/\s*rea(?:l|is)\s*$/i, ''); }

            if (ehMoeda) {
                const pM = _extrairDigitosNumero(corpo, (opcoes && opcoes.formato) || 'pt');
                if (!pM) return { valido: false, tipo: 'invalido', textoLido: lido };
                return { valido: true, tipo: 'moeda', textoLido: lido, negativo: Boolean(negMoeda || pM.negativo), inteiro: pM.inteiro, fracStr: pM.fracStr };
            }

            /* 3) Porcentagem: 12,5%, 100 % */
            if (/%$/.test(corpo)) {
                const pP = _extrairDigitosNumero(corpo.replace(/\s*%$/, ''), (opcoes && opcoes.formato) || 'pt');
                if (!pP) return { valido: false, tipo: 'invalido', textoLido: lido };
                return { valido: true, tipo: 'porcentagem', textoLido: lido, negativo: pP.negativo, inteiro: pP.inteiro, fracStr: pP.fracStr };
            }

            /* 4) Número cardinal/decimal com ou sem separador de milhar */
            const pN = _extrairDigitosNumero(corpo, (opcoes && opcoes.formato) || 'pt');
            if (!pN) return { valido: false, tipo: 'invalido', textoLido: lido };
            return { valido: true, tipo: (opcoes && opcoes.tipo) || 'numero', textoLido: lido, negativo: pN.negativo, inteiro: pN.inteiro, fracStr: pN.fracStr };
        }

        static inteiroParaExtenso(valor, opcoes = {}) {
            const p = LibValorExtenso.parsearEntrada(valor, opcoes);
            if (!p.valido) return '';
            const txt = _bigIntParaExtenso(p.inteiro, opcoes);
            return (p.negativo && p.inteiro > 0n) ? `menos ${txt}` : txt;
        }

        static moedaParaExtenso(valor, opcoes = {}) {
            const p = LibValorExtenso.parsearEntrada(valor, Object.assign({ tipo: 'moeda' }, opcoes || {}));
            if (!p.valido) return '';
            let reais = p.inteiro;
            let centavos = 0;
            if (p.fracStr) {
                const d2 = (p.fracStr + '00').slice(0, 2);
                const d3 = p.fracStr.length > 2 ? Number(p.fracStr[2]) : 0;
                centavos = Number(d2) + (d3 >= 5 ? 1 : 0);
                if (centavos >= 100) { reais += 1n; centavos -= 100; }
            }
            const prefNeg = (p.negativo && (reais > 0n || centavos > 0)) ? 'menos ' : '';
            if (reais === 0n && centavos === 0) return 'zero real';

            const opMasc = Object.assign({}, opcoes || {}, { feminino: false });
            const partes = [];
            if (reais > 0n) {
                const txtReais = _bigIntParaExtenso(reais, opMasc);
                const precisaDe = reais >= 1000000n && (reais % 1000000n === 0n);
                const unidReais = reais === 1n ? 'real' : (precisaDe ? 'de reais' : 'reais');
                partes.push(`${txtReais} ${unidReais}`);
            }
            if (centavos > 0) {
                const txtCent = _bigIntParaExtenso(BigInt(centavos), opMasc);
                partes.push(`${txtCent} ${centavos === 1 ? 'centavo' : 'centavos'}`);
            }
            return (prefNeg + partes.join(' e ')).trim();
        }

        static porcentagemParaExtenso(valor, opcoes = {}) {
            const p = LibValorExtenso.parsearEntrada(valor, Object.assign({ tipo: 'porcentagem' }, opcoes || {}));
            if (!p.valido) return '';
            const fracTxt = _fracaoVirgulaParaExtenso(p.fracStr);
            const prefNeg = (p.negativo && (p.inteiro > 0n || Boolean(fracTxt))) ? 'menos ' : '';
            const intTxt = _bigIntParaExtenso(p.inteiro, Object.assign({}, opcoes || {}, { feminino: false }));
            if (!fracTxt) return `${prefNeg}${intTxt} por cento`.trim();
            return `${prefNeg}${intTxt} vírgula ${fracTxt} por cento`.trim();
        }

        static ordinalParaExtenso(valor, opcoes = {}) {
            const p = LibValorExtenso.parsearEntrada(valor, Object.assign({ tipo: 'ordinal' }, opcoes || {}));
            if (!p.valido || p.inteiro < 1n || p.inteiro > 999999999n) return '';
            const fem = Boolean((opcoes && typeof opcoes.feminino === 'boolean') ? opcoes.feminino : p.feminino);
            const n = Number(p.inteiro);
            const partes = [];
            const milhoes = Math.floor(n / 1000000);
            const milhares = Math.floor((n % 1000000) / 1000);
            const resto = n % 1000;
            if (milhoes > 0) {
                const baseM = fem ? 'milionésima' : 'milionésimo';
                partes.push(milhoes === 1 ? baseM : `${_ordinalAte999(milhoes, fem)} ${baseM}`);
            }
            if (milhares > 0) {
                const baseK = fem ? 'milésima' : 'milésimo';
                partes.push(milhares === 1 ? baseK : `${_ordinalAte999(milhares, fem)} ${baseK}`);
            }
            const ordResto = _ordinalAte999(resto, fem);
            if (ordResto) partes.push(ordResto);
            return partes.join(' ').trim();
        }

        static numeroParaExtenso(valor, opcoes = {}) {
            const p = LibValorExtenso.parsearEntrada(valor, opcoes);
            if (!p.valido) return '';
            if (p.tipo === 'ordinal') return LibValorExtenso.ordinalParaExtenso(p.textoLido, opcoes);
            const fracLimpa = String(p.fracStr || '').replace(/0+$/, '');
            const prefNeg = (p.negativo && (p.inteiro > 0n || Boolean(fracLimpa))) ? 'menos ' : '';
            if (!fracLimpa) return `${prefNeg}${_bigIntParaExtenso(p.inteiro, opcoes)}`.trim();

            const modoDec = String((opcoes && opcoes.modoDecimal) || 'fracao').toLowerCase();
            if (modoDec === 'virgula' || fracLimpa.length >= DECIMAIS_UNID.length) {
                return `${prefNeg}${_bigIntParaExtenso(p.inteiro, opcoes)} vírgula ${_fracaoVirgulaParaExtenso(fracLimpa)}`.trim();
            }
            const fracNum = BigInt(fracLimpa);
            const unidDec = DECIMAIS_UNID[fracLimpa.length][fracNum === 1n ? 0 : 1];
            const txtFrac = `${_bigIntParaExtenso(fracNum)} ${unidDec}`;
            if (p.inteiro === 0n) return `${prefNeg}${txtFrac}`.trim();
            const unidInt = p.inteiro === 1n ? 'inteiro' : 'inteiros';
            return `${prefNeg}${_bigIntParaExtenso(p.inteiro)} ${unidInt} e ${txtFrac}`.trim();
        }

        static converterParaExtenso(entrada, opcoes = {}) {
            const p = LibValorExtenso.parsearEntrada(entrada, opcoes);
            if (!p.valido) return '';
            if (p.tipo === 'moeda') return LibValorExtenso.moedaParaExtenso(entrada, opcoes);
            if (p.tipo === 'porcentagem') return LibValorExtenso.porcentagemParaExtenso(entrada, opcoes);
            if (p.tipo === 'ordinal') return LibValorExtenso.ordinalParaExtenso(entrada, opcoes);
            return LibValorExtenso.numeroParaExtenso(entrada, opcoes);
        }

        /* Formato cartorial oficial: "<lido> (<extenso sem espaços nas bordas>)" */
        static formatarCartorial(entrada, opcoes = {}) {
            const p = LibValorExtenso.parsearEntrada(entrada, opcoes);
            if (!p.valido) return '';
            const extenso = LibValorExtenso.converterParaExtenso(entrada, opcoes).trim();
            if (!extenso) return '';
            return `${p.textoLido} (${extenso})`;
        }

        ehBlocoNumericoOuMoeda(t) { return LibValorExtenso.ehBlocoNumericoOuMoeda(t); }
        parsearEntrada(e, op) { return LibValorExtenso.parsearEntrada(e, op); }
        inteiroParaExtenso(v, op) { return LibValorExtenso.inteiroParaExtenso(v, op); }
        moedaParaExtenso(v, op) { return LibValorExtenso.moedaParaExtenso(v, op); }
        numeroParaExtenso(v, op) { return LibValorExtenso.numeroParaExtenso(v, op); }
        porcentagemParaExtenso(v, op) { return LibValorExtenso.porcentagemParaExtenso(v, op); }
        ordinalParaExtenso(v, op) { return LibValorExtenso.ordinalParaExtenso(v, op); }
        converterParaExtenso(e, op) { return LibValorExtenso.converterParaExtenso(e, op); }
        formatarCartorial(e, op) { return LibValorExtenso.formatarCartorial(e, op); }

        /* Auto-registro modular na Ponte WIT (ROOT-22 Safe-Delete) */
        registrarFuncoesWit(ponteWit) {
            if (!ponteWit || typeof ponteWit.registrarFuncaoWit !== 'function') return 0;
            let n = 0;
            const reg = (nm, itf, cap, fn, ret) => { ponteWit.registrarFuncaoWit(nm, itf, cap, fn, ret); n++; };
            reg('text.toWords', 'stdlib', '', ([v, op]) => (op && op.cartorial) ? LibValorExtenso.formatarCartorial(v, op) : LibValorExtenso.converterParaExtenso(v, op || {}), 'string');
            reg('text.toCartorial', 'stdlib', '', ([v, op]) => LibValorExtenso.formatarCartorial(v, op || {}), 'string');
            reg('currency.toWords', 'stdlib', '', ([v, op]) => LibValorExtenso.moedaParaExtenso(v, op || {}), 'string');
            reg('number.toWords', 'stdlib', '', ([v, op]) => LibValorExtenso.numeroParaExtenso(v, op || {}), 'string');
            return n;
        }
    }

    return LibValorExtenso;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'lib_valor_extenso';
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
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), mensagem: msg, ehAbort: Boolean(ehAbort), eventoUid, eventHash, ts: Date.now() }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') { rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/lib/lib-valor-extenso.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
