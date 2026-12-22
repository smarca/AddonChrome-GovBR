/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação Web (IntelliSense Orientado a Esquema, Tab-Stops, Signature Help & Wizard 90 Cats)
- Origem: src/mod-automate/automate-studio-intellisense.js
- Hash: ffaefe1d4b2cb1690c42ddc365967445
- Sign: 754b58e5a590e3a2af5e73667f1914d7d175fc4fd24f9b7ac1d407a9c797aeb0
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-studio-intellisense.js
 * - Classe Exportada: JusGovAutomateStudioIntellisense (window.JusGovAutomateStudioIntellisense)
 * - Responsabilidade: Fornecer autocompletar orientado a esquema (`catalogo-funcoes-pipe.json`),
 *   filtragem por tipo do fluxo (`Type-Narrowing`), navegação de argumentos via `Tab-Stops`
 *   nativos (`setSelectionRange`) sem máscara rígida, `Signature Help` sempre em `pt_BR`,
 *   validação estrita em tempo real (aridade, enum, tipo, delimitadores) e Wizard dinâmico
 *   das 90 categorias / 592 funções.
 * - Referências: ROOT-00 (CWS MV3), ROOT-22 (NULL_OBJECT), ADR-114, ADR-115, UX-101.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovAutomateStudioIntellisense = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const CORES_MACRO = Object.freeze({
        A: '#38bdf8', B: '#a78bfa', C: '#34d399', D: '#fbbf24', E: '#f472b6', F: '#fb923c',
        G: '#2dd4bf', H: '#60a5fa', I: '#94a3b8', J: '#facc15', K: '#c084fc', L: '#f87171'
    });

    let _catalogoCache = null;
    let _promessaCarga = null;
    let _indiceFuncoes = [];
    let _mapaPorId = new Map();

    function corDoMacro(macroGrupo) {
        const letra = String(macroGrupo || 'A').trim().charAt(0).toUpperCase();
        return CORES_MACRO[letra] || '#38bdf8';
    }

    function criarEl(tag, styles = {}, texto = '') {
        const el = document.createElement(tag);
        Object.assign(el.style, styles);
        if (texto !== '') el.textContent = texto;
        return el;
    }

    /* ADR-117: Leitura dinâmica das permissões do manifest.json (desabilita/reabilita funções automaticamente) */
    const PERMISSOES_FALLBACK_MANIFEST = Object.freeze(["alarms", "browsingData", "clipboardWrite", "contextMenus", "cookies", "downloads", "idle", "offscreen", "scripting", "sidePanel", "storage", "tabGroups", "tabs", "webNavigation", "webRequest"]);
    let _cacheCapsManifest = null;

    function obterCapacidadesManifest() {
        if (_cacheCapsManifest) return _cacheCapsManifest;
        const caps = new Set();
        try {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
                const mf = chrome.runtime.getManifest() || {};
                (Array.isArray(mf.permissions) ? mf.permissions : []).forEach((p) => caps.add(String(p)));
                (Array.isArray(mf.optional_permissions) ? mf.optional_permissions : []).forEach((p) => caps.add(String(p)));
                if (mf.omnibox && mf.omnibox.keyword) caps.add('omnibox');
                _cacheCapsManifest = caps;
                return caps;
            }
        } catch (_) { }
        PERMISSOES_FALLBACK_MANIFEST.forEach((p) => caps.add(p));
        _cacheCapsManifest = caps;
        return caps;
    }

    function verificarPermissaoFuncaoManifest(fnReg) {
        if (!fnReg) return { habilitada: true, faltantes: [] };
        const req = Array.isArray(fnReg.permissaoChrome) ? fnReg.permissaoChrome : [];
        if (req.length === 0) return { habilitada: true, faltantes: [] };
        const caps = obterCapacidadesManifest();
        const faltantes = req.filter((p) => !caps.has(p));
        return { habilitada: faltantes.length === 0, faltantes };
    }

    function indexarCatalogo(dados) {
        _catalogoCache = dados;
        _indiceFuncoes = [];
        _mapaPorId = new Map();
        const cats = (dados && Array.isArray(dados.categorias)) ? dados.categorias : [];
        cats.forEach((c) => {
            const cor = corDoMacro(c.macroGrupo);
            (c.itens || []).forEach((it) => {
                const reg = {
                    catNum: c.numero,
                    catTitulo: c.titulo,
                    macroGrupo: c.macroGrupo,
                    cor,
                    en: it.en,
                    pt: it.pt,
                    enId: String(it.enId || '').trim(),
                    ptId: String(it.ptId || '').trim(),
                    inType: it.in || 'any',
                    outType: it.out || 'any',
                    args: Array.isArray(it.args) ? it.args : [],
                    minArgs: typeof it.minArgs === 'number' ? it.minArgs : 0,
                    maxArgs: it.maxArgs === null ? null : (typeof it.maxArgs === 'number' ? it.maxArgs : (Array.isArray(it.args) ? it.args.length : 0)),
                    descricaoRapida: it.descricaoRapida || it.descricao || '',
                    descricao: it.descricao || '',
                    exemplo: it.exemplo || '',
                    status: it.status || '✅ Implementado',
                    permissaoChrome: Array.isArray(it.permissaoChrome) ? it.permissaoChrome.slice() : [],
                    motivoStatus: it.motivoStatus || '',
                    contratoTipo: it.contratoTipo || c.contratoTipo || '',
                    pertenceLinguagemBase: (it.pertenceLinguagemBase !== false && c.pertenceLinguagemBase !== false),
                    disponivelNoStudio: (it.disponivelNoStudio !== false && c.disponivelNoStudio !== false)
                };
                _indiceFuncoes.push(reg);
                if (reg.enId) _mapaPorId.set(reg.enId.toLowerCase(), reg);
                if (reg.ptId) _mapaPorId.set(reg.ptId.toLowerCase(), reg);
            });
        });
        /* Registra mapa global de contratoTipo para PipeEngine (ROOT-28) */
        const mapaContrato = (root.__JUSGOV_PIPE_CONTRATO_MAP__ && typeof root.__JUSGOV_PIPE_CONTRATO_MAP__ === 'object') ? root.__JUSGOV_PIPE_CONTRATO_MAP__ : (root.__JUSGOV_PIPE_CONTRATO_MAP__ = Object.create(null));
        _indiceFuncoes.forEach((r) => { if (r.contratoTipo) { if (r.enId) mapaContrato[r.enId.toLowerCase()] = r.contratoTipo; if (r.ptId) mapaContrato[r.ptId.toLowerCase()] = r.contratoTipo; } });
        /* Registra também dicionário completo no PipeEngine se carregado */
        const PipeSync = (root && root.JusGovMarcaPipeEngine) || null;
        if (PipeSync && typeof PipeSync.registrarDicionarioCatalogo === 'function') {
            PipeSync.registrarDicionarioCatalogo(_indiceFuncoes);
        }
        return dados;
    }

    async function carregarCatalogoSSOT() {
        if (_catalogoCache) return _catalogoCache;
        if (_promessaCarga) return await _promessaCarga;
        _promessaCarga = (async () => {
            try {
                const urlJson = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
                    ? chrome.runtime.getURL('src/mod-automate/compiler/catalogo-funcoes-pipe.json')
                    : 'compiler/catalogo-funcoes-pipe.json';
                const resp = await fetch(urlJson, { cache: 'no-store' });
                if (resp && resp.ok) {
                    const txt = await resp.text();
                    const limpo = txt.replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim();
                    return indexarCatalogo(JSON.parse(limpo));
                }
            } catch (_) { }
            /* Fallback seguro via IPC OBTER_JSON_ESTATICO */
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    const rIpc = await new Promise((res) => {
                        ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'OBTER_JSON_ESTATICO', arquivo: 'catalogo-funcoes-pipe.json' }, (r) => {
                            if (chrome.runtime) void chrome.runtime.lastError;
                            res(r);
                        });
                    });
                    if (rIpc && rIpc.dados) return indexarCatalogo(rIpc.dados);
                }
            } catch (_) { }
            return indexarCatalogo({ categorias: [] });
        })();
        try { return await _promessaCarga; } finally { _promessaCarga = null; }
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
                out.push(buf.trim()); buf = ''; continue;
            }
            buf += c;
        }
        out.push(buf.trim());
        return out;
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

    function buscarFuncao(nomeRaw) {
        const k = String(nomeRaw || '').trim().toLowerCase();
        if (!k) return null;
        if (_mapaPorId.has(k)) return _mapaPorId.get(k);
        const PipeSync = (root && root.JusGovMarcaPipeEngine) || null;
        if (PipeSync && typeof PipeSync.normalizarNomeEn === 'function') {
            const en = PipeSync.normalizarNomeEn(k);
            if (_mapaPorId.has(en)) return _mapaPorId.get(en);
        }
        return null;
    }

    function formatarNomeIdioma(fnReg, idioma) {
        return String(idioma || 'pt_BR').toLowerCase().startsWith('en') ? (fnReg.enId || fnReg.ptId) : (fnReg.ptId || fnReg.enId);
    }

    function formatarAssinatura(fnReg, idioma) {
        const nm = formatarNomeIdioma(fnReg, idioma);
        if (!fnReg.args || fnReg.args.length === 0) return nm;
        const isPt = !String(idioma || 'pt_BR').toLowerCase().startsWith('en');
        const ps = fnReg.args.map((a) => `${isPt ? (a.nomePt || a.nome) : a.nome}${a.obrigatorio ? '' : '?'}${a.variadico ? '...' : ''}`);
        return `${nm}(${ps.join(', ')})`;
    }

    /**
     * Analisa a chamada de função imediatamente sob o cursor para Signature Help e sugestões de argumento.
     */
    function analisarContextoCursor(texto, posCursor) {
        const antes = texto.slice(0, posCursor);
        const pilha = [];
        let q = null, esc = false;
        for (let i = 0; i < antes.length; i++) {
            const c = antes[i];
            if (q) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === q) q = null; continue; }
            if (c === '"' || c === "'" || c === '`') { q = c; continue; }
            if (c === '(') {
                const trec = antes.slice(0, i);
                const mFn = trec.match(/([+-]?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)\s*$/);
                pilha.push({ fnNome: mFn ? mFn[1] : '', argIdx: 0, openPos: i, argStartPos: i + 1 });
            } else if (c === ',' && pilha.length > 0) {
                const top = pilha[pilha.length - 1];
                top.argIdx++;
                top.argStartPos = i + 1;
            } else if (c === ')' && pilha.length > 0) {
                pilha.pop();
            }
        }
        /* ADR-229 / ADR-230: Detecta acesso hierárquico por ponto (<alvo>.<membroParcial>) inclusive dentro de chamadas Marca (`STATUS(text.`, `IF (@_Obj.`) */
        const mMem = !q ? antes.match(/((?:\$\$_?|\$__?|&_?|@@_?|@_?|##_?|#_?|%_?)?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_-]*)\.([A-Za-zÀ-ÿ0-9_-]*)$/) : null;
        if (mMem) {
            const alvoMem = mMem[1], filtroMem = mMem[2] || '';
            return { modo: 'membro', alvo: alvoMem, termo: filtroMem, tokenIni: posCursor - filtroMem.length, alvoIni: posCursor - mMem[0].length, emAspas: false };
        }
        const chamadaAtiva = pilha.length > 0 ? pilha[pilha.length - 1] : null;
        if (chamadaAtiva && chamadaAtiva.fnNome) {
            const fnReg = buscarFuncao(chamadaAtiva.fnNome);
            if (fnReg) {
                const argTexto = antes.slice(chamadaAtiva.argStartPos).trim();
                return { modo: 'arg', fnReg, fnNome: chamadaAtiva.fnNome, argIdx: chamadaAtiva.argIdx, argTexto, argStartPos: chamadaAtiva.argStartPos, emAspas: Boolean(q) };
            }
        }
        /* Fora de parênteses: extrai o token parcial sendo digitado no estágio atual */
        const mTok = antes.match(/(?:^|[|\n>\s,;=(])([+-]?(?:\/\/|#|REM\b|[A-Za-zÀ-ÿ_$@&%][A-Za-zÀ-ÿ0-9_$.#-]*))$/i);
        const termo = mTok ? mTok[1] : '';
        const tokenIni = mTok ? (posCursor - termo.length) : posCursor;
        return { modo: 'fn', termo, tokenIni, emAspas: Boolean(q) };
    }

    /**
     * Type-Narrowing: infere o tipo de dado corrente na cadeia de pipes até `posCursor`.
     */
    function inferirTipoFluxoAteCursor(texto, posCursor, tipoInicial = 'string') {
        const antes = texto.slice(0, posCursor);
        const linhas = antes.split(/\r?\n/);
        const linhaAtual = linhas[linhas.length - 1] || '';
        const estagios = dividirPipeTopo(linhaAtual);
        let tipo = tipoInicial || 'string';
        /* Avalia todos os estágios concluídos ANTES do último (que está sendo digitado) */
        for (let i = 0; i < estagios.length - 1; i++) {
            const st = estagios[i].replace(/\s*->\s*(?:\$\$_?|\$__?|\$_?)[A-Za-z0-9_]+$/, '').trim();
            if (!st) continue;
            if (i === 0) {
                if (/^["']/.test(st)) { tipo = 'string'; continue; }
                if (/^-?\d+(?:\.\d+)?$/.test(st)) { tipo = 'number'; continue; }
                if (st.startsWith('[')) { tipo = 'array'; continue; }
                if (st.startsWith('{')) { tipo = 'object'; continue; }
                if (st.startsWith('@')) { tipo = 'element'; continue; }
            }
            if (/^(?:>=|<=|!=|=|>|<)/.test(st)) { tipo = 'boolean'; continue; }
            if (/^[+\-*/%]\s*\d/.test(st)) { tipo = 'number'; continue; }
            const mFn = st.match(/^([+-]?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)/);
            if (mFn) {
                const reg = buscarFuncao(mFn[1]);
                if (reg && reg.outType && reg.outType !== 'any') tipo = reg.outType;
            }
        }
        return tipo;
    }

    /**
     * Validação estrita em tempo real sem travamento da digitação.
     * Retorna `{ ok, erros: string[], avisos: string[], tipoFinal: string }`.
     */
    function validarExpressaoEstrita(textoRaw, tipoInicial = 'string') {
        const texto = String(textoRaw || '').trim();
        if (!texto) return { ok: true, erros: [], avisos: [], tipoFinal: tipoInicial };
        const erros = [], avisos = [];

        /* 1) Delimitadores e aspas balanceados */
        const st = []; let q = null, esc = false;
        const pares = { ')': '(', ']': '[', '}': '{' };
        for (let i = 0; i < texto.length; i++) {
            const c = texto[i];
            if (q) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === q) q = null; continue; }
            if (c === '"' || c === "'" || c === '`') { q = c; continue; }
            if (c === '(' || c === '[' || c === '{') st.push(c);
            else if (c === ')' || c === ']' || c === '}') {
                if (!st.length || st[st.length - 1] !== pares[c]) { erros.push(`Delimitador "${c}" sem abertura correspondente.`); break; }
                st.pop();
            }
        }
        if (q) erros.push(`Aspas ${q} não fechadas.`);
        if (st.length > 0) erros.push(`Delimitador "${st[st.length - 1]}" não fechado.`);
        if (erros.length > 0) return { ok: false, erros, avisos, tipoFinal: tipoInicial };

        /* 2) Validação estágio por estágio (existência, aridade, enum, tipo literal e fluxo) */
        const estagios = dividirPipeTopo(texto.replace(/\|>/g, '|'));
        let tipoAtual = tipoInicial || 'any';

        for (let i = 0; i < estagios.length; i++) {
            const bruto = estagios[i].trim();
            if (!bruto) { erros.push(`Estágio vazio próximo ao pipe #${i + 1}.`); continue; }
            const semBind = bruto.replace(/\s*->\s*(?:\$\$_?|\$__?|\$_?)[A-Za-zÀ-ÿ0-9_]+$/, '').trim();
            if (!semBind) continue;

            if (i === 0 && (/^["'\[\{]/.test(semBind) || /^-?\d+(?:\.\d+)?$/.test(semBind) || /^[$@&]/.test(semBind))) {
                if (/^["']/.test(semBind)) tipoAtual = 'string';
                else if (/^-?\d/.test(semBind)) tipoAtual = 'number';
                else if (semBind.startsWith('[')) tipoAtual = 'array';
                else if (semBind.startsWith('{')) tipoAtual = 'object';
                else if (semBind.startsWith('@')) tipoAtual = 'element';
                continue;
            }
            if (/^(?:>=|<=|!=|===|!==|<>|=|>|<)\s*.+/.test(semBind)) { tipoAtual = 'boolean'; continue; }
            if (/^[+\-*/%]\s*\S+/.test(semBind) && !/^[+-](?:dias|meses|anos|horas|minutos|dias_uteis)\b/i.test(semBind)) { tipoAtual = 'number'; continue; }

            const mFn = semBind.match(/^([+-]?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)(?:\s*\(([\s\S]*)\))?$/);
            if (!mFn) { erros.push(`Sintaxe inválida no estágio: "${semBind}"`); continue; }
            const nome = mFn[1];
            const argsRaw = mFn[2] !== undefined ? dividirArgsTopo(mFn[2]) : [];
            const reg = buscarFuncao(nome);
            if (!reg) {
                const PipeSync = (root && root.JusGovMarcaPipeEngine) || null;
                if (!PipeSync || !PipeSync.ehOperacaoSuportada(semBind)) {
                    erros.push(`Função desconhecida: "${nome}" (pressione Ctrl+Espaço para listar as 592 funções).`);
                }
                continue;
            }

            /* ADR-117: Bloqueio dinâmico se a função exigir permissão ausente no manifest.json */
            const permCheck = verificarPermissaoFuncaoManifest(reg);
            if (!permCheck.habilitada) {
                erros.push(`Função "${nome}" indisponível com as permissões atuais da extensão: requer "${permCheck.faltantes.join(', ')}".`);
                continue;
            }

            /* Checagem de aridade estrita */
            if (argsRaw.length < reg.minArgs) {
                erros.push(`"${nome}" exige pelo menos ${reg.minArgs} argumento(s); recebido(s): ${argsRaw.length}.`);
            } else if (reg.maxArgs !== null && argsRaw.length > reg.maxArgs) {
                erros.push(`"${nome}" aceita no máximo ${reg.maxArgs} argumento(s); recebido(s): ${argsRaw.length}.`);
            }

            /* Checagem estrita de enum e tipo literal por argumento */
            argsRaw.forEach((argTxt, idx) => {
                const specA = reg.args[idx];
                if (!specA) return;
                const limpo = argTxt.trim();
                if (/^[$@&]/.test(limpo) || limpo.includes('(') || limpo.includes('|')) return; /* variável ou expressão aninhada */
                if (specA.opcoes && specA.opcoes.length > 0) {
                    const desasp = limpo.replace(/^["']|["']$/g, '');
                    if (!specA.opcoes.includes(desasp)) {
                        erros.push(`Argumento "${specA.nomePt || specA.nome}" de "${nome}" aceita apenas: ${specA.opcoes.map((o) => '"' + o + '"').join(', ')}.`);
                    }
                } else if (specA.tipo === 'int' && !/^-?\d+$/.test(limpo) && limpo !== '"last"' && limpo !== "'last'") {
                    erros.push(`Argumento "${specA.nomePt || specA.nome}" de "${nome}" espera número inteiro.`);
                } else if (specA.tipo === 'number' && !/^-?\d+(?:[.,]\d+)?$/.test(limpo)) {
                    erros.push(`Argumento "${specA.nomePt || specA.nome}" de "${nome}" espera valor numérico.`);
                } else if (specA.tipo === 'boolean' && limpo !== 'true' && limpo !== 'false') {
                    erros.push(`Argumento "${specA.nomePt || specA.nome}" de "${nome}" espera true ou false.`);
                }
            });

            /* Avisos de compatibilidade de tipo e restrição MV3 */
            if (tipoAtual !== 'any' && reg.inType !== 'any' && reg.inType !== 'void' && tipoAtual !== reg.inType) {
                const compat = (tipoAtual === 'string' && (reg.inType === 'date' || reg.inType === 'number' || reg.inType === 'element'))
                    || (tipoAtual === 'date' && reg.inType === 'string')
                    || (tipoAtual === 'number' && reg.inType === 'string');
                if (!compat) {
                    avisos.push(`Tipo em fluxo é "${tipoAtual}", mas "${nome}" normalmente recebe "${reg.inType}".`);
                }
            }
            if (reg.status.startsWith('🚫')) {
                erros.push(`"${nome}" é restrita no Chrome MV3: ${reg.motivoStatus}`);
            } else if (reg.status.startsWith('⚠️')) {
                avisos.push(`"${nome}" (${reg.status}): ${reg.motivoStatus}`);
            }
            if (reg.outType && reg.outType !== 'any') tipoAtual = reg.outType;
        }

        return { ok: erros.length === 0, erros, avisos, tipoFinal: tipoAtual };
    }

    /**
     * Constrói um snippet com Tab-Stops (intervalos `[ini, fim]`) para uma função selecionada.
     */
    function construirSnippetComStops(fnReg, idioma) {
        const nome = formatarNomeIdioma(fnReg, idioma);
        const args = fnReg.args || [];
        if (args.length === 0) return { texto: nome, stops: [{ ini: nome.length, fim: nome.length, final: true }] };
        /* Inclui obrigatórios + até 1 opcional relevante se todos forem opcionais com padrão */
        const argsIncluir = args.filter((a, idx) => a.obrigatorio || (idx === 0 && a.padrao !== undefined));
        if (argsIncluir.length === 0) return { texto: `${nome}()`, stops: [{ ini: nome.length + 1, fim: nome.length + 1, arg: args[0] }, { ini: nome.length + 2, fim: nome.length + 2, final: true }] };
        let texto = nome + '(';
        const stops = [];
        argsIncluir.forEach((a, idx) => {
            if (idx > 0) texto += ', ';
            const ph = a.placeholder || '""';
            const ini = texto.length;
            texto += ph;
            const fim = texto.length;
            stops.push({ ini, fim, arg: a });
        });
        texto += ')';
        stops.push({ ini: texto.length, fim: texto.length, final: true });
        return { texto, stops };
    }

    /* ADR-229: Converte máscaras de uso com placeholders `${1:nome}` em texto + Tab-Stops navegáveis */
    function construirSnippetDeMascara(mascaraRaw) {
        const src = String(mascaraRaw || '');
        if (!src) return { texto: '', stops: [{ ini: 0, fim: 0, final: true }] };
        let texto = '';
        const stopsOrd = [];
        const rxPh = /\$\{(\d+)(?::([^}]*))?\}/g;
        let last = 0, m;
        while ((m = rxPh.exec(src)) !== null) {
            texto += src.slice(last, m.index);
            const ordem = Number(m[1]) || 1;
            const ph = m[2] !== undefined ? m[2] : '';
            const ini = texto.length;
            texto += ph;
            stopsOrd.push({ ordem, ini, fim: texto.length, arg: { nome: ph, nomePt: ph, tipo: 'any' } });
            last = m.index + m[0].length;
        }
        texto += src.slice(last);
        stopsOrd.sort((a, b) => a.ordem - b.ordem || a.ini - b.ini);
        const stops = stopsOrd.map(({ ini, fim, arg }) => ({ ini, fim, arg }));
        stops.push({ ini: texto.length, fim: texto.length, final: true });
        return { texto, stops };
    }

    /* ADR-229: Extrai hierarquia de classes (`CLASS Filha EXTENDS Pai`) declaradas no código do editor */
    function extrairClassesDoCodigo(codigoFonte) {
        const mapa = new Map();
        const txt = String(codigoFonte || '');
        const rxCls = /(?:^|\n)\s*CLASS\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+EXTENDS\s+([A-Za-z_][A-Za-z0-9_]*))?([\s\S]*?)(?=(?:\n\s*CLASS\s+|$))/gi;
        let m;
        while ((m = rxCls.exec(txt)) !== null) {
            const nm = m[1], pai = m[2] || '', corpo = m[3] || '';
            const attrs = new Set(), methods = [];
            const rxAttr = /this\.([A-Za-z_][A-Za-z0-9_]*)\s*=/g;
            let ma;
            while ((ma = rxAttr.exec(corpo)) !== null) attrs.add(ma[1]);
            const rxMet = /(?:^|\n)\s*(?:(STATIC|ASYNC|GET|SET)\s+)*(?:FUNCTION\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/gi;
            let mm;
            while ((mm = rxMet.exec(corpo)) !== null) {
                const mod = String(mm[1] || '').toLowerCase(), nmM = mm[2], ps = String(mm[3] || '').trim();
                if (/^(?:if|for|while|until|switch|match|catch|retry|parallel|with|return)$/i.test(nmM)) continue;
                const pLista = ps ? ps.split(',').map((x) => x.trim().split(/[:=]/)[0].trim()).filter(Boolean) : [];
                const phs = pLista.map((p, idx) => '${' + (idx + 1) + ':' + p + '}').join(', ');
                methods.push({
                    nome: nmM,
                    kind: mod === 'get' ? 'getter' : (mod === 'set' ? 'setter' : 'funcao'),
                    estatico: mod === 'static',
                    assinatura: mod === 'get' ? nmM : `${nmM}(${pLista.join(', ')})`,
                    mascara: mod === 'get' ? nmM : (mod === 'set' ? `${nmM} = \${1:valor}` : `${nmM}(${phs})`)
                });
            }
            mapa.set(nm.toLowerCase(), { nome: nm, pai, attrs: Array.from(attrs), methods });
        }
        return mapa;
    }

    /* ADR-229: Lista atributos e funções de um objeto, de seus PAIS (herança/subtela pai) e de seus FILHOS com máscaras de uso obrigatórias */
    function listarMembrosHierarquicos(alvoRaw, ctxStudio = null, codigoFonte = '') {
        const alvo = String(alvoRaw || '').trim().replace(/\.$/, '');
        if (!alvo) return { alvo: '', tipo: '', itens: [] };
        const Std = (root && root.JusGovMarcaStdlibCryptoAmbiente) || null;
        const itens = [];
        const addItem = (origem, grupoRotulo, tipoMembro, nome, assinatura, mascara, retorno, resumo, detalhe = '', exemplo = '') => {
            itens.push({
                origem,
                grupoRotulo,
                tipoMembro,
                nome,
                assinatura: assinatura || nome,
                mascara: mascara || assinatura || nome,
                retorno: retorno || 'any',
                resumo: resumo || `${tipoMembro} de ${alvo}`,
                detalhe: detalhe || resumo || '',
                exemplo: exemplo || `${alvo}.${String(mascara || nome).replace(/\$\{\d+:([^}]*)\}/g, '$1')}`
            });
        };

        if (alvo.startsWith('@')) {
            const uidObj = alvo.replace(/^@_?/, '');
            const inspDom = (Std && typeof Std.inspecionarObjeto === 'function') ? Std.inspecionarObjeto('@_objeto') : { attrs: ['exists', 'visible', 'text', 'value', 'count'], methods: ['click', 'smartClick', 'fill', 'read', 'wait', 'parent', 'children', 'inspect'] };
            inspDom.attrs.forEach((a) => addItem('self', '🔹 Próprio (Atributos)', 'atributo', a, `${alvo}.${a}`, a, a === 'exists' || a === 'visible' || a === 'checked' || a === 'disabled' ? 'boolean' : (a === 'count' ? 'number' : 'string'), `Atributo nativo "${a}" do objeto DOM ${alvo}`));
            inspDom.methods.forEach((m) => {
                const mascM = m === 'fill' || m === 'smartFill' ? `${m}(\${1:$_Valor})`
                    : (m === 'wait' || m === 'waitGone' ? `${m}(\${1:5s})`
                    : (m === 'hasClass' || m === 'notHasClass' ? `${m}("\${1:classe}")`
                    : (m === 'hasId' || m === 'notHasId' ? `${m}("\${1:id}")`
                    : (m === 'hasAttr' || m === 'notHasAttr' ? `${m}("\${1:atributo}", "\${2:valor}")`
                    : (['hasText', 'notHasText', 'has', 'notHas', 'contains', 'notContains'].includes(m) ? `${m}("\${1:trecho}")`
                    : `${m}()`)))));
                addItem('self', '🔹 Próprio (Funções)', 'funcao', m, `${alvo}.${m}()`, mascM, m === 'read' ? 'string' : 'boolean', `Função nativa "${m}" sobre ${alvo}`);
            });
            if (ctxStudio && typeof ctxStudio === 'object') {
                const repo = ctxStudio.repositorioObjetos || ctxStudio.objetos || {};
                const defObj = repo[uidObj] || Object.values(repo).find((o) => o && String(o.id || '').toLowerCase() === uidObj.toLowerCase()) || null;
                if (defObj && defObj.subtelaId) {
                    const subs = Array.isArray(ctxStudio.subtelas) ? ctxStudio.subtelas : [];
                    let curSub = subs.find((s) => s && (s.id === defObj.subtelaId || s.nome === defObj.subtelaId));
                    let nvP = 1;
                    while (curSub && nvP <= 5) {
                        addItem('parent', `⬆ Pai #${nvP}: #_${curSub.id || curSub.nome}`, 'pai', curSub.id || curSub.nome, `tab.verify(#_${curSub.id || curSub.nome}, ${alvo})`, `tab.verify(#_${curSub.id || curSub.nome}, ${alvo}, expected = \${1:$_Esperado})`, 'record', `Subtela ancestral (${curSub.tipo || 'janela'}): ${curSub.nome || curSub.id}`);
                        curSub = curSub.paiSubtelaId ? subs.find((s) => s && s.id === curSub.paiSubtelaId) : null;
                        nvP++;
                    }
                }
            }
            return { alvo, tipo: 'objeto_dom', itens };
        }

        if (alvo.startsWith('#') && !alvo.startsWith('##')) {
            const uidSub = alvo.replace(/^#_?/, '');
            const inspJan = (Std && typeof Std.inspecionarObjeto === 'function') ? Std.inspecionarObjeto('#_janela') : { attrs: ['url', 'title'], methods: ['verify', 'waitLoaded', 'focus', 'close'] };
            inspJan.attrs.forEach((a) => addItem('self', '🔹 Próprio (Atributos)', 'atributo', a, `${alvo}.${a}`, a, 'string', `Atributo "${a}" da subtela/guia ${alvo}`));
            inspJan.methods.forEach((m) => {
                const mascM = m === 'verify' ? `verify(\${1:@_Objeto}, expected = \${2:$_Valor}, waitMs = \${3:8s})` : (m === 'waitLoaded' ? `waitLoaded(\${1:10s})` : `${m}()`);
                addItem('self', '🔹 Próprio (Funções)', 'funcao', m, `tab.${m}(${alvo})`, mascM, 'record', `Operação de guia "${m}" sobre ${alvo}`);
            });
            if (ctxStudio && typeof ctxStudio === 'object') {
                const subs = Array.isArray(ctxStudio.subtelas) ? ctxStudio.subtelas : [];
                const atualSub = subs.find((s) => s && (s.id === uidSub || s.nome === uidSub));
                if (atualSub) {
                    let curP = atualSub.paiSubtelaId ? subs.find((s) => s && s.id === atualSub.paiSubtelaId) : null;
                    let nvS = 1;
                    while (curP && nvS <= 5) {
                        addItem('parent', `⬆ Pai #${nvS}: #_${curP.id}`, 'pai', curP.id, `#_${curP.id}`, `#_${curP.id}`, 'tabRef', `Subtela pai (${curP.tipo || 'janela'}): ${curP.nome || curP.id}`);
                        curP = curP.paiSubtelaId ? subs.find((s) => s && s.id === curP.paiSubtelaId) : null;
                        nvS++;
                    }
                    subs.filter((s) => s && s.paiSubtelaId === atualSub.id).forEach((sf) => {
                        addItem('child', '⬇ Filhos (Subtelas)', 'filho', `#_${sf.id}`, `#_${sf.id}`, `#_${sf.id}`, 'tabRef', `Subtela filha (${sf.tipo || 'iframe'}): ${sf.nome || sf.id}`);
                    });
                    const repo = ctxStudio.repositorioObjetos || ctxStudio.objetos || {};
                    Object.keys(repo).forEach((kO) => {
                        const ob = repo[kO];
                        if (ob && ob.subtelaId === atualSub.id) {
                            addItem('child', '⬇ Filhos (Objetos DOM)', 'filho', `@_${kO}`, `@_${kO}`, `@_${kO}`, 'object', `Objeto DOM filho em ${alvo}: ${ob.descricao || kO}`);
                        }
                    });
                    (Array.isArray(atualSub.estados) ? atualSub.estados : []).forEach((es) => {
                        if (es && es.id) addItem('child', '⬇ Filhos (Estados)', 'atributo', es.id, `${alvo}.${es.id}`, es.id, 'string', `Estado declarativo vinculado a $_${es.variavel || es.id}`);
                    });
                }
            }
            return { alvo, tipo: 'subtela', itens };
        }

        if (alvo.startsWith('##')) {
            const inspTab = (Std && typeof Std.inspecionarObjeto === 'function') ? Std.inspecionarObjeto('##_tabela') : { attrs: ['rows', 'cols', 'count'], methods: ['lookup', 'find', 'filter'] };
            inspTab.attrs.forEach((a) => addItem('self', '🔹 Próprio (Atributos)', 'atributo', a, `${alvo}.${a}`, a, 'any', `Atributo "${a}" da tabela ${alvo}`));
            inspTab.methods.forEach((m) => {
                const mascT = m === 'lookup' ? `lookup("\${1:Coluna}", \${2:$__chave}, operator = "\${3:contains}", map = "\${4:ColunaDestino}")` : `${m}(\${1:criterio})`;
                addItem('self', '🔹 Próprio (Funções)', 'funcao', m, `${alvo}.${m}(...)`, mascT, 'any', `Método "${m}" de consulta sobre ${alvo}`);
            });
            return { alvo, tipo: 'tabela', itens };
        }
        if (alvo.startsWith('@@')) {
            addItem('self', '🔹 Próprio (Funções)', 'funcao', 'form', `DIALOG form(${alvo}) -> $__Resp`, `DIALOG form(${alvo}) -> \${1:$__Resp}`, 'record', `Abre diálogo compacto ${alvo}`);
            const uidDlg = alvo.replace(/^@@_?/, '');
            const dlgDef = ctxStudio && ctxStudio.telasDialogo && ctxStudio.telasDialogo[uidDlg];
            if (dlgDef && Array.isArray(dlgDef.campos)) {
                dlgDef.campos.forEach((cp) => {
                    if (cp && cp.variavel) addItem('child', '⬇ Filhos (Campos)', 'atributo', cp.variavel, `${alvo}.${cp.variavel}`, cp.variavel, cp.tipo || 'string', `Campo do diálogo: ${cp.rotulo || cp.variavel}`);
                });
            }
            return { alvo, tipo: 'dialogo', itens };
        }

        const classesCod = extrairClassesDoCodigo(codigoFonte);
        const clsAlvo = classesCod.get(alvo.toLowerCase());
        if (clsAlvo) {
            clsAlvo.attrs.forEach((a) => addItem('self', `🔹 Próprio (${clsAlvo.nome})`, 'atributo', a, `${clsAlvo.nome}.${a}`, a, 'any', `Atributo próprio de ${clsAlvo.nome}`));
            clsAlvo.methods.forEach((m) => addItem('self', `🔹 Próprio (${clsAlvo.nome})`, m.kind, m.nome, `${clsAlvo.nome}.${m.assinatura}`, m.mascara, 'any', `${m.estatico ? 'Estático' : 'Método'} próprio de ${clsAlvo.nome}`));
            let paiNm = clsAlvo.pai, nvC = 1;
            while (paiNm && nvC <= 6) {
                const clsPai = classesCod.get(paiNm.toLowerCase());
                if (!clsPai) break;
                clsPai.attrs.forEach((a) => addItem('parent', `⬆ Pai #${nvC} (${clsPai.nome})`, 'atributo', a, `${clsPai.nome}.${a}`, a, 'any', `Atributo herdado da classe pai ${clsPai.nome}`));
                clsPai.methods.forEach((m) => addItem('parent', `⬆ Pai #${nvC} (${clsPai.nome})`, m.kind, m.nome, `${clsPai.nome}.${m.assinatura}`, m.mascara, 'any', `Função herdada da classe pai ${clsPai.nome}`));
                paiNm = clsPai.pai; nvC++;
            }
            classesCod.forEach((subC) => {
                if (subC.pai && subC.pai.toLowerCase() === clsAlvo.nome.toLowerCase()) {
                    addItem('child', `⬇ Filha (${subC.nome})`, 'filho', subC.nome, `new ${subC.nome}()`, `new ${subC.nome}(\${1:args})`, 'record', `Subclasse filha que herda de ${clsAlvo.nome}`);
                }
            });
            return { alvo: clsAlvo.nome, tipo: 'class', itens };
        }

        if (Std && typeof Std.inspecionarObjeto === 'function') {
            const inspD = Std.inspecionarObjeto(alvo);
            if (inspD && inspD.tipo === 'dominio') {
                inspD.attrs.forEach((a) => addItem('self', `🔹 ${alvo} (Atributos)`, 'atributo', a, `${alvo}.${a}`, a, 'any', `Atributo nativo de ${alvo}`));
                inspD.methods.forEach((m) => {
                    const mascFn = (alvo.toLowerCase() === 'obj' || alvo.toLowerCase() === 'reflect') && ['attrs', 'methods', 'members', 'inspect'].includes(m)
                        ? `${m}(\${1:$__alvo}, "\${2:all}")`
                        : `${m}(\${1:valor})`;
                    addItem('self', `🔹 ${alvo} (Funções)`, 'funcao', m, `${alvo}.${m}(...)`, mascFn, 'any', `Função nativa ${alvo}.${m}()`);
                });
                (inspD.parents || []).forEach((p) => {
                    (p.attrs || []).forEach((a) => addItem('parent', `⬆ Pai: ${p.nome}`, 'atributo', a, `${p.nome}.${a}`, a, 'any', `Atributo do domínio pai ${p.nome}`));
                    (p.methods || []).forEach((m) => addItem('parent', `⬆ Pai: ${p.nome}`, 'funcao', m, `${p.nome}.${m}(...)`, `${m}(\${1:args})`, 'any', `Função herdada do domínio pai ${p.nome}`));
                });
                (inspD.children || []).forEach((c) => {
                    addItem('child', `⬇ Filhos (${c.nome})`, 'filho', c.nome, `${c.nome}.*`, `${c.nome}.\${1:metodo}()`, 'object', `Subdomínio filho de ${alvo} (${(c.methods || []).length} funções)`);
                });
                return { alvo, tipo: 'dominio', itens };
            }
        }

        if (alvo.startsWith('$') || alvo.startsWith('&')) {
            [
                ['length', 'atributo', 'length', 'number', 'Tamanho de texto ou lista'],
                ['has', 'funcao', `${alvo}.has("\${1:termo}")`, 'boolean', 'Verifica se texto, lista ou objeto contém o termo/item/chave'],
                ['notHas', 'funcao', `${alvo}.notHas("\${1:termo}")`, 'boolean', 'Negação de .has(): retorna TRUE se NÃO contiver'],
                ['contains', 'funcao', `${alvo}.contains("\${1:termo}")`, 'boolean', 'Alias de .has() para substring ou item em lista'],
                ['notContains', 'funcao', `${alvo}.notContains("\${1:termo}")`, 'boolean', 'Retorna TRUE se NÃO contiver o termo ou item'],
                ['startsWith', 'funcao', `${alvo}.startsWith("\${1:prefixo}")`, 'boolean', 'Verifica se o texto inicia com o prefixo'],
                ['notStartsWith', 'funcao', `${alvo}.notStartsWith("\${1:prefixo}")`, 'boolean', 'Verifica se o texto NÃO inicia com o prefixo'],
                ['endsWith', 'funcao', `${alvo}.endsWith("\${1:sufixo}")`, 'boolean', 'Verifica se o texto termina com o sufixo'],
                ['notEndsWith', 'funcao', `${alvo}.notEndsWith("\${1:sufixo}")`, 'boolean', 'Verifica se o texto NÃO termina com o sufixo'],
                ['equals', 'funcao', `${alvo}.equals(\${1:$_Outro})`, 'boolean', 'Comparação exata de igualdade'],
                ['notEquals', 'funcao', `${alvo}.notEquals(\${1:$_Outro})`, 'boolean', 'Comparação exata de diferença'],
                ['equalsIgnoreCase', 'funcao', `${alvo}.equalsIgnoreCase("\${1:texto}")`, 'boolean', 'Igualdade textual ignorando maiúsculas/minúsculas'],
                ['notEqualsIgnoreCase', 'funcao', `${alvo}.notEqualsIgnoreCase("\${1:texto}")`, 'boolean', 'Diferença textual ignorando maiúsculas/minúsculas'],
                ['matches', 'funcao', `${alvo}.matches("\${1:^\\\\d+$}")`, 'boolean', 'Verifica se o texto casa com a expressão regular'],
                ['notMatches', 'funcao', `${alvo}.notMatches("\${1:erro}")`, 'boolean', 'Verifica se o texto NÃO casa com a expressão regular'],
                ['isEmpty', 'funcao', `${alvo}.isEmpty()`, 'boolean', 'Retorna TRUE se vazio, nulo ou sem itens'],
                ['notEmpty', 'funcao', `${alvo}.notEmpty()`, 'boolean', 'Retorna TRUE se possuir conteúdo ou itens'],
                ['hasKey', 'funcao', `${alvo}.hasKey("\${1:chave}")`, 'boolean', 'Verifica se o objeto possui a chave informada'],
                ['notHasKey', 'funcao', `${alvo}.notHasKey("\${1:chave}")`, 'boolean', 'Verifica se o objeto NÃO possui a chave informada'],
                ['hasValue', 'funcao', `${alvo}.hasValue(\${1:valor})`, 'boolean', 'Verifica se o objeto ou lista contém o valor'],
                ['notHasValue', 'funcao', `${alvo}.notHasValue(\${1:valor})`, 'boolean', 'Verifica se o objeto ou lista NÃO contém o valor'],
                ['attrs', 'funcao', `obj.attrs(${alvo}, "\${1:all}")`, 'list', 'Listar atributos próprios, dos pais ou dos filhos'],
                ['methods', 'funcao', `obj.methods(${alvo}, "\${1:all}")`, 'list', 'Listar funções/métodos próprios, dos pais ou dos filhos'],
                ['parents', 'funcao', `obj.parents(${alvo})`, 'list', 'Listar cadeia de pais/ancestrais'],
                ['children', 'funcao', `obj.children(${alvo}, \${1:2})`, 'list', 'Listar filhos diretos/aninhados'],
                ['inspect', 'funcao', `obj.inspect(${alvo}, "\${1:all}")`, 'record', 'Inspeção hierárquica completa do objeto']
            ].forEach(([nm, tp, ms, rt, rs]) => addItem('self', `🔹 Membros & Introspecção (${alvo})`, tp, nm, ms, ms, rt, rs));
            return { alvo, tipo: 'variavel', itens };
        }
        return { alvo, tipo: 'desconhecido', itens: [] };
    }


    /* ============================================================================
     * CONTRATO UNIVERSAL DE PARÂMETROS DO STUDIO (Segurança & Estabilidade Livre de Erros)
     * Cobre 100% dos campos aplicáveis em todo o Studio: UIDs, Sigilos, Seletores CSS/XPath,
     * Regex, JSON, Timeouts/Números, URLs/Rotas, Rotinas, Expressões Marca e Pipelines.
     * ============================================================================ */
    const RX_PROIBIDO_ROOT00 = /(?<!\w)eval\s*\(|new\s+Function\s*\(|javascript\s*:/i;

    function inferirContratoPorRotulo(rotuloRaw) {
        const r = String(rotuloRaw || '').trim().toLowerCase();
        if (!r) return null;
        if (r.includes('operações encadeadas') || r.includes('pipe |') || r.includes('transformaç')) return { tipo: 'expressao_pipe' };
        if (r.includes('regex') || r.includes('expressão regular') || r.includes('regexp')) {
            if (r.includes('variável retorno')) return { tipo: 'sigilo_var' };
            return { tipo: 'regex' };
        }
        if (r.includes('seletor') || r.includes('xpath') || r.includes('iframe (css')) return { tipo: 'seletor_css_xpath' };
        if (r.includes('json') || r.includes('payload') || r.includes('esquema')) return { tipo: 'json' };
        if (r.includes('(ms)') || r.includes('timeout') || r.includes('atraso') || r.includes('delay') || r.includes('intervalo')) return { tipo: 'timeout_ms' };
        if (r.includes('auto-retry') || r.includes('tentativa') || r.includes('índice') || r.includes('indice') || r.includes('limite') || r.includes('máximo')) return { tipo: 'numero_int' };
        if (r.includes('url') || r.includes('rota /') || r.includes('domínio') || r.includes('dominio')) return { tipo: 'url_padrao' };
        if (r.includes('($var)') || r.includes('variável') || r.includes('variavel')) return { tipo: 'sigilo_var' };
        if (r.includes('(@obj)') || r.includes('objeto dom') || r.includes('objeto alvo')) return { tipo: 'sigilo_obj' };
        if (r.includes('(#janela)') || r.includes('subtela')) return { tipo: 'sigilo_janela' };
        if (r.includes('(%evento)') || r.includes('uid do evento')) return { tipo: 'sigilo_evento' };
        if (r.includes('funcao()') || r.includes('rotina')) return { tipo: 'rotina_chamada' };
        if (r.includes('uid (único') || r === 'uid' || r.startsWith('uid ')) return { tipo: 'uid' };
        if (r.includes('expressão') || r.includes('expressao') || r.includes('condição') || r.includes('condicao') || r.includes('fórmula') || r.includes('formula')) return { tipo: 'expressao_marca' };
        return null;
    }

    function validarDelimitadoresBalanceados(txt) {
        const st = []; let q = null, esc = false;
        const par = { ')': '(', ']': '[', '}': '{' };
        for (let i = 0; i < txt.length; i++) {
            const c = txt[i];
            if (q) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === q) q = null; continue; }
            if (c === '"' || c === "'" || c === '`') { q = c; continue; }
            if (c === '(' || c === '[' || c === '{') st.push(c);
            else if (c === ')' || c === ']' || c === '}') {
                if (!st.length || st[st.length - 1] !== par[c]) return `Delimitador "${c}" sem abertura correspondente.`;
                st.pop();
            }
        }
        if (q) return `Aspas ${q} não fechadas.`;
        if (st.length > 0) return `Delimitador "${st[st.length - 1]}" não fechado.`;
        return '';
    }

    function validarSeletorCssOuXpath(selRaw) {
        const s = String(selRaw || '').trim();
        if (!s || /^@/.test(s) || /^[\$#%]/.test(s)) return { ok: true, erros: [], avisos: [] };
        const erros = [], avisos = [];
        const ehXpath = /^(?:xpath\s*:|\/\/|\(\/\/|\.\.?\/|\/[a-z*])/i.test(s);
        if (ehXpath) {
            const xp = s.replace(/^xpath\s*:\s*/i, '');
            if (typeof document !== 'undefined' && typeof document.evaluate === 'function') {
                try { document.evaluate(xp, document, null, 0, null); }
                catch (e) { erros.push('XPath com sintaxe inválida: ' + String((e && e.message) || e)); }
            }
        } else if (!s.includes('>>>') && !s.includes('>>') && !s.startsWith('pad:')) {
            if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
                try { document.querySelector(s); }
                catch (e) { erros.push('Seletor CSS com sintaxe inválida: ' + String((e && e.message) || e)); }
            }
        }
        return { ok: erros.length === 0, erros, avisos };
    }

    function validarValorPorContrato(valorRaw, contratoSpec, opcoes = {}) {
        const spec = typeof contratoSpec === 'string' ? { tipo: contratoSpec } : (contratoSpec || {});
        const tipo = String(spec.tipo || '').trim().toLowerCase();
        const s = String(valorRaw ?? '').trim();
        const erros = [], avisos = [];

        if (!s) {
            if (spec.obrigatorio) erros.push('Campo obrigatório não preenchido.');
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (RX_PROIBIDO_ROOT00.test(s)) {
            erros.push('Proibido por segurança MV3 (ROOT-00): uso de eval(), new Function() ou javascript:.');
            return { ok: false, erros, avisos, tipo };
        }
        if (tipo === 'expressao_pipe') {
            return Object.assign({ tipo }, validarExpressaoEstrita(s, opcoes.tipoInicial || 'string'));
        }
        if (tipo === 'expressao_marca') {
            const errBal = validarDelimitadoresBalanceados(s);
            if (errBal) erros.push(errBal);
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'regex') {
            /* Aceita listas separadas por | se for campo de títulos, ou regex direta */
            let pat = s, flags = 'i';
            const mLit = s.match(/^\/([\s\S]+)\/([gimsuy]*)$/);
            if (mLit) { pat = mLit[1]; flags = mLit[2]; }
            try { new RegExp(pat, flags); }
            catch (e) { erros.push('Regex inválida: ' + String((e && e.message) || e)); }
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'seletor_css_xpath') {
            return Object.assign({ tipo }, validarSeletorPorTipo(s, opcoes.tipoSeletor || spec.tipoSeletor || 'CSS'));
        }
        if (tipo === 'indice_obj') {
            return Object.assign({ tipo }, validarIndiceObjeto(s));
        }
        if (tipo === 'boolean' || tipo === 'booleano') {
            if (!/^[\$&]/.test(s) && !['true', 'false', '1', '0', 'sim', 'nao', 'não'].includes(s.toLowerCase())) {
                erros.push('Valor booleano esperado: true/false (ou variável $Var).');
            }
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'json') {
            try { JSON.parse(s); }
            catch (e) { erros.push('JSON malformado: ' + String((e && e.message) || e)); }
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'timeout_ms' || tipo === 'delay_ms') {
            if (!/^[\$&]/.test(s)) {
                const n = Number(s.replace(',', '.'));
                if (!Number.isFinite(n) || n < 0) erros.push('Informe um tempo numérico inteiro >= 0 (ms).');
                else if (n > 600000) erros.push('Tempo acima do limite seguro de 600.000 ms (10 min).');
                else if (n > 120000) avisos.push('Timeout elevado (> 2 min); verifique se não travará a rotina.');
            }
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'numero_int' || tipo === 'numero') {
            if (!/^[\$&]/.test(s)) {
                const n = Number(s.replace(',', '.'));
                if (!Number.isFinite(n)) erros.push('Informe um valor numérico válido (ou variável $Var).');
                else if (tipo === 'numero_int' && !Number.isInteger(n)) erros.push('Esperado número inteiro.');
                else if (spec.min !== undefined && n < spec.min) erros.push(`Valor mínimo permitido: ${spec.min}.`);
                else if (spec.max !== undefined && n > spec.max) erros.push(`Valor máximo permitido: ${spec.max}.`);
            }
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'url_padrao') {
            /* UX-119 / ADR-180: Aceita multiplas URLs/dominios separados por quebra de linha, virgula, ponto-e-virgula ou pipe */
            const itens = s.split(/[|,;\n]+/).map((x) => x.trim()).filter(Boolean);
            itens.forEach((u) => {
                if (/\s/.test(u)) erros.push(`URL/rota não pode conter espaços: "${u}".`);
                if (/^(?:javascript|vbscript|data):/i.test(u)) erros.push(`Esquema não permitido em rota: "${u}".`);
            });
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'uid') {
            if (/\s/.test(s)) erros.push('UID não deve conter espaços (use letras, números ou "_").');
            else if (!/^[A-Za-zÀ-ÿ0-9_.\-@#%$&]+$/.test(s)) avisos.push('UID contém símbolos incomuns; prefira letras, números e "_".');
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'sigilo_var') {
            /* ADR-178 / ROOT-38: Permite hifen e simbolos internos em nomes de variaveis (ex.: $_Selecionado-Processo, Listagem-Tarefa), proibindo apenas espacos */
            if (/\s/.test(s)) erros.push('Nome de variável não pode conter espaços.');
            else if (!/^(?:\$\$_?|\$__?|\$_?|&_)?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_./-]*$/.test(s)) erros.push(`Identificador de variável inválido: "${s}".`);
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'sigilo_obj') {
            if (/\s/.test(s) && !s.startsWith('/') && !s.includes('[')) erros.push('ID de objeto não pode conter espaços.');
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'sigilo_janela') {
            if (/\s/.test(s)) erros.push('Identificador de janela/subtela não pode conter espaços.');
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'sigilo_evento') {
            if (/\s/.test(s)) erros.push('UID de evento não pode conter espaços.');
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        if (tipo === 'rotina_chamada') {
            const limpo = s.replace(/\(\s*\)$/, '');
            if (/\s/.test(limpo) && !limpo.includes('(')) erros.push('Nome de rotina não pode conter espaços.');
            return { ok: erros.length === 0, erros, avisos, tipo };
        }
        return { ok: true, erros, avisos, tipo };
    }


    let _ultimoDiagMonitorTs = 0;
    let _ultimoDiagMonitorChave = '';

    /**
     * ADR-115 / UX-15 / UX-26 / ENG-06: Central Única de Mensagens de Contrato e Validação.
     * - Normaliza ícone único `⚠` para erros/alertas (sem duplicar `⚠ ⛔` e sem `✕`).
     * - Encaminha ao Studio (`ide.notificarCentral`), à Central Top-Layer (`JusGovLibUiTela` /
     *   `EXIBIR_MENSAGEM_NA_TELA` em Frame 0 com Shadow DOM fechado) e ao Monitor Global.
     */
    const _historicoMensagensCentral = [];
    let _ultimaNotifCentral = { chave: '', ts: 0, qtd: 0 };

    function obterHistoricoMensagensCentral(limite = 60) {
        return _historicoMensagensCentral.slice(-Math.max(1, Number(limite) || 60));
    }

    function limparHistoricoMensagensCentral() {
        _historicoMensagensCentral.length = 0;
        _ultimaNotifCentral = { chave: '', ts: 0, qtd: 0 };
        return true;
    }

    let _profNotifCentral = 0;

    function notificarCentralMensagens(opcoes = {}) {
        if (_profNotifCentral >= 3) return false;
        _profNotifCentral++;
        try {
            return _notificarCentralMensagensInterno(opcoes);
        } catch (errNotif) {
            try { console.warn('[JusGovBR Central Failback]', opcoes && opcoes.mensagem, errNotif); } catch (_) { }
            return false;
        } finally {
            _profNotifCentral = Math.max(0, _profNotifCentral - 1);
        }
    }

    function _notificarCentralMensagensInterno(opcoes = {}) {
        const SYSLOG_LISTA = ['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug'];
        const SYSLOG_MAPA = {
            '0': 0, emerg: 0, log_emerg: 0, emergency: 0, emergencia: 0, panic: 0, fatal: 0,
            '1': 1, alert: 1, log_alert: 1, alerta_critico: 1,
            '2': 2, crit: 2, log_crit: 2, critical: 2, critico: 2,
            '3': 3, err: 3, log_err: 3, error: 3, erro: 3,
            '4': 4, warning: 4, log_warning: 4, warn: 4, aviso: 4, alerta: 4,
            '5': 5, notice: 5, log_notice: 5, notificacao: 5,
            '6': 6, info: 6, log_info: 6, informativo: 6, ok: 6, success: 6, sucesso: 6,
            '7': 7, debug: 7, log_debug: 7, depuracao: 7, trace: 7
        };
        const entradaSev = (opcoes.severidade !== undefined ? opcoes.severidade : (opcoes.nivel !== undefined ? opcoes.nivel : (opcoes.tipo !== undefined ? opcoes.tipo : 'info')));
        const chaveSev = String(entradaSev).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const syslogNivel = (typeof entradaSev === 'number' && Number.isFinite(entradaSev))
            ? Math.max(0, Math.min(7, Math.floor(entradaSev)))
            : (Object.prototype.hasOwnProperty.call(SYSLOG_MAPA, chaveSev) ? SYSLOG_MAPA[chaveSev] : 6);
        const syslogNome = SYSLOG_LISTA[syslogNivel] || 'info';
        const ehErro = syslogNivel <= 3;
        const ehAlerta = syslogNivel === 4;
        const ehOk = syslogNivel === 5 || syslogNivel === 6;
        const agoraNotif = Date.now();
        const chaveDedup = `${syslogNivel}|${opcoes.codigo || ''}|${String(opcoes.mensagem || '').trim()}`;
        if (_ultimaNotifCentral.chave === chaveDedup && (agoraNotif - _ultimaNotifCentral.ts) < 2500) {
            _ultimaNotifCentral.qtd++;
            _ultimaNotifCentral.ts = agoraNotif;
            if (_historicoMensagensCentral.length > 0) {
                _historicoMensagensCentral[_historicoMensagensCentral.length - 1].ocorrencias = _ultimaNotifCentral.qtd;
                _historicoMensagensCentral[_historicoMensagensCentral.length - 1].ts = agoraNotif;
            }
            return { ok: true, deduplicado: true, ocorrencias: _ultimaNotifCentral.qtd, severidade: syslogNome, syslogNivel };
        }
        _ultimaNotifCentral = { chave: chaveDedup, ts: agoraNotif, qtd: 1 };
        _historicoMensagensCentral.push({
            ts: agoraNotif,
            origem: String(opcoes.origem || 'studio'),
            codigo: String(opcoes.codigo || 'CENTRAL_MSG'),
            severidade: syslogNome,
            syslogNivel,
            mensagem: String(opcoes.mensagem || '').trim(),
            ocorrencias: 1
        });
        if (_historicoMensagensCentral.length > 120) _historicoMensagensCentral.splice(0, _historicoMensagensCentral.length - 120);
        const msgLimpa = String(opcoes.mensagem || '').replace(/^[✓✅⚠⚠️❌⛔ℹ\s]+/u, '').trim();
        if (!msgLimpa) return false;
        const iconeUx26 = (ehErro || ehAlerta) ? '⚠' : (ehOk ? '✓' : 'ℹ');
        const textoFinal = `${iconeUx26} ${msgLimpa}`;
        const codigo = String(opcoes.codigo || (ehErro ? 'CONTRATO_ERRO' : 'CONTRATO_AVISO'));
        const origem = String(opcoes.origem || 'studio_contrato');

        /* 1) Publicação centralizada no Monitor Global (com anti-spam 500ms) - BUG-213: renomeado chaveDedupMon (evita SyntaxError) */
        const agora = Date.now();
        const chaveDedupMon = `${codigo}|${msgLimpa}`;
        if ((ehErro || ehAlerta) && opcoes.publicarMonitor !== false && (agora - _ultimoDiagMonitorTs > 500 || chaveDedupMon !== _ultimoDiagMonitorChave)) {
            _ultimoDiagMonitorTs = agora;
            _ultimoDiagMonitorChave = chaveDedupMon;
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', {
                        acao: 'AUTOMATE_MONITOR_PUBLICAR_DIAGNOSTICO',
                        diagnostico: {
                            origem,
                            codigo,
                            severidade: syslogNome,
                            syslogNivel,
                            contextoId: String(opcoes.contextoId || ''),
                            mensagem: msgLimpa,
                            detalhes: Array.isArray(opcoes.detalhes) ? opcoes.detalhes.slice(0, 10) : [],
                            ts: agora
                        }
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            } catch (_) { }
        }

        /* 1.5) ENG-17 / ADR-128: Canal Unificado de Interface (`JusGovInterfaceUsuario`) quando fora do toast interno do Studio */
        if (opcoes.apenasMonitor !== true && typeof window !== 'undefined' && window.JusGovInterfaceUsuario && typeof window.JusGovInterfaceUsuario.obterCliente === 'function' && !window.__JUSGOV_STUDIO_ATUAL__) {
            try {
                const cliIntUi = window.JusGovInterfaceUsuario.obterCliente('studio');
                cliIntUi.notificar({ tipo: ehErro ? 'erro' : (ehAlerta ? 'aviso' : 'info'), mensagem: msgLimpa, codigo });
            } catch (_) { }
        }
        /* 2) Canal Studio (Toast UX-15 com fechamento por timeout 4,5s/8s, clique, tecla e blur) */
        const ide = opcoes.ide || (typeof window !== 'undefined' ? window.__JUSGOV_STUDIO_ATUAL__ : null);
        if (ide && opcoes.apenasMonitor !== true) {
            if (typeof ide.notificarCentral === 'function') {
                ide.notificarCentral(ehErro ? 'erro' : (ehAlerta ? 'alerta' : 'ok'), msgLimpa, {
                    evitarRender: Boolean(opcoes.evitarRender),
                    jaPublicouMonitor: true,
                    topLayer: Boolean(opcoes.topLayer)
                });
                return true;
            }
            ide.avisoTexto = textoFinal;
            ide.avisoTipo = ehErro ? 'erro' : (ehAlerta ? 'alerta' : 'ok');
            if (!opcoes.evitarRender && typeof ide.renderizar === 'function') ide.renderizar();
            return true;
        }

        /* 3) Canal Top-Layer Global (`JusGovLibUiTela` / IPC `EXIBIR_MENSAGEM_NA_TELA`) */
        if (opcoes.apenasMonitor !== true) {
            const corBorda = ehErro ? '#ef4444' : (ehAlerta ? '#f59e0b' : (ehOk ? '#10b981' : '#3b82f6'));
            const duracaoMs = typeof opcoes.duracaoMs === 'number' ? opcoes.duracaoMs : (ehErro ? 8000 : 4500);
            const UiTelaCls = (typeof window !== 'undefined' && window.JusGovLibUiTela) || (root && root.JusGovLibUiTela) || null;
            if (typeof UiTelaCls === 'function') {
                try {
                    const instUi = new UiTelaCls({ idHostPadrao: 'jusgov-automate-central-msg' });
                    instUi.exibirNaTela({ idHost: 'jusgov-automate-central-msg', mensagem: textoFinal, corBorda, duracaoMs, posicao: 'topo_centro' }).catch(() => { });
                    return true;
                } catch (_) { }
            }
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', {
                        acao: 'EXIBIR_MENSAGEM_NA_TELA',
                        payload: { idHost: 'jusgov-automate-central-msg', mensagem: textoFinal, corBorda, duracaoMs, posicao: 'topo_centro' }
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    return true;
                } catch (_) { }
            }
        }
        return false;
    }

    function anexarContratoCampo(inputEl, contratoOuRotulo, opcoes = {}) {
        if (!inputEl || typeof document === 'undefined') return null;
        const spec = (contratoOuRotulo && typeof contratoOuRotulo === 'object')
            ? contratoOuRotulo
            : (inferirContratoPorRotulo(contratoOuRotulo) || (typeof contratoOuRotulo === 'string' && ['uid', 'sigilo_var', 'sigilo_obj', 'sigilo_janela', 'sigilo_evento', 'seletor_css_xpath', 'regex', 'json', 'timeout_ms', 'numero_int', 'numero', 'url_padrao', 'rotina_chamada', 'expressao_pipe', 'expressao_marca'].includes(contratoOuRotulo) ? { tipo: contratoOuRotulo } : null));
        if (!spec || !spec.tipo) return null;

        inputEl.dataset.contratoTipo = spec.tipo;
        const badge = criarEl('div', {
            display: 'none', fontSize: '9.5px', fontFamily: 'Consolas, monospace',
            marginTop: '2px', lineHeight: '1.25'
        });
        const parent = opcoes.container || inputEl.parentElement;
        if (parent) parent.appendChild(badge);

        const validarAgora = (origemEv = 'input') => {
            const r = validarValorPorContrato(inputEl.value, spec, opcoes);
            inputEl.dataset.contratoValido = r.ok ? 'true' : 'false';
            if (!r.ok && r.erros.length > 0) {
                inputEl.style.borderColor = '#ef4444';
                inputEl.title = `⚠ Contrato [${spec.tipo}]: ${r.erros.join(' | ')}`;
                badge.style.display = 'block';
                badge.style.color = '#fca5a5';
                badge.textContent = '⚠ ' + r.erros[0];
                if (origemEv === 'blur') {
                    notificarCentralMensagens({ nivel: 'erro', codigo: 'CONTRATO_CAMPO_' + spec.tipo.toUpperCase(), origem: 'campo_studio', mensagem: `[${spec.tipo}] ${r.erros[0]}`, apenasMonitor: true });
                }
            } else if (r.avisos.length > 0) {
                inputEl.style.borderColor = '#f59e0b';
                inputEl.title = `⚠ Contrato [${spec.tipo}]: ${r.avisos.join(' | ')}`;
                badge.style.display = 'block';
                badge.style.color = '#fcd34d';
                badge.textContent = '⚠ ' + r.avisos[0];
            } else {
                inputEl.style.borderColor = '';
                badge.style.display = 'none';
                badge.textContent = '';
            }
            return r;
        };

        inputEl.addEventListener('input', () => validarAgora('input'));
        inputEl.addEventListener('blur', () => validarAgora('blur'));
        if (inputEl.value) validarAgora();
        return { validarAgora, tipo: spec.tipo, destruir: () => { if (badge.parentNode) badge.remove(); } };
    }

    function auditarContratoPasso(passo, localPrefixo, rotinaId, erros, avisos, contRef) {
        if (!passo || typeof passo !== 'object') return;
        contRef.n++;
        const ac = String(passo.acao || passo.tipo || '').toUpperCase();
        const checar = (campo, valor, tipo) => {
            if (valor === undefined || valor === null || String(valor).trim() === '') return;
            const r = validarValorPorContrato(valor, { tipo });
            r.erros.forEach((m) => erros.push({ local: localPrefixo, acao: ac, campo, mensagem: m, rotinaId }));
            r.avisos.forEach((m) => avisos.push({ local: localPrefixo, acao: ac, campo, mensagem: m, rotinaId }));
        };
        checar('timeoutMs', passo.timeoutMs, 'timeout_ms');
        checar('ms', passo.ms, 'timeout_ms');
        checar('delayMs', passo.delayMs, 'timeout_ms');
        checar('tentativasErro', passo.tentativasErro, 'numero_int');
        checar('regex', passo.regex, 'regex');
        checar('seletor', passo.seletor, 'seletor_css_xpath');
        checar('seletorFrame', passo.seletorFrame, 'seletor_css_xpath');
        checar('payloadJson', passo.payloadJson, 'json');
        checar('expressao', passo.expressao, 'expressao_marca');
        checar('condicao', passo.condicao, 'expressao_marca');
        checar('codigo', passo.codigo, 'expressao_marca');
        checar('url', passo.url, 'url_padrao');
        checar('variavelDestino', passo.variavelDestino, 'sigilo_var');
        checar('variavel', passo.variavel, 'sigilo_var');
        checar('transformacoes', passo.transformacoes, 'expressao_pipe');

        ['passos', 'entao', 'senao', 'tentar', 'capturar', 'finalmente', 'finais', 'ramos'].forEach((propRamo) => {
            if (Array.isArray(passo[propRamo])) {
                passo[propRamo].forEach((sub, idxSub) => {
                    if (Array.isArray(sub)) sub.forEach((subIt, idxIt) => auditarContratoPasso(subIt, `${localPrefixo}.${propRamo}[${idxSub + 1}][${idxIt + 1}]`, rotinaId, erros, avisos, contRef));
                    else auditarContratoPasso(sub, `${localPrefixo}.${propRamo}[${idxSub + 1}]`, rotinaId, erros, avisos, contRef);
                });
            }
        });
    }


    function validarSeletorPorTipo(exprRaw, tipoSel = 'CSS') {
        const s = String(exprRaw ?? '').trim();
        const tp = String(tipoSel || 'CSS').trim().toUpperCase();
        if (!s) return { ok: true, erros: [], avisos: [] };
        if (RX_PROIBIDO_ROOT00.test(s)) return { ok: false, erros: ['Proibido por segurança MV3 (ROOT-00): eval/new Function/javascript:.'], avisos: [] };
        if (tp === 'TEXTO' || tp === 'TEXT') return { ok: true, erros: [], avisos: [] };
        if (tp === 'XPATH') {
            const xp = s.replace(/^xpath\s*:\s*/i, '');
            if (typeof document !== 'undefined' && typeof document.evaluate === 'function') {
                try { document.evaluate(xp, document, null, 0, null); }
                catch (e) { return { ok: false, erros: ['XPath inválido: ' + String((e && e.message) || e)], avisos: [] }; }
            }
            return { ok: true, erros: [], avisos: [] };
        }
        return validarSeletorCssOuXpath(s);
    }

    function validarIndiceObjeto(valRaw) {
        const s = String(valRaw ?? '').trim();
        if (!s || s === 'last' || /^\d+$/.test(s) || /^\$\{this\.[A-Za-zÀ-ÿ0-9_.]+\}$/.test(s) || /^(?:\$\$_?|\$__?|\$_?)[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_.]*$/.test(s)) {
            return { ok: true, erros: [], avisos: [] };
        }
        return { ok: false, erros: [`Índice inválido "${s}": use inteiro >= 0, "last" ou variável ($Var / \${this.var}).`], avisos: [] };
    }

    function auditarObjeto(ob, idFallback = '') {
        const erros = [], avisos = [];
        if (!ob || typeof ob !== 'object') return { ok: true, erros, avisos };
        const idO = String(ob.id || idFallback || '?');
        if (ob.id) validarValorPorContrato(ob.id, 'uid').erros.forEach((m) => erros.push({ local: `Objeto @_${idO}`, campo: 'id', mensagem: m }));
        if (ob.indicePadrao) validarIndiceObjeto(ob.indicePadrao).erros.forEach((m) => erros.push({ local: `Objeto @_${idO}`, campo: 'indicePadrao', mensagem: m }));
        const sels = Array.isArray(ob.seletores) && ob.seletores.length > 0
            ? ob.seletores
            : (ob.seletor ? [{ tipo: ob.tipo || 'CSS', expressao: ob.seletor }] : []);
        sels.forEach((sel, idx) => {
            if (!sel || sel.desabilitado) return;
            const expr = typeof sel === 'string' ? sel : (sel.expressao || sel.valor || sel.seletor || sel.css || sel.xpath || '');
            const tp = typeof sel === 'string' ? (ob.tipo || 'CSS') : (sel.tipo || ob.tipo || 'CSS');
            if (!String(expr).trim()) return;
            const r = validarSeletorPorTipo(expr, tp);
            r.erros.forEach((m) => erros.push({ local: `Objeto @_${idO}[#${idx + 1} ${String(tp).toUpperCase()}]`, campo: 'seletor', mensagem: m }));
        });
        return { ok: erros.length === 0, erros, avisos };
    }

    function auditarVinculo(v) {
        const erros = [], avisos = [];
        if (!v || typeof v !== 'object') return { ok: true, erros, avisos };
        const loc = `Vínculo $_${v.variavel || '?'}`;
        if (v.variavel) validarValorPorContrato(v.variavel, 'sigilo_var').erros.forEach((m) => erros.push({ local: loc, campo: 'variavel', mensagem: m }));
        if (v.transformacoes) {
            const rt = validarValorPorContrato(v.transformacoes, 'expressao_pipe');
            rt.erros.forEach((m) => erros.push({ local: loc, campo: 'transformacoes', mensagem: m }));
            rt.avisos.forEach((m) => avisos.push({ local: loc, campo: 'transformacoes', mensagem: m }));
        }
        if (v.regex) validarValorPorContrato(v.regex, 'regex').erros.forEach((m) => erros.push({ local: loc, campo: 'regex', mensagem: m }));
        if (v.indice !== undefined && v.indice !== '') validarIndiceObjeto(v.indice).erros.forEach((m) => erros.push({ local: loc, campo: 'indice', mensagem: m }));
        return { ok: erros.length === 0, erros, avisos };
    }


    function aplicarClausulasDeclarativasComando(cmd, clausulaStr, severidadePadrao, erros, avisos) {
        const s = String(clausulaStr || '').trim();
        if (!s || !cmd) return;
        const cid = String(cmd.id || cmd.nome || 'rotina');
        const dest = severidadePadrao === 'aviso' ? avisos : erros;
        const contarPassosRec = (lista) => (Array.isArray(lista) ? lista : []).reduce((acc, p) => {
            if (!p || typeof p !== 'object') return acc;
            let n = 1;
            ['passos', 'entao', 'senao', 'tentar', 'capturar', 'finais', 'ramos'].forEach((k) => { if (Array.isArray(p[k])) n += contarPassosRec(p[k]); });
            return acc + n;
        }, 0);
        s.split(';').map((x) => x.trim()).filter(Boolean).forEach((regra) => {
            const mMaxP = regra.match(/^maxPassos\s*<=\s*(\d+)$/i);
            if (mMaxP) {
                const lim = Number(mMaxP[1]);
                const qtd = contarPassosRec(cmd.passos);
                if (qtd > lim) dest.push({ local: `${cid}()`, campo: 'contrato.maxPassos', mensagem: `Rotina excede cláusula maxPassos<=${lim} (atual: ${qtd}).`, rotinaId: cid });
                return;
            }
            const mTm = regra.match(/^timeoutMs\s*<=\s*(\d+)$/i);
            if (mTm) {
                const limT = Number(mTm[1]);
                const curT = Number((cmd.limites && cmd.limites.timeoutMs) || 0);
                if (curT > limT) dest.push({ local: `${cid}()`, campo: 'contrato.timeoutMs', mensagem: `Timeout da rotina (${curT}ms) excede cláusula timeoutMs<=${limT}.`, rotinaId: cid });
                return;
            }
            if (/^exigirRetorno\s*=\s*true$/i.test(regra)) {
                if (!String(cmd.retornoSaida || '').trim()) {
                    dest.push({ local: `${cid}()`, campo: 'contrato.retornoSaida', mensagem: 'Cláusula exigirRetorno=true exige declaração de retornoSaida.', rotinaId: cid });
                }
            }
        });
    }

    function auditarComando(cmd, ctx = null) {
        const erros = [], avisos = [];
        const contRef = { n: 0 };
        if (!cmd || typeof cmd !== 'object') return { ok: true, totalVerificados: 0, erros, avisos };
        const cid = String(cmd.id || cmd.nome || 'rotina');
        if (cmd.limites && typeof cmd.limites === 'object') {
            ['delayMs', 'timeoutMs'].forEach((k) => {
                if (cmd.limites[k] !== undefined) validarValorPorContrato(cmd.limites[k], 'timeout_ms').erros.forEach((m) => erros.push({ local: `${cid}().limites`, campo: k, mensagem: m, rotinaId: cid }));
            });
            if (cmd.limites.maxIteracoes !== undefined) validarValorPorContrato(cmd.limites.maxIteracoes, 'numero_int').erros.forEach((m) => erros.push({ local: `${cid}().limites`, campo: 'maxIteracoes', mensagem: m, rotinaId: cid }));
        }
        (Array.isArray(cmd.passos) ? cmd.passos : []).forEach((p, i) => auditarContratoPasso(p, `${cid}() #${i + 1}`, cid, erros, avisos, contRef));
        if (cmd.contrato) {
            contRef.n++;
            aplicarClausulasDeclarativasComando(cmd, cmd.contrato, 'erro', erros, avisos);
        }
        const permissoesNecessarias = ctx ? auditarCamadasAvancadasV3(ctx, erros, avisos, contRef) : [];
        return { ok: erros.length === 0, totalVerificados: contRef.n, erros, avisos, permissoesNecessarias };
    }


    const MAPA_PERMISSOES_PIPE_MV3 = Object.freeze({
        trusted_click: 'debugger', clique_nativo_cdp: 'debugger',
        trusted_type: 'debugger', digitar_nativo_cdp: 'debugger',
        cdp_print_pdf: 'debugger', gerar_pdf_nativo_cdp: 'debugger',
        cdp_emulate_device: 'debugger', emular_dispositivo_cdp: 'debugger',
        chrome_download: 'downloads', chrome_baixar: 'downloads',
        wait_download_complete: 'downloads', aguardar_download: 'downloads',
        download_search: 'downloads', buscar_downloads: 'downloads',
        chrome_notify: 'notifications', chrome_notificar: 'notifications',
        chrome_get_cookie: 'cookies', chrome_ler_cookie: 'cookies',
        chrome_set_cookie: 'cookies', chrome_definir_cookie: 'cookies',
        history_search: 'history', historico_buscar: 'history',
        bookmark_add: 'bookmarks', favorito_salvar: 'bookmarks',
        bookmark_search: 'bookmarks', favorito_buscar: 'bookmarks',
        clear_site_data: 'browsingData', limpar_dados_site: 'browsingData',
        clear_recent_cache: 'browsingData', limpar_cache_recente: 'browsingData',
        capture_mhtml_blob: 'pageCapture', capturar_pagina_mhtml: 'pageCapture',
        save_page_snapshot: 'pageCapture', salvar_snapshot_pagina: 'pageCapture',
        session_restore_last: 'sessions', restaurar_ultima_aba: 'sessions',
        session_recent_closed: 'sessions', listar_abas_fechadas: 'sessions',
        nav_get_all_frames: 'webNavigation', nav_listar_frames: 'webNavigation',
        net_block_urls: 'declarativeNetRequest', rede_bloquear_urls: 'declarativeNetRequest',
        net_set_headers: 'declarativeNetRequest', rede_injetar_cabecalhos: 'declarativeNetRequest',
        keep_awake: 'power', manter_tela_ativa: 'power',
        native_send: 'nativeMessaging', nativo_enviar: 'nativeMessaging',
        native_exec: 'nativeMessaging', nativo_executar: 'nativeMessaging'
    });

    function auditarCamadasAvancadasV3(ctx, erros, avisos, contRef) {
        const permissoesNecessarias = new Set();
        if (!ctx || typeof ctx !== 'object') return [];
        const repoObjs = (ctx.repositorioObjetos && typeof ctx.repositorioObjetos === 'object') ? ctx.repositorioObjetos : {};
        const idsObj = new Set(Object.keys(repoObjs));
        const varsDomReadOnly = new Set((Array.isArray(ctx.variaveisVinculadasDom) ? ctx.variaveisVinculadasDom : []).map((v) => String((v && v.variavel) || '').trim()).filter(Boolean));
        const constsImutaveis = new Set(Object.keys((ctx.constantesContexto && typeof ctx.constantesContexto === 'object') ? ctx.constantesContexto : {}));

        (Array.isArray(ctx.variaveisVinculadasDom) ? ctx.variaveisVinculadasDom : []).forEach((v) => {
            if (!v) return;
            const obRef = String(v.objeto || '').replace(/^@_?/, '').trim();
            if (obRef && obRef !== '__page__' && idsObj.size > 0 && !idsObj.has(obRef)) {
                contRef.n++;
                avisos.push({ local: `Vínculo $_${v.variavel || '?'}`, campo: 'objeto', mensagem: `Objeto "@_${obRef}" não encontrado no repositório do contexto.` });
            }
            if (v.transformacoes) {
                Object.keys(MAPA_PERMISSOES_PIPE_MV3).forEach((fn) => {
                    if (new RegExp(`\\b${fn}\\b`, 'i').test(String(v.transformacoes))) permissoesNecessarias.add(MAPA_PERMISSOES_PIPE_MV3[fn]);
                });
            }
        });

        const inspecionarPassosV3 = (passos, cid) => {
            (Array.isArray(passos) ? passos : []).forEach((p, idx) => {
                if (!p || typeof p !== 'object') return;
                const ac = String(p.acao || '').toUpperCase();
                if (ac === 'SET_VAR' && p.variavel) {
                    const nmLimpo = String(p.variavel).replace(/^(?:\$\$_?|\$__?|\$_?|&_?)/, '').trim();
                    if (varsDomReadOnly.has(nmLimpo)) {
                        contRef.n++;
                        erros.push({ local: `${cid}() #${idx + 1}`, campo: 'variavel', mensagem: `Escrita proibida na variável DOM somente leitura "$_${nmLimpo}" (Contrato v3.0).`, rotinaId: cid });
                    } else if (constsImutaveis.has(nmLimpo) || String(p.variavel).startsWith('&_')) {
                        contRef.n++;
                        erros.push({ local: `${cid}() #${idx + 1}`, campo: 'variavel', mensagem: `Escrita proibida na constante imutável "&_${nmLimpo}" (Contrato v3.0).`, rotinaId: cid });
                    }
                }
                if (ac === 'LOOP_WHILE') {
                    const maxIt = Number(p.maxIteracoes);
                    if (!Number.isFinite(maxIt) || maxIt <= 0) {
                        contRef.n++;
                        avisos.push({ local: `${cid}() #${idx + 1}`, campo: 'maxIteracoes', mensagem: 'LOOP_WHILE sem teto explícito de maxIteracoes (recomendado 1..50000).', rotinaId: cid });
                    } else if (maxIt > 50000) {
                        contRef.n++;
                        erros.push({ local: `${cid}() #${idx + 1}`, campo: 'maxIteracoes', mensagem: `LOOP_WHILE excede teto seguro maxIteracoes<=50000 (atual: ${maxIt}).`, rotinaId: cid });
                    }
                }
                const txtScan = String(p.expressao || p.codigo || p.valor || p.transformacoes || '');
                if (txtScan) {
                    Object.keys(MAPA_PERMISSOES_PIPE_MV3).forEach((fn) => {
                        if (new RegExp(`\\b${fn}\\b`, 'i').test(txtScan)) permissoesNecessarias.add(MAPA_PERMISSOES_PIPE_MV3[fn]);
                    });
                }
                ['passos', 'entao', 'senao', 'tentar', 'capturar', 'finais', 'ramos'].forEach((k) => {
                    if (Array.isArray(p[k])) inspecionarPassosV3(p[k], cid);
                });
            });
        };
        const cmds = [].concat(Array.isArray(ctx.comandos) ? ctx.comandos : [], Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : []);
        cmds.forEach((cmd) => { if (cmd) inspecionarPassosV3(cmd.passos, cmd.id || cmd.nome || 'rotina'); });
        const capsAtivas = obterCapacidadesManifest();
        Array.from(permissoesNecessarias).forEach((perm) => {
            if (!capsAtivas.has(perm)) {
                contRef.n++;
                erros.push({ local: 'Permissões da Extensão', campo: 'permissões', mensagem: `Função utilizada exige a permissão "${perm}", não habilitada na configuração atual da extensão.` });
            }
        });
        return Array.from(permissoesNecessarias);
    }

    function auditarContratoContexto(ctx) {
        const erros = [], avisos = [];
        const contRef = { n: 0 };
        if (!ctx || typeof ctx !== 'object') return { ok: true, totalVerificados: 0, erros, avisos };

        /* 1) URLs Base do contexto */
        (Array.isArray(ctx.urlsBase) ? ctx.urlsBase : []).forEach((u, i) => {
            contRef.n++;
            const r = validarValorPorContrato(u, 'url_padrao');
            r.erros.forEach((m) => erros.push({ local: `Contexto.urlsBase[${i + 1}]`, campo: 'urlsBase', mensagem: m }));
        });

        /* 2) Subtelas, frames, regiões e estados */
        (Array.isArray(ctx.subtelas) ? ctx.subtelas : []).forEach((s) => {
            if (!s) return;
            const locS = `Subtela #${s.id || s.nome || '?'}`;
            contRef.n++;
            if (s.seletorFrame) validarValorPorContrato(s.seletorFrame, 'seletor_css_xpath').erros.forEach((m) => erros.push({ local: locS, campo: 'seletorFrame', mensagem: m }));
            if (Array.isArray(s.rotas)) { s.rotas.forEach((rtItem, idxRt) => { if (rtItem) validarValorPorContrato(rtItem, 'url_padrao').erros.forEach((m) => erros.push({ local: `${locS}.rotas[${idxRt + 1}]`, campo: 'rotas', mensagem: m })); }); } else if (s.rotas) { validarValorPorContrato(s.rotas, 'url_padrao').erros.forEach((m) => erros.push({ local: locS, campo: 'rotas', mensagem: m })); }
            (Array.isArray(s.regioes) ? s.regioes : []).forEach((rg) => {
                if (rg && rg.seletor) {
                    contRef.n++;
                    validarValorPorContrato(rg.seletor, 'seletor_css_xpath').erros.forEach((m) => erros.push({ local: `${locS}.Região(${rg.nome || '?'})`, campo: 'seletor', mensagem: m }));
                }
            });
            (Array.isArray(s.estados) ? s.estados : []).forEach((es) => {
                if (es && es.regex) {
                    contRef.n++;
                    validarValorPorContrato(es.regex, 'regex').erros.forEach((m) => erros.push({ local: `${locS}.Estado(${es.nome || '?'})`, campo: 'regex', mensagem: m }));
                }
            });
        });

        /* 3) Objetos DOM (objetos ou repositorioObjetos) e seus seletores CSS/XPath/TEXTO */
        const objs = Object.assign({}, ctx.objetos || {}, ctx.repositorioObjetos || {});
        Object.keys(objs).forEach((idO) => {
            const ob = objs[idO];
            if (!ob) return;
            const sels = [].concat(ob.seletor ? [ob.seletor] : [], Array.isArray(ob.seletores) ? ob.seletores : []);
            sels.forEach((selItem, idx) => {
                const sTxt = typeof selItem === 'string' ? selItem : (selItem && (selItem.valor || selItem.seletor || selItem.css || selItem.xpath || ''));
                if (!sTxt) return;
                contRef.n++;
                const r = validarValorPorContrato(sTxt, 'seletor_css_xpath');
                r.erros.forEach((m) => erros.push({ local: `Objeto @_${idO}[${idx + 1}]`, campo: 'seletor', mensagem: m }));
            });
        });

        /* 4) Vínculos DOM (Pipes + Regex + Índice) + Constantes */
        const vinculos = (ctx.variaveisUsuario && Array.isArray(ctx.variaveisUsuario.vinculosDom))
            ? ctx.variaveisUsuario.vinculosDom
            : (Array.isArray(ctx.variaveisVinculadasDom) ? ctx.variaveisVinculadasDom : (Array.isArray(ctx.vinculosDom) ? ctx.vinculosDom : []));
        const csts = ctx.constantesContexto && typeof ctx.constantesContexto === 'object' ? ctx.constantesContexto : {};
        Object.keys(csts).forEach((kc) => {
            const cIt = csts[kc];
            if (!cIt) return;
            contRef.n++;
            const valStr = typeof cIt.valor === 'string' ? cIt.valor : JSON.stringify(cIt.valor ?? '');
            if (RX_PROIBIDO_ROOT00.test(valStr)) erros.push({ local: `Constante &_${kc}`, campo: 'valor', mensagem: 'Conteúdo proibido por ROOT-00.' });
        });
        vinculos.forEach((v, idx) => {
            if (!v) return;
            const locV = `Vínculo $_${v.variavel || ('#' + (idx + 1))}`;
            contRef.n++;
            if (v.transformacoes) {
                const rv = validarValorPorContrato(v.transformacoes, 'expressao_pipe');
                rv.erros.forEach((m) => erros.push({ local: locV, campo: 'transformacoes', mensagem: m }));
                rv.avisos.forEach((m) => avisos.push({ local: locV, campo: 'transformacoes', mensagem: m }));
            }
            if (v.regex) validarValorPorContrato(v.regex, 'regex').erros.forEach((m) => erros.push({ local: locV, campo: 'regex', mensagem: m }));
            if (v.indice !== undefined && v.indice !== '') validarValorPorContrato(v.indice, 'numero_int').erros.forEach((m) => erros.push({ local: locV, campo: 'indice', mensagem: m }));
        });

        /* 5) Comandos / Rotinas (comandos ou comandosInternos), cláusulas `- contrato:` e `## Contratos de Parametros` */
        const cmds = [].concat(Array.isArray(ctx.comandos) ? ctx.comandos : [], Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : []);
        const contratosCtx = Array.isArray(ctx.contratosParametros) ? ctx.contratosParametros : [];
        cmds.forEach((cmd) => {
            if (!cmd) return;
            const cid = cmd.id || cmd.nome || 'rotina';
            (Array.isArray(cmd.passos) ? cmd.passos : []).forEach((p, idxP) => {
                auditarContratoPasso(p, `${cid}() #${idxP + 1}`, cid, erros, avisos, contRef);
            });
            if (cmd.contrato) {
                contRef.n++;
                aplicarClausulasDeclarativasComando(cmd, cmd.contrato, 'erro', erros, avisos);
            }
            contratosCtx.forEach((ct) => {
                if (!ct || !ct.clausula) return;
                if (ct.escopo === 'contexto' || (ct.escopo === 'metodo' && (ct.alvo === '*' || ct.alvo === cid))) {
                    contRef.n++;
                    aplicarClausulasDeclarativasComando(cmd, ct.clausula, ct.severidade || 'erro', erros, avisos);
                }
            });
        });

        return { ok: erros.length === 0, totalVerificados: contRef.n, erros, avisos };
    }

    class JusGovAutomateStudioIntellisense {
        static get NULL_OBJECT() {
            return Object.freeze({
                carregarCatalogo: async () => ({ categorias: [] }),
                anexar: () => ({ destruir: () => { }, atualizarIdioma: () => { }, abrirWizard: () => { } }),
                validarExpressaoEstrita: () => ({ ok: true, erros: [], avisos: [], tipoFinal: 'any' }),
                abrirWizardFormula: () => null,
                inferirContratoPorRotulo: () => null,
                validarValorPorContrato: () => ({ ok: true, erros: [], avisos: [] }),
                anexarContratoCampo: () => null,
                auditarContratoContexto: () => ({ ok: true, totalVerificados: 0, erros: [], avisos: [] }),
                auditarComando: () => ({ ok: true, totalVerificados: 0, erros: [], avisos: [] }),
                auditarObjeto: () => ({ ok: true, erros: [], avisos: [] }),
                auditarVinculo: () => ({ ok: true, erros: [], avisos: [] }),
                validarSeletorPorTipo: () => ({ ok: true, erros: [], avisos: [] }),
                notificarCentralMensagens: () => false
            });
        }

        static carregarCatalogo() { return carregarCatalogoSSOT(); }
        static obterIndiceFuncoes() { return _indiceFuncoes; }
        static buscarFuncao(nome) { return buscarFuncao(nome); }
        static construirSnippetDeMascara(mascara) { return construirSnippetDeMascara(mascara); }
        static listarMembrosHierarquicos(alvo, ctxStudio, codigoFonte) { return listarMembrosHierarquicos(alvo, ctxStudio, codigoFonte); }
        static validarExpressaoEstrita(expr, tipoIni) { return validarExpressaoEstrita(expr, tipoIni); }
        static inferirTipoFluxo(expr, pos, tipoIni) { return inferirTipoFluxoAteCursor(expr, pos, tipoIni); }
        static inferirContratoPorRotulo(rotulo) { return inferirContratoPorRotulo(rotulo); }
        static validarValorPorContrato(val, spec, ops) { return validarValorPorContrato(val, spec, ops); }
        static anexarContratoCampo(inputEl, specOuRot, ops) { return anexarContratoCampo(inputEl, specOuRot, ops); }
        static auditarContratoContexto(ctx) { return auditarContratoContexto(ctx); }
        static auditarComando(cmd) { return auditarComando(cmd); }
        static auditarObjeto(ob, idFb) { return auditarObjeto(ob, idFb); }
        static auditarVinculo(v) { return auditarVinculo(v); }
        static validarSeletorPorTipo(expr, tp) { return validarSeletorPorTipo(expr, tp); }
        static notificarCentralMensagens(opcoes) { return notificarCentralMensagens(opcoes); }

        /**
         * Acopla IntelliSense orientado a esquema + Tab-Stops + Signature Help (pt_BR) + Validação Estrita
         * a um `<input>` ou `<textarea>` existente no Studio.
         */
        static anexar(inputEl, opcoes = {}) {
            if (!inputEl || typeof document === 'undefined') return JusGovAutomateStudioIntellisense.NULL_OBJECT.anexar();
            carregarCatalogoSSOT().catch(() => { });

            const hostWrap = opcoes.container || inputEl.parentElement || document.body;
            if (hostWrap && getComputedStyle(hostWrap).position === 'static') hostWrap.style.position = 'relative';
            const obterIdioma = () => (typeof opcoes.obterIdioma === 'function' ? opcoes.obterIdioma() : (opcoes.idioma || 'pt_BR'));
            const obterVars = () => (typeof opcoes.obterVariaveis === 'function' ? (opcoes.obterVariaveis() || []) : []);
            const obterCtx = () => (typeof opcoes.obterContexto === 'function' ? opcoes.obterContexto() : (opcoes.contexto || null));
            const tipoInicial = opcoes.tipoInicial || 'string';
            const modoCodigoMultilinha = Boolean(opcoes.multilinha || inputEl.tagName === 'TEXTAREA');
            const helpTarget = opcoes.helpBar || null;

            let popEl = null;
            let itensVisiveis = [];
            let idxSel = 0;
            let tabStops = null; /* { stops: [{ini,fim,arg,final}], atual: 0, ultimoLen: number } */
            let fecharTimer = null;

            const cancelarStops = () => { tabStops = null; };
            const fecharMenu = () => {
                if (popEl && popEl.parentNode) popEl.remove();
                popEl = null; itensVisiveis = []; idxSel = 0;
            };

            const selecionarStopAtual = () => {
                if (!tabStops || !tabStops.stops[tabStops.atual]) { cancelarStops(); return; }
                const st = tabStops.stops[tabStops.atual];
                inputEl.focus();
                inputEl.setSelectionRange(st.ini, st.fim);
                tabStops.ultimoLen = inputEl.value.length;
                if (st.final) { cancelarStops(); atualizarSignatureHelp(); return; }
                atualizarSignatureHelp();
                /* Se argumento ativo for enum ou boolean, abre automaticamente o dropdown restrito! */
                if (st.arg && ((st.arg.opcoes && st.arg.opcoes.length > 0) || st.arg.tipo === 'boolean')) {
                    abrirSugestoes(true);
                }
            };

            const atualizarSignatureHelp = () => {
                const pos = inputEl.selectionStart ?? inputEl.value.length;
                const ctxC = analisarContextoCursor(inputEl.value, pos);
                const idioma = obterIdioma();
                const valid = (!modoCodigoMultilinha && opcoes.validarTempoReal !== false)
                    ? validarExpressaoEstrita(inputEl.value, tipoInicial)
                    : { ok: true, erros: [], avisos: [], tipoFinal: inferirTipoFluxoAteCursor(inputEl.value, pos, tipoInicial) };

                if (!modoCodigoMultilinha && opcoes.validarTempoReal !== false) {
                    inputEl.style.borderColor = !valid.ok ? '#ef4444' : (valid.avisos.length > 0 ? '#f59e0b' : '');
                }

                if (!helpTarget) return;
                while (helpTarget.firstChild) helpTarget.removeChild(helpTarget.firstChild);

                if (ctxC.modo === 'arg' && ctxC.fnReg) {
                    const reg = ctxC.fnReg;
                    const isPt = !String(idioma).toLowerCase().startsWith('en');
                    const nm = formatarNomeIdioma(reg, idioma);
                    helpTarget.appendChild(criarEl('span', { color: reg.cor, fontWeight: '700' }, `[${reg.catNum}. ${reg.catTitulo.split(' (')[0]} · ${reg.inType}→${reg.outType}] `));
                    helpTarget.appendChild(criarEl('span', { color: '#f8fafc', fontWeight: '700' }, nm + '('));
                    (reg.args || []).forEach((a, idx) => {
                        if (idx > 0) helpTarget.appendChild(criarEl('span', { color: '#64748b' }, ', '));
                        const ativo = idx === ctxC.argIdx;
                        const rotA = `${isPt ? (a.nomePt || a.nome) : a.nome}${a.obrigatorio ? '' : '?'}: ${a.opcoes ? a.opcoes.join('|') : a.tipo}`;
                        helpTarget.appendChild(criarEl('span', ativo
                            ? { color: '#020617', background: '#fde047', padding: '0 4px', borderRadius: '3px', fontWeight: '700' }
                            : { color: '#94a3b8' }, rotA));
                    });
                    helpTarget.appendChild(criarEl('span', { color: '#f8fafc', fontWeight: '700' }, ')'));
                    const argAt = reg.args[ctxC.argIdx];
                    if (argAt && argAt.dicaPt) {
                        helpTarget.appendChild(criarEl('span', { color: '#e2e8f0', fontFamily: 'system-ui, sans-serif' }, ` - ${argAt.dicaPt}`));
                    } else {
                        helpTarget.appendChild(criarEl('span', { color: '#e2e8f0', fontFamily: 'system-ui, sans-serif' }, ` - ${reg.descricaoRapida}`));
                    }
                    if (tabStops) {
                        helpTarget.appendChild(criarEl('span', { color: '#38bdf8', fontSize: '10px' }, ' [Tab: próximo parâmetro · Esc: sair]'));
                    }
                } else if (!valid.ok && valid.erros.length > 0) {
                    helpTarget.appendChild(criarEl('span', { color: '#fca5a5', fontWeight: '700' }, '⚠ ' + valid.erros[0]));
                } else if (valid.avisos.length > 0) {
                    helpTarget.appendChild(criarEl('span', { color: '#fcd34d' }, '⚠ ' + valid.avisos[0]));
                } else {
                    const tp = inferirTipoFluxoAteCursor(inputEl.value, pos, tipoInicial);
                    helpTarget.appendChild(criarEl('span', { color: '#38bdf8', fontWeight: '700' }, `Fluxo: ${tp}`));
                    helpTarget.appendChild(criarEl('span', { color: '#94a3b8', fontFamily: 'system-ui, sans-serif' }, ' · Digite para autocompletar (592 funções · 90 categorias) · Ctrl+Espaço abre lista · Tab navega parâmetros · Ajuda sempre em pt_BR.'));
                }
            };

            const aplicarItemSelecionado = (item) => {
                if (!item) return;
                if (item.desabilitada) { notificarCentralMensagens({ nivel: 'warning', codigo: 'PERMISSAO_MANIFEST', origem: 'intellisense', mensagem: `Função indisponível: ${item.motivoDesab || 'permissão não habilitada na extensão'}.` }); fecharMenu(); return; }
                const val = inputEl.value;
                const pos = inputEl.selectionStart ?? val.length;
                const end = inputEl.selectionEnd ?? pos;
                const idioma = obterIdioma();

                if (item.tipoItem === 'enum_val' || item.tipoItem === 'var_val') {
                    const ctxC = analisarContextoCursor(val, pos);
                    const ini = (tabStops && tabStops.stops[tabStops.atual]) ? tabStops.stops[tabStops.atual].ini : (ctxC.modo === 'arg' ? ctxC.argStartPos : (ctxC.tokenIni ?? pos));
                    const fim = (tabStops && tabStops.stops[tabStops.atual]) ? tabStops.stops[tabStops.atual].fim : end;
                    const ins = item.inserir;
                    const novoVal = val.slice(0, ini) + ins + val.slice(fim);
                    const delta = ins.length - (fim - ini);
                    inputEl.value = novoVal;
                    if (tabStops && tabStops.stops[tabStops.atual]) {
                        tabStops.stops[tabStops.atual].fim = ini + ins.length;
                        for (let k = tabStops.atual + 1; k < tabStops.stops.length; k++) {
                            tabStops.stops[k].ini += delta; tabStops.stops[k].fim += delta;
                        }
                        tabStops.ultimoLen = novoVal.length;
                        tabStops.atual++;
                        fecharMenu();
                        if (typeof opcoes.aoAlterar === 'function') opcoes.aoAlterar(inputEl.value);
                        selecionarStopAtual();
                    } else {
                        const np = ini + ins.length;
                        inputEl.focus(); inputEl.setSelectionRange(np, np);
                        fecharMenu();
                        if (typeof opcoes.aoAlterar === 'function') opcoes.aoAlterar(inputEl.value);
                        atualizarSignatureHelp();
                    }
                    return;
                }

                /* ADR-229: Inserção com Máscara de Uso obrigatória + Tab-Stops para comandos básicos Marca v2.5 e membros hierárquicos */
                const ctxC = analisarContextoCursor(val, pos);
                if (item.tipoItem === 'marca_basico' || item.tipoItem === 'membro_obj') {
                    const iniM = (item.substituirAlvo && ctxC.alvoIni !== undefined) ? ctxC.alvoIni : (ctxC.tokenIni ?? pos);
                    const snipM = construirSnippetDeMascara(item.mascara || item.inserir || item.titulo);
                    const novoValM = val.slice(0, iniM) + snipM.texto + val.slice(end);
                    inputEl.value = novoValM;
                    fecharMenu();
                    if (typeof opcoes.aoAlterar === 'function') opcoes.aoAlterar(inputEl.value);
                    if (snipM.stops.length > 1) {
                        tabStops = { stops: snipM.stops.map((s) => ({ ini: iniM + s.ini, fim: iniM + s.fim, arg: s.arg || null, final: Boolean(s.final) })), atual: 0, ultimoLen: novoValM.length };
                        selecionarStopAtual();
                    } else {
                        const npM = iniM + snipM.texto.length;
                        inputEl.focus(); inputEl.setSelectionRange(npM, npM);
                        atualizarSignatureHelp();
                        if (snipM.texto.endsWith('.')) abrirSugestoes(true);
                    }
                    return;
                }
                /* Inserção de fórmula Pipe com Tab-Stops! */
                const ini = ctxC.modo === 'fn' ? (ctxC.tokenIni ?? pos) : pos;
                const snip = construirSnippetComStops(item.fnReg, idioma);
                const novoVal = val.slice(0, ini) + snip.texto + val.slice(end);
                inputEl.value = novoVal;
                fecharMenu();
                if (typeof opcoes.aoAlterar === 'function') opcoes.aoAlterar(inputEl.value);
                if (snip.stops.length > 1) {
                    tabStops = {
                        stops: snip.stops.map((s) => ({ ini: ini + s.ini, fim: ini + s.fim, arg: s.arg || null, final: Boolean(s.final) })),
                        atual: 0,
                        ultimoLen: novoVal.length
                    };
                    selecionarStopAtual();
                } else {
                    const np = ini + snip.texto.length;
                    inputEl.focus(); inputEl.setSelectionRange(np, np);
                    atualizarSignatureHelp();
                }
            };

            const abrirSugestoes = (forcarAberto = false) => {
                if (!_indiceFuncoes.length) { carregarCatalogoSSOT().then(() => { if (document.activeElement === inputEl) abrirSugestoes(forcarAberto); }); return; }
                const pos = inputEl.selectionStart ?? inputEl.value.length;
                const ctxC = analisarContextoCursor(inputEl.value, pos);
                const idioma = obterIdioma();
                const tipoFluxo = inferirTipoFluxoAteCursor(inputEl.value, pos, tipoInicial);
                let lista = [];

                if (ctxC.modo === 'membro' && ctxC.alvo) {
                    const resH = listarMembrosHierarquicos(ctxC.alvo, obterCtx(), inputEl.value);
                    const qMem = String(ctxC.termo || '').toLowerCase();
                    const filtradosM = (resH.itens || []).filter((it) => !qMem || it.nome.toLowerCase().includes(qMem) || it.resumo.toLowerCase().includes(qMem));
                    const corOrig = { self: '#38bdf8', parent: '#fbbf24', child: '#34d399' };
                    const bdgOrig = { self: 'PRÓPRIO', parent: 'PAI', child: 'FILHO' };
                    lista = filtradosM.slice(0, 40).map((m) => ({
                        tipoItem: 'membro_obj',
                        membroReg: m,
                        substituirAlvo: Boolean(m.mascara && (m.mascara.startsWith('obj.') || m.mascara.startsWith('tab.') || m.mascara.startsWith('DIALOG ') || m.mascara.startsWith('new ') || m.mascara.startsWith('@_') || m.mascara.startsWith('#_') || (m.tipoMembro === 'filho' && m.mascara.includes('.')))),
                        titulo: `${m.tipoMembro === 'atributo' ? '◆' : (m.tipoMembro === 'filho' ? '↳' : (m.tipoMembro === 'pai' ? '⬆' : 'ƒ'))} ${m.nome}`,
                        mascara: m.mascara,
                        sub: `[${m.grupoRotulo}] ${m.resumo} · Máscara: ${m.mascara.replace(/\$\{\d+:([^}]*)\}/g, '$1')}`,
                        cor: corOrig[m.origem] || '#7dd3fc',
                        badge: `${bdgOrig[m.origem] || 'MEM'} · ${m.retorno}`,
                        tip: `[${m.grupoRotulo}] ${m.assinatura}\nMáscara: ${m.mascara}\n${m.detalhe}\nEx.: ${m.exemplo}`
                    }));
                } else if (ctxC.modo === 'arg' && ctxC.fnReg) {
                    const argSpec = ctxC.fnReg.args[ctxC.argIdx];
                    const filtA = String(ctxC.argTexto || '').replace(/^["']|["']$/g, '').toLowerCase();
                    if (argSpec && argSpec.opcoes && argSpec.opcoes.length > 0) {
                        lista = argSpec.opcoes
                            .filter((o) => !filtA || o.toLowerCase().includes(filtA))
                            .map((o) => ({ tipoItem: 'enum_val', titulo: `"${o}"`, sub: `Opção permitida para ${argSpec.nomePt || argSpec.nome}`, inserir: `"${o}"`, cor: '#fbbf24', badge: 'ENUM' }));
                    } else if (argSpec && argSpec.tipo === 'boolean') {
                        lista = ['true', 'false']
                            .filter((o) => !filtA || o.includes(filtA))
                            .map((o) => ({ tipoItem: 'enum_val', titulo: o, sub: `Valor booleano (${argSpec.nomePt || argSpec.nome})`, inserir: o, cor: '#a78bfa', badge: 'BOOL' }));
                    } else if (ctxC.argTexto.startsWith('$') || ctxC.argTexto.startsWith('@') || ctxC.argTexto.startsWith('&')) {
                        const vs = obterVars();
                        lista = vs.filter((v) => v.toLowerCase().includes(ctxC.argTexto.toLowerCase())).slice(0, 20)
                            .map((v) => ({ tipoItem: 'var_val', titulo: v, sub: 'Variável / Objeto do contexto', inserir: v, cor: '#34d399', badge: 'CTX' }));
                    }
                } else {
                    const termo = String(ctxC.termo || '').trim().toLowerCase();
                    if (modoCodigoMultilinha && !forcarAberto && termo.length < 2) { fecharMenu(); return; }
                    if (termo.startsWith('$') || termo.startsWith('@') || termo.startsWith('&')) {
                        lista = obterVars().filter((v) => v.toLowerCase().includes(termo)).slice(0, 25)
                            .map((v) => ({ tipoItem: 'var_val', titulo: v, sub: 'Variável / Objeto do contexto', inserir: v, cor: '#34d399', badge: 'CTX' }));
                    } else {
                        /* ADR-229: Em editor de código Marca, incluir 100% do básico + máscaras obrigatórias + domínios raiz no autocompletar hierarquizado */
                        const listaBasicos = [];
                        if (modoCodigoMultilinha) {
                            const StdAj = (root && root.JusGovMarcaStdlibCryptoAmbiente) || null;
                            const catBas = (StdAj && typeof StdAj.obterCatalogoAjudaLinguagem === 'function') ? StdAj.obterCatalogoAjudaLinguagem() : [];
                            for (let b = 0; b < catBas.length; b++) {
                                const itB = catBas[b];
                                if (!itB) continue;
                                const hayB = `${itB.rotulo} ${itB.assinatura} ${itB.mascara} ${itB.resumo} ${itB.categoria}`.toLowerCase();
                                if (termo && !hayB.includes(termo)) continue;
                                const scB = !termo ? 120 : (String(itB.rotulo || '').toLowerCase().startsWith(termo) || String(itB.mascara || '').toLowerCase().startsWith(termo) ? 260 : 150);
                                listaBasicos.push({
                                    sc: scB,
                                    item: {
                                        tipoItem: 'marca_basico',
                                        basicoReg: itB,
                                        titulo: itB.rotulo,
                                        mascara: itB.mascara || itB.snippet || itB.assinatura,
                                        sub: `[${itB.hierarquia || itB.categoria}] ${itB.resumo}`,
                                        cor: '#c4b5fd',
                                        badge: `MARCA · ${itB.retorno || 'any'}`,
                                        tip: `[${itB.hierarquia || itB.categoria}] ${itB.assinatura}\nMáscara: ${itB.mascara || ''}\n${itB.detalhe || ''}\nEx.: ${itB.exemplo || ''}`
                                    }
                                });
                            }
                            ['text', 'regex', 'math', 'type', 'logic', 'list', 'obj', 'reflect', 'flow', 'web', 'dom', 'ui', 'tab', 'date', 'calendar', 'db', 'prefs', 'file', 'dialog', 'trigger', 'crypto', 'mask'].forEach((domNm) => {
                                if (!termo || domNm.startsWith(termo)) {
                                    listaBasicos.push({
                                        sc: termo && domNm.startsWith(termo) ? 230 : 95,
                                        item: {
                                            tipoItem: 'marca_basico',
                                            titulo: `${domNm}.`,
                                            mascara: `${domNm}.`,
                                            sub: `Domínio raiz ${domNm}.* (digite "." para listar atributos, funções, pais e filhos)`,
                                            cor: '#38bdf8',
                                            badge: 'DOMÍNIO',
                                            tip: `Objeto raiz ${domNm}.* - digite "." após "${domNm}" para expandir membros hierarquicamente.`
                                        }
                                    });
                                }
                            });
                            listaBasicos.sort((a, b) => b.sc - a.sc);
                        }
                        const ranqueados = [];
                        for (let i = 0; i < _indiceFuncoes.length; i++) {
                            const f = _indiceFuncoes[i];
                            if (f.disponivelNoStudio === false || !verificarPermissaoFuncaoManifest(f).habilitada) continue;
                            const nmAt = formatarNomeIdioma(f, idioma).toLowerCase();
                            const nmAlt = (String(idioma).toLowerCase().startsWith('en') ? f.ptId : f.enId).toLowerCase();
                            let score = 0;
                            if (!termo) {
                                score = (f.inType === tipoFluxo ? 50 : (f.inType === 'any' ? 20 : 5)) + (f.catNum <= 9 ? 25 : 0);
                            } else {
                                if (nmAt === termo || nmAlt === termo) score = 200;
                                else if (nmAt.startsWith(termo) || nmAlt.startsWith(termo)) score = 140;
                                else if (nmAt.includes(termo) || nmAlt.includes(termo)) score = 90;
                                else if (f.descricaoRapida.toLowerCase().includes(termo) || f.catTitulo.toLowerCase().includes(termo)) score = 45;
                                else continue;
                                if (f.inType === tipoFluxo) score += 35;
                                else if (f.inType === 'any') score += 10;
                            }
                            const pChkD = verificarPermissaoFuncaoManifest(f);
                            if (!pChkD.habilitada) score -= 120;
                            if (f.status.startsWith('🚫')) score -= 60;
                            ranqueados.push({ f, score });
                        }
                        ranqueados.sort((a, b) => b.score - a.score || a.f.catNum - b.f.catNum);
                        const pipesMap = ranqueados.slice(0, modoCodigoMultilinha ? 20 : 32).map(({ f }) => {
                            const pChkM = verificarPermissaoFuncaoManifest(f);
                            const stIco = pChkM.habilitada ? f.status.split(' ')[0] : '🔒';
                            const altNm = String(idioma).toLowerCase().startsWith('en') ? f.ptId : f.enId;
                            return {
                                tipoItem: 'fn',
                                fnReg: f,
                                titulo: formatarAssinatura(f, idioma),
                                desabilitada: !pChkM.habilitada,
                                motivoDesab: !pChkM.habilitada ? `Requer permissão "${pChkM.faltantes.join(', ')}" habilitada na extensão` : '',
                                sub: !pChkM.habilitada ? `🔒 Indisponível (requer permissão ${pChkM.faltantes.join(', ')})` : f.descricaoRapida,
                                cor: f.cor,
                                badge: `${stIco} ${f.inType}→${f.outType}`,
                                tip: `[${f.catNum}. ${f.catTitulo}] ${formatarAssinatura(f, idioma)} (alias: ${altNm})\n${f.descricao}\nEx.: ${f.exemplo}\nStatus: ${f.status}`
                            };
                        });
                        lista = listaBasicos.slice(0, 18).map((x) => x.item).concat(pipesMap);
                    }
                }

                if (lista.length === 0) { fecharMenu(); return; }
                fecharMenu();
                itensVisiveis = lista; idxSel = 0;

                /* UX-112: Autocomplete ocupa o espaco disponivel de forma compacta sem ocultar palavras das explicacoes */
                const menu = criarEl('div', {
                    position: 'absolute', top: '100%', left: '0', marginTop: '2px',
                    width: 'max-content', minWidth: '100%', maxWidth: 'min(92vw, 980px)',
                    maxHeight: '340px', overflowY: 'auto', overflowX: 'hidden', zIndex: '10050',
                    background: 'var(--st-surface, #0f172a)', border: '1px solid var(--st-border, #475569)',
                    borderRadius: '6px', boxShadow: '0 12px 28px rgba(0,0,0,0.55)', padding: '4px', boxSizing: 'border-box'
                });
                const hdr = criarEl('div', {
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 6px',
                    fontSize: '10px', color: '#94a3b8', borderBottom: '1px solid #1e293b', marginBottom: '2px'
                });
                hdr.appendChild(criarEl('span', { color: '#38bdf8', fontWeight: '700' }, `⚡ IntelliSense (${idioma}) · Tipo no cursor: ${tipoFluxo}`));
                hdr.appendChild(criarEl('span', {}, '↑↓ Navegar · Enter/Tab Inserir · Esc Fechar'));
                menu.appendChild(hdr);

                const rowsDom = [];
                const pintarSelecao = () => {
                    rowsDom.forEach((r, idx) => { r.style.background = idx === idxSel ? 'rgba(56,189,248,0.22)' : 'transparent'; });
                    if (rowsDom[idxSel] && rowsDom[idxSel].scrollIntoView) rowsDom[idxSel].scrollIntoView({ block: 'nearest' });
                    const itAt = itensVisiveis[idxSel];
                    if (itAt && helpTarget && itAt.fnReg) {
                        const f = itAt.fnReg;
                        while (helpTarget.firstChild) helpTarget.removeChild(helpTarget.firstChild);
                        helpTarget.appendChild(criarEl('strong', { color: f.cor }, `[${f.catNum}. ${f.catTitulo.split(' (')[0]}] ${itAt.titulo}`));
                        helpTarget.appendChild(criarEl('span', { color: '#e2e8f0', fontFamily: 'system-ui, sans-serif' }, ` - ${f.descricaoRapida}`));
                        helpTarget.appendChild(criarEl('span', { color: '#fde68a' }, ` Ex.: ${f.exemplo.replace(/`/g, '')}`));
                    } else if (itAt && helpTarget && (itAt.basicoReg || itAt.membroReg)) {
                        const bR = itAt.basicoReg || itAt.membroReg;
                        while (helpTarget.firstChild) helpTarget.removeChild(helpTarget.firstChild);
                        helpTarget.appendChild(criarEl('strong', { color: itAt.cor || '#c4b5fd' }, `[${bR.hierarquia || bR.grupoRotulo || bR.categoria || 'Marca'}] ${bR.assinatura || itAt.titulo}`));
                        helpTarget.appendChild(criarEl('span', { color: '#7dd3fc' }, ` · Máscara: ${String(bR.mascara || '').replace(/\n/g, ' ⏎ ')}`));
                        helpTarget.appendChild(criarEl('span', { color: '#e2e8f0', fontFamily: 'system-ui, sans-serif' }, ` - ${bR.resumo || ''}`));
                        if (bR.exemplo) helpTarget.appendChild(criarEl('span', { color: '#fde68a' }, ` Ex.: ${String(bR.exemplo).split('\n')[0]}`));
                    }
                };

                lista.forEach((it, idx) => {
                    const row = criarEl('div', {
                        padding: '3px 7px', cursor: 'pointer', borderRadius: '4px',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px',
                        fontSize: '11px', fontFamily: 'Consolas, monospace', color: '#f8fafc'
                    });
                    if (it.tip) row.title = it.tip;
                    const esq = criarEl('div', { display: 'flex', alignItems: 'baseline', gap: '8px', minWidth: '0', flex: '1', flexWrap: 'wrap' });
                    esq.appendChild(criarEl('strong', { color: it.cor, flexShrink: '0', whiteSpace: 'nowrap' }, it.titulo));
                    esq.appendChild(criarEl('span', { fontSize: '10.5px', fontFamily: 'system-ui, sans-serif', color: '#cbd5e1', whiteSpace: 'normal', overflowWrap: 'anywhere', lineHeight: '1.3', flex: '1 1 260px' }, it.sub));
                    row.appendChild(esq);
                    row.appendChild(criarEl('span', { fontSize: '9.5px', color: '#cbd5e1', background: '#1e293b', padding: '1px 5px', borderRadius: '3px', flexShrink: '0' }, it.badge));
                    row.addEventListener('mouseenter', () => { idxSel = idx; pintarSelecao(); });
                    row.addEventListener('mousedown', (ev) => { ev.preventDefault(); aplicarItemSelecionado(it); });
                    rowsDom.push(row);
                    menu.appendChild(row);
                });

                popEl = menu;
                hostWrap.appendChild(menu);
                /* UX-112: Ajusta deslocamento horizontal caso o menu expandido ultrapasse a borda direita da viewport */
                try {
                    const rMenu = menu.getBoundingClientRect();
                    const vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1280;
                    if (rMenu && rMenu.right > vw - 12) {
                        const desvio = Math.min(rMenu.left - 12, rMenu.right - (vw - 12));
                        if (desvio > 0) menu.style.left = `-${Math.round(desvio)}px`;
                    }
                } catch (_) { }
                abrirSugestoes._repintar = pintarSelecao;
                pintarSelecao();
            };

            const onInput = () => {
                /* Ajusta offsets dos Tab-Stops dinamicamente enquanto o usuário edita o parâmetro atual! */
                if (tabStops && tabStops.stops[tabStops.atual]) {
                    const delta = inputEl.value.length - tabStops.ultimoLen;
                    if (delta !== 0) {
                        tabStops.stops[tabStops.atual].fim = Math.max(tabStops.stops[tabStops.atual].ini, tabStops.stops[tabStops.atual].fim + delta);
                        for (let k = tabStops.atual + 1; k < tabStops.stops.length; k++) {
                            tabStops.stops[k].ini += delta;
                            tabStops.stops[k].fim += delta;
                        }
                        tabStops.ultimoLen = inputEl.value.length;
                    }
                }
                if (typeof opcoes.aoAlterar === 'function') opcoes.aoAlterar(inputEl.value);
                atualizarSignatureHelp();
                abrirSugestoes(false);
            };

            const onKeyDown = (ev) => {
                if (ev.ctrlKey && ev.code === 'Space') {
                    ev.preventDefault();
                    abrirSugestoes(true);
                    return;
                }
                if (popEl && itensVisiveis.length > 0) {
                    if (ev.key === 'ArrowDown') { ev.preventDefault(); idxSel = (idxSel + 1) % itensVisiveis.length; abrirSugestoes._repintar ? abrirSugestoes._repintar() : null; const rs = popEl.children; for (let i = 1; i < rs.length; i++) rs[i].style.background = (i - 1 === idxSel) ? 'rgba(56,189,248,0.22)' : 'transparent'; if (rs[idxSel + 1]) rs[idxSel + 1].scrollIntoView({ block: 'nearest' }); return; }
                    if (ev.key === 'ArrowUp') { ev.preventDefault(); idxSel = (idxSel - 1 + itensVisiveis.length) % itensVisiveis.length; const rs = popEl.children; for (let i = 1; i < rs.length; i++) rs[i].style.background = (i - 1 === idxSel) ? 'rgba(56,189,248,0.22)' : 'transparent'; if (rs[idxSel + 1]) rs[idxSel + 1].scrollIntoView({ block: 'nearest' }); return; }
                    if (ev.key === 'Enter' || (ev.key === 'Tab' && !ev.shiftKey)) {
                        ev.preventDefault();
                        aplicarItemSelecionado(itensVisiveis[idxSel]);
                        return;
                    }
                    if (ev.key === 'Escape') { ev.preventDefault(); fecharMenu(); return; }
                }
                if (tabStops) {
                    if (ev.key === 'Tab') {
                        ev.preventDefault();
                        tabStops.atual = ev.shiftKey ? Math.max(0, tabStops.atual - 1) : (tabStops.atual + 1);
                        selecionarStopAtual();
                        return;
                    }
                    if (ev.key === 'Escape') { ev.preventDefault(); cancelarStops(); atualizarSignatureHelp(); return; }
                }
            };

            const onFocus = () => {
                if (fecharTimer) clearTimeout(fecharTimer);
                atualizarSignatureHelp();
                if (!modoCodigoMultilinha) abrirSugestoes(true);
            };
            const onBlur = () => { fecharTimer = setTimeout(() => { fecharMenu(); }, 180); };
            const onClickOrKeyUp = (ev) => {
                if (ev.key && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(ev.key)) return;
                atualizarSignatureHelp();
            };

            inputEl.addEventListener('input', onInput);
            inputEl.addEventListener('keydown', onKeyDown);
            inputEl.addEventListener('focus', onFocus);
            inputEl.addEventListener('blur', onBlur);
            inputEl.addEventListener('click', onClickOrKeyUp);
            inputEl.addEventListener('keyup', onClickOrKeyUp);

            return {
                atualizarIdioma: () => { atualizarSignatureHelp(); },
                abrirWizard: () => JusGovAutomateStudioIntellisense.abrirWizardFormula({
                    idioma: obterIdioma(),
                    variaveis: obterVars(),
                    onInserir: (formulaGerada) => {
                        const val = inputEl.value.trim();
                        if (modoCodigoMultilinha) {
                            const s = inputEl.selectionStart ?? inputEl.value.length;
                            const e = inputEl.selectionEnd ?? s;
                            inputEl.value = inputEl.value.slice(0, s) + formulaGerada + inputEl.value.slice(e);
                            inputEl.focus(); inputEl.setSelectionRange(s + formulaGerada.length, s + formulaGerada.length);
                        } else {
                            inputEl.value = val ? `${val} | ${formulaGerada}` : formulaGerada;
                            inputEl.focus();
                        }
                        if (typeof opcoes.aoAlterar === 'function') opcoes.aoAlterar(inputEl.value);
                        atualizarSignatureHelp();
                    }
                }),
                destruir: () => {
                    fecharMenu(); cancelarStops();
                    inputEl.removeEventListener('input', onInput);
                    inputEl.removeEventListener('keydown', onKeyDown);
                    inputEl.removeEventListener('focus', onFocus);
                    inputEl.removeEventListener('blur', onBlur);
                    inputEl.removeEventListener('click', onClickOrKeyUp);
                    inputEl.removeEventListener('keyup', onClickOrKeyUp);
                }
            };
        }

        /**
         * Wizard Visual Dinâmico orientado ao mesmo contrato (`args`) de `catalogo-funcoes-pipe.json`.
         * Permite navegar pelos 12 Macro-Grupos e 90 Categorias (592 funções), alternar pt_BR/en_US,
         * preencher argumentos tipados (input numérico, select fechado para enum, variáveis do contexto)
         * e inserir a fórmula validada no editor.
         */
        static async abrirWizardFormula(opcoes = {}) {
            if (typeof document === 'undefined') return null;
            await carregarCatalogoSSOT();
            const prev = document.getElementById('jusgov-modal-wizard-pipe');
            if (prev) prev.remove();

            let idioma = opcoes.idioma || 'pt_BR';
            let macroSel = 'TODOS';
            let busca = '';
            let fnSelecionada = _indiceFuncoes[0] || null;
            const varsCtx = Array.isArray(opcoes.variaveis) ? opcoes.variaveis : [];

            const overlay = criarEl('div', {
                position: 'fixed', inset: '0', zIndex: '2147483640', background: 'rgba(2,6,23,0.72)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
            });
            overlay.id = 'jusgov-modal-wizard-pipe';
            const card = criarEl('div', {
                width: 'min(920px, 96vw)', maxHeight: '86vh', background: '#0f172a', color: '#f8fafc',
                border: '1px solid #334155', borderRadius: '10px', boxShadow: '0 20px 50px rgba(0,0,0,0.65)',
                display: 'flex', flexDirection: 'column', overflow: 'hidden', fontFamily: 'system-ui, sans-serif'
            });

            /* Cabeçalho do Wizard */
            const topo = criarEl('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid #1e293b', background: '#020617' });
            topo.appendChild(criarEl('strong', { color: '#38bdf8', fontSize: '13px' }, `🪄 Wizard de Fórmulas Pipe - 90 Categorias (${_indiceFuncoes.length} Funções · Help em pt_BR)`));
            const ctrlsTopo = criarEl('div', { display: 'flex', gap: '6px', alignItems: 'center' });
            const btnLang = criarEl('button', { background: '#1e293b', color: '#38bdf8', border: '1px solid #334155', borderRadius: '5px', padding: '4px 8px', cursor: 'pointer', fontSize: '11px' }, idioma === 'en_US' ? '🇺🇸 en_US ⇄ pt_BR' : '🇧🇷 pt_BR ⇄ en_US');
            /* UX-108: Botao × pequeno padrao no canto superior direito */
            const btnFechar = criarEl('button', { width: '22px', height: '22px', minWidth: '22px', padding: '0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', color: '#94a3b8', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '14px', lineHeight: '1' }, '×');
            btnFechar.type = 'button'; btnFechar.title = 'Fechar (Esc)'; btnFechar.setAttribute('aria-label', 'Fechar');
            /* UI-19: Fechamento limpo via botao, backdrop ou tecla Escape */
            const onEscModalInt = (evEsc) => {
                if (evEsc && evEsc.key === 'Escape') {
                    evEsc.preventDefault();
                    evEsc.stopPropagation();
                    fecharModalInt();
                }
            };
            const fecharModalInt = () => {
                document.removeEventListener('keydown', onEscModalInt, true);
                if (overlay.parentNode) overlay.remove();
            };
            btnFechar.onclick = fecharModalInt;
            ctrlsTopo.appendChild(btnLang); ctrlsTopo.appendChild(btnFechar);
            topo.appendChild(ctrlsTopo);
            card.appendChild(topo);

            /* Barra de filtros: Macro-Grupo + Busca */
            const filtros = criarEl('div', { display: 'flex', gap: '8px', padding: '8px 14px', borderBottom: '1px solid #1e293b', background: '#0b1120' });
            const selMacro = criarEl('select', { background: '#1e293b', color: '#f8fafc', border: '1px solid #334155', borderRadius: '5px', padding: '5px 8px', fontSize: '11.5px', maxWidth: '300px' });
            const macrosUnicos = ['TODOS'].concat(Array.from(new Set(_indiceFuncoes.map((f) => f.macroGrupo))).sort());
            macrosUnicos.forEach((m) => { const o = document.createElement('option'); o.value = m; o.textContent = m === 'TODOS' ? '📦 Todos os Macro-Grupos (A..L)' : m; selMacro.appendChild(o); });
            const inpBusca = criarEl('input', { flex: '1', background: '#1e293b', color: '#f8fafc', border: '1px solid #334155', borderRadius: '5px', padding: '5px 9px', fontSize: '12px' });
            inpBusca.placeholder = 'Filtrar função por nome (pt_BR ou en_US), categoria ou descrição...';
            filtros.appendChild(selMacro); filtros.appendChild(inpBusca);
            card.appendChild(filtros);

            /* Corpo 2 colunas: Lista de funções à esquerda + Formulário Tipado à direita */
            const corpo = criarEl('div', { display: 'grid', gridTemplateColumns: '1fr 1.15fr', flex: '1', minHeight: '360px', overflow: 'hidden' });
            const colLista = criarEl('div', { overflowY: 'auto', borderRight: '1px solid #1e293b', padding: '6px' });
            const colForm = criarEl('div', { overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' });
            corpo.appendChild(colLista); corpo.appendChild(colForm);
            card.appendChild(corpo);

            const renderForm = () => {
                while (colForm.firstChild) colForm.removeChild(colForm.firstChild);
                if (!fnSelecionada) { colForm.appendChild(criarEl('div', { color: '#94a3b8' }, 'Selecione uma função à esquerda.')); return; }
                const f = fnSelecionada;
                const altNm = idioma === 'en_US' ? f.ptId : f.enId;
                colForm.appendChild(criarEl('div', { fontSize: '11px', color: f.cor, fontWeight: '700' }, `${f.catNum}. ${f.catTitulo} · Fluxo: ${f.inType} → ${f.outType} · ${f.status}`));
                colForm.appendChild(criarEl('div', { fontSize: '14px', fontFamily: 'Consolas, monospace', color: '#f8fafc', fontWeight: '700' }, `${formatarAssinatura(f, idioma)}  (alias: ${altNm})`));
                colForm.appendChild(criarEl('div', { fontSize: '12px', color: '#cbd5e1', lineHeight: '1.4' }, f.descricao));
                colForm.appendChild(criarEl('div', { fontSize: '11px', fontFamily: 'Consolas, monospace', color: '#fde68a', background: '#020617', padding: '6px 8px', borderRadius: '5px', border: '1px solid #1e293b' }, 'Ex.: ' + f.exemplo.replace(/`/g, '')));
                if (!f.status.startsWith('✅') && f.motivoStatus) {
                    colForm.appendChild(criarEl('div', { fontSize: '11px', color: f.status.startsWith('🚫') ? '#fca5a5' : '#fcd34d', background: 'rgba(245,158,11,0.1)', padding: '6px 8px', borderRadius: '5px' }, f.motivoStatus));
                }

                const valoresArgs = (f.args || []).map((a) => (a.obrigatorio ? (a.placeholder || '') : ''));
                const previewEl = criarEl('div', { fontFamily: 'Consolas, monospace', fontSize: '12px', color: '#38bdf8', background: '#020617', padding: '8px 10px', borderRadius: '5px', border: '1px solid #334155' });

                const montarFormula = () => {
                    const nm = formatarNomeIdioma(f, idioma);
                    if (!f.args || f.args.length === 0) return nm;
                    let ultPreenchido = -1;
                    valoresArgs.forEach((v, i) => { if (String(v || '').trim() !== '') ultPreenchido = i; });
                    if (ultPreenchido < 0) return f.minArgs > 0 ? `${nm}(${f.args.slice(0, f.minArgs).map((a) => a.placeholder).join(', ')})` : nm;
                    const ps = [];
                    for (let i = 0; i <= ultPreenchido; i++) {
                        const raw = String(valoresArgs[i] || '').trim();
                        const sp = f.args[i];
                        if (!raw) { ps.push(sp.placeholder || '""'); continue; }
                        if (/^[$@&]/.test(raw) || raw === 'true' || raw === 'false' || /^-?\d+(?:\.\d+)?$/.test(raw) || /^["'\[\{]/.test(raw) || sp.tipo === 'expr') ps.push(raw);
                        else ps.push(JSON.stringify(raw));
                    }
                    return `${nm}(${ps.join(', ')})`;
                };
                const atualizarPrev = () => { previewEl.textContent = montarFormula(); };

                (f.args || []).forEach((a, idx) => {
                    const grp = criarEl('div', { display: 'flex', flexDirection: 'column', gap: '3px' });
                    grp.appendChild(criarEl('label', { fontSize: '11px', color: '#e2e8f0', fontWeight: '600' }, `${a.nomePt || a.nome} (${a.tipo}${a.obrigatorio ? ' · obrigatório' : ' · opcional'}) - ${a.dicaPt}`));
                    let ctrl;
                    if (a.opcoes && a.opcoes.length > 0) {
                        ctrl = criarEl('select', { background: '#1e293b', color: '#f8fafc', border: '1px solid #334155', borderRadius: '4px', padding: '5px 7px', fontSize: '12px' });
                        if (!a.obrigatorio) { const o0 = document.createElement('option'); o0.value = ''; o0.textContent = '(omitir / padrão)'; ctrl.appendChild(o0); }
                        a.opcoes.forEach((op) => { const o = document.createElement('option'); o.value = JSON.stringify(op); o.textContent = op; ctrl.appendChild(o); });
                        ctrl.value = valoresArgs[idx];
                        ctrl.onchange = () => { valoresArgs[idx] = ctrl.value; atualizarPrev(); };
                    } else if (a.tipo === 'boolean') {
                        ctrl = criarEl('select', { background: '#1e293b', color: '#f8fafc', border: '1px solid #334155', borderRadius: '4px', padding: '5px 7px', fontSize: '12px' });
                        [['', '(padrão)'], ['true', 'true'], ['false', 'false']].forEach(([v, r]) => { const o = document.createElement('option'); o.value = v; o.textContent = r; ctrl.appendChild(o); });
                        ctrl.onchange = () => { valoresArgs[idx] = ctrl.value; atualizarPrev(); };
                    } else {
                        ctrl = criarEl('input', { background: '#1e293b', color: '#f8fafc', border: '1px solid #334155', borderRadius: '4px', padding: '5px 8px', fontSize: '12px', fontFamily: 'Consolas, monospace' });
                        ctrl.type = 'text';
                        ctrl.placeholder = a.placeholder || '';
                        ctrl.value = valoresArgs[idx];
                        if (varsCtx.length > 0) {
                            const dlId = 'jg-wiz-vars-' + idx;
                            const dl = document.createElement('datalist'); dl.id = dlId;
                            varsCtx.slice(0, 40).forEach((v) => { const o = document.createElement('option'); o.value = v; dl.appendChild(o); });
                            grp.appendChild(dl); ctrl.setAttribute('list', dlId);
                        }
                        ctrl.oninput = () => { valoresArgs[idx] = ctrl.value; atualizarPrev(); };
                    }
                    grp.appendChild(ctrl);
                    colForm.appendChild(grp);
                });

                colForm.appendChild(criarEl('div', { fontSize: '10.5px', color: '#94a3b8' }, 'Fórmula gerada:'));
                colForm.appendChild(previewEl);
                atualizarPrev();

                const permWz = verificarPermissaoFuncaoManifest(f);
                if (!permWz.habilitada) {
                    colForm.appendChild(criarEl('div', { fontSize: '11px', color: '#fca5a5', background: 'rgba(127,29,29,0.35)', border: '1px solid #ef4444', padding: '6px 8px', borderRadius: '5px' }, `🔒 Função indisponível dinamicamente: a permissão "${permWz.faltantes.join(', ')}" não está habilitada na extensão atual.`));
                }
                const btnIns = criarEl('button', {
                    background: '#0284c7', color: '#fff', border: 'none', borderRadius: '6px', padding: '8px 14px',
                    cursor: 'pointer', fontWeight: '700', fontSize: '12px', alignSelf: 'flex-end'
                }, '✓ Inserir Fórmula no Campo');
                if (!permWz.habilitada) {
                    btnIns.disabled = true;
                    btnIns.style.opacity = '0.45';
                    btnIns.style.cursor = 'not-allowed';
                    btnIns.textContent = '🔒 Permissão Não Habilitada';
                } else {
                    btnIns.onclick = () => {
                        if (typeof opcoes.onInserir === 'function') opcoes.onInserir(montarFormula());
                        fecharModalInt();
                    };
                }
                colForm.appendChild(btnIns);
            };

            const renderLista = () => {
                while (colLista.firstChild) colLista.removeChild(colLista.firstChild);
                const q = busca.trim().toLowerCase();
                const filt = _indiceFuncoes.filter((f) => {
                    if (f.disponivelNoStudio === false || !verificarPermissaoFuncaoManifest(f).habilitada) return false;
                    if (macroSel !== 'TODOS' && f.macroGrupo !== macroSel) return false;
                    if (!q) return true;
                    return f.enId.toLowerCase().includes(q) || f.ptId.toLowerCase().includes(q)
                        || f.descricaoRapida.toLowerCase().includes(q) || f.catTitulo.toLowerCase().includes(q);
                });
                let ultCat = -1;
                filt.slice(0, 220).forEach((f) => {
                    if (f.catNum !== ultCat) {
                        ultCat = f.catNum;
                        colLista.appendChild(criarEl('div', { fontSize: '10px', fontWeight: '700', color: f.cor, padding: '5px 6px 2px', borderBottom: '1px solid #1e293b' }, `${f.catNum}. ${f.catTitulo}`));
                    }
                    const row = criarEl('div', {
                        padding: '4px 7px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px',
                        display: 'flex', justifyContent: 'space-between', gap: '6px',
                        background: fnSelecionada === f ? 'rgba(56,189,248,0.2)' : 'transparent'
                    });
                    row.appendChild(criarEl('span', { fontFamily: 'Consolas, monospace', color: '#f8fafc', fontWeight: '600' }, formatarNomeIdioma(f, idioma)));
                    const pWzL = verificarPermissaoFuncaoManifest(f);
                    if (!pWzL.habilitada) row.style.opacity = '0.5';
                    row.appendChild(criarEl('span', { fontSize: '10px', color: pWzL.habilitada ? '#94a3b8' : '#fca5a5' }, `${pWzL.habilitada ? f.status.split(' ')[0] : '🔒'} ${f.inType}→${f.outType}`));
                    row.onclick = () => { fnSelecionada = f; renderLista(); renderForm(); };
                    colLista.appendChild(row);
                });
            };

            btnLang.onclick = () => {
                idioma = idioma === 'en_US' ? 'pt_BR' : 'en_US';
                btnLang.textContent = idioma === 'en_US' ? '🇺🇸 en_US ⇄ pt_BR' : '🇧🇷 pt_BR ⇄ en_US';
                renderLista(); renderForm();
            };
            selMacro.onchange = () => { macroSel = selMacro.value; renderLista(); };
            inpBusca.oninput = () => { busca = inpBusca.value; renderLista(); };
            overlay.onclick = (ev) => { if (ev.target === overlay) fecharModalInt(); };
            document.addEventListener('keydown', onEscModalInt, true);

            card.appendChild(corpo);
            overlay.appendChild(card);
            /* UI-19: Montagem do modal IntelliSense na raiz HTML (documentElement) */
            (document.documentElement || document.body).appendChild(overlay);
            renderLista(); renderForm();
            inpBusca.focus();
            return overlay;
        }
    }

    /* ADR-214: Encapsula METODOS_CANONICOS_OBJETO_GUIA dentro da classe sem vazamento de const global */
    JusGovAutomateStudioIntellisense.METODOS_CANONICOS_OBJETO_GUIA = Object.freeze({
        objeto: Object.freeze(['state', 'estado', 'isLoading', 'hasTheme', 'matchesCss', 'matchesXpath', 'on', 'bind', 'bindEvent', 'onAppear', 'onDisappear', 'watch', 'waitAndSync']),
        guia: Object.freeze(['title', 'titulo', 'url', 'status', 'searchText', 'buscarTexto', 'readObject', 'lerObjeto', 'waitChanged', 'aguardarMudanca', 'watch', 'observar', 'on', 'bind', 'bindEvent'])
    });

    return JusGovAutomateStudioIntellisense;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_studio_intellisense";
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
            origem: "src/mod-automate/automate-studio-intellisense.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));

