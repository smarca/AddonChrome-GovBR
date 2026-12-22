/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/stdlib-crypto-nativo.js
- Hash: 768311b9a0ab7b38395349f5f95a369e
- Sign: 085c10a52c6c5f152c5c2bd20dfa12a187d226851843b3670539225a21291474
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/stdlib-crypto-nativo.js
 * - Classe Exportada: JusGovMarcaStdlibCryptoNativo (self.JusGovMarcaStdlibCryptoNativo)
 * - Responsabilidade: Primitivas nativas MV3 CSP-safe de Criptografia (MD5, Web Crypto SHA/HMAC/AES-GCM,
 *   UUID, Base64/Hex), Data/Hora/Timezone local e Máscaras/Validadores BR (CPF/CNPJ/CNJ).
 * - Referências: ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38, ADR-085, ADR-241.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaStdlibCryptoNativo = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const p2 = (n) => String(Math.trunc(Number(n) || 0)).padStart(2, '0');
    const p3 = (n) => String(Math.trunc(Number(n) || 0)).padStart(3, '0');
    const criarRxSegura = (pat, fl = '') => { try { return new RegExp(String(pat || ''), String(fl || '')); } catch (_) { return null; } };


    function obterTimezoneSistema() {
        try {
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
            if (tz) return tz;
        } catch (_) { }
        return 'UTC';
    }

    function obterOffsetTzIso(d = new Date()) {
        const offMin = -d.getTimezoneOffset(); // Ex.: Brasil (-03:00) -> -180 min
        const sinal = offMin >= 0 ? '+' : '-';
        const abs = Math.abs(offMin);
        return `${sinal}${p2(Math.floor(abs / 60))}:${p2(abs % 60)}`;
    }

    function formatarIsoLocal(entrada = new Date()) {
        const d = paraDateLocal(entrada);
        return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}.${p3(d.getMilliseconds())}${obterOffsetTzIso(d)}`;
    }

    function formatarHoraPrecisaLocal(entrada = new Date()) {
        const d = paraDateLocal(entrada);
        return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}.${p3(d.getMilliseconds())}`;
    }

    function formatarDataHoraBrLocal(entrada = new Date()) {
        const d = paraDateLocal(entrada);
        return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
    }

    function paraDateLocal(val) {
        if (val instanceof Date) return Number.isNaN(val.getTime()) ? new Date() : new Date(val.getTime());
        if (val === undefined || val === null || val === '') return new Date();
        if (typeof val === 'number') return new Date(val);
        const s = String(val).trim();
        if (/^-?\d+$/.test(s)) return new Date(Number(s));
        /* Formato brasileiro DD/MM/AAAA [HH:mm[:ss]] no timezone local do sistema! */
        const mBr = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})(?:[ T]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/);
        if (mBr) {
            let ano = Number(mBr[3]);
            if (ano < 100) ano += ano >= 70 ? 1900 : 2000;
            return new Date(ano, Number(mBr[2]) - 1, Number(mBr[1]), Number(mBr[4] || 0), Number(mBr[5] || 0), Number(mBr[6] || 0), 0);
        }
        /* Data ISO pura AAAA-MM-DD sem hora -> interpreta no fuso local (evita voltar 1 dia em -03:00!) */
        const mIsoDia = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (mIsoDia) {
            return new Date(Number(mIsoDia[1]), Number(mIsoDia[2]) - 1, Number(mIsoDia[3]), 0, 0, 0, 0);
        }
        const parsed = new Date(s);
        return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    }

    function formatarDataPadrao(entrada, formato = 'DD/MM/YYYY HH:mm:ss') {
        const d = paraDateLocal(entrada);
        const fmt = String(formato || 'DD/MM/YYYY HH:mm:ss');
        const mapa = {
            YYYY: String(d.getFullYear()),
            AAAA: String(d.getFullYear()),
            YY: String(d.getFullYear()).slice(-2),
            MM: p2(d.getMonth() + 1),
            DD: p2(d.getDate()),
            HH: p2(d.getHours()),
            mm: p2(d.getMinutes()),
            ss: p2(d.getSeconds()),
            SSS: p3(d.getMilliseconds()),
            ZZ: obterOffsetTzIso(d)
        };
        return fmt.replace(/YYYY|AAAA|YY|MM|DD|HH|mm|ss|SSS|ZZ/g, (tk) => mapa[tk] ?? tk);
    }

    function calcularSemanaDoAno(d) {
        const tmp = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        tmp.setDate(tmp.getDate() + 4 - (tmp.getDay() || 7));
        const inicioAno = new Date(tmp.getFullYear(), 0, 1);
        return Math.ceil((((tmp - inicioAno) / 86400000) + 1) / 7);
    }

    /* =========================================================================
     * 2. MÁSCARAS & VALIDAÇÃO (CPF, CNPJ, CNJ, DATAS, HORAS, CEP, MOEDA, E-MAIL)
     * ========================================================================= */
    function validarCpf(cpfRaw) {
        const d = String(cpfRaw || '').replace(/\D+/g, '');
        if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
        let s1 = 0, s2 = 0;
        for (let i = 0; i < 9; i++) { s1 += Number(d[i]) * (10 - i); s2 += Number(d[i]) * (11 - i); }
        let dv1 = (s1 * 10) % 11; if (dv1 === 10) dv1 = 0;
        if (dv1 !== Number(d[9])) return false;
        s2 += dv1 * 2;
        let dv2 = (s2 * 10) % 11; if (dv2 === 10) dv2 = 0;
        return dv2 === Number(d[10]);
    }

    function validarCnpj(cnpjRaw) {
        const d = String(cnpjRaw || '').replace(/\D+/g, '');
        if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
        const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        const p2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        let s1 = 0, s2 = 0;
        for (let i = 0; i < 12; i++) s1 += Number(d[i]) * p1[i];
        let r1 = s1 % 11; const dv1 = r1 < 2 ? 0 : 11 - r1;
        if (dv1 !== Number(d[12])) return false;
        for (let i = 0; i < 13; i++) s2 += Number(d[i]) * p2[i];
        let r2 = s2 % 11; const dv2 = r2 < 2 ? 0 : 11 - r2;
        return dv2 === Number(d[13]);
    }

    function extrairTodosRegex(texto, rx) {
        const m = String(texto ?? '').match(rx);
        return m ? Array.from(m) : [];
    }

    /* =========================================================================
     * 3. CRIPTOGRAFIA (MD5 RFC 1321 + WEB CRYPTO SHA/HMAC/AES-GCM + BASE64/HEX/UUID)
     * ========================================================================= */
    function utf8ParaBytes(str) {
        const s = String(str ?? '');
        if (typeof TextEncoder === 'function') return new TextEncoder().encode(s);
        const arr = [];
        for (let i = 0; i < s.length; i++) {
            let c = s.charCodeAt(i);
            if (c < 0x80) arr.push(c);
            else if (c < 0x800) arr.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
            else if (c < 0xd800 || c >= 0xe000) arr.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
            else {
                i++;
                c = 0x10000 + (((c & 0x3ff) << 10) | (s.charCodeAt(i) & 0x3ff));
                arr.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
            }
        }
        return new Uint8Array(arr);
    }

    function bytesParaUtf8(bytes) {
        if (typeof TextDecoder === 'function') return new TextDecoder().decode(bytes);
        let s = '';
        for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
        return s;
    }

    function bytesParaHex(buf) {
        const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
        let hex = '';
        for (let i = 0; i < u8.length; i++) hex += u8[i].toString(16).padStart(2, '0');
        return hex;
    }

    function hexParaBytes(hexStr) {
        const limpo = String(hexStr || '').replace(/[^0-9a-fA-F]/g, '');
        const out = new Uint8Array(Math.floor(limpo.length / 2));
        for (let i = 0; i < out.length; i++) out[i] = parseInt(limpo.slice(i * 2, i * 2 + 2), 16);
        return out;
    }

    function md5Puro(texto) {
        const msg = utf8ParaBytes(texto);
        const origBitLen = msg.length * 8;
        const padLen = ((56 - ((msg.length + 1) % 64)) + 64) % 64;
        const buf = new Uint8Array(msg.length + 1 + padLen + 8);
        buf.set(msg, 0);
        buf[msg.length] = 0x80;
        const dv = new DataView(buf.buffer);
        dv.setUint32(buf.length - 8, origBitLen >>> 0, true);
        dv.setUint32(buf.length - 4, Math.floor(origBitLen / 0x100000000) >>> 0, true);

        const S = [
            7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
            5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
            4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
            6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
        ];
        const K = new Uint32Array(64);
        for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;

        let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
        for (let off = 0; off < buf.length; off += 64) {
            const M = new Uint32Array(16);
            for (let j = 0; j < 16; j++) M[j] = dv.getUint32(off + j * 4, true);
            let A = a0, B = b0, C = c0, D = d0;
            for (let i = 0; i < 64; i++) {
                let F, g;
                if (i < 16) { F = (B & C) | ((~B) & D); g = i; }
                else if (i < 32) { F = (D & B) | ((~D) & C); g = (5 * i + 1) % 16; }
                else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
                else { F = C ^ (B | (~D)); g = (7 * i) % 16; }
                const tmp = D; D = C; C = B;
                const sum = (A + F + K[i] + M[g]) >>> 0;
                B = (B + ((sum << S[i]) | (sum >>> (32 - S[i])))) >>> 0;
                A = tmp;
            }
            a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
        }
        const out = new Uint8Array(16);
        const outV = new DataView(out.buffer);
        outV.setUint32(0, a0, true); outV.setUint32(4, b0, true); outV.setUint32(8, c0, true); outV.setUint32(12, d0, true);
        return bytesParaHex(out);
    }

    async function digestWebCrypto(alg, texto) {
        const bytes = utf8ParaBytes(texto);
        if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
            return bytesParaHex(new Uint8Array(await crypto.subtle.digest(alg, bytes)));
        }
        throw new Error(`Web Crypto API (${alg}) indisponível neste contexto.`);
    }

    async function hmacSha256(chave, texto) {
        if (typeof crypto === 'undefined' || !crypto.subtle) throw new Error('Web Crypto API (HMAC-SHA256) indisponível.');
        const keyObj = await crypto.subtle.importKey('raw', utf8ParaBytes(chave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        return bytesParaHex(new Uint8Array(await crypto.subtle.sign('HMAC', keyObj, utf8ParaBytes(texto))));
    }

    function gerarUuidSeguro() {
        try {
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
            if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
                const b = new Uint8Array(16);
                crypto.getRandomValues(b);
                b[6] = (b[6] & 0x0f) | 0x40;
                b[8] = (b[8] & 0x3f) | 0x80;
                const h = bytesParaHex(b);
                return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
            }
        } catch (_) { }
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            return (c === 'x' ? r : ((r & 0x3) | 0x8)).toString(16);
        });
    }

    function randomBytesSeguro(tam = 16) {
        const n = Math.max(1, Math.min(1024, Math.trunc(Number(tam) || 16)));
        const b = new Uint8Array(n);
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') crypto.getRandomValues(b);
        else for (let i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256);
        return b;
    }

    function base64EncodeUtf8(texto) {
        const bytes = utf8ParaBytes(texto);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        if (typeof btoa === 'function') return btoa(bin);
        if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
        return '';
    }

    function base64DecodeUtf8(b64) {
        const s = String(b64 || '').trim();
        if (!s) return '';
        if (typeof atob === 'function') {
            const bin = atob(s);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            return bytesParaUtf8(bytes);
        }
        if (typeof Buffer !== 'undefined') return Buffer.from(s, 'base64').toString('utf8');
        return '';
    }

    async function derivarChaveAesGcm(senha, salt) {
        const baseKey = await crypto.subtle.importKey('raw', utf8ParaBytes(senha), 'PBKDF2', false, ['deriveKey']);
        return await crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
            baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
        );
    }

    async function aesEncryptTexto(texto, senha) {
        if (typeof crypto === 'undefined' || !crypto.subtle) throw new Error('Web Crypto API (AES-GCM) indisponível.');
        const salt = randomBytesSeguro(16), iv = randomBytesSeguro(12);
        const key = await derivarChaveAesGcm(String(senha || ''), salt);
        const enc = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8ParaBytes(texto)));
        const pack = new Uint8Array(salt.length + iv.length + enc.length);
        pack.set(salt, 0); pack.set(iv, salt.length); pack.set(enc, salt.length + iv.length);
        let bin = '';
        for (let i = 0; i < pack.length; i++) bin += String.fromCharCode(pack[i]);
        return typeof btoa === 'function' ? btoa(bin) : '';
    }

    async function aesDecryptTexto(payloadB64, senha) {
        if (typeof crypto === 'undefined' || !crypto.subtle) throw new Error('Web Crypto API (AES-GCM) indisponível.');
        const bin = typeof atob === 'function' ? atob(String(payloadB64 || '').trim()) : '';
        const pack = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) pack[i] = bin.charCodeAt(i);
        if (pack.length < 29) throw new Error('Payload AES-GCM inválido ou truncado.');
        const key = await derivarChaveAesGcm(String(senha || ''), pack.slice(0, 16));
        const dec = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: pack.slice(16, 28) }, key, pack.slice(28));
        return bytesParaUtf8(new Uint8Array(dec));
    }

    class JusGovMarcaStdlibCryptoNativo {
        static get NULL_OBJECT() { return Object.freeze({ registrarFuncoes: () => false, destruir: () => true }); }
        static p2(n) { return p2(n); }
        static p3(n) { return p3(n); }
        static criarRxSegura(pat, fl = '') { return criarRxSegura(pat, fl); }
        static gerarUuid() { return gerarUuidSeguro(); }
        static obterTimezoneSistema() { return obterTimezoneSistema(); }
        static obterOffsetTzIso(d) { return obterOffsetTzIso(paraDateLocal(d)); }
        static formatarIsoLocal(d) { return formatarIsoLocal(d); }
        static formatarHoraPrecisaLocal(d) { return formatarHoraPrecisaLocal(d); }
        static formatarDataHoraBrLocal(d) { return formatarDataHoraBrLocal(d); }
        static paraDateLocal(v) { return paraDateLocal(v); }
        static md5(t) { return md5Puro(t); }
        static async sha1(t) { return await digestWebCrypto('SHA-1', t); }
        static async sha256(t) { return await digestWebCrypto('SHA-256', t); }
        static async sha384(t) { return await digestWebCrypto('SHA-384', t); }
        static async sha512(t) { return await digestWebCrypto('SHA-512', t); }
        static async hmacSha256(k, t) { return await hmacSha256(k, t); }
        static async aesEncrypt(t, s) { return await aesEncryptTexto(t, s); }
        static async aesDecrypt(p, s) { return await aesDecryptTexto(p, s); }
        static base64Encode(t) { return base64EncodeUtf8(t); }
        static base64Decode(b) { return base64DecodeUtf8(b); }
        static hexEncode(t) { return bytesParaHex(utf8ParaBytes(t)); }
        static hexDecode(h) { return bytesParaUtf8(hexParaBytes(h)); }
        static randomHex(n = 16) { return bytesParaHex(randomBytesSeguro(n)); }
        static randomInt(min = 0, max = 100) {
            const lo = Math.ceil(Number(min) || 0), hi = Math.floor(Number(max) || 100);
            if (hi <= lo) return lo;
            const span = hi - lo + 1, r = new Uint32Array(1);
            if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') { crypto.getRandomValues(r); return lo + (r[0] % span); }
            return lo + Math.floor(Math.random() * span);
        }
        static registrarFuncoes(reg) {
            if (typeof reg !== 'function') return false;
            /* 1) Criptografia */
            reg('crypto.md5', ([t]) => JusGovMarcaStdlibCryptoNativo.md5(t));
            reg('md5', ([t]) => JusGovMarcaStdlibCryptoNativo.md5(t));
            reg('crypto.sha1', ([t]) => JusGovMarcaStdlibCryptoNativo.sha1(t));
            reg('sha1', ([t]) => JusGovMarcaStdlibCryptoNativo.sha1(t));
            reg('crypto.sha256', ([t]) => JusGovMarcaStdlibCryptoNativo.sha256(t));
            reg('sha256', ([t]) => JusGovMarcaStdlibCryptoNativo.sha256(t));
            reg('crypto.sha384', ([t]) => JusGovMarcaStdlibCryptoNativo.sha384(t));
            reg('crypto.sha512', ([t]) => JusGovMarcaStdlibCryptoNativo.sha512(t));
            reg('sha512', ([t]) => JusGovMarcaStdlibCryptoNativo.sha512(t));
            reg('crypto.hmacsha256', ([k, t]) => JusGovMarcaStdlibCryptoNativo.hmacSha256(k, t));
            reg('crypto.hmac', ([k, t]) => JusGovMarcaStdlibCryptoNativo.hmacSha256(k, t));
            reg('crypto.aesencrypt', ([t, s]) => JusGovMarcaStdlibCryptoNativo.aesEncrypt(t, s));
            reg('crypto.aesdecrypt', ([p, s]) => JusGovMarcaStdlibCryptoNativo.aesDecrypt(p, s));
            reg('crypto.uuid', () => JusGovMarcaStdlibCryptoNativo.gerarUuid());
            reg('uuid', () => JusGovMarcaStdlibCryptoNativo.gerarUuid());
            reg('crypto.randomhex', ([n]) => JusGovMarcaStdlibCryptoNativo.randomHex(n));
            reg('crypto.randomint', ([min, max]) => JusGovMarcaStdlibCryptoNativo.randomInt(min, max));
            reg('crypto.base64encode', ([t]) => JusGovMarcaStdlibCryptoNativo.base64Encode(t));
            reg('crypto.base64decode', ([b]) => JusGovMarcaStdlibCryptoNativo.base64Decode(b));
            reg('base64.encode', ([t]) => JusGovMarcaStdlibCryptoNativo.base64Encode(t));
            reg('base64.decode', ([b]) => JusGovMarcaStdlibCryptoNativo.base64Decode(b));
            reg('crypto.hexencode', ([t]) => JusGovMarcaStdlibCryptoNativo.hexEncode(t));
            reg('crypto.hexdecode', ([h]) => JusGovMarcaStdlibCryptoNativo.hexDecode(h));

            /* 2) Data, Hora, Tempo e Timestamp (respeitando Timezone real do sistema) */
            reg('date.now', () => Date.now());
            reg('date.timestamp', ([v]) => paraDateLocal(v).getTime());
            reg('time.now', () => Date.now());
            reg('date.timezone', () => obterTimezoneSistema());
            reg('date.tzoffset', ([v]) => obterOffsetTzIso(paraDateLocal(v)));
            reg('date.localiso', ([v]) => formatarIsoLocal(v));
            reg('date.iso', ([v]) => paraDateLocal(v).toISOString());
            reg('date.br', ([v]) => formatarDataPadrao(v, 'DD/MM/YYYY'));
            reg('date.timebr', ([v]) => formatarDataPadrao(v, 'HH:mm:ss'));
            reg('date.datetimebr', ([v]) => formatarDataHoraBrLocal(v));
            reg('date.format', ([v, fmt]) => formatarDataPadrao(v, fmt));
            reg('date.parse', ([v]) => paraDateLocal(v).getTime());
            reg('date.year', ([v]) => paraDateLocal(v).getFullYear());
            reg('date.month', ([v]) => paraDateLocal(v).getMonth() + 1);
            reg('date.day', ([v]) => paraDateLocal(v).getDate());
            reg('date.weekday', ([v]) => paraDateLocal(v).getDay());
            reg('date.hour', ([v]) => paraDateLocal(v).getHours());
            reg('date.minute', ([v]) => paraDateLocal(v).getMinutes());
            reg('date.second', ([v]) => paraDateLocal(v).getSeconds());
            reg('date.weekofyear', ([v]) => calcularSemanaDoAno(paraDateLocal(v)));
            reg('date.addms', ([v, n]) => paraDateLocal(v).getTime() + (Number(n) || 0));
            reg('date.addseconds', ([v, n]) => paraDateLocal(v).getTime() + (Number(n) || 0) * 1000);
            reg('date.addminutes', ([v, n]) => paraDateLocal(v).getTime() + (Number(n) || 0) * 60000);
            reg('date.addhours', ([v, n]) => paraDateLocal(v).getTime() + (Number(n) || 0) * 3600000);
            reg('date.adddays', ([v, n]) => { const d = paraDateLocal(v); d.setDate(d.getDate() + Math.trunc(Number(n) || 0)); return d.getTime(); });
            reg('date.addweeks', ([v, n]) => { const d = paraDateLocal(v); d.setDate(d.getDate() + Math.trunc(Number(n) || 0) * 7); return d.getTime(); });
            reg('date.addmonths', ([v, n]) => { const d = paraDateLocal(v); d.setMonth(d.getMonth() + Math.trunc(Number(n) || 0)); return d.getTime(); });
            reg('date.addyears', ([v, n]) => { const d = paraDateLocal(v); d.setFullYear(d.getFullYear() + Math.trunc(Number(n) || 0)); return d.getTime(); });
            reg('date.subdays', ([v, n]) => { const d = paraDateLocal(v); d.setDate(d.getDate() - Math.trunc(Number(n) || 0)); return d.getTime(); });
            reg('date.subweeks', ([v, n]) => { const d = paraDateLocal(v); d.setDate(d.getDate() - Math.trunc(Number(n) || 0) * 7); return d.getTime(); });
            reg('date.submonths', ([v, n]) => { const d = paraDateLocal(v); d.setMonth(d.getMonth() - Math.trunc(Number(n) || 0)); return d.getTime(); });
            reg('date.subyears', ([v, n]) => { const d = paraDateLocal(v); d.setFullYear(d.getFullYear() - Math.trunc(Number(n) || 0)); return d.getTime(); });
            reg('date.diffms', ([a, b]) => paraDateLocal(b).getTime() - paraDateLocal(a).getTime());
            reg('date.diffseconds', ([a, b]) => Math.trunc((paraDateLocal(b).getTime() - paraDateLocal(a).getTime()) / 1000));
            reg('date.diffminutes', ([a, b]) => Math.trunc((paraDateLocal(b).getTime() - paraDateLocal(a).getTime()) / 60000));
            reg('date.diffhours', ([a, b]) => Math.trunc((paraDateLocal(b).getTime() - paraDateLocal(a).getTime()) / 3600000));
            reg('date.diffdays', ([a, b]) => Math.round((paraDateLocal(b).getTime() - paraDateLocal(a).getTime()) / 86400000));
            reg('date.diffweeks', ([a, b]) => Math.trunc((paraDateLocal(b).getTime() - paraDateLocal(a).getTime()) / (86400000 * 7)));
            reg('date.diffmonths', ([a, b]) => { const da = paraDateLocal(a), db = paraDateLocal(b); return (db.getFullYear() - da.getFullYear()) * 12 + (db.getMonth() - da.getMonth()); });
            reg('date.diffyears', ([a, b]) => paraDateLocal(b).getFullYear() - paraDateLocal(a).getFullYear());
            reg('date.startofday', ([v]) => { const d = paraDateLocal(v); d.setHours(0, 0, 0, 0); return d.getTime(); });
            reg('date.endofday', ([v]) => { const d = paraDateLocal(v); d.setHours(23, 59, 59, 999); return d.getTime(); });
            reg('date.isbefore', ([a, b]) => paraDateLocal(a).getTime() < paraDateLocal(b).getTime());
            reg('date.isafter', ([a, b]) => paraDateLocal(a).getTime() > paraDateLocal(b).getTime());
            reg('date.issameday', ([a, b]) => { const da = paraDateLocal(a), db = paraDateLocal(b); return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate(); });
            reg('date.isweekend', ([v]) => { const dw = paraDateLocal(v).getDay(); return dw === 0 || dw === 6; });

            /* 3) Máscaras & Extração em Texto */
            reg('mask.extractdates', ([s]) => extrairTodosRegex(s, /\b(?:\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/g));
            reg('mask.extracttimes', ([s]) => extrairTodosRegex(s, /\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\b/g));
            reg('mask.extractcpf', ([s]) => extrairTodosRegex(s, /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g));
            reg('mask.extractcnpj', ([s]) => extrairTodosRegex(s, /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g));
            reg('mask.extractcpfcnpj', ([s]) => extrairTodosRegex(s, /\b(?:\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}|\d{3}\.?\d{3}\.?\d{3}-?\d{2})\b/g));
            reg('mask.extractprocessocnj', ([s]) => extrairTodosRegex(s, /\b\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}\b/g));
            reg('mask.extractemail', ([s]) => extrairTodosRegex(s, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g));
            reg('mask.extractcep', ([s]) => extrairTodosRegex(s, /\b\d{5}-?\d{3}\b/g));
            reg('mask.extractcurrency', ([s]) => extrairTodosRegex(s, /R\$\s*\d{1,3}(?:\.\d{3})*(?:,\d{2})?/g));
            reg('mask.onlydigits', ([s]) => String(s ?? '').replace(/\D+/g, ''));
            reg('mask.onlyletters', ([s]) => String(s ?? '').replace(/[^A-Za-z\u00C0-\u024F\s]+/g, ''));
            reg('mask.onlyalphanum', ([s]) => String(s ?? '').replace(/[^A-Za-z0-9\u00C0-\u024F]+/g, ''));
            reg('mask.isvalidcpf', ([s]) => validarCpf(s));
            reg('mask.isvalidcnpj', ([s]) => validarCnpj(s));
            reg('mask.formatcpf', ([s]) => { const d = String(s ?? '').replace(/\D+/g, ''); return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : String(s ?? ''); });
            reg('mask.formatcnpj', ([s]) => { const d = String(s ?? '').replace(/\D+/g, ''); return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : String(s ?? ''); });
            reg('mask.match', ([s, pat, fl]) => { const rx = criarRxSegura(pat, fl || 'g'); return rx ? extrairTodosRegex(s, rx) : []; });
            reg('date.today', () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); });
            reg('date.diff', ([a, b, u]) => { const diffMs = paraDateLocal(b).getTime() - paraDateLocal(a).getTime(), un = String(u || 'days').toLowerCase(); if (un.startsWith('sec')) return Math.trunc(diffMs / 1000); if (un.startsWith('min')) return Math.trunc(diffMs / 60000); if (un.startsWith('hour') || un.startsWith('hor')) return Math.trunc(diffMs / 3600000); return Math.trunc(diffMs / 86400000); });
            reg('date.compare', ([a, b]) => { const ta = paraDateLocal(a).getTime(), tb = paraDateLocal(b).getTime(); return ta < tb ? -1 : (ta > tb ? 1 : 0); });
            reg('date.offset', ([base, dias]) => { const d = paraDateLocal(base); d.setDate(d.getDate() + Math.trunc(Number(dias) || 0)); return formatarDataPadrao(d, 'DD/MM/YYYY'); });
            return true;
        }
        static destruir() { return true; }
    }

    return JusGovMarcaStdlibCryptoNativo;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'stdlib_crypto_nativo';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/stdlib-crypto-nativo.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
