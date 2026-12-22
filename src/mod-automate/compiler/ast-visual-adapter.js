/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/ast-visual-adapter.js
- Hash: feac2f52d4af1023e7f117f7cb06bb5e
- Sign: a8279bfd6bdf5f3344ae2cedfbb9b1bec0f59608000f107d1585eeda0334d7fa
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/ast-visual-adapter.js
 * - Classe Exportada: JusGovAstVisualAdapter (UMD/IIFE) extends BaseModulo
 * - Responsabilidade: Adaptador único entre a AST Canônica da Linguagem Marca (49/49 nós, incl.
 *   DeclaracaoFuncao/ExpressaoFuncao e LiteralObjeto computado/spread) e os descritores visuais do Studio.
 * - Referências: ADR-178, ADR-181, ADR-210, ROOT-00, ROOT-22, ROOT-38, ROOT-40, ENG-14.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], factory); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovAstVisualAdapter = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback {
            constructor(n) { this._nome = n || 'JusGovAstVisualAdapter'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const NULL_ADAPTER = Object.freeze({
        astParaPassosVisuais: () => [],
        expressaoParaTextoMarca: () => '',
        projetarParaComando: () => [],
        destruir: () => true
    });

    class JusGovAstVisualAdapter extends Base {
        #ultimoTotalNos = 0;

        constructor() { super('JusGovAstVisualAdapter'); }
        static get NULL_OBJECT() { return NULL_ADAPTER; }
        get ultimoTotalNos() { return this.#ultimoTotalNos; }

        static expressaoParaTextoMarca(no) {
            if (!no || typeof no !== 'object') return '';
            switch (no.tipoNo) {
                case 'Literal': {
                    if (no.tipoLiteral === 'string') return JSON.stringify(String(no.valor ?? ''));
                    if (no.valor === null) return 'NULL';
                    if (typeof no.valor === 'boolean') return no.valor ? 'TRUE' : 'FALSE';
                    /* ADR-243: Serializa Literal('list') e Literal('record') do parser sem cair em String(array) -> [object Object] */
                    if (no.tipoLiteral === 'list' && Array.isArray(no.valor)) {
                        return `[${no.valor.map((e) => (e && e.tipoNo) ? JusGovAstVisualAdapter.expressaoParaTextoMarca(e) : JSON.stringify(e)).join(', ')}]`;
                    }
                    if (no.tipoLiteral === 'record' && Array.isArray(no.valor)) {
                        const propsRec = no.valor.map((p) => {
                            if (!p || typeof p !== 'object') return '';
                            const k = p.chaveExpr ? `[${JusGovAstVisualAdapter.expressaoParaTextoMarca(p.chaveExpr)}]` : String(p.chave || '');
                            const v = (p.valor && p.valor.tipoNo) ? JusGovAstVisualAdapter.expressaoParaTextoMarca(p.valor) : JSON.stringify(p.valor);
                            return `${k}: ${v}`;
                        }).filter(Boolean).join(', ');
                        return `{ ${propsRec} }`;
                    }
                    return String(no.valor);
                }
                case 'Identificador': return String(no.nome || '');
                case 'ReferenciaThis': return 'this';
                case 'ReferenciaSuper': return 'super';
                case 'AcessoMembro': {
                    const objTxt = JusGovAstVisualAdapter.expressaoParaTextoMarca(no.objeto);
                    const sep = no.opcional ? '?.' : '.';
                    if (no.computado) return `${objTxt}${no.opcional ? '?.' : ''}[${JusGovAstVisualAdapter.expressaoParaTextoMarca(no.propriedade)}]`;
                    return `${objTxt}${sep}${String(no.propriedade || '')}`;
                }
                case 'ArgumentoNomeado': return `${String(no.nome || '')} = ${JusGovAstVisualAdapter.expressaoParaTextoMarca(no.valor)}`;
                case 'Chamada': {
                    const alvo = JusGovAstVisualAdapter.expressaoParaTextoMarca(no.chamado);
                    const args = (Array.isArray(no.argumentos) ? no.argumentos : []).map((a) => JusGovAstVisualAdapter.expressaoParaTextoMarca(a)).join(', ');
                    return `${alvo}(${args})`;
                }
                case 'ChamadaWit': {
                    const argsW = (Array.isArray(no.argumentos) ? no.argumentos : []).map((a) => JusGovAstVisualAdapter.expressaoParaTextoMarca(a)).join(', ');
                    return `${String(no.iface || '')}.${String(no.metodo || '')}(${argsW})`;
                }
                case 'ExpressaoUnaria': {
                    const opU = String(no.operador || ''), argU = JusGovAstVisualAdapter.expressaoParaTextoMarca(no.argumento);
                    return (opU === '++' || opU === '--') ? (no.ehPosfixa ? `${argU}${opU}` : `${opU}${argU}`) : `${opU}${argU}`;
                }
                case 'ExpressaoBinaria': {
                    const opB = String(no.operador || '');
                    const esqB = JusGovAstVisualAdapter.expressaoParaTextoMarca(no.esquerda);
                    const dirB = JusGovAstVisualAdapter.expressaoParaTextoMarca(no.direita);
                    if (opB === '..' || opB === '..=') return `${esqB}${opB}${dirB}${no.passo ? (' STEP ' + JusGovAstVisualAdapter.expressaoParaTextoMarca(no.passo)) : ''}`;
                    const opV2 = { not_in: 'NOT IN', is_not: 'IS NOT', is: 'IS', in: 'IN', xor: 'XOR', div: 'DIV', mod: 'MOD' }[opB] || opB;
                    return `${esqB} ${opV2} ${dirB}`;
                }
                case 'ExpressaoCondicional': return `IF ${JusGovAstVisualAdapter.expressaoParaTextoMarca(no.condicao)} THEN ${JusGovAstVisualAdapter.expressaoParaTextoMarca(no.consequente)} ELSE ${JusGovAstVisualAdapter.expressaoParaTextoMarca(no.alternativo)}`;
                case 'LiteralArray': {
                    if (no.comprehension) {
                        const cp = no.comprehension;
                        return `[${JusGovAstVisualAdapter.expressaoParaTextoMarca(cp.expr)} FOR ${cp.variavel} IN ${JusGovAstVisualAdapter.expressaoParaTextoMarca(cp.iteravel)}${cp.filtro ? (' IF ' + JusGovAstVisualAdapter.expressaoParaTextoMarca(cp.filtro)) : ''}]`;
                    }
                    return `[${(Array.isArray(no.elementos) ? no.elementos : []).map((e) => JusGovAstVisualAdapter.expressaoParaTextoMarca(e)).join(', ')}]`;
                }
                case 'LiteralObjeto': {
                    if (no.comprehension) {
                        const cpO = no.comprehension;
                        return `{ [${JusGovAstVisualAdapter.expressaoParaTextoMarca(cpO.chaveExpr)}]: ${JusGovAstVisualAdapter.expressaoParaTextoMarca(cpO.valor)} FOR ${cpO.variavel} IN ${JusGovAstVisualAdapter.expressaoParaTextoMarca(cpO.iteravel)}${cpO.filtro ? (' IF ' + JusGovAstVisualAdapter.expressaoParaTextoMarca(cpO.filtro)) : ''} }`;
                    }
                    const props = (Array.isArray(no.propriedades) ? no.propriedades : []).map((p) => {
                        if (!p || typeof p !== 'object') return '';
                        if (p.tipoNo === 'Espalhamento' || p.espalhamento) return `...${JusGovAstVisualAdapter.expressaoParaTextoMarca(p.argumento || p.valor)}`;
                        const k = p.chaveExpr ? `[${JusGovAstVisualAdapter.expressaoParaTextoMarca(p.chaveExpr)}]` : String(p.chave || '');
                        return `${k}: ${JusGovAstVisualAdapter.expressaoParaTextoMarca(p.valor)}`;
                    }).filter(Boolean).join(', ');
                    return `{ ${props} }`;
                }
                case 'NovaInstancia': return `new ${String(no.classeNome || '')}(${(Array.isArray(no.argumentos) ? no.argumentos : []).map((a) => JusGovAstVisualAdapter.expressaoParaTextoMarca(a)).join(', ')})`;
                case 'Esperar': return JusGovAstVisualAdapter.expressaoParaTextoMarca(no.argumento);
                case 'Espalhamento': return `...${JusGovAstVisualAdapter.expressaoParaTextoMarca(no.argumento)}`;
                case 'TemplateString': {
                    const quasis = Array.isArray(no.quasis) ? no.quasis : [], exps = Array.isArray(no.expressoes) ? no.expressoes : [];
                    let txtT = '`';
                    for (let i = 0; i < Math.max(quasis.length, exps.length); i++) {
                        if (i < quasis.length) txtT += String(quasis[i] ?? '');
                        if (i < exps.length) txtT += '${' + JusGovAstVisualAdapter.expressaoParaTextoMarca(exps[i]) + '}';
                    }
                    return txtT + '`';
                }
                /* ADR-221: Envolve CadeiaFallback em parênteses quando há múltiplos ramos para preservar precedência no round-trip (ex.: dentro de IF..THEN..ELSE) */
                case 'CadeiaFallback': {
                    const ramosTxt = (Array.isArray(no.ramos) ? no.ramos : []).map((r) => JusGovAstVisualAdapter.expressaoParaTextoMarca(r)).filter(Boolean);
                    return ramosTxt.length > 1 ? `(${ramosTxt.join(' FALLBACK ')})` : (ramosTxt[0] || '');
                }
                case 'FormulaReativa': return `=${JusGovAstVisualAdapter.expressaoParaTextoMarca(no.expressao)}`;
                case 'Switch': return `MATCH (${JusGovAstVisualAdapter.expressaoParaTextoMarca(no.discriminante)}) BEGIN ... END`;
                case 'ExpressaoFuncao': {
                    const ps = (Array.isArray(no.parametros) ? no.parametros : []).map((p) => String((p && (p.nome || p.name)) || p || '')).join(', ');
                    return no.ehArrow ? `(${ps}) => ...` : `${no.assincrona ? 'ASYNC ' : ''}FUNCTION ${String(no.nome || '')}(${ps}) BEGIN ... END`;
                }
                default: return String(no.nome || no.tipoNo || '');
            }
        }

        static astParaPassosVisuais(astOuNos) {
            const lista = Array.isArray(astOuNos) ? astOuNos : (astOuNos && Array.isArray(astOuNos.corpo) ? astOuNos.corpo : (astOuNos ? [astOuNos] : []));
            const saida = [];
            for (let i = 0; i < lista.length; i++) { const conv = JusGovAstVisualAdapter._converterNo(lista[i]); if (conv) saida.push(conv); }
            return saida;
        }

        static _converterNo(no) {
            if (!no || typeof no !== 'object') return null;
            const linha = Number((no.loc && no.loc.linha) || 0);
            const expr = (n) => JusGovAstVisualAdapter.expressaoParaTextoMarca(n);
            const sub = (bl) => {
                if (!bl) return [];
                if (Array.isArray(bl)) return JusGovAstVisualAdapter.astParaPassosVisuais(bl);
                if (Array.isArray(bl.corpo)) return JusGovAstVisualAdapter.astParaPassosVisuais(bl.corpo);
                const u = JusGovAstVisualAdapter._converterNo(bl);
                return u ? [u] : [];
            };

            switch (no.tipoNo) {
                case 'Programa':
                case 'Bloco': return { acao: 'GROUP', tipoNoAst: no.tipoNo, linha, rotulo: no.rotulo || 'Bloco', passos: sub(no.corpo) };
                case 'BlocoCodigo': {
                    const lng = String(no.linguagem || 'marca');
                    return { acao: 'EXPR_AST', subTipoVisual: 'BLOCO_CODIGO', tipoNoAst: 'BlocoCodigo', linha, linguagem: lng, codigo: String(no.codigo || ''), resumo: `${lng} { ${String(no.codigo || '').slice(0, 60)} }` };
                }
                case 'InstrucaoDesabilitada': {
                    const interno = JusGovAstVisualAdapter._converterNo(no.instrucao) || { acao: 'COMMENT', texto: 'off' };
                    return Object.assign({}, interno, { desabilitado: true, tipoNoAst: 'InstrucaoDesabilitada', linha });
                }
                case 'DeclaracaoVar': {
                    const kwDecl = (no.constante || no.kind === 'const') ? 'CONST' : (no.kind === 'var' ? 'VAR' : 'LET');
                    return { acao: 'SET_VAR', tipoNoAst: 'DeclaracaoVar', linha, variavel: String(no.nome || ''), tipoDado: String(no.tipoDado || 'auto'), valor: expr(no.inicializador), resumo: `${kwDecl} ${no.nome}${no.tipoDado && no.tipoDado !== 'auto' ? ':' + no.tipoDado : ''} = ${expr(no.inicializador)}` };
                }
                case 'SinalDecl': return { acao: 'SET_VAR', subTipoVisual: 'SINAL_DECL', tipoNoAst: 'SinalDecl', linha, variavel: String(no.nome || ''), valor: expr(no.valorInicial), resumo: `SIGNAL $_${String(no.nome || '').replace(/^\$_?/, '')} = ${expr(no.valorInicial)}` };
                case 'EfeitoReativo': return { acao: 'GROUP', subTipoVisual: 'EFEITO_REATIVO', tipoNoAst: 'EfeitoReativo', linha, dependencias: Array.isArray(no.dependencias) ? no.dependencias.slice() : [], rotulo: `EFFECT (${(no.dependencias || []).join(', ')})`, passos: sub(no.corpo) };
                case 'ImportacaoModulo': return { acao: 'IMPORT_MODULO', tipoNoAst: 'ImportacaoModulo', linha, origem: String(no.origem || ''), resumo: `IMPORT "${String(no.origem || '')}"` };
                case 'ExportacaoModulo': {
                    const specs = Array.isArray(no.especificadores) ? no.especificadores : [];
                    const listaExp = specs.map((s) => (s && s.exportado && s.exportado !== s.local) ? `${s.local} AS ${s.exportado}` : String((s && s.local) || '')).filter(Boolean).join(', ');
                    return { acao: 'EXPORT_MODULO', tipoNoAst: 'ExportacaoModulo', linha, resumo: listaExp ? `EXPORT { ${listaExp} }` : `EXPORT ${expr(no.declaracao)}` };
                }
                case 'ExportacaoPadrao': return { acao: 'EXPORT_MODULO', tipoNoAst: 'ExportacaoPadrao', linha, resumo: `EXPORT DEFAULT ${expr(no.declaracao)}` };
                case 'FormulaReativa': return { acao: 'SET_VAR', subTipoVisual: 'FORMULA_REATIVA', tipoNoAst: 'FormulaReativa', linha, variavel: String(no.alvo || ''), valor: expr(no.expressao), resumo: `EXPR ${String(no.alvo || 'formula')} := ${expr(no.expressao)}` };
                case 'TemplateString': return { acao: 'EXPR_AST', tipoNoAst: 'TemplateString', linha, resumo: expr(no) };
                case 'DeclaracaoClasse': return { acao: 'GROUP', subTipoVisual: 'CLASSE', tipoNoAst: 'DeclaracaoClasse', linha, rotulo: `CLASS ${String(no.nome || '')}${no.classePai ? ' EXTENDS ' + no.classePai : ''}`, passos: sub(no.metodos) };
                case 'MetodoClasse':
                case 'DeclaracaoFuncao':
                case 'ExpressaoFuncao': {
                    const ps = (Array.isArray(no.parametros) ? no.parametros : []).map((p) => String((p && p.nome) || p || '')).join(', ');
                    const pref = no.tipoNo === 'MetodoClasse' ? (no.estatico ? 'STATIC ' : (no.kind === 'get' ? 'GET ' : (no.kind === 'set' ? 'SET ' : ''))) : (no.assincrona ? 'ASYNC FUNCTION ' : 'FUNCTION ');
                    return { acao: 'GROUP', subTipoVisual: no.tipoNo === 'MetodoClasse' ? 'METODO' : 'FUNCAO', tipoNoAst: no.tipoNo, linha, rotulo: `${pref}${String(no.nome || 'anon')}(${ps})`, passos: sub(no.corpo) };
                }
                case 'Atribuicao': return { acao: 'SET_VAR', tipoNoAst: 'Atribuicao', linha, variavel: expr(no.alvo), operador: String(no.operador || '='), valor: expr(no.valor), resumo: `EXPR ${expr(no.alvo)} ${String(no.operador || '=')} ${expr(no.valor)}` };
                case 'Chamada':
                case 'ChamadaWit': { const txtCh = expr(no); return { acao: 'CHAMADA_AST', tipoNoAst: no.tipoNo, linha, expressao: txtCh, resumo: txtCh }; }
                case 'Se': { const cStr = expr(no.condicao); return { acao: 'IF_CONDITION', tipoNoAst: 'Se', linha, fx: cStr, condicao: { fx: cStr }, entao: sub(no.consequente), senao: sub(no.alternativo) }; }
                case 'Switch': return { acao: 'FALLBACK_CHAIN', subTipoVisual: 'SWITCH', tipoNoAst: 'Switch', linha, rotulo: `MATCH ${expr(no.discriminante)}`, ramos: (Array.isArray(no.casos) ? no.casos : []).map((c) => sub(c && c.corpo)) };
                case 'Enquanto':
                case 'FazerEnquanto': return { acao: 'LOOP_WHILE', tipoNoAst: no.tipoNo, linha, condicao: expr(no.condicao), passos: sub(no.corpo) };
                case 'Para':
                case 'ParaClassico': return { acao: 'LOOP_FOR', tipoNoAst: 'ParaClassico', linha, condicao: `${expr(no.inicializador)}; ${expr(no.condicao)}; ${expr(no.atualizacao)}`, passos: sub(no.corpo) };
                case 'Loop': return { acao: 'LOOP_FOREACH', tipoNoAst: 'Loop', linha, variavel: '', condicao: no.rotulo || 'LOOP', passos: sub(no.corpo) };
                case 'Tentar': return { acao: 'TRY_CATCH', tipoNoAst: 'Tentar', linha, rotulo: String(no.rotulo || ''), tentar: sub(no.blocoTry), capturar: sub(no.blocoCatch), finalmente: sub(no.blocoFinally) };
                case 'Paralelo': return { acao: 'PARALLEL', tipoNoAst: 'Paralelo', linha, ramos: (Array.isArray(no.ramos) ? no.ramos : []).map((r) => sub(r)) };
                case 'CadeiaFallback': return { acao: 'FALLBACK_CHAIN', tipoNoAst: 'CadeiaFallback', linha, rotulo: 'fallback', ramos: (Array.isArray(no.ramos) ? no.ramos : []).map((r) => sub(r)) };
                case 'ComLock': {
                    const argsLockTxt = (Array.isArray(no.argumentos) ? no.argumentos : []).map((a) => expr(a)).filter(Boolean).join(', ');
                    return { acao: 'GROUP', tipoNoAst: 'ComLock', linha, rotulo: argsLockTxt ? `LOCK ${argsLockTxt}` : 'ComLock', argumentosTexto: argsLockTxt, passos: sub(no.corpo) };
                }
                case 'ComTimeout': case 'Escopo': case 'Spawn': case 'EventoOn': case 'Retentar': return { acao: 'GROUP', tipoNoAst: no.tipoNo, linha, rotulo: no.tipoNo, passos: sub(no.corpo) };
                case 'Retorno': return { acao: 'RETURN', tipoNoAst: 'Retorno', linha, valor: expr(no.valor), resumo: `RETURN ${expr(no.valor)}`.trim() };
                case 'FluxoControle': {
                    const cmdU = String(no.comando || 'FLUXO').toUpperCase();
                    return { acao: cmdU, tipoNoAst: 'FluxoControle', linha, alvo: expr(no.alvo), passos: (cmdU === 'DEFER' && no.alvo) ? sub(no.alvo) : undefined, resumo: `${cmdU} ${expr(no.alvo)}`.trim() };
                }
                default: return { acao: 'NO_AST', tipoNoAst: String(no.tipoNo || 'Desconhecido'), linha, resumo: expr(no) || String(no.tipoNo || '') };
            }
        }

        projetarParaComando(cmd, astOpcional = null) {
            const astAlvo = astOpcional || (cmd && cmd.ast) || null;
            if (!astAlvo) return [];
            const passos = JusGovAstVisualAdapter.astParaPassosVisuais(astAlvo);
            this.#ultimoTotalNos = passos.length;
            return passos;
        }
    }

    return JusGovAstVisualAdapter;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'ast_visual_adapter';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/ast-visual-adapter.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
