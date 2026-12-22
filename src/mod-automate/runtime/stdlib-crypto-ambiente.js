/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/stdlib-crypto-ambiente.js
- Hash: 79a8b1ec977a9c1e8990196d93c2d392
- Sign: 79d27ab5c0ef0a5e01021e8b7fe57d4d6a753b99db8fe57420ccfe01ba5a0c82
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/stdlib-crypto-ambiente.js
 * - Classe Exportada: JusGovMarcaStdlibCryptoAmbiente (self.JusGovMarcaStdlibCryptoAmbiente)
 * - Responsabilidade: Fachada unificada da Biblioteca Padrão Marca v2.5 (100% MV3 CSP-safe),
 *   delegando Cripto/Data/Máscaras para `stdlib-crypto-nativo.js`, Matrizes para `stdlib-matriz-engine.js`,
 *   Ajuda/Introspecção para `stdlib-ajuda-introspeccao.js`, e expondo Ambiente (`$env.*`) + Bool/Str/Math/List.
 * - Referências: ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38, ADR-085, ADR-086, ADR-229, ADR-241.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovMarcaStdlibCryptoAmbiente = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const _resSub = (globNm, relReq) => (root && root[globNm]) || ((typeof require === 'function') ? (() => { try { return require(relReq); } catch (_) { return null; } })() : null);
    const _nat = () => _resSub('JusGovMarcaStdlibCryptoNativo', './stdlib-crypto-nativo.js');
    const _mat = () => _resSub('JusGovMarcaMatrizEngine', './stdlib-matriz-engine.js');
    const _ajd = () => _resSub('JusGovMarcaStdlibAjudaIntrospeccao', './stdlib-ajuda-introspeccao.js');

    class JusGovMarcaStdlibCryptoAmbiente {
        static get NULL_OBJECT() {
            return Object.freeze({ obterMapaFuncoesStdlib: () => new Map(), obterCatalogoAjudaLinguagem: () => [], obterSnapshotAmbiente: () => ({}), destruir: () => true });
        }
        static get MatrizEngine() { return _mat() || null; }
        static gerarUuid() { const n = _nat(); return n ? n.gerarUuid() : ''; }
        static obterTimezoneSistema() { const n = _nat(); return n ? n.obterTimezoneSistema() : 'UTC'; }
        static obterOffsetTzIso(d) { const n = _nat(); return n ? n.obterOffsetTzIso(d) : '+00:00'; }
        static formatarIsoLocal(d) { const n = _nat(); return n ? n.formatarIsoLocal(d) : ''; }
        static formatarHoraPrecisaLocal(d) { const n = _nat(); return n ? n.formatarHoraPrecisaLocal(d) : ''; }
        static formatarDataHoraBrLocal(d) { const n = _nat(); return n ? n.formatarDataHoraBrLocal(d) : ''; }
        static paraDateLocal(v) { const n = _nat(); return n ? n.paraDateLocal(v) : new Date(); }
        static md5(t) { const n = _nat(); return n ? n.md5(t) : ''; }
        static async sha1(t) { const n = _nat(); return n ? await n.sha1(t) : ''; }
        static async sha256(t) { const n = _nat(); return n ? await n.sha256(t) : ''; }
        static async sha384(t) { const n = _nat(); return n ? await n.sha384(t) : ''; }
        static async sha512(t) { const n = _nat(); return n ? await n.sha512(t) : ''; }
        static async hmacSha256(k, t) { const n = _nat(); return n ? await n.hmacSha256(k, t) : ''; }
        static async aesEncrypt(t, s) { const n = _nat(); return n ? await n.aesEncrypt(t, s) : ''; }
        static async aesDecrypt(p, s) { const n = _nat(); return n ? await n.aesDecrypt(p, s) : ''; }
        static base64Encode(t) { const n = _nat(); return n ? n.base64Encode(t) : ''; }
        static base64Decode(b) { const n = _nat(); return n ? n.base64Decode(b) : ''; }
        static hexEncode(t) { const n = _nat(); return n ? n.hexEncode(t) : ''; }
        static hexDecode(h) { const n = _nat(); return n ? n.hexDecode(h) : ''; }
        static randomHex(n = 16) { const nt = _nat(); return nt ? nt.randomHex(n) : ''; }
        static randomInt(min = 0, max = 100) { const n = _nat(); return n ? n.randomInt(min, max) : 0; }
        static _mesclarCatalogosAjuda(extras) { const a = _ajd(); return a ? a._mesclarCatalogosAjuda(extras) : []; }
        static obterCatalogoAjudaLinguagem() { const a = _ajd(); return a ? a.obterCatalogoAjudaLinguagem() : []; }
        static async carregarCatalogoAjudaDefinicao() { const a = _ajd(); return a ? await a.carregarCatalogoAjudaDefinicao() : []; }
        static inspecionarObjeto(alvo, opcoes = {}) { const a = _ajd(); return a ? a.inspecionarObjeto(alvo, opcoes) : { attrs: [], methods: [], parents: [], children: [], mascaras: [] }; }

        static construirAmbienteSistema(opcoes = {}) {
            const Nat = _nat() || { p2: (n) => String(Math.trunc(Number(n) || 0)).padStart(2, '0'), obterTimezoneSistema: () => 'UTC', obterOffsetTzIso: () => '+00:00', formatarIsoLocal: () => '', formatarDataHoraBrLocal: () => '' };
            const agora = new Date();
            const manifest = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function')
                ? chrome.runtime.getManifest()
                : null;
            const loc = (typeof location !== 'undefined' && location) ? location : null;
            const nav = (typeof navigator !== 'undefined' && navigator) ? navigator : null;
            const scr = (typeof screen !== 'undefined' && screen) ? screen : null;

            const base = {
                extVersion: (manifest && manifest.version) || '0.0.0-dev',
                extVersionName: (manifest && manifest.version_name) || '',
                extId: (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) || 'local',
                lang: (nav && nav.language) || 'pt-BR',
                platform: (nav && (nav.platform || (nav.userAgentData && nav.userAgentData.platform))) || 'web',
                userAgent: (nav && nav.userAgent) ? String(nav.userAgent).slice(0, 140) : '',
                online: nav ? Boolean(nav.onLine) : true,
                timezone: Nat.obterTimezoneSistema(),
                tzOffset: Nat.obterOffsetTzIso(agora),
                timestamp: agora.getTime(),
                isoLocal: Nat.formatarIsoLocal(agora),
                isoUtc: agora.toISOString(),
                dateBr: `${Nat.p2(agora.getDate())}/${Nat.p2(agora.getMonth() + 1)}/${agora.getFullYear()}`,
                timeBr: `${Nat.p2(agora.getHours())}:${Nat.p2(agora.getMinutes())}:${Nat.p2(agora.getSeconds())}`,
                dateTimeBr: Nat.formatarDataHoraBrLocal(agora),
                url: loc ? String(loc.href || '') : '',
                origin: loc ? String(loc.origin || '') : '',
                hostname: loc ? String(loc.hostname || '') : '',
                pathname: loc ? String(loc.pathname || '') : '',
                title: (typeof document !== 'undefined' && document) ? String(document.title || '') : '',
                isTopFrame: (typeof window !== 'undefined') ? (window === window.top) : true,
                screenWidth: scr ? Number(scr.width || 0) : 0,
                screenHeight: scr ? Number(scr.height || 0) : 0,
                contextId: String((opcoes && opcoes.contextoId) || 'padrao'),
                routineName: String((opcoes && opcoes.nomeRotina) || 'main'),
                mode: String((opcoes && opcoes.modoExecucao) || 'modo1_interpretado')
            };
            if (opcoes && opcoes.extras && typeof opcoes.extras === 'object') {
                Object.keys(opcoes.extras).forEach((k) => {
                    if (k && !Object.prototype.hasOwnProperty.call(base, k)) base[k] = opcoes.extras[k];
                });
            }
            return base;
        }

        static obterMapaFuncoesStdlib() {
            const Nat = _nat() || { criarRxSegura: (p, f) => { try { return new RegExp(String(p || ''), String(f || '')); } catch (_) { return null; } } };
            const Mat = _mat(), Ajd = _ajd();
            const mapa = new Map();
            const reg = (nome, fn) => mapa.set(String(nome).toLowerCase(), fn);
            if (Nat && typeof Nat.registrarFuncoes === 'function') Nat.registrarFuncoes(reg);
            /* 4) Booleanas & Tipos */
            reg('bool.from', ([v]) => {
                if (typeof v === 'string') {
                    const low = v.trim().toLowerCase();
                    if (['false', '0', 'nao', 'não', 'no', 'off', ''].includes(low)) return false;
                    if (['true', '1', 'sim', 'yes', 'on'].includes(low)) return true;
                }
                return Boolean(v);
            });
            reg('bool.not', ([a]) => !a);
            reg('bool.and', (args) => (args || []).every(Boolean));
            reg('bool.or', (args) => (args || []).some(Boolean));
            reg('bool.xor', ([a, b]) => Boolean(a) !== Boolean(b));
            reg('bool.nand', (args) => !(args || []).every(Boolean));
            reg('bool.nor', (args) => !(args || []).some(Boolean));
            reg('bool.eq', ([a, b]) => a === b);
            reg('bool.neq', ([a, b]) => a !== b);
            reg('bool.all', ([arr]) => Array.isArray(arr) ? arr.every(Boolean) : Boolean(arr));
            reg('bool.any', ([arr]) => Array.isArray(arr) ? arr.some(Boolean) : Boolean(arr));
            reg('bool.none', ([arr]) => Array.isArray(arr) ? !arr.some(Boolean) : !arr);
            reg('bool.istrue', ([v]) => v === true);
            reg('bool.isfalse', ([v]) => v === false);
            reg('bool.istruthy', ([v]) => Boolean(v));
            reg('bool.isfalsy', ([v]) => !v);
            reg('bool.isnullish', ([v]) => v === null || v === undefined);
            reg('bool.isempty', ([v]) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0) || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0));
            reg('bool.isnumber', ([v]) => typeof v === 'number' && Number.isFinite(v));
            reg('bool.isstring', ([v]) => typeof v === 'string');
            reg('bool.isarray', ([v]) => Array.isArray(v));
            reg('bool.isobject', ([v]) => Boolean(v && typeof v === 'object' && !Array.isArray(v)));
            reg('bool.ifelse', ([c, a, b]) => c ? a : b);

            /* 5) Strings, Palavras & Textos (ADR-214: 9 duplicatas consolidadas no bloco ADR-094 abaixo) */
            reg('str.trim', ([s]) => String(s ?? '').trim());
            reg('str.upper', ([s]) => String(s ?? '').toUpperCase());
            reg('str.lower', ([s]) => String(s ?? '').toLowerCase());
            reg('str.len', ([s]) => String(s ?? '').length);
            reg('str.split', ([s, sep]) => String(s ?? '').split(String(sep ?? ',')));
            reg('str.words', ([s]) => String(s ?? '').trim().split(/\s+/).filter(Boolean));
            reg('str.wordcount', ([s]) => String(s ?? '').trim().split(/\s+/).filter(Boolean).length);
            reg('str.lines', ([s]) => String(s ?? '').split(/\r?\n/));
            reg('str.linecount', ([s]) => String(s ?? '') === '' ? 0 : String(s ?? '').split(/\r?\n/).length);
            reg('str.charat', ([s, i]) => String(s ?? '').charAt(Number(i) || 0));
            reg('str.indexof', ([s, sub, ini]) => String(s ?? '').indexOf(String(sub ?? ''), Number(ini) || 0));
            reg('str.lastindexof', ([s, sub]) => String(s ?? '').lastIndexOf(String(sub ?? '')));
            reg('str.replace', ([s, de, para]) => String(s ?? '').replace(String(de ?? ''), String(para ?? '')));
            reg('str.replaceall', ([s, de, para]) => String(s ?? '').split(String(de ?? '')).join(String(para ?? '')));
            reg('str.includes', ([s, sub]) => String(s ?? '').includes(String(sub ?? '')));
            reg('str.containsignorecase', ([s, sub]) => String(s ?? '').toLowerCase().includes(String(sub ?? '').toLowerCase()));
            reg('str.equalsignorecase', ([a, b]) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase());
            reg('str.startswith', ([s, p]) => String(s ?? '').startsWith(String(p ?? '')));
            reg('str.endswith', ([s, p]) => String(s ?? '').endsWith(String(p ?? '')));
            reg('str.slice', ([s, a, b]) => b === undefined ? String(s ?? '').slice(Number(a) || 0) : String(s ?? '').slice(Number(a) || 0, Number(b) || 0));
            reg('str.substring', ([s, a, b]) => b === undefined ? String(s ?? '').substring(Number(a) || 0) : String(s ?? '').substring(Number(a) || 0, Number(b) || 0));
            reg('str.repeat', ([s, n]) => String(s ?? '').repeat(Math.max(0, Math.min(1000, Math.trunc(Number(n) || 0)))));
            reg('str.reverse', ([s]) => Array.from(String(s ?? '')).reverse().join(''));
            reg('str.capitalize', ([s]) => { const t = String(s ?? ''); return t ? (t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()) : ''; });
            reg('str.titlecase', ([s]) => String(s ?? '').replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()));
            reg('str.camelcase', ([s]) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+(.)/g, (_, c) => c.toUpperCase()).replace(/^[A-Z]/, (c) => c.toLowerCase()));
            reg('str.kebabcase', ([s]) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''));
            reg('str.snakecase', ([s]) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''));
            reg('str.slug', ([s]) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''));
            reg('str.collapsespaces', ([s]) => String(s ?? '').replace(/\s+/g, ' ').trim());
            reg('str.removeaccents', ([s]) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
            reg('str.normalize', ([s]) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
            reg('str.onlydigits', ([s]) => String(s ?? '').replace(/\D+/g, ''));
            reg('str.onlyletters', ([s]) => String(s ?? '').replace(/[^A-Za-z\u00C0-\u024F\s]+/g, ''));
            reg('str.onlyalphanum', ([s]) => String(s ?? '').replace(/[^A-Za-z0-9\u00C0-\u024F]+/g, ''));
            reg('str.truncate', ([s, max, suf]) => { const t = String(s ?? ''); const m = Math.max(1, Number(max) || 50); return t.length > m ? t.slice(0, m) + (suf !== undefined ? String(suf) : '…') : t; });
            reg('str.between', ([s, ini, fim]) => {
                const txt = String(s ?? ''), a = String(ini ?? ''), b = String(fim ?? '');
                const i1 = a ? txt.indexOf(a) : 0;
                if (i1 < 0) return '';
                const start = i1 + a.length;
                if (!b) return txt.slice(start);
                const i2 = txt.indexOf(b, start);
                return i2 < 0 ? '' : txt.slice(start, i2);
            });
            reg('str.countoccurrences', ([s, sub]) => {
                const a = String(s ?? ''), b = String(sub ?? '');
                if (!b) return 0;
                return a.split(b).length - 1;
            });
            reg('str.padstart', ([s, len, ch]) => String(s ?? '').padStart(Number(len) || 0, ch !== undefined ? String(ch) : ' '));
            reg('str.padend', ([s, len, ch]) => String(s ?? '').padEnd(Number(len) || 0, ch !== undefined ? String(ch) : ' '));
            reg('str.isblank', ([s]) => s === null || s === undefined || String(s).trim() === '');
            reg('str.template', ([tpl, dados]) => {
                const d = (dados && typeof dados === 'object') ? dados : {};
                return String(tpl ?? '').replace(/\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}/g, (_, k) => (d[k] !== undefined && d[k] !== null ? String(d[k]) : ''));
            });
            reg('str.regextest', ([s, pat, fl]) => { const rx = Nat.criarRxSegura(pat, fl); return rx ? rx.test(String(s ?? '')) : false; });
            reg('str.regexmatch', ([s, pat, fl]) => { const rx = Nat.criarRxSegura(pat, fl); if (!rx) return []; const m = String(s ?? '').match(rx); return m ? Array.from(m) : []; });
            reg('regex.test', ([pat, s, fl]) => { const rx = Nat.criarRxSegura(pat, fl); return rx ? rx.test(String(s ?? '')) : false; });
            reg('regex.match', ([pat, s, fl]) => { const rx = Nat.criarRxSegura(pat, fl); if (!rx) return []; const m = String(s ?? '').match(rx); return m ? Array.from(m) : []; });
            reg('regex.replace', ([s, pat, rep, fl]) => { const rx = Nat.criarRxSegura(pat, fl || 'g'); return rx ? String(s ?? '').replace(rx, String(rep ?? '')) : String(s ?? ''); });

            /* 6) Matemática Completa (Calculadora + JS Nativo + Moeda BR) */
            const _numsFlat = (args) => (args || []).flatMap((x) => Array.isArray(x) ? x : [x]).map((v) => Number(String(v ?? 0).replace(',', '.')) || 0);
            reg('math.add', (args) => _numsFlat(args).reduce((acc, v) => acc + v, 0));
            reg('math.sub', (args) => { const ns = _numsFlat(args); return ns.length ? ns.slice(1).reduce((a, b) => a - b, ns[0]) : 0; });
            reg('math.mul', (args) => { const ns = _numsFlat(args); return ns.length ? ns.reduce((a, b) => a * b, 1) : 0; });
            reg('math.div', (args) => { const ns = _numsFlat(args); return ns.length ? ns.slice(1).reduce((a, b) => (b !== 0 ? a / b : 0), ns[0]) : 0; });
            reg('math.mod', ([a, b]) => { const den = Number(b) || 0; return den !== 0 ? (Number(a) || 0) % den : 0; });
            reg('math.percent', ([parte, total]) => { const t = Number(total) || 0; return t !== 0 ? ((Number(parte) || 0) / t) * 100 : 0; });
            reg('math.percentof', ([pct, valor]) => ((Number(pct) || 0) / 100) * (Number(valor) || 0));
            reg('math.abs', ([x]) => Math.abs(Number(x) || 0));
            reg('math.round', ([x, casas]) => {
                const n = Number(x) || 0;
                const c = Math.max(0, Math.min(10, Math.trunc(Number(casas) || 0)));
                if (c === 0) return Math.round(n);
                const f = Math.pow(10, c);
                return Math.round(n * f) / f;
            });
            reg('math.floor', ([x]) => Math.floor(Number(x) || 0));
            reg('math.ceil', ([x]) => Math.ceil(Number(x) || 0));
            reg('math.trunc', ([x]) => Math.trunc(Number(x) || 0));
            reg('math.int', ([x]) => Math.trunc(Number(x) || 0));
            reg('math.sign', ([x]) => Math.sign(Number(x) || 0));
            reg('math.min', (args) => { const a = (args && args.length === 1 && Array.isArray(args[0])) ? args[0] : (args || []); return a.length ? Math.min(...a.map((v) => Number(v) || 0)) : 0; });
            reg('math.max', (args) => { const a = (args && args.length === 1 && Array.isArray(args[0])) ? args[0] : (args || []); return a.length ? Math.max(...a.map((v) => Number(v) || 0)) : 0; });
            reg('math.sum', (args) => { const a = (args && args.length === 1 && Array.isArray(args[0])) ? args[0] : (args || []); return a.reduce((acc, v) => acc + (Number(v) || 0), 0); });
            reg('math.avg', (args) => { const a = (args && args.length === 1 && Array.isArray(args[0])) ? args[0] : (args || []); return a.length ? a.reduce((acc, v) => acc + (Number(v) || 0), 0) / a.length : 0; });
            reg('math.median', (args) => {
                const a = ((args && args.length === 1 && Array.isArray(args[0])) ? args[0] : (args || [])).map((v) => Number(v) || 0).sort((x, y) => x - y);
                if (!a.length) return 0;
                const mid = Math.floor(a.length / 2);
                return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
            });
            reg('math.pow', ([a, b]) => Math.pow(Number(a) || 0, Number(b) || 0));
            reg('math.sqrt', ([x]) => Math.sqrt(Math.max(0, Number(x) || 0)));
            reg('math.cbrt', ([x]) => Math.cbrt(Number(x) || 0));
            reg('math.hypot', (args) => Math.hypot(...(args || []).map((v) => Number(v) || 0)));
            reg('math.log', ([x]) => Math.log(Number(x) || 1));
            reg('math.log10', ([x]) => Math.log10(Number(x) || 1));
            reg('math.log2', ([x]) => Math.log2(Number(x) || 1));
            reg('math.exp', ([x]) => Math.exp(Number(x) || 0));
            reg('math.sin', ([x]) => Math.sin(Number(x) || 0));
            reg('math.cos', ([x]) => Math.cos(Number(x) || 0));
            reg('math.tan', ([x]) => Math.tan(Number(x) || 0));
            reg('math.asin', ([x]) => Math.asin(Number(x) || 0));
            reg('math.acos', ([x]) => Math.acos(Number(x) || 0));
            reg('math.atan', ([x]) => Math.atan(Number(x) || 0));
            reg('math.atan2', ([y, x]) => Math.atan2(Number(y) || 0, Number(x) || 0));
            reg('math.degtorad', ([deg]) => (Number(deg) || 0) * (Math.PI / 180));
            reg('math.radtodeg', ([rad]) => (Number(rad) || 0) * (180 / Math.PI));
            reg('math.pi', () => Math.PI);
            reg('math.e', () => Math.E);
            reg('math.random', () => Math.random());
            reg('math.clamp', ([x, lo, hi]) => Math.max(Number(lo) || 0, Math.min(Number(hi) || 0, Number(x) || 0)));
            reg('math.iseven', ([x]) => Math.trunc(Number(x) || 0) % 2 === 0);
            reg('math.isodd', ([x]) => Math.abs(Math.trunc(Number(x) || 0)) % 2 === 1);
            reg('math.isfinite', ([x]) => Number.isFinite(Number(x)));
            reg('math.isnan', ([x]) => Number.isNaN(Number(x)));
            reg('math.tofixed', ([x, casas]) => (Number(x) || 0).toFixed(Math.max(0, Math.min(10, Math.trunc(Number(casas) || 2)))));
            reg('math.parsebr', ([s]) => {
                if (typeof s === 'number') return s;
                const limpo = String(s ?? '').replace(/[^\d,.-]/g, '');
                if (!limpo) return 0;
                const norm = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
                const num = Number(norm);
                return Number.isFinite(num) ? num : 0;
            });

            /* 7) JSON, URL, Arrays & Objetos */
            reg('json.parse', ([s, fb]) => { try { return JSON.parse(String(s || '')); } catch (_) { return fb !== undefined ? fb : null; } });
            reg('json.stringify', ([v, esp]) => { try { return JSON.stringify(v, null, Number(esp) || 0); } catch (_) { return ''; } });
            reg('url.encode', ([s]) => encodeURIComponent(String(s ?? '')));
            reg('url.decode', ([s]) => { try { return decodeURIComponent(String(s ?? '')); } catch (_) { return String(s ?? ''); } });
            reg('url.parse', ([u]) => {
                try {
                    const o = new URL(String(u || ''));
                    return { href: o.href, origin: o.origin, host: o.host, hostname: o.hostname, pathname: o.pathname, search: o.search, hash: o.hash, params: Object.fromEntries(o.searchParams.entries()) };
                } catch (_) { return null; }
            });
            reg('array.len', ([a]) => Array.isArray(a) ? a.length : 0);
            reg('array.join', ([a, sep]) => Array.isArray(a) ? a.join(sep !== undefined ? String(sep) : ',') : '');
            reg('array.includes', ([a, v]) => Array.isArray(a) ? a.includes(v) : false);
            reg('array.slice', ([a, i, f]) => Array.isArray(a) ? a.slice(Number(i) || 0, f === undefined ? undefined : Number(f)) : []);
            reg('array.unique', ([a]) => Array.isArray(a) ? Array.from(new Set(a)) : []);
            reg('array.reverse', ([a]) => Array.isArray(a) ? a.slice().reverse() : []);
            reg('array.first', ([a]) => Array.isArray(a) && a.length > 0 ? a[0] : undefined);
            reg('array.last', ([a]) => Array.isArray(a) && a.length > 0 ? a[a.length - 1] : undefined);
            reg('obj.keys', ([o]) => (o && typeof o === 'object') ? Object.keys(o) : []);
            reg('obj.values', ([o]) => (o && typeof o === 'object') ? Object.values(o) : []);
            reg('obj.entries', ([o]) => (o && typeof o === 'object') ? Object.entries(o) : []);
            reg('obj.has', ([o, ...ks]) => Boolean(o && typeof o === 'object' && ks.length > 0 && ks.every((k) => Object.prototype.hasOwnProperty.call(o, String(k)))));
            if (Ajd && typeof Ajd.registrarFuncoesIntrospeccao === 'function') Ajd.registrarFuncoesIntrospeccao(reg);
            /* ADR-221: Biblioteca básica multi-parâmetro automática disponível também em AST standalone */
            const _ap1Ns = (args, fn) => (args && args.length > 1) ? args.map(fn) : fn(args ? args[0] : undefined);
            reg('text.concat', (args) => (args || []).flatMap((x) => Array.isArray(x) ? x : [x]).map((x) => (x === null || x === undefined ? '' : String(x))).join(''));
            reg('text.trim', (a) => _ap1Ns(a, (s) => String(s ?? '').trim()));
            reg('text.upper', (a) => _ap1Ns(a, (s) => String(s ?? '').toUpperCase()));
            reg('text.lower', (a) => _ap1Ns(a, (s) => String(s ?? '').toLowerCase()));
            reg('text.len', (a) => _ap1Ns(a, (s) => Array.isArray(s) ? s.length : String(s ?? '').length));
            reg('text.replace', ([s, ...pares]) => { let t = String(s ?? ''); for (let k = 0; k < pares.length; k += 2) t = t.split(String(pares[k] ?? '')).join(String(pares[k + 1] ?? '')); return t; });
            reg('text.contains', ([alvo, ...bs]) => Array.isArray(alvo) ? bs.some((b) => alvo.includes(b)) : bs.some((b) => String(alvo ?? '').includes(String(b ?? ''))));
            reg('text.startswith', ([alvo, ...ps]) => ps.some((p) => String(alvo ?? '').startsWith(String(p ?? ''))));
            reg('text.endswith', ([alvo, ...ss]) => ss.some((s) => String(alvo ?? '').endsWith(String(s ?? ''))));
            reg('type.isblank', (args) => (args && args.length > 0) ? args.every((v) => v === null || v === undefined || String(v).trim() === '') : true);
            reg('type.isempty', (args) => (args && args.length > 0) ? args.every((v) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) : true);
            reg('type.tonumber', (a) => _ap1Ns(a, (v) => Number(String(v ?? 0).replace(',', '.')) || 0));
            reg('type.toint', (a) => _ap1Ns(a, (v) => parseInt(String(v ?? 0), 10) || 0));
            reg('type.tostring', (a) => _ap1Ns(a, (v) => String(v ?? '')));
            reg('type.toboolean', (a) => _ap1Ns(a, (v) => (typeof v === 'boolean' ? v : /^(?:true|1|sim|yes|on)$/i.test(String(v ?? '').trim()))));
            reg('logic.coalesce', (args) => (args || []).find((x) => x !== null && x !== undefined && String(x).trim() !== '') ?? '');
            reg('logic.all', (args) => (args || []).flat().every(Boolean));
            reg('logic.any', (args) => (args || []).flat().some(Boolean));
            reg('logic.none', (args) => !(args || []).flat().some(Boolean));
            reg('logic.xor', (args) => (args || []).flat().reduce((acc, v) => Boolean(acc) !== Boolean(v), false));
            reg('logic.in', ([v, ...it]) => it.flat().some((x) => String(x) === String(v ?? '')));
            reg('logic.between', ([x, lo, hi]) => Number(x) >= Number(lo) && Number(x) <= Number(hi));
            reg('list.merge', (args) => (args || []).flatMap((x) => Array.isArray(x) ? x : [x]));
            reg('list.compact', (args) => (args || []).flatMap((x) => Array.isArray(x) ? x : [x]).filter((x) => x !== null && x !== undefined && String(x).trim() !== ''));
            reg('list.unique', (args) => Array.from(new Set((args || []).flatMap((x) => Array.isArray(x) ? x : [x]))));
            reg('list.flatten', (args) => (args || []).flat(Infinity));
            reg('list.zip', (args) => { const ls = (args || []).filter(Array.isArray); const mn = ls.length ? Math.min(...ls.map((a) => a.length)) : 0; return Array.from({ length: mn }, (_, idx) => ls.map((a) => a[idx])); });
            reg('print', (args) => (args || []).map((x) => (x === null || x === undefined ? '' : (typeof x === 'object' ? JSON.stringify(x) : String(x)))).join(' '));
            reg('flow.log', (args) => (args || []).map((x) => (x === null || x === undefined ? '' : (typeof x === 'object' ? JSON.stringify(x) : String(x)))).join(' '));
            /* ADR-225 (Extra): Paridade 100% standalone AST para POP/SHIFT/JOIN/EVERY/text.*/
            reg('list.slice', ([a, i, f]) => Array.isArray(a) ? a.slice(i, f) : String(a ?? '').slice(i, f));
            reg('text.slice', ([a, i, f]) => Array.isArray(a) ? a.slice(i, f) : String(a ?? '').slice(i, f));
            reg('text.split', ([s, sep]) => String(s ?? '').split(sep !== undefined ? String(sep) : ','));
            reg('text.join', ([a0, ...r]) => Array.isArray(a0) ? a0.join(String(r[0] ?? ',')) : r.flatMap((x) => Array.isArray(x) ? x : [x]).join(String(a0 ?? ',')));
            reg('text.left', ([s, n]) => String(s ?? '').slice(0, Math.max(0, Number(n) || 0)));
            reg('text.right', ([s, n]) => { const t = String(s ?? ''), k = Math.max(0, Number(n) || 0); return k === 0 ? '' : t.slice(-k); });
            reg('text.indexof', ([s, q, ini]) => String(s ?? '').indexOf(String(q ?? ''), Number(ini) || 0));
            reg('flow.wait', async (args) => { const ms = _numsFlat(args).reduce((x, y) => x + Math.max(0, y), 0); if (ms > 0) await new Promise((r) => setTimeout(r, Math.min(ms, 30000))); return true; });
            reg('flow.status', (args) => (args || []).map((x) => String(x ?? '')).join(' '));
            reg('flow.checkstop', () => false);

            /* ADR-094 / ARQ-123: Paridade 100% com funções puras usadas no .md e no avaliador declarativo (executáveis também no Modo AST/Debug/Híbrido) */
            reg('contains', ([s, sub]) => String(s ?? '').toLowerCase().includes(String(sub ?? '').toLowerCase()));
            reg('startswith', ([s, p]) => String(s ?? '').toLowerCase().startsWith(String(p ?? '').toLowerCase()));
            reg('endswith', ([s, p]) => String(s ?? '').toLowerCase().endsWith(String(p ?? '').toLowerCase()));
            reg('trim', ([s]) => String(s ?? '').trim());
            reg('left', ([s, n]) => String(s ?? '').slice(0, Math.max(0, Number(n) || 0)));
            reg('str.left', ([s, n]) => String(s ?? '').slice(0, Math.max(0, Number(n) || 0)));
            reg('right', ([s, n]) => { const t = String(s ?? ''); const k = Math.max(0, Number(n) || 0); return k ? t.slice(-k) : ''; });
            reg('str.right', ([s, n]) => { const t = String(s ?? ''); const k = Math.max(0, Number(n) || 0); return k ? t.slice(-k) : ''; });
            reg('slice', ([s, a, b]) => Array.isArray(s) ? s.slice(Number(a) || 0, b === undefined ? undefined : Number(b)) : (b === undefined ? String(s ?? '').slice(Number(a) || 0) : String(s ?? '').slice(Number(a) || 0, Number(b) || 0)));
            reg('replace', ([s, de, para]) => String(s ?? '').split(String(de ?? '')).join(String(para ?? '')));
            reg('str.join', ([arr, sep]) => (Array.isArray(arr) ? arr : [arr]).join(sep !== undefined ? String(sep) : ','));
            reg('regex.parse', ([s, pat, grp, ci]) => {
                try {
                    const rxP = Nat.criarRxSegura(pat, ci ? 'i' : ''); const m = rxP ? String(s ?? '').match(rxP) : null;
                    const g = Number(grp ?? 1);
                    return m ? (m[g] !== undefined ? m[g] : (m[0] || '')) : '';
                } catch (_) { return ''; }
            });
            reg('regex.matchall', ([s, pat, ci]) => {
                try { return Array.from(String(s ?? '').matchAll(new RegExp(String(pat || ''), ci ? 'gi' : 'g')), (m) => m[0]); }
                catch (_) { return []; }
            });
            reg('regex.escape', ([s]) => String(s ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

            if (Mat && typeof Mat.registrarFuncoes === 'function') Mat.registrarFuncoes(reg);
            return mapa;
        }
        static destruir() { return true; }
    }

    return JusGovMarcaStdlibCryptoAmbiente;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'stdlib_crypto_ambiente';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/stdlib-crypto-ambiente.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
