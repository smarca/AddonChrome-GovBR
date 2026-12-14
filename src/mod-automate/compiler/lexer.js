/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/lexer.js
- Hash: 6594badfb43cc0888b5a731748bea5cf
- Sign: 0ada8b2940b28902ead951ec4be8e311373649ac522ffef1bba7575ea4e30caa
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/lexer.js
 * - Classe Exportada: JusGovMarcaLexer (UMD/IIFE)
 * - Responsabilidade: Camada 1 do Compilador Marca — Análise Léxica (Scanner).
 *   Converte blocos .marca (ou trechos cercados ```marca em documentos .md)
 *   em fluxo determinístico de tokens tipados com linha, coluna e offset exatos,
 *   emitindo diagnósticos léxicos estruturados sem interromper a varredura.
 * - Referências: ADR-012, ARQ-24, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaLexer = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PALAVRAS_CHAVE = new Set([
        'and', 'as', 'async', 'await', 'block', 'branch', 'break', 'call', 'case',
        'catch', 'class', 'code', 'const', 'constructor', 'continue', 'default', 'do',
        'else', 'enum', 'exit', 'extends', 'failback', 'fallback', 'false', 'finally',
        'for', 'function', 'group', 'if', 'implements', 'in', 'interface', 'let',
        'lock', 'loop', 'match', 'nao', 'new', 'not', 'null', 'of', 'off', 'on',
        'onfail', 'or', 'parallel', 'region', 'retry', 'return', 'scope', 'spawn',
        'stop', 'struct', 'super', 'switch', 'this', 'throw', 'true', 'try',
        'type', 'typeof', 'var', 'void', 'while', 'with', 'xor'
    ]);

    const OPERADORES_DUPLOS = new Set([
        '===', '!==', '...', '??=', '||=', '&&=', ':=', '?.', '??', '?:', '<>', '~=', '**', '==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/=', '..', '>>', '=>', '::', '++', '--', '|>', '->'
    ]);

    const OPERADORES_SIMPLES = new Set([
        '=', '!', '<', '>', '+', '-', '*', '/', '%', '~', '^', '?', '&', '|', '\\'
    ]);

    const PONTUACAO = new Set([
        '(', ')', '{', '}', '[', ']', ',', '.', ':', ';'
    ]);

    /**
     * Scanner léxico determinístico para a Linguagem Marca (.marca / .md).
     */
    class JusGovMarcaLexer {
        static get NULL_OBJECT() {
            return Object.freeze({ extrairBlocosDeMarkdown: () => [], tokenizar: () => ({ tokens: [], erros: [] }) });
        }
        /**
         * Extrai todos os blocos cercados ```marca / ```jg / ```rpa de um arquivo .md
         * preservando o deslocamento exato de linha original para apontamento de erros.
         */
        extrairBlocosDeMarkdown(textoMd) {
            const txt = String(textoMd || '');
            const linhas = txt.split(/\r?\n/);
            const blocos = [];
            let dentro = false;
            let linhaInicio = 0;
            let buf = [];
            let rotulo = '';

            for (let i = 0; i < linhas.length; i++) {
                const ln = linhas[i];
                const trim = ln.trim();
                if (!dentro) {
                    const mAbre = trim.match(/^```(marca|jg|rpa|javascript|js|typescript|ts|code|python|py|java|csharp|cs|c#|c|cpp|c\+\+|pascal_oo|delphi|pascal|pas|vbscript|vbs|vba|power_automate|pad|robin|power_fx|powerfx|fx|css|md|markdown|json)?\s*$/i);
                    if (mAbre && mAbre[1]) {
                        dentro = true;
                        linhaInicio = i + 2;
                        rotulo = mAbre[1].toLowerCase();
                        buf = [];
                    }
                } else {
                    if (/^```\s*$/.test(trim)) {
                        blocos.push({
                            linguagem: rotulo,
                            linhaInicial: linhaInicio,
                            codigo: buf.join('\n')
                        });
                        dentro = false;
                        buf = [];
                    } else {
                        buf.push(ln);
                    }
                }
            }
            if (dentro) {
                blocos.push({
                    linguagem: rotulo,
                    linhaInicial: linhaInicio,
                    codigo: buf.join('\n'),
                    blocoNaoFechado: true
                });
            }
            return blocos;
        }

        /**
         * Tokeniza um trecho puro de código Marca retornando tokens e erros léxicos.
         * @param {string} fonte
         * @param {{ linhaBase?: number, arquivo?: string, incluirComentarios?: boolean }} [opcoes]
         */
        tokenizar(fonte, opcoes = {}) {
            const src = String(fonte || '');
            const n = src.length;
            const arquivo = String(opcoes.arquivo || 'script.marca');
            const incluirComentarios = Boolean(opcoes.incluirComentarios);
            const tokens = [];
            const erros = [];

            let i = 0;
            let linha = Number(opcoes.linhaBase || 1);
            let coluna = 1;

            const avancar = () => {
                const ch = src[i++];
                if (ch === '\n') {
                    linha++;
                    coluna = 1;
                } else {
                    coluna++;
                }
                return ch;
            };

            const espiar = (desloc = 0) => (i + desloc < n ? src[i + desloc] : '');

            while (i < n) {
                const ch = espiar(0);

                /* Espaços horizontais */
                if (ch === ' ' || ch === '\t' || ch === '\r') {
                    avancar();
                    continue;
                }

                /* Quebra de linha significativa para separação de instruções */
                if (ch === '\n') {
                    const lnIni = linha;
                    const colIni = coluna;
                    const offIni = i;
                    avancar();
                    tokens.push({ tipo: 'NEWLINE', lexema: '\n', valor: '\n', linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }

                /* Comentário de linha // */
                if (ch === '/' && espiar(1) === '/') {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    let lex = '';
                    while (i < n && espiar(0) !== '\n') lex += avancar();
                    if (incluirComentarios) {
                        tokens.push({ tipo: 'COMMENT', lexema: lex, valor: lex.slice(2).trim(), linha: lnIni, coluna: colIni, offset: offIni });
                    }
                    continue;
                }

                /* Comentário de bloco /* ... * / */
                if (ch === '/' && espiar(1) === '*') {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    let lex = avancar() + avancar();
                    let fechado = false;
                    while (i < n) {
                        if (espiar(0) === '*' && espiar(1) === '/') {
                            lex += avancar() + avancar();
                            fechado = true;
                            break;
                        }
                        lex += avancar();
                    }
                    if (!fechado) {
                        erros.push({
                            severidade: 'erro', fase: 'lexico', codigo: 'LEX_COMENTARIO_NAO_FECHADO',
                            mensagem: 'Comentário de bloco "/*" iniciado sem fechamento "*/".',
                            arquivo, linha: lnIni, coluna: colIni
                        });
                    } else if (incluirComentarios) {
                        tokens.push({ tipo: 'COMMENT', lexema: lex, valor: lex.slice(2, -2).trim(), linha: lnIni, coluna: colIni, offset: offIni });
                    }
                    continue;
                }

                /* Template strings (`...`) com suporte a multilinha e escapes */
                if (ch === '`') {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    let lex = avancar();
                    let val = '';
                    let fechada = false;
                    while (i < n) {
                        const c = espiar(0);
                        if (c === '\\') {
                            lex += avancar();
                            const lerEscape = () => {
                                if (i >= n) return '';
                                const esc = avancar(); lex += esc;
                                if (esc === 'n') return '\n';
                                if (esc === 't') return '\t';
                                if (esc === 'r') return '\r';
                                if (esc === 'b') return '\b';
                                if (esc === 'f') return '\f';
                                if (esc === 'v') return '\v';
                                if (esc === '0') return '\0';
                                if (esc === 'x' && i + 2 <= n && /^[0-9a-fA-F]{2}$/.test(src.slice(i, i + 2))) {
                                    const hx = avancar() + avancar(); lex += hx;
                                    return String.fromCharCode(parseInt(hx, 16));
                                }
                                if (esc === 'u') {
                                    if (espiar(0) === '{') {
                                        lex += avancar(); let cp = '';
                                        while (i < n && espiar(0) !== '}' && cp.length < 8) { const cH = avancar(); lex += cH; cp += cH; }
                                        if (espiar(0) === '}') lex += avancar();
                                        const numCp = parseInt(cp, 16);
                                        if (Number.isFinite(numCp) && numCp >= 0 && numCp <= 0x10FFFF) return String.fromCodePoint(numCp);
                                    } else if (i + 4 <= n && /^[0-9a-fA-F]{4}$/.test(src.slice(i, i + 4))) {
                                        const hu = avancar() + avancar() + avancar() + avancar(); lex += hu;
                                        return String.fromCharCode(parseInt(hu, 16));
                                    }
                                }
                                return esc;
                            };
                            val += lerEscape();
                            continue;
                        }
                        if (c === '`') { lex += avancar(); fechada = true; break; }
                        const lido = avancar(); lex += lido; val += lido;
                    }
                    if (!fechada) {
                        erros.push({ severidade: 'erro', fase: 'lexico', codigo: 'LEX_STRING_NAO_FECHADA', mensagem: 'Template string iniciada com ` não foi fechada.', arquivo, linha: lnIni, coluna: colIni });
                    }
                    tokens.push({ tipo: 'STRING', lexema: lex, valor: val, linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }

                /* Literais de string ("..." ou '...') com suporte a escapes */
                if (ch === '"' || ch === "'") {
                    const aspa = ch;
                    const lnIni = linha, colIni = coluna, offIni = i;
                    let lex = avancar();
                    let val = '';
                    let fechada = false;
                    while (i < n) {
                        const c = espiar(0);
                        if (c === '\n') break;
                        if (c === '\\') {
                            lex += avancar();
const lerEscape = () => {
                                if (i >= n) return '';
                                const esc = avancar(); lex += esc;
                                if (esc === 'n') return '\n';
                                if (esc === 't') return '\t';
                                if (esc === 'r') return '\r';
                                if (esc === 'b') return '\b';
                                if (esc === 'f') return '\f';
                                if (esc === 'v') return '\v';
                                if (esc === '0') return '\0';
                                if (esc === 'x' && i + 2 <= n && /^[0-9a-fA-F]{2}$/.test(src.slice(i, i + 2))) {
                                    const hx = avancar() + avancar(); lex += hx;
                                    return String.fromCharCode(parseInt(hx, 16));
                                }
                                if (esc === 'u') {
                                    if (espiar(0) === '{') {
                                        lex += avancar(); let cp = '';
                                        while (i < n && espiar(0) !== '}' && cp.length < 8) { const cH = avancar(); lex += cH; cp += cH; }
                                        if (espiar(0) === '}') lex += avancar();
                                        const numCp = parseInt(cp, 16);
                                        if (Number.isFinite(numCp) && numCp >= 0 && numCp <= 0x10FFFF) return String.fromCodePoint(numCp);
                                    } else if (i + 4 <= n && /^[0-9a-fA-F]{4}$/.test(src.slice(i, i + 4))) {
                                        const hu = avancar() + avancar() + avancar() + avancar(); lex += hu;
                                        return String.fromCharCode(parseInt(hu, 16));
                                    }
                                }
                                return esc;
                            };
                            val += lerEscape();
                            continue;
                        }
                        if (c === aspa) {
                            lex += avancar();
                            fechada = true;
                            break;
                        }
                        const lido = avancar();
                        lex += lido;
                        val += lido;
                    }
                    if (!fechada) {
                        erros.push({
                            severidade: 'erro', fase: 'lexico', codigo: 'LEX_STRING_NAO_FECHADA',
                            mensagem: `String iniciada com ${aspa} não foi fechada na mesma linha.`,
                            arquivo, linha: lnIni, coluna: colIni
                        });
                    }
                    tokens.push({ tipo: 'STRING', lexema: lex, valor: val, linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }

                /* Literais numéricos (inteiros e decimais) */
                if (ch >= '0' && ch <= '9') {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    let lex = '';
                    while (i < n && espiar(0) >= '0' && espiar(0) <= '9') lex += avancar();
                    if (espiar(0) === '.' && espiar(1) >= '0' && espiar(1) <= '9') {
                        lex += avancar();
                        while (i < n && espiar(0) >= '0' && espiar(0) <= '9') lex += avancar();
                    }
                    tokens.push({ tipo: 'NUMBER', lexema: lex, valor: Number(lex), linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }

                /* Identificadores e palavras-chave (suporta hífen interno em nomes de variáveis Marca como Var_Selecionado-Processo) */
                /* ADR-021: Suporte nativo aos sigilos de tipo ($Variavel, @Objeto, #Janela, %Evento) e sem sigilo */
                /* ADR-087 / ROOT-27: Aceita sigilos com chaves (${Var}, ${$Var}, @{Obj}, #{Jan}, %{Evt}) emitindo token canônico sem {} */
                if ((ch === '$' || ch === '@' || ch === '#' || ch === '%' || ch === '&') && espiar(1) === '{') {
                    const lnIniB = linha, colIniB = coluna, offIniB = i;
                    const sigB = avancar();
                    avancar(); /* consome '{' */
                    while (i < n && (espiar(0) === ' ' || espiar(0) === '\t')) avancar();
                    if (espiar(0) === sigB) avancar(); /* tolera ${$Var} */
                    let nomeB = '';
                    while (i < n && espiar(0) !== '}' && espiar(0) !== '\n') nomeB += avancar();
                    if (espiar(0) === '}') avancar();
                    const limpoB = sigB + nomeB.trim();
                    tokens.push({ tipo: 'IDENT', lexema: limpoB, valor: limpoB, linha: lnIniB, coluna: colIniB, offset: offIniB });
                    continue;
                }
                /* ADR-103 / ROOT-29: Suporte nativo a <sigilo>_<UID> ($_, $__, &_, $$_, @_, #_, %_, @@_, ##_) e retrocompatibilidade sem _ */
                const ehSigDuplo = (ch === '$' || ch === '@' || ch === '#') && espiar(1) === ch && /[A-Za-z_À-ÿ]/.test(espiar(2));
                const ehSigConst = ch === '&' && espiar(1) === '_' && /[A-Za-z_À-ÿ]/.test(espiar(2));
                if (ehSigDuplo || ehSigConst || (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$' || ((ch === '@' || ch === '#' || ch === '%') && /[A-Za-z_À-ÿ]/.test(espiar(1))) || ch.charCodeAt(0) > 127) {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    let lex = '';
                    if (ehSigDuplo) {
                        lex += avancar();
                        lex += avancar();
                    } else if (ehSigConst || ch === '@' || ch === '#' || ch === '%' || ch === '$') {
                        lex += avancar();
                    }
                    while (i < n) {
                        const c = espiar(0);
                        const ehId = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c === '_' || c === '$' || c.charCodeAt(0) > 127;
                        if (ehId) {
                            lex += avancar();
                            continue;
                        }
                        /* ADR-102 / ROOT-29: Hífen interno em identificadores com sigilo (@Tarefa-Dados, #Painel-NgFrame, $Selecionado-Processo) ou compostos sem espaço */
                        if (c === '-' && /[A-Za-z0-9_]/.test(espiar(1)) && /[A-Za-z0-9_]/.test(lex[lex.length - 1] || '') && (/^[$@#%&]/.test(lex) || /^(?:Var_|Obj_|Win_|Evt_|Cmd_|v_|c_|g_|t_|s_|al_|_)/i.test(lex))) {
                            lex += avancar();
                            continue;
                        }
                        break;
                    }
                    /* ADR-019: Linguagem 100% case-insensitive — normaliza keywords/booleans preservando lexema original */
                    const lexLow = lex.toLowerCase();
                    if (lexLow === 'true' || lexLow === 'false') {
                        tokens.push({ tipo: 'BOOLEAN', lexema: lexLow, valor: lexLow === 'true', linha: lnIni, coluna: colIni, offset: offIni });
                    } else if (PALAVRAS_CHAVE.has(lexLow)) {
                        tokens.push({ tipo: 'KEYWORD', lexema: lexLow, valor: lexLow, linha: lnIni, coluna: colIni, offset: offIni });
                    } else {
                        tokens.push({ tipo: 'IDENT', lexema: lex, valor: lex, linha: lnIni, coluna: colIni, offset: offIni });
                    }
                    continue;
                }

                /* Operadores estritos JS OO de 3 caracteres (=== e !==) */
                const tri = ch + espiar(1) + espiar(2);
                if (tri === '===' || tri === '!==' || tri === '...' || tri === '??=' || tri === '||=' || tri === '&&=' || tri === '**=') {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    avancar(); avancar(); avancar();
                    tokens.push({ tipo: 'OPERATOR', lexema: tri, valor: tri, linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }

                /* Operadores de 2 caracteres */
                const par = ch + espiar(1);
                if (OPERADORES_DUPLOS.has(par)) {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    avancar(); avancar();
                    tokens.push({ tipo: 'OPERATOR', lexema: par, valor: par, linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }

                /* Operadores de 1 caractere */
                if (OPERADORES_SIMPLES.has(ch)) {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    avancar();
                    tokens.push({ tipo: 'OPERATOR', lexema: ch, valor: ch, linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }

                /* Pontuação e delimitadores */
                if (PONTUACAO.has(ch)) {
                    const lnIni = linha, colIni = coluna, offIni = i;
                    avancar();
                    tokens.push({ tipo: 'PUNCT', lexema: ch, valor: ch, linha: lnIni, coluna: colIni, offset: offIni });
                    continue;
                }

                /* Caractere inesperado */
                const lnIni = linha, colIni = coluna;
                const invalido = avancar();
                erros.push({
                    severidade: 'erro', fase: 'lexico', codigo: 'LEX_CARACTERE_INVALIDO',
                    mensagem: `Caractere inesperado "${invalido}" fora de string ou comentário.`,
                    arquivo, linha: lnIni, coluna: colIni
                });
            }

            tokens.push({ tipo: 'EOF', lexema: '', valor: null, linha, coluna, offset: i });
            return { tokens, erros, totalTokens: tokens.length - 1 };
        }
    }

    JusGovMarcaLexer.PALAVRAS_CHAVE = PALAVRAS_CHAVE;
    return JusGovMarcaLexer;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lexer";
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
            origem: "src/mod-automate/compiler/lexer.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
