/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/parser-pascal-canonico.js
- Hash: 68cf9e13a59233753e95c73a384e58ac
- Sign: cbab7fab277e77e46896ec55a2736977f61d494c72ab85c7f0def11446b18d07
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/parser-pascal-canonico.js
 * - Classe Exportada: JusGovMarcaParserPascal (self.JusGovMarcaParserPascal)
 * - Métodos Públicos: tokenizar, analisar, parse
 * - Responsabilidade: Lexer e Parser Recursive Descent completo para linguagem estruturada
 *   estilo Pascal/Automação (`program`, `var`, `begin ... end`, `if ... then ... else`,
 *   `while ... do`, `for ... := ... to/downto ... do`, `procedure`, `function`, `return`,
 *   `break`, `continue`, `await`, `:=`, `<>`, `<=`, `>=`, `and`, `or`, `not`, comentários
 *   `{ ... }` e `// ...`), emitindo AST Canônica compatível com `JusGovMarcaAdaptadorEstree`,
 *   `JusGovMarcaInterpretadorAst`, `JusGovDiagnosticService` e `JusGovMarcaTranspiladorJs`.
 * - Referências: ROOT-00 (CWS MV3), ROOT-24 (0.0.0-dev), ROOT-25 (Zero Bytecode), ADR-083, ARQ-113.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaParserPascal = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const KEYWORDS_PASCAL = new Set([
        'program', 'var', 'begin', 'end', 'if', 'then', 'else',
        'while', 'do', 'for', 'to', 'downto', 'procedure', 'function',
        'return', 'break', 'continue', 'await', 'and', 'or', 'not',
        'true', 'false', 'null', 'nil', 'integer', 'string', 'boolean', 'any', 'real', 'div', 'mod'
    ]);

    class PascalLexer {
        constructor(source) {
            this.src = String(source || '');
            this.pos = 0;
            this.line = 1;
            this.col = 1;
        }

        tokenize() {
            const tokens = [];
            const n = this.src.length;
            while (this.pos < n) {
                const ch = this.src[this.pos];

                if (/\s/.test(ch)) {
                    if (ch === '\n') { this.line++; this.col = 1; }
                    else this.col++;
                    this.pos++;
                    continue;
                }

                /* Comentário bloco { ... } */
                if (ch === '{') {
                    const startC = { line: this.line, col: this.col };
                    this.pos++; this.col++;
                    while (this.pos < n && this.src[this.pos] !== '}') {
                        if (this.src[this.pos] === '\n') { this.line++; this.col = 1; }
                        else this.col++;
                        this.pos++;
                    }
                    if (this.pos >= n) this.error('Comentário de bloco { ... } não fechado', startC);
                    this.pos++; this.col++;
                    continue;
                }
                /* Comentário de linha // ... */
                if (ch === '/' && this.src[this.pos + 1] === '/') {
                    while (this.pos < n && this.src[this.pos] !== '\n') this.pos++;
                    continue;
                }
                /* Comentário (* ... *) */
                if (ch === '(' && this.src[this.pos + 1] === '*') {
                    this.pos += 2; this.col += 2;
                    while (this.pos + 1 < n && !(this.src[this.pos] === '*' && this.src[this.pos + 1] === ')')) {
                        if (this.src[this.pos] === '\n') { this.line++; this.col = 1; }
                        else this.col++;
                        this.pos++;
                    }
                    if (this.pos + 1 < n) { this.pos += 2; this.col += 2; }
                    continue;
                }

                const startLoc = { line: this.line, col: this.col };

                /* Strings com aspas simples ('texto', '' escapa aspa simples) ou aspas duplas */
                if (ch === "'" || ch === '"') {
                    const q = ch;
                    this.pos++; this.col++;
                    let val = '';
                    while (this.pos < n) {
                        const c = this.src[this.pos];
                        if (c === q) {
                            if (q === "'" && this.src[this.pos + 1] === "'") {
                                val += "'";
                                this.pos += 2; this.col += 2;
                                continue;
                            }
                            break;
                        }
                        if (c === '\\' && this.pos + 1 < n) {
                            const nxt = this.src[this.pos + 1];
                            val += (nxt === 'n' ? '\n' : (nxt === 't' ? '\t' : (nxt === 'r' ? '\r' : nxt)));
                            this.pos += 2; this.col += 2;
                            continue;
                        }
                        if (c === '\n') break;
                        val += this.src[this.pos++];
                        this.col++;
                    }
                    if (this.src[this.pos] !== q) this.error('String não fechada', startLoc);
                    this.pos++; this.col++;
                    tokens.push({ type: 'STRING', value: val, loc: startLoc });
                    continue;
                }

                /* Números */
                if (/[0-9]/.test(ch)) {
                    let num = '';
                    let ponto = false;
                    while (this.pos < n && (/[0-9]/.test(this.src[this.pos]) || (!ponto && this.src[this.pos] === '.' && /[0-9]/.test(this.src[this.pos + 1] || '')))) {
                        if (this.src[this.pos] === '.') ponto = true;
                        num += this.src[this.pos++];
                        this.col++;
                    }
                    tokens.push({ type: 'NUMBER', value: Number(num), loc: startLoc });
                    continue;
                }

                /* Identificadores e Palavras-chave (case-insensitive nas keywords, preserva case do ID) */
                if (/[a-zA-Z_$]/.test(ch)) {
                    let id = '';
                    while (this.pos < n && /[a-zA-Z0-9_$]/.test(this.src[this.pos])) {
                        id += this.src[this.pos++];
                        this.col++;
                    }
                    const lower = id.toLowerCase();
                    if (KEYWORDS_PASCAL.has(lower)) {
                        tokens.push({ type: 'KW', value: lower, loc: startLoc });
                    } else {
                        tokens.push({ type: 'ID', value: id, loc: startLoc });
                    }
                    continue;
                }

                /* Operadores compostos (:=, <>, <=, >=) */
                const two = this.src.slice(this.pos, this.pos + 2);
                if (two === ':=' || two === '<>' || two === '<=' || two === '>=') {
                    tokens.push({ type: 'OP', value: two, loc: startLoc });
                    this.pos += 2; this.col += 2;
                    continue;
                }

                /* Símbolos simples */
                if ('+-*/=<>.,:;()[]'.includes(ch)) {
                    tokens.push({ type: 'SYM', value: ch, loc: startLoc });
                    this.pos++; this.col++;
                    continue;
                }

                this.error(`Caractere inesperado: ${ch}`, startLoc);
            }

            tokens.push({ type: 'EOF', value: null, loc: { line: this.line, col: this.col } });
            return tokens;
        }

        error(msg, loc) {
            const err = new SyntaxError(msg);
            err.loc = { line: loc.line, column: Math.max(0, loc.col - 1) };
            err.linha = loc.line;
            err.coluna = loc.col;
            err.codigo = 'PASCAL_LEX_ERRO';
            throw err;
        }
    }

    class JusGovMarcaParserPascal {
        static get NULL_OBJECT() { return Object.freeze({ parse: () => ({ type: 'Program', body: [] }) }); }
        static tokenizar(source) {
            return new PascalLexer(source).tokenize();
        }

        static parse(source) {
            return new JusGovMarcaParserPascal(source).parseProgram();
        }

        constructor(source = '') {
            this.tokens = new PascalLexer(source).tokenize();
            this.idx = 0;
        }

        analisar(source) {
            this.tokens = new PascalLexer(source).tokenize();
            this.idx = 0;
            return this.parseProgram();
        }

        peek(offset = 0) {
            const i = this.idx + offset;
            return (i >= 0 && i < this.tokens.length) ? this.tokens[i] : this.tokens[this.tokens.length - 1];
        }

        next() {
            const t = this.peek(0);
            if (this.idx < this.tokens.length - 1) this.idx++;
            return t;
        }

        match(type, value = null) {
            const t = this.peek();
            if (t.type === type && (value === null || t.value === value)) return this.next();
            return null;
        }

        expect(type, value = null) {
            const t = this.match(type, value);
            if (!t) {
                const curr = this.peek();
                const err = new SyntaxError(`Esperado '${value || type}', encontrado '${curr.value !== null ? curr.value : 'EOF'}'`);
                err.loc = { line: curr.loc.line, column: Math.max(0, curr.loc.col - 1) };
                err.linha = curr.loc.line;
                err.coluna = curr.loc.col;
                err.codigo = 'PASCAL_PARSE_ERRO';
                throw err;
            }
            return t;
        }

        parseProgram() {
            const body = [];
            const loc = this.peek().loc;

            if (this.match('KW', 'program')) {
                this.expect('ID');
                this.expect('SYM', ';');
            }

            while (this.peek().type === 'KW' && (this.peek().value === 'var' || this.peek().value === 'procedure' || this.peek().value === 'function')) {
                if (this.match('KW', 'var')) body.push(...this.parseVarSection());
                else body.push(this.parseRoutine());
            }

            if (this.peek().type === 'KW' && this.peek().value === 'begin') {
                const mainBlock = this.parseCompoundStatement();
                body.push(...mainBlock.body);
                this.match('SYM', '.');
            } else {
                while (this.peek().type !== 'EOF') {
                    body.push(this.parseStatement());
                    this.match('SYM', ';');
                }
            }

            return { type: 'Program', body, loc };
        }

        parseVarSection() {
            const decls = [];
            while (this.peek().type === 'ID') {
                const loc = this.peek().loc;
                const names = [this.expect('ID').value];
                while (this.match('SYM', ',')) names.push(this.expect('ID').value);
                this.expect('SYM', ':');
                this.next(); /* tipo: integer, string, boolean, any, etc. */
                let initExpr = { type: 'Literal', value: null, loc };
                if (this.match('SYM', '=') || this.match('OP', ':=')) {
                    initExpr = this.parseExpression();
                }
                this.expect('SYM', ';');
                for (let i = 0; i < names.length; i++) {
                    decls.push({
                        type: 'VarDecl',
                        kind: 'let',
                        name: names[i],
                        pattern: { kind: 'id', name: names[i] },
                        init: initExpr,
                        loc
                    });
                }
            }
            return decls;
        }

        parseRoutine() {
            const isFunc = Boolean(this.match('KW', 'function'));
            if (!isFunc) this.expect('KW', 'procedure');
            const loc = this.peek().loc;
            const name = this.expect('ID').value;
            const params = [];

            if (this.match('SYM', '(')) {
                if (!this.match('SYM', ')')) {
                    do {
                        this.match('KW', 'var');
                        const pNames = [this.expect('ID').value];
                        while (this.match('SYM', ',')) pNames.push(this.expect('ID').value);
                        if (this.match('SYM', ':')) this.next(); /* tipo opcional */
                        for (let i = 0; i < pNames.length; i++) params.push({ kind: 'id', name: pNames[i] });
                    } while (this.match('SYM', ';') || this.match('SYM', ','));
                    this.expect('SYM', ')');
                }
            }

            if (isFunc) {
                this.expect('SYM', ':');
                this.next(); /* tipo de retorno */
            }
            this.expect('SYM', ';');

            const localVars = this.match('KW', 'var') ? this.parseVarSection() : [];
            const compound = this.parseCompoundStatement();
            this.match('SYM', ';');

            return {
                type: 'FuncDecl',
                name,
                params,
                async: true,
                body: { type: 'Block', body: [...localVars, ...compound.body], loc },
                loc
            };
        }

        parseCompoundStatement() {
            const start = this.expect('KW', 'begin');
            const stmts = [];
            while (!(this.peek().type === 'KW' && this.peek().value === 'end') && this.peek().type !== 'EOF') {
                if (this.match('SYM', ';')) continue;
                stmts.push(this.parseStatement());
                this.match('SYM', ';');
            }
            this.expect('KW', 'end');
            return { type: 'Block', body: stmts, loc: start.loc };
        }

        parseStatement() {
            const t = this.peek();
            if (t.type === 'KW') {
                switch (t.value) {
                    case 'begin':
                        return this.parseCompoundStatement();
                    case 'if': {
                        this.next();
                        const test = this.parseExpression();
                        this.expect('KW', 'then');
                        const consequent = this.parseStatement();
                        const alternate = this.match('KW', 'else') ? this.parseStatement() : null;
                        return { type: 'If', test, consequent, alternate, loc: t.loc };
                    }
                    case 'while': {
                        this.next();
                        const test = this.parseExpression();
                        this.expect('KW', 'do');
                        const body = this.parseStatement();
                        return { type: 'While', test, body, loc: t.loc };
                    }
                    case 'for': {
                        this.next();
                        const varName = this.expect('ID').value;
                        this.expect('OP', ':=');
                        const startExpr = this.parseExpression();
                        const isDown = Boolean(this.match('KW', 'downto'));
                        if (!isDown) this.expect('KW', 'to');
                        const endExpr = this.parseExpression();
                        this.expect('KW', 'do');
                        const body = this.parseStatement();
                        const idNode = { type: 'Id', name: varName, loc: t.loc };
                        return {
                            type: 'For',
                            init: { type: 'Assign', op: '=', target: idNode, value: startExpr, loc: t.loc },
                            test: { type: 'Binary', op: isDown ? '>=' : '<=', left: idNode, right: endExpr, loc: t.loc },
                            update: {
                                type: 'Assign',
                                op: '=',
                                target: idNode,
                                value: { type: 'Binary', op: isDown ? '-' : '+', left: idNode, right: { type: 'Literal', value: 1, loc: t.loc }, loc: t.loc },
                                loc: t.loc
                            },
                            body,
                            loc: t.loc
                        };
                    }
                    case 'break':
                        this.next();
                        return { type: 'Break', loc: t.loc };
                    case 'continue':
                        this.next();
                        return { type: 'Continue', loc: t.loc };
                    case 'return': {
                        this.next();
                        const semArg = (this.peek().type === 'SYM' && this.peek().value === ';')
                            || (this.peek().type === 'KW' && this.peek().value === 'end')
                            || this.peek().type === 'EOF';
                        return { type: 'Return', argument: semArg ? null : this.parseExpression(), loc: t.loc };
                    }
                }
            }

            const expr = this.parseExpression();
            if (this.match('OP', ':=')) {
                const value = this.parseExpression();
                return { type: 'Assign', op: '=', target: expr, value, loc: expr.loc };
            }
            return expr;
        }

        parseExpression() { return this.parseLogicalOr(); }

        parseLogicalOr() {
            let left = this.parseLogicalAnd();
            while (this.match('KW', 'or')) {
                left = { type: 'Binary', op: '||', left, right: this.parseLogicalAnd(), loc: left.loc };
            }
            return left;
        }

        parseLogicalAnd() {
            let left = this.parseComparison();
            while (this.match('KW', 'and')) {
                left = { type: 'Binary', op: '&&', left, right: this.parseComparison(), loc: left.loc };
            }
            return left;
        }

        parseComparison() {
            let left = this.parseAdditive();
            const t = this.peek();
            if ((t.type === 'SYM' && (t.value === '=' || t.value === '<' || t.value === '>')) ||
                (t.type === 'OP' && (t.value === '<>' || t.value === '<=' || t.value === '>='))) {
                this.next();
                const op = t.value === '=' ? '===' : (t.value === '<>' ? '!==' : t.value);
                left = { type: 'Binary', op, left, right: this.parseAdditive(), loc: left.loc };
            }
            return left;
        }

        parseAdditive() {
            let left = this.parseMultiplicative();
            while (this.peek().type === 'SYM' && (this.peek().value === '+' || this.peek().value === '-')) {
                const op = this.next().value;
                left = { type: 'Binary', op, left, right: this.parseMultiplicative(), loc: left.loc };
            }
            return left;
        }

        parseMultiplicative() {
            let left = this.parseUnary();
            while ((this.peek().type === 'SYM' && (this.peek().value === '*' || this.peek().value === '/')) ||
                   (this.peek().type === 'KW' && (this.peek().value === 'mod' || this.peek().value === 'div'))) {
                const rawOp = this.next().value;
                const op = rawOp === 'mod' ? '%' : (rawOp === 'div' ? '/' : rawOp);
                left = { type: 'Binary', op, left, right: this.parseUnary(), loc: left.loc };
            }
            return left;
        }

        parseUnary() {
            const t = this.peek();
            if (this.match('KW', 'await')) return { type: 'Await', argument: this.parseUnary(), loc: t.loc };
            if (this.match('KW', 'not')) return { type: 'Unary', op: '!', argument: this.parseUnary(), loc: t.loc };
            if (this.match('SYM', '-')) return { type: 'Unary', op: '-', argument: this.parseUnary(), loc: t.loc };
            return this.parsePostfix();
        }

        parsePostfix() {
            let expr = this.parsePrimary();
            while (true) {
                if (this.match('SYM', '.')) {
                    const propT = this.peek();
                    const prop = (propT.type === 'ID' || propT.type === 'KW') ? this.next().value : this.expect('ID').value;
                    expr = { type: 'Member', object: expr, property: prop, computed: false, loc: expr.loc };
                } else if (this.match('SYM', '[')) {
                    const index = this.parseExpression();
                    this.expect('SYM', ']');
                    expr = { type: 'Member', object: expr, property: index, computed: true, loc: expr.loc };
                } else if (this.match('SYM', '(')) {
                    const args = [];
                    if (!this.match('SYM', ')')) {
                        do { args.push(this.parseExpression()); } while (this.match('SYM', ','));
                        this.expect('SYM', ')');
                    }
                    expr = { type: 'Call', callee: expr, args, loc: expr.loc };
                } else {
                    break;
                }
            }
            return expr;
        }

        parsePrimary() {
            const t = this.peek();
            if (this.match('NUMBER') || this.match('STRING')) return { type: 'Literal', value: t.value, loc: t.loc };
            if (this.match('KW', 'true')) return { type: 'Literal', value: true, loc: t.loc };
            if (this.match('KW', 'false')) return { type: 'Literal', value: false, loc: t.loc };
            if (this.match('KW', 'null') || this.match('KW', 'nil')) return { type: 'Literal', value: null, loc: t.loc };
            if (this.match('ID')) return { type: 'Id', name: t.value, loc: t.loc };
            if (this.match('SYM', '(')) {
                const expr = this.parseExpression();
                this.expect('SYM', ')');
                return expr;
            }
            const err = new SyntaxError(`Token inesperado na expressão: '${t.value !== null ? t.value : 'EOF'}'`);
            err.loc = { line: t.loc.line, column: Math.max(0, t.loc.col - 1) };
            err.linha = t.loc.line;
            err.coluna = t.loc.col;
            err.codigo = 'PASCAL_PARSE_ERRO';
            throw err;
        }
    }

    return JusGovMarcaParserPascal;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "parser_pascal_canonico";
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
            origem: "src/mod-automate/compiler/parser-pascal-canonico.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
