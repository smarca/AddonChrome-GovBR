/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/auditor-parser-profundo.js
- Hash: be3e61d3d1284c147568179b0fa6b4f5
- Sign: 86dbb9772a982d11b45f25cfdf01327dd195024b7df71c33738d87d10a77e99f
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/auditor-parser-profundo.js
 * - Classe Exportada: JusGovMarcaAuditorParserProfundo (self.JusGovMarcaAuditorParserProfundo)
 * - Métodos Públicos: auditarContextoCompleto, auditarTextoMarkdown, auditarBlocoRotina, auditarTodosContextos
 * - Responsabilidade: Auditor Profundo de Parser em 5 Camadas alinhado a Onda 2.1/2.3E1 e ROOT-40.
 * - Referências: ADR-032, ARQ-52, ROOT-40, ADR-205.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaAuditorParserProfundo = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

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
        'WEB_SMART_SELECT', 'WEB_WAIT_READY', 'WINDOW_EXISTS',
        'CHAMADA_AST', 'EXPR_AST', 'NO_AST', 'IMPORT_MODULO', 'EXPORT_MODULO', 'DEFER', 'UNSET', 'DELETE', 'LOOP_FOR',
        'DOM_ACQUIRE', 'DOM_RELEASE', 'DOM_RESET_UNIVERSE', 'DOM_FOCUSED', 'DOM_COUNT',
        'DOM_TEST_SELECTOR', 'DOM_TREE_NAV', 'DOM_RECT_GLOBAL', 'DOM_FROM_POINT', 'DOM_OPTIONS',
        'DOM_GET_ATTR', 'DOM_GET_ATTR_ALL', 'DOM_SET_ATTR_ALL', 'DOM_GET_PROP', 'DOM_SET_PROP',
        'DOM_WATCH_CHANGES', 'DOM_DID_CHANGE', 'DOM_UNWATCH_CHANGES', 'DOM_SMART_SEARCH',
        'DOM_BASE_URI', 'DOM_EXTRACT_TABLE', 'DOM_EXTRACT_LIST', 'DOM_MARK_SEEN', 'DOM_IS_SEEN',
        'DOM_META_SET', 'DOM_META_GET', 'DOM_META_DELETE', 'DOM_WAIT_VISIBLE', 'DOM_ENSURE_VISIBLE',
        'TAB_ZOOM', 'TAB_RELOAD', 'HTTP_PAGE_FETCH', 'HTTP_REQUEST', 'SIGNAL_CREATE', 'SIGNAL_EFFECT',
        /* Onda 2.1 + 2.3E1 (ADR-181 / ADR-205) */
        'UI_MOUNT', 'UI_UNMOUNT', 'UI_ENHANCE_EACH', 'UI_POPOVER', 'UI_CLOSE_POPOVER', 'UI_MOVE_BEFORE', 'UI_CLEAR_ALL', 'UI_INSERT_CSS', 'UI_REMOVE_CSS',
        'DB_GET', 'DB_PUT', 'DB_DELETE', 'DB_QUERY', 'DB_CLEAR', 'PREFS_GET', 'PREFS_SET',
        'CALENDAR_IS_HOLIDAY', 'CALENDAR_IS_BUSINESS_DAY', 'CALENDAR_NEXT_BUSINESS_DAY'
    ]);

    const RX_NAMESPACE_NATIVO_R40 = /^(?:flow|text|type|logic|math|list|date|calendar|regex|web|dom|tab|window|sync|ui|db|prefs|http|fsm|signal|schema|lock|global|dialog|table|clipboard|crypto)\./i;

    function validarRegexString(rxStr) {
        const s = String(rxStr || '').trim();
        if (!s || s === '-' || /^(?:\$|&_)[A-Za-z_][A-Za-z0-9_.-]*$/.test(s)) return { ok: true };
        try { new RegExp(s, 'i'); return { ok: true }; } catch (e) { return { ok: false, erro: String((e && e.message) || e) }; }
    }

    function validarSeletorBasico(tipo, expressao) {
        const expr = String(expressao || '').trim();
        if (!expr) return { ok: false, erro: 'Expressão de seletor vazia.' };
        let pPar = 0, pCol = 0, aspa = null, esc = false;
        for (let i = 0; i < expr.length; i++) {
            const c = expr[i];
            if (aspa) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === aspa) aspa = null; continue; }
            if (c === '"' || c === "'") { aspa = c; continue; }
            if (c === '(') pPar++;
            else if (c === ')') { pPar--; if (pPar < 0) return { ok: false, erro: 'Parêntese ")" sem abertura.' }; }
            else if (c === '[') pCol++;
            else if (c === ']') { pCol--; if (pCol < 0) return { ok: false, erro: 'Colchete "]" sem abertura.' }; }
        }
        if (aspa) return { ok: false, erro: `Aspa ${aspa} não fechada.` };
        if (pPar !== 0 || pCol !== 0) return { ok: false, erro: 'Delimitadores desbalanceados no seletor.' };
        const ehEstendida = expr.includes('>>') || expr.includes('>>>') || expr.includes('<<') || expr.includes('::shadow') || expr.includes('${') || /\$[A-Za-z_]/.test(expr) || expr.startsWith('<') || expr.includes(':contains(') || /:eq\(/i.test(expr) || /\[[A-Za-z]+@=|\[Text/i.test(expr) || /\.[A-Za-z0-9_-]+\*/.test(expr);
        if (String(tipo || '').toUpperCase() === 'CSS' && !ehEstendida && typeof document !== 'undefined' && typeof document.querySelector === 'function') {
            try { document.querySelector(expr); } catch (eCss) { return { ok: false, erro: 'Seletor CSS inválido: ' + String((eCss && eCss.message) || eCss) }; }
        }
        return { ok: true };
    }

    class JusGovMarcaAuditorParserProfundo {
        static get NULL_OBJECT() {
            return Object.freeze({ auditarBlocoRotina: () => ({ ok: true, erros: [], avisos: [] }), auditarTextoMarkdown: () => ({ ok: true, erros: [], avisos: [], totalErros: 0, totalAvisos: 0 }), auditarContextoCompleto: () => ({ ok: true, erros: [], avisos: [], totalErros: 0, totalAvisos: 0 }), auditarTodosContextos: () => ({ ok: true, totalErros: 0, totalAvisos: 0, porContexto: {} }) });
        }
        constructor(opcoes = {}) { this._parserMd = (opcoes && opcoes.parserMd) || null; }
        _obterParser() {
            if (this._parserMd) return this._parserMd;
            const ClsP = (typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd === 'function') ? self.JusGovAutomateParserMd : ((typeof window !== 'undefined' && typeof window.JusGovAutomateParserMd === 'function') ? window.JusGovAutomateParserMd : null);
            if (ClsP) this._parserMd = new ClsP();
            return this._parserMd;
        }

        auditarBlocoRotina(codigoOuLinhas, metaAlvo = {}) {
            const linhas = Array.isArray(codigoOuLinhas) ? codigoOuLinhas : String(codigoOuLinhas || '').split(/\r?\n/);
            const erros = [], avisos = [], parser = this._obterParser();
            /* ADR-224 / ADR-234: Parser AST Marca v2.5 é juiz primário; legado entra apenas se AST indisponível ou apontar erro */
            const ParAstCls = (typeof self !== 'undefined' && typeof self.JusGovMarcaParser === 'function') ? self.JusGovMarcaParser : ((typeof window !== 'undefined' && typeof window.JusGovMarcaParser === 'function') ? window.JusGovMarcaParser : null);
            let astCompilouLimpo = false;
            if (ParAstCls) {
                try {
                    const rAst = new ParAstCls().analisarCodigo(linhas.join('\n'), { arquivo: String(metaAlvo.rotina || 'rotina.marca') });
                    const errsAst = Array.isArray(rAst && rAst.erros) ? rAst.erros : [];
                    if (errsAst.length === 0) astCompilouLimpo = true;
                    else errsAst.forEach((ea) => erros.push(Object.assign({}, metaAlvo, ea)));
                } catch (eAst) {
                    erros.push(Object.assign({}, metaAlvo, { severidade: 'erro', fase: 'parser', codigo: 'EXCECAO_AST', linha: 1, coluna: 1, mensagem: 'Exceção no parser AST: ' + String((eAst && eAst.message) || eAst) }));
                }
            }
            if (!astCompilouLimpo && !ParAstCls && parser && typeof parser.compilarBlocoJgParaPassos === 'function') {
                try {
                    const passos = parser.compilarBlocoJgParaPassos(linhas, metaAlvo.dialeto || '');
                    const errsParser = Array.isArray(passos && passos.__errosParser) ? passos.__errosParser : (Array.isArray(parser.ultimosErrosParser) ? parser.ultimosErrosParser : []);
                    errsParser.forEach((ep) => erros.push(Object.assign({}, metaAlvo, { severidade: 'erro', fase: 'parser', codigo: ep.codigo || 'QUEBRA_PARSER', linha: ep.linha || 0, coluna: ep.coluna || 1, mensagem: ep.mensagem || 'Instrução não reconhecida.', trecho: ep.trecho || '' })));
                } catch (eComp) {
                    erros.push(Object.assign({}, metaAlvo, { severidade: 'erro', fase: 'parser', codigo: 'EXCECAO_PARSER', linha: 1, coluna: 1, mensagem: 'Exceção ao compilar bloco: ' + String((eComp && eComp.message) || eComp) }));
                }
            }
            linhas.forEach((ln, idx) => {
                const trim = String(ln || '').trim();
                if (!trim || /^\/\/(?:[ \t]|$)/.test(trim) || /^#(?:[ \t]|$)/.test(trim) || /^REM(?:[ \t]|$)/i.test(trim) || trim.startsWith('/*')) return;
                if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(trim)) {
                    erros.push(Object.assign({}, metaAlvo, { severidade: 'erro', fase: 'seguranca', codigo: 'CSP_EVAL_PROIBIDO', linha: idx + 1, coluna: 1, mensagem: 'eval()/Function() proibidos pela CSP MV3.', trecho: trim.slice(0, 100) }));
                }
            });
            return { ok: erros.length === 0, erros, avisos };
        }

        auditarTextoMarkdown(textoMd, nomeArquivo = 'contexto.md') {
            const parser = this._obterParser(), erros = [], avisos = [];
            if (!parser || typeof parser.compilarMarkdownParaDados !== 'function') return { ok: true, erros, avisos, dados: null };
            let dados = null;
            try { dados = parser.compilarMarkdownParaDados(String(textoMd || '')); }
            catch (eMd) { return { ok: false, erros: [{ severidade: 'erro', fase: 'parser', codigo: 'EXCECAO_MD', arquivo: nomeArquivo, linha: 1, coluna: 1, mensagem: 'Falha ao analisar Markdown: ' + String((eMd && eMd.message) || eMd) }], avisos, dados: null }; }
            if (dados && dados.diagnosticoParser && Array.isArray(dados.diagnosticoParser.erros)) dados.diagnosticoParser.erros.forEach((e) => erros.push(Object.assign({ arquivo: nomeArquivo }, e)));
            if (dados && Array.isArray(dados.contextos)) dados.contextos.forEach((ctx) => { const rep = this.auditarContextoCompleto(ctx, { incluirRoundTrip: true }); rep.erros.forEach((e) => erros.push(Object.assign({ arquivo: nomeArquivo }, e))); rep.avisos.forEach((a) => avisos.push(Object.assign({ arquivo: nomeArquivo }, a))); });
            return { ok: erros.length === 0, erros: this._deduplicarItens(erros), avisos: this._deduplicarItens(avisos), dados };
        }

        auditarContextoCompleto(ctx, opcoes = {}) {
            const ts = Date.now(), erros = [], avisos = [], ctxId = String((ctx && ctx.id) || 'contexto'), ctxNome = String((ctx && ctx.nome) || ctxId);
            const incluirRoundTrip = opcoes.incluirRoundTrip !== false, parser = this._obterParser();
            if (!ctx || typeof ctx !== 'object') {
                erros.push({ severidade: 'erro', fase: 'estrutura', codigo: 'CONTEXTO_NULO', contextoId: ctxId, alvoTipo: 'contexto', alvoId: ctxId, mensagem: 'Estrutura do contexto ausente.' });
                return this._consolidarRelatorio(ctxId, ctxNome, erros, avisos, ts);
            }
            const cmds = Array.isArray(opcoes.comandos) ? opcoes.comandos : (Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : []);
            const objs = (opcoes.objetos && typeof opcoes.objetos === 'object') ? opcoes.objetos : ((ctx.repositorioObjetos && typeof ctx.repositorioObjetos === 'object') ? ctx.repositorioObjetos : {});
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const eventos = Array.isArray(opcoes.eventos) ? opcoes.eventos : (Array.isArray(ctx.eventosContexto) ? ctx.eventosContexto : (Array.isArray(ctx.eventos) ? ctx.eventos : []));
            const vinculos = Array.isArray(opcoes.vinculosDom) ? opcoes.vinculosDom : (Array.isArray(ctx.variaveisVinculadasDom) ? ctx.variaveisVinculadasDom : []);
            const telasDlg = (ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};

            const setObjsLow = new Set(Object.keys(objs).map((k) => k.toLowerCase()));
            const setSubsLow = new Set(subtelas.filter(Boolean).map((s) => String(s.id || s.nome || '').toLowerCase()));
            const setEvtsLow = new Set(eventos.filter(Boolean).map((e) => String(e.id || e.nome || '').toLowerCase()));
            const setDlgsLow = new Set(Object.keys(telasDlg).map((k) => k.toLowerCase()));
            const setCmdsLow = new Set();
            cmds.forEach((c) => { if (!c) return; if (c.id) setCmdsLow.add(String(c.id).toLowerCase()); if (c.nomePad) setCmdsLow.add(String(c.nomePad).toLowerCase()); if (c.nome) setCmdsLow.add(String(c.nome).toLowerCase()); });

            if (ctx.diagnosticoParser && Array.isArray(ctx.diagnosticoParser.erros)) ctx.diagnosticoParser.erros.forEach((ep) => erros.push(Object.assign({ contextoId: ctxId, severidade: 'erro', fase: 'parser' }, ep)));

            Object.keys(objs).forEach((idObj) => {
                const o = objs[idObj]; if (!o || o.desabilitado || o.desativado) return;
                const sels = Array.isArray(o.seletores) && o.seletores.length > 0 ? o.seletores : (o.seletor ? [{ tipo: o.tipo || 'CSS', expressao: o.seletor }] : []);
                if (sels.length === 0) erros.push({ severidade: 'erro', fase: 'objeto', codigo: 'OBJETO_SEM_SELETOR', contextoId: ctxId, alvoTipo: 'objeto', alvoId: idObj, mensagem: `Objeto "@_${idObj}" sem seletor configurado.` });
                else sels.forEach((s, iSel) => { if (!s || s.desabilitado) return; const chk = validarSeletorBasico(s.tipo, s.expressao); if (!chk.ok) erros.push({ severidade: 'erro', fase: 'seletor', codigo: 'SELETOR_INVALIDO', contextoId: ctxId, alvoTipo: 'objeto', alvoId: idObj, mensagem: `Seletor #${iSel + 1} de "@_${idObj}": ${chk.erro}`, trecho: String(s.expressao || '').slice(0, 100) }); });
            });

            vinculos.forEach((v) => {
                if (!v || !v.variavel) return;
                const objRef = String(v.objeto || '').replace(/^@_?|^obj\./i, '').replace(/\[[^\]]+\]$/, '').trim();
                if (objRef && objRef !== '__page__' && !setObjsLow.has(objRef.toLowerCase())) erros.push({ severidade: 'erro', fase: 'referencia', codigo: 'VINCULO_OBJETO_INEXISTENTE', contextoId: ctxId, alvoTipo: 'variavel', alvoId: v.variavel, mensagem: `Vínculo DOM "$_${v.variavel}" aponta para objeto inexistente "@_${objRef}".` });
                if (v.regex) { const rChk = validarRegexString(v.regex); if (!rChk.ok) erros.push({ severidade: 'erro', fase: 'regex', codigo: 'REGEX_INVALIDA', contextoId: ctxId, alvoTipo: 'variavel', alvoId: v.variavel, mensagem: `Regex inválida em "$_${v.variavel}": ${rChk.erro}` }); }
            });

            eventos.forEach((ev) => {
                if (!ev || ev.ativo === false) return;
                const evId = ev.id || ev.nome || 'Evt';
                if (ev.alvoTipo === 'objeto' && ev.objetoId) { const ob = String(ev.objetoId).replace(/^@_?/, '').trim(); if (!setObjsLow.has(ob.toLowerCase())) erros.push({ severidade: 'erro', fase: 'referencia', codigo: 'EVENTO_OBJETO_INEXISTENTE', contextoId: ctxId, alvoTipo: 'evento', alvoId: evId, mensagem: `Evento "%_${evId}" referencia objeto inexistente "@_${ob}".` }); }
                else if (ev.alvoTipo === 'janela' && ev.subtelaId && ev.subtelaId !== '__contexto__' && !setSubsLow.has(String(ev.subtelaId).toLowerCase())) avisos.push({ severidade: 'aviso', fase: 'referencia', codigo: 'EVENTO_JANELA_INEXISTENTE', contextoId: ctxId, alvoTipo: 'evento', alvoId: evId, mensagem: `Evento "%_${evId}" aponta para janela não cadastrada "#_${ev.subtelaId}".` });
                (Array.isArray(ev.comandos) ? ev.comandos : []).forEach((cRef) => { const cr = String(cRef || '').replace(/\(\)\s*$/, '').trim(); if (cr && !setCmdsLow.has(cr.toLowerCase())) erros.push({ severidade: 'erro', fase: 'referencia', codigo: 'EVENTO_COMANDO_INEXISTENTE', contextoId: ctxId, alvoTipo: 'evento', alvoId: evId, mensagem: `Evento "%_${evId}" aciona rotina inexistente "${cr}()".` }); });
            });

            const validarArvorePassos = (passos, cmdId, cmdNome, trilha = '') => {
                if (!Array.isArray(passos)) return;
                passos.forEach((p, idx) => {
                    if (!p || typeof p !== 'object' || p.desativado === true || p.desabilitado === true) return;
                    const ac = String(p.acao || p.tipo || '').toUpperCase().trim(), posLabel = trilha ? `${trilha}.${idx + 1}` : `${idx + 1}`;
                    const metaCmd = { contextoId: ctxId, alvoTipo: 'comando', alvoId: cmdId, alvoNome: cmdNome, passoPos: posLabel };
                    if (!ac || ac === 'PARSER_ERROR') { erros.push(Object.assign({}, metaCmd, { severidade: 'erro', fase: 'parser', codigo: 'PASSO_QUEBRA_PARSER', linha: p.linha || (idx + 1), mensagem: p.motivo || `Quebra de parser em "${cmdNome}()" (passo ${posLabel}).`, trecho: String(p.codigoBruto || '').slice(0, 110) })); return; }
                    if (!ACOES_MOTOR_CONHECIDAS.has(ac)) erros.push(Object.assign({}, metaCmd, { severidade: 'erro', fase: 'parser', codigo: 'ACAO_DESCONHECIDA', linha: p.linha || (idx + 1), mensagem: `Ação desconhecida "${ac}" em "${cmdNome}()" (passo ${posLabel}).` }));
                    if (ac === 'CALL_SUBFLOW' && p.subfluxo && !String(p.subfluxo).includes('::') && !String(p.subfluxo).includes('${') && !p.contextoAlvo) {
                        const nmS = String(p.subfluxo).replace(/\(\)\s*$/, '').trim();
                        if (nmS && !setCmdsLow.has(nmS.toLowerCase()) && !RX_NAMESPACE_NATIVO_R40.test(nmS)) avisos.push(Object.assign({}, metaCmd, { severidade: 'aviso', fase: 'referencia', codigo: 'SUBROTINA_NAO_ENCONTRADA', linha: idx + 1, mensagem: `Rotina "${cmdNome}()" chama sub-rotina "${nmS}()" não declarada.` }));
                    }
                    if (ac === 'DIALOG_FORM' && p.telaId && !String(p.telaId).includes('${') && !setDlgsLow.has(String(p.telaId).replace(/^@@_/, '').toLowerCase())) erros.push(Object.assign({}, metaCmd, { severidade: 'erro', fase: 'referencia', codigo: 'DIALOGO_INEXISTENTE', linha: idx + 1, mensagem: `Rotina "${cmdNome}()" abre diálogo inexistente "@@_${p.telaId}".` }));
                    if (ac === 'CALL_EVENT' && p.evento && !String(p.evento).includes('${')) { const nmE = String(p.evento).replace(/^%_?/, '').trim(); if (nmE && !setEvtsLow.has(nmE.toLowerCase())) avisos.push(Object.assign({}, metaCmd, { severidade: 'aviso', fase: 'referencia', codigo: 'EVENTO_NAO_ENCONTRADO', linha: idx + 1, mensagem: `Evento "%_${nmE}" não cadastrado.` })); }
                    [p.padrao, p.regex, p.regexExtrair, p.excluirRegex].forEach((rxCand) => { if (rxCand && typeof rxCand === 'string' && !rxCand.includes('${') && !/^(?:\$|&_)[A-Za-z_][A-Za-z0-9_.-]*$/.test(rxCand.trim())) { const rC = validarRegexString(rxCand); if (!rC.ok) erros.push(Object.assign({}, metaCmd, { severidade: 'erro', fase: 'regex', codigo: 'REGEX_PASSO_INVALIDA', linha: idx + 1, mensagem: `Regex inválida em "${cmdNome}()": ${rC.erro}` })); } });
                    if (Array.isArray(p.entao)) validarArvorePassos(p.entao, cmdId, cmdNome, posLabel + '.if');
                    if (Array.isArray(p.senao)) validarArvorePassos(p.senao, cmdId, cmdNome, posLabel + '.else');
                    if (Array.isArray(p.passos)) validarArvorePassos(p.passos, cmdId, cmdNome, posLabel);
                    if (Array.isArray(p.tentar)) validarArvorePassos(p.tentar, cmdId, cmdNome, posLabel + '.try');
                    if (Array.isArray(p.capturar)) validarArvorePassos(p.capturar, cmdId, cmdNome, posLabel + '.catch');
                    if (Array.isArray(p.ramos)) p.ramos.forEach((rm, ir) => validarArvorePassos(rm, cmdId, cmdNome, posLabel + `.r${ir + 1}`));
                    if (Array.isArray(p.casos)) p.casos.forEach((cs, ic) => validarArvorePassos(cs && cs.passos, cmdId, cmdNome, posLabel + `.c${ic + 1}`));
                });
            };

            cmds.forEach((c) => {
                if (!c || !c.id) return;
                const cId = c.id, cNome = c.nomePad || c.nome || c.id;
                if (Array.isArray(c._errosParser)) c._errosParser.forEach((ep) => erros.push(Object.assign({ contextoId: ctxId, alvoTipo: 'comando', alvoId: cId, alvoNome: cNome, severidade: 'erro', fase: 'parser' }, ep)));
                validarArvorePassos(c.passos || [], cId, cNome);
                if (incluirRoundTrip && parser && Array.isArray(c.passos) && c.passos.length > 0 && typeof parser.serializarPassosParaJavaScriptOO === 'function') {
                    try {
                        const resRt = this.auditarBlocoRotina(parser.serializarPassosParaJavaScriptOO(c.passos, 0, c), { contextoId: ctxId, alvoTipo: 'comando', alvoId: cId, alvoNome: cNome, dialeto: 'marca' });
                        resRt.erros.forEach((eRt) => erros.push(eRt));
                        resRt.avisos.forEach((aRt) => avisos.push(aRt));
                    } catch (eSer) {
                        erros.push({ severidade: 'erro', fase: 'serializador', codigo: 'FALHA_ROUNDTRIP', contextoId: ctxId, alvoTipo: 'comando', alvoId: cId, alvoNome: cNome, linha: 1, mensagem: `Falha round-trip "${cNome}()": ${String((eSer && eSer.message) || eSer)}` });
                    }
                }
            });
            return this._consolidarRelatorio(ctxId, ctxNome, erros, avisos, ts);
        }

        auditarTodosContextos(listaCtx = []) {
            const porContexto = {}; let totalErros = 0, totalAvisos = 0;
            (Array.isArray(listaCtx) ? listaCtx : []).forEach((c) => { if (!c || !c.id) return; const r = this.auditarContextoCompleto(c, { incluirRoundTrip: true }); porContexto[c.id] = r; totalErros += r.totalErros; totalAvisos += r.totalAvisos; });
            return { ok: totalErros === 0, totalErros, totalAvisos, porContexto, ts: Date.now() };
        }

        _deduplicarItens(lista) {
            const vist = new Set(), out = [];
            (Array.isArray(lista) ? lista : []).forEach((it) => { if (!it) return; const ch = `${it.severidade}|${it.codigo}|${it.alvoTipo}|${it.alvoId}|${it.linha || 0}|${it.mensagem}`; if (!vist.has(ch)) { vist.add(ch); out.push(it); } });
            return out;
        }

        _consolidarRelatorio(contextoId, contextoNome, errosRaw, avisosRaw, ts) {
            const erros = this._deduplicarItens(errosRaw), avisos = this._deduplicarItens(avisosRaw);
            const porComando = {}, porObjeto = {}, porEvento = {}, porSubtela = {};
            const porCategoria = { comandos: { erros: 0, avisos: 0 }, objetos: { erros: 0, avisos: 0 }, eventos: { erros: 0, avisos: 0 }, variaveis: { erros: 0, avisos: 0 }, subtelas: { erros: 0, avisos: 0 }, dialogos: { erros: 0, avisos: 0 } };
            const regM = (m, id, it, e) => { if (!id) return; if (!m[id]) m[id] = { erros: 0, avisos: 0, itens: [] }; if (e) m[id].erros++; else m[id].avisos++; m[id].itens.push(it); };
            const cls = (it, e) => {
                const tp = String(it.alvoTipo || '').toLowerCase(), id = String(it.alvoId || ''), f = e ? 'erros' : 'avisos';
                if (tp === 'comando') { porCategoria.comandos[f]++; regM(porComando, id, it, e); }
                else if (tp === 'objeto') { porCategoria.objetos[f]++; regM(porObjeto, id, it, e); }
                else if (tp === 'evento') { porCategoria.eventos[f]++; regM(porEvento, id, it, e); }
                else if (tp === 'variavel') porCategoria.variaveis[f]++;
                else if (tp === 'subtela') { porCategoria.subtelas[f]++; regM(porSubtela, id, it, e); }
                else if (tp === 'dialogo') porCategoria.dialogos[f]++;
            };
            erros.forEach((e) => cls(e, true)); avisos.forEach((a) => cls(a, false));
            return { ok: erros.length === 0, valido: erros.length === 0, contextoId, contextoNome, totalErros: erros.length, totalAvisos: avisos.length, erros, avisos, porComando, porObjeto, porEvento, porSubtela, porCategoria, ts };
        }
    }

    JusGovMarcaAuditorParserProfundo.ACOES_MOTOR_CONHECIDAS = ACOES_MOTOR_CONHECIDAS;
    return JusGovMarcaAuditorParserProfundo;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'auditor_parser_profundo';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/auditor-parser-profundo.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
