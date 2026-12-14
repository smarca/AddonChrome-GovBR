/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/stdlib-crypto-ambiente.js
- Hash: da791e868b857b31fa934de68148e0a3
- Sign: 13d8978734a0a00e3e791cb82c6a909502b55c24d4e99f5924d8e8a51da9107a
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/stdlib-crypto-ambiente.js
 * - Classe Exportada: JusGovMarcaStdlibCryptoAmbiente (self.JusGovMarcaStdlibCryptoAmbiente)
 * - Responsabilidade: Biblioteca padrão completa da linguagem Marca mapeada diretamente sobre
 *   o JavaScript hospedeiro, Web Crypto API e Timezone real do sistema (100% MV3 CSP-safe):
 *   (1) Timezone & Data/Hora/Tempo/Timestamp (`date.*` / `time.*` — soma, subtração, diferenças
 *       em ms/seg/min/horas/dias/semanas/meses/anos, formatação local e parse BR/ISO);
 *   (2) Máscaras e extração em texto (`mask.*` — datas, horas, CPF/CNPJ com DV, CNJ, e-mail,
 *       CEP, moeda, só números, só letras, alfanumérico);
 *   (3) Booleanas & Tipos (`bool.*` — and, or, xor, nand, nor, not, all, any, none, isEmpty, ifElse);
 *   (4) Strings, Palavras e Regex (`str.*` / `regex.*`);
 *   (5) Matemática completa de calculadora + JS nativo (`math.*` + `parseBr`);
 *   (6) Criptografia (`crypto.md5`, `sha1/256/384/512`, `hmacSha256`, `aesEncrypt/Decrypt`, `uuid`, `base64`, `hex`);
 *   (7) Variáveis de Ambiente auto-mapeadas (`construirAmbienteSistema`) + Catálogo Único de Ajuda
 *       (`carregarCatalogoAjudaDefinicao`, reutilizando `definicao-linguagem-marca.json` sem redundância).
 * - Referências: ROOT-00 (CWS MV3), ROOT-24 (0.0.0-dev), ROOT-25 (Zero Bytecode), ADR-085, ADR-086, ARQ-115, ARQ-117.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaStdlibCryptoAmbiente = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const CATALOGO_AJUDA_FALLBACK = [{"id": "if_else", "categoria": "Fluxo & Controle", "rotulo": "if / else", "assinatura": "if (condicao) { ... } else { ... }", "resumo": "Executa um bloco conforme condição booleana.", "detalhe": "Avalia a condição (suporta operadores ===, !==, <, >, &&, ||, !, @Obj.exists). Se verdadeira executa o bloco principal; caso contrário executa o ramo else.", "exemplo": "if (@_Obj_Botao.exists && !bool.isEmpty($_v_Texto)) {\n  await web.smartClick(@_Obj_Botao);\n} else {\n  status(\"Aguardando\");\n}", "snippet": "if ($_v_Condicao) {\n  \n} else {\n  \n}\n"}, {"id": "while_loop", "categoria": "Fluxo & Controle", "rotulo": "while", "assinatura": "while (condicao) max=N { ... }", "resumo": "Repete enquanto a condição for verdadeira, com trava anti-loop.", "detalhe": "Executa repetidamente até a condição falhar, atingir break ou atingir o limite de segurança max=N. Suporta continue e return.", "exemplo": "let i = 0;\nwhile (i < 5) max=20 {\n  i += 1;\n}", "snippet": "while ($_v_Cond) max=20 {\n  \n}\n"}, {"id": "for_loop", "categoria": "Fluxo & Controle", "rotulo": "for", "assinatura": "for (let i = 0; i < n; i++) { ... }", "resumo": "Laço contado clássico ou for..of com escopo isolado por iteração.", "detalhe": "Suporta for (init; test; update) e for (const item of lista). Variáveis declaradas com let/const no cabeçalho são destruídas automaticamente ao sair do laço.", "exemplo": "for (let i = 1; i <= 3; i++) {\n  status(\"Item \" + i);\n}", "snippet": "for (let i = 0; i < 5; i++) {\n  \n}\n"}, {"id": "func_call", "categoria": "Fluxo & Controle", "rotulo": "function / chamada", "assinatura": "function nome(a, b = 1) { return ...; }", "resumo": "Declara função assíncrona com locais isoladas por UUID e chama com await.", "detalhe": "Cada execução cria um escopo local dinâmico isolado por UUID. Sub-funções chamadas enxergam as locais da chamadora; ao sair da função, todas as locais são destruídas.", "exemplo": "function somar(a, b = 0) {\n  return math.add(a, b);\n}\nconst r = await somar(10, 5);", "snippet": "function minhaFuncao(param) {\n  return param;\n}\nconst $_res = await minhaFuncao(\"ok\");\n"}, {"id": "parallel_seq", "categoria": "Fluxo & Controle", "rotulo": "parallel / sequencial", "assinatura": "parallel(mode=\"allSettled\") { branch { ... } branch { ... } }", "resumo": "Executa ramos concorrentes com locais isoladas vs. execução sequencial.", "detalhe": "Instruções normais rodam em sequência (uma após a outra com await). Dentro de parallel { branch {} }, os ramos executam concorrentemente com UUIDs locais independentes para evitar colisão de variáveis como x, y ou i.", "exemplo": "parallel(mode=\"allSettled\", timeoutMs=10000) {\n  branch { const x = await tarefaA(); }\n  branch { const x = await tarefaB(); }\n}", "snippet": "parallel(mode=\"allSettled\", timeoutMs=15000) {\n  branch {\n    \n  }\n  branch {\n    \n  }\n}\n"}, {"id": "try_catch", "categoria": "Fluxo & Controle", "rotulo": "try / catch / finally", "assinatura": "try { ... } catch (err) { ... } finally { ... }", "resumo": "Captura exceções sem derrubar a automação e garante limpeza no finally.", "detalhe": "O bloco catch recebe o objeto de erro estruturado (message, type, codigo). O bloco finally sempre executa, mesmo com return, break ou throw.", "exemplo": "try {\n  await web.smartClick(\"Autos\");\n} catch (e) {\n  status(\"Falha: \" + e.message);\n}", "snippet": "try {\n  \n} catch (e) {\n  status(e.message);\n}\n"}, {"id": "stop_app", "categoria": "Fluxo & Controle", "rotulo": "stop() / exit()", "assinatura": "stop(mensagemOpcional)", "resumo": "Encerra imediatamente a automação (inclusive em modo contínuo).", "detalhe": "Interrompe a execução atual e sinaliza encerramento limpo ao Monitor e ao Depurador, liberando todos os escopos locais UUID.", "exemplo": "if (bool.isEmpty($_v_Processo)) {\n  stop(\"Nenhum processo pendente.\");\n}", "snippet": "stop(\"Automação concluída.\");\n"}, {"id": "fallback_chain", "categoria": "Fluxo & Controle", "rotulo": "fallback { } or { }", "assinatura": "fallback { ... } or { ... }", "resumo": "Tenta estratégias alternativas automaticamente em caso de erro ou vazio.", "detalhe": "Executa cada ramo em ordem até obter um resultado válido (não nulo, não falso e não vazio). Ideal para portais com variações de layout.", "exemplo": "fallback {\n  await web.smartClick({ idSuffix: \":btnOk\" });\n} or {\n  await web.smartClick(\"Confirmar\");\n}", "snippet": "fallback {\n  \n} or {\n  \n}\n"}, {"id": "const_decl", "categoria": "Variáveis, Constantes & Ambiente", "rotulo": "const / const.set()", "assinatura": "const NOME = valor; | const.set(\"NOME\", valor)", "resumo": "Declara constante imutável (reatribuição lança TypeError).", "detalhe": "Constantes ficam no grupo 💎 Constantes do Depurador, não podem ser sobrescritas nem destruídas por var.destroy(). Suporta const.get(), const.has() e const.all().", "exemplo": "const.set(\"LIMITE_DIAS\", 30);\nconst taxa = const.get(\"LIMITE_DIAS\");", "snippet": "const.set(\"C_LIMITE\", 10);\n"}, {"id": "var_local_uuid", "categoria": "Variáveis, Constantes & Ambiente", "rotulo": "var.local() / let", "assinatura": "var.local(\"x\", 10) | let x = 10;", "resumo": "Cria variável local isolada por UUID, visível só na função e sub-chamadas.", "detalhe": "Cada chamada recebe UUID único; sub-funções veem e atualizam a local da chamadora, processos concorrentes ficam isolados e a variável é destruída ao sair da função.", "exemplo": "var.local(\"contador\", 1);\nconst idInterno = var.uuid(\"contador\");", "snippet": "var.local(\"tmp\", 0);\n"}, {"id": "var_destroy", "categoria": "Variáveis, Constantes & Ambiente", "rotulo": "var.destroy() / unset()", "assinatura": "var.destroy(\"nome\") | unset(\"nome\")", "resumo": "Destrói explicitamente uma variável mutável da memória do runtime.", "detalhe": "Remove a variável dos escopos local UUID, léxico, contexto, global e reativo. Retorna true se existia e foi removida (constantes e chaves de sistema em env.* são protegidas).", "exemplo": "var.destroy(\"v_Temporaria\");\nconst existe = var.exists(\"v_Temporaria\");", "snippet": "var.destroy(\"v_Temp\");\n"}, {"id": "env_get", "categoria": "Variáveis, Constantes & Ambiente", "rotulo": "env.get() / $env.*", "assinatura": "env.get(\"chave\", padrao) | $env.hostname", "resumo": "Lê variáveis de ambiente auto-mapeadas (timezone, url, extVersion, dateBr).", "detalhe": "Expostas no grupo 🌿 Ambiente junto às globais. Chaves de sistema (timezone, tzOffset, isoLocal, dateBr, timeBr, url, hostname, extVersion, contextId) são somente leitura; chaves customizadas podem ser gravadas com env.set().", "exemplo": "const tz = env.get(\"timezone\");\nconst host = $_env.hostname;", "snippet": "const $_tz = env.get(\"timezone\");\n"}, {"id": "crypto_md5", "categoria": "Criptografia", "rotulo": "crypto.md5()", "assinatura": "crypto.md5(texto)", "resumo": "Calcula hash MD5 (32 chars hex, RFC 1321 puro em JS).", "detalhe": "Compatível com UTF-8 e acentos, 100% síncrono e CSP-safe. Útil para assinaturas rápidas de conteúdo e deduplicação de textos.", "exemplo": "const h = crypto.md5(\"abc\"); // 900150983cd24fb0d6963f7d28e17f72", "snippet": "const $_hashMd5 = crypto.md5($_v_Texto);\n"}, {"id": "crypto_sha256", "categoria": "Criptografia", "rotulo": "crypto.sha256()", "assinatura": "await crypto.sha256(texto)", "resumo": "Calcula hash criptográfico SHA-256 via Web Crypto API nativa.", "detalhe": "Também disponíveis: crypto.sha1(), crypto.sha384(), crypto.sha512() e crypto.hmacSha256(chave, texto).", "exemplo": "const sha = await crypto.sha256(\"documento\");", "snippet": "const $_hashSha = await crypto.sha256($_v_Texto);\n"}, {"id": "crypto_aes", "categoria": "Criptografia", "rotulo": "crypto.aesEncrypt/Decrypt", "assinatura": "await crypto.aesEncrypt(texto, senha)", "resumo": "Cifra e decifra texto com AES-GCM 256-bit + PBKDF2 (100k iterações).", "detalhe": "Gera salt (16B) e IV (12B) aleatórios via Web Crypto e empacota em Base64 pronto para armazenamento ou transporte seguro.", "exemplo": "const cif = await crypto.aesEncrypt(\"segredo\", \"minhaSenha\");\nconst plain = await crypto.aesDecrypt(cif, \"minhaSenha\");", "snippet": "const $_cifrado = await crypto.aesEncrypt($_v_Dados, \"senha\");\n"}, {"id": "crypto_b64_uuid", "categoria": "Criptografia", "rotulo": "base64 / uuid / random", "assinatura": "crypto.uuid() | crypto.base64Encode(s) | crypto.randomHex(16)", "resumo": "Gera UUID v4 criptográfico, Base64 UTF-8, Hex e inteiros aleatórios.", "detalhe": "Inclui crypto.base64Encode/Decode, crypto.hexEncode/Decode, crypto.uuid(), crypto.randomHex(bytes) e crypto.randomInt(min, max).", "exemplo": "const id = crypto.uuid();\nconst b64 = crypto.base64Encode(\"Olá\");", "snippet": "const $_uid = crypto.uuid();\n"}, {"id": "date_now_tz", "categoria": "Data, Hora & Máscaras", "rotulo": "date.localIso / br / tz", "assinatura": "date.localIso() | date.br() | date.timeBr() | date.timezone()", "resumo": "Retorna data/hora atual respeitando o Timezone real do sistema.", "detalhe": "Usa o fuso local do SO (ex.: America/Fortaleza, -03:00), evitando desvios de UTC. Suporta date.format(ts, \"DD/MM/YYYY HH:mm:ss\"), date.now() e date.tzOffset().", "exemplo": "const hoje = date.br();\nconst agoraIso = date.localIso();\nconst fuso = date.timezone();", "snippet": "const $_agora = date.format(date.now(), \"DD/MM/YYYY HH:mm:ss\");\n"}, {"id": "date_math", "categoria": "Data, Hora & Máscaras", "rotulo": "date.add* / sub* / diff*", "assinatura": "date.addDays(ts, n) | date.addMonths(ts, n) | date.diffDays(a, b)", "resumo": "Soma, subtrai e calcula diferença em dias, semanas, meses, anos e horas.", "detalhe": "Funções completas: addMs, addSeconds, addMinutes, addHours, addDays, addWeeks, addMonths, addYears, subDays, subWeeks, subMonths, subYears, diffMs/Seconds/Minutes/Hours/Days/Weeks/Months/Years, startOfDay, endOfDay, isWeekend e date.parse(\"13/12/2026\").", "exemplo": "const prazo = date.addDays(date.parse(\"01/12/2026\"), 15);\nconst dias = date.diffDays(date.now(), prazo);", "snippet": "const $_prazo = date.br(date.addDays(date.now(), 15));\n"}, {"id": "mask_extract", "categoria": "Data, Hora & Máscaras", "rotulo": "mask.extract* (CPF/Data/CNJ)", "assinatura": "mask.extractDates(txt) | mask.extractCpfCnpj(txt) | mask.extractProcessoCnj(txt)", "resumo": "Localiza e extrai máscaras em texto livre (datas, horas, CPF/CNPJ, CNJ, CEP, moeda).", "detalhe": "Inclui mask.extractDates, extractTimes, extractCpf, extractCnpj, extractCpfCnpj, extractProcessoCnj, extractEmail, extractCep, extractCurrency, isValidCpf, isValidCnpj, formatCpf, formatCnpj, onlyDigits, onlyLetters e onlyAlphaNum.", "exemplo": "const datas = mask.extractDates(\"Intimação em 13/12/2026 às 14:30\");\nconst cpfs = mask.extractCpfCnpj($_v_Texto);", "snippet": "const $_datas = mask.extractDates($_v_Texto);\n"}, {"id": "bool_ops", "categoria": "Booleanas & Tipos", "rotulo": "bool.and / or / xor / not", "assinatura": "bool.and(a, b) | bool.or(a, b) | bool.xor(a, b) | bool.not(a)", "resumo": "Operações lógicas completas (and, or, xor, nand, nor, all, any, none).", "detalhe": "Também inclui verificadores de tipo e estado: bool.isEmpty, bool.isNullish, bool.isTruthy, bool.isFalsy, bool.isNumber, bool.isString, bool.isArray, bool.isObject e bool.ifElse(cond, sim, nao).", "exemplo": "const ok = bool.all([true, !bool.isEmpty($_v_Nome), bool.isNumber($_v_Qtd)]);", "snippet": "const $_ok = bool.and(!bool.isEmpty($_v_A), bool.isTruthy($_v_B));\n"}, {"id": "str_text", "categoria": "Strings & Palavras", "rotulo": "str.* (palavras / texto)", "assinatura": "str.words(s) | str.between(s, a, b) | str.removeAccents(s) | str.replaceAll(s, de, para)", "resumo": "Manipulação completa de palavras, linhas, acentos, caixa e recortes.", "detalhe": "Disponíveis: trim, upper, lower, len, words, wordCount, lines, lineCount, split, replace, replaceAll, includes, containsIgnoreCase, equalsIgnoreCase, startsWith, endsWith, slice, substring, between, countOccurrences, capitalize, titleCase, slug, collapseSpaces, removeAccents, onlyDigits, onlyLetters, truncate, repeat, reverse, padStart, padEnd, template e regex.match/test/replace.", "exemplo": "const limpo = str.collapseSpaces(str.removeAccents($_v_Bruto));\nconst num = str.onlyDigits($_v_Cpf);", "snippet": "const $_limpo = str.collapseSpaces(str.trim($_v_Texto));\n"}, {"id": "math_calc", "categoria": "Matemática", "rotulo": "math.* (calculadora / JS)", "assinatura": "math.add(a, b) | math.round(x, 2) | math.percent(parte, total) | math.parseBr(txt)", "resumo": "Operações de calculadora, estatística básica, trigonometria e moeda BR.", "detalhe": "Disponíveis: add, sub, mul, div, mod, percent, percentOf, abs, round, floor, ceil, trunc/int, sign, min, max, sum, avg, median, pow, sqrt, cbrt, hypot, log, log10, log2, exp, sin, cos, tan, degToRad, radToDeg, pi, e, random, clamp, isEven, isOdd, toFixed e parseBr(\"1.234,56\" -> 1234.56).", "exemplo": "const v = math.parseBr(\"R$ 1.250,40\");\nconst comJuros = math.round(math.mul(v, 1.05), 2);", "snippet": "const $_val = math.round(math.parseBr($_v_Valor), 2);\n"}, {"id": "web_resilient", "categoria": "Web, DOM & Guias", "rotulo": "web.smartClick / smartFill / waitReady", "assinatura": "await web.smartClick({ text, idSuffix, withinFrame, strictUnique, busySelectors })", "resumo": "Ações web resilientes agnósticas (espera AJAX/overlays configuráveis + localizador 7 níveis multi-iframe).", "detalhe": "Ignora prefixos dinâmicos de ID, atravessa iframes aninhados e Shadow DOM, descarta elementos ocultos e aguarda estabilização AJAX (usando `busySelectors` do `.md`). Inclui web.smartClick, web.smartFill, web.smartSelect, web.locate e web.waitReady.", "exemplo": "await web.smartClick({ text: \"Confirmar\", withinFrame: \"framePrincipal\", strictUnique: true });\nawait web.smartFill({ nearLabel: \"Identificador\" }, $_v_Codigo);", "snippet": "await web.smartClick({ text: \"Confirmar\", strictUnique: true });\n"}, {"id": "web_dom_basic", "categoria": "Web, DOM & Guias", "rotulo": "web.click / read / wait", "assinatura": "await web.click(@Obj) | await web.read(@Obj) | await wait(300)", "resumo": "Primitivas declarativas da Ponte WIT para objetos mapeados @Obj.", "detalhe": "Opera sobre os @Objetos do contexto com auto-cura, emissão de DOM.actionTrace e observação reativa (dom.watchObject, sync.netIdle, sync.domStable, tab.read).", "exemplo": "const $_txt = await web.read(@_Obj_Titulo);\nawait wait(300);", "snippet": "const $_txt = await web.read(@_Obj);\n"}, {"id": "tab_window_state_verify", "categoria": "Web, DOM & Guias", "rotulo": "tab.verify / state / waitLoaded", "assinatura": "await tab.verify(#Win, @Obj, expected=$v, frame=\"iframe#frame-conteudo\", waitMs=8000) | tab.state(#Win, frame=\"...\") | tab.waitLoaded(#Win) | tab.isBlank(#Win) | tab.hasObject(#Win, @Obj) | tab.close(#Win)", "resumo": "Valida se uma guia (#Win ou URL) abriu, terminou de carregar, não está em branco, contém @Objeto e corresponde ao processo esperado.", "detalhe": "Retorna { ok, opened, loaded, readyState, frameMatched, frameUrl, isBlank, blankReason, hasDocument, hasObject, extractedText, matched, mismatch, reason, tabId }. Aceita frame=\"iframe#id\" (ou trecho de URL/name) para inspecionar subframes same-origin e cross-origin de guias externas.", "exemplo": "$_v_Verif = await tab.verify(#_Win_Detalhe, @_Obj_Cabecalho, expected=$_v_Esperado, frame=\"iframe#_frame-conteudo\", waitMs=8000, onlyChildren=true);\nif ($_v_Verif.isBlank || $_v_Verif.mismatch) {\n  await tab.close(#_Win_Detalhe, onlyChildren=true);\n}", "snippet": "$_v_Est = await tab.verify(#_Win_Detalhe, @_Obj_Cabecalho, expected=$_v_Esperado, waitMs=8000, onlyChildren=true);\n"}];
    let _cacheCatalogoDefinicao = null;

    /* =========================================================================
     * 1. TIMEZONE DO SISTEMA & UTILITÁRIOS DE DATA/HORA LOCAIS
     * ========================================================================= */
    const p2 = (n) => String(Math.trunc(Number(n) || 0)).padStart(2, '0');
    const p3 = (n) => String(Math.trunc(Number(n) || 0)).padStart(3, '0');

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

    /* =========================================================================
     * 4. CLASSE EXPORTADA
     * ========================================================================= */
    class JusGovMarcaStdlibCryptoAmbiente {
        static get NULL_OBJECT() {
            return Object.freeze({ obterMapaFuncoesStdlib: () => new Map(), obterCatalogoAjudaLinguagem: () => [], obterSnapshotAmbiente: () => ({}) });
        }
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
            const span = hi - lo + 1;
            const r = new Uint32Array(1);
            if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
                crypto.getRandomValues(r);
                return lo + (r[0] % span);
            }
            return lo + Math.floor(Math.random() * span);
        }

        /* Fonte Única de Ajuda: lê `definicao-linguagem-marca.json` uma vez e reutiliza em Studio, SidePanel e Help */
        static obterCatalogoAjudaLinguagem() {
            return Array.isArray(_cacheCatalogoDefinicao) && _cacheCatalogoDefinicao.length > 0
                ? _cacheCatalogoDefinicao
                : CATALOGO_AJUDA_FALLBACK;
        }

        static async carregarCatalogoAjudaDefinicao() {
            if (Array.isArray(_cacheCatalogoDefinicao) && _cacheCatalogoDefinicao.length > 0) return _cacheCatalogoDefinicao;
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function' && typeof fetch === 'function') {
                    const resp = await fetch(chrome.runtime.getURL('src/mod-automate/compiler/definicao-linguagem-marca.json')).catch(() => null);
                    if (resp && resp.ok) {
                        const tx = await resp.text();
                        const limpo = tx.replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim();
                        const parsed = JSON.parse(limpo);
                        if (parsed && Array.isArray(parsed.catalogoAjuda) && parsed.catalogoAjuda.length > 0) {
                            _cacheCatalogoDefinicao = parsed.catalogoAjuda;
                            return _cacheCatalogoDefinicao;
                        }
                    }
                }
            } catch (_) { }
            return CATALOGO_AJUDA_FALLBACK;
        }

        static construirAmbienteSistema(opcoes = {}) {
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
                timezone: obterTimezoneSistema(),
                tzOffset: obterOffsetTzIso(agora),
                timestamp: agora.getTime(),
                isoLocal: formatarIsoLocal(agora),
                isoUtc: agora.toISOString(),
                dateBr: `${p2(agora.getDate())}/${p2(agora.getMonth() + 1)}/${agora.getFullYear()}`,
                timeBr: `${p2(agora.getHours())}:${p2(agora.getMinutes())}:${p2(agora.getSeconds())}`,
                dateTimeBr: formatarDataHoraBrLocal(agora),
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
            const C = JusGovMarcaStdlibCryptoAmbiente;
            const mapa = new Map();
            const reg = (nome, fn) => mapa.set(String(nome).toLowerCase(), fn);

            /* 1) Criptografia */
            reg('crypto.md5', ([t]) => C.md5(t));
            reg('md5', ([t]) => C.md5(t));
            reg('crypto.sha1', ([t]) => C.sha1(t));
            reg('sha1', ([t]) => C.sha1(t));
            reg('crypto.sha256', ([t]) => C.sha256(t));
            reg('sha256', ([t]) => C.sha256(t));
            reg('crypto.sha384', ([t]) => C.sha384(t));
            reg('crypto.sha512', ([t]) => C.sha512(t));
            reg('sha512', ([t]) => C.sha512(t));
            reg('crypto.hmacsha256', ([k, t]) => C.hmacSha256(k, t));
            reg('crypto.hmac', ([k, t]) => C.hmacSha256(k, t));
            reg('crypto.aesencrypt', ([t, s]) => C.aesEncrypt(t, s));
            reg('crypto.aesdecrypt', ([p, s]) => C.aesDecrypt(p, s));
            reg('crypto.uuid', () => C.gerarUuid());
            reg('uuid', () => C.gerarUuid());
            reg('crypto.randomhex', ([n]) => C.randomHex(n));
            reg('crypto.randomint', ([min, max]) => C.randomInt(min, max));
            reg('crypto.base64encode', ([t]) => C.base64Encode(t));
            reg('crypto.base64decode', ([b]) => C.base64Decode(b));
            reg('base64.encode', ([t]) => C.base64Encode(t));
            reg('base64.decode', ([b]) => C.base64Decode(b));
            reg('crypto.hexencode', ([t]) => C.hexEncode(t));
            reg('crypto.hexdecode', ([h]) => C.hexDecode(h));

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
            reg('date.diffmonths', ([a, b]) => {
                const da = paraDateLocal(a), db = paraDateLocal(b);
                return (db.getFullYear() - da.getFullYear()) * 12 + (db.getMonth() - da.getMonth());
            });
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
            reg('mask.match', ([s, pat, fl]) => extrairTodosRegex(s, new RegExp(String(pat || ''), String(fl || 'g'))));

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

            /* 5) Strings, Palavras & Textos */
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
            reg('str.regextest', ([s, pat, fl]) => new RegExp(String(pat || ''), String(fl || '')).test(String(s ?? '')));
            reg('str.regexmatch', ([s, pat, fl]) => { const m = String(s ?? '').match(new RegExp(String(pat || ''), String(fl || ''))); return m ? Array.from(m) : []; });
            reg('regex.test', ([pat, s, fl]) => new RegExp(String(pat || ''), String(fl || '')).test(String(s ?? '')));
            reg('regex.match', ([pat, s, fl]) => { const m = String(s ?? '').match(new RegExp(String(pat || ''), String(fl || ''))); return m ? Array.from(m) : []; });
            reg('regex.replace', ([s, pat, rep, fl]) => String(s ?? '').replace(new RegExp(String(pat || ''), String(fl || 'g')), String(rep ?? '')));

            /* 6) Matemática Completa (Calculadora + JS Nativo + Moeda BR) */
            reg('math.add', (args) => (args || []).reduce((acc, v) => acc + (Number(v) || 0), 0));
            reg('math.sub', ([a, b]) => (Number(a) || 0) - (Number(b) || 0));
            reg('math.mul', (args) => (args || []).length === 0 ? 0 : (args || []).reduce((acc, v) => acc * (Number(v) || 0), 1));
            reg('math.div', ([a, b]) => { const den = Number(b) || 0; return den !== 0 ? (Number(a) || 0) / den : 0; });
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
            reg('obj.has', ([o, k]) => Boolean(o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, String(k))));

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
            reg('date.today', () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); });
            reg('date.diff', ([a, b, u]) => {
                const diffMs = paraDateLocal(b).getTime() - paraDateLocal(a).getTime();
                const un = String(u || 'days').toLowerCase();
                if (un.startsWith('sec')) return Math.trunc(diffMs / 1000);
                if (un.startsWith('min')) return Math.trunc(diffMs / 60000);
                if (un.startsWith('hour') || un.startsWith('hor')) return Math.trunc(diffMs / 3600000);
                return Math.trunc(diffMs / 86400000);
            });
            reg('date.compare', ([a, b]) => {
                const ta = paraDateLocal(a).getTime(), tb = paraDateLocal(b).getTime();
                return ta < tb ? -1 : (ta > tb ? 1 : 0);
            });
            reg('date.offset', ([base, dias]) => {
                const d = paraDateLocal(base);
                d.setDate(d.getDate() + Math.trunc(Number(dias) || 0));
                return formatarDataPadrao(d, 'DD/MM/YYYY');
            });
            reg('regex.parse', ([s, pat, grp, ci]) => {
                try {
                    const m = String(s ?? '').match(new RegExp(String(pat || ''), ci ? 'i' : ''));
                    const g = Number(grp ?? 1);
                    return m ? (m[g] !== undefined ? m[g] : (m[0] || '')) : '';
                } catch (_) { return ''; }
            });
            reg('regex.matchall', ([s, pat, ci]) => {
                try { return Array.from(String(s ?? '').matchAll(new RegExp(String(pat || ''), ci ? 'gi' : 'g')), (m) => m[0]); }
                catch (_) { return []; }
            });
            reg('regex.escape', ([s]) => String(s ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

            return mapa;
        }
    }

    return JusGovMarcaStdlibCryptoAmbiente;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "stdlib_crypto_ambiente";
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
            origem: "src/mod-automate/runtime/stdlib-crypto-ambiente.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
