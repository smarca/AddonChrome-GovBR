/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/stdlib-matriz-engine.js
- Hash: 3d9d0a3b6d066cc2d185a46bcfd3fa47
- Sign: ec87e65d547d66c328282ab83cc9c5e5203a84304d1674c48ac4148964977537
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/stdlib-matriz-engine.js
 * - Objeto Exportado: JusGovMarcaMatrizEngine (self.JusGovMarcaMatrizEngine)
 * - Responsabilidade: Motor Canônico de Matrizes Multidimensionais / Tuplas Extensíveis (CSP MV3-safe),
 *   com lookup, pivot, groupBy, CSV/Markdown table, proteção anti-prototype pollution e registro Stdlib.
 * - Referências: ENG-00 (<= 500 L), FEAT-163, ROOT-00, ROOT-22, ROOT-38, ADR-241.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaMatrizEngine = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* FEAT-163: Motor Canônico de Matrizes Multidimensionais / Tuplas Extensíveis (CSP MV3-safe) */
    const PROPS_PROIBIDAS_MATRIZ = new Set(['__proto__', 'prototype', 'constructor']);
    const _ehChaveSeguraMatriz = (k) => !PROPS_PROIBIDAS_MATRIZ.has(String(k));
    const _ehIndiceInteiro = (k) => (typeof k === 'number' ? (Number.isInteger(k) && k >= 0) : (typeof k === 'string' && /^\d+$/.test(k)));
    const _normalizarChave = (k) => (_ehIndiceInteiro(k) ? Number(k) : String(k ?? ''));
    const _ehContainerMatriz = (v) => v !== null && typeof v === 'object';

    const _clonarProfundoSeguro = (val, prof = 0, vistos = null) => {
        if (val === null || val === undefined || typeof val !== 'object') return val;
        if (val instanceof Date) return new Date(val.getTime());
        if (prof >= 24) return val;
        const sv = vistos || new WeakSet();
        if (sv.has(val)) return null;
        sv.add(val);
        try {
            if (Array.isArray(val)) return val.map((x) => _clonarProfundoSeguro(x, prof + 1, sv));
            const out = {};
            const ks = Object.keys(val);
            for (let i = 0; i < ks.length; i++) {
                const k = ks[i];
                if (_ehChaveSeguraMatriz(k)) out[k] = _clonarProfundoSeguro(val[k], prof + 1, sv);
            }
            return out;
        } finally { sv.delete(val); }
    };

    const _promoverArrayParaObjetoMisto = (arr) => {
        const obj = {};
        for (let i = 0; i < arr.length; i++) if (i in arr) obj[i] = arr[i];
        return obj;
    };
    const _criarContainerParaChave = (chave) => (_ehIndiceInteiro(chave) ? [] : {});
    const _aplicarOpCompostoMatriz = (cur, val, op) => {
        if (!op || op === '=') return val;
        if (op === '+=') return (typeof cur === 'string' || typeof val === 'string') ? (String(cur ?? '') + String(val ?? '')) : (Number(cur || 0) + Number(val || 0));
        if (op === '-=') return Number(cur || 0) - Number(val || 0);
        if (op === '&=') return String(cur ?? '') + String(val ?? '');
        if (op === '*=') return Number(cur || 0) * Number(val || 0);
        if (op === '/=') return Number(val) !== 0 ? (Number(cur || 0) / Number(val)) : 0;
        if (op === '%=') return Number(val) !== 0 ? (Number(cur || 0) % Number(val)) : 0;
        if (op === '^=' || op === '**=') return Math.pow(Number(cur || 0), Number(val || 0));
        if (op === '??=') return (cur !== null && cur !== undefined) ? cur : val;
        if (op === '||=') return cur ? cur : val;
        if (op === '&&=') return cur ? val : cur;
        return val;
    };
    const _resolverChaveEmContainer = (container, rawKey) => {
        if (Array.isArray(container) && typeof rawKey === 'number' && Number.isInteger(rawKey) && rawKey < 0) {
            const idxPos = container.length + rawKey;
            return idxPos >= 0 ? idxPos : 0;
        }
        return _normalizarChave(rawKey);
    };

    const _coletarFolhasComCoords = (no, prefixo = [], out = [], prof = 0) => {
        if (prof > 24 || no === null || no === undefined) return out;
        if (Array.isArray(no)) {
            for (let i = 0; i < no.length; i++) {
                if (!(i in no)) continue;
                const v = no[i], cp = prefixo.concat([i]);
                if (_ehContainerMatriz(v) && !(v instanceof Date)) _coletarFolhasComCoords(v, cp, out, prof + 1);
                else out.push({ coords: cp, valor: v });
            }
            return out;
        }
        if (typeof no === 'object' && !(no instanceof Date)) {
            const ks = Object.keys(no);
            for (let i = 0; i < ks.length; i++) {
                const k = ks[i];
                if (!_ehChaveSeguraMatriz(k)) continue;
                const v = no[k], cp = prefixo.concat([_ehIndiceInteiro(k) ? Number(k) : k]);
                if (_ehContainerMatriz(v) && !(v instanceof Date)) _coletarFolhasComCoords(v, cp, out, prof + 1);
                else out.push({ coords: cp, valor: v });
            }
            return out;
        }
        out.push({ coords: prefixo, valor: no });
        return out;
    };

    const _testarMatchValor = (val, criterio, opcoes = {}) => {
        if (typeof criterio === 'function') { try { return Boolean(criterio(val, opcoes.coords)); } catch (_) { return false; } }
        if (criterio instanceof RegExp) return criterio.test(String(val ?? ''));
        const modo = String((opcoes && opcoes.modo) || 'auto').toLowerCase();
        const ci = Boolean(opcoes && (opcoes.ci || opcoes.caseInsensitive || opcoes.ignorarCaixa));
        if (modo === 'regex') { try { return new RegExp(String(criterio || ''), ci ? 'i' : '').test(String(val ?? '')); } catch (_) { return false; } }
        if (modo === 'substring' || modo === 'contains' || modo === 'contem') {
            const a = String(val ?? ''), b = String(criterio ?? '');
            return ci ? a.toLowerCase().includes(b.toLowerCase()) : a.includes(b);
        }
        if (ci && typeof val === 'string' && typeof criterio === 'string') return val.toLowerCase() === criterio.toLowerCase();
        return val === criterio;
    };

    const _transformarRecursivo = (no, fn, prefixo = [], prof = 0) => {
        if (prof > 24 || no === null || no === undefined) return no;
        if (Array.isArray(no)) {
            return no.map((v, i) => (_ehContainerMatriz(v) && !(v instanceof Date)) ? _transformarRecursivo(v, fn, prefixo.concat([i]), prof + 1) : fn(v, prefixo.concat([i])));
        }
        if (typeof no === 'object' && !(no instanceof Date)) {
            const out = {}, ks = Object.keys(no);
            for (let i = 0; i < ks.length; i++) {
                const k = ks[i];
                if (!_ehChaveSeguraMatriz(k)) continue;
                const v = no[k], cp = prefixo.concat([_ehIndiceInteiro(k) ? Number(k) : k]);
                out[k] = (_ehContainerMatriz(v) && !(v instanceof Date)) ? _transformarRecursivo(v, fn, cp, prof + 1) : fn(v, cp);
            }
            return out;
        }
        return fn(no, prefixo);
    };

    const MatrizEngine = Object.freeze({
        lerCaminho(raiz, coordsRaw) {
            const coords = Array.isArray(coordsRaw) ? coordsRaw : [coordsRaw];
            let cur = raiz;
            for (let i = 0; i < coords.length; i++) {
                if (cur === null || cur === undefined) return undefined;
                const c = coords[i];
                if (Array.isArray(c)) {
                    if (typeof cur === 'object') return c.map((idx) => (_ehChaveSeguraMatriz(idx) ? cur[idx] : undefined));
                    return undefined;
                }
                if (!_ehChaveSeguraMatriz(c)) return undefined;
                const kLer = (Array.isArray(cur) && typeof c === 'number' && Number.isInteger(c) && c < 0) ? (cur.length + c) : c;
                cur = cur[kLer];
            }
            return cur;
        },
        definirCaminho(raizEntrada, coordsRaw, valorNovo, operador = '=') {
            const coords = Array.isArray(coordsRaw) ? coordsRaw : [coordsRaw];
            if (!coords.length) return { raiz: valorNovo, valorAnterior: raizEntrada, valorFinal: valorNovo };
            for (let i = 0; i < coords.length; i++) {
                if (!_ehChaveSeguraMatriz(coords[i])) throw Object.assign(new Error(`Escrita na chave restrita "${String(coords[i])}" bloqueada.`), { name: 'SecurityError', codigo: 'AST_PROP_PROIBIDA' });
            }
            let raiz = raizEntrada;
            const k0 = _resolverChaveEmContainer(raiz, coords[0]);
            if (!_ehContainerMatriz(raiz)) raiz = _criarContainerParaChave(k0);
            else if (Array.isArray(raiz) && typeof k0 === 'string') raiz = _promoverArrayParaObjetoMisto(raiz);

            let pai = null, chavePai = null, cur = raiz;
            for (let i = 0; i < coords.length - 1; i++) {
                const k = _resolverChaveEmContainer(cur, coords[i]);
                if (Array.isArray(cur) && typeof k === 'string') {
                    const prom = _promoverArrayParaObjetoMisto(cur);
                    if (pai === null) raiz = prom; else pai[chavePai] = prom;
                    cur = prom;
                }
                let prox = cur[k];
                const kProx = _resolverChaveEmContainer(prox, coords[i + 1]);
                if (!_ehContainerMatriz(prox)) { prox = _criarContainerParaChave(kProx); cur[k] = prox; }
                else if (Array.isArray(prox) && typeof kProx === 'string') { prox = _promoverArrayParaObjetoMisto(prox); cur[k] = prox; }
                pai = cur; chavePai = k; cur = prox;
            }
            const kUlt = _resolverChaveEmContainer(cur, coords[coords.length - 1]);
            if (Array.isArray(cur) && typeof kUlt === 'string') {
                const promU = _promoverArrayParaObjetoMisto(cur);
                if (pai === null) raiz = promU; else pai[chavePai] = promU;
                cur = promU;
            }
            const valorAnterior = cur[kUlt];
            const valorFinal = _aplicarOpCompostoMatriz(valorAnterior, valorNovo, operador);
            cur[kUlt] = valorFinal;
            return { raiz, valorAnterior, valorFinal };
        },
        has(raiz, coordsRaw) {
            const coords = Array.isArray(coordsRaw) ? coordsRaw : [coordsRaw];
            let cur = raiz;
            for (let i = 0; i < coords.length; i++) {
                if (!_ehContainerMatriz(cur)) return false;
                const k = coords[i];
                if (!_ehChaveSeguraMatriz(k) || !(k in cur)) return false;
                cur = cur[k];
            }
            return coords.length > 0;
        },
        remove(raiz, coordsRaw) {
            const coords = Array.isArray(coordsRaw) ? coordsRaw : [coordsRaw];
            if (!coords.length || !_ehContainerMatriz(raiz)) return false;
            let cur = raiz;
            for (let i = 0; i < coords.length - 1; i++) {
                const k = coords[i];
                if (!_ehChaveSeguraMatriz(k) || !_ehContainerMatriz(cur[k])) return false;
                cur = cur[k];
            }
            const kUlt = coords[coords.length - 1];
            if (!_ehChaveSeguraMatriz(kUlt) || !(kUlt in cur)) return false;
            if (Array.isArray(cur) && _ehIndiceInteiro(kUlt)) cur.splice(Number(kUlt), 1);
            else delete cur[kUlt];
            return true;
        },
        clear(raiz) {
            if (Array.isArray(raiz)) { raiz.length = 0; return raiz; }
            if (_ehContainerMatriz(raiz)) { Object.keys(raiz).forEach((k) => { delete raiz[k]; }); return raiz; }
            return [];
        },
        depth(raiz, prof = 0) {
            if (prof >= 24 || !_ehContainerMatriz(raiz) || raiz instanceof Date) return 0;
            const vals = Array.isArray(raiz) ? raiz : Object.values(raiz);
            if (!vals.length) return 1;
            let maxSub = 0;
            for (let i = 0; i < vals.length; i++) { const d = MatrizEngine.depth(vals[i], prof + 1); if (d > maxSub) maxSub = d; }
            return 1 + maxSub;
        },
        shape(raiz) {
            const dims = []; let cur = raiz, guard = 0;
            while (_ehContainerMatriz(cur) && !(cur instanceof Date) && guard++ < 24) {
                if (Array.isArray(cur)) { dims.push(cur.length); cur = cur.find((x) => x !== undefined); }
                else { const ks = Object.keys(cur); dims.push(ks.length); cur = ks.length > 0 ? cur[ks[0]] : undefined; }
            }
            return dims;
        },
        size(raiz) { return _coletarFolhasComCoords(raiz).length; },
        len(raiz) { return Array.isArray(raiz) ? raiz.length : (_ehContainerMatriz(raiz) ? Object.keys(raiz).length : 0); },
        keys(raiz) { return Array.isArray(raiz) ? raiz.map((_, i) => i) : (_ehContainerMatriz(raiz) ? Object.keys(raiz) : []); },
        values(raiz) { return _coletarFolhasComCoords(raiz).map((e) => e.valor); },
        entries(raiz) { return _coletarFolhasComCoords(raiz).map((e) => [e.coords, e.valor]); },
        slice(raiz, inicio = 0, fim = undefined) {
            if (Array.isArray(raiz)) return raiz.slice(inicio, fim);
            if (_ehContainerMatriz(raiz)) { const out = {}; Object.keys(raiz).slice(inicio, fim).forEach((k) => { out[k] = raiz[k]; }); return out; }
            return [];
        },
        row(raiz, idx) {
            if (!_ehContainerMatriz(raiz) || !_ehChaveSeguraMatriz(idx)) return [];
            const r = raiz[idx];
            return Array.isArray(r) ? r.slice() : (_ehContainerMatriz(r) ? Object.assign({}, r) : (r !== undefined ? [r] : []));
        },
        col(raiz, colIdx) {
            if (!_ehContainerMatriz(raiz) || !_ehChaveSeguraMatriz(colIdx)) return [];
            return (Array.isArray(raiz) ? raiz : Object.values(raiz)).map((r) => (_ehContainerMatriz(r) ? r[colIdx] : undefined));
        },
        sub(raiz, rIni = 0, rFim = undefined, cIni = 0, cFim = undefined) {
            return Array.isArray(raiz) ? raiz.slice(rIni, rFim).map((r) => (Array.isArray(r) ? r.slice(cIni, cFim) : r)) : [];
        },
        clone(raiz) { return _clonarProfundoSeguro(raiz); },
        flatten(raiz, profundidade = Infinity) { return Array.isArray(raiz) ? raiz.flat(profundidade === undefined ? Infinity : profundidade) : _coletarFolhasComCoords(raiz).map((e) => e.valor); },
        reshape(raiz, ...dimsRaw) {
            const dims = (dimsRaw.length === 1 && Array.isArray(dimsRaw[0])) ? dimsRaw[0] : dimsRaw;
            const flat = MatrizEngine.flatten(raiz);
            const construir = (arr, dList) => {
                if (!dList.length) return arr;
                const d0 = Math.max(1, Math.trunc(Number(dList[0]) || 1));
                if (dList.length === 1) return arr.slice(0, d0);
                const subT = dList.slice(1).reduce((a, b) => a * Math.max(1, Math.trunc(Number(b) || 1)), 1);
                const out = [];
                for (let i = 0; i < d0; i++) out.push(construir(arr.slice(i * subT, (i + 1) * subT), dList.slice(1)));
                return out;
            };
            return construir(flat, dims);
        },
        transpose(raiz) {
            if (!Array.isArray(raiz) || !raiz.length) return [];
            const linhas = raiz.map((r) => (Array.isArray(r) ? r : [r]));
            const maxC = linhas.reduce((m, r) => Math.max(m, r.length), 0);
            const out = [];
            for (let c = 0; c < maxC; c++) out.push(linhas.map((r) => r[c]));
            return out;
        },
        merge(a, b) {
            if (Array.isArray(a) && Array.isArray(b)) return _clonarProfundoSeguro(a).concat(_clonarProfundoSeguro(b));
            const out = _ehContainerMatriz(a) ? (Array.isArray(a) ? _promoverArrayParaObjetoMisto(a) : _clonarProfundoSeguro(a)) : {};
            if (_ehContainerMatriz(b)) {
                Object.keys(b).forEach((k) => {
                    if (!_ehChaveSeguraMatriz(k)) return;
                    out[k] = (_ehContainerMatriz(out[k]) && _ehContainerMatriz(b[k]) && !Array.isArray(out[k]) && !Array.isArray(b[k]))
                        ? MatrizEngine.merge(out[k], b[k]) : _clonarProfundoSeguro(b[k]);
                });
            }
            return out;
        },
        zip(a, b) {
            const la = Array.isArray(a) ? a : MatrizEngine.values(a), lb = Array.isArray(b) ? b : MatrizEngine.values(b);
            const out = []; for (let i = 0; i < Math.max(la.length, lb.length); i++) out.push([la[i], lb[i]]);
            return out;
        },
        append(raiz, valor) {
            if (Array.isArray(raiz)) { raiz.push(valor); return raiz; }
            if (_ehContainerMatriz(raiz)) { const m = Object.keys(raiz).filter(_ehIndiceInteiro).reduce((acc, k) => Math.max(acc, Number(k)), -1); raiz[m + 1] = valor; return raiz; }
            return [valor];
        },
        pop(raiz) {
            if (Array.isArray(raiz)) return raiz.pop();
            if (_ehContainerMatriz(raiz)) { const ks = Object.keys(raiz); if (!ks.length) return undefined; const u = ks[ks.length - 1], v = raiz[u]; delete raiz[u]; return v; }
            return undefined;
        },
        findAll(raiz, criterio, opcoes = {}) { return _coletarFolhasComCoords(raiz).filter((e) => _testarMatchValor(e.valor, criterio, Object.assign({ coords: e.coords }, opcoes))); },
        find(raiz, criterio, opcoes = {}) { const h = MatrizEngine.findAll(raiz, criterio, opcoes)[0]; return h ? h.valor : undefined; },
        findCoords(raiz, criterio, opcoes = {}) { const h = MatrizEngine.findAll(raiz, criterio, opcoes)[0]; return h ? h.coords : null; },
        indexOf(raiz, criterio, opcoes = {}) { const c = MatrizEngine.findCoords(raiz, criterio, opcoes); return !c ? -1 : (c.length === 1 ? c[0] : c); },
        contains(raiz, criterio, opcoes = {}) { return MatrizEngine.findAll(raiz, criterio, opcoes).length > 0; },
        lookup(raiz, chaveCol, valorAlvo, colRetorno = null, opcoes = {}) {
            const ach = (Array.isArray(raiz) ? raiz : Object.values(raiz || {})).find((r) => _ehContainerMatriz(r) && _testarMatchValor(r[chaveCol], valorAlvo, opcoes));
            return !ach ? undefined : (colRetorno !== null && colRetorno !== undefined ? ach[colRetorno] : ach);
        },
        filter(raiz, criterio, opcoes = {}) {
            if (Array.isArray(raiz)) {
                return raiz.filter((item, idx) => typeof criterio === 'function' ? Boolean(criterio(item, idx)) : ((_ehContainerMatriz(item) && opcoes && opcoes.campo !== undefined) ? _testarMatchValor(item[opcoes.campo], criterio, opcoes) : _testarMatchValor(item, criterio, opcoes)));
            }
            return MatrizEngine.findAll(raiz, criterio, opcoes);
        },
        where(raiz, campo, valorEsperado, opcoes = {}) { return (Array.isArray(raiz) ? raiz : Object.values(raiz || {})).filter((r) => _ehContainerMatriz(r) && _testarMatchValor(r[campo], valorEsperado, opcoes)); },
        select(raiz, camposRaw) {
            const campos = Array.isArray(camposRaw) ? camposRaw : [camposRaw];
            return (Array.isArray(raiz) ? raiz : Object.values(raiz || {})).map((r) => { const o = {}; if (_ehContainerMatriz(r)) campos.forEach((c) => { if (_ehChaveSeguraMatriz(c)) o[c] = r[c]; }); return o; });
        },
        replaceAll(raiz, busca, substituto, opcoes = {}) {
            return _transformarRecursivo(raiz, (v, coords) => {
                if (typeof v === 'string' && typeof busca === 'string' && opcoes && (opcoes.modo === 'substring' || opcoes.substring)) {
                    if (opcoes.ci || opcoes.caseInsensitive) return v.replace(new RegExp(busca.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), String(substituto ?? ''));
                    return v.split(busca).join(String(substituto ?? ''));
                }
                return _testarMatchValor(v, busca, Object.assign({ coords }, opcoes)) ? (typeof substituto === 'function' ? substituto(v, coords) : substituto) : v;
            });
        },
        replaceAt(raiz, coordsRaw, novoValor) { return MatrizEngine.definirCaminho(_clonarProfundoSeguro(raiz), coordsRaw, novoValor, '=').raiz; },
        fill(raiz, valor) { return _transformarRecursivo(raiz, () => valor); },
        map(raiz, fn) { return typeof fn === 'function' ? _transformarRecursivo(raiz, fn) : _clonarProfundoSeguro(raiz); },
        updateWhere(raiz, criterio, novoValor, opcoes = {}) { return MatrizEngine.replaceAll(raiz, criterio, novoValor, opcoes); },
        normalizeStrings(raiz, opcoes = {}) {
            return _transformarRecursivo(raiz, (v) => {
                if (typeof v !== 'string') return v;
                let s = opcoes.trim !== false ? v.trim() : v;
                if (opcoes.compact || opcoes.compactar) s = s.replace(/\s+/g, ' ');
                if (opcoes.semAcentos || opcoes.stripAccents) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                if (opcoes.lower || opcoes.minusculas) s = s.toLowerCase();
                if (opcoes.upper || opcoes.maiusculas) s = s.toUpperCase();
                return s;
            });
        },
        sort(raiz, ordem = 'asc') {
            const desc = String(ordem || 'asc').toLowerCase() === 'desc' ? -1 : 1;
            return (Array.isArray(raiz) ? raiz.slice() : MatrizEngine.values(raiz)).sort((a, b) => (typeof a === 'number' && typeof b === 'number') ? (a - b) * desc : String(a ?? '').localeCompare(String(b ?? ''), 'pt-BR', { numeric: true, sensitivity: 'base' }) * desc);
        },
        sortBy(raiz, campo, ordem = 'asc') {
            const desc = String(ordem || 'asc').toLowerCase() === 'desc' ? -1 : 1;
            return (Array.isArray(raiz) ? raiz.slice() : Object.values(raiz || {})).sort((a, b) => {
                const va = _ehContainerMatriz(a) ? a[campo] : a, vb = _ehContainerMatriz(b) ? b[campo] : b;
                return (typeof va === 'number' && typeof vb === 'number') ? (va - vb) * desc : String(va ?? '').localeCompare(String(vb ?? ''), 'pt-BR', { numeric: true, sensitivity: 'base' }) * desc;
            });
        },
        unique(raiz) {
            const vals = Array.isArray(raiz) ? raiz : MatrizEngine.values(raiz), vistos = new Set(), out = [];
            for (let i = 0; i < vals.length; i++) {
                const k = (typeof vals[i] === 'object' && vals[i] !== null) ? JSON.stringify(vals[i]) : `${typeof vals[i]}:${String(vals[i])}`;
                if (!vistos.has(k)) { vistos.add(k); out.push(vals[i]); }
            }
            return out;
        },
        groupBy(raiz, campo) {
            const grp = {};
            (Array.isArray(raiz) ? raiz : Object.values(raiz || {})).forEach((r) => {
                const k = String((_ehContainerMatriz(r) ? r[campo] : r) ?? '');
                if (_ehChaveSeguraMatriz(k)) (grp[k] = grp[k] || []).push(r);
            });
            return grp;
        },
        pivot(raiz, campoLinha, campoCol, campoValor = null, agg = 'count') {
            const tab = {};
            (Array.isArray(raiz) ? raiz : Object.values(raiz || {})).forEach((r) => {
                if (!_ehContainerMatriz(r)) return;
                const kr = String(r[campoLinha] ?? ''), kc = String(r[campoCol] ?? '');
                if (!_ehChaveSeguraMatriz(kr) || !_ehChaveSeguraMatriz(kc)) return;
                if (!tab[kr]) tab[kr] = {};
                const vNum = campoValor !== null ? (Number(r[campoValor]) || 0) : 1;
                if (agg === 'sum') tab[kr][kc] = (tab[kr][kc] || 0) + vNum;
                else if (agg === 'last') tab[kr][kc] = campoValor !== null ? r[campoValor] : r;
                else tab[kr][kc] = (tab[kr][kc] || 0) + 1;
            });
            return tab;
        },
        count(raiz) { return MatrizEngine.size(raiz); },
        countIf(raiz, criterio, opcoes = {}) { return MatrizEngine.findAll(raiz, criterio, opcoes).length; },
        sum(raiz) { return MatrizEngine.values(raiz).reduce((a, v) => a + (Number(v) || 0), 0); },
        avg(raiz) { const ns = MatrizEngine.values(raiz).map(Number).filter(Number.isFinite); return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0; },
        min(raiz) { const ns = MatrizEngine.values(raiz).map(Number).filter(Number.isFinite); return ns.length ? Math.min(...ns) : null; },
        max(raiz) { const ns = MatrizEngine.values(raiz).map(Number).filter(Number.isFinite); return ns.length ? Math.max(...ns) : null; },
        join(raiz, sep = ', ') { return MatrizEngine.values(raiz).map((x) => String(x ?? '')).join(String(sep)); },
        toCsv(raiz, sep = ';') {
            const esc = (v) => { const s = String(v ?? ''); return (s.includes(sep) || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s; };
            if (!Array.isArray(raiz) || !raiz.length) return '';
            if (_ehContainerMatriz(raiz[0]) && !Array.isArray(raiz[0])) {
                const cols = Array.from(new Set(raiz.flatMap((r) => (_ehContainerMatriz(r) ? Object.keys(r) : []))));
                return [cols.map(esc).join(sep)].concat(raiz.map((r) => cols.map((c) => esc(_ehContainerMatriz(r) ? r[c] : '')).join(sep))).join('\n');
            }
            return raiz.map((r) => (Array.isArray(r) ? r.map(esc).join(sep) : esc(r))).join('\n');
        },
        fromCsv(csvStr, sep = ';', comCabecalho = false) {
            const linhas = String(csvStr || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
            if (!linhas.length) return [];
            const parseLn = (ln) => {
                const cols = []; let cur = '', inQ = false;
                for (let i = 0; i < ln.length; i++) {
                    const c = ln[i];
                    if (inQ) { if (c === '"' && ln[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') inQ = false; else cur += c; }
                    else if (c === '"') inQ = true; else if (c === sep) { cols.push(cur); cur = ''; } else cur += c;
                }
                cols.push(cur); return cols;
            };
            const mat = linhas.map(parseLn);
            if (!comCabecalho) return mat;
            const hdr = mat[0];
            return mat.slice(1).map((r) => { const o = {}; hdr.forEach((h, i) => { if (_ehChaveSeguraMatriz(h)) o[h] = r[i] ?? ''; }); return o; });
        },
        toMarkdownTable(raiz) {
            if (!Array.isArray(raiz) || !raiz.length) return '';
            if (_ehContainerMatriz(raiz[0]) && !Array.isArray(raiz[0])) {
                const cols = Array.from(new Set(raiz.flatMap((r) => (_ehContainerMatriz(r) ? Object.keys(r) : []))));
                return ['| ' + cols.join(' | ') + ' |', '| ' + cols.map(() => '---').join(' | ') + ' |'].concat(raiz.map((r) => '| ' + cols.map((c) => String((_ehContainerMatriz(r) ? r[c] : '') ?? '').replace(/\|/g, '\\|')).join(' | ') + ' |')).join('\n');
            }
            const mat = raiz.map((r) => (Array.isArray(r) ? r : [r])), maxC = mat.reduce((m, r) => Math.max(m, r.length), 1);
            const padR = (r) => r.concat(new Array(Math.max(0, maxC - r.length)).fill(''));
            return ['| ' + padR(mat[0]).map((x) => String(x ?? '')).join(' | ') + ' |', '| ' + new Array(maxC).fill('---').join(' | ') + ' |'].concat(mat.slice(1).map((r) => '| ' + padR(r).map((x) => String(x ?? '').replace(/\|/g, '\\|')).join(' | ') + ' |')).join('\n');
        },
        fromMarkdownTable(mdStr, comCabecalho = true) {
            const semDiv = String(mdStr || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l.startsWith('|') && l.endsWith('|') && !/^\|[\s:|-]+\|$/.test(l));
            if (!semDiv.length) return [];
            const mat = semDiv.map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
            if (!comCabecalho) return mat;
            const hdr = mat[0];
            return mat.slice(1).map((r) => { const o = {}; hdr.forEach((h, i) => { if (_ehChaveSeguraMatriz(h)) o[h] = r[i] ?? ''; }); return o; });
        }
    });

    function registrarFuncoesMatriz(reg) {
        if (typeof reg !== 'function') return false;
        const regM = (nome, fn) => { reg('matrix.' + nome, fn); reg('matriz.' + nome, fn); };
        const coordsArg = (cs) => (cs.length === 1 && Array.isArray(cs[0]) ? cs[0] : cs);
        regM('get', ([m, ...cs]) => MatrizEngine.lerCaminho(m, coordsArg(cs)));
        regM('set', ([m, coords, val, op]) => MatrizEngine.definirCaminho(m, coords, val, op || '=').raiz);
        ['has', 'exists'].forEach((k) => regM(k, ([m, ...cs]) => MatrizEngine.has(m, coordsArg(cs))));
        ['delete', 'remove'].forEach((k) => regM(k, ([m, ...cs]) => MatrizEngine.remove(m, coordsArg(cs))));
        [['clear', 'clear'], ['dims', 'shape'], ['shape', 'shape'], ['size', 'size'], ['len', 'len'], ['depth', 'depth'], ['keys', 'keys'], ['values', 'values'], ['entries', 'entries'], ['clone', 'clone'], ['transpose', 'transpose'], ['pop', 'pop'], ['unique', 'unique'], ['distinct', 'unique'], ['count', 'count'], ['sum', 'sum'], ['avg', 'avg'], ['min', 'min'], ['max', 'max'], ['tomarkdowntable', 'toMarkdownTable']].forEach(([k, mt]) => regM(k, ([m]) => MatrizEngine[mt](m)));
        [['row', 'row'], ['col', 'col'], ['flatten', 'flatten'], ['merge', 'merge'], ['concat', 'merge'], ['zip', 'zip'], ['append', 'append'], ['push', 'append'], ['select', 'select'], ['fill', 'fill'], ['map', 'map'], ['transform', 'map'], ['normalizestrings', 'normalizeStrings'], ['sort', 'sort'], ['groupby', 'groupBy'], ['join', 'join'], ['tocsv', 'toCsv'], ['frommarkdowntable', 'fromMarkdownTable']].forEach(([k, mt]) => regM(k, ([a, b]) => MatrizEngine[mt](a, b)));
        [['slice', 'slice'], ['find', 'find'], ['findall', 'findAll'], ['findcoords', 'findCoords'], ['indexof', 'indexOf'], ['contains', 'contains'], ['filter', 'filter'], ['replaceat', 'replaceAt'], ['sortby', 'sortBy'], ['countif', 'countIf'], ['fromcsv', 'fromCsv']].forEach(([k, mt]) => regM(k, ([a, b, c]) => MatrizEngine[mt](a, b, c)));
        regM('sub', ([m, r0, r1, c0, c1]) => MatrizEngine.sub(m, r0, r1, c0, c1));
        regM('reshape', ([m, ...ds]) => MatrizEngine.reshape(m, ...ds));
        regM('lookup', ([m, k, v, r, o]) => MatrizEngine.lookup(m, k, v, r, o));
        regM('match', ([m, pat, o]) => MatrizEngine.findAll(m, pat, Object.assign({ modo: 'regex' }, o || {})));
        regM('where', ([m, campo, val, o]) => MatrizEngine.where(m, campo, val, o));
        regM('replace', ([m, de, para, o]) => MatrizEngine.replaceAll(m, de, para, Object.assign({ modo: 'substring' }, o || {})));
        regM('replaceall', ([m, de, para, o]) => MatrizEngine.replaceAll(m, de, para, o));
        regM('updatewhere', ([m, c, v, o]) => MatrizEngine.updateWhere(m, c, v, o));
        regM('pivot', ([m, l, c, v, a]) => MatrizEngine.pivot(m, l, c, v, a));
        regM('tojson', ([m]) => JSON.stringify(m));
        regM('fromjson', ([s]) => { try { return JSON.parse(String(s || '[]')); } catch (_) { return []; } });
        return true;
    }

    return Object.freeze(Object.assign({ NULL_OBJECT: Object.freeze({ registrarFuncoes: () => false, destruir: () => true }), registrarFuncoes: registrarFuncoesMatriz, destruir: () => true }, MatrizEngine));
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'stdlib_matriz_engine';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/stdlib-matriz-engine.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
