/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/auditor-parser-profundo.js
- Hash: c8748b4046aaf05dbb26e235ac34bea7
- Sign: 494b97a5c4325ddaa4a6bef5e361e6d7811ebee06d09733cc1ea280b368a2c98
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/auditor-parser-profundo.js
 * - Classe Exportada: JusGovMarcaAuditorParserProfundo (self.JusGovMarcaAuditorParserProfundo)
 * - Métodos Públicos: auditarContextoCompleto, auditarTextoMarkdown, auditarBlocoRotina, auditarTodosContextos
 * - Responsabilidade: Motor de Auditoria Profunda de Parser em 5 Camadas (erros diretos do parser,
 *   delimitadores/blocos, round-trip de serialização, ações desconhecidas/PARSER_ERROR, integridade
 *   referencial de @Objetos/%Eventos/#Janelas/Sub-rotinas/Diálogos/Regex/Seletores), indexando cada
 *   apontamento por entidade para destaque imediato no Studio e na Execução.
 * - Regras / Seções: ADR-032, ARQ-52, ADR-028 (1 classe por arquivo, zero eval, 100% genérico)
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaAuditorParserProfundo = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* Conjunto canônico de ações reconhecidas pelo motor de fluxo (mantido sincronizado com automate-motor-fluxo.js) */
    const ACOES_MOTOR_CONHECIDAS = new Set([
        'AGUARDAR_ABERTURA_JANELA', 'AGUARDAR_CARREGAMENTO_PAGINA', 'AGUARDAR_ELEMENTOS', 'ATTACH_TAB', 'BIND_VAR_DOM', 'BREAK',
        'BROWSER_ACTION', 'CALL_EVENT', 'CALL_PATH', 'CALL_SUBFLOW', 'CLICK', 'CLICK_DOWNLOAD',
        'CLICK_IF_UNCHECKED', 'CLICK_LINK', 'CLIPBOARD_CLEAR', 'CLIPBOARD_GET', 'CLIPBOARD_SET', 'CLOSE_TAB',
        'CODE_BLOCK', 'COMMENT', 'COMPUTE_DATE_OFFSET', 'CONST_SET', 'CONTINUE', 'CREATE_TAB',
        'DIALOG_DATE', 'DIALOG_FORM', 'DIALOG_INPUT', 'DIALOG_MESSAGE', 'DIALOG_SELECT_LIST', 'DISPATCH_ACTION',
        'DOM_REFRESH_BINDINGS', 'DOM_UNWATCH_OBJECT', 'DOM_WAIT_AND_SYNC', 'DOM_WAIT_CHANGE', 'DOM_OBJECT_STATE', 'DOM_WATCH_OBJECT', 'DOM_WEAK_META',
        'EMIT_EVENT', 'ERROR_BLOCK', 'EVAL_EXPRESSION', 'EVENT_EMIT', 'EVENT_WAIT', 'EXIT_SUBFLOW',
        'FALLBACK_CHAIN', 'FN_TRANSFORM', 'FSM_DEFINE', 'FSM_STATE', 'FSM_TRANSITION', 'GET_ELEMENT_DETAIL',
        'GET_LAST_ERROR', 'GLOBAL_GET', 'GLOBAL_SET', 'GOTO', 'GROUP', 'HOVER_ELEMENT',
        'IF_CONDITION', 'IF_STOP_REQUESTED', 'IF_WEB_CONTAINS', 'JSON_PARSE', 'JSON_STRINGIFY', 'LABEL',
        'LIST_ADD', 'LIST_CLEAR', 'LIST_COMMON', 'LIST_CREATE', 'LIST_FILTER', 'LIST_MERGE',
        'LIST_REMOVE', 'LIST_REVERSE', 'LIST_SHUFFLE', 'LIST_SORT', 'LIST_SUBTRACT', 'LIST_UNIQUE',
        'LOOP_DO_WHILE', 'LOOP_FOREACH', 'LOOP_RANGE', 'LOOP_WHILE', 'MATH_RANDOM', 'MATH_TRUNC',
        'MATRIX_OP', 'MSGBOX', 'NAVIGATE_URL', 'NET_AFTER_ACTION', 'NET_WAIT_AFTER_ACTION', 'ONCE_PER_KEY',
        'PARALLEL', 'POPULATE_TEXT', 'READ_SUBTELA_STATES', 'REGEX_PARSE', 'REGEX_REPLACE', 'REGION',
        'RETRY_BLOCK', 'RETURN', 'SCHEMA_VALIDATE', 'SCOPE_CANCEL', 'SEMAPHORE_ACQUIRE', 'SEMAPHORE_DELEGATE',
        'SEMAPHORE_RELEASE', 'SEMAPHORE_REVOKE', 'SEND_KEYS', 'SET_STATUS', 'SET_VAR', 'SIGNAL_GET',
        'SIGNAL_SET', 'STOP_FLOW', 'SWITCH', 'SYNC_BARRIER', 'SYNC_DOM_STABLE', 'SYNC_IN_VIEWPORT',
        'SYNC_LATCH', 'SYNC_NET_IDLE', 'SYNC_NET_WAIT', 'SYNC_QUEUE', 'SYNC_RATE_LIMIT', 'SYNC_ROUTE_WAIT',
        'SYNC_SIGNAL', 'SYNC_WAIT_SIGNAL', 'SYNC_WAIT_STATE', 'TABLE_ADD', 'TABLE_LOOKUP', 'TAB_ACTION_MATCH',
        'TAB_CHECK_MATCH', 'TAB_CLOSE', 'TAB_EXISTS', 'TAB_FOCUS', 'TAB_HAS_OBJECT', 'TAB_IS_BLANK',
        'TAB_OPEN', 'TAB_PROP', 'TAB_READ', 'TAB_READ_ALL', 'TAB_SCOPE', 'TAB_SEARCH_TEXT', 'TAB_STATE', 'TAB_VERIFY', 'TAB_WAIT_CHANGED', 'TAB_WATCH',
        'TAB_WAIT_CLOSE', 'TAB_WAIT_FOCUS', 'TAB_WAIT_LOADED', 'TAB_WAIT_OBJECT', 'THROW_ERROR', 'TRY_CATCH',
        'UI_ENSURE_CLOSED', 'UI_ENSURE_OPEN', 'VAR_DEC', 'VAR_DESTROY', 'VAR_INC', 'WAIT_ELEMENT',
        'WAIT_EVENT', 'WAIT_MS', 'WAIT_NOT_ELEMENT', 'WAIT_WEB_CONTENT', 'WEB_CLICK_FIRST_VISIBLE', 'WEB_CLICK_MATCHING',
        'WEB_CLICK_TEXT', 'WEB_DATASET', 'WEB_DISPATCH', 'WEB_IN_FRAME', 'WEB_LOCATE', 'WEB_POINTER_CLICK',
        'WEB_READ_ALL', 'WEB_READ_FIRST_VISIBLE', 'WEB_RECT', 'WEB_SHADOW', 'WEB_SMART_CLICK', 'WEB_SMART_FILL',
        'WEB_SMART_SELECT', 'WEB_WAIT_READY', 'WINDOW_EXISTS'
    ]);

    /* Verifica balanceamento de aspas, parênteses, colchetes e chaves em um trecho de código (ignorando comentários e strings) */
    function auditarDelimitadoresCodigo(linhas, metaAlvo = {}) {
        const erros = [];
        const pilha = [];
        const fechaParaAbre = { ')': '(', ']': '[', '}': '{' };
        let emComentBloco = false;

        for (let idx = 0; idx < linhas.length; idx++) {
            const numLinha = idx + 1;
            const ln = String(linhas[idx] || '');
            let aspa = null;
            let esc = false;

            for (let i = 0; i < ln.length; i++) {
                const c = ln[i];
                if (emComentBloco) {
                    if (c === '*' && ln[i + 1] === '/') { emComentBloco = false; i++; }
                    continue;
                }
                if (aspa) {
                    if (esc) { esc = false; continue; }
                    if (c === '\\') { esc = true; continue; }
                    if (c === aspa) { aspa = null; }
                    continue;
                }
                if (c === '/' && ln[i + 1] === '/') break;
                if (c === '/' && ln[i + 1] === '*') { emComentBloco = true; i++; continue; }
                if (c === '"' || c === "'" || c === '`') { aspa = c; continue; }
                if (c === '(' || c === '[' || c === '{') {
                    pilha.push({ ch: c, linha: numLinha, col: i + 1 });
                } else if (c === ')' || c === ']' || c === '}') {
                    const topo = pilha[pilha.length - 1];
                    if (!topo || topo.ch !== fechaParaAbre[c]) {
                        erros.push(Object.assign({}, metaAlvo, {
                            severidade: 'erro',
                            fase: 'parser',
                            codigo: 'DELIMITADOR_DESBALANCEADO',
                            linha: numLinha,
                            coluna: i + 1,
                            mensagem: `Fechamento inesperado "${c}" sem abertura correspondente.`,
                            trecho: ln.trim().slice(0, 110)
                        }));
                    } else {
                        pilha.pop();
                    }
                }
            }
            if (aspa && aspa !== '`') {
                erros.push(Object.assign({}, metaAlvo, {
                    severidade: 'erro',
                    fase: 'lexer',
                    codigo: 'STRING_NAO_FECHADA',
                    linha: numLinha,
                    coluna: ln.length,
                    mensagem: `Texto delimitado por ${aspa} não foi fechado nesta linha.`,
                    trecho: ln.trim().slice(0, 110)
                }));
            }
        }
        if (emComentBloco) {
            erros.push(Object.assign({}, metaAlvo, {
                severidade: 'erro',
                fase: 'lexer',
                codigo: 'COMENTARIO_NAO_FECHADO',
                linha: linhas.length,
                coluna: 1,
                mensagem: 'Comentário de bloco "/*" aberto sem fechamento "*/".'
            }));
        }
        if (pilha.length > 0) {
            pilha.slice(0, 5).forEach((p) => {
                erros.push(Object.assign({}, metaAlvo, {
                    severidade: 'erro',
                    fase: 'parser',
                    codigo: 'BLOCO_NAO_FECHADO',
                    linha: p.linha,
                    coluna: p.col,
                    mensagem: `Delimitador "${p.ch}" aberto na linha ${p.linha} não foi fechado.`
                }));
            });
        }
        return erros;
    }

    /* Valida uma expressão regular sem lançar exceção não tratada */
    function validarRegexString(rxStr) {
        const s = String(rxStr || '').trim();
        if (!s || s === '-' || /^(?:\$|&_)[A-Za-z_][A-Za-z0-9_.-]*$/.test(s)) return { ok: true };
        try {
            new RegExp(s, 'i');
            return { ok: true };
        } catch (e) {
            return { ok: false, erro: String((e && e.message) || e) };
        }
    }

    /* Valida balanceamento estrutural de seletores CSS / XPath */
    function validarSeletorBasico(tipo, expressao) {
        const expr = String(expressao || '').trim();
        if (!expr) return { ok: false, erro: 'Expressão de seletor vazia.' };
        let pPar = 0, pCol = 0, aspa = null, esc = false;
        for (let i = 0; i < expr.length; i++) {
            const c = expr[i];
            if (aspa) {
                if (esc) { esc = false; continue; }
                if (c === '\\') { esc = true; continue; }
                if (c === aspa) aspa = null;
                continue;
            }
            if (c === '"' || c === "'") { aspa = c; continue; }
            if (c === '(') pPar++;
            else if (c === ')') { pPar--; if (pPar < 0) return { ok: false, erro: 'Parêntese ")" sem abertura no seletor.' }; }
            else if (c === '[') pCol++;
            else if (c === ']') { pCol--; if (pCol < 0) return { ok: false, erro: 'Colchete "]" sem abertura no seletor.' }; }
        }
        if (aspa) return { ok: false, erro: `Aspa ${aspa} não fechada no seletor.` };
        if (pPar !== 0) return { ok: false, erro: 'Parênteses desbalanceados no seletor.' };
        if (pCol !== 0) return { ok: false, erro: 'Colchetes desbalanceados no seletor.' };
        /* ADR-035: Reutiliza a mesma tolerância de sintaxe estendida da lib-seletor (wildcards .cls*, >>, >>>, ::shadow, :contains, <tag>, ${var}) */
        const ehSintaxeEstendida = expr.includes('>>') || expr.includes('>>>') || expr.includes('<<') || expr.includes('::shadow') || expr.includes('${') || /\$[A-Za-z_]/.test(expr) || expr.startsWith('<') || expr.includes(':contains(') || /:eq\(/i.test(expr) || /\[[A-Za-z]+@=|\[Text/i.test(expr) || /\.[A-Za-z0-9_-]+\*/.test(expr) || /\s+class\s+/i.test(expr);
        if (String(tipo || '').toUpperCase() === 'CSS' && !ehSintaxeEstendida) {
            if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
                try { document.querySelector(expr); } catch (eCss) {
                    return { ok: false, erro: 'Seletor CSS inválido: ' + String((eCss && eCss.message) || eCss) };
                }
            }
        }
        return { ok: true };
    }

    /* Classe principal: Auditor Profundo de Parser para Studio e Execução (ADR-032) */
    class JusGovMarcaAuditorParserProfundo {
        static get NULL_OBJECT() {
            return Object.freeze({ auditarBlocoRotina: () => ({ ok: true, erros: [], avisos: [] }), auditarTextoMarkdown: () => ({ ok: true, erros: [], avisos: [], totalErros: 0, totalAvisos: 0 }), auditarContextoCompleto: () => ({ ok: true, erros: [], avisos: [], totalErros: 0, totalAvisos: 0 }), auditarTodosContextos: () => ({ ok: true, totalErros: 0, totalAvisos: 0, porContexto: {} }) });
        }
        constructor(opcoes = {}) {
            this._parserMd = (opcoes && opcoes.parserMd) || null;
        }

        _obterParser() {
            if (this._parserMd) return this._parserMd;
            const ClsP = (typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd === 'function')
                ? self.JusGovAutomateParserMd
                : ((typeof window !== 'undefined' && typeof window.JusGovAutomateParserMd === 'function') ? window.JusGovAutomateParserMd : null);
            if (ClsP) this._parserMd = new ClsP();
            return this._parserMd;
        }

        /* Audita um bloco de código reutilizando EXATAMENTE o mesmo parser executável do runtime (ADR-035) */
        auditarBlocoRotina(codigoOuLinhas, metaAlvo = {}) {
            const linhas = Array.isArray(codigoOuLinhas) ? codigoOuLinhas : String(codigoOuLinhas || '').split(/\r?\n/);
            const erros = [];
            const avisos = [];
            const parser = this._obterParser();

            if (parser && typeof parser.compilarBlocoJgParaPassos === 'function') {
                try {
                    const passos = parser.compilarBlocoJgParaPassos(linhas, metaAlvo.dialeto || '');
                    const errsParser = Array.isArray(passos && passos.__errosParser)
                        ? passos.__errosParser
                        : (Array.isArray(parser.ultimosErrosParser) ? parser.ultimosErrosParser : []);
                    errsParser.forEach((ep) => {
                        erros.push(Object.assign({}, metaAlvo, {
                            severidade: 'erro',
                            fase: 'parser',
                            codigo: ep.codigo || 'QUEBRA_PARSER',
                            linha: ep.linha || 0,
                            coluna: ep.coluna || 1,
                            mensagem: ep.mensagem || 'Instrução não reconhecida pelo parser.',
                            trecho: ep.trecho || ''
                        }));
                    });
                } catch (eComp) {
                    erros.push(Object.assign({}, metaAlvo, {
                        severidade: 'erro',
                        fase: 'parser',
                        codigo: 'EXCECAO_PARSER',
                        linha: 1,
                        coluna: 1,
                        mensagem: 'Exceção fatal ao compilar bloco: ' + String((eComp && eComp.message) || eComp)
                    }));
                }
            }

            /* Checagem CSP MV3 estrita */
            linhas.forEach((ln, idx) => {
                const trim = String(ln || '').trim();
                if (!trim || trim.startsWith('//') || trim.startsWith('/*')) return;
                if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(trim)) {
                    erros.push(Object.assign({}, metaAlvo, {
                        severidade: 'erro',
                        fase: 'seguranca',
                        codigo: 'CSP_EVAL_PROIBIDO',
                        linha: idx + 1,
                        coluna: 1,
                        mensagem: 'Avaliação dinâmica insegura (eval / Function) é proibida pela política CSP Manifest V3.',
                        trecho: trim.slice(0, 100)
                    }));
                }
            });

            /* ADR-064 / ARQ-99: Detecção de ambiguidade entre identificador com hífen e subtração sem espaço (ex.: $a-$b ou var-com-menos) */
            const varsConhecidasLow = (metaAlvo && metaAlvo._setVarsConhecidasLow instanceof Set) ? metaAlvo._setVarsConhecidasLow : null;
            for (let li = 0; li < linhas.length; li++) {
                const rawL = String(linhas[li] || '');
                const semStr = rawL.replace(/\/\/.*$/, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '""');
                let mH;
                const rxSubColada = /(\$[A-Za-z_][A-Za-z0-9_]*)\s*-\s*(\$[A-Za-z_][A-Za-z0-9_]*)/g;
                while ((mH = rxSubColada.exec(semStr)) !== null) {
                    const trechoExato = mH[0];
                    if (!/\s-\s/.test(trechoExato)) {
                        avisos.push(Object.assign({}, metaAlvo, {
                            severidade: 'aviso', fase: 'variavel', codigo: 'AMB_SUBTRACAO_SEM_ESPACO',
                            linha: li + 1,
                            mensagem: `Subtração colada "${trechoExato}" sem espaços em torno de "-". Use "${mH[1]} - ${mH[2]}" para evitar ambiguidade com nomes com hífen.`,
                            trecho: rawL.trim().slice(0, 110)
                        }));
                    }
                }
                const rxIdHifen = /\$([A-Za-z_][A-Za-z0-9_]*)-([A-Za-z_][A-Za-z0-9_-]*)/g;
                while ((mH = rxIdHifen.exec(semStr)) !== null) {
                    const completoLow = (mH[1] + '-' + mH[2]).toLowerCase();
                    const esqLow = mH[1].toLowerCase();
                    const dirLow = mH[2].toLowerCase();
                    if (varsConhecidasLow && !varsConhecidasLow.has(completoLow) && (varsConhecidasLow.has(esqLow) || varsConhecidasLow.has(dirLow))) {
                        erros.push(Object.assign({}, metaAlvo, {
                            severidade: 'erro', fase: 'variavel', codigo: 'AMB_HIFEN_VAR_MENOS_VAR',
                            linha: li + 1,
                            mensagem: `Expressão ambígua "$${mH[1]}-${mH[2]}": não existe variável com hífen, mas "${varsConhecidasLow.has(esqLow) ? '$' + mH[1] : '$' + mH[2]}" existe! Para subtração use espaços ("$${mH[1]} - $${mH[2]}").`,
                            trecho: rawL.trim().slice(0, 110)
                        }));
                    } else if (varsConhecidasLow && varsConhecidasLow.has(completoLow) && varsConhecidasLow.has(esqLow) && varsConhecidasLow.has(dirLow)) {
                        avisos.push(Object.assign({}, metaAlvo, {
                            severidade: 'aviso', fase: 'variavel', codigo: 'AMB_COLISAO_HIFEN_SUBTRACAO',
                            linha: li + 1,
                            mensagem: `Colisão ambígua em "$${mH[1]}-${mH[2]}": existem tanto a variável com hífen quanto "$${mH[1]}" e "$${mH[2]}" separadas. Prefira "_" no nome da variável e espaços na subtração.`,
                            trecho: rawL.trim().slice(0, 110)
                        }));
                    }
                }
            }
            return { ok: erros.length === 0, erros, avisos };
        }

        /* Audita um arquivo .md bruto completo antes ou durante o carregamento */
        auditarTextoMarkdown(textoMd, nomeArquivo = 'contexto.md') {
            const parser = this._obterParser();
            const erros = [];
            const avisos = [];
            if (!parser || typeof parser.compilarMarkdownParaDados !== 'function') {
                return { ok: true, erros, avisos, dados: null };
            }
            let dados = null;
            try {
                dados = parser.compilarMarkdownParaDados(String(textoMd || ''));
            } catch (eMd) {
                erros.push({
                    severidade: 'erro', fase: 'parser', codigo: 'EXCECAO_MD',
                    arquivo: nomeArquivo, linha: 1, coluna: 1,
                    mensagem: 'Falha crítica ao analisar arquivo Markdown: ' + String((eMd && eMd.message) || eMd)
                });
                return { ok: false, erros, avisos, dados: null };
            }

            if (dados && dados.diagnosticoParser && Array.isArray(dados.diagnosticoParser.erros)) {
                dados.diagnosticoParser.erros.forEach((e) => erros.push(Object.assign({ arquivo: nomeArquivo }, e)));
            }
            if (dados && Array.isArray(dados.contextos)) {
                dados.contextos.forEach((ctx) => {
                    const rep = this.auditarContextoCompleto(ctx, { incluirRoundTrip: true });
                    rep.erros.forEach((e) => erros.push(Object.assign({ arquivo: nomeArquivo }, e)));
                    rep.avisos.forEach((a) => avisos.push(Object.assign({ arquivo: nomeArquivo }, a)));
                });
            }
            return { ok: erros.length === 0, erros: this._deduplicarItens(erros), avisos: this._deduplicarItens(avisos), dados };
        }

        /* Audita integralmente um contexto já carregado (Studio ou Execução), indexando por entidade */
        auditarContextoCompleto(ctx, opcoes = {}) {
            const ts = Date.now();
            const erros = [];
            const avisos = [];
            const ctxId = String((ctx && ctx.id) || 'contexto');
            const ctxNome = String((ctx && ctx.nome) || ctxId);
            const incluirRoundTrip = opcoes.incluirRoundTrip !== false;
            const parser = this._obterParser();

            if (!ctx || typeof ctx !== 'object') {
                erros.push({ severidade: 'erro', fase: 'estrutura', codigo: 'CONTEXTO_NULO', contextoId: ctxId, alvoTipo: 'contexto', alvoId: ctxId, mensagem: 'Estrutura do contexto ausente ou inválida.' });
                return this._consolidarRelatorio(ctxId, ctxNome, erros, avisos, ts);
            }

            const cmds = Array.isArray(opcoes.comandos) ? opcoes.comandos : (Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : []);
            const objs = (opcoes.objetos && typeof opcoes.objetos === 'object') ? opcoes.objetos : ((ctx.repositorioObjetos && typeof ctx.repositorioObjetos === 'object') ? ctx.repositorioObjetos : {});
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const eventos = Array.isArray(opcoes.eventos) ? opcoes.eventos : (Array.isArray(ctx.eventosContexto) ? ctx.eventosContexto : []);
            const vinculos = Array.isArray(opcoes.vinculosDom) ? opcoes.vinculosDom : (Array.isArray(ctx.variaveisVinculadasDom) ? ctx.variaveisVinculadasDom : []);
            const telasDlg = (ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};

            const setObjsLow = new Set(Object.keys(objs).map((k) => k.toLowerCase()));
            const setSubsLow = new Set(subtelas.filter(Boolean).map((s) => String(s.id || s.nome || '').toLowerCase()));
            const setEvtsLow = new Set(eventos.filter(Boolean).map((e) => String(e.id || e.nome || '').toLowerCase()));
            const setDlgsLow = new Set(Object.keys(telasDlg).map((k) => k.toLowerCase()));
            const setCmdsLow = new Set();
            cmds.forEach((c) => {
                if (!c) return;
                if (c.id) setCmdsLow.add(String(c.id).toLowerCase());
                if (c.nomePad) setCmdsLow.add(String(c.nomePad).toLowerCase());
                if (c.nome) setCmdsLow.add(String(c.nome).toLowerCase());
            });

            /* 1) Erros prévios gravados diretamente pelo parser ao carregar o .md */
            if (ctx.diagnosticoParser && Array.isArray(ctx.diagnosticoParser.erros)) {
                ctx.diagnosticoParser.erros.forEach((ep) => {
                    erros.push(Object.assign({ contextoId: ctxId, severidade: 'erro', fase: 'parser' }, ep));
                });
            }

            /* 2) Auditoria profunda de Objetos DOM (@) */
            Object.keys(objs).forEach((idObj) => {
                const o = objs[idObj];
                if (!o || o.desabilitado || o.desativado) return;
                const sels = Array.isArray(o.seletores) && o.seletores.length > 0
                    ? o.seletores
                    : (o.seletor ? [{ tipo: o.tipo || 'CSS', expressao: o.seletor }] : []);
                if (sels.length === 0) {
                    erros.push({
                        severidade: 'erro', fase: 'objeto', codigo: 'OBJETO_SEM_SELETOR',
                        contextoId: ctxId, alvoTipo: 'objeto', alvoId: idObj,
                        mensagem: `Objeto "@${idObj}" não possui nenhum seletor CSS ou XPath configurado.`
                    });
                } else {
                    sels.forEach((s, iSel) => {
                        if (!s || s.desabilitado) return;
                        const chk = validarSeletorBasico(s.tipo, s.expressao);
                        if (!chk.ok) {
                            erros.push({
                                severidade: 'erro', fase: 'seletor', codigo: 'SELETOR_INVALIDO',
                                contextoId: ctxId, alvoTipo: 'objeto', alvoId: idObj,
                                mensagem: `Seletor #${iSel + 1} de "@${idObj}" inválido: ${chk.erro}`,
                                trecho: String(s.expressao || '').slice(0, 100)
                            });
                        }
                    });
                }
            });

            /* 2.5) ADR-064 / ARQ-99: Auditoria de Duplicação de Variáveis e Ambiguidade de Hífen (`variavel-com-menos` vs `a - b`) */
            const escalaresObj = (opcoes.escalares && typeof opcoes.escalares === 'object') ? opcoes.escalares : ((ctx.variaveisContexto && typeof ctx.variaveisContexto === 'object') ? ctx.variaveisContexto : {});
            const matrizesObj = (opcoes.matrizes && typeof opcoes.matrizes === 'object') ? opcoes.matrizes : ((ctx.matrizesContexto && typeof ctx.matrizesContexto === 'object') ? ctx.matrizesContexto : {});
            const globaisArr = Array.isArray(opcoes.globais) ? opcoes.globais : (Array.isArray(ctx.globaisCompartilhadas) ? ctx.globaisCompartilhadas : []);
            const mapaVarsPorLow = new Map();
            const registrarVarAud = (nomeRaw, origemEscopo, alvoTipoAud = 'variavel', alvoIdAud = '') => {
                const nm = String(nomeRaw || '').trim().replace(/^(?:\$\$_?|\$_?|&_)/, '');
                if (!nm) return;
                const low = nm.toLowerCase();
                const ent = { nome: nm, origem: origemEscopo, alvoTipo: alvoTipoAud, alvoId: alvoIdAud || nm };
                if (!mapaVarsPorLow.has(low)) mapaVarsPorLow.set(low, [ent]);
                else mapaVarsPorLow.get(low).push(ent);
            };
            const constantesObj = (opcoes.constantes && typeof opcoes.constantes === 'object') ? opcoes.constantes : ((ctx.constantesContexto && typeof ctx.constantesContexto === 'object') ? ctx.constantesContexto : {});
            Object.keys(constantesObj).forEach((k) => { if (!k.startsWith('__')) registrarVarAud(k, 'constante'); });
            Object.keys(escalaresObj).forEach((k) => { if (!k.startsWith('__')) registrarVarAud(k, 'contexto'); });
            Object.keys(matrizesObj).forEach((k) => registrarVarAud(k, 'matriz'));
            vinculos.forEach((v) => { if (v && v.variavel) registrarVarAud(v.variavel, 'vinculo_dom'); });
            globaisArr.forEach((g) => {
                const gn = typeof g === 'string' ? g : (g && (g.nome || g.id));
                if (gn) registrarVarAud(gn, 'global');
            });

            /* Duplicações no nível do Contexto (case-insensitive entre escalares, vínculos DOM, matrizes e globais) */
            const setVarsConhecidasLow = new Set();
            mapaVarsPorLow.forEach((listaEnt, low) => {
                setVarsConhecidasLow.add(low);
                if (listaEnt.length > 1) {
                    const origensTxt = listaEnt.map((e) => `${e.nome} (${e.origem})`).join(' x ');
                    erros.push({
                        severidade: 'erro', fase: 'variavel', codigo: 'VAR_DUPLICADA_CONTEXTO',
                        contextoId: ctxId, alvoTipo: 'variavel', alvoId: listaEnt[0].nome,
                        mensagem: `Variável duplicada no contexto (case-insensitive): ${origensTxt}. Remova ou renomeie para evitar sobrescrita silenciosa.`
                    });
                }
            });

            /* Auditoria de variáveis com hífen no contexto e colisão com prefixo/sufixo */
            mapaVarsPorLow.forEach((listaEnt, low) => {
                const nm = listaEnt[0].nome;
                if (nm.includes('-')) {
                    const partes = nm.split('-').filter(Boolean);
                    const colisaoPartes = partes.filter((pt) => setVarsConhecidasLow.has(pt.toLowerCase()));
                    if (colisaoPartes.length > 0) {
                        erros.push({
                            severidade: 'erro', fase: 'variavel', codigo: 'VAR_COLISAO_HIFEN',
                            contextoId: ctxId, alvoTipo: 'variavel', alvoId: nm,
                            mensagem: `Variável com hífen "$${nm}" colide com outra variável já existente (${colisaoPartes.map((x) => '$' + x).join(', ')}). Risco crítico de confusão com subtração!`
                        });
                    } else if (listaEnt[0].origem !== 'vinculo_dom' && !/^(?:C_|Var_|Obj_|Win_|Evt_|v_|c_|g_)/i.test(nm)) {
                        avisos.push({
                            severidade: 'aviso', fase: 'variavel', codigo: 'VAR_NOME_COM_HIFEN',
                            contextoId: ctxId, alvoTipo: 'variavel', alvoId: nm,
                            mensagem: `Variável "$${nm}" contém hífen "-". Prefira "_" (ex.: "$${nm.replace(/-/g, '_')}") para evitar confusão com operador de subtração.`
                        });
                    }
                }
            });

            /* Duplicações e colisões em variáveis locais e parâmetros de cada rotina */
            cmds.forEach((c) => {
                if (!c || !c.id) return;
                const cNome = c.nomePad || c.nome || c.id;
                const locaisSeen = new Map();
                const verificarLocalOuParam = (nmRaw, tipoLoc) => {
                    const nm = String(nmRaw || '').trim().replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    if (!nm) return;
                    const low = nm.toLowerCase();
                    setVarsConhecidasLow.add(low);
                    if (locaisSeen.has(low)) {
                        erros.push({
                            severidade: 'erro', fase: 'variavel', codigo: 'VAR_DUPLICADA_LOCAL',
                            contextoId: ctxId, alvoTipo: 'comando', alvoId: c.id, alvoNome: cNome,
                            mensagem: `Variável local/parâmetro duplicado "$${nm}" na rotina "${cNome}()" (${locaisSeen.get(low)} x ${tipoLoc}).`
                        });
                    } else {
                        locaisSeen.set(low, tipoLoc);
                    }
                    if (mapaVarsPorLow.has(low)) {
                        avisos.push({
                            severidade: 'aviso', fase: 'variavel', codigo: 'VAR_SOMBREAMENTO_ESCOPO',
                            contextoId: ctxId, alvoTipo: 'comando', alvoId: c.id, alvoNome: cNome,
                            mensagem: `Variável local "$${nm}" em "${cNome}()" sombreia variável de contexto/global com mesmo nome.`
                        });
                    }
                    if (nm.includes('-')) {
                        const colP = nm.split('-').filter((pt) => pt && (setVarsConhecidasLow.has(pt.toLowerCase()) || locaisSeen.has(pt.toLowerCase())));
                        if (colP.length > 0) {
                            erros.push({
                                severidade: 'erro', fase: 'variavel', codigo: 'VAR_COLISAO_HIFEN',
                                contextoId: ctxId, alvoTipo: 'comando', alvoId: c.id, alvoNome: cNome,
                                mensagem: `Variável local com hífen "$${nm}" em "${cNome}()" colide com "${colP.map((x) => '$' + x).join(', ')}".`
                            });
                        } else {
                            avisos.push({
                                severidade: 'aviso', fase: 'variavel', codigo: 'VAR_NOME_COM_HIFEN',
                                contextoId: ctxId, alvoTipo: 'comando', alvoId: c.id, alvoNome: cNome,
                                mensagem: `Variável local "$${nm}" em "${cNome}()" usa hífen "-". Prefira "$${nm.replace(/-/g, '_')}" para evitar ambiguidade com subtração.`
                            });
                        }
                    }
                };
                (Array.isArray(c.variaveisLocais) ? c.variaveisLocais : []).forEach((vl) => {
                    const nmL = typeof vl === 'string' ? vl.split(':')[0].split('=')[0] : (vl && (vl.nome || vl.id));
                    verificarLocalOuParam(nmL, 'local');
                });
                (Array.isArray(c.parametrosEntrada) ? c.parametrosEntrada : []).forEach((pr) => {
                    const nmP = typeof pr === 'string' ? pr.split(':')[0].split('=')[0].replace(/\?$/, '') : (pr && (pr.nome || pr.id));
                    verificarLocalOuParam(nmP, 'parametro');
                });
            });

            /* 3) Auditoria de Vínculos DOM & Regex */
            vinculos.forEach((v) => {
                if (!v || !v.variavel) return;
                const objRef = String(v.objeto || '').replace(/^@_?|^obj\./i, '').replace(/\[[^\]]+\]$/, '').trim();
                if (objRef && objRef !== '__page__' && !setObjsLow.has(objRef.toLowerCase())) {
                    erros.push({
                        severidade: 'erro', fase: 'referencia', codigo: 'VINCULO_OBJETO_INEXISTENTE',
                        contextoId: ctxId, alvoTipo: 'variavel', alvoId: v.variavel,
                        mensagem: `Vínculo DOM "$${v.variavel}" aponta para o objeto inexistente "@${objRef}".`
                    });
                }
                if (v.regex) {
                    const rChk = validarRegexString(v.regex);
                    if (!rChk.ok) {
                        erros.push({
                            severidade: 'erro', fase: 'regex', codigo: 'REGEX_INVALIDA',
                            contextoId: ctxId, alvoTipo: 'variavel', alvoId: v.variavel,
                            mensagem: `Regex inválida no vínculo "$${v.variavel}": ${rChk.erro}`,
                            trecho: String(v.regex).slice(0, 90)
                        });
                    }
                }
            });

            /* 4) Auditoria de Eventos (%) */
            eventos.forEach((ev) => {
                if (!ev || ev.ativo === false) return;
                const evId = ev.id || ev.nome || 'Evt';
                if (ev.alvoTipo === 'objeto' && ev.objetoId) {
                    const obClean = String(ev.objetoId).replace(/^@_?/, '').trim();
                    if (!setObjsLow.has(obClean.toLowerCase())) {
                        erros.push({
                            severidade: 'erro', fase: 'referencia', codigo: 'EVENTO_OBJETO_INEXISTENTE',
                            contextoId: ctxId, alvoTipo: 'evento', alvoId: evId,
                            mensagem: `Evento "%${evId}" referencia objeto inexistente "@${obClean}".`
                        });
                    }
                } else if (ev.alvoTipo === 'janela' && ev.subtelaId && ev.subtelaId !== '__contexto__') {
                    if (!setSubsLow.has(String(ev.subtelaId).toLowerCase())) {
                        avisos.push({
                            severidade: 'aviso', fase: 'referencia', codigo: 'EVENTO_JANELA_INEXISTENTE',
                            contextoId: ctxId, alvoTipo: 'evento', alvoId: evId,
                            mensagem: `Evento "%${evId}" aponta para janela não cadastrada "#${ev.subtelaId}".`
                        });
                    }
                }
                const cmdsEv = Array.isArray(ev.comandos) ? ev.comandos : [];
                cmdsEv.forEach((cRef) => {
                    const cr = String(cRef || '').replace(/\(\)\s*$/, '').trim();
                    if (cr && !setCmdsLow.has(cr.toLowerCase())) {
                        erros.push({
                            severidade: 'erro', fase: 'referencia', codigo: 'EVENTO_COMANDO_INEXISTENTE',
                            contextoId: ctxId, alvoTipo: 'evento', alvoId: evId,
                            mensagem: `Evento "%${evId}" aciona a rotina inexistente "${cr}()".`
                        });
                    }
                });
            });

            /* 5) Auditoria Profunda de Todas as Rotinas / Comandos () — Passos, Referências e Round-Trip */
            const validarArvorePassos = (passos, cmdId, cmdNome, trilha = '') => {
                if (!Array.isArray(passos)) return;
                passos.forEach((p, idx) => {
                    if (!p || typeof p !== 'object' || p.desativado === true || p.desabilitado === true) return;
                    const ac = String(p.acao || p.tipo || '').toUpperCase().trim();
                    const posLabel = trilha ? `${trilha}.${idx + 1}` : `${idx + 1}`;
                    const metaCmd = { contextoId: ctxId, alvoTipo: 'comando', alvoId: cmdId, alvoNome: cmdNome, passoPos: posLabel };

                    if (!ac || ac === 'PARSER_ERROR') {
                        erros.push(Object.assign({}, metaCmd, {
                            severidade: 'erro', fase: 'parser', codigo: 'PASSO_QUEBRA_PARSER',
                            linha: p.linha || (idx + 1),
                            mensagem: p.motivo || `Quebra de parser na rotina "${cmdNome}()" (passo ${posLabel}).`,
                            trecho: String(p.codigoBruto || '').slice(0, 110)
                        }));
                        return;
                    }
                    if (!ACOES_MOTOR_CONHECIDAS.has(ac)) {
                        erros.push(Object.assign({}, metaCmd, {
                            severidade: 'erro', fase: 'parser', codigo: 'ACAO_DESCONHECIDA',
                            linha: p.linha || (idx + 1),
                            mensagem: `Ação desconhecida "${ac}" na rotina "${cmdNome}()" (passo ${posLabel}).`,
                            trecho: JSON.stringify(p).slice(0, 110)
                        }));
                    }

                    /* Referências a objetos @Obj */
                    const refsObj = [p.objeto, p.objetoVerificar, p.objetoAcao, p.objetoMenu, p.indicador, (p.condicao && p.condicao.objeto)];
                    refsObj.forEach((ro) => {
                        if (!ro || typeof ro !== 'string') return;
                        const limpo = ro.trim().replace(/^@_?|^obj\./i, '').replace(/\[[^\]]+\]$/, '');
                        if (!limpo || limpo === '__page__' || limpo.includes('${') || limpo.includes(' ') || limpo.startsWith('/') || limpo.startsWith('.') || limpo.startsWith('#')) return;
                        if (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(limpo) && !setObjsLow.has(limpo.toLowerCase())) {
                            avisos.push(Object.assign({}, metaCmd, {
                                severidade: 'aviso', fase: 'referencia', codigo: 'OBJETO_NAO_CADASTRADO',
                                linha: idx + 1,
                                mensagem: `Rotina "${cmdNome}()" (passo ${posLabel}) referencia objeto "@${limpo}" não encontrado no repositório.`
                            }));
                        }
                    });

                    /* Chamada a sub-rotina local */
                    if (ac === 'CALL_SUBFLOW' && p.subfluxo && !String(p.subfluxo).includes('::') && !String(p.subfluxo).includes('${') && !p.contextoAlvo) {
                        const nmS = String(p.subfluxo).replace(/\(\)\s*$/, '').trim();
                        const NATIVAS_IGNORAR = new Set(['wait', 'waitms', 'sleep', 'status', 'stop', 'exit', 'checkstop', 'msgbox', 'alert', 'aguardarelementos', 'aguardarcarregamentopagina', 'aguardaraberturajanela']);
                        if (nmS && !setCmdsLow.has(nmS.toLowerCase()) && !NATIVAS_IGNORAR.has(nmS.toLowerCase())) {
                            avisos.push(Object.assign({}, metaCmd, {
                                severidade: 'aviso', fase: 'referencia', codigo: 'SUBROTINA_NAO_ENCONTRADA',
                                linha: idx + 1,
                                mensagem: `Rotina "${cmdNome}()" (passo ${posLabel}) chama sub-rotina "${nmS}()" não declarada neste contexto.`
                            }));
                        }
                    }

                    /* Chamada a diálogo declarativo */
                    if (ac === 'DIALOG_FORM' && p.telaId && !String(p.telaId).includes('${')) {
                        if (!setDlgsLow.has(String(p.telaId).toLowerCase())) {
                            erros.push(Object.assign({}, metaCmd, {
                                severidade: 'erro', fase: 'referencia', codigo: 'DIALOGO_INEXISTENTE',
                                linha: idx + 1,
                                mensagem: `Rotina "${cmdNome}()" (passo ${posLabel}) abre tela de diálogo inexistente "${p.telaId}".`
                            }));
                        }
                    }

                    /* Chamada a evento */
                    if (ac === 'CALL_EVENT' && p.evento && !String(p.evento).includes('${')) {
                        const nmE = String(p.evento).replace(/^%_?/, '').trim();
                        if (nmE && !setEvtsLow.has(nmE.toLowerCase())) {
                            avisos.push(Object.assign({}, metaCmd, {
                                severidade: 'aviso', fase: 'referencia', codigo: 'EVENTO_NAO_ENCONTRADO',
                                linha: idx + 1,
                                mensagem: `Rotina "${cmdNome}()" (passo ${posLabel}) dispara evento "%${nmE}" não cadastrado.`
                            }));
                        }
                    }

                    /* Expressões Regex nos passos */
                    [p.padrao, p.regex, p.regexExtrair, p.excluirRegex].forEach((rxCand) => {
                        if (rxCand && typeof rxCand === 'string' && !rxCand.includes('${') && !/^(?:\$|&_)[A-Za-z_][A-Za-z0-9_.-]*$/.test(rxCand.trim())) {
                            const rC = validarRegexString(rxCand);
                            if (!rC.ok) {
                                erros.push(Object.assign({}, metaCmd, {
                                    severidade: 'erro', fase: 'regex', codigo: 'REGEX_PASSO_INVALIDA',
                                    linha: idx + 1,
                                    mensagem: `Regex inválida na rotina "${cmdNome}()" (passo ${posLabel}): ${rC.erro}`,
                                    trecho: rxCand.slice(0, 90)
                                }));
                            }
                        }
                    });

                    /* Recursão em todos os blocos filhos e cláusulas fallback */
                    if (Array.isArray(p.entao)) validarArvorePassos(p.entao, cmdId, cmdNome, posLabel + '.if');
                    if (Array.isArray(p.senao)) validarArvorePassos(p.senao, cmdId, cmdNome, posLabel + '.else');
                    if (Array.isArray(p.passos)) validarArvorePassos(p.passos, cmdId, cmdNome, posLabel);
                    if (Array.isArray(p.tentar)) validarArvorePassos(p.tentar, cmdId, cmdNome, posLabel + '.try');
                    if (Array.isArray(p.capturar)) validarArvorePassos(p.capturar, cmdId, cmdNome, posLabel + '.catch');
                    if (Array.isArray(p.ramos)) p.ramos.forEach((rm, ir) => validarArvorePassos(rm, cmdId, cmdNome, posLabel + `.r${ir + 1}`));
                    if (Array.isArray(p.casos)) p.casos.forEach((cs, ic) => validarArvorePassos(cs && cs.passos, cmdId, cmdNome, posLabel + `.c${ic + 1}`));
                    if (p.fallback && typeof p.fallback === 'object') {
                        if (p.fallback.tipo === 'passo' && p.fallback.passo) validarArvorePassos([p.fallback.passo], cmdId, cmdNome, posLabel + '.fb');
                        else if (p.fallback.tipo === 'bloco' && Array.isArray(p.fallback.passos)) validarArvorePassos(p.fallback.passos, cmdId, cmdNome, posLabel + '.fb');
                    }
                });
            };

            cmds.forEach((c) => {
                if (!c || !c.id) return;
                const cId = c.id;
                const cNome = c.nomePad || c.nome || c.id;
                if (Array.isArray(c._errosParser) && c._errosParser.length > 0) {
                    c._errosParser.forEach((ep) => {
                        erros.push(Object.assign({ contextoId: ctxId, alvoTipo: 'comando', alvoId: cId, alvoNome: cNome, severidade: 'erro', fase: 'parser' }, ep));
                    });
                }
                validarArvorePassos(c.passos || [], cId, cNome);

                /* Round-trip: serializa para JS/Marca e verifica delimitadores + recompilação limpa */
                if (incluirRoundTrip && parser && Array.isArray(c.passos) && c.passos.length > 0 && typeof parser.serializarPassosParaJavaScriptOO === 'function') {
                    try {
                        const linhasSer = parser.serializarPassosParaJavaScriptOO(c.passos, 0, c);
                        const resRt = this.auditarBlocoRotina(linhasSer, { contextoId: ctxId, alvoTipo: 'comando', alvoId: cId, alvoNome: cNome, dialeto: 'marca', _setVarsConhecidasLow: setVarsConhecidasLow });
                        resRt.erros.forEach((eRt) => erros.push(eRt));
                        resRt.avisos.forEach((aRt) => avisos.push(aRt));
                    } catch (eSer) {
                        erros.push({
                            severidade: 'erro', fase: 'serializador', codigo: 'FALHA_ROUNDTRIP',
                            contextoId: ctxId, alvoTipo: 'comando', alvoId: cId, alvoNome: cNome,
                            linha: 1, mensagem: `Falha ao serializar/recompilar rotina "${cNome}()": ${String((eSer && eSer.message) || eSer)}`
                        });
                    }
                }
            });

            return this._consolidarRelatorio(ctxId, ctxNome, erros, avisos, ts);
        }

        /* Audita uma lista inteira de contextos e retorna resumo consolidado */
        auditarTodosContextos(listaCtx = []) {
            const porContexto = {};
            let totalErros = 0;
            let totalAvisos = 0;
            (Array.isArray(listaCtx) ? listaCtx : []).forEach((c) => {
                if (!c || !c.id) return;
                const r = this.auditarContextoCompleto(c, { incluirRoundTrip: true });
                porContexto[c.id] = r;
                totalErros += r.totalErros;
                totalAvisos += r.totalAvisos;
            });
            return { ok: totalErros === 0, totalErros, totalAvisos, porContexto, ts: Date.now() };
        }

        _deduplicarItens(lista) {
            const vist = new Set();
            const out = [];
            (Array.isArray(lista) ? lista : []).forEach((it) => {
                if (!it) return;
                const ch = `${it.severidade}|${it.codigo}|${it.alvoTipo}|${it.alvoId}|${it.linha || 0}|${it.mensagem}`;
                if (!vist.has(ch)) {
                    vist.add(ch);
                    out.push(it);
                }
            });
            return out;
        }

        _consolidarRelatorio(contextoId, contextoNome, errosRaw, avisosRaw, ts) {
            const erros = this._deduplicarItens(errosRaw);
            const avisos = this._deduplicarItens(avisosRaw);
            const porComando = {};
            const porObjeto = {};
            const porEvento = {};
            const porSubtela = {};
            const porCategoria = {
                comandos: { erros: 0, avisos: 0 },
                objetos: { erros: 0, avisos: 0 },
                eventos: { erros: 0, avisos: 0 },
                variaveis: { erros: 0, avisos: 0 },
                subtelas: { erros: 0, avisos: 0 },
                dialogos: { erros: 0, avisos: 0 }
            };

            const registrarNoMapa = (mapa, id, item, ehErro) => {
                if (!id) return;
                if (!mapa[id]) mapa[id] = { erros: 0, avisos: 0, itens: [] };
                if (ehErro) mapa[id].erros++;
                else mapa[id].avisos++;
                mapa[id].itens.push(item);
            };

            const classificar = (item, ehErro) => {
                const tp = String(item.alvoTipo || '').toLowerCase();
                const id = String(item.alvoId || '');
                const campo = ehErro ? 'erros' : 'avisos';
                if (tp === 'comando') { porCategoria.comandos[campo]++; registrarNoMapa(porComando, id, item, ehErro); }
                else if (tp === 'objeto') { porCategoria.objetos[campo]++; registrarNoMapa(porObjeto, id, item, ehErro); }
                else if (tp === 'evento') { porCategoria.eventos[campo]++; registrarNoMapa(porEvento, id, item, ehErro); }
                else if (tp === 'variavel') { porCategoria.variaveis[campo]++; }
                else if (tp === 'subtela') { porCategoria.subtelas[campo]++; registrarNoMapa(porSubtela, id, item, ehErro); }
                else if (tp === 'dialogo') { porCategoria.dialogos[campo]++; }
            };

            erros.forEach((e) => classificar(e, true));
            avisos.forEach((a) => classificar(a, false));

            return {
                ok: erros.length === 0,
                valido: erros.length === 0,
                contextoId,
                contextoNome,
                totalErros: erros.length,
                totalAvisos: avisos.length,
                erros,
                avisos,
                porComando,
                porObjeto,
                porEvento,
                porSubtela,
                porCategoria,
                ts
            };
        }
    }

    JusGovMarcaAuditorParserProfundo.ACOES_MOTOR_CONHECIDAS = ACOES_MOTOR_CONHECIDAS;
    return JusGovMarcaAuditorParserProfundo;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "auditor_parser_profundo";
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
            origem: "src/mod-automate/compiler/auditor-parser-profundo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
