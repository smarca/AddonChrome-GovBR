/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação Web (Pipe Engine Unificado Bilíngue en_US / pt_BR)
- Origem: src/mod-automate/runtime/pipe-engine.js
- Hash: b3ae71c9db3c449447df15553cfce366
- Sign: 0a80c09fb924bde3e3ade70d7aef518ae30587ae6ca9aa37bc35b1187f154397
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/pipe-engine.js
 * - Classe Exportada: JusGovMarcaPipeEngine (self.JusGovMarcaPipeEngine)
 * - Responsabilidade: Motor unificado CSP MV3-safe (zero eval / zero new Function) para
 *   execução de operações encadeáveis (`|`), tradução bidirecional `en_US` <-> `pt_BR`
 *   e validação estática das 68 categorias definidas em `21_ESPECIFICACAO_FUNCOES_PIPE_COMPLETA.md`.
 * - Referências: ROOT-00 (CWS MV3), ROOT-22 (NULL_OBJECT), ROOT-31, ADR-113, ADR-114.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovMarcaPipeEngine = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    /* Feriados nacionais fixos (MM-DD) + móveis calculados via Páscoa de Meeus/Jones/Butcher */
    const FERIADOS_FIXOS_BR = new Set([
        '01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'
    ]);
    const DIAS_SEMANA_PT = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    const MESES_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const TRIBUNAIS_CNJ = Object.freeze({
        '1.00': 'STF', '2.00': 'CNJ', '3.00': 'STJ',
        '4.01': 'TRF1', '4.02': 'TRF2', '4.03': 'TRF3', '4.04': 'TRF4', '4.05': 'TRF5', '4.06': 'TRF6',
        '5.00': 'TST', '6.00': 'TSE', '7.00': 'STM',
        '8.01': 'TJAC', '8.02': 'TJAL', '8.03': 'TJAP', '8.04': 'TJAM', '8.05': 'TJBA', '8.06': 'TJCE',
        '8.07': 'TJDFT', '8.08': 'TJES', '8.09': 'TJGO', '8.10': 'TJMA', '8.11': 'TJMT', '8.12': 'TJMS',
        '8.13': 'TJMG', '8.14': 'TJPA', '8.15': 'TJPB', '8.16': 'TJPR', '8.17': 'TJPE', '8.18': 'TJPI',
        '8.19': 'TJRJ', '8.20': 'TJRN', '8.21': 'TJRS', '8.22': 'TJRO', '8.23': 'TJRR', '8.24': 'TJSC',
        '8.25': 'TJSE', '8.26': 'TJSP', '8.27': 'TJTO'
    });

    const _cacheFeriadosAno = new Map();
    function obterFeriadosBrAno(ano) {
        if (_cacheFeriadosAno.has(ano)) return _cacheFeriadosAno.get(ano);
        const set = new Set();
        FERIADOS_FIXOS_BR.forEach((mmdd) => set.add(`${ano}-${mmdd}`));
        /* Páscoa (Algoritmo Gregoriano anônimo) -> Carnaval (-48/-47), Sexta-Feira Santa (-2), Corpus Christi (+60) */
        const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
        const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
        const h = (19 * a + b - d - g + 15) % 30;
        const i = Math.floor(c / 4), k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);
        const mesP = Math.floor((h + l - 7 * m + 114) / 31);
        const diaP = ((h + l - 7 * m + 114) % 31) + 1;
        const pascoa = new Date(ano, mesP - 1, diaP);
        const addIso = (delta) => {
            const dt = new Date(pascoa.getTime());
            dt.setDate(dt.getDate() + delta);
            set.add(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`);
        };
        addIso(-48); addIso(-47); addIso(-2); addIso(60);
        _cacheFeriadosAno.set(ano, set);
        return set;
    }

    function _somarPreciso(nums) {
        const arr = (Array.isArray(nums) ? nums : []).map(Number).filter(Number.isFinite);
        if (!arr.length) return 0;
        const Sdb = (root && root.JusGovStorageDbBridge) || null;
        if (Sdb && typeof Sdb.sumPrecise === 'function') return Sdb.sumPrecise(arr);
        if (typeof Math.sumPrecise === 'function') return Math.sumPrecise(arr);
        return arr.reduce((a, b) => a + b, 0);
    }

    function _plainDateNativo(entrada = '') {
        const Sdb = (root && root.JusGovStorageDbBridge) || null;
        if (Sdb && typeof Sdb.plainDate === 'function') return Sdb.plainDate(entrada);
        const s = String(entrada || '').trim();
        if (typeof Temporal !== 'undefined' && Temporal.PlainDate) {
            try { return (s ? Temporal.PlainDate.from(s) : Temporal.Now.plainDateISO()).toString(); } catch (_) { }
        }
        const dt = s ? new Date(s) : new Date();
        return Number.isNaN(dt.getTime()) ? '' : dt.toISOString().slice(0, 10);
    }

    function ehDiaUtilBr(dt) {
        if (!(dt instanceof Date) || Number.isNaN(dt.getTime())) return false;
        const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        const Cal = (root && root.JusGovLibCalendarioFeriados) || null;
        if (Cal && typeof Cal.ehDiaUtil === 'function') {
            try { return Boolean(Cal.ehDiaUtil(iso)); } catch (_) { }
        }
        const dow = dt.getDay();
        if (dow === 0 || dow === 6) return false;
        return !obterFeriadosBrAno(dt.getFullYear()).has(iso);
    }

    /* Validadores matemáticos puros (Módulo 11 / Módulo 97 / PIS / RENAVAM) */
    function validarCpfMat(str) {
        const d = String(str || '').replace(/\D+/g, '');
        if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
        let s1 = 0; for (let i = 0; i < 9; i++) s1 += Number(d[i]) * (10 - i);
        const dv1 = (s1 * 10) % 11 % 10;
        if (dv1 !== Number(d[9])) return false;
        let s2 = 0; for (let i = 0; i < 10; i++) s2 += Number(d[i]) * (11 - i);
        const dv2 = (s2 * 10) % 11 % 10;
        return dv2 === Number(d[10]);
    }
    function validarCnpjMat(str) {
        const d = String(str || '').replace(/\D+/g, '');
        if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
        const calc = (base, pesos) => {
            let s = 0; for (let i = 0; i < pesos.length; i++) s += Number(base[i]) * pesos[i];
            const r = s % 11; return r < 2 ? 0 : 11 - r;
        };
        return calc(d, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(d[12])
            && calc(d, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(d[13]);
    }
    function validarCnjMat(str) {
        const d = String(str || '').replace(/\D+/g, '');
        if (d.length !== 20) return false;
        const nnnnnnn = d.slice(0, 7), dd = d.slice(7, 9), aaaa = d.slice(9, 13), jtr = d.slice(13, 16), oooo = d.slice(16, 20);
        const num = nnnnnnn + aaaa + jtr + oooo + dd;
        let rem = 0;
        for (let i = 0; i < num.length; i++) rem = (rem * 10 + Number(num[i])) % 97;
        return rem === 1;
    }
    function validarPisMat(str) {
        const d = String(str || '').replace(/\D+/g, '');
        if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
        const p = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        let s = 0; for (let i = 0; i < 10; i++) s += Number(d[i]) * p[i];
        const r = 11 - (s % 11);
        return (r >= 10 ? 0 : r) === Number(d[10]);
    }
    function validarRenavamMat(str) {
        const d = String(str || '').replace(/\D+/g, '').padStart(11, '0');
        if (d.length !== 11) return false;
        const p = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        let s = 0; for (let i = 0; i < 10; i++) s += Number(d[i]) * p[i];
        const r = (s * 10) % 11;
        return (r >= 10 ? 0 : r) === Number(d[10]);
    }

    function mascaraCpf(s) {
        const d = String(s || '').replace(/\D+/g, '').slice(0, 11);
        return d.length === 11 ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : d;
    }
    function mascaraCnpj(s) {
        const d = String(s || '').replace(/\D+/g, '').slice(0, 14);
        return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : d;
    }
    function mascaraCnj(s) {
        const d = String(s || '').replace(/\D+/g, '').slice(0, 20);
        return d.length === 20 ? d.replace(/^(\d{7})(\d{2})(\d{4})(\d)(\d{2})(\d{4})$/, '$1-$2.$3.$4.$5.$6') : d;
    }
    function mascaraCep(s) {
        const d = String(s || '').replace(/\D+/g, '').slice(0, 8);
        return d.length === 8 ? d.replace(/^(\d{5})(\d{3})$/, '$1-$2') : d;
    }
    function mascaraTelefone(s) {
        const d = String(s || '').replace(/\D+/g, '');
        if (d.length === 11) return d.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
        if (d.length === 10) return d.replace(/^(\d{2})(\d{4})(\d{4})$/, '($1) $2-$3');
        return d;
    }
    function numeroPorExtensoBr(valorNum) {
        const n = Number(valorNum);
        if (!Number.isFinite(n)) return '';
        const neg = n < 0;
        const abs = Math.abs(n);
        const reais = Math.floor(abs + 1e-9);
        const cents = Math.round((abs - reais) * 100);
        const un = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
        const dez = ['dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
        const d2 = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
        const cen = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
        const ate999 = (v) => {
            if (v === 0) return '';
            if (v === 100) return 'cem';
            const c = Math.floor(v / 100), r = v % 100;
            const p = [];
            if (c > 0) p.push(cen[c]);
            if (r >= 10 && r < 20) p.push(dez[r - 10]);
            else {
                const dd = Math.floor(r / 10), uu = r % 10;
                if (dd > 0) p.push(d2[dd]);
                if (uu > 0) p.push(un[uu]);
            }
            return p.join(' e ');
        };
        const inteiroExt = (v) => {
            if (v === 0) return 'zero';
            const grps = [
                { v: Math.floor(v / 1e9) % 1000, s: 'bilhão', p: 'bilhões' },
                { v: Math.floor(v / 1e6) % 1000, s: 'milhão', p: 'milhões' },
                { v: Math.floor(v / 1e3) % 1000, s: 'mil', p: 'mil' },
                { v: v % 1000, s: '', p: '' }
            ].filter((g) => g.v > 0);
            return grps.map((g, idx) => {
                if (g.s === 'mil' && g.v === 1) return 'mil';
                const txtG = ate999(g.v);
                const suf = g.s ? (' ' + (g.v === 1 ? g.s : g.p)) : '';
                const sep = idx > 0 ? ((idx === grps.length - 1 && (g.v < 100 || g.v % 100 === 0)) ? ' e ' : ' ') : '';
                return sep + txtG + suf;
            }).join('').trim();
        };
        const partes = [];
        if (reais > 0 || cents === 0) partes.push(inteiroExt(reais) + (reais === 1 ? ' real' : ' reais'));
        if (cents > 0) partes.push(inteiroExt(cents) + (cents === 1 ? ' centavo' : ' centavos'));
        return (neg ? 'menos ' : '') + partes.join(' e ');
    }

    function levenshteinNorm(a, b) {
        const s1 = String(a ?? '').toLowerCase(), s2 = String(b ?? '').toLowerCase();
        if (s1 === s2) return 1;
        if (!s1.length || !s2.length) return 0;
        const m = s1.length, n = s2.length;
        let prev = new Array(n + 1);
        for (let j = 0; j <= n; j++) prev[j] = j;
        for (let i = 1; i <= m; i++) {
            const cur = [i];
            for (let j = 1; j <= n; j++) {
                const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
                cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
            }
            prev = cur;
        }
        return Number((1 - prev[n] / Math.max(m, n)).toFixed(4));
    }

    /* Avaliador matemático seguro CSP MV3-safe (zero eval) para `eval_math` */
    function avaliarExpressaoMatematicaSegura(exprStr, varsObj = {}) {
        const s = String(exprStr || '').replace(/\^/g, '**');
        const AvCls = (root && root.JusGovJsTsAvaliador) || null;
        const fnAv = AvCls && (typeof AvCls.avaliarExpressao === 'function' ? AvCls.avaliarExpressao : (typeof AvCls.avaliar === 'function' ? AvCls.avaliar : null));
        if (fnAv) {
            const envVars = Object.assign({
                pi: Math.PI, PI: Math.PI, e: Math.E, E: Math.E,
                sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, cbrt: Math.cbrt,
                abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
                log: Math.log, log10: Math.log10, pow: Math.pow, min: Math.min, max: Math.max
            }, varsObj || {});
            return Number(fnAv.call(AvCls, s, { resolverVar: (nm) => envVars[nm] }));
        }
        return Number(s) || 0;
    }

    /* Álgebra Matricial (Determinante, Inversa, Sistema Linear) */
    function matrizDet(M) {
        const n = M.length;
        if (n === 0) return 0;
        const A = M.map((r) => r.map(Number));
        let det = 1;
        for (let i = 0; i < n; i++) {
            let piv = i;
            for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;
            if (Math.abs(A[piv][i]) < 1e-12) return 0;
            if (piv !== i) { const tmp = A[i]; A[i] = A[piv]; A[piv] = tmp; det = -det; }
            det *= A[i][i];
            for (let r = i + 1; r < n; r++) {
                const f = A[r][i] / A[i][i];
                for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
            }
        }
        return Number(det.toFixed(10));
    }
    function matrizInv(M) {
        const n = M.length;
        const A = M.map((r, i) => r.map(Number).concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
        for (let i = 0; i < n; i++) {
            let piv = i;
            for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;
            if (Math.abs(A[piv][i]) < 1e-12) throw new Error('Matriz singular (determinante = 0).');
            if (piv !== i) { const t = A[i]; A[i] = A[piv]; A[piv] = t; }
            const div = A[i][i];
            for (let c = 0; c < 2 * n; c++) A[i][c] /= div;
            for (let r = 0; r < n; r++) {
                if (r === i) continue;
                const f = A[r][i];
                for (let c = 0; c < 2 * n; c++) A[r][c] -= f * A[i][c];
            }
        }
        return A.map((r) => r.slice(n).map((v) => Number(v.toFixed(10))));
    }
    function resolverSistemaLinear(M, b) {
        const inv = matrizInv(M);
        return inv.map((row) => Number(row.reduce((acc, v, j) => acc + v * Number(b[j] || 0), 0).toFixed(10)));
    }

    function dividirArgsTopo(str) {
        const out = []; let buf = ''; let prof = 0; let q = null; let esc = false;
        for (let i = 0; i < str.length; i++) {
            const c = str[i];
            if (q) { buf += c; if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === q) q = null; continue; }
            if (c === '"' || c === "'" || c === '`') { q = c; buf += c; continue; }
            if (c === '(' || c === '[' || c === '{') { prof++; buf += c; continue; }
            if (c === ')' || c === ']' || c === '}') { prof = Math.max(0, prof - 1); buf += c; continue; }
            if (c === ',' && prof === 0) { out.push(buf.trim()); buf = ''; continue; }
            buf += c;
        }
        if (buf.trim() || out.length > 0) out.push(buf.trim());
        return out.filter((x) => x !== '');
    }

    function dividirPipeTopo(cadeia) {
        const out = []; let buf = ''; let prof = 0; let q = null; let esc = false;
        for (let i = 0; i < cadeia.length; i++) {
            const c = cadeia[i];
            if (q) { buf += c; if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === q) q = null; continue; }
            if (c === '"' || c === "'" || c === '`') { q = c; buf += c; continue; }
            if (c === '(' || c === '[' || c === '{') { prof++; buf += c; continue; }
            if (c === ')' || c === ']' || c === '}') { prof = Math.max(0, prof - 1); buf += c; continue; }
            if (c === '|' && prof === 0 && cadeia[i + 1] !== '|') {
                if (cadeia[i + 1] === '>') i++;
                if (buf.trim()) out.push(buf.trim());
                buf = '';
                continue;
            }
            buf += c;
        }
        if (buf.trim()) out.push(buf.trim());
        return out;
    }

    /* Mapa de sinônimos en_US <-> pt_BR (preenchido dinamicamente + base estática) */
    const ALIAS_PT_PARA_EN = Object.create(null);
    const ALIAS_EN_PARA_PT = Object.create(null);
    const PARES_BILINGUES_BASE = [
        ['trim', 'trim'], ['trim_left', 'trim_inicio'], ['trim_right', 'trim_fim'], ['compact', 'compactar'],
        ['word', 'palavra'], ['words', 'palavras'], ['left', 'inicio'], ['mid', 'meio'], ['right', 'fim'],
        ['slice', 'fatia_texto'], ['before', 'antes'], ['after', 'depois'], ['between', 'entre'], ['split', 'split'],
        ['replace', 'sub'], ['remove', 'remover'], ['prepend', 'prefixo'], ['append', 'apensar'],
        ['pad_start', 'pad_inicio'], ['pad_end', 'pad_fim'], ['to_upper', 'upper'], ['to_lower', 'lower'],
        ['title_case', 'capitalizar'], ['strip_accents', 'sem_acentos'], ['only_numbers', 'numeros'],
        ['only_letters', 'letras'], ['length', 'tamanho'], ['regex_extract', 'regex'], ['regex_extract_all', 'regex_todos'], ['lines', 'linhas'],
        ['eq', 'igual'], ['neq', 'diferente'], ['gt', 'maior_que'], ['lt', 'menor_que'], ['ge', 'maior_igual'], ['le', 'menor_igual'],
        ['in_range', 'entre_num'], ['contains', 'contem'], ['not_contains', 'nao_contem'], ['starts_with', 'comeca_com'],
        ['ends_with', 'termina_com'], ['is_empty', 'vazio'], ['is_not_empty', 'nao_vazio'], ['not', 'nao'], ['and', 'e'], ['or', 'ou'], ['regex_match', 'regex_match'],
        ['add', 'somar'], ['sub', 'subtrair'], ['mul', 'multiplicar'], ['div', 'dividir'], ['mod', 'resto'],
        ['inc', 'inc'], ['dec', 'dec'], ['abs', 'modulo'], ['neg', 'neg'], ['round', 'arredondar'], ['trunc', 'inteiro'],
        ['ceil', 'teto'], ['floor', 'piso'], ['min', 'min'], ['max', 'max'], ['to_number', 'numero'], ['percent', 'porcentagem'],
        ['today', 'hoje'], ['now', 'agora'], ['format_date_br', 'data_br'], ['format_time_br', 'hora_br'], ['format_datetime_br', 'data_hora_br'],
        ['add_days', '+dias'], ['sub_days', '-dias'], ['add_months', '+meses'], ['add_years', '+anos'], ['add_hours', '+horas'], ['add_minutes', '+minutos'],
        ['days_until', 'dias_ate'], ['hours_until', 'horas_ate'], ['minutes_until', 'minutos_ate'],
        ['day', 'dia'], ['month', 'mes'], ['year', 'ano'], ['weekday', 'dia_semana'], ['start_of_month', 'inicio_mes'], ['end_of_month', 'fim_mes'],
        ['at', 'item'], ['first', 'primeiro'], ['last', 'ultimo'], ['slice_list', 'fatia'], ['join', 'juntar'],
        ['unique', 'unicos'], ['sort', 'ordenar'], ['reverse', 'inverter'], ['filter_by', 'filtrar'], ['count', 'contar'],
        ['includes', 'contem_item'], ['index_of', 'indice'],
        ['get', 'prop'], ['set', 'definir'], ['delete_key', 'remover_prop'], ['keys', 'chaves'], ['values', 'valores'],
        ['parse_json', 'de_json'], ['to_json', 'para_json'], ['merge', 'mesclar'],
        ['inner_text', 'texto_interno'], ['inner_html', 'html'], ['input_value', 'valor_input'], ['attr', 'atributo'],
        ['dataset', 'data_attr'], ['is_visible', 'visivel'], ['is_enabled', 'habilitado'], ['exists', 'existe'],
        ['parent', 'pai'], ['child', 'filho'], ['next_sibling', 'proximo'],
        ['default', 'padrao'], ['coalesce', 'coalescer'], ['ou_se_nulo', 'ou_se_nulo'], ['acesso_seguro', 'acesso_seguro'], ['between_all', 'extrair_todos_entre'], ['type_of', 'tipo'], ['url_encode', 'url_encode'], ['url_decode', 'url_decode'],
        ['base64_encode', 'base64_encode'], ['base64_decode', 'base64_decode'], ['md5', 'hash_md5'], ['log', 'log'],
        ['extract_cpf', 'cpf'], ['extract_cnpj', 'cnpj'], ['extract_cnj', 'cnj'], ['extract_oab', 'oab'], ['extract_cep', 'cep'],
        ['extract_phone', 'telefone'], ['extract_email', 'email'], ['mask_cpf', 'mascara_cpf'], ['mask_cnpj', 'mascara_cnpj'],
        ['mask_cnj', 'mascara_cnj'], ['mask_cep', 'mascara_cep'], ['is_valid_cpf', 'cpf_valido'], ['is_valid_cnpj', 'cnpj_valido'],
        ['is_valid_cnj', 'cnj_valido'], ['format_currency_br', 'moeda_br'], ['add_business_days', '+dias_uteis'], ['sub_business_days', '-dias_uteis'],
        ['next_business_day', 'proximo_dia_util'], ['is_business_day', 'eh_dia_util'], ['plain_date', 'data_plana'], ['plain_add_days', '+dias_plano'], ['plain_diff_days', 'diff_dias_plano'],
        ['strip_html', 'remover_html'], ['escape_html', 'escapar_html'], ['normalize_spaces', 'normalizar_espacos'],
        ['slugify', 'slug'], ['camel_case', 'camel_case'], ['snake_case', 'snake_case'], ['pascal_case', 'pascal_case'],
        ['repeat', 'repetir'], ['reverse_str', 'inverter_texto'], ['truncate', 'truncar'], ['mask_sensitive', 'ocultar_dados'],
        ['similarity', 'similaridade'], ['word_count', 'contar_palavras'], ['count_occurrences', 'contar_ocorrencias'], ['wrap', 'envolver'],
        ['pow', 'potencia'], ['sqrt', 'raiz_quadrada'], ['cbrt', 'raiz_cubica'], ['log10', 'log10'], ['ln', 'log_natural'],
        ['clamp', 'limitar'], ['sign', 'sinal'], ['random_int', 'aleatorio_int'], ['sum', 'soma'], ['avg', 'media'],
        ['median', 'mediana'], ['min_list', 'minimo_lista'], ['max_list', 'maximo_lista'], ['std_dev', 'desvio_padrao'],
        ['map_pipe', 'mapear'], ['filter_pipe', 'filtrar_expr'], ['reject_pipe', 'rejeitar_expr'], ['find_pipe', 'encontrar'],
        ['every_pipe', 'todos'], ['some_pipe', 'algum'], ['pluck', 'extrair_campo'], ['group_by', 'agrupar_por'],
        ['sort_by', 'ordenar_por'], ['chunk', 'dividir_lotes'], ['flatten', 'achatar'], ['compact_list', 'limpar_nulos'],
        ['intersect', 'intersecao'], ['diff', 'diferenca_lista'], ['zip', 'parear'],
        ['has_key', 'tem_chave'], ['pick', 'selecionar_chaves'], ['omit', 'omitir_chaves'], ['entries', 'entradas'],
        ['from_entries', 'de_entradas'], ['to_csv', 'para_csv'], ['from_csv', 'de_csv'], ['to_query_string', 'para_query_url'], ['from_query_string', 'de_query_url'],
        ['parse_date', 'ler_data'], ['to_iso', 'para_iso'], ['to_unix', 'para_unix'], ['from_unix', 'de_unix'],
        ['is_before', 'antes_de'], ['is_after', 'depois_de'], ['is_same_day', 'mesmo_dia'], ['is_weekend', 'eh_fim_de_semana'],
        ['age_years', 'idade_anos'], ['date_full_br', 'data_extenso'],
        ['query', 'buscar_um'], ['query_all', 'buscar_todos'], ['closest', 'ancestral'], ['prev_sibling', 'anterior'],
        ['siblings', 'irmaos'], ['has_class', 'tem_classe'], ['is_checked', 'marcado'], ['selected_text', 'texto_selecionado'],
        ['table_to_json', 'tabela_para_json'], ['rect', 'coordenadas'],
        ['parse_cnj', 'decompor_cnj'], ['cnj_court', 'tribunal_cnj'], ['cnj_year', 'ano_cnj'],
        ['extract_currency', 'extrair_moeda'], ['extract_all_currencies', 'extrair_todas_moedas'], ['extract_percent', 'extrair_percentual'],
        ['extract_dates', 'extrair_datas'], ['extract_cpfs', 'extrair_cpfs'], ['extract_cnpjs', 'extrair_cnpjs'], ['extract_cnjs', 'extrair_cnjs'],
        ['mask_phone', 'mascara_telefone'], ['mask_oab', 'mascara_oab'], ['is_valid_email', 'email_valido'],
        ['is_valid_cep', 'cep_valido'], ['is_valid_pis', 'pis_valido'], ['is_valid_renavam', 'renavam_valido'], ['is_valid_placa', 'placa_valida'],
        ['procedural_deadline', 'prazo_processual'], ['business_days_between', 'dias_uteis_entre'], ['number_to_words_br', 'valor_extenso'],
        ['uuid', 'gerar_uuid'], ['nanoid', 'gerar_id_curto'], ['sha256', 'hash_sha256'], ['sha1', 'hash_sha1'], ['hex_encode', 'para_hex'], ['hex_decode', 'de_hex'],
        ['to_markdown_table', 'para_tabela_md'], ['file_extension', 'extensao_arquivo'], ['file_basename', 'nome_arquivo'],
        ['fuzzy_match', 'busca_aproximada'], ['extract_key_values', 'extrair_pares_chave_valor'], ['classify_text', 'classificar_texto'],
        ['extract_entities_br', 'extrair_entidades_br'], ['summarize_sentences', 'resumir_frases'], ['detect_language', 'detectar_idioma'],
        ['normalize_person_name', 'normalizar_nome_pessoa'], ['eval_pipe', 'executar_pipe'], ['env_vars', 'listar_variaveis'], ['benchmark', 'medir_tempo'],
        ['bit_and', 'bit_e'], ['bit_or', 'bit_ou'], ['bit_xor', 'bit_xor'], ['bit_not', 'bit_nao'], ['shl', 'deslocar_esq'], ['shr', 'deslocar_dir'],
        ['to_base', 'para_base'], ['from_base', 'de_base'], ['char_code', 'codigo_char'], ['from_char_code', 'de_codigo_char'],
        ['where_eq', 'onde_igual'], ['where_in', 'onde_em'], ['inner_join', 'juntar_tabelas'], ['distinct_by', 'distintos_por'], ['pivot_count', 'contar_por'], ['paginate', 'paginar'],
        ['push', 'empilhar'], ['pop', 'desempilhar'], ['shift', 'desenfileirar'], ['transpose', 'transpor_matriz'],
        ['matrix_get', 'matriz_obter'], ['matrix_set', 'matriz_definir'], ['matrix_has', 'matriz_existe'], ['matrix_delete', 'matriz_remover'], ['matrix_dims', 'matriz_dims'], ['matrix_depth', 'matriz_profundidade'], ['matrix_row', 'matriz_linha'], ['matrix_col', 'matriz_coluna'], ['matrix_sub', 'matriz_sub'], ['matrix_reshape', 'matriz_redimensionar'], ['matrix_find_coords', 'matriz_buscar_coords'], ['matrix_replace_all', 'matriz_substituir_todos'], ['matrix_fill', 'matriz_preencher'], ['matrix_pivot', 'matriz_pivotar'], ['matrix_to_csv', 'matriz_para_csv'], ['matrix_from_csv', 'matriz_de_csv'], ['matrix_to_md', 'matriz_para_md'], ['matrix_from_md', 'matriz_de_md'],
        ['deep_merge', 'mesclar_profundo'], ['deep_clone', 'clonar_profundo'], ['flatten_tree', 'achatar_arvore'],
        ['regex_groups', 'regex_grupos'], ['regex_replace_pipe', 'regex_sub_pipe'], ['regex_test', 'regex_testar'],
        ['jwt_decode', 'decodificar_jwt'], ['validate_schema', 'validar_esquema'],
        ['compound_interest', 'juros_compostos'], ['simple_interest', 'juros_simples'], ['pmt', 'parcela_price'],
        ['present_value', 'valor_presente'], ['apply_index_series', 'corrigir_serie_indices'], ['pro_rata_days', 'juros_pro_rata'],
        ['topo_sort', 'ordenar_dependencias'], ['shortest_path', 'menor_caminho'], ['connected_components', 'grupos_conectados'],
        ['create_fsm', 'criar_maquina_estado'], ['fsm_send', 'maquina_evento'],
        ['identity', 'identidade'], ['constant', 'constante'], ['juxt', 'justapor'], ['zip_with_keys', 'rotular_lista'], ['aperture', 'janela_deslizante'], ['partition', 'particionar'],
        ['haversine_km', 'distancia_geo_km'], ['point_in_box', 'ponto_na_caixa'], ['boxes_overlap', 'caixas_sobrepoem'],
        ['deg_to_rad', 'graus_para_rad'], ['rad_to_deg', 'rad_para_graus'], ['sin', 'seno'], ['cos', 'cosseno'], ['tan', 'tangente'],
        ['format_bytes', 'formatar_bytes'], ['parse_bytes', 'ler_bytes'], ['format_duration', 'formatar_duracao'],
        ['convert_unit', 'converter_unidade'], ['freq_to_wavelength_m', 'freq_para_onda_m'],
        ['dot_product', 'produto_escalar'], ['vector_norm', 'norma_vetor'], ['cosine_similarity', 'similaridade_cosseno'], ['normalize_vector', 'normalizar_vetor'],
        ['is_online', 'esta_online'], ['parse_url', 'decompor_url'], ['build_url', 'montar_url'],
        ['fake_cpf', 'gerar_cpf_teste'], ['fake_cnpj', 'gerar_cnpj_teste'], ['fake_cnj', 'gerar_cnj_teste'],
        ['random_choice', 'escolher_aleatorio'], ['shuffle_list', 'embaralhar_lista'],
        ['html_to_markdown', 'html_para_markdown'], ['markdown_to_html', 'markdown_para_html'], ['extract_urls', 'extrair_urls'],
        ['extract_hashtags', 'extrair_tags'], ['split_sentences', 'dividir_frases'], ['redact_pii', 'anonimizar_lgpd'],
        ['highlight_terms', 'destacar_termos'], ['word_frequency', 'frequencia_palavras'],
        ['set_path', 'definir_caminho'], ['flatten_object', 'achatar_objeto'], ['unflatten_object', 'desachatar_objeto'],
        ['rename_keys', 'renomear_chaves'], ['diff_objects', 'comparar_objetos'], ['map_values', 'mapear_valores'], ['filter_keys', 'filtrar_chaves'],
        ['eval_math', 'calcular_expressao'], ['log_base', 'log_base'], ['factorial', 'fatorial'], ['nCr', 'combinacao'], ['nPr', 'arranjo'],
        ['gcd', 'mdc'], ['lcm', 'mmc'], ['is_prime', 'eh_primo'],
        ['matrix_add', 'matriz_somar'], ['matrix_sub', 'matriz_subtrair'], ['matrix_scale', 'matriz_escalar'],
        ['matrix_mul', 'matriz_multiplicar'], ['matrix_det', 'matriz_determinante'], ['matrix_inv', 'matriz_inversa'],
        ['matrix_trace', 'matriz_traco'], ['matrix_identity', 'matriz_identidade'], ['solve_linear', 'resolver_sistema_linear'],
        ['linear_regression', 'regressao_linear'], ['predict_linear', 'prever_linear'], ['moving_average', 'media_movel'], ['percentile', 'percentil'],
        ['iif', 'se_entao'], ['switch_case', 'escolher'], ['tap', 'espiar'], ['try_catch', 'tentar'],
        ['assert', 'garantir'], ['retry', 'tentar_novamente'], ['save_var', 'salvar_var'], ['load_var', 'ler_var'],
        ['click', 'clicar'], ['double_click', 'duplo_clique'], ['type_text', 'digitar'], ['clear_input', 'limpar_campo'],
        ['select_option', 'selecionar_opcao'], ['set_checked', 'marcar_check'], ['focus', 'focar'], ['scroll_into_view', 'rolar_ate'],
        ['press_key', 'pressionar_tecla'], ['wait_selector', 'aguardar_elemento'], ['wait_hidden', 'aguardar_sumir'], ['sleep', 'esperar'],
        ['http_get', 'http_get'], ['http_post', 'http_post'], ['current_url', 'url_atual'], ['page_title', 'titulo_pagina'],
        ['navigate', 'navegar'], ['open_tab', 'abrir_aba'], ['copy_clipboard', 'copiar_transferencia'], ['read_clipboard', 'ler_transferencia'],
        ['storage_set', 'salvar_storage'], ['storage_get', 'ler_storage'], ['storage_remove', 'remover_storage'], ['cache_memo', 'cache_temp'],
        ['download_file', 'baixar_arquivo'], ['smart_find_element', 'encontrar_campo_por_rotulo'],
        ['reduce_pipe', 'reduzir'], ['each_pipe', 'para_cada'], ['range', 'sequencia'], ['repeat_until', 'repetir_ate'],
        ['define_macro', 'definir_macro'], ['call_macro', 'chamar_macro'],
        ['parallel_map', 'mapear_paralelo'], ['race_pipe', 'corrida'], ['with_timeout', 'com_tempo_limite'], ['mutex_lock', 'bloquear_recurso'],
        ['watch_dom', 'observar_dom'], ['wait_network', 'aguardar_rede'], ['dispatch_event', 'disparar_evento'], ['debounce_pipe', 'estabilizar'],
        ['toast', 'notificar'], ['prompt_input', 'perguntar_texto'], ['confirm_step', 'confirmar_passo'], ['highlight', 'destacar'],
        ['extract_pdf_text', 'extrair_texto_pdf'], ['parse_xml', 'de_xml'], ['xpath', 'xpath'], ['render_template', 'preencher_modelo'],
        ['breakpoint', 'ponto_parada'], ['trace_pipe', 'rastrear_pipe'], ['mock_value', 'simular_valor'],
        ['deep_query', 'buscar_profundo'], ['deep_query_all', 'buscar_todos_profundo'], ['in_frame', 'no_iframe'], ['shadow_root', 'raiz_shadow'],
        ['by_text', 'por_texto'], ['by_role', 'por_papel'], ['shadow_pierce', 'atravessar_shadow'], ['computed_style', 'estilo_computado'],
        ['hover', 'passar_mouse'], ['right_click', 'clique_direito'], ['drag_to', 'arrastar_para'], ['paste_html', 'colar_html'],
        ['hotkey', 'atalho_teclado'], ['scroll_page', 'rolar_pagina'],
        ['attach_file', 'anexar_arquivo'], ['fetch_blob_base64', 'baixar_como_base64'], ['screenshot_element', 'capturar_elemento'], ['print_to_pdf_blob', 'imprimir_pagina_pdf'],
        ['wait_network_idle', 'aguardar_rede_ociosa'], ['wait_dom_stable', 'aguardar_dom_estavel'], ['wait_text', 'aguardar_texto'],
        ['wait_url_change', 'aguardar_mudanca_url'], ['wait_condition', 'aguardar_condicao'],
        ['get_cookie', 'ler_cookie'], ['set_cookie', 'definir_cookie'], ['inject_css', 'injetar_css'], ['eval_page_js', 'executar_js_pagina'],
        ['broadcast_msg', 'enviar_mensagem_abas'], ['reload_page', 'recarregar_pagina'],
        ['auto_extract_form', 'extrair_formulario'], ['auto_fill_form', 'preencher_formulario'], ['read_neighbor_value', 'ler_valor_vizinho'],
        ['smart_table_extract', 'extrair_tabela_inteligente'], ['auto_paginate', 'paginar_e_coletar'], ['detect_captcha_or_block', 'detectar_bloqueio'],
        ['ai_ask', 'ia_perguntar'], ['ai_extract_json', 'ia_extrair_json'], ['ai_vision_read', 'ia_ler_imagem'],
        ['smart_locate', 'localizar_resiliente'], ['heal_selector', 'curar_seletor'], ['anchor_near', 'ancorar_perto_de'],
        ['find_clickable_with', 'encontrar_clicavel'], ['dismiss_overlays', 'fechar_popups_tela'],
        ['distill_page_map', 'destilar_mapa_pagina'], ['act_on_map_id', 'agir_no_mapa'], ['extract_main_article', 'extrair_conteudo_principal'],
        ['detect_page_intent', 'detectar_tipo_pagina'], ['read_region', 'ler_regiao_tela'],
        ['ai_act', 'ia_agir'], ['ai_agent_goal', 'ia_executar_objetivo'], ['ai_assert_page', 'ia_verificar_tela'], ['ai_decide_branch', 'ia_decidir_rota'],
        ['semantic_remember', 'memoria_gravar'], ['semantic_recall', 'memoria_buscar'], ['is_already_processed', 'ja_processado'], ['mark_processed', 'marcar_processado'],
        ['human_sleep', 'espera_humana'], ['human_type', 'digitar_humano'], ['rate_limit', 'limitar_ritmo'], ['circuit_breaker', 'disjuntor'],
        ['run_in_tab', 'executar_na_aba'], ['collect_all_tabs', 'coletar_todas_abas'], ['on_url_match', 'ao_abrir_url'], ['schedule_every', 'agendar_cada'],
        ['ws_send_and_wait', 'ws_enviar_aguardar'], ['http_stream_lines', 'ler_stream_linhas'], ['run_in_worker', 'executar_em_worker'],
        ['speak_text', 'falar_texto'], ['play_beep', 'tocar_alerta'], ['image_to_base64', 'imagem_para_base64'],
        ['ocr_image', 'ler_texto_imagem'], ['qr_decode', 'ler_qrcode'], ['qr_encode', 'gerar_qrcode'], ['geo_location', 'geolocalizacao'], ['notify_desktop', 'notificar_desktop'],
        ['gzip_compress', 'comprimir_gzip'], ['gzip_decompress', 'descomprimir_gzip'],
        ['db_put', 'banco_gravar'], ['db_get', 'banco_buscar_id'], ['db_query', 'banco_consultar'], ['db_delete', 'banco_excluir'], ['db_clear', 'banco_limpar'],
        ['hmac_sha256', 'assinatura_hmac'], ['aes_encrypt', 'criptografar_aes'], ['aes_decrypt', 'descriptografar_aes'],
        ['audit_log', 'registrar_auditoria'], ['checkpoint_save', 'salvar_ponto_retomada'], ['checkpoint_resume', 'retomar_ponto'],
        ['memoize', 'memoizar'], ['once_per_session', 'uma_vez_por_sessao'], ['ping_url', 'pingar_url'],
        ['json_path', 'caminho_json'], ['infer_schema', 'inferir_esquema'],
        ['tab_create', 'aba_criar'], ['tab_close', 'aba_fechar'], ['tab_group', 'aba_agrupar'], ['tab_capture_visible', 'aba_print_tela'],
        ['tab_discard', 'aba_hibernar'], ['tab_mute', 'aba_silenciar'],
        ['chrome_download', 'chrome_baixar'], ['wait_download_complete', 'aguardar_download'], ['download_search', 'buscar_downloads'],
        ['net_block_urls', 'rede_bloquear_urls'], ['net_set_headers', 'rede_injetar_cabecalhos'], ['net_clear_dynamic_rules', 'rede_limpar_regras'],
        ['trusted_click', 'clique_nativo_cdp'], ['trusted_type', 'digitar_nativo_cdp'], ['cdp_print_pdf', 'gerar_pdf_nativo_cdp'], ['cdp_emulate_device', 'emular_dispositivo_cdp'],
        ['chrome_get_cookie', 'chrome_ler_cookie'], ['chrome_set_cookie', 'chrome_definir_cookie'], ['exec_main_world', 'executar_mundo_main'],
        ['ext_storage_sync_set', 'ext_sincronizar_gravar'], ['ext_storage_sync_get', 'ext_sincronizar_ler'],
        ['badge_set', 'icone_badge'], ['sidepanel_open', 'abrir_painel_lateral'], ['context_menu_add', 'menu_contexto_criar'], ['chrome_notify', 'chrome_notificar'], ['page_action_rule', 'regra_ativar_icone'],
        ['alarm_create', 'alarme_criar'], ['alarm_clear', 'alarme_cancelar'], ['offscreen_exec', 'executar_offscreen'],
        ['nav_get_all_frames', 'nav_listar_frames'], ['exec_in_frame_id', 'executar_no_frame_id'], ['wait_navigation_committed', 'aguardar_navegacao'],
        ['capture_mhtml_blob', 'capturar_pagina_mhtml'], ['save_page_snapshot', 'salvar_snapshot_pagina'],
        ['session_restore_last', 'restaurar_ultima_aba'], ['session_recent_closed', 'listar_abas_fechadas'],
        ['history_search', 'historico_buscar'], ['bookmark_add', 'favorito_salvar'], ['bookmark_search', 'favorito_buscar'],
        ['omnibox_set_suggestion', 'omnibox_sugerir'], ['omnibox_on_command', 'omnibox_registrar_comando'],
        ['clear_site_data', 'limpar_dados_site'], ['clear_recent_cache', 'limpar_cache_recente'],
        ['keep_awake', 'manter_tela_ativa'], ['window_popup', 'janela_popup'], ['system_info', 'info_sistema'],
        ['pick_folder', 'escolher_pasta'], ['list_folder_files', 'listar_arquivos_pasta'], ['read_local_file', 'ler_arquivo_local'], ['write_local_file', 'gravar_arquivo_local'],
        ['native_send', 'nativo_enviar'], ['native_exec', 'nativo_executar'],
        ['read_xlsx', 'ler_excel'], ['write_xlsx', 'gerar_excel'], ['fill_docx_template', 'preencher_word_modelo'],
        ['cdp_network_capture', 'cdp_capturar_rede'], ['cdp_get_response_body', 'cdp_ler_corpo_resposta'],
        ['expect_eq', 'esperar_igual'], ['expect_throws', 'esperar_erro'], ['test_suite', 'suite_testes'],
        ['extract_around', 'extrair_ao_redor'], ['extract_between_all', 'extrair_todos_entre'], ['extract_line_with', 'extrair_linha_com'],
        ['extract_all_lines_with', 'extrair_todas_linhas_com'], ['extract_paragraph_with', 'extrair_paragrafo_com'],
        ['normalize_whitespace', 'normalizar_quebras'], ['strip_boilerplate', 'limpar_cabecalho_rodape'],
        ['find_by_label', 'buscar_por_rotulo'], ['find_in_row', 'buscar_na_linha'], ['find_below', 'buscar_abaixo'],
        ['find_right_of', 'buscar_a_direita'], ['query_visible', 'buscar_visivel'], ['scroll_until_found', 'rolar_ate_encontrar'],
        ['extract_money_all', 'extrair_valores_moeda'], ['extract_dates_all', 'extrair_datas'], ['parse_written_date_br', 'data_extenso_para_br']
    ];
    PARES_BILINGUES_BASE.forEach(([en, pt]) => {
        ALIAS_PT_PARA_EN[pt.toLowerCase()] = en;
        ALIAS_EN_PARA_PT[en.toLowerCase()] = pt;
    });
    const ALIASES_PT_EXTRAS = {
        aguardar_seletor: 'wait_selector', copiar_clipboard: 'copy_clipboard', clique_nativo: 'trusted_click',
        executar_mundo_principal: 'exec_main_world', mapear_pipe: 'map_pipe', filtrar_pipe: 'filter_pipe',
        rejeitar_pipe: 'reject_pipe', encontrar_pipe: 'find_pipe', aba_capturar_tela: 'tab_capture_visible',
        cdp_imprimir_pdf: 'cdp_print_pdf', salvar_snapshot_mhtml: 'save_page_snapshot', buscar: 'query',
        coelescer: 'coalesce'
    };
    Object.keys(ALIASES_PT_EXTRAS).forEach((kAlt) => { ALIAS_PT_PARA_EN[kAlt] = ALIASES_PT_EXTRAS[kAlt]; });
    const _macrosGlobaisPipe = new Map();
    const _memoCachePipe = new Map();
    const _onceSessionPipe = new Set();
    const _MESES_MAP_EXT = {
        janeiro: '01', fevereiro: '02', marco: '03', 'março': '03', abril: '04', maio: '05', junho: '06',
        julho: '07', agosto: '08', setembro: '09', outubro: '10', novembro: '11', dezembro: '12'
    };


    /* ADR-117: Gating dinâmico de permissões orientado pelo manifest.json carregado */
    const PERMISSOES_POR_FN_MANIFEST = Object.freeze({"tab_create": ["tabs"], "tab_close": ["tabs"], "tab_group": ["tabs", "tabGroups"], "tab_capture_visible": ["tabs"], "tab_discard": ["tabs"], "tab_mute": ["tabs"], "chrome_download": ["downloads"], "wait_download_complete": ["downloads"], "download_search": ["downloads"], "net_block_urls": ["declarativeNetRequest"], "net_set_headers": ["declarativeNetRequest"], "net_clear_dynamic_rules": ["declarativeNetRequest"], "trusted_click": ["debugger"], "trusted_type": ["debugger"], "cdp_print_pdf": ["debugger"], "cdp_emulate_device": ["debugger"], "chrome_get_cookie": ["cookies"], "chrome_set_cookie": ["cookies"], "exec_main_world": ["scripting"], "ext_storage_sync_set": ["storage"], "ext_storage_sync_get": ["storage"], "sidepanel_open": ["sidePanel"], "context_menu_add": ["contextMenus"], "chrome_notify": ["notifications"], "page_action_rule": ["declarativeContent"], "alarm_create": ["alarms"], "alarm_clear": ["alarms"], "offscreen_exec": ["offscreen"], "nav_get_all_frames": ["webNavigation"], "exec_in_frame_id": ["scripting"], "wait_navigation_committed": ["webNavigation"], "capture_mhtml_blob": ["pageCapture"], "save_page_snapshot": ["pageCapture"], "session_restore_last": ["sessions"], "session_recent_closed": ["sessions"], "history_search": ["history"], "bookmark_add": ["bookmarks"], "bookmark_search": ["bookmarks"], "omnibox_set_suggestion": ["omnibox"], "omnibox_on_command": ["omnibox"], "clear_site_data": ["browsingData"], "clear_recent_cache": ["browsingData"], "keep_awake": ["power"], "system_info": ["system.cpu", "system.memory"], "native_send": ["nativeMessaging"], "native_exec": ["nativeMessaging"], "cdp_network_capture": ["debugger"], "cdp_get_response_body": ["debugger"]});
    const PERMISSOES_FALLBACK_MANIFEST = Object.freeze(["alarms", "browsingData", "clipboardWrite", "contextMenus", "cookies", "idle", "offscreen", "scripting", "sidePanel", "storage", "tabGroups", "tabs", "webNavigation", "webRequest"]);
    let _cacheCapsManifestPe = null;

    function obterCapacidadesManifestPe() {
        if (_cacheCapsManifestPe) return _cacheCapsManifestPe;
        const caps = new Set();
        try {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
                const mf = chrome.runtime.getManifest() || {};
                (Array.isArray(mf.permissions) ? mf.permissions : []).forEach((p) => caps.add(String(p)));
                (Array.isArray(mf.optional_permissions) ? mf.optional_permissions : []).forEach((p) => caps.add(String(p)));
                if (mf.omnibox && mf.omnibox.keyword) caps.add('omnibox');
                _cacheCapsManifestPe = caps;
                return caps;
            }
        } catch (_) { }
        PERMISSOES_FALLBACK_MANIFEST.forEach((p) => caps.add(p));
        _cacheCapsManifestPe = caps;
        return caps;
    }

    class JusGovMarcaPipeEngine {
        /* 13 Dominios Canonicos (contratoTipo) da Biblioteca Pipe */
        static get DOMINIOS_CONTRATO() {
            return Object.freeze([
                { numero: 1, id: 'String', titulo: 'Texto (String)', tiposJs: ['string'] },
                { numero: 2, id: 'Boolean', titulo: 'Booleana (Boolean)', tiposJs: ['boolean'] },
                { numero: 3, id: 'Number', titulo: 'Matematica (Number)', tiposJs: ['number'] },
                { numero: 4, id: 'DateTime', titulo: 'Data, Hora e Data/Hora (DateTime)', tiposJs: ['string', 'number', 'date'] },
                { numero: 5, id: 'Array', titulo: 'Listas / Colecoes (Array)', tiposJs: ['array'] },
                { numero: 6, id: 'Dictionary', titulo: 'Objetos / JSON (Dictionary)', tiposJs: ['object'] },
                { numero: 7, id: 'Element', titulo: 'DOM / Pagina Web (Element)', tiposJs: ['element', 'object'] },
                { numero: 8, id: 'Utils', titulo: 'Utilitarios / Controle e Codificacao (Utils)', tiposJs: ['any'] },
                { numero: 9, id: 'Specialized', titulo: 'Dominio Juridico, Documentos e Mascaras BR (Specialized)', tiposJs: ['string'] },
                { numero: 10, id: 'String Advanced', titulo: 'Texto Avancado e Analise Semantica (String Advanced)', tiposJs: ['string'] },
                { numero: 11, id: 'Math & Stats', titulo: 'Matematica Avancada e Estatistica (Math & Stats)', tiposJs: ['number', 'array'] },
                { numero: 12, id: 'Array Functional', titulo: 'Listas Avancadas e Operacoes Funcionais (Array Functional)', tiposJs: ['array'] },
                { numero: 13, id: 'Objects & CSV/Table', titulo: 'Objetos Avancados e Tabular (Objects & CSV/Table)', tiposJs: ['array', 'object', 'string'] },
                { numero: 14, id: 'DateTime Advanced', titulo: 'Data/Hora Avancada e Cronologia (DateTime Advanced)', tiposJs: ['string', 'number', 'date'] },
                { numero: 15, id: 'DOM Advanced', titulo: 'DOM Avancado e Inspecao de Pagina (DOM Advanced)', tiposJs: ['element', 'object'], ehDomOuEfeito: true },
                { numero: 16, id: 'Specialized Extended', titulo: 'Dominio Juridico, Financeiro e Documentos BR - Parte 2 (Specialized Extended)', tiposJs: ['string'] },
                { numero: 17, id: 'Security & IDs', titulo: 'Criptografia, Geracao de IDs e Seguranca (Security & IDs)', tiposJs: ['string'] },
                { numero: 18, id: 'Control Flow & Error Handling', titulo: 'Controle de Fluxo, Ramificacao e Resiliencia (Control Flow & Error Handling)', tiposJs: ['any'], ehDomOuEfeito: true },
                { numero: 19, id: 'Browser Actions', titulo: 'Acoes Ativas no DOM e Automacao de Interface (Browser Actions)', tiposJs: ['element', 'object', 'string'], ehDomOuEfeito: true },
                { numero: 27, id: 'Events, DOM Observers & Network Hooks', titulo: 'Eventos, Observadores Reativos e Interceptacao (Events, DOM Observers & Network Hooks)', tiposJs: ['element', 'object', 'string'], ehDomOuEfeito: true },
                { numero: 28, id: 'Human-in-the-Loop & UI Prompts', titulo: 'Interacao Humana, UI Rapida e Caixa de Ferramentas (Human-in-the-Loop & UI Prompts)', tiposJs: ['any'], ehDomOuEfeito: true },
                { numero: 30, id: 'Syntax Sugar & Ergonomics', titulo: 'Gramatica de Acucar Sintatico e Flexibilidade de Escrita (Syntax Sugar & Ergonomics)', tiposJs: ['any'] },
                { numero: 52, id: 'Financial & Actuarial', titulo: 'Financas, Juros, Amortizacao e Correcao Monetaria (Financial & Actuarial)', tiposJs: ['number', 'object'] },
                { numero: 64, id: 'Web Text & Markdown', titulo: 'Texto Web, Markdown e Extracao Estruturada (Web Text & Markdown)', tiposJs: ['string'] },
                { numero: 88, id: 'Context Text & Document Cleanup', titulo: 'Extracao Contextual de Texto e Limpeza Documental (Context Text & Document Cleanup)', tiposJs: ['string'] },
                { numero: 89, id: 'Smart DOM & Visual Locators', titulo: 'Localizacao Inteligente no DOM e Geometria Visual (Smart DOM & Visual Locators)', tiposJs: ['element', 'object', 'string'], ehDomOuEfeito: true },
                { numero: 90, id: 'Batch Financial & Date Parsers', titulo: 'Extracao em Lote de Datas e Valores Monetarios (Batch Financial & Date Parsers)', tiposJs: ['string', 'array'] }
            ]);
        }

        static listarDominiosContrato() {
            return this.DOMINIOS_CONTRATO.slice();
        }

        static obterContratoDominio(nomeOp) {
            const en = this.normalizarNomeEn(nomeOp);
            const mapa = (typeof self !== 'undefined' && self.__JUSGOV_PIPE_CONTRATO_MAP__) ? self.__JUSGOV_PIPE_CONTRATO_MAP__ : null;
            const dom = (mapa && mapa[en]) || 'Utils';
            const info = this.DOMINIOS_CONTRATO.find((d) => d.id === dom) || this.DOMINIOS_CONTRATO[7];
            return { operacao: en, contratoTipo: dom, dominioInfo: info };
        }

        static validarContratoDominio(nomeOp, valorEntrada) {
            const c = this.obterContratoDominio(nomeOp);
            const tipoAtual = Array.isArray(valorEntrada) ? 'array'
                : (valorEntrada instanceof Date ? 'date'
                : (typeof Element !== 'undefined' && valorEntrada instanceof Element ? 'element'
                : (valorEntrada === null ? 'null' : typeof valorEntrada)));
            const aceitos = (c.dominioInfo && c.dominioInfo.tiposJs) || ['any'];
            const ok = aceitos.includes('any') || aceitos.includes(tipoAtual) || valorEntrada === undefined || valorEntrada === null;
            return { ok, contratoTipo: c.contratoTipo, tipoAtual, aviso: ok ? '' : ('Esperado ' + aceitos.join('/') + ', recebido ' + tipoAtual) };
        }

        /* FEAT-166 (Cat. 30): Avaliador completo e autônomo de pipelines (`|>`, `|`, `-> $Var`, `??`, `?.`, `$item`/`@item`/`$index`, multilinha) */
        static _executarPassoBaseAutonomo(passoBruto, valAtual, helpers = {}) {
            const p = String(passoBruto || '').trim();
            const mFn = p.match(/^([+-]?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)(?:\s*\(([\s\S]*)\))?$/);
            if (!mFn) return { tratado: false };
            const fnEn = this.normalizarNomeEn(mFn[1]);
            const argsRaw = mFn[2] !== undefined ? dividirArgsTopo(mFn[2]) : [];
            const resArg = (i, defVal = undefined) => {
                if (i >= argsRaw.length) return defVal;
                const raw = String(argsRaw[i] || '').trim();
                if (typeof helpers.resolverArg === 'function') return helpers.resolverArg(raw);
                if (/^["'].*["']$/.test(raw)) return raw.slice(1, -1);
                if (raw === 'true') return true;
                if (raw === 'false') return false;
                if (raw === 'null') return null;
                if (raw === 'undefined') return undefined;
                if (raw.startsWith('[') || raw.startsWith('{')) { try { return JSON.parse(raw); } catch (_) { } }
                if (/^(?:\$|\$\$|@)[A-Za-zÀ-ÿ_]/.test(raw)) {
                    const nmV = raw.replace(/^(?:\$\$_?|\$__?|\$_?|@_?)/, '');
                    const snap = helpers.variaveisSnapshot || helpers.variaveis || {};
                    if (nmV in snap) return snap[nmV];
                    const nmLow = nmV.toLowerCase();
                    if ((nmLow === 'item' || nmLow === 'param') && 'item' in snap) return snap.item;
                    if (nmLow === 'index' && 'index' in snap) return snap.index;
                    if (nmLow === 'acc' && 'acc' in snap) return snap.acc;
                }
                const num = Number(raw.replace(',', '.'));
                return Number.isFinite(num) && raw !== '' ? num : raw;
            };
            const resStr = (i, defVal = '') => { const v = resArg(i, defVal); return v === undefined || v === null ? defVal : String(v); };
            const resNum = (i, defVal = 0) => { const v = resArg(i, defVal); const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : defVal; };
            const txt = valAtual === null || valAtual === undefined ? '' : String(valAtual);
            const ok = (v) => ({ tratado: true, valor: v });

            /* Cat. 30: Syntax Sugar & Ergonomics (ou_se_nulo / acesso_seguro) */
            if (fnEn === 'ou_se_nulo' || fnEn === 'coalesce' || fnEn === 'default') {
                if (valAtual !== null && valAtual !== undefined && (fnEn === 'ou_se_nulo' || txt !== '')) return ok(valAtual);
                for (let ci = 0; ci < argsRaw.length; ci++) {
                    const cand = resArg(ci, undefined);
                    if (cand !== null && cand !== undefined && (fnEn === 'ou_se_nulo' || String(cand) !== '')) return ok(cand);
                }
                return ok(null);
            }
            if (fnEn === 'acesso_seguro' || fnEn === 'get') {
                const cam = resStr(0, '');
                if (!cam) return ok(valAtual);
                const partes = cam.replace(/\?\./g, '.').split('.').filter(Boolean);
                let cur = valAtual;
                for (let pi = 0; pi < partes.length; pi++) {
                    if (cur === null || cur === undefined || typeof cur !== 'object') return ok(undefined);
                    const kP = partes[pi];
                    if (kP === '__proto__' || kP === 'constructor' || kP === 'prototype') return ok(undefined);
                    cur = cur[kP];
                }
                return ok(cur);
            }

            /* FEAT-163: Operações de Matriz Multidimensional (`matrix_*` / `matriz_*`) via MatrizEngine */
            if (fnEn.startsWith('matrix_')) {
                const StdP = (typeof self !== 'undefined' && self.JusGovMarcaStdlibCryptoAmbiente) || (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente) || null;
                const M = StdP && StdP.MatrizEngine;
                if (M) {
                    const argsVals = argsRaw.map((_, ix) => resArg(ix));
                    if (fnEn === 'matrix_get') return ok(M.lerCaminho(valAtual, argsVals.length === 1 && Array.isArray(argsVals[0]) ? argsVals[0] : argsVals));
                    if (fnEn === 'matrix_set') return ok(M.definirCaminho(M.clone(valAtual), argsVals[0], argsVals[1], argsVals[2] || '=').raiz);
                    if (fnEn === 'matrix_has') return ok(M.has(valAtual, argsVals.length === 1 && Array.isArray(argsVals[0]) ? argsVals[0] : argsVals));
                    if (fnEn === 'matrix_delete') { const cp = M.clone(valAtual); M.remove(cp, argsVals.length === 1 && Array.isArray(argsVals[0]) ? argsVals[0] : argsVals); return ok(cp); }
                    if (fnEn === 'matrix_dims') return ok(M.shape(valAtual));
                    if (fnEn === 'matrix_depth') return ok(M.depth(valAtual));
                    if (fnEn === 'matrix_row') return ok(M.row(valAtual, argsVals[0]));
                    if (fnEn === 'matrix_col') return ok(M.col(valAtual, argsVals[0]));
                    if (fnEn === 'matrix_sub') return ok(M.sub(valAtual, argsVals[0], argsVals[1], argsVals[2], argsVals[3]));
                    if (fnEn === 'matrix_reshape') return ok(M.reshape(valAtual, ...argsVals));
                    if (fnEn === 'matrix_find_coords') return ok(M.findCoords(valAtual, argsVals[0], argsVals[1] || {}));
                    if (fnEn === 'matrix_replace_all') return ok(M.replaceAll(valAtual, argsVals[0], argsVals[1], argsVals[2] || {}));
                    if (fnEn === 'matrix_fill') return ok(M.fill(valAtual, argsVals[0]));
                    if (fnEn === 'matrix_pivot') return ok(M.pivot(valAtual, argsVals[0], argsVals[1], argsVals[2] ?? null, argsVals[3] || 'count'));
                    if (fnEn === 'matrix_to_csv') return ok(M.toCsv(valAtual, argsVals[0] || ';'));
                    if (fnEn === 'matrix_from_csv') return ok(M.fromCsv(txt, argsVals[0] || ';', Boolean(argsVals[1])));
                    if (fnEn === 'matrix_to_md') return ok(M.toMarkdownTable(valAtual));
                    if (fnEn === 'matrix_from_md') return ok(M.fromMarkdownTable(txt, argsVals[0] !== false));
                }
            }

            /* Cat. 1..8: Operações núcleo autônomas */
            if (fnEn === 'trim') return ok(txt.trim());
            if (fnEn === 'trim_left') return ok(txt.trimStart());
            if (fnEn === 'trim_right') return ok(txt.trimEnd());
            if (fnEn === 'compact') return ok(txt.replace(/\s+/g, ' ').trim());
            if (fnEn === 'words') return ok(txt.trim() ? txt.trim().split(/\s+/) : []);
            if (fnEn === 'word') {
                const ws = txt.trim() ? txt.trim().split(/\s+/) : [];
                const idxRaw = String(resArg(0, 'first')).toLowerCase();
                if (!ws.length) return ok('');
                if (idxRaw === 'first' || idxRaw === 'primeiro') return ok(ws[0]);
                if (idxRaw === 'last' || idxRaw === 'ultimo' || idxRaw === 'último') return ok(ws[ws.length - 1]);
                const nI = Math.trunc(Number(idxRaw));
                return ok(Number.isFinite(nI) ? (ws[nI < 0 ? ws.length + nI : nI] || '') : ws[0]);
            }
            if (fnEn === 'to_upper' || fnEn === 'upper') return ok(txt.toUpperCase());
            if (fnEn === 'to_lower' || fnEn === 'lower') return ok(txt.toLowerCase());
            if (fnEn === 'only_numbers') return ok(txt.replace(/\D+/g, ''));
            if (fnEn === 'only_letters') return ok(txt.replace(/[^A-Za-zÀ-ÿ]+/g, ''));
            if (fnEn === 'length') return ok(Array.isArray(valAtual) ? valAtual.length : txt.length);
            if (fnEn === 'left') return ok(txt.slice(0, Math.max(0, Math.trunc(resNum(0, 0)))));
            if (fnEn === 'right') { const nR = Math.max(0, Math.trunc(resNum(0, 0))); return ok(nR === 0 ? '' : txt.slice(-nR)); }
            if (fnEn === 'slice') return ok(txt.slice(Math.trunc(resNum(0, 0)), argsRaw.length > 1 ? Math.trunc(resNum(1, txt.length)) : undefined));
            if (fnEn === 'replace') return ok(txt.split(resStr(0, '')).join(resStr(1, '')));
            if (fnEn === 'remove') return ok(txt.split(resStr(0, '')).join(''));
            if (fnEn === 'prepend') return ok(resStr(0, '') + txt);
            if (fnEn === 'append') return ok(txt + resStr(0, ''));
            if (fnEn === 'split') return ok(txt.split(resStr(0, ',')));
            if (fnEn === 'before') { const d = resStr(0, ''); const ix = d ? txt.indexOf(d) : -1; return ok(ix >= 0 ? txt.slice(0, ix) : txt); }
            if (fnEn === 'after') { const d = resStr(0, ''); const ix = d ? txt.indexOf(d) : -1; return ok(ix >= 0 ? txt.slice(ix + d.length) : ''); }
            if (fnEn === 'between') {
                const a = resStr(0, ''), b = resStr(1, '');
                const i1 = a ? txt.indexOf(a) : 0; if (i1 < 0) return ok('');
                const s1 = i1 + a.length; const i2 = b ? txt.indexOf(b, s1) : txt.length;
                return ok(i2 >= 0 ? txt.slice(s1, i2) : txt.slice(s1));
            }
            if (fnEn === 'between_all' || fnEn === 'extract_between_all') {
                const a = resStr(0, ''), b = resStr(1, '');
                if (!a || !b) return ok([]);
                const resB = []; let posB = 0;
                while (posB < txt.length) {
                    const i1 = txt.indexOf(a, posB); if (i1 < 0) break;
                    const s1 = i1 + a.length; const i2 = txt.indexOf(b, s1); if (i2 < 0) break;
                    resB.push(txt.slice(s1, i2)); posB = i2 + b.length;
                }
                return ok(resB);
            }
            if (fnEn === 'contains') return ok(txt.toLowerCase().includes(resStr(0, '').toLowerCase()));
            if (fnEn === 'not_contains') return ok(!txt.toLowerCase().includes(resStr(0, '').toLowerCase()));
            if (fnEn === 'starts_with') return ok(txt.toLowerCase().startsWith(resStr(0, '').toLowerCase()));
            if (fnEn === 'ends_with') return ok(txt.toLowerCase().endsWith(resStr(0, '').toLowerCase()));
            if (fnEn === 'eq') return ok(valAtual == resArg(0));
            if (fnEn === 'neq') return ok(valAtual != resArg(0));
            if (fnEn === 'gt') return ok(Number(valAtual) > resNum(0, 0));
            if (fnEn === 'lt') return ok(Number(valAtual) < resNum(0, 0));
            if (fnEn === 'ge') return ok(Number(valAtual) >= resNum(0, 0));
            if (fnEn === 'le') return ok(Number(valAtual) <= resNum(0, 0));
            if (fnEn === 'is_empty') return ok(valAtual === null || valAtual === undefined || (Array.isArray(valAtual) ? valAtual.length === 0 : txt.trim() === ''));
            if (fnEn === 'is_not_empty') return ok(!(valAtual === null || valAtual === undefined || (Array.isArray(valAtual) ? valAtual.length === 0 : txt.trim() === '')));
            if (fnEn === 'not') return ok(!valAtual);
            if (fnEn === 'add') return ok((Number(valAtual) || 0) + resNum(0, 0));
            if (fnEn === 'sub') return ok((Number(valAtual) || 0) - resNum(0, 0));
            if (fnEn === 'mul') return ok((Number(valAtual) || 0) * resNum(0, 1));
            if (fnEn === 'div') { const d = resNum(0, 1); return ok(d !== 0 ? (Number(valAtual) || 0) / d : 0); }
            if (fnEn === 'mod') { const d = resNum(0, 1); return ok(d !== 0 ? (Number(valAtual) || 0) % d : 0); }
            if (fnEn === 'abs') return ok(Math.abs(Number(valAtual) || 0));
            if (fnEn === 'round') { const cs = Math.max(0, Math.trunc(resNum(0, 0))); const f = Math.pow(10, cs); return ok(Math.round((Number(valAtual) || 0) * f) / f); }
            if (fnEn === 'trunc') return ok(Math.trunc(Number(valAtual) || 0));
            if (fnEn === 'ceil') return ok(Math.ceil(Number(valAtual) || 0));
            if (fnEn === 'floor') return ok(Math.floor(Number(valAtual) || 0));
            if (fnEn === 'to_number') return ok(Number(txt.replace(',', '.')) || 0);
            if (fnEn === 'format_date_br') {
                const mIso = txt.match(/^(\d{4})-(\d{2})-(\d{2})/);
                if (mIso) return ok(`${mIso[3]}/${mIso[2]}/${mIso[1]}`);
                return ok(txt);
            }
            if (fnEn === 'join') return ok(Array.isArray(valAtual) ? valAtual.join(resStr(0, ',')) : txt);
            if (fnEn === 'unique') return ok(Array.isArray(valAtual) ? Array.from(new Set(valAtual)) : [valAtual]);
            if (fnEn === 'count') return ok(Array.isArray(valAtual) ? valAtual.length : (valAtual && typeof valAtual === 'object' ? Object.keys(valAtual).length : txt.length));
            if (fnEn === 'first') return ok(Array.isArray(valAtual) ? valAtual[0] : txt.charAt(0));
            if (fnEn === 'last') return ok(Array.isArray(valAtual) ? valAtual[valAtual.length - 1] : txt.slice(-1));
            if (fnEn === 'at') return ok(Array.isArray(valAtual) ? valAtual[Math.trunc(resNum(0, 0))] : txt.charAt(Math.trunc(resNum(0, 0))));
            if (fnEn === 'reverse') return ok(Array.isArray(valAtual) ? valAtual.slice().reverse() : txt.split('').reverse().join(''));
            if (fnEn === 'sort') return ok(Array.isArray(valAtual) ? valAtual.slice().sort() : [valAtual]);
            if (fnEn === 'includes') return ok(Array.isArray(valAtual) ? valAtual.includes(resArg(0)) : txt.includes(resStr(0, '')));
            if (fnEn === 'parse_json') { try { return ok(JSON.parse(txt)); } catch (_) { return ok(null); } }
            if (fnEn === 'to_json') { try { return ok(JSON.stringify(valAtual)); } catch (_) { return ok('null'); } }
            if (fnEn === 'keys') return ok(valAtual && typeof valAtual === 'object' ? Object.keys(valAtual) : []);
            if (fnEn === 'values') return ok(valAtual && typeof valAtual === 'object' ? Object.values(valAtual) : []);
            if (fnEn === 'type_of') return ok(Array.isArray(valAtual) ? 'array' : (valAtual === null ? 'null' : typeof valAtual));
            return { tratado: false };
        }

        static executar(valorEntrada, cadeiaPipe, helpers = {}) {
            const exprLimpa = String(cadeiaPipe || '')
                .split(/\r?\n/)
                .map((ln) => ln.replace(/(^|\s)\/\/.*$/, '').trim())
                .filter(Boolean)
                .join(' ')
                .replace(/\|>/g, '|')
                .trim();
            if (!exprLimpa) return valorEntrada;

            const varsLoc = Object.assign({}, (helpers && (helpers.variaveisSnapshot || helpers.variaveis)) || {});
            const gravarVar = (nm, v) => {
                const k = String(nm || '').replace(/^(?:\$\$_?|\$__?|\$_?)/, '').trim();
                if (!k) return;
                varsLoc[k] = v;
                if (helpers && helpers.variaveis && typeof helpers.variaveis === 'object') helpers.variaveis[k] = v;
                if (helpers && typeof helpers.gravarVar === 'function') { try { helpers.gravarVar(k, v); } catch (_) { } }
                if (helpers && typeof helpers.definirVar === 'function') { try { helpers.definirVar(k, v); } catch (_) { } }
            };

            const resolverExpressaoValor = (tokRaw, vCur) => {
                const tk = String(tokRaw || '').trim();
                if (!tk) return vCur;
                if (/^(?:\$item|\$_item|@item|@param)$/i.test(tk)) return ('item' in varsLoc) ? varsLoc.item : vCur;
                if (/^(?:\$index|\$_index)$/i.test(tk)) return ('index' in varsLoc) ? varsLoc.index : 0;
                if (/^(?:\$acc|\$_acc)$/i.test(tk)) return ('acc' in varsLoc) ? varsLoc.acc : vCur;
                /* Acesso opcional encadeado: $Obj?.a?.b ou @item?.prop */
                if (tk.includes('?.')) {
                    const partes = tk.split('?.').map((x) => x.trim()).filter(Boolean);
                    let cur = resolverExpressaoValor(partes[0], vCur);
                    for (let i = 1; i < partes.length; i++) {
                        if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
                        const kP = partes[i];
                        if (kP === '__proto__' || kP === 'constructor' || kP === 'prototype') return undefined;
                        cur = cur[kP];
                    }
                    return cur;
                }
                if (/^(?:\$|\$\$)[A-Za-zÀ-ÿ_]/.test(tk)) {
                    const nm = tk.replace(/^(?:\$\$_?|\$__?|\$_?)/, '');
                    return (nm in varsLoc) ? varsLoc[nm] : undefined;
                }
                if ((tk.startsWith('"') && tk.endsWith('"')) || (tk.startsWith("'") && tk.endsWith("'"))) return tk.slice(1, -1);
                if (tk === 'true') return true;
                if (tk === 'false') return false;
                if (tk === 'null') return null;
                if (/^-?\d+(?:\.\d+)?$/.test(tk)) return Number(tk);
                return vCur;
            };

            const passos = dividirPipeTopo(exprLimpa);
            let valAtual = valorEntrada;
            const helpersExec = Object.assign({}, helpers || {}, {
                variaveisSnapshot: varsLoc,
                gravarVar,
                parsearData: (helpers && typeof helpers.parsearData === 'function') ? helpers.parsearData : (v) => {
                    const s = String(v || '').trim();
                    const mBr = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
                    if (mBr) return { data: new Date(Number(mBr[3]), Number(mBr[2]) - 1, Number(mBr[1])), temData: true, temHora: false, temSeg: false };
                    const mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
                    if (mIso) return { data: new Date(Number(mIso[1]), Number(mIso[2]) - 1, Number(mIso[3])), temData: true, temHora: false, temSeg: false };
                    const d = new Date(s);
                    return Number.isNaN(d.getTime()) ? null : { data: d, temData: true, temHora: false, temSeg: false };
                },
                formatarData: (helpers && typeof helpers.formatarData === 'function') ? helpers.formatarData : (inf) => {
                    if (!inf || !inf.data) return '';
                    const d = inf.data;
                    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
                },
                executarSubPipe: (vIn, exprSub, varsExtra) => {
                    const subVars = Object.assign({}, varsLoc, varsExtra || {});
                    const exStr = String(exprSub || '').trim();
                    if (!exStr) return vIn;
                    /* Se a sub-expressão inicia com $item / @item / @param seguido de pipe, remove o prefixo para encadear diretamente */
                    const mPref = exStr.match(/^(?:\$item|\$_item|@item|@param)\s*(?:\|>|\|)\s*([\s\S]+)$/);
                    if (mPref) return this.executar(vIn, mPref[1], Object.assign({}, helpersExec, { variaveisSnapshot: subVars, variaveis: subVars }));
                    if (exStr.includes('??') || exStr.includes('?.') || /^(?:\$item|\$_item|@item|@param|\$index|\$acc)\b/.test(exStr)) {
                        const Av = (typeof self !== 'undefined' && self.JusGovJsTsAvaliador) || (typeof window !== 'undefined' && window.JusGovJsTsAvaliador) || null;
                        if (Av && typeof Av.avaliar === 'function') {
                            try { return Av.avaliar(exStr, { locais: subVars, resolverVar: (k) => subVars[String(k).replace(/^(?:\$|@)/, '')] }); } catch (_) { }
                        }
                    }
                    return this.executar(vIn, exStr, Object.assign({}, helpersExec, { variaveisSnapshot: subVars, variaveis: subVars }));
                }
            });

            for (let ip = 0; ip < passos.length; ip++) {
                let passo = String(passos[ip] || '').trim();
                if (!passo) continue;

                /* Inline Binding no meio do pipe: `fn(args) -> $Var` ou `-> $Var` */
                let alvoBind = '';
                const mBind = passo.match(/^([\s\S]*?)\s*->\s*((?:\$\$?|\$_?)[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_-]*)$/);
                if (mBind) {
                    passo = mBind[1].trim();
                    alvoBind = mBind[2].trim();
                }

                if (passo) {
                    /* Nullish coalescing quote/paren-aware no passo: `$A ?? $B ?? "Padrao"` (não quebra `"a??b"`) */
                    const ramosNull = (() => {
                        const outR = []; let bufR = '', aspaR = null, escR = false, pPar = 0, pCol = 0;
                        for (let ci = 0; ci < passo.length; ci++) {
                            const chR = passo[ci];
                            if (aspaR) { bufR += chR; if (escR) escR = false; else if (chR === '\\') escR = true; else if (chR === aspaR) aspaR = null; continue; }
                            if (chR === '"' || chR === "'" || chR === '`') { aspaR = chR; bufR += chR; continue; }
                            if (chR === '(') pPar++; else if (chR === ')' && pPar > 0) pPar--;
                            else if (chR === '[') pCol++; else if (chR === ']' && pCol > 0) pCol--;
                            if (pPar === 0 && pCol === 0 && chR === '?' && passo[ci + 1] === '?') { outR.push(bufR.trim()); bufR = ''; ci++; continue; }
                            bufR += chR;
                        }
                        if (bufR.trim()) outR.push(bufR.trim());
                        return outR;
                    })();
                    if (ramosNull.length > 1) {
                        let achou = (valAtual !== null && valAtual !== undefined) ? valAtual : undefined;
                        for (let ri = 0; ri < ramosNull.length && (achou === null || achou === undefined); ri++) {
                            achou = resolverExpressaoValor(ramosNull[ri], valAtual);
                        }
                        valAtual = achou !== undefined ? achou : null;
                    } else if (ip === 0 && (/^(?:\$item|\$_item|@item|@param|\$index|\$acc|\$[A-Za-zÀ-ÿ_])/.test(passo) || passo.includes('?.'))) {
                        valAtual = resolverExpressaoValor(passo, valAtual);
                    } else {
                        const txt = valAtual === null || valAtual === undefined ? '' : String(valAtual);
                        const rExt = this.executarPassoExtendido(passo, { valAtual, txt, elDomAtual: null }, helpersExec);
                        if (rExt && rExt.tratado) {
                            valAtual = rExt.valor;
                        } else {
                            const rBase = this._executarPassoBaseAutonomo(passo, valAtual, helpersExec);
                            if (rBase && rBase.tratado) valAtual = rBase.valor;
                        }
                    }
                }
                if (alvoBind) gravarVar(alvoBind, valAtual);
            }
            return valAtual;
        }

        /* Executa 1 estagio de pipe preservando objetos DOM, Date, Array e Object sem serializacao */
        static executarEstagio(valorEntrada, fnNome, argsArray = [], helpers = {}) {
            const en = this.normalizarNomeEn(fnNome);
            const perm = this.operacaoPermitidaNoManifest(en);
            if (perm && !perm.permitida) {
                throw new Error('Funcao "' + fnNome + '" indisponivel com as permissoes atuais da extensao (requer: ' + perm.faltantes.join(', ') + ').');
            }
            if (!Array.isArray(argsArray) || argsArray.length === 0) {
                return this.executar(valorEntrada, en, helpers);
            }
            const argsFmt = argsArray.map((x) => {
                if (typeof x === 'string') return JSON.stringify(x);
                if (typeof x === 'number' || typeof x === 'boolean' || x === null) return String(x);
                try { return JSON.stringify(x); } catch (_) { return 'null'; }
            }).join(', ');
            return this.executar(valorEntrada, en + '(' + argsFmt + ')', helpers);
        }

        static get NULL_OBJECT() {
            return Object.freeze({
                executar: (v) => v,
                executarEstagio: (v) => v,
                executarPassoExtendido: () => ({ tratado: false }),
                traduzirPipe: (s) => String(s || ''),
                ehOperacaoSuportada: () => false,
                listarOperacoesSuportadas: () => []
            });
        }

        static normalizarNomeEn(nomeRaw) {
            const k = String(nomeRaw || '').trim().toLowerCase();
            if (ALIAS_EN_PARA_PT[k]) return k;
            if (ALIAS_PT_PARA_EN[k]) return ALIAS_PT_PARA_EN[k].toLowerCase();
            return k;
        }

        static traduzirPipe(cadeiaStr, idiomaDestino = 'pt_BR') {
            const s = String(cadeiaStr || '').trim();
            if (!s) return s;
            const paraPt = String(idiomaDestino || 'pt_BR').toLowerCase().startsWith('pt');
            const mapa = paraPt ? ALIAS_EN_PARA_PT : ALIAS_PT_PARA_EN;
            const passos = dividirPipeTopo(s);
            return passos.map((p) => {
                const m = p.match(/^([+-]?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)(\s*\([\s\S]*\))?$/);
                if (!m) return p;
                const base = m[1], resto = m[2] || '';
                const trad = mapa[base.toLowerCase()];
                return trad ? (trad + resto) : p;
            }).join(' | ');
        }

        static registrarDicionarioCatalogo(listaItens) {
            if (!Array.isArray(listaItens)) return;
            listaItens.forEach((it) => {
                if (!it || !it.enId || !it.ptId) return;
                ALIAS_PT_PARA_EN[String(it.ptId).toLowerCase()] = String(it.enId);
                ALIAS_EN_PARA_PT[String(it.enId).toLowerCase()] = String(it.ptId);
            });
        }

        static obterCapacidadesManifest() { return obterCapacidadesManifestPe(); }

        static operacaoPermitidaNoManifest(nomeRaw) {
            const en = JusGovMarcaPipeEngine.normalizarNomeEn(nomeRaw);
            const req = PERMISSOES_POR_FN_MANIFEST[en];
            if (!Array.isArray(req) || req.length === 0) return { permitida: true, faltantes: [] };
            const caps = obterCapacidadesManifestPe();
            const faltantes = req.filter((p) => !caps.has(p));
            return { permitida: faltantes.length === 0, faltantes };
        }

        static ehOperacaoSuportada(passoStr) {
            const p = String(passoStr || '').trim();
            if (!p) return false;
            const m = p.match(/^([+-]?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)(?:\s*\([\s\S]*\))?$/);
            if (!m) return false;
            const en = JusGovMarcaPipeEngine.normalizarNomeEn(m[1]);
            if (!ALIAS_EN_PARA_PT[en]) return false;
            return JusGovMarcaPipeEngine.operacaoPermitidaNoManifest(en).permitida;
        }

        static dividirPipeTopo(cadeia) { return dividirPipeTopo(String(cadeia || '')); }
        static dividirArgsTopo(str) { return dividirArgsTopo(String(str || '')); }
        static listarOperacoesSuportadas() {
            return Object.keys(ALIAS_EN_PARA_PT).sort();
        }

        /**
         * Executa qualquer operação estendida (Categorias 1..68 síncronas/puras/DOM-leitura/matemática/matriz/finanças/jurídico/estruturas).
         * Retorna `{ tratado: true, valor, elDom? }` ou `{ tratado: false }`.
         */
        static executarPassoExtendido(passoBruto, estado, helpers = {}) {
            const p = String(passoBruto || '').trim();
            const mFn = p.match(/^([+-]?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)(?:\s*\(([\s\S]*)\))?$/);
            if (!mFn) return { tratado: false };
            const fnEn = JusGovMarcaPipeEngine.normalizarNomeEn(mFn[1]);
            const gateP = JusGovMarcaPipeEngine.operacaoPermitidaNoManifest(fnEn);
            if (!gateP.permitida) {
                throw new Error(`Função "${fnEn}" indisponível com as permissões atuais da extensão (requer: ${gateP.faltantes.join(', ')}).`);
            }
            const argsRaw = mFn[2] !== undefined ? dividirArgsTopo(mFn[2]) : [];
            const resArg = (i, defVal = undefined) => {
                if (i >= argsRaw.length) return defVal;
                const raw = argsRaw[i];
                if (typeof helpers.resolverArg === 'function') return helpers.resolverArg(raw);
                if (/^["'].*["']$/.test(raw)) return raw.slice(1, -1);
                if (raw === 'true') return true;
                if (raw === 'false') return false;
                if (raw === 'null') return null;
                if (raw.startsWith('[') || raw.startsWith('{')) { try { return JSON.parse(raw); } catch (_) { } }
                const num = Number(raw.replace(',', '.'));
                return Number.isFinite(num) && raw !== '' ? num : raw;
            };
            const resStr = (i, defVal = '') => { const v = resArg(i, defVal); return v === undefined || v === null ? defVal : String(v); };
            const resNum = (i, defVal = 0) => { const v = resArg(i, defVal); const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : defVal; };
            const val = estado.valAtual;
            const txt = estado.txt;
            let elDom = estado.elDomAtual || null;
            const toList = () => {
                if (Array.isArray(val)) return val.slice();
                if (typeof helpers.garantirLista === 'function') return helpers.garantirLista();
                return txt ? [txt] : [];
            };
            const toObj = () => {
                if (val && typeof val === 'object' && !Array.isArray(val)) return Object.assign({}, val);
                if (typeof helpers.garantirObj === 'function') return helpers.garantirObj();
                return {};
            };
            const parseDt = (v) => (typeof helpers.parsearData === 'function') ? helpers.parsearData(v) : null;
            const fmtDt = (inf) => (typeof helpers.formatarData === 'function') ? helpers.formatarData(inf) : '';
            const runSubPipe = (vIn, exprSub, varsExtra = null) => {
                if (typeof helpers.executarSubPipe === 'function') return helpers.executarSubPipe(vIn, exprSub, varsExtra);
                return vIn;
            };
            const ok = (v, novoEl) => ({ tratado: true, valor: v, elDom: novoEl !== undefined ? novoEl : elDom });

            /* --- CAT 1 & 2 & 3 & 4 COMPLEMENTOS EXATOS --- */
            if (fnEn === 'lines') return ok(txt ? txt.split(/\r?\n/) : []);
            if (fnEn === 'regex_extract_all') {
                const pat = resStr(0, ''); if (!pat) return ok([]);
                try { return ok(Array.from(txt.matchAll(new RegExp(pat, 'gi'))).map((x) => (x[1] !== undefined ? x[1] : x[0]))); } catch (_) { return ok([]); }
            }
            if (fnEn === 'regex_match') {
                const pat = resStr(0, ''); if (!pat) return ok(false);
                try { return ok(new RegExp(pat, 'i').test(txt)); } catch (_) { return ok(false); }
            }
            if (fnEn === 'percent') return ok((Number(String(val).replace(',', '.')) || 0) * (resNum(0, 0) / 100));
            if (fnEn === 'start_of_month') {
                const inf = parseDt(txt);
                if (!inf) return ok(txt);
                const nd = new Date(inf.data.getFullYear(), inf.data.getMonth(), 1);
                return ok(fmtDt({ data: nd, temData: true, temHora: false, temSeg: false }));
            }
            if (fnEn === 'end_of_month') {
                const inf = parseDt(txt);
                if (!inf) return ok(txt);
                const nd = new Date(inf.data.getFullYear(), inf.data.getMonth() + 1, 0);
                return ok(fmtDt({ data: nd, temData: true, temHora: false, temSeg: false }));
            }
            if (fnEn === 'weekday') {
                const inf = parseDt(txt);
                return ok(inf ? DIAS_SEMANA_PT[inf.data.getDay()] : '');
            }

            /* --- CAT 9 & 16: DOMÍNIO JURÍDICO, DOCUMENTOS E FORMATAÇÃO BR --- */
            if (fnEn === 'extract_cpf') {
                const m = txt.match(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/);
                return ok(m ? mascaraCpf(m[0]) : '');
            }
            if (fnEn === 'extract_cnpj') {
                const m = txt.match(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/);
                return ok(m ? mascaraCnpj(m[0]) : '');
            }
            if (fnEn === 'extract_cnj') {
                const m = txt.match(/\b\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}\b/);
                return ok(m ? mascaraCnj(m[0]) : '');
            }
            if (fnEn === 'extract_oab') {
                const m = txt.match(/\bOAB\s*[\/\- ]?\s*([A-Z]{2})\s*(?:n[º°.]?\s*)?(\d{1,3}(?:\.?\d{3})*(?:-[A-Z])?)\b/i);
                return ok(m ? `${m[1].toUpperCase()} ${m[2].replace(/\./g, '')}` : '');
            }
            if (fnEn === 'extract_cep') {
                const m = txt.match(/\b\d{5}-?\d{3}\b/);
                return ok(m ? mascaraCep(m[0]) : '');
            }
            if (fnEn === 'extract_phone') {
                const m = txt.match(/(?:\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}-?\d{4}/);
                return ok(m ? mascaraTelefone(m[0].replace(/^\+?55/, '')) : '');
            }
            if (fnEn === 'extract_email') {
                const m = txt.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
                return ok(m ? m[0].toLowerCase() : '');
            }
            if (fnEn === 'mask_cpf') return ok(mascaraCpf(txt));
            if (fnEn === 'mask_cnpj') return ok(mascaraCnpj(txt));
            if (fnEn === 'mask_cnj') return ok(mascaraCnj(txt));
            if (fnEn === 'mask_cep') return ok(mascaraCep(txt));
            if (fnEn === 'mask_phone') return ok(mascaraTelefone(txt));
            if (fnEn === 'mask_oab') {
                const m = txt.toUpperCase().match(/([A-Z]{2})\s*[-/ ]*\s*(\d+)/);
                if (!m) return ok(txt);
                const numFmt = m[2].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
                return ok(`OAB/${m[1]} ${numFmt}`);
            }
            if (fnEn === 'is_valid_cpf') return ok(validarCpfMat(txt));
            if (fnEn === 'is_valid_cnpj') return ok(validarCnpjMat(txt));
            if (fnEn === 'is_valid_cnj') return ok(validarCnjMat(txt));
            if (fnEn === 'is_valid_email') return ok(/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(txt.trim()));
            if (fnEn === 'is_valid_cep') return ok(/^\d{8}$/.test(txt.replace(/\D+/g, '')));
            if (fnEn === 'is_valid_pis') return ok(validarPisMat(txt));
            if (fnEn === 'is_valid_renavam') return ok(validarRenavamMat(txt));
            if (fnEn === 'is_valid_placa') return ok(/^[A-Z]{3}-?\d{4}$|^[A-Z]{3}\d[A-Z]\d{2}$/i.test(txt.trim()));
            if (fnEn === 'format_currency_br') {
                const n = Number(typeof val === 'number' ? val : String(txt).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.')) || 0;
                const neg = n < 0 ? '-' : '';
                const p = Math.abs(n).toFixed(2).split('.');
                return ok(`${neg}R$ ${p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${p[1]}`);
            }
            if (fnEn === 'add_business_days' || fnEn === 'sub_business_days') {
                const inf = parseDt(txt); if (!inf) return ok(txt);
                let qtd = Math.trunc(resNum(0, 0));
                if (fnEn === 'sub_business_days') qtd = -Math.abs(qtd);
                const nd = new Date(inf.data.getTime());
                let rest = Math.abs(qtd); const dir = qtd >= 0 ? 1 : -1;
                while (rest > 0) { nd.setDate(nd.getDate() + dir); if (ehDiaUtilBr(nd)) rest--; }
                return ok(fmtDt({ data: nd, temData: true, temHora: inf.temHora, temSeg: inf.temSeg }));
            }
            if (fnEn === 'next_business_day') {
                const inf = parseDt(txt); if (!inf) return ok(txt);
                const nd = new Date(inf.data.getTime());
                while (!ehDiaUtilBr(nd)) nd.setDate(nd.getDate() + 1);
                return ok(fmtDt({ data: nd, temData: true, temHora: inf.temHora, temSeg: inf.temSeg }));
            }
            if (fnEn === 'is_business_day') { const inf = parseDt(txt); return ok(Boolean(inf && ehDiaUtilBr(inf.data))); }
            if (fnEn === 'plain_date') { return ok(_plainDateNativo(txt || resStr(0, ''))); }
            if (fnEn === 'plain_add_days') {
                const Sdb = (root && root.JusGovStorageDbBridge) || null;
                const iso0 = _plainDateNativo(txt), dias = Math.trunc(resNum(0, 0));
                if (Sdb && typeof Sdb.plainAddDays === 'function') return ok(Sdb.plainAddDays(iso0, dias));
                if (typeof Temporal !== 'undefined' && Temporal.PlainDate && iso0) { try { return ok(Temporal.PlainDate.from(iso0).add({ days: dias }).toString()); } catch (_) { } }
                const dt = new Date(iso0 + 'T00:00:00Z'); dt.setUTCDate(dt.getUTCDate() + dias); return ok(dt.toISOString().slice(0, 10));
            }
            if (fnEn === 'plain_diff_days') {
                const Sdb = (root && root.JusGovStorageDbBridge) || null;
                const isoA = _plainDateNativo(txt), isoB = _plainDateNativo(resStr(0, ''));
                if (Sdb && typeof Sdb.plainDiffDays === 'function') return ok(Sdb.plainDiffDays(isoA, isoB));
                if (typeof Temporal !== 'undefined' && Temporal.PlainDate && isoA && isoB) { try { return ok(Temporal.PlainDate.from(isoA).until(Temporal.PlainDate.from(isoB), { largestUnit: 'days' }).days); } catch (_) { } }
                return ok(Math.round((Date.parse(isoB + 'T00:00:00Z') - Date.parse(isoA + 'T00:00:00Z')) / 86400000) || 0);
            }
            if (fnEn === 'parse_cnj') {
                const d = mascaraCnj(txt).replace(/\D+/g, '');
                if (d.length !== 20) return ok(null);
                return ok({ sequencial: d.slice(0, 7), dv: d.slice(7, 9), ano: d.slice(9, 13), justica: d.slice(13, 14), tribunal: d.slice(14, 16), origem: d.slice(16, 20) });
            }
            if (fnEn === 'cnj_court') {
                const d = mascaraCnj(txt).replace(/\D+/g, '');
                if (d.length !== 20) return ok('');
                const ch = `${d[13]}.${d.slice(14, 16)}`;
                return ok(TRIBUNAIS_CNJ[ch] || (d[13] === '5' ? `TRT${Number(d.slice(14, 16))}` : (d[13] === '6' ? `TRE-${d.slice(14, 16)}` : ch)));
            }
            if (fnEn === 'cnj_year') { const d = mascaraCnj(txt).replace(/\D+/g, ''); return ok(d.length === 20 ? d.slice(9, 13) : ''); }
            if (fnEn === 'extract_currency') {
                const m = txt.match(/R\$\s*([\d.]+,\d{2})/);
                return ok(m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : 0);
            }
            if (fnEn === 'extract_all_currencies') {
                const ms = Array.from(txt.matchAll(/R\$\s*([\d.]+,\d{2})/g));
                return ok(ms.map((m) => Number(m[1].replace(/\./g, '').replace(',', '.'))));
            }
            if (fnEn === 'extract_percent') {
                const m = txt.match(/(-?\d+(?:[.,]\d+)?)\s*%/);
                return ok(m ? Number(m[1].replace(',', '.')) : 0);
            }
            if (fnEn === 'extract_dates') return ok(Array.from(new Set((txt.match(/\b\d{2}\/\d{2}\/\d{4}\b/g) || []))));
            if (fnEn === 'extract_cpfs') return ok(Array.from(new Set((txt.match(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g) || []).map(mascaraCpf))));
            if (fnEn === 'extract_cnpjs') return ok(Array.from(new Set((txt.match(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g) || []).map(mascaraCnpj))));
            if (fnEn === 'extract_cnjs') return ok(Array.from(new Set((txt.match(/\b\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}\b/g) || []).map(mascaraCnj))));
            if (fnEn === 'procedural_deadline') {
                const inf = parseDt(txt); if (!inf) return ok(txt);
                const dias = Math.max(0, Math.trunc(resNum(0, 15)));
                const modo = resStr(1, 'cpc').toLowerCase();
                const nd = new Date(inf.data.getTime());
                /* Art. 224 CPC: exclui o dia do começo, inicia no 1º dia útil seguinte */
                nd.setDate(nd.getDate() + 1);
                while (!ehDiaUtilBr(nd)) nd.setDate(nd.getDate() + 1);
                if (modo === 'cpp') {
                    nd.setDate(nd.getDate() + Math.max(0, dias - 1));
                    while (!ehDiaUtilBr(nd)) nd.setDate(nd.getDate() + 1);
                } else {
                    let rest = Math.max(0, dias - 1);
                    while (rest > 0) { nd.setDate(nd.getDate() + 1); if (ehDiaUtilBr(nd)) rest--; }
                }
                return ok(fmtDt({ data: nd, temData: true, temHora: false, temSeg: false }));
            }
            if (fnEn === 'business_days_between') {
                const d1 = parseDt(txt), d2 = parseDt(resArg(0, ''));
                if (!d1 || !d2) return ok(0);
                const dir = d2.data.getTime() >= d1.data.getTime() ? 1 : -1;
                const cur = new Date(d1.data.getFullYear(), d1.data.getMonth(), d1.data.getDate());
                const fim = new Date(d2.data.getFullYear(), d2.data.getMonth(), d2.data.getDate());
                let cnt = 0, lim = 0;
                while (cur.getTime() !== fim.getTime() && lim++ < 50000) { cur.setDate(cur.getDate() + dir); if (ehDiaUtilBr(cur)) cnt += dir; }
                return ok(cnt);
            }
            if (fnEn === 'number_to_words_br') return ok(numeroPorExtensoBr(typeof val === 'number' ? val : Number(String(txt).replace(',', '.'))));

            /* --- CAT 10 & 64: TEXTO AVANÇADO, HTML, MARKDOWN & LGPD --- */
            if (fnEn === 'strip_html') return ok(txt.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/\s+/g, ' ').trim());
            if (fnEn === 'escape_html') return ok(txt.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'));
            if (fnEn === 'normalize_spaces') return ok(txt.replace(/[\r\n\t\u00A0]+/g, ' ').replace(/\s+/g, ' ').trim());
            if (fnEn === 'slugify') return ok(txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''));
            if (fnEn === 'camel_case') {
                const ws = txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
                return ok(ws.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join(''));
            }
            if (fnEn === 'snake_case') return ok(txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join('_'));
            if (fnEn === 'pascal_case') return ok(txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(''));
            if (fnEn === 'reverse_str') return ok(Array.from(txt).reverse().join(''));
            if (fnEn === 'truncate') {
                const mx = Math.max(0, Math.trunc(resNum(0, 30))), suf = resStr(1, '...');
                return ok(txt.length <= mx ? txt : txt.slice(0, Math.max(0, mx - suf.length)) + suf);
            }
            if (fnEn === 'mask_sensitive') {
                const ks = Math.max(0, Math.trunc(resNum(0, 3))), ke = Math.max(0, Math.trunc(resNum(1, 2))), ch = resStr(2, '*') || '*';
                let vis = 0; const tot = txt.replace(/[^A-Za-z0-9]/g, '').length;
                return ok(Array.from(txt).map((c) => {
                    if (!/[A-Za-z0-9]/.test(c)) return c;
                    vis++;
                    return (vis <= ks || vis > tot - ke) ? c : ch;
                }).join(''));
            }
            if (fnEn === 'similarity') return ok(levenshteinNorm(txt, resStr(0, '')));
            if (fnEn === 'word_count') return ok(txt.trim() ? txt.trim().split(/\s+/).length : 0);
            if (fnEn === 'count_occurrences') {
                const sub = resStr(0, ''); if (!sub) return ok(0);
                return ok(txt.split(sub).length - 1);
            }
            if (fnEn === 'wrap') { const l = resStr(0, ''), r = argsRaw.length >= 2 ? resStr(1, '') : l; return ok(l + txt + r); }
            if (fnEn === 'html_to_markdown') {
                let md = txt
                    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, c) => '#'.repeat(Number(n)) + ' ' + c.trim() + '\n\n')
                    .replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
                    .replace(/<(?:b|strong)[^>]*>([\s\S]*?)<\/(?:b|strong)>/gi, '**$1**')
                    .replace(/<(?:i|em)[^>]*>([\s\S]*?)<\/(?:i|em)>/gi, '*$1*')
                    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n')
                    .replace(/<br\s*\/?>/gi, '\n')
                    .replace(/<\/p>/gi, '\n\n')
                    .replace(/<[^>]+>/g, '');
                return ok(md.trim());
            }
            if (fnEn === 'markdown_to_html') {
                let h = txt.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
                if (!/^</.test(h.trim())) h = '<p>' + h.replace(/\n\n+/g, '</p><p>').replace(/\n/g, '<br>') + '</p>';
                return ok(h);
            }
            if (fnEn === 'extract_urls') return ok(Array.from(new Set(txt.match(/https?:\/\/[^\s"'<>)]+/gi) || [])));
            if (fnEn === 'extract_hashtags') return ok(Array.from(new Set(txt.match(/#[A-Za-zÀ-ÿ0-9_]+/g) || [])));
            if (fnEn === 'split_sentences') {
                const prot = txt.replace(/\b(Dr|Dra|Sr|Sra|Art|fls|nº|Prof|Min|Des)\./gi, '$1\u0001');
                return ok(prot.split(/(?<=[.!?])\s+/).map((x) => x.replace(/\u0001/g, '.').trim()).filter(Boolean));
            }
            if (fnEn === 'redact_pii') {
                /* ADR-239: CNPJ sempre mascarado ANTES de CPF */
                return ok(txt
                    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[CNPJ]')
                    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF]')
                    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL]')
                    .replace(/(?:\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}-?\d{4}/g, '[TEL]'));
            }
            if (fnEn === 'highlight_terms') {
                /* ADR-239: Passada única com alternância ordenada por comprimento evita corromper tags <mark> já inseridas */
                const termos = (Array.isArray(resArg(0, [])) ? resArg(0, []) : [resStr(0, '')])
                    .map((tm) => String(tm || '')).filter(Boolean)
                    .sort((a, b) => b.length - a.length);
                const tag = resStr(1, 'mark').replace(/[^a-z0-9]/gi, '') || 'mark';
                if (!termos.length) return ok(txt);
                try {
                    const padrao = termos.map((tm) => tm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
                    return ok(txt.replace(new RegExp(`(${padrao})`, 'gi'), `<${tag}>$1</${tag}>`));
                } catch (_) {
                    return ok(txt);
                }
            }
            if (fnEn === 'word_frequency') {
                const topN = Math.max(1, Math.trunc(resNum(0, 10)));
                const stop = new Set(['de', 'da', 'do', 'das', 'dos', 'a', 'o', 'as', 'os', 'e', 'em', 'no', 'na', 'que', 'para', 'com', 'por', 'um', 'uma', 'se', 'ao', 'aos']);
                const freq = Object.create(null);
                (txt.toLowerCase().match(/[a-zà-ÿ0-9]{3,}/g) || []).forEach((w) => { if (!stop.has(w)) freq[w] = (freq[w] || 0) + 1; });
                const outF = {};
                Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, topN).forEach(([k, v]) => { outF[k] = v; });
                return ok(outF);
            }

            /* --- CAT 11, 52, 59, 60, 61, 66, 67, 68: MATEMÁTICA, FINANÇAS, GEOMETRIA, UNIDADES, ÁLGEBRA LINEAR, MATRIZES & REGRESSÃO --- */
            if (fnEn === 'pow') return ok(Math.pow(Number(val) || 0, resNum(0, 2)));
            if (fnEn === 'sqrt') return ok(Math.sqrt(Number(val) || 0));
            if (fnEn === 'cbrt') return ok(Math.cbrt(Number(val) || 0));
            if (fnEn === 'log10') return ok(Math.log10(Number(val) || 1));
            if (fnEn === 'ln') return ok(Math.log(Number(val) || 1));
            if (fnEn === 'log_base') { const b = resNum(0, 10); return ok(b > 0 && b !== 1 ? Math.log(Number(val) || 1) / Math.log(b) : 0); }
            if (fnEn === 'clamp') return ok(Math.min(resNum(1, 100), Math.max(resNum(0, 0), Number(val) || 0)));
            if (fnEn === 'sign') return ok(Math.sign(Number(val) || 0));
            if (fnEn === 'random_int') { const mn = Math.ceil(resNum(0, 0)), mx = Math.floor(resNum(1, 100)); return ok(Math.floor(Math.random() * (mx - mn + 1)) + mn); }
            if (fnEn === 'sum') return ok(_somarPreciso(toList()));
            if (fnEn === 'avg') { const arr = toList().map(Number).filter(Number.isFinite); return ok(arr.length ? _somarPreciso(arr) / arr.length : 0); }
            if (fnEn === 'median') {
                const arr = toList().map(Number).filter(Number.isFinite).sort((a, b) => a - b);
                if (!arr.length) return ok(0);
                const m = Math.floor(arr.length / 2);
                return ok(arr.length % 2 ? arr[m] : (arr[m - 1] + arr[m]) / 2);
            }
            if (fnEn === 'min_list') { const arr = toList().map(Number).filter(Number.isFinite); return ok(arr.length ? Math.min(...arr) : 0); }
            if (fnEn === 'max_list') { const arr = toList().map(Number).filter(Number.isFinite); return ok(arr.length ? Math.max(...arr) : 0); }
            if (fnEn === 'std_dev') {
                const arr = toList().map(Number).filter(Number.isFinite); if (!arr.length) return ok(0);
                const med = _somarPreciso(arr) / arr.length;
                return ok(Number(Math.sqrt(_somarPreciso(arr.map((b) => (b - med) ** 2)) / arr.length).toFixed(4)));
            }
            if (fnEn === 'eval_math') return ok(avaliarExpressaoMatematicaSegura(txt, resArg(0, {})));
            if (fnEn === 'factorial') { let n = Math.min(170, Math.max(0, Math.trunc(Number(val) || 0))), r = 1; for (let i = 2; i <= n; i++) r *= i; return ok(r); }
            if (fnEn === 'ncr' || fnEn === 'npr') {
                const n = Math.max(0, Math.trunc(Number(val) || 0)), r = Math.max(0, Math.trunc(resNum(0, 0)));
                if (r > n) return ok(0);
                let num = 1; for (let i = 0; i < r; i++) num *= (n - i);
                if (fnEn === 'npr') return ok(num);
                let den = 1; for (let i = 2; i <= r; i++) den *= i;
                return ok(Math.round(num / den));
            }
            if (fnEn === 'gcd' || fnEn === 'lcm') {
                const gcdF = (a, b) => { a = Math.abs(Math.trunc(a)); b = Math.abs(Math.trunc(b)); while (b) { const t = b; b = a % b; a = t; } return a; };
                const a = Math.trunc(Number(val) || 0), b = Math.trunc(resNum(0, 0));
                const g = gcdF(a, b);
                return ok(fnEn === 'gcd' ? g : (g === 0 ? 0 : Math.abs(a * b) / g));
            }
            if (fnEn === 'is_prime') {
                const n = Math.trunc(Number(val) || 0); if (n < 2) return ok(false);
                for (let i = 2; i * i <= n; i++) if (n % i === 0) return ok(false);
                return ok(true);
            }
            if (fnEn === 'compound_interest') return ok((Number(val) || 0) * Math.pow(1 + resNum(0, 0) / 100, resNum(1, 1)));
            if (fnEn === 'simple_interest') return ok((Number(val) || 0) * (1 + (resNum(0, 0) / 100) * resNum(1, 1)));
            if (fnEn === 'pmt') {
                const pv = Number(val) || 0, r = resNum(0, 0) / 100, n = resNum(1, 1);
                return ok(r === 0 ? (pv / n) : (pv * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1));
            }
            if (fnEn === 'present_value') return ok((Number(val) || 0) / Math.pow(1 + resNum(0, 0) / 100, resNum(1, 1)));
            if (fnEn === 'apply_index_series') {
                const taxas = Array.isArray(resArg(0, [])) ? resArg(0, []) : [];
                return ok(taxas.reduce((acc, t) => acc * (1 + (Number(t) || 0) / 100), Number(val) || 0));
            }
            if (fnEn === 'pro_rata_days') return ok((Number(val) || 0) * Math.pow(1 + resNum(0, 0) / 100, resNum(1, 0) / 365));

            if (fnEn === 'haversine_km') {
                const ob = toObj(); const lat1 = Number(Array.isArray(val) ? val[0] : (ob.lat ?? 0)), lon1 = Number(Array.isArray(val) ? val[1] : (ob.lng ?? ob.lon ?? 0));
                const lat2 = resNum(0, 0), lon2 = resNum(1, 0);
                const toRad = (g) => (g * Math.PI) / 180;
                const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
                const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
                return ok(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
            }
            if (fnEn === 'point_in_box') {
                const pt = toObj(), bx = resArg(0, {}) || {};
                return ok(pt.x >= bx.x && pt.x <= bx.x + bx.width && pt.y >= bx.y && pt.y <= bx.y + bx.height);
            }
            if (fnEn === 'boxes_overlap') {
                const a = toObj(), b = resArg(0, {}) || {};
                return ok(!(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y));
            }
            if (fnEn === 'deg_to_rad') return ok((Number(val) || 0) * Math.PI / 180);
            if (fnEn === 'rad_to_deg') return ok((Number(val) || 0) * 180 / Math.PI);
            if (fnEn === 'sin') return ok(Math.sin(Number(val) || 0));
            if (fnEn === 'cos') return ok(Math.cos(Number(val) || 0));
            if (fnEn === 'tan') return ok(Math.tan(Number(val) || 0));

            if (fnEn === 'format_bytes') {
                const b = Number(val) || 0, dec = Math.max(0, Math.trunc(resNum(0, 2)));
                if (b === 0) return ok('0 B');
                const u = ['B', 'KB', 'MB', 'GB', 'TB']; const k = Math.min(u.length - 1, Math.floor(Math.log(Math.abs(b)) / Math.log(1024)));
                return ok(`${(b / Math.pow(1024, k)).toFixed(dec)} ${u[k]}`);
            }
            if (fnEn === 'parse_bytes') {
                const m = txt.trim().match(/^([\d.,]+)\s*(B|KB|MB|GB|TB)?$/i);
                if (!m) return ok(0);
                const mult = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 }[(m[2] || 'B').toUpperCase()] || 1;
                return ok(Math.round(Number(m[1].replace(',', '.')) * mult));
            }
            if (fnEn === 'format_duration') {
                const ms = Math.max(0, Math.trunc(Number(val) || 0)), st = resStr(0, 'short');
                const s = Math.floor(ms / 1000) % 60, m = Math.floor(ms / 60000) % 60, h = Math.floor(ms / 3600000);
                if (st === 'clock') return ok(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
                return ok([h ? `${h}h` : '', m ? `${m}m` : '', `${s}s`].filter(Boolean).join(' '));
            }
            if (fnEn === 'convert_unit') {
                const n = Number(val) || 0, de = resStr(0, '').toLowerCase(), pa = resStr(1, '').toLowerCase();
                if (de === 'c' && pa === 'f') return ok(n * 9 / 5 + 32);
                if (de === 'f' && pa === 'c') return ok((n - 32) * 5 / 9);
                const fat = { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, ft: 0.3048, kg: 1, g: 0.001, lb: 0.45359237, hz: 1, khz: 1e3, mhz: 1e6, ghz: 1e9 };
                return ok((fat[de] && fat[pa]) ? (n * fat[de] / fat[pa]) : n);
            }
            if (fnEn === 'freq_to_wavelength_m') { const f = Number(val) || 0; return ok(f > 0 ? 299.792458 / f : 0); }

            if (fnEn === 'dot_product') { const a = toList(), b = resArg(0, []) || []; return ok(a.reduce((s, v, i) => s + (Number(v) || 0) * (Number(b[i]) || 0), 0)); }
            if (fnEn === 'vector_norm') return ok(Math.sqrt(toList().reduce((s, v) => s + (Number(v) || 0) ** 2, 0)));
            if (fnEn === 'cosine_similarity') {
                const a = toList().map(Number), b = (resArg(0, []) || []).map(Number);
                const dot = a.reduce((s, v, i) => s + v * (b[i] || 0), 0);
                const na = Math.sqrt(a.reduce((s, v) => s + v * v, 0)), nb = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
                return ok(na && nb ? dot / (na * nb) : 0);
            }
            if (fnEn === 'normalize_vector') {
                const a = toList().map(Number), n = Math.sqrt(a.reduce((s, v) => s + v * v, 0));
                return ok(n ? a.map((v) => v / n) : a);
            }

            if (fnEn === 'matrix_add' || fnEn === 'matrix_sub') {
                const A = toList(), B = resArg(0, []) || [], sg = fnEn === 'matrix_add' ? 1 : -1;
                return ok(A.map((r, i) => r.map((v, j) => (Number(v) || 0) + sg * (Number((B[i] || [])[j]) || 0))));
            }
            if (fnEn === 'matrix_scale') { const sc = resNum(0, 1); return ok(toList().map((r) => r.map((v) => (Number(v) || 0) * sc))); }
            if (fnEn === 'matrix_mul') {
                const A = toList(), B = resArg(0, []) || [];
                const p = (B[0] || []).length;
                return ok(A.map((row) => Array.from({ length: p }, (_, j) => row.reduce((acc, v, k) => acc + (Number(v) || 0) * (Number((B[k] || [])[j]) || 0), 0))));
            }
            if (fnEn === 'matrix_det') return ok(matrizDet(toList()));
            if (fnEn === 'matrix_inv') return ok(matrizInv(toList()));
            if (fnEn === 'matrix_trace') return ok(toList().reduce((s, r, i) => s + (Number(r[i]) || 0), 0));
            if (fnEn === 'matrix_identity') { const n = Math.max(0, Math.trunc(Number(argsRaw.length ? resNum(0, 0) : val) || 0)); return ok(Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)))); }
            if (fnEn === 'solve_linear') return ok(resolverSistemaLinear(toList(), resArg(0, []) || []));

            if (fnEn === 'linear_regression' || fnEn === 'predict_linear') {
                const pts = toList(); const n = pts.length;
                if (n < 2) return ok(fnEn === 'predict_linear' ? 0 : { slope: 0, intercept: 0, r2: 0 });
                let sx = 0, sy = 0, sxy = 0, sx2 = 0, sy2 = 0;
                pts.forEach((pt) => { const x = Number(pt[0]) || 0, y = Number(pt[1]) || 0; sx += x; sy += y; sxy += x * y; sx2 += x * x; sy2 += y * y; });
                const den = n * sx2 - sx * sx;
                const slope = den ? (n * sxy - sx * sy) / den : 0;
                const intercept = (sy - slope * sx) / n;
                const numR = (n * sxy - sx * sy) ** 2;
                const denR = den * (n * sy2 - sy * sy);
                const r2 = denR ? Number((numR / denR).toFixed(6)) : 1;
                if (fnEn === 'predict_linear') return ok(Number((slope * resNum(0, 0) + intercept).toFixed(6)));
                return ok({ slope: Number(slope.toFixed(6)), intercept: Number(intercept.toFixed(6)), r2 });
            }
            if (fnEn === 'moving_average') {
                const arr = toList().map(Number), w = Math.max(1, Math.trunc(resNum(0, 3))), out = [];
                for (let i = 0; i <= arr.length - w; i++) out.push(arr.slice(i, i + w).reduce((a, b) => a + b, 0) / w);
                return ok(out);
            }
            if (fnEn === 'percentile') {
                const arr = toList().map(Number).filter(Number.isFinite).sort((a, b) => a - b);
                if (!arr.length) return ok(0);
                const pct = Math.min(100, Math.max(0, resNum(0, 50))) / 100;
                const idx = pct * (arr.length - 1), lo = Math.floor(idx), hi = Math.ceil(idx);
                return ok(lo === hi ? arr[lo] : arr[lo] + (arr[hi] - arr[lo]) * (idx - lo));
            }

            /* --- CAT 12, 46, 47, 54, 58: LISTAS FUNCIONAIS, SQL IN-MEMORY, ESTRUTURAS, GRAFOS & COMBINADORES --- */
            if (fnEn === 'map_pipe') { const ex = argsRaw[0] || ''; return ok(toList().map((item, idx) => runSubPipe(item, ex, { item, index: idx }))); }
            if (fnEn === 'filter_pipe') { const ex = argsRaw[0] || ''; return ok(toList().filter((item, idx) => Boolean(runSubPipe(item, ex, { item, index: idx })))); }
            if (fnEn === 'reject_pipe') { const ex = argsRaw[0] || ''; return ok(toList().filter((item, idx) => !Boolean(runSubPipe(item, ex, { item, index: idx })))); }
            if (fnEn === 'find_pipe') { const ex = argsRaw[0] || ''; const hit = toList().find((item, idx) => Boolean(runSubPipe(item, ex, { item, index: idx }))); return ok(hit !== undefined ? hit : null); }
            if (fnEn === 'every_pipe') { const ex = argsRaw[0] || ''; return ok(toList().every((item, idx) => Boolean(runSubPipe(item, ex, { item, index: idx })))); }
            if (fnEn === 'some_pipe') { const ex = argsRaw[0] || ''; return ok(toList().some((item, idx) => Boolean(runSubPipe(item, ex, { item, index: idx })))); }
            if (fnEn === 'pluck') { const k = resStr(0, ''); return ok(toList().map((o) => (o && typeof o === 'object' ? o[k] : undefined))); }
            if (fnEn === 'group_by') {
                const k = resStr(0, ''), grp = {};
                toList().forEach((o) => { const v = String((o && typeof o === 'object' ? o[k] : '') ?? ''); (grp[v] = grp[v] || []).push(o); });
                return ok(grp);
            }
            if (fnEn === 'sort_by') {
                const k = resStr(0, ''), desc = resStr(1, 'asc').toLowerCase() === 'desc' ? -1 : 1;
                return ok(toList().sort((a, b) => {
                    const va = a && a[k], vb = b && b[k];
                    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * desc;
                    return String(va ?? '').localeCompare(String(vb ?? ''), 'pt-BR', { sensitivity: 'base' }) * desc;
                }));
            }
            if (fnEn === 'chunk') { const sz = Math.max(1, Math.trunc(resNum(0, 2))), a = toList(), o = []; for (let i = 0; i < a.length; i += sz) o.push(a.slice(i, i + sz)); return ok(o); }
            if (fnEn === 'flatten') return ok(toList().flat(Math.max(1, Math.trunc(resNum(0, 1)))));
            if (fnEn === 'compact_list') return ok(toList().filter((x) => x !== null && x !== undefined && x !== false && x !== ''));
            if (fnEn === 'intersect') { const sB = new Set((resArg(0, []) || []).map((x) => JSON.stringify(x))); return ok(toList().filter((x) => sB.has(JSON.stringify(x)))); }
            if (fnEn === 'diff') { const sB = new Set((resArg(0, []) || []).map((x) => JSON.stringify(x))); return ok(toList().filter((x) => !sB.has(JSON.stringify(x)))); }
            if (fnEn === 'zip') { const a = toList(), b = resArg(0, []) || []; return ok(a.map((v, i) => [v, b[i]])); }
            if (fnEn === 'where_eq') { const k = resStr(0, ''), alvo = resArg(1); return ok(toList().filter((o) => o && o[k] === alvo)); }
            if (fnEn === 'where_in') { const k = resStr(0, ''), ls = Array.isArray(resArg(1, [])) ? resArg(1, []) : []; return ok(toList().filter((o) => o && ls.includes(o[k]))); }
            if (fnEn === 'inner_join') {
                const right = Array.isArray(resArg(0, [])) ? resArg(0, []) : [], lk = resStr(1, 'id'), rk = resStr(2, 'id'), res = [];
                toList().forEach((a) => right.forEach((b) => { if (a && b && a[lk] === b[rk]) res.push(Object.assign({}, a, b)); }));
                return ok(res);
            }
            if (fnEn === 'distinct_by') { const k = resStr(0, ''), s = new Set(), out = []; toList().forEach((o) => { const v = JSON.stringify(o && o[k]); if (!s.has(v)) { s.add(v); out.push(o); } }); return ok(out); }
            if (fnEn === 'pivot_count') { const k = resStr(0, ''), c = {}; toList().forEach((o) => { const v = String((o && o[k]) ?? ''); c[v] = (c[v] || 0) + 1; }); return ok(c); }
            if (fnEn === 'paginate') { const pg = Math.max(1, Math.trunc(resNum(0, 1))), pp = Math.max(1, Math.trunc(resNum(1, 10))); return ok(toList().slice((pg - 1) * pp, pg * pp)); }
            if (fnEn === 'push') { const a = toList(); a.push(resArg(0)); return ok(a); }
            if (fnEn === 'pop') { const a = toList(); return ok(a.length ? a[a.length - 1] : null); }
            if (fnEn === 'shift') { const a = toList(); return ok(a.length ? a[0] : null); }
            if (fnEn === 'transpose') { const m = toList(); if (!m.length || !Array.isArray(m[0])) return ok(m); return ok(m[0].map((_, c) => m.map((r) => r[c]))); }
            if (fnEn === 'deep_merge') {
                const dm = (t, s) => {
                    const o = Object.assign({}, t);
                    Object.keys(s || {}).forEach((k) => {
                        if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
                        o[k] = (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) && s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) ? dm(o[k], s[k]) : s[k];
                    });
                    return o;
                };
                return ok(dm(toObj(), resArg(0, {})));
            }
            if (fnEn === 'deep_clone') { try { return ok(structuredClone(val)); } catch (_) { return ok(val); } }
            if (fnEn === 'flatten_tree') {
                const ck = resStr(0, 'children'), out = [];
                const walk = (n) => {
                    if (Array.isArray(n)) { n.forEach(walk); return; }
                    if (!n || typeof n !== 'object') return;
                    out.push(n);
                    if (Array.isArray(n[ck])) n[ck].forEach(walk);
                };
                walk(val); return ok(out);
            }
            if (fnEn === 'topo_sort') {
                const idK = resStr(0, 'id'), dpK = resStr(1, 'deps'), arr = toList();
                const mapN = new Map(arr.map((x) => [x[idK], x])), vis = new Set(), temp = new Set(), out = [];
                const visit = (id) => {
                    if (vis.has(id)) return;
                    if (temp.has(id)) throw new Error('Ciclo detectado em topo_sort: ' + id);
                    temp.add(id);
                    const no = mapN.get(id);
                    if (no && Array.isArray(no[dpK])) no[dpK].forEach((d) => { if (mapN.has(d)) visit(d); });
                    temp.delete(id); vis.add(id); if (no) out.push(no);
                };
                arr.forEach((x) => visit(x[idK]));
                return ok(out);
            }
            if (fnEn === 'shortest_path') {
                const edges = toList(), ini = resStr(0, ''), fim = resStr(1, '');
                const adj = new Map();
                edges.forEach(([u, v]) => { if (!adj.has(u)) adj.set(u, []); adj.get(u).push(v); });
                const fila = [[ini]], vis = new Set([ini]);
                while (fila.length) {
                    const cam = fila.shift(), ult = cam[cam.length - 1];
                    if (ult === fim) return ok(cam);
                    (adj.get(ult) || []).forEach((nx) => { if (!vis.has(nx)) { vis.add(nx); fila.push(cam.concat([nx])); } });
                }
                return ok([]);
            }
            if (fnEn === 'connected_components') {
                const edges = toList(), adj = new Map();
                edges.forEach(([u, v]) => {
                    if (!adj.has(u)) adj.set(u, new Set());
                    if (!adj.has(v)) adj.set(v, new Set());
                    adj.get(u).add(v); adj.get(v).add(u);
                });
                const vis = new Set(), comps = [];
                adj.forEach((_, no) => {
                    if (vis.has(no)) return;
                    const comp = [], q = [no]; vis.add(no);
                    while (q.length) { const cur = q.shift(); comp.push(cur); (adj.get(cur) || []).forEach((nx) => { if (!vis.has(nx)) { vis.add(nx); q.push(nx); } }); }
                    comps.push(comp);
                });
                return ok(comps);
            }
            if (fnEn === 'identity') return ok(val);
            if (fnEn === 'constant') return ok(resArg(0));
            if (fnEn === 'juxt') return ok(argsRaw.map((ex) => runSubPipe(val, ex)));
            if (fnEn === 'zip_with_keys') { const a = toList(), o = {}; argsRaw.forEach((_, i) => { const k = resStr(i, ''); if (k) o[k] = a[i]; }); return ok(o); }
            if (fnEn === 'aperture') { const sz = Math.max(2, Math.trunc(resNum(0, 2))), a = toList(), o = []; for (let i = 0; i <= a.length - sz; i++) o.push(a.slice(i, i + sz)); return ok(o); }
            if (fnEn === 'partition') { const ex = argsRaw[0] || '', t = [], f = []; toList().forEach((it, idx) => (runSubPipe(it, ex, { item: it, index: idx }) ? t : f).push(it)); return ok([t, f]); }

            /* --- CAT 13 & 65: OBJETOS PROFUNDOS, CSV, QUERY STRING & DIFF --- */
            if (fnEn === 'has_key') {
                const segs = resStr(0, '').split('.').filter(Boolean); let c = toObj();
                for (let i = 0; i < segs.length; i++) { if (!c || typeof c !== 'object' || !Object.prototype.hasOwnProperty.call(c, segs[i])) return ok(false); c = c[segs[i]]; }
                return ok(segs.length > 0);
            }
            if (fnEn === 'pick') { const ob = toObj(), o = {}; argsRaw.forEach((_, i) => { const k = resStr(i, ''); if (k in ob) o[k] = ob[k]; }); return ok(o); }
            if (fnEn === 'omit') { const ob = toObj(); argsRaw.forEach((_, i) => { delete ob[resStr(i, '')]; }); return ok(ob); }
            if (fnEn === 'entries') return ok(Object.entries(toObj()));
            if (fnEn === 'from_entries') return ok(Object.fromEntries(toList().filter((p) => Array.isArray(p) && p.length >= 2)));
            if (fnEn === 'to_csv') {
                const sep = resStr(0, ';'), arr = toList();
                if (!arr.length) return ok('');
                const cols = Object.keys(arr[0] || {});
                const escC = (v) => { const s = String(v ?? ''); return (s.includes(sep) || s.includes('"') || s.includes('\n')) ? '"' + s.replace(/"/g, '""') + '"' : s; };
                return ok([cols.join(sep)].concat(arr.map((r) => cols.map((c) => escC(r[c])).join(sep))).join('\n'));
            }
            if (fnEn === 'from_csv') {
                const sep = resStr(0, ';'), lns = txt.split(/\r?\n/).filter((l) => l.trim());
                if (lns.length < 2) return ok([]);
                const hdr = lns[0].split(sep).map((x) => x.trim().replace(/^"|"$/g, ''));
                return ok(lns.slice(1).map((ln) => { const vs = ln.split(sep), o = {}; hdr.forEach((h, i) => { o[h] = (vs[i] || '').trim().replace(/^"|"$/g, ''); }); return o; }));
            }
            if (fnEn === 'to_query_string') return ok(new URLSearchParams(toObj()).toString());
            if (fnEn === 'from_query_string') {
                const qs = txt.includes('?') ? txt.slice(txt.indexOf('?') + 1).split('#')[0] : txt;
                const o = {}; new URLSearchParams(qs).forEach((v, k) => { o[k] = v; }); return ok(o);
            }
            if (fnEn === 'set_path') {
                const ob = toObj(), segs = resStr(0, '').split('.').filter(Boolean), vSet = resArg(1);
                let cur = ob;
                for (let i = 0; i < segs.length - 1; i++) {
                    const k = segs[i]; if (k === '__proto__' || k === 'constructor' || k === 'prototype') return ok(ob);
                    if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
                    cur = cur[k];
                }
                if (segs.length) cur[segs[segs.length - 1]] = vSet;
                return ok(ob);
            }
            if (fnEn === 'flatten_object') {
                const sep = resStr(0, '.'), out = {};
                const rec = (o, pref) => Object.keys(o || {}).forEach((k) => {
                    const nk = pref ? `${pref}${sep}${k}` : k;
                    if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) rec(o[k], nk); else out[nk] = o[k];
                });
                rec(toObj(), ''); return ok(out);
            }
            if (fnEn === 'unflatten_object') {
                const sep = resStr(0, '.'), ob = toObj(), out = {};
                Object.keys(ob).forEach((k) => {
                    const segs = k.split(sep); let cur = out;
                    for (let i = 0; i < segs.length - 1; i++) { if (!cur[segs[i]] || typeof cur[segs[i]] !== 'object') cur[segs[i]] = {}; cur = cur[segs[i]]; }
                    cur[segs[segs.length - 1]] = ob[k];
                });
                return ok(out);
            }
            if (fnEn === 'rename_keys') {
                const mp = resArg(0, {}) || {};
                const renOne = (o) => { const n = {}; Object.keys(o || {}).forEach((k) => { n[mp[k] || k] = o[k]; }); return n; };
                return ok(Array.isArray(val) ? val.map(renOne) : renOne(toObj()));
            }
            if (fnEn === 'diff_objects') {
                const a = toObj(), b = resArg(0, {}) || {}, added = {}, removed = {}, changed = {};
                Object.keys(b).forEach((k) => { if (!(k in a)) added[k] = b[k]; else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) changed[k] = { from: a[k], to: b[k] }; });
                Object.keys(a).forEach((k) => { if (!(k in b)) removed[k] = a[k]; });
                return ok({ added, removed, changed });
            }
            if (fnEn === 'map_values') { const ex = argsRaw[0] || '', ob = toObj(), o = {}; Object.keys(ob).forEach((k) => { o[k] = runSubPipe(ob[k], ex, { key: k, value: ob[k] }); }); return ok(o); }
            if (fnEn === 'filter_keys') { const ex = argsRaw[0] || '', ob = toObj(), o = {}; Object.keys(ob).forEach((k) => { if (runSubPipe(ob[k], ex, { key: k, value: ob[k] })) o[k] = ob[k]; }); return ok(o); }

            /* --- CAT 14: DATA/HORA AVANÇADA --- */
            if (fnEn === 'parse_date') {
                const mask = resStr(0, 'DD/MM/YYYY').toUpperCase();
                const nums = txt.match(/\d+/g) || [];
                const posD = mask.indexOf('DD'), posM = mask.indexOf('MM'), posY = mask.indexOf('YY');
                const ord = [{ k: 'd', p: posD }, { k: 'm', p: posM }, { k: 'y', p: posY }].filter((x) => x.p >= 0).sort((a, b) => a.p - b.p);
                const mapV = { d: 1, m: 1, y: 2000 };
                ord.forEach((o, i) => { if (nums[i] !== undefined) mapV[o.k] = Number(nums[i]); });
                if (mapV.y < 100) mapV.y += 2000;
                return ok(fmtDt({ data: new Date(mapV.y, mapV.m - 1, mapV.d), temData: true, temHora: false, temSeg: false }));
            }
            if (fnEn === 'to_iso') { const inf = parseDt(txt); return ok(inf ? inf.data.toISOString() : ''); }
            if (fnEn === 'to_unix') { const inf = parseDt(txt); return ok(inf ? Math.floor(inf.data.getTime() / 1000) : 0); }
            if (fnEn === 'from_unix') { const n = Number(val) || 0; const d = new Date(n < 1e12 ? n * 1000 : n); return ok(fmtDt({ data: d, temData: true, temHora: false, temSeg: false })); }
            if (fnEn === 'is_before') { const a = parseDt(txt), b = parseDt(resArg(0, '')); return ok(Boolean(a && b && a.data.getTime() < b.data.getTime())); }
            if (fnEn === 'is_after') { const a = parseDt(txt), b = parseDt(resArg(0, '')); return ok(Boolean(a && b && a.data.getTime() > b.data.getTime())); }
            if (fnEn === 'is_same_day') {
                const a = parseDt(txt), b = parseDt(resArg(0, ''));
                return ok(Boolean(a && b && a.data.getFullYear() === b.data.getFullYear() && a.data.getMonth() === b.data.getMonth() && a.data.getDate() === b.data.getDate()));
            }
            if (fnEn === 'is_weekend') { const inf = parseDt(txt); return ok(Boolean(inf && (inf.data.getDay() === 0 || inf.data.getDay() === 6))); }
            if (fnEn === 'age_years') {
                const inf = parseDt(txt); if (!inf) return ok(0);
                const hj = new Date(); let ag = hj.getFullYear() - inf.data.getFullYear();
                if (hj.getMonth() < inf.data.getMonth() || (hj.getMonth() === inf.data.getMonth() && hj.getDate() < inf.data.getDate())) ag--;
                return ok(ag);
            }
            if (fnEn === 'date_full_br') { const inf = parseDt(txt); return ok(inf ? `${inf.data.getDate()} de ${MESES_PT[inf.data.getMonth()]} de ${inf.data.getFullYear()}` : txt); }

            /* --- CAT 15: DOM AVANÇADO (LEITURA PASSIVA) --- */
            if (fnEn === 'query') {
                const sel = resStr(0, '') || txt;
                const baseEl = (elDom && typeof elDom.querySelector === 'function') ? elDom : (typeof document !== 'undefined' ? document : null);
                const ach = (baseEl && sel) ? baseEl.querySelector(sel) : null;
                return ok(ach ? String(ach.innerText ?? ach.textContent ?? '').trim() : '', ach);
            }
            if (fnEn === 'query_all') {
                const sel = resStr(0, '') || txt;
                const baseEl = (elDom && typeof elDom.querySelectorAll === 'function') ? elDom : (typeof document !== 'undefined' ? document : null);
                return ok((baseEl && sel) ? Array.from(baseEl.querySelectorAll(sel)) : []);
            }
            if (fnEn === 'closest') { const sel = resStr(0, ''); const ach = (elDom && typeof elDom.closest === 'function' && sel) ? elDom.closest(sel) : null; return ok(ach ? String(ach.innerText ?? ach.textContent ?? '').trim() : '', ach); }
            if (fnEn === 'prev_sibling') { const ach = (elDom && elDom.previousElementSibling) || null; return ok(ach ? String(ach.innerText ?? ach.textContent ?? '').trim() : '', ach); }
            if (fnEn === 'siblings') { const pEl = elDom && elDom.parentElement; return ok(pEl ? Array.from(pEl.children).filter((c) => c !== elDom) : []); }
            if (fnEn === 'has_class') return ok(Boolean(elDom && elDom.classList && elDom.classList.contains(resStr(0, ''))));
            if (fnEn === 'is_checked') return ok(Boolean(elDom && elDom.checked));
            if (fnEn === 'selected_text') return ok(elDom && elDom.options && elDom.selectedIndex >= 0 ? String(elDom.options[elDom.selectedIndex].text || '').trim() : '');
            if (fnEn === 'table_to_json') {
                if (!elDom || typeof elDom.querySelectorAll !== 'function') return ok([]);
                const rows = Array.from(elDom.querySelectorAll('tr'));
                if (rows.length < 2) return ok([]);
                const hdrs = Array.from(rows[0].querySelectorAll('th,td')).map((c, idx) => String(c.innerText || c.textContent || `Col${idx + 1}`).trim());
                return ok(rows.slice(1).map((tr) => { const cs = Array.from(tr.querySelectorAll('td,th')), o = {}; hdrs.forEach((h, i) => { o[h] = cs[i] ? String(cs[i].innerText || cs[i].textContent || '').trim() : ''; }); return o; }));
            }
            if (fnEn === 'rect') {
                if (!elDom || typeof elDom.getBoundingClientRect !== 'function') return ok({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0 });
                const r = elDom.getBoundingClientRect();
                return ok({ x: r.x, y: r.y, width: r.width, height: r.height, top: r.top, left: r.left });
            }

            /* --- CAT 17, 22, 23 (HEURÍSTICAS PURAS), 24, 45, 48, 51, 55, 62, 63 --- */
            if (fnEn === 'uuid') {
                if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return ok(crypto.randomUUID());
                return ok('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16); }));
            }
            if (fnEn === 'nanoid') {
                const sz = Math.max(1, Math.trunc(resNum(0, 12))), alp = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-';
                let o = ''; for (let i = 0; i < sz; i++) o += alp[Math.floor(Math.random() * alp.length)];
                return ok(o);
            }
            if (fnEn === 'hex_encode') return ok(Array.from(new TextEncoder().encode(txt)).map((b) => b.toString(16).padStart(2, '0')).join(''));
            if (fnEn === 'hex_decode') {
                const h = txt.replace(/[^0-9a-f]/gi, ''); const bs = new Uint8Array(Math.floor(h.length / 2));
                for (let i = 0; i < bs.length; i++) bs[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
                return ok(new TextDecoder().decode(bs));
            }
            if (fnEn === 'to_markdown_table') {
                const arr = toList(); if (!arr.length) return ok('');
                const cols = Object.keys(arr[0] || {});
                return ok(['| ' + cols.join(' | ') + ' |', '|' + cols.map(() => '---').join('|') + '|'].concat(arr.map((r) => '| ' + cols.map((c) => String(r[c] ?? '')).join(' | ') + ' |')).join('\n'));
            }
            if (fnEn === 'file_extension') { const m = txt.split('?')[0].split('#')[0].match(/\.([A-Za-z0-9]+)$/); return ok(m ? m[1].toLowerCase() : ''); }
            if (fnEn === 'file_basename') return ok(txt.split('?')[0].split('#')[0].split(/[\\/]/).pop() || '');
            if (fnEn === 'fuzzy_match') {
                const cands = Array.isArray(resArg(0, [])) ? resArg(0, []) : [], lim = resNum(1, 0.75), topN = Math.max(1, Math.trunc(resNum(2, 1)));
                const Sdb = (root && root.JusGovStorageDbBridge) || null;
                if (Sdb && typeof Sdb.fuzzyMatch === 'function') {
                    const hits = Sdb.fuzzyMatch(txt, cands, { minScore: lim, limit: topN });
                    if (topN > 1) return ok(hits);
                    if (hits.length > 0) return ok(hits[0].item);
                }
                let best = '', bestSc = -1;
                const normF = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
                const qN = normF(txt);
                cands.forEach((c) => { const sc = levenshteinNorm(qN, normF(c)); if (sc > bestSc) { bestSc = sc; best = c; } });
                return ok(topN > 1 ? (bestSc >= lim ? [{ item: best, text: String(best), score: bestSc }] : []) : (bestSc >= lim ? best : ''));
            }
            if (fnEn === 'extract_key_values') {
                const sep = resStr(0, ':'), o = {};
                txt.split(/\r?\n/).forEach((ln) => { const ix = ln.indexOf(sep); if (ix > 0) { const k = ln.slice(0, ix).trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_'); o[k] = ln.slice(ix + sep.length).trim(); } });
                return ok(o);
            }
            if (fnEn === 'classify_text') {
                const regras = resArg(0, {}) || {}, pad = resStr(1, 'Outros'), low = txt.toLowerCase();
                let win = pad, best = 0;
                Object.keys(regras).forEach((cat) => { const sc = (Array.isArray(regras[cat]) ? regras[cat] : []).reduce((a, w) => a + (low.includes(String(w).toLowerCase()) ? 1 : 0), 0); if (sc > best) { best = sc; win = cat; } });
                return ok(win);
            }
            if (fnEn === 'extract_entities_br') {
                return ok({
                    cpfs: Array.from(new Set((txt.match(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g) || []).map(mascaraCpf))),
                    cnpjs: Array.from(new Set((txt.match(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g) || []).map(mascaraCnpj))),
                    cnjs: Array.from(new Set((txt.match(/\b\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}\b/g) || []).map(mascaraCnj))),
                    datas: Array.from(new Set(txt.match(/\b\d{2}\/\d{2}\/\d{4}\b/g) || [])),
                    valores: Array.from(txt.matchAll(/R\$\s*([\d.]+,\d{2})/g)).map((m) => Number(m[1].replace(/\./g, '').replace(',', '.'))),
                    emails: Array.from(new Set(txt.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []))
                });
            }
            if (fnEn === 'summarize_sentences') {
                const k = Math.max(1, Math.trunc(resNum(0, 3)));
                const frs = txt.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
                return ok(frs.slice(0, k).join(' '));
            }
            if (fnEn === 'detect_language') {
                const low = ' ' + txt.toLowerCase() + ' ';
                const pt = (low.match(/\b(de|que|não|para|com|processo|autor|juiz|sentença)\b/g) || []).length;
                const en = (low.match(/\b(the|and|for|with|that|court|order|this)\b/g) || []).length;
                const es = (low.match(/\b(el|la|los|las|por|con|juez|sentencia)\b/g) || []).length;
                return ok(en > pt && en >= es ? 'en' : (es > pt ? 'es' : 'pt'));
            }
            if (fnEn === 'normalize_person_name') {
                const prep = new Set(['da', 'de', 'do', 'dos', 'das', 'e']);
                return ok(txt.toLowerCase().trim().split(/\s+/).map((w, i) => (i > 0 && prep.has(w) ? w : (w ? w[0].toUpperCase() + w.slice(1) : ''))).join(' '));
            }
            if (fnEn === 'eval_pipe') return ok(runSubPipe(val, resStr(0, '')));
            if (fnEn === 'env_vars') return ok(Object.assign({}, helpers.variaveisSnapshot || {}));
            if (fnEn === 'benchmark') {
                const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                const rB = runSubPipe(val, argsRaw[0] || '');
                const dt = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
                if (typeof console !== 'undefined' && console.debug) console.debug(`[JusGovBR Pipe benchmark] ${dt.toFixed(2)}ms`, argsRaw[0]);
                return ok(rB);
            }
            if (fnEn === 'bit_and') return ok((Math.trunc(Number(val) || 0)) & Math.trunc(resNum(0, 0)));
            if (fnEn === 'bit_or') return ok((Math.trunc(Number(val) || 0)) | Math.trunc(resNum(0, 0)));
            if (fnEn === 'bit_xor') return ok((Math.trunc(Number(val) || 0)) ^ Math.trunc(resNum(0, 0)));
            if (fnEn === 'bit_not') return ok(~(Math.trunc(Number(val) || 0)));
            if (fnEn === 'shl') return ok((Math.trunc(Number(val) || 0)) << Math.trunc(resNum(0, 0)));
            if (fnEn === 'shr') return ok((Math.trunc(Number(val) || 0)) >> Math.trunc(resNum(0, 0)));
            if (fnEn === 'to_base') return ok(Math.trunc(Number(val) || 0).toString(Math.min(36, Math.max(2, Math.trunc(resNum(0, 10))))));
            if (fnEn === 'from_base') return ok(parseInt(txt.trim(), Math.min(36, Math.max(2, Math.trunc(resNum(0, 10))))) || 0);
            if (fnEn === 'char_code') return ok(txt.length ? txt.charCodeAt(0) : 0);
            if (fnEn === 'from_char_code') return ok(String.fromCharCode(Math.trunc(Number(val) || 0)));
            if (fnEn === 'regex_groups') {
                const pat = resStr(0, ''); if (!pat) return ok({});
                try { const m = txt.match(new RegExp(pat, 'i')); return ok((m && m.groups) ? Object.assign({}, m.groups) : {}); } catch (_) { return ok({}); }
            }
            if (fnEn === 'regex_replace_pipe') {
                const pat = resStr(0, ''), ex = argsRaw[1] || '';
                if (!pat) return ok(txt);
                try { return ok(txt.replace(new RegExp(pat, 'gi'), (mt) => String(runSubPipe(mt, ex, { match: mt }) ?? mt))); } catch (_) { return ok(txt); }
            }
            if (fnEn === 'regex_test') { const pat = resStr(0, ''), fl = resStr(1, 'i'); try { return ok(new RegExp(pat, fl).test(txt)); } catch (_) { return ok(false); } }
            if (fnEn === 'jwt_decode') {
                try {
                    const ps = txt.split('.');
                    const dec = (b) => JSON.parse(decodeURIComponent(escape(atob(b.replace(/-/g, '+').replace(/_/g, '/')))));
                    const header = dec(ps[0]), payload = dec(ps[1]);
                    return ok({ header, payload, expired: Boolean(payload.exp && Date.now() >= payload.exp * 1000) });
                } catch (_) { return ok(null); }
            }
            if (fnEn === 'validate_schema') {
                const ob = toObj(), sch = resArg(0, {}) || {}, errs = [];
                Object.keys(sch).forEach((k) => {
                    const rgs = String(sch[k] || '').split('|').map((x) => x.trim().toLowerCase());
                    const v = ob[k];
                    if (rgs.includes('required') && (v === undefined || v === null || String(v).trim() === '')) errs.push(`Campo obrigatório ausente: ${k}`);
                    if (v !== undefined && v !== null && v !== '') {
                        if (rgs.includes('number') && Number.isNaN(Number(v))) errs.push(`Esperado número em: ${k}`);
                        if (rgs.includes('cpf') && !validarCpfMat(v)) errs.push(`CPF inválido em: ${k}`);
                        if (rgs.includes('cnpj') && !validarCnpjMat(v)) errs.push(`CNPJ inválido em: ${k}`);
                        if (rgs.includes('cnj') && !validarCnjMat(v)) errs.push(`CNJ inválido em: ${k}`);
                    }
                });
                return ok({ valid: errs.length === 0, errors: errs });
            }
            if (fnEn === 'create_fsm') return ok({ state: resStr(0, 'INIT'), transitions: resArg(1, {}) || {} });
            if (fnEn === 'fsm_send') {
                const fsm = toObj(), ev = resStr(0, '');
                const prox = fsm.transitions && fsm.transitions[fsm.state] && fsm.transitions[fsm.state][ev];
                if (!prox) throw new Error(`Transição inválida: ${fsm.state} -> ${ev}`);
                return ok({ state: prox, transitions: fsm.transitions });
            }
            if (fnEn === 'is_online') return ok(typeof navigator !== 'undefined' ? Boolean(navigator.onLine) : true);
            if (fnEn === 'parse_url') {
                try {
                    const u = new URL(txt); const params = {}; u.searchParams.forEach((v, k) => { params[k] = v; });
                    return ok({ protocol: u.protocol, host: u.host, pathname: u.pathname, search: u.search, hash: u.hash, params });
                } catch (_) { return ok(null); }
            }
            if (fnEn === 'build_url') { const base = resStr(0, ''), qs = new URLSearchParams(toObj()).toString(); return ok(qs ? `${base}${base.includes('?') ? '&' : '?'}${qs}` : base); }
            if (fnEn === 'fake_cpf') {
                const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
                const dv1 = (d.reduce((s, v, i) => s + v * (10 - i), 0) * 10) % 11 % 10; d.push(dv1);
                const dv2 = (d.reduce((s, v, i) => s + v * (11 - i), 0) * 10) % 11 % 10; d.push(dv2);
                const s = d.join(''); return ok(resArg(0, true) ? mascaraCpf(s) : s);
            }
            if (fnEn === 'fake_cnpj') {
                const d = Array.from({ length: 8 }, () => Math.floor(Math.random() * 10)).concat([0, 0, 0, 1]);
                const c = (p) => { const r = d.reduce((s, v, i) => s + v * p[i], 0) % 11; return r < 2 ? 0 : 11 - r; };
                d.push(c([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])); d.push(c([6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]));
                const s = d.join(''); return ok(resArg(0, true) ? mascaraCnpj(s) : s);
            }
            if (fnEn === 'fake_cnj') {
                const tri = resStr(0, '4.01.4002').replace(/\D+/g, '').padEnd(7, '0').slice(0, 7);
                const seq = String(Math.floor(Math.random() * 9000000) + 1000000), ano = String(new Date().getFullYear());
                const base = seq + ano + tri + '00';
                let rem = 0; for (let i = 0; i < base.length; i++) rem = (rem * 10 + Number(base[i])) % 97;
                const dv = String(98 - rem).padStart(2, '0');
                return ok(mascaraCnj(seq + dv + ano + tri));
            }
            if (fnEn === 'random_choice') { const a = toList(); return ok(a.length ? a[Math.floor(Math.random() * a.length)] : null); }
            if (fnEn === 'shuffle_list') { const a = toList(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return ok(a); }


            /* --- CAT 18, 25, 29, 31, 58: FLUXO SÍNCRONO, MACROS, XML/XPATH/TEMPLATE, DEBUG & COMBINADORES --- */
            if (fnEn === 'iif') {
                const condV = argsRaw.length >= 1 ? runSubPipe(val, argsRaw[0]) : Boolean(val);
                return ok(condV ? resArg(1, val) : resArg(2, null));
            }
            if (fnEn === 'switch_case') {
                for (let i = 0; i + 1 < argsRaw.length; i += 2) {
                    const casoV = resArg(i);
                    if (val == casoV || String(val) === String(casoV)) return ok(resArg(i + 1));
                }
                return ok(argsRaw.length % 2 === 1 ? resArg(argsRaw.length - 1) : val);
            }
            if (fnEn === 'tap') { if (argsRaw[0]) runSubPipe(val, argsRaw[0]); return ok(val); }
            if (fnEn === 'try_catch') {
                try {
                    const rT = argsRaw[0] ? runSubPipe(val, argsRaw[0]) : val;
                    return ok((rT !== null && rT !== undefined) ? rT : resArg(1, null));
                } catch (_) { return ok(resArg(1, null)); }
            }
            if (fnEn === 'assert') {
                const condA = argsRaw[0] ? Boolean(runSubPipe(val, argsRaw[0])) : Boolean(val);
                if (!condA) throw new Error(resStr(1, 'Asserção falhou no pipeline.'));
                return ok(val);
            }
            if (fnEn === 'save_var') {
                const nmV = resStr(0, '').replace(/^(?:\$\$_?|\$__?|\$_?)/, '');
                if (nmV && typeof helpers.gravarVar === 'function') helpers.gravarVar(nmV, val);
                return ok(val);
            }
            if (fnEn === 'load_var') {
                const nmV = resStr(0, '').replace(/^(?:\$\$_?|\$__?|\$_?)/, '');
                if (nmV && helpers.variaveisSnapshot && nmV in helpers.variaveisSnapshot) return ok(helpers.variaveisSnapshot[nmV]);
                return ok(undefined);
            }
            if (fnEn === 'reduce_pipe') {
                let acc = resArg(0, 0);
                const ex = argsRaw[1] || '';
                toList().forEach((item, idx) => { acc = runSubPipe(acc, ex, { acc, item, index: idx }); });
                return ok(acc);
            }
            if (fnEn === 'each_pipe') {
                const arr = toList(), ex = argsRaw[0] || '';
                arr.forEach((item, idx) => { runSubPipe(item, ex, { item, index: idx }); });
                return ok(arr);
            }
            if (fnEn === 'range') {
                const ini = Math.trunc(resNum(0, 1)), fim = Math.trunc(resNum(1, 10)), pas = Math.trunc(resNum(2, 1)) || 1;
                const out = [];
                if (pas > 0) { for (let x = ini; x <= fim && out.length < 100000; x += pas) out.push(x); }
                else { for (let x = ini; x >= fim && out.length < 100000; x += pas) out.push(x); }
                return ok(out);
            }
            if (fnEn === 'define_macro') {
                const nmM = resStr(0, '').trim(), corpoM = resStr(1, '').trim();
                if (nmM && corpoM) _macrosGlobaisPipe.set(nmM.toLowerCase(), corpoM);
                return ok(true);
            }
            if (fnEn === 'call_macro') {
                const nmM = resStr(0, '').trim().toLowerCase();
                if (!_macrosGlobaisPipe.has(nmM)) throw new Error('Macro não encontrada: ' + nmM);
                return ok(runSubPipe(val, _macrosGlobaisPipe.get(nmM)));
            }
            if (fnEn === 'parse_xml') {
                if (typeof DOMParser === 'undefined') return ok(null);
                const docX = new DOMParser().parseFromString(txt, 'application/xml');
                if (docX.querySelector('parsererror')) throw new Error('XML inválido em parse_xml.');
                const noParaObj = (no) => {
                    if (no.nodeType === 3) return no.nodeValue.trim();
                    const ob = {};
                    if (no.attributes && no.attributes.length) {
                        ob['@attributes'] = {};
                        for (let i = 0; i < no.attributes.length; i++) ob['@attributes'][no.attributes[i].name] = no.attributes[i].value;
                    }
                    const filhos = Array.from(no.childNodes).filter((n) => n.nodeType !== 3 || n.nodeValue.trim() !== '');
                    if (filhos.length === 1 && filhos[0].nodeType === 3) {
                        const tv = filhos[0].nodeValue.trim();
                        return Object.keys(ob).length ? Object.assign(ob, { '#text': tv }) : tv;
                    }
                    filhos.forEach((ch) => {
                        const k = ch.nodeName, v = noParaObj(ch);
                        if (ob[k] !== undefined) { if (!Array.isArray(ob[k])) ob[k] = [ob[k]]; ob[k].push(v); } else ob[k] = v;
                    });
                    return ob;
                };
                const rootN = docX.documentElement;
                return ok(rootN ? { [rootN.nodeName]: noParaObj(rootN) } : {});
            }
            if (fnEn === 'xpath') {
                if (typeof document === 'undefined' || typeof document.evaluate !== 'function') return ok(null);
                const xp = resStr(0, '') || txt;
                const ctxN = (elDom && elDom.nodeType) ? elDom : document;
                const rXp = document.evaluate(xp, ctxN, null, 9, null).singleNodeValue;
                return ok(rXp ? String(rXp.innerText ?? rXp.textContent ?? '').trim() : '', rXp);
            }
            if (fnEn === 'render_template') {
                const tpl = resStr(0, ''), ob = toObj();
                const outT = tpl.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, exprM) => {
                    const segsM = dividirPipeTopo(exprM.trim());
                    const cam = segsM[0].split('.').filter(Boolean);
                    let cur = ob;
                    for (let i = 0; i < cam.length; i++) { if (cur === null || cur === undefined) { cur = ''; break; } cur = cur[cam[i]]; }
                    if (segsM.length > 1) cur = runSubPipe(cur, segsM.slice(1).join(' | '));
                    return cur !== undefined && cur !== null ? String(cur) : '';
                });
                return ok(outT);
            }
            if (fnEn === 'breakpoint') {
                if (typeof console !== 'undefined' && console.info) console.info('[JusGovBR Pipe Breakpoint]', resStr(0, 'pausa'), val);
                return ok(val);
            }
            if (fnEn === 'trace_pipe') {
                if (typeof console !== 'undefined' && console.debug) console.debug('[JusGovBR Pipe Trace]', val);
                return ok(val);
            }
            if (fnEn === 'mock_value') return ok(resArg(0));
            if (fnEn === 'memoize') {
                const chM = resStr(0, '') || (typeof val === 'object' ? JSON.stringify(val) : String(val));
                if (_memoCachePipe.has(chM)) return ok(_memoCachePipe.get(chM));
                _memoCachePipe.set(chM, val);
                return ok(val);
            }
            if (fnEn === 'once_per_session') {
                const idO = resStr(0, 'default');
                if (_onceSessionPipe.has(idO)) return ok(null);
                _onceSessionPipe.add(idO);
                return ok(val !== '' ? val : true);
            }

            /* --- COMPLEMENTOS CIRÚRGICOS (CAT 15, 32, 65): json_path, infer_schema, shadow_pierce, computed_style --- */
            if (fnEn === 'json_path') {
                const q = resStr(0, '').replace(/^\$\.?/, '');
                if (!q) return ok(val);
                const tokensJ = q.split('.').filter(Boolean);
                let atual = [val];
                for (let ti = 0; ti < tokensJ.length; ti++) {
                    const tk = tokensJ[ti];
                    const prox = [];
                    const mArr = tk.match(/^([^\[]*)\[(.*)\]$/);
                    atual.forEach((node) => {
                        if (node === null || node === undefined) return;
                        if (mArr) {
                            const baseK = mArr[1], filt = mArr[2].trim();
                            const alvo = baseK ? node[baseK] : node;
                            if (!Array.isArray(alvo)) return;
                            if (filt === '*') alvo.forEach((x) => prox.push(x));
                            else if (/^\d+$/.test(filt)) { if (alvo[Number(filt)] !== undefined) prox.push(alvo[Number(filt)]); }
                            else {
                                const mF = filt.match(/^\?\(\s*@\.([A-Za-z0-9_]+)\s*(===?|!=)\s*['"]([^'"]*)['"]\s*\)$/);
                                if (mF) alvo.forEach((x) => { if (x && (mF[2].startsWith('!') ? String(x[mF[1]]) !== mF[3] : String(x[mF[1]]) === mF[3])) prox.push(x); });
                            }
                        } else if (tk === '*') {
                            if (Array.isArray(node)) node.forEach((x) => prox.push(x));
                            else if (typeof node === 'object') Object.values(node).forEach((x) => prox.push(x));
                        } else if (typeof node === 'object' && tk in node) {
                            prox.push(node[tk]);
                        }
                    });
                    atual = prox;
                }
                return ok(atual);
            }
            if (fnEn === 'infer_schema') {
                const ob = toObj(), sch = {};
                Object.keys(ob).forEach((k) => {
                    const v = ob[k];
                    if (Array.isArray(v)) sch[k] = 'array';
                    else if (v === null) sch[k] = 'null';
                    else if (typeof v === 'string' && validarCpfMat(v)) sch[k] = 'cpf';
                    else if (typeof v === 'string' && validarCnpjMat(v)) sch[k] = 'cnpj';
                    else if (typeof v === 'string' && validarCnjMat(v)) sch[k] = 'cnj';
                    else sch[k] = typeof v;
                });
                return ok(sch);
            }
            if (fnEn === 'shadow_pierce') {
                if (typeof document === 'undefined') return ok(null, null);
                const chain = (resStr(0, '') || txt).split('>>>').map((s) => s.trim()).filter(Boolean);
                let curR = document, achS = null;
                for (let i = 0; i < chain.length; i++) {
                    achS = curR && typeof curR.querySelector === 'function' ? curR.querySelector(chain[i]) : null;
                    if (!achS) return ok('', null);
                    curR = achS.shadowRoot || achS;
                }
                return ok(achS ? String(achS.innerText ?? achS.textContent ?? '').trim() : '', achS);
            }
            if (fnEn === 'computed_style') {
                const propCss = resStr(0, '');
                if (!elDom || typeof getComputedStyle !== 'function' || !propCss) return ok('');
                return ok(getComputedStyle(elDom).getPropertyValue(propCss).trim());
            }

            /* --- CAT 87: TESTES UNITÁRIOS & ASSERÇÕES --- */
            if (fnEn === 'expect_eq') {
                const esp = resArg(0), lbl = resStr(1, '');
                if (JSON.stringify(val) !== JSON.stringify(esp)) {
                    throw new Error(`Falha na asserção${lbl ? ' [' + lbl + ']' : ''}: esperado ${JSON.stringify(esp)}, recebido ${JSON.stringify(val)}`);
                }
                return ok({ pass: true });
            }
            if (fnEn === 'expect_throws') {
                const trechoErr = resStr(0, '').toLowerCase();
                try {
                    runSubPipe(undefined, txt);
                } catch (errEx) {
                    const msgE = String((errEx && errEx.message) || errEx || '');
                    if (!trechoErr || msgE.toLowerCase().includes(trechoErr)) return ok({ pass: true, error: msgE });
                    throw new Error(`Erro lançado com mensagem diferente: "${msgE}"`);
                }
                throw new Error('Era esperado que a expressão lançasse erro, mas concluiu sem falhas.');
            }
            if (fnEn === 'test_suite') {
                const nomeSt = resStr(0, 'Suite'), listaTs = Array.isArray(resArg(1, [])) ? resArg(1, []) : [];
                const t0 = Date.now(), failures = [];
                let passed = 0;
                listaTs.forEach((exprT, idx) => {
                    try {
                        if (typeof exprT === 'string') runSubPipe(undefined, exprT);
                        else if (exprT && exprT.pass === false) throw new Error('Falha no teste #' + (idx + 1));
                        passed++;
                    } catch (eT) { failures.push({ index: idx, expr: exprT, error: String((eT && eT.message) || eT) }); }
                });
                return ok({ suite: nomeSt, total: listaTs.length, passed, failed: failures.length, durationMs: Date.now() - t0, failures });
            }

            /* --- CAT 88: EXTRAÇÃO CONTEXTUAL DE TEXTO & LIMPEZA DOCUMENTAL --- */
            if (fnEn === 'extract_around') {
                const termo = resStr(0, ''), ant = Math.max(0, Math.trunc(resNum(1, 50))), dep = Math.max(0, Math.trunc(resNum(2, 100)));
                const ix = termo ? txt.toLowerCase().indexOf(termo.toLowerCase()) : -1;
                return ok(ix < 0 ? '' : txt.slice(Math.max(0, ix - ant), Math.min(txt.length, ix + termo.length + dep)).trim());
            }
            if (fnEn === 'extract_between_all') {
                const ab = resStr(0, ''), fc = resStr(1, ''), out = [];
                if (ab && fc) {
                    let pos = 0;
                    while (pos < txt.length) {
                        const i1 = txt.indexOf(ab, pos); if (i1 < 0) break;
                        const i2 = txt.indexOf(fc, i1 + ab.length); if (i2 < 0) break;
                        out.push(txt.slice(i1 + ab.length, i2));
                        pos = i2 + fc.length;
                    }
                }
                return ok(out);
            }
            if (fnEn === 'extract_line_with') {
                const tm = resStr(0, '').toLowerCase();
                return ok(txt.split(/\r?\n/).find((l) => l.toLowerCase().includes(tm)) || '');
            }
            if (fnEn === 'extract_all_lines_with') {
                const tm = resStr(0, '').toLowerCase();
                return ok(txt.split(/\r?\n/).filter((l) => l.toLowerCase().includes(tm)));
            }
            if (fnEn === 'extract_paragraph_with') {
                const tm = resStr(0, '').toLowerCase();
                return ok((txt.split(/\r?\n\s*\r?\n/).find((pG) => pG.toLowerCase().includes(tm)) || '').trim());
            }
            if (fnEn === 'normalize_whitespace') {
                return ok(txt.replace(/\u00A0/g, ' ').replace(/([A-Za-zÀ-ÿ])-\r?\n\s*([A-Za-zÀ-ÿ])/g, '$1$2').replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim());
            }
            if (fnEn === 'strip_boilerplate') {
                return ok(txt
                    .replace(/Assinado eletronicamente por:.*?(?:\n|$)/gi, '')
                    .replace(/Num\.\s*\d+\s*-\s*P[aá]g\.\s*\d+/gi, '')
                    .replace(/https?:\/\/pje[^\s]+/gi, '')
                    .replace(/\n{3,}/g, '\n\n')
                    .trim());
            }

            /* --- CAT 89: LOCALIZADORES VISUAIS 2D NO DOM --- */
            if (fnEn === 'query_visible' || fnEn === 'find_by_label' || fnEn === 'find_in_row' || fnEn === 'find_below' || fnEn === 'find_right_of') {
                if (typeof document === 'undefined') return ok('', null);
                /* ENG-00.1 / NAT-06: Fast-path C++ nativo via BaseModulo.elementoVisivelNativo (checkVisibility) */
                const ehVis = (el) => {
                    if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.elementoVisivelNativo === 'function') {
                        return JusGovBaseModulo.elementoVisivelNativo(el);
                    }
                    if (!el || el.nodeType !== 1) return false;
                    if (typeof el.checkVisibility === 'function') {
                        try { if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; } catch (_) { }
                    }
                    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
                    if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0')) return false;
                    const r = el.getBoundingClientRect ? el.getBoundingClientRect() : { width: 1, height: 1 };
                    return r.width > 0 && r.height > 0;
                };
                if (fnEn === 'query_visible') {
                    const sel = resStr(0, '') || txt;
                    const achV = sel ? (Array.from(document.querySelectorAll(sel)).find(ehVis) || null) : null;
                    return ok(achV ? String(achV.innerText ?? achV.textContent ?? '').trim() : '', achV);
                }
                if (fnEn === 'find_by_label') {
                    const alvo = (resStr(0, '') || txt).replace(/[:*]/g, '').trim().toLowerCase();
                    const lbl = Array.from(document.querySelectorAll('label, span, th, td, div')).find((el) => ehVis(el) && String(el.textContent || '').replace(/[:*]/g, '').trim().toLowerCase() === alvo);
                    let achL = null;
                    if (lbl) {
                        if (lbl.tagName === 'LABEL' && lbl.htmlFor) achL = document.getElementById(lbl.htmlFor);
                        if (!achL) achL = lbl.querySelector('input, select, textarea');
                        if (!achL) { const cel = lbl.closest('td, th'); if (cel && cel.nextElementSibling) achL = cel.nextElementSibling.querySelector('input, select, textarea'); }
                        if (!achL && lbl.nextElementSibling) achL = lbl.nextElementSibling.matches('input, select, textarea') ? lbl.nextElementSibling : lbl.nextElementSibling.querySelector('input, select, textarea');
                    }
                    return ok(achL ? String(achL.value ?? achL.innerText ?? '').trim() : '', achL);
                }
                if (fnEn === 'find_in_row') {
                    const rowT = argsRaw.length >= 2 ? resStr(0, '') : txt;
                    const selT = argsRaw.length >= 2 ? resStr(1, '') : resStr(0, '');
                    const row = Array.from(document.querySelectorAll('tr, [role="row"], li')).find((r) => String(r.textContent || '').includes(rowT));
                    const achR = (row && selT) ? row.querySelector(selT) : null;
                    return ok(achR ? String(achR.innerText ?? achR.textContent ?? '').trim() : '', achR);
                }
                const ancT = argsRaw.length >= 2 ? resStr(0, '') : txt;
                const selG = argsRaw.length >= 2 ? resStr(1, '') : resStr(0, '');
                const anc = Array.from(document.querySelectorAll('*')).find((el) => ehVis(el) && el.children.length === 0 && String(el.textContent || '').trim().includes(ancT));
                if (!anc || !selG) return ok('', null);
                const rA = anc.getBoundingClientRect();
                const cands = Array.from(document.querySelectorAll(selG)).filter(ehVis);
                let achG = null;
                if (fnEn === 'find_below') {
                    achG = cands.filter((el) => el.getBoundingClientRect().top >= rA.bottom - 2).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0] || null;
                } else {
                    achG = cands.filter((el) => { const r = el.getBoundingClientRect(); return r.left >= rA.right - 2 && Math.abs(r.top - rA.top) <= Math.max(40, rA.height * 2); }).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)[0] || null;
                }
                return ok(achG ? String(achG.innerText ?? achG.textContent ?? '').trim() : '', achG);
            }

            /* --- CAT 90: EXTRAÇÃO EM LOTE DE MOEDAS E DATAS (NUMÉRICAS E POR EXTENSO) --- */
            if (fnEn === 'extract_money_all') {
                const ms = txt.match(/R\$\s*[\d.]+,\d{2}/g) || [];
                return ok(ms.map((m) => Number(m.replace(/[^\d,]/g, '').replace(',', '.'))));
            }
            if (fnEn === 'extract_dates_all') {
                const outD = [];
                (txt.match(/\b\d{2}\/\d{2}\/\d{4}\b/g) || []).forEach((d) => outD.push(d));
                (txt.match(/\b\d{4}-\d{2}-\d{2}\b/g) || []).forEach((iso) => { const pI = iso.split('-'); outD.push(`${pI[2]}/${pI[1]}/${pI[0]}`); });
                const rxExt = /\b(\d{1,2})\s+de\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(\d{4})\b/gi;
                let mE;
                while ((mE = rxExt.exec(txt)) !== null) outD.push(`${mE[1].padStart(2, '0')}/${_MESES_MAP_EXT[mE[2].toLowerCase()]}/${mE[3]}`);
                return ok(Array.from(new Set(outD)));
            }
            if (fnEn === 'parse_written_date_br') {
                const mE = txt.match(/(\d{1,2})\s+de\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(\d{4})/i);
                return ok(mE ? `${mE[1].padStart(2, '0')}/${_MESES_MAP_EXT[mE[2].toLowerCase()]}/${mE[3]}` : txt);
            }

            /* --- MACRO REGISTRADA PELO USUÁRIO (CHAMADA DIRETA PELO NOME) --- */
            if (_macrosGlobaisPipe.has(fnEn)) {
                return ok(runSubPipe(val, _macrosGlobaisPipe.get(fnEn)));
            }

            return { tratado: false };
        }
    }

    return JusGovMarcaPipeEngine;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "pipe_engine";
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
            origem: "src/mod-automate/runtime/pipe-engine.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
