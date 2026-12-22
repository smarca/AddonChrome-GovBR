/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/semantico.js
- Hash: 3b51af2486c3a179e449a8909928beea
- Sign: 6539f5500369172b4ef9b473f234f3c0714ef06ad2e2c5fe4515a2af9c11acc5
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/semantico.js
 * - Classe Exportada: JusGovMarcaSemantico (UMD/IIFE)
 * - Responsabilidade: Camada 1 do Compilador Marca - Análise Semântica formal.
 *   Valida tabela de símbolos hierárquica, tipos canônicos, assinaturas ROOT-40 completas
 *   (text.*, flow.*, type.*, logic.*, math.*, list.*, date.*, calendar.*, ui.*, db.*, prefs.*,
 *   web.*, dom.*, tab.*, sync.*, http.*, fsm.*, signal.*, schema.*, lock.*, table.*),
 *   proteção de vínculos DOM somente leitura e alerta ROOT-40 para chamadas sem objeto pai.
 * - Referências: ADR-012, ARQ-24, ROOT-40, ADR-205, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./ast.js'), require('./parser.js'));
    } else {
        root.JusGovMarcaSemantico = factory(root.JusGovMarcaAst, root.JusGovMarcaParser);
    }
}(typeof self !== 'undefined' ? self : this, function (Ast, ParserCls) {
    'use strict';

    const TIPOS_CANONICOS = new Set([
        'auto', 'any', 'void', 'string', 'number', 'boolean', 'date', 'list', 'record', 'table', 'tabref', 'signal', 'stream', 'error'
    ]);

    const CHAMADAS_LEGADAS_SEM_OBJETO = new Set([
        'wait', 'waitms', 'sleep', 'status', 'stop', 'checkstop', 'isblank', 'isblankorerror',
        'isempty', 'contains', 'startswith', 'endswith', 'tonumber', 'toint', 'tostring',
        'toboolean', 'concat', 'coalesce', 'slice', 'msgbox', 'waitforelements', 'waitforpageload', 'waitforwindow'
    ]);

    const limparSigiloVar = (nm) => String(nm || '').trim().replace(/^(?:\$\$__?|\$__?|&_)/, '').replace(/^(?:global|ctx|contexto|this|local)\./i, '');

    const ASSINATURAS_STDLIB_PADRAO = Object.freeze({
        /* ROOT-40: flow.* */
        'flow.wait': { args: ['number'], variadic: true, retorno: 'boolean' }, 'flow.status': { args: ['any'], variadic: true, retorno: 'void' },
        'flow.stop': { args: ['any'], variadic: true, retorno: 'void' }, 'flow.log': { args: ['any'], variadic: true, retorno: 'string' },
        'flow.checkstop': { args: [], retorno: 'boolean' }, 'print': { args: ['any'], variadic: true, retorno: 'string' },
        /* ROOT-40: text.* */
        'text.concat': { args: ['any'], variadic: true, retorno: 'string' }, 'text.contains': { args: ['any', 'any'], variadic: true, retorno: 'boolean' },
        'text.startswith': { args: ['string', 'string'], variadic: true, retorno: 'boolean' }, 'text.endswith': { args: ['string', 'string'], variadic: true, retorno: 'boolean' },
        'text.trim': { args: ['any'], variadic: true, retorno: 'any' }, 'text.upper': { args: ['any'], variadic: true, retorno: 'any' }, 'text.lower': { args: ['any'], variadic: true, retorno: 'any' },
        'text.len': { args: ['any'], variadic: true, retorno: 'any' }, 'text.split': { args: ['string', 'string'], retorno: 'list' }, 'text.join': { args: ['any'], variadic: true, retorno: 'string' },
        'text.replace': { args: ['string', 'string', 'string'], variadic: true, retorno: 'string' }, 'text.left': { args: ['string', 'number'], retorno: 'string' },
        'text.right': { args: ['string', 'number'], retorno: 'string' }, 'text.slice': { args: ['any', 'number'], retorno: 'string' },
        'text.substr': { args: ['string', 'number'], retorno: 'string' }, 'text.indexof': { args: ['string', 'string'], retorno: 'number' },
        'text.tocartorial': { args: ['any'], retorno: 'string' },
        /* ROOT-40: type.* & logic.* & list.* */
        'type.isblank': { args: ['any'], variadic: true, retorno: 'boolean' }, 'type.isblankorerror': { args: ['any'], variadic: true, retorno: 'boolean' },
        'type.isempty': { args: ['any'], variadic: true, retorno: 'boolean' }, 'type.tonumber': { args: ['any'], variadic: true, retorno: 'any' },
        'type.toint': { args: ['any'], variadic: true, retorno: 'any' }, 'type.tostring': { args: ['any'], variadic: true, retorno: 'any' }, 'type.toboolean': { args: ['any'], variadic: true, retorno: 'any' },
        'logic.coalesce': { args: ['any'], variadic: true, retorno: 'auto' }, 'logic.all': { args: ['any'], variadic: true, retorno: 'boolean' },
        'logic.any': { args: ['any'], variadic: true, retorno: 'boolean' }, 'logic.none': { args: ['any'], variadic: true, retorno: 'boolean' },
        'logic.xor': { args: ['any'], variadic: true, retorno: 'boolean' }, 'logic.between': { args: ['number', 'number', 'number'], retorno: 'boolean' },
        'logic.in': { args: ['any'], variadic: true, retorno: 'boolean' },
        'list.slice': { args: ['list', 'number'], retorno: 'list' }, 'list.create': { args: [], retorno: 'list' }, 'list.add': { args: ['any', 'any'], variadic: true, retorno: 'list' },
        'list.merge': { args: ['any'], variadic: true, retorno: 'list' }, 'list.compact': { args: ['any'], variadic: true, retorno: 'list' },
        'list.unique': { args: ['any'], variadic: true, retorno: 'list' }, 'list.flatten': { args: ['any'], variadic: true, retorno: 'list' }, 'list.zip': { args: ['any'], variadic: true, retorno: 'list' },
        'obj.keys': { args: ['any'], retorno: 'list' }, 'obj.values': { args: ['any'], retorno: 'list' }, 'obj.entries': { args: ['any'], retorno: 'list' }, 'obj.has': { args: ['any', 'string'], variadic: true, retorno: 'boolean' },
        'obj.attrs': { args: ['any'], variadic: true, retorno: 'list' }, 'obj.methods': { args: ['any'], variadic: true, retorno: 'list' }, 'obj.members': { args: ['any'], variadic: true, retorno: 'record' }, 'obj.parents': { args: ['any'], retorno: 'list' }, 'obj.children': { args: ['any'], variadic: true, retorno: 'list' }, 'obj.inspect': { args: ['any'], variadic: true, retorno: 'record' },
        'reflect.attrs': { args: ['any'], variadic: true, retorno: 'list' }, 'reflect.methods': { args: ['any'], variadic: true, retorno: 'list' }, 'reflect.members': { args: ['any'], variadic: true, retorno: 'record' }, 'reflect.parents': { args: ['any'], retorno: 'list' }, 'reflect.children': { args: ['any'], variadic: true, retorno: 'list' }, 'reflect.inspect': { args: ['any'], variadic: true, retorno: 'record' },
        /* math.* */
        'math.add': { args: ['number'], variadic: true, retorno: 'number' }, 'math.sum': { args: ['number'], variadic: true, retorno: 'number' },
        'math.sub': { args: ['number'], variadic: true, retorno: 'number' }, 'math.mul': { args: ['number'], variadic: true, retorno: 'number' },
        'math.div': { args: ['number'], variadic: true, retorno: 'number' }, 'math.avg': { args: ['number'], variadic: true, retorno: 'number' },
        'math.max': { args: ['number'], variadic: true, retorno: 'number' }, 'math.min': { args: ['number'], variadic: true, retorno: 'number' },
        'math.mod': { args: ['number', 'number'], retorno: 'number' }, 'math.int': { args: ['number'], retorno: 'number' },
        'math.abs': { args: ['number'], retorno: 'number' }, 'math.round': { args: ['number'], retorno: 'number' },
        /* date.* & calendar.* & regex.* */
        'date.today': { args: [], retorno: 'string' }, 'date.now': { args: [], retorno: 'date' }, 'date.parse': { args: ['string'], retorno: 'number' },
        'date.diff': { args: ['any', 'any'], retorno: 'number' }, 'date.compare': { args: ['any', 'any'], retorno: 'number' },
        'date.plaindate': { args: [], retorno: 'string' }, 'date.isbusinessday': { args: ['string'], retorno: 'boolean' },
        'date.isholiday': { args: ['string'], retorno: 'boolean' }, 'date.holidayinfo': { args: ['string'], retorno: 'record' },
        'date.nextbusinessday': { args: ['string'], retorno: 'string' }, 'date.businessdaysbetween': { args: ['string', 'string'], retorno: 'number' },
        'calendar.refreshics': { args: ['string', 'string'], retorno: 'record' },
        'regex.parse': { args: ['string', 'string'], retorno: 'string' }, 'regex.test': { args: ['string', 'string'], retorno: 'boolean' },
        'regex.replace': { args: ['string', 'string', 'string'], retorno: 'string' }, 'regex.match': { args: ['string', 'string'], retorno: 'boolean' },
        /* web.* & dom.* & tab.* & sync.* */
        'web.exists': { args: ['any'], variadic: true, retorno: 'boolean' }, 'web.notexists': { args: ['any'], variadic: true, retorno: 'boolean' },
        'web.contains': { args: ['string'], retorno: 'boolean' }, 'web.click': { args: ['any'], retorno: 'boolean' },
        'web.pointerclick': { args: ['any'], retorno: 'boolean' }, 'web.smartclick': { args: ['any'], retorno: 'boolean' },
        'web.clickfirstvisible': { args: ['any'], retorno: 'boolean' }, 'web.clickmatching': { args: ['any', 'string'], retorno: 'number' },
        'web.clicktext': { args: ['any', 'string'], retorno: 'boolean' }, 'web.check': { args: ['any'], retorno: 'boolean' },
        'web.fill': { args: ['any', 'string'], retorno: 'boolean' }, 'web.read': { args: ['any'], retorno: 'string' },
        'web.readall': { args: ['any'], retorno: 'list' }, 'web.readfirstvisible': { args: ['any'], retorno: 'string' },
        'web.wait': { args: ['any'], retorno: 'boolean' }, 'web.waitgone': { args: ['any'], retorno: 'boolean' },
        'web.waitready': { args: ['any'], retorno: 'boolean' }, 'web.waitchange': { args: ['any'], retorno: 'string' },
        'web.waitcontent': { args: ['string'], retorno: 'boolean' }, 'web.waitforelements': { args: ['any'], retorno: 'boolean' },
        'web.waitforpageload': { args: [], retorno: 'boolean' }, 'web.ensureopen': { args: ['any', 'any'], retorno: 'boolean' },
        'web.ensureclosed': { args: ['any', 'any'], retorno: 'boolean' }, 'web.inframe': { args: ['string', 'string'], retorno: 'record' },
        'dom.watchobject': { args: ['any'], retorno: 'string' }, 'dom.waitandsync': { args: ['any', 'any'], retorno: 'string' },
        'dom.refreshbindings': { args: ['any'], retorno: 'number' }, 'dom.waitvisible': { args: ['any'], retorno: 'boolean' },
        'dom.markseen': { args: ['any'], retorno: 'boolean' }, 'dom.isseen': { args: ['any'], retorno: 'boolean' },
        'dom.smartsearch': { args: ['string'], retorno: 'list' }, 'dom.extracttable': { args: ['any'], retorno: 'record' },
        'dom.extractlist': { args: ['any'], retorno: 'list' },
        'tab.verify': { args: ['any', 'any'], retorno: 'record' }, 'tab.action': { args: ['any'], retorno: 'record' },
        'tab.close': { args: ['any'], retorno: 'number' }, 'tab.read': { args: ['any', 'any'], retorno: 'string' },
        'tab.readall': { args: ['any', 'any'], retorno: 'list' }, 'tab.exists': { args: ['any'], retorno: 'boolean' },
        'tab.open': { args: ['string'], retorno: 'number' }, 'tab.focus': { args: ['any'], retorno: 'boolean' },
        'tab.switchprevious': { args: [], retorno: 'boolean' }, 'tab.waitfocus': { args: ['number'], retorno: 'boolean' },
        'tab.waitloaded': { args: ['any'], retorno: 'boolean' }, 'tab.waitobject': { args: ['any', 'any'], retorno: 'boolean' },
        'sync.domstable': { args: ['any'], retorno: 'boolean' }, 'sync.netidle': { args: ['number'], retorno: 'boolean' },
        'sync.throttle': { args: ['string', 'number'], retorno: 'boolean' }, 'sync.signal': { args: ['string'], retorno: 'boolean' },
        'sync.waitsignal': { args: ['string'], retorno: 'auto' },
        /* ui.*, db.*, prefs.*, http.*, fsm.*, signal.*, schema.*, lock.*, global.*, dialog.* */
        'ui.mount': { args: ['string', 'any', 'record'], retorno: 'record' }, 'ui.unmount': { args: ['string'], retorno: 'boolean' },
        'ui.insertcss': { args: ['string'], retorno: 'boolean' }, 'ui.removecss': { args: ['string'], retorno: 'boolean' },
        'db.put': { args: ['string', 'string', 'any'], retorno: 'boolean' }, 'db.get': { args: ['string', 'string'], retorno: 'any' },
        'db.delete': { args: ['string', 'string'], retorno: 'boolean' }, 'db.query': { args: ['string'], retorno: 'list' },
        'prefs.get': { args: ['string'], retorno: 'any' }, 'prefs.set': { args: ['string', 'any'], retorno: 'boolean' },
        'http.pagefetch': { args: ['string'], retorno: 'record' }, 'http.request': { args: ['string'], retorno: 'record' },
        'fsm.define': { args: ['string', 'record'], retorno: 'record' }, 'fsm.transition': { args: ['string', 'string'], retorno: 'string' },
        'fsm.state': { args: ['string'], retorno: 'string' }, 'signal.create': { args: ['string', 'any'], retorno: 'any' },
        'signal.set': { args: ['string', 'any'], retorno: 'any' }, 'signal.get': { args: ['string'], retorno: 'any' },
        'schema.validate': { args: ['any', 'record'], retorno: 'record' }, 'lock.acquire': { args: ['string'], retorno: 'boolean' },
        'lock.release': { args: ['string'], retorno: 'boolean' }, 'global.get': { args: ['any'], retorno: 'any' },
        'global.set': { args: ['any', 'any'], retorno: 'boolean' }, 'dialog.form': { args: ['any'], retorno: 'string' },
        'dialog.message': { args: ['string', 'string'], retorno: 'string' }, 'dialog.input': { args: ['string', 'string'], retorno: 'string' },
        'dialog.select': { args: ['string', 'string'], retorno: 'string' }, 'dialog.msgbox': { args: ['string'], retorno: 'string' }
    });

    class JusGovMarcaSemantico {
        static get NULL_OBJECT() {
            return Object.freeze({ analisarAst: () => ({ valido: true, erros: [], avisos: [], tabelaSimbolos: { global: {}, contexto: {}, local: {} }, resumoAst: { totalNos: 0, contagemPorTipo: {} } }), executarPipelineCamada1: () => ({ valido: true, erros: [], avisos: [], totalTokens: 0, totalBlocos: 0 }) });
        }
        constructor(opcoes = {}) {
            this._ast = opcoes.ast || Ast;
            this._parser = opcoes.parser || (typeof ParserCls === 'function' ? new ParserCls() : null);
        }

        _achatamentoCaminho(no) {
            if (!no) return '';
            if (no.tipoNo === 'Identificador') return no.nome;
            if (no.tipoNo === 'AcessoMembro') {
                const base = this._achatamentoCaminho(no.objeto);
                return no.computado ? `${base}[]` : (base ? `${base}.${no.propriedade}` : String(no.propriedade || ''));
            }
            return '';
        }

        _tiposCompativeis(tipoAlvo, tipoValor) {
            const a = String(tipoAlvo || 'auto').toLowerCase(), b = String(tipoValor || 'auto').toLowerCase();
            if (!a || !b || a === 'auto' || a === 'any' || b === 'auto' || b === 'any' || b === 'null' || b === 'error') return true;
            if (a === b) return true;
            if ((a === 'table' && b === 'list') || (a === 'list' && b === 'table')) return true;
            if ((a === 'json' && (b === 'object' || b === 'list' || b === 'string')) || (b === 'json' && (a === 'object' || a === 'list' || a === 'string'))) return true;
            if ((a === 'date' && (b === 'string' || b === 'number')) || ((a === 'string' || a === 'number') && b === 'date')) return true;
            return false;
        }

        _inferirTipoExpressaoAst(no, mapaTipos, assinaturas) {
            if (!no || typeof no !== 'object') return 'auto';
            if (no.tipoNo === 'Literal') { const tl = String(no.tipoLiteral || 'auto').toLowerCase(); return tl === 'null' ? 'null' : tl; }
            if (no.tipoNo === 'Identificador') {
                const nm = limparSigiloVar(no.nome).toLowerCase();
                if (nm === 'page.url' || nm === 'page.title') return 'string';
                return mapaTipos.get(nm) || 'auto';
            }
            if (no.tipoNo === 'AcessoMembro') {
                const cam = this._achatamentoCaminho(no).replace(/^\$/i, '').toLowerCase();
                if (cam === 'page.url' || cam === 'page.title') return 'string';
                if (cam.endsWith('.exists') || cam.endsWith('.checked') || cam.endsWith('.disabled')) return 'boolean';
                if (cam.endsWith('.length') || cam.endsWith('.count')) return 'number';
                return 'auto';
            }
            if (no.tipoNo === 'ExpressaoUnaria') {
                if (no.operador === '!') return 'boolean';
                if (no.operador === 'typeof') return 'string';
                if (no.operador === '-' || no.operador === '+' || no.operador === '++' || no.operador === '--' || no.operador === '~') return 'number';
                return 'auto';
            }
            if (no.tipoNo === 'ExpressaoBinaria') {
                if (no.operador === '->') return this._inferirTipoExpressaoAst(no.esquerda, mapaTipos, assinaturas);
                if (no.operador === '|>' || no.operador === '|') return 'any';
                if (no.operador === '??' || no.operador === '?:') {
                    const tEsq = this._inferirTipoExpressaoAst(no.esquerda, mapaTipos, assinaturas);
                    return (tEsq && tEsq !== 'null' && tEsq !== 'auto') ? tEsq : this._inferirTipoExpressaoAst(no.direita, mapaTipos, assinaturas);
                }
                const op = String(no.operador || '');
                if (['===', '!==', '==', '!=', '<>', '~=', '!~=', '!~', '!*=', '^~', '=~', '$=', '!$=', '~/', '!~/', '~', '^', '!^', '!^=', '<', '<=', '>', '>=', '&&', '||', 'xor', 'in', 'not_in', 'is', 'is_not'].includes(op)) return 'boolean';
                if (op === '..' || op === '..=') return 'list';
                if (['/', 'div', '%', 'mod', '**'].includes(op)) return 'number';
                if (op === '-' || op === '*' || op === '+') {
                    const tE = this._inferirTipoExpressaoAst(no.esquerda, mapaTipos, assinaturas), tD = this._inferirTipoExpressaoAst(no.direita, mapaTipos, assinaturas);
                    if (op === '+' && (tE === 'list' || tD === 'list')) return 'list';
                    if (op === '+' && (tE === 'string' || tD === 'string')) return 'string';
                    if (op === '-' && tE === 'list') return 'list';
                    if ((op === '-' || op === '*') && tE === 'string') return 'string';
                    if (tE === 'number' && tD === 'number') return 'number';
                    return op === '+' ? 'auto' : 'number';
                }
                return 'auto';
            }
            if (no.tipoNo === 'CadeiaFallback') return (Array.isArray(no.ramos) && no.ramos[0]) ? this._inferirTipoExpressaoAst(no.ramos[0], mapaTipos, assinaturas) : 'auto';
            if (no.tipoNo === 'Chamada') {
                const fnLow = this._achatamentoCaminho(no.chamado).toLowerCase();
                if (assinaturas[fnLow] && assinaturas[fnLow].retorno) return assinaturas[fnLow].retorno;
                if (fnLow.endsWith('.read') || fnLow.endsWith('.text')) return 'string';
                if (fnLow.endsWith('.click') || fnLow.endsWith('.check') || fnLow.endsWith('.exists')) return 'boolean';
                return 'auto';
            }
            if (no.tipoNo === 'ChamadaWit') { const mLow = String(no.metodo || '').toLowerCase(); return (assinaturas[mLow] && assinaturas[mLow].retorno) ? assinaturas[mLow].retorno : 'auto'; }
            if (no.tipoNo === 'Esperar' || no.tipoNo === 'Espalhamento') return this._inferirTipoExpressaoAst(no.argumento, mapaTipos, assinaturas);
            if (no.tipoNo === 'ArgumentoNomeado') return this._inferirTipoExpressaoAst(no.valor, mapaTipos, assinaturas);
            if (no.tipoNo === 'ExpressaoCondicional') { const tC = this._inferirTipoExpressaoAst(no.consequente, mapaTipos, assinaturas), tA = this._inferirTipoExpressaoAst(no.alternativo, mapaTipos, assinaturas); return tC === tA ? tC : (tC !== 'auto' ? tC : tA); }
            if (no.tipoNo === 'LiteralArray') return 'list';
            if (no.tipoNo === 'LiteralObjeto' || no.tipoNo === 'NovaInstancia' || no.tipoNo === 'ReferenciaThis' || no.tipoNo === 'ReferenciaSuper') return 'record';
            if (no.tipoNo === 'TemplateString') return 'string';
            if (no.tipoNo === 'Switch' && no.ehExpressao && Array.isArray(no.casos)) { const c0 = no.casos.find((c) => c && Array.isArray(c.corpo) && c.corpo.length > 0); return c0 ? this._inferirTipoExpressaoAst(c0.corpo[c0.corpo.length - 1], mapaTipos, assinaturas) : 'auto'; }
            return 'auto';
        }

        analisarAst(ast, contexto = {}) {
            const arquivo = String(contexto.arquivo || (ast && ast.metadados && ast.metadados.arquivo) || 'script.marca');
            const erros = [], avisos = [];
            const objetosConhecidos = new Set((Array.isArray(contexto.objetosDeclarados) ? contexto.objetosDeclarados : (contexto.objetosDeclarados instanceof Set ? Array.from(contexto.objetosDeclarados) : [])).map((x) => String(x || '').toLowerCase()));
            const domSomenteLeitura = new Set((Array.isArray(contexto.variaveisDomSomenteLeitura) ? contexto.variaveisDomSomenteLeitura : (contexto.variaveisDomSomenteLeitura instanceof Set ? Array.from(contexto.variaveisDomSomenteLeitura) : [])).map((x) => String(x || '').toLowerCase()));
            const simbolos = { global: {}, shared: {}, contexto: {}, local: {} };
            /* FEAT-175: Tabela unificada de controle de variaveis, objetos, janelas e desalocacoes */
            const tabelaControle = {
                variaveis: { local: {}, global: {}, shared: {}, contexto: {} },
                objetos: {},
                janelas: {},
                eventos: {},
                comandos: {},
                desalocacoes: []
            };
            const variaveisDeclaradasSet = new Set();
            objetosConhecidos.forEach((o) => { if (o) tabelaControle.objetos[o] = { declarado: true }; });
            (Array.isArray(contexto.janelasDeclaradas) ? contexto.janelasDeclaradas : []).forEach((j) => {
                const jn = String(j || '').trim().toLowerCase();
                if (jn) tabelaControle.janelas[jn] = { declarada: true };
            });
            const exigirDeclVar = Boolean(contexto.exigirDeclaracaoVariaveis);
            const assinaturas = Object.assign({}, ASSINATURAS_STDLIB_PADRAO, (contexto.assinaturasStdLib && typeof contexto.assinaturasStdLib === 'object') ? contexto.assinaturasStdLib : {});
            const mapaTipos = new Map();
            if (contexto.tiposVariaveis && typeof contexto.tiposVariaveis === 'object') {
                const entradasTp = contexto.tiposVariaveis instanceof Map ? Array.from(contexto.tiposVariaveis.entries()) : Object.entries(contexto.tiposVariaveis);
                entradasTp.forEach(([k, v]) => { const kn = limparSigiloVar(k).toLowerCase(), vn = String(v || 'auto').trim().toLowerCase(); if (kn && TIPOS_CANONICOS.has(vn)) mapaTipos.set(kn, vn); });
            }
            const tipoRetornoEsperado = String(contexto.tipoRetornoEsperado || 'auto').trim().toLowerCase();

            const registrarSimbolo = (caminhoBruto, tipoDado, loc) => {
                const c = String(caminhoBruto || '').trim().replace(/^(?:\$\$__?|\$__?|&_)/, '');
                if (!c) return;
                if (c.startsWith('shared.')) { const k = c.slice(7); simbolos.shared[k] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0 }; tabelaControle.variaveis.shared[k] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0, declarada: variaveisDeclaradasSet.has(k.toLowerCase()) }; }
                else if (c.startsWith('global.')) { const k = c.slice(7); simbolos.global[k] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0 }; tabelaControle.variaveis.global[k] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0, declarada: variaveisDeclaradasSet.has(k.toLowerCase()) }; }
                else if (c.startsWith('ctx.') || c.startsWith('contexto.') || c.startsWith('this.')) simbolos.contexto[c.replace(/^(?:ctx|contexto|this)\./, '')] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0 };
                else if (c.startsWith('local.') || c.startsWith('_')) simbolos.local[c.replace(/^local\./, '')] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0 };
                else simbolos.contexto[c] = { tipo: tipoDado || 'auto', linha: loc ? loc.linha : 0 };
            };

            const validarListaInstrucoes = (lista) => {
                if (!Array.isArray(lista)) return;
                let encontrouTerminador = false;
                for (let i = 0; i < lista.length; i++) {
                    const st = lista[i];
                    if (!st || typeof st !== 'object') continue;
                    if (encontrouTerminador && st.tipoNo !== 'InstrucaoDesabilitada') {
                        avisos.push({ severidade: 'aviso', fase: 'semantico', codigo: 'SEM_CODIGO_INALCANCAVEL', mensagem: 'Instrução inalcançável após comando de encerramento de fluxo.', arquivo, linha: st.loc ? st.loc.linha : 0, coluna: st.loc ? st.loc.coluna : 0 });
                        break;
                    }
                    if (st.tipoNo === 'Retorno' || (st.tipoNo === 'FluxoControle' && ['break', 'continue', 'throw', 'exit', 'stop'].includes(st.comando))) encontrouTerminador = true;
                }
            };

            const registrarPadraoSem = (pd, loc, linhaP, colP) => {
                if (!pd || typeof pd !== 'object') return;
                if (pd.kind === 'id' || pd.kind === 'rest') {
                    const nmP = limparSigiloVar(pd.name || pd.nome), nmPLow = nmP.toLowerCase();
                    if (domSomenteLeitura.has(nmPLow)) erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_DOM_SOMENTE_LEITURA', mensagem: `Variável "${nmP}" é vinculada a objeto DOM (somente leitura).`, arquivo, linha: linhaP, coluna: colP });
                    if (nmP) registrarSimbolo(`local.${nmP}`, 'auto', loc);
                    return;
                }
                if (pd.kind === 'default') { registrarPadraoSem(pd.left, loc, linhaP, colP); return; }
                if (pd.kind === 'array') { (pd.elements || []).forEach((e) => registrarPadraoSem(e, loc, linhaP, colP)); return; }
                if (pd.kind === 'object') { (pd.properties || []).forEach((pr) => { if (!pr) return; if (pr.rest) registrarPadraoSem({ kind: 'rest', name: pr.name || pr.nome }, loc, linhaP, colP); else registrarPadraoSem(pr.target, loc, linhaP, colP); }); }
            };

            this._ast.percorrer(ast, (no) => {
                const linha = no.loc ? no.loc.linha : 0, coluna = no.loc ? no.loc.coluna : 0;
                if (no.tipoNo === 'Programa' || no.tipoNo === 'Bloco') validarListaInstrucoes(no.corpo);
                if (no.tipoNo === 'Switch' && Array.isArray(no.casos)) no.casos.forEach((cs) => { if (cs && Array.isArray(cs.corpo)) validarListaInstrucoes(cs.corpo); });

                if (no.tipoNo === 'DeclaracaoVar') {
                    if (no.padrao) { registrarPadraoSem(no.padrao, no.loc, linha, coluna); return; }
                    const tp = String(no.tipoDado || 'auto').toLowerCase(), nmDecLow = limparSigiloVar(no.nome).toLowerCase();
                    if (!TIPOS_CANONICOS.has(tp)) erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_TIPO_DESCONHECIDO', mensagem: `Tipo "${tp}" não pertence aos tipos canônicos Marca.`, arquivo, linha, coluna });
                    if (domSomenteLeitura.has(nmDecLow)) erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_DOM_SOMENTE_LEITURA', mensagem: `Variável "${no.nome}" é vinculada a objeto DOM (somente leitura).`, arquivo, linha, coluna });
                    if (no.inicializador && tp !== 'auto' && tp !== 'any') {
                        const tIni = this._inferirTipoExpressaoAst(no.inicializador, mapaTipos, assinaturas);
                        if (!this._tiposCompativeis(tp, tIni)) erros.push({ severidade: 'erro', fase: 'tipagem', codigo: 'SEM_TIPO_INCOMPATIVEL', mensagem: `Declaração de "${no.nome}": esperado "${tp}", recebido "${tIni}".`, arquivo, linha, coluna });
                    }
                    if (nmDecLow && TIPOS_CANONICOS.has(tp)) mapaTipos.set(nmDecLow, tp);
                    const escDecl = (no.escopo === 'global' || no.escopo === 'shared') ? no.escopo : 'local';
                    if (nmDecLow) {
                        variaveisDeclaradasSet.add(nmDecLow);
                        tabelaControle.variaveis[escDecl][nmDecLow] = { tipo: tp, escopo: escDecl, linha, declarada: true, constante: Boolean(no.constante) };
                    }
                    registrarSimbolo(escDecl + "." + nmDecLow, tp, no.loc);
                }

                if (no.tipoNo === 'FluxoControle' && (no.comando === 'unset' || no.comando === 'delete')) {
                    const alvoDel = this._achatamentoCaminho ? this._achatamentoCaminho(no.expressao) : '';
                    tabelaControle.desalocacoes.push({ variavel: limparSigiloVar(alvoDel), linha, comando: no.comando });
                }

                if (no.tipoNo === 'Atribuicao') {
                    if (no.padrao) { registrarPadraoSem(no.padrao, no.loc, linha, coluna); return; }
                    const caminho = this._achatamentoCaminho(no.alvo);
                    const nomeBase = limparSigiloVar(caminho), nomeLow = nomeBase.toLowerCase();
                    if (domSomenteLeitura.has(nomeLow)) erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_DOM_SOMENTE_LEITURA', mensagem: `Atribuição bloqueada: "${nomeBase}" é vinculada a objeto DOM (somente leitura).`, arquivo, linha, coluna });
                    const tipoDeclarado = mapaTipos.get(nomeLow) || 'auto', tipoValor = this._inferirTipoExpressaoAst(no.valor, mapaTipos, assinaturas);
                    if (['+=', '-=', '*=', '/=', '&=', '**=', '^=', '%='].includes(no.operador) && tipoDeclarado === 'boolean') {
                        erros.push({ severidade: 'erro', fase: 'tipagem', codigo: 'SEM_OPERACAO_TIPO_INVALIDA', mensagem: `Operador "${no.operador}" incompatível com booleana "${nomeBase}".`, arquivo, linha, coluna });
                    } else if (!this._tiposCompativeis(tipoDeclarado, tipoValor)) {
                        erros.push({ severidade: 'erro', fase: 'tipagem', codigo: 'SEM_TIPO_INCOMPATIVEL', mensagem: `Variável "${nomeBase}" espera "${tipoDeclarado}", mas recebeu "${tipoValor}".`, arquivo, linha, coluna });
                    }
                    if (exigirDeclVar && nomeLow && !variaveisDeclaradasSet.has(nomeLow) && !mapaTipos.has(nomeLow)) {
                        erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_VAR_NAO_DECLARADA', mensagem: "Variavel \"" + nomeBase + "\" utilizada sem declaracao previa (LOCAL/GLOBAL/SHARED).", arquivo, linha, coluna });
                    }
                    if (!mapaTipos.has(nomeLow) && tipoValor !== 'auto' && tipoValor !== 'null') mapaTipos.set(nomeLow, tipoValor);
                    registrarSimbolo(caminho, tipoDeclarado !== 'auto' ? tipoDeclarado : tipoValor, no.loc);
                }

                if (no.tipoNo === 'ExpressaoBinaria' && ['-', '*', '/', 'div', '%', 'mod', '**'].includes(no.operador)) {
                    const tE = this._inferirTipoExpressaoAst(no.esquerda, mapaTipos, assinaturas), tD = this._inferirTipoExpressaoAst(no.direita, mapaTipos, assinaturas);
                    const invBool = (tE === 'boolean' || tD === 'boolean');
                    const invList = (no.operador !== '-' && (tE === 'list' || tD === 'list'));
                    if (invBool || invList) {
                        erros.push({ severidade: 'erro', fase: 'tipagem', codigo: 'SEM_OPERACAO_TIPO_INVALIDA', mensagem: `Operador "${no.operador}" incompatível com (${tE}, ${tD}).`, arquivo, linha, coluna });
                    }
                }

                if (no.tipoNo === 'Retorno' && no.valor && tipoRetornoEsperado && !['auto', 'any', 'void'].includes(tipoRetornoEsperado)) {
                    const tRet = this._inferirTipoExpressaoAst(no.valor, mapaTipos, assinaturas);
                    if (!this._tiposCompativeis(tipoRetornoEsperado, tRet)) erros.push({ severidade: 'erro', fase: 'tipagem', codigo: 'SEM_RETORNO_TIPO_INCOMPATIVEL', mensagem: `Retorno espera "${tipoRetornoEsperado}", mas retornou "${tRet}".`, arquivo, linha, coluna });
                }

                if (no.tipoNo === 'Chamada') {
                    const nomeFn = this._achatamentoCaminho(no.chamado), nomeLow = String(nomeFn || '').toLowerCase();
                    if (nomeLow === 'fx') erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_FX_DESCONTINUADO', mensagem: 'Chamada legada FX() foi descontinuada; use objetos nativos Marca (ROOT-40).', arquivo, linha, coluna });
                    if (CHAMADAS_LEGADAS_SEM_OBJETO.has(nomeLow)) {
                        avisos.push({ severidade: 'aviso', fase: 'semantico', codigo: 'SEM_CHAMADA_SEM_OBJETO_PAI', mensagem: `ROOT-40: prefira a forma de objeto para "${nomeFn}()" (ex.: flow.wait, text.concat, type.isBlank, logic.coalesce).`, arquivo, linha, coluna });
                    }
                    if (/^(?:flow\.wait|wait|waitms|aguardarms|sleep)$/i.test(nomeFn)) {
                        const primeiroArg = Array.isArray(no.argumentos) ? no.argumentos[0] : null;
                        if (primeiroArg && primeiroArg.tipoNo === 'Literal' && Number(primeiroArg.valor) < 0) erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_WAIT_NEGATIVO', mensagem: `Tempo de espera não pode ser negativo (${primeiroArg.valor}).`, arquivo, linha, coluna });
                    }
                    const sigFn = assinaturas[nomeLow];
                    if (sigFn && Array.isArray(sigFn.args) && Array.isArray(no.argumentos)) {
                        const posArgs = no.argumentos.filter((a) => a && a.tipoNo !== 'ArgumentoNomeado');
                        for (let ai = 0; ai < Math.min(posArgs.length, sigFn.args.length); ai++) {
                            const tpEsp = sigFn.args[ai];
                            if (!tpEsp || tpEsp === 'any' || tpEsp === 'auto') continue;
                            const tpPass = this._inferirTipoExpressaoAst(posArgs[ai], mapaTipos, assinaturas);
                            if (!this._tiposCompativeis(tpEsp, tpPass)) erros.push({ severidade: 'erro', fase: 'tipagem', codigo: 'SEM_ARG_TIPO_INVALIDO', mensagem: `Argumento #${ai + 1} de "${nomeFn}()" espera "${tpEsp}", recebeu "${tpPass}".`, arquivo, linha, coluna });
                        }
                    }
                }

                if (no.tipoNo === 'Identificador' && String(no.nome || '').startsWith('@') && !String(no.nome || '').startsWith('@@')) {
                    const idObjAt = String(no.nome).replace(/^@_?/, '');
                    if (idObjAt.toLowerCase() !== 'item' && idObjAt.toLowerCase() !== 'param' && objetosConhecidos.size > 0 && idObjAt && !objetosConhecidos.has(idObjAt.toLowerCase())) {
                        avisos.push({ severidade: 'aviso', fase: 'semantico', codigo: 'SEM_OBJETO_NAO_DECLARADO', mensagem: `Objeto "@_${idObjAt}" não encontrado na tabela de objetos do contexto.`, arquivo, linha, coluna });
                    }
                }

                if (no.tipoNo === 'ComTimeout' && no.ms && no.ms.tipoNo === 'Literal' && Number(no.ms.valor) < 0) {
                    erros.push({ severidade: 'erro', fase: 'semantico', codigo: 'SEM_TIMEOUT_NEGATIVO', mensagem: `Timeout negativo (${no.ms.valor}ms).`, arquivo, linha, coluna });
                }
                if (no.tipoNo === 'BlocoCodigo' && /\beval\s*\(|\bnew\s+Function\s*\(/.test(String(no.codigo || ''))) {
                    erros.push({ severidade: 'erro', fase: 'seguranca', codigo: 'SEM_CSP_EVAL_PROIBIDO', mensagem: 'Bloco code {} contém eval() ou new Function() (proibido ROOT-00).', arquivo, linha, coluna });
                }
                if (no.tipoNo === 'ImportacaoModulo' && /^(?:https?:|\/\/|data:|blob:|ftp:)/i.test(String(no.origem || '').trim())) {
                    erros.push({ severidade: 'erro', fase: 'seguranca', codigo: 'SEC_IMPORT_REMOTO_PROIBIDO', mensagem: `Importação remota bloqueada (ROOT-00): "${no.origem}".`, arquivo, linha, coluna });
                }
                if (no.tipoNo === 'Para') { if (no.padrao) registrarPadraoSem(no.padrao, no.loc, linha, coluna); else if (no.variavel) registrarSimbolo(`local.${limparSigiloVar(no.variavel)}`, 'auto', no.loc); }
                if (no.tipoNo === 'Tentar') { if (no.padraoCatch) registrarPadraoSem(no.padraoCatch, no.loc, linha, coluna); else if (no.varCatch) { const vc = limparSigiloVar(no.varCatch); mapaTipos.set(vc.toLowerCase(), 'error'); registrarSimbolo(`local.${vc}`, 'error', no.loc); } }
                if (no.tipoNo === 'Retentar') { if (no.padraoErro) registrarPadraoSem(no.padraoErro, no.loc, linha, coluna); else if (no.varErro) { const ve = limparSigiloVar(no.varErro); mapaTipos.set(ve.toLowerCase(), 'error'); registrarSimbolo(`local.${ve}`, 'error', no.loc); } }
            });

            if (typeof contexto.textoMdBruto === 'string' && contexto.textoMdBruto.trim()) {
                if (!/^\s*(?:-\s*)?data\s*:\s*\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}:\d{2}/im.test(contexto.textoMdBruto)) {
                    avisos.push({ severidade: 'aviso', fase: 'semantico', codigo: 'SEM_DATA_AUSENTE', mensagem: 'Cabeçalho sem "- data: DD/MM/AAAA HH:MM:SS".', arquivo, linha: 1, coluna: 1 });
                }
            }
            return { valido: erros.length === 0, erros, avisos, tabelaSimbolos: simbolos, tabelaControle, resumoAst: this._ast.resumirAst(ast) };
        }

        executarPipelineCamada1(fonte, opcoes = {}) {
            const ehMd = Boolean(opcoes.markdown || /```(?:marca|jg|rpa)/i.test(String(fonte || '')));
            const resParse = ehMd ? this._parser.analisarDocumentoMarkdown(fonte, opcoes) : this._parser.analisarCodigo(fonte, opcoes);
            let objetosDeclarados = opcoes.objetosDeclarados || null;
            if (!objetosDeclarados && ehMd) {
                const setObjs = new Set(), linhasMdSem = String(fonte || '').split(/\r?\n/);
                let emSecObj = false;
                for (let li = 0; li < linhasMdSem.length; li++) {
                    const lnS = linhasMdSem[li].trim();
                    if (/^##\s+Objetos\s+DOM/i.test(lnS)) { emSecObj = true; continue; }
                    if (emSecObj && /^##\s+/.test(lnS)) { emSecObj = false; continue; }
                    if (emSecObj && lnS.startsWith('|') && !/^\|\s*(?:ID|:---)/i.test(lnS)) {
                        const mCell = lnS.match(/^\|\s*([A-Za-z_][A-Za-z0-9_-]*)\s*\|/);
                        if (mCell && mCell[1]) setObjs.add(mCell[1]);
                    }
                }
                if (setObjs.size > 0) objetosDeclarados = setObjs;
            }
            const resSem = this.analisarAst(resParse.ast, {
                arquivo: opcoes.arquivo || (ehMd ? 'contexto.md' : 'script.marca'),
                objetosDeclarados, variaveisDomSomenteLeitura: opcoes.variaveisDomSomenteLeitura,
                tiposVariaveis: opcoes.tiposVariaveis, tipoRetornoEsperado: opcoes.tipoRetornoEsperado,
                assinaturasStdLib: opcoes.assinaturasStdLib, textoMdBruto: ehMd ? String(fonte || '') : undefined
            });
            const errosTotais = [...resParse.erros, ...resSem.erros];
            return { valido: errosTotais.length === 0, camada: 'Camada 1 (Lexer -> Parser -> AST -> Semântico)', totalTokens: resParse.totalTokens, totalBlocos: resParse.totalBlocos || 1, ast: resParse.ast, resumoAst: resSem.resumoAst, tabelaSimbolos: resSem.tabelaSimbolos, tabelaControle: resSem.tabelaControle, erros: errosTotais, avisos: resSem.avisos };
        }
    }

    JusGovMarcaSemantico.TIPOS_CANONICOS = TIPOS_CANONICOS;
    return JusGovMarcaSemantico;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'semantico';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/semantico.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
