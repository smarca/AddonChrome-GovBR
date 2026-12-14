/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/transpilador-ast-js.js
- Hash: 1d9e0ad5cb425464fafa725411a676dc
- Sign: 528ae5e6c2d19729c7dbac8074aea1076fe24eb7c3d55071e7cfac64a747a7e0
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/transpilador-ast-js.js
 * - Classe Exportada: JusGovMarcaTranspiladorJs (self.JusGovMarcaTranspiladorJs)
 * - Responsabilidade: MODO 2 (Execução Direta no V8) — Converte a IR Tipada Nível 2 / AST Normalizada
 *   em duas saídas complementares 100% compatíveis com Chrome MV3 CSP (zero eval / zero new Function):
 *   (1) `transpilarParaJsFonte(unidade)`: gera código JavaScript moderno ES2022 (`export async function`)
 *       limpo, legível e pronto para execução direta pelo V8 (User Scripts / Sandbox / módulo `.mjs`);
 *   (2) `compilarPlanoV8CspSafe(unidade)` + `executarPlanoV8(unidade, opcoes)`: pré-compila cada nó
 *       da AST em closures JS nativas especializadas (eliminando o switch de interpretação em runtime
 *       para que o próprio TurboFan/V8 faça inlining e otimize diretamente sem violar a CSP MV3!).
 * - Referências: ADR-054, ARQ-85, ROOT-22 (Safe-Delete / NULL_OBJECT), ROOT-23, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovMarcaTranspiladorJs = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    function achatar(no) {
        if (!no || typeof no !== 'object') return '';
        if (no.tipoNo === 'Identificador') return String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
        if (no.tipoNo === 'AcessoMembro') return `${achatar(no.objeto)}.${no.propriedade}`;
        return '';
    }

    function idJsSeguro(nome) {
        return String(nome || '_v').replace(/^(?:\$\$_?|\$_?|&_)/, '').replace(/[^A-Za-z0-9_$]/g, '_');
    }

    const RET_TAG = Symbol('V8_RET');
    const BRK_TAG = Symbol('V8_BRK');
    const CNT_TAG = Symbol('V8_CNT');

    class JusGovMarcaTranspiladorJs {
        static get NULL_OBJECT() {
            return Object.freeze({
                modoExecucao: 'modo2_hibrido',
                transpilarParaJsFonte: () => ({ ok: false, codigoJs: '// Transpilador indisponível.' }),
                executarNoModoV8: async () => ({ ok: false, erro: 'Transpilador V8 indisponível.' })
            });
        }

        constructor(opcoes = {}) {
            this.modoExecucao = 'modo2_hibrido';
            this._ponteWit = opcoes.ponteWit || null;
            this._cachePlanos = new WeakMap();
        }

        /**
         * 1) Transpilador AST Normalizada -> JavaScript Moderno ES2022 (para inspeção, exportação `.mjs`
         *    e execução direta pelo motor V8 em chrome.userScripts / sandbox / bundler).
         */
        transpilarParaJsFonte(unidadeEntrada, opcoes = {}) {
            const AdaptE = (root && root.JusGovMarcaAdaptadorEstree) || null;
            const entNorm = (AdaptE && typeof AdaptE.ehAstExterna === 'function' && AdaptE.ehAstExterna(unidadeEntrada)) ? AdaptE.normalizar(unidadeEntrada) : unidadeEntrada;
            const unidade = (entNorm && entNorm.raiz) ? entNorm : { arquivo: 'rotina.marca', raiz: entNorm, slotsLocais: [] };
            if (!unidade || !unidade.raiz) return { ok: false, codigoJs: '// AST vazia.' };

            const nomeFn = idJsSeguro((opcoes && opcoes.nomeFuncao) || String(unidade.arquivo || 'rotina').replace(/[^A-Za-z0-9_]/g, '_'));
            const slots = Array.isArray(unidade.slotsLocais) ? unidade.slotsLocais : [];

            const emitPattern = (p) => {
                if (!p) return '_';
                if (typeof p === 'string') return idJsSeguro(p);
                if (p.kind === 'id') return idJsSeguro(p.name);
                if (p.kind === 'rest') return `...${idJsSeguro(p.name)}`;
                if (p.kind === 'default') return `${emitPattern(p.left)} = ${emitExpr(p.right)}`;
                if (p.kind === 'object') {
                    return `{ ${(p.properties || []).map((pr) =>
                        pr && pr.rest ? `...${idJsSeguro(pr.name)}` : `${JSON.stringify(pr.key)}: ${emitPattern(pr.target)}`
                    ).join(', ')} }`;
                }
                if (p.kind === 'array') {
                    return `[${(p.elements || []).map((el) => (el ? emitPattern(el) : '')).join(', ')}]`;
                }
                return idJsSeguro(p.name || '_');
            };

            const emitExpr = (no) => {
                if (!no || typeof no !== 'object') return 'undefined';
                if (no.tipoNo === 'Literal') return JSON.stringify(no.valor);
                if (no.tipoNo === 'ReferenciaThis') return 'this';
                if (no.tipoNo === 'ReferenciaSuper') return 'super';
                if (no.tipoNo === 'Esperar') return `(await ${emitExpr(no.argumento)})`;
                if (no.tipoNo === 'Espalhamento') return `...${emitExpr(no.argumento)}`;
                if (no.tipoNo === 'TemplateString') {
                    const qs = Array.isArray(no.quasis) ? no.quasis : [''];
                    const exs = Array.isArray(no.expressoes) ? no.expressoes : [];
                    let sT = '`';
                    for (let qi = 0; qi < qs.length; qi++) {
                        sT += String(qs[qi] || '').split('\\').join('\\\\').split('`').join('\\`').split('${').join('\\${');
                        if (qi < exs.length) sT += '${' + emitExpr(exs[qi]) + '}';
                    }
                    return sT + '`';
                }
                if (no.tipoNo === 'LiteralArray') return `[${(no.elementos || []).map((e) => emitExpr(e)).join(', ')}]`;
                if (no.tipoNo === 'LiteralObjeto') {
                    return `({ ${(no.propriedades || []).map((pr) => {
                        if (pr && pr.espalhamento) return `...${emitExpr(pr.argumento)}`;
                        const kStr = pr.computado && pr.chaveExpr ? `[${emitExpr(pr.chaveExpr)}]` : JSON.stringify(pr.chave);
                        return `${kStr}: ${emitExpr(pr.valor)}`;
                    }).join(', ')} })`;
                }
                if (no.tipoNo === 'ExpressaoCondicional') return `((${emitExpr(no.condicao)}) ? (${emitExpr(no.consequente)}) : (${emitExpr(no.alternativo)}))`;
                if (no.tipoNo === 'ExpressaoFuncao' || no.tipoNo === 'DeclaracaoFuncao') {
                    const pList = (Array.isArray(no.padroesParametros) && no.padroesParametros.length > 0 ? no.padroesParametros : (no.parametros || [])).map(emitPattern).join(', ');
                    const prefA = no.assincrona !== false ? 'async ' : '';
                    const nmF = no.nome ? (' ' + idJsSeguro(no.nome)) : '';
                    return `(${prefA}function${nmF}(${pList}) {\n${emitStmt(no.corpo, 2).join('\n')}\n  })`;
                }
                if (no.tipoNo === 'NovaInstancia') {
                    const alvoN = no.chamado ? emitExpr(no.chamado) : idJsSeguro(no.classeNome);
                    return `new ${alvoN}(${(no.argumentos || []).map((a) => emitExpr(a)).join(', ')})`;
                }
                if (no.tipoNo === 'Identificador') {
                    if (typeof no.slotLocal === 'number') return `slots[${no.slotLocal}]`;
                    const nm = String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    if (nm.toLowerCase() === 'page.url') return '(globalThis.location ? globalThis.location.href : "")';
                    if (nm.toLowerCase() === 'page.title') return '(globalThis.document ? globalThis.document.title : "")';
                    return `rt.get(${JSON.stringify(nm)})`;
                }
                if (no.tipoNo === 'AcessoMembro') {
                    const o = emitExpr(no.objeto);
                    return no.computado ? `(${o})?.[${emitExpr(no.propriedade)}]` : `(${o})?.${idJsSeguro(no.propriedade)}`;
                }
                if (no.tipoNo === 'ExpressaoUnaria') return `(${no.operador}(${emitExpr(no.argumento)}))`;
                if (no.tipoNo === 'ExpressaoBinaria') {
                    if (no.operador === '->') {
                        const eP = emitExpr(no.esquerda);
                        const alvoP = (no.direita && (no.direita.nome || no.direita.valor || no.direita.lexema)) ? String(no.direita.nome || no.direita.valor || no.direita.lexema).replace(/^(?:\$\$_?|\$__?|\$_?)/, '') : '';
                        return alvoP ? `rt.setVar(${JSON.stringify(alvoP)}, ${eP})` : eP;
                    }
                    if (no.operador === '|>' || no.operador === '|') {
                        const eP = emitExpr(no.esquerda);
                        let fnP = '', argsP = [];
                        if (no.direita && no.direita.tipoNo === 'Identificador') fnP = String(no.direita.nome || '').trim();
                        else if (no.direita && no.direita.tipoNo === 'ChamadaFuncao' && no.direita.chamado) {
                            fnP = String(no.direita.chamado.nome || '').trim();
                            argsP = (no.direita.argumentos || []).map((ag) => emitExpr(ag));
                        }
                        if (fnP) return `rt.pipeExec(${eP}, ${JSON.stringify(fnP)}, [${argsP.join(', ')}])`;
                    }
                    const e = emitExpr(no.esquerda), d = emitExpr(no.direita);
                    if (no.operador === '~') return `String(${e} ?? "").toLowerCase().includes(String(${d} ?? "").toLowerCase())`;
                    if (no.operador === '^') return `String(${e} ?? "").toLowerCase().startsWith(String(${d} ?? "").toLowerCase())`;
                    if (no.operador === '..') return `rt.range(${e}, ${d})`;
                    return `(${e} ${no.operador} ${d})`;
                }
                if (no.tipoNo === 'Se') return `((${emitExpr(no.condicao)}) ? (${emitExpr(no.consequente)}) : (${no.alternativo ? emitExpr(no.alternativo) : 'null'}))`;
                if (no.tipoNo === 'Chamada') {
                    const fn = achatar(no.chamado);
                    const args = (no.argumentos || []).map((a) => emitExpr(a && a.tipoNo === 'ArgumentoNomeado' ? a.valor : a)).join(', ');
                    return `(await wit.invocarWit(${JSON.stringify(fn)}, [${args}], rt.ctx))`;
                }
                if (no.tipoNo === 'CadeiaFallback') {
                    const ramos = (no.ramos || []).map((rm) => `async () => (${emitExpr(rm)})`).join(', ');
                    return `(await rt.fallback([${ramos}]))`;
                }
                return 'undefined';
            };

            const emitStmt = (no, niv = 1) => {
                if (!no || typeof no !== 'object') return [];
                const pad = '  '.repeat(niv);
                if (no.tipoNo === 'Programa' || no.tipoNo === 'Bloco') {
                    const out = [];
                    (no.corpo || []).forEach((st) => out.push(...emitStmt(st, niv)));
                    return out;
                }
                if (no.tipoNo === 'InstrucaoDesabilitada') return [`${pad}// [off] instrução desabilitada`];
                if (no.tipoNo === 'DeclaracaoClasse') {
                    const hd = `${pad}class ${idJsSeguro(no.nome)}${no.classePai ? ' extends ' + idJsSeguro(no.classePai) : ''} {`;
                    const ms = [];
                    (no.metodos || []).forEach((m) => {
                        const nmM = m.nome === '__init__' ? 'constructor' : idJsSeguro(m.nome);
                        const pref = nmM === 'constructor' ? '' : 'async ';
                        ms.push(`${pad}  ${pref}${nmM}(${(m.parametros || []).map(idJsSeguro).join(', ')}) {`, ...emitStmt(m.corpo, niv + 2), `${pad}  }`);
                    });
                    return [hd, ...ms, `${pad}}`];
                }
                if (no.tipoNo === 'DeclaracaoFuncao') {
                    const pList = (Array.isArray(no.padroesParametros) && no.padroesParametros.length > 0 ? no.padroesParametros : (no.parametros || [])).map(emitPattern).join(', ');
                    return [`${pad}${no.assincrona !== false ? 'async ' : ''}function ${idJsSeguro(no.nome)}(${pList}) {`, ...emitStmt(no.corpo, niv + 1), `${pad}}`];
                }
                if (no.tipoNo === 'ParaClassico') {
                    const iniS = no.inicializador ? emitStmt(no.inicializador, 0).join(' ').replace(/;\s*$/, '') : '';
                    const condS = no.condicao ? emitExpr(no.condicao) : '';
                    const updS = no.atualizacao ? emitExpr(no.atualizacao) : '';
                    return [`${pad}for (${iniS}; ${condS}; ${updS}) {`, ...emitStmt(no.corpo, niv + 1), `${pad}}`];
                }
                if (no.tipoNo === 'ImportacaoModulo') {
                    const spStr = (no.especificadores || []).map((s) => s.tipo === 'ImportNamespaceSpecifier' ? `* as ${idJsSeguro(s.local)}` : (s.tipo === 'ImportDefaultSpecifier' ? idJsSeguro(s.local) : `{ ${idJsSeguro(s.importado)} as ${idJsSeguro(s.local)} }`)).join(', ');
                    return [`${pad}import ${spStr} from ${JSON.stringify(no.origem || '')};`];
                }
                if (no.tipoNo === 'ExportacaoModulo') {
                    if (no.declaracao) {
                        const dLn = emitStmt(no.declaracao, niv);
                        if (dLn.length > 0) dLn[0] = dLn[0].replace(pad, `${pad}export `);
                        return dLn;
                    }
                    return [`${pad}export { ${(no.especificadores || []).map((s) => `${idJsSeguro(s.local)} as ${idJsSeguro(s.exportado)}`).join(', ')} };`];
                }
                if (no.tipoNo === 'ExportacaoPadrao') {
                    return [`${pad}export default ${emitExpr(no.declaracao)};`];
                }
                if (no.tipoNo === 'DeclaracaoVar') {
                    const val = no.inicializador ? emitExpr(no.inicializador) : 'undefined';
                    if (no.padrao && no.padrao.kind !== 'id') {
                        return [`${pad}${no.constante ? 'const' : 'let'} ${emitPattern(no.padrao)} = ${val};`];
                    }
                    if (no.escopoLexico) return [`${pad}${no.constante ? 'const' : 'let'} ${idJsSeguro(no.nome)} = ${val};`];
                    if (typeof no.slotLocal === 'number') return [`${pad}slots[${no.slotLocal}] = ${val}; // $${no.nome}`];
                    return [`${pad}rt.set(${JSON.stringify(no.nome)}, ${val});`];
                }
                if (no.tipoNo === 'Atribuicao') {
                    const val = emitExpr(no.valor);
                    const op = no.operador || '=';
                    if (typeof no.slotLocal === 'number') {
                        return [`${pad}slots[${no.slotLocal}] ${op} ${val};`];
                    }
                    const nm = achatar(no.alvo);
                    if (op === '=') return [`${pad}rt.set(${JSON.stringify(nm)}, ${val});`];
                    return [`${pad}rt.set(${JSON.stringify(nm)}, rt.get(${JSON.stringify(nm)}) ${op.slice(0, -1)} (${val}));`];
                }
                if (no.tipoNo === 'FormulaReativa') {
                    return [`${pad}rt.reactive(${JSON.stringify(no.alvo)}, ${JSON.stringify(no.dependencias || [])}, () => (${emitExpr(no.expressao)}));`];
                }
                if (no.tipoNo === 'Se') {
                    const ln = [`${pad}if (${emitExpr(no.condicao)}) {`, ...emitStmt(no.consequente, niv + 1)];
                    if (no.alternativo) ln.push(`${pad}} else {`, ...emitStmt(no.alternativo, niv + 1));
                    ln.push(`${pad}}`);
                    return ln;
                }
                if (no.tipoNo === 'Enquanto') {
                    return [`${pad}while (${emitExpr(no.condicao)}) {`, ...emitStmt(no.corpo, niv + 1), `${pad}}`];
                }
                if (no.tipoNo === 'FazerEnquanto') {
                    return [`${pad}do {`, ...emitStmt(no.corpo, niv + 1), `${pad}} while (${emitExpr(no.condicao)});`];
                }
                if (no.tipoNo === 'Loop') {
                    return [`${pad}for (let _lp = 0; _lp < ${Number(no.maxIteracoes || 1000)}; _lp++) {`, ...emitStmt(no.corpo, niv + 1), `${pad}}`];
                }
                if (no.tipoNo === 'Switch') {
                    const lnSw = [`${pad}switch (${emitExpr(no.discriminante)}) {`];
                    (no.casos || []).forEach((cs) => {
                        lnSw.push(cs && cs.teste ? `${pad}  case ${emitExpr(cs.teste)}:` : `${pad}  default:`);
                        (cs && Array.isArray(cs.corpo) ? cs.corpo : []).forEach((stC) => lnSw.push(...emitStmt(stC, niv + 2)));
                        lnSw.push(`${pad}    break;`);
                    });
                    lnSw.push(`${pad}}`);
                    return lnSw;
                }
                if (no.tipoNo === 'Retentar') {
                    const lnRt = [`${pad}for (let _t = 0; _t < 3; _t++) { try {`, ...emitStmt(no.corpo, niv + 2), `${pad}  break; } catch (_eR) { if (_t === 2) throw _eR; } }`];
                    return lnRt;
                }
                if (no.tipoNo === 'ComLock' || no.tipoNo === 'Escopo') {
                    return [`${pad}{`, ...emitStmt(no.corpo, niv + 1), `${pad}}`];
                }
                if (no.tipoNo === 'Spawn') {
                    return [`${pad}void (async () => {`, ...emitStmt(no.corpo, niv + 1), `${pad}})();`];
                }
                if (no.tipoNo === 'SinalDecl') {
                    const nmS = String(no.nome || '_sig').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    return [`${pad}rt.set(${JSON.stringify(nmS)}, ${no.valorInicial ? emitExpr(no.valorInicial) : 'undefined'});`];
                }
                if (no.tipoNo === 'EfeitoReativo' || no.tipoNo === 'EventoOn') {
                    return [`${pad}{`, ...emitStmt(no.corpo, niv + 1), `${pad}}`];
                }
                if (no.tipoNo === 'BlocoCodigo') {
                    return [`${pad}/* code (${no.linguagem || 'js'}) */`, ...String(no.codigo || '').split(/\r?\n/).map((l) => pad + l)];
                }
                if (no.tipoNo === 'ChamadaWit') {
                    const aW = (no.argumentos || []).map((a) => emitExpr(a)).join(', ');
                    return [`${pad}await wit.invocarWit(${JSON.stringify(no.metodo || '')}, [${aW}]);`];
                }
                if (no.tipoNo === 'ParaClassico') {
                    const fIni = no.inicializador ? compStmt(no.inicializador) : null;
                    const fCond = no.condicao ? compExpr(no.condicao) : (async () => true);
                    const fUpd = no.atualizacao ? compStmt(no.atualizacao) : null;
                    const fCorpo = compStmt(no.corpo);
                    const maxIt = Math.max(1, Number(no.maxIteracoes || 5000));
                    return async (env) => {
                        if (fIni) await fIni(env);
                        let it = 0;
                        while (await fCond(env)) {
                            env.tick();
                            if (++it > maxIt) break;
                            const r = await fCorpo(env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                            if (fUpd) await fUpd(env);
                        }
                        return undefined;
                    };
                }
                if (no.tipoNo === 'FazerEnquanto') {
                    const fC = compExpr(no.condicao), fB = compStmt(no.corpo);
                    const limDw = Math.max(1, Number(no.maxIteracoes || 1000));
                    return async (env) => {
                        let it = 0;
                        do {
                            env.tick();
                            const r = await fB(env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                        } while (++it < limDw && await fC(env));
                    };
                }
                if (no.tipoNo === 'Loop') {
                    const fB = compStmt(no.corpo), limLp = Math.max(1, Number(no.maxIteracoes || 1000));
                    return async (env) => {
                        for (let it = 0; it < limLp; it++) {
                            env.tick();
                            const r = await fB(env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                        }
                    };
                }
                if (no.tipoNo === 'Switch') {
                    const fDisc = compExpr(no.discriminante);
                    const casosC = (no.casos || []).map((cs) => ({
                        ehDef: !cs || !cs.teste,
                        fTeste: cs && cs.teste ? compExpr(cs.teste) : null,
                        fPassos: (cs && Array.isArray(cs.corpo) ? cs.corpo : []).map((st) => compStmt(st))
                    }));
                    return async (env) => {
                        const valD = await fDisc(env);
                        let alvo = casosC.find((c) => !c.ehDef && c.fTeste);
                        let escolhido = null;
                        for (let i = 0; i < casosC.length; i++) {
                            if (!casosC[i].ehDef && (await casosC[i].fTeste(env)) === valD) { escolhido = casosC[i]; break; }
                        }
                        if (!escolhido) escolhido = casosC.find((c) => c.ehDef) || null;
                        if (!escolhido) return undefined;
                        let ultS = undefined;
                        for (let j = 0; j < escolhido.fPassos.length; j++) {
                            const r = await escolhido.fPassos[j](env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                            ultS = r;
                        }
                        return ultS;
                    };
                }
                if (no.tipoNo === 'Retentar') {
                    const fB = compStmt(no.corpo), fFail = no.blocoFalha ? compStmt(no.blocoFalha) : null;
                    const maxT = 3;
                    return async (env) => {
                        let ultE = null;
                        for (let t = 0; t < maxT; t++) {
                            try { return await fB(env); } catch (e) { ultE = e; }
                        }
                        if (fFail) {
                            if (no.varErro) env.set(no.varErro, String((ultE && ultE.message) || ultE));
                            return await fFail(env);
                        }
                        throw ultE;
                    };
                }
                if (no.tipoNo === 'ComTimeout') {
                    const fMs = compExpr(no.ms), fB = compStmt(no.corpo);
                    return async (env) => {
                        const ms = Math.max(1, Number(await fMs(env)) || 10000);
                        let tm = null;
                        try {
                            return await Promise.race([fB(env), new Promise((_, rej) => { tm = setTimeout(() => rej(new Error(`Timeout (${ms}ms)`)), ms); })]);
                        } finally { if (tm) clearTimeout(tm); }
                    };
                }
                if (no.tipoNo === 'ComLock' || no.tipoNo === 'Escopo' || no.tipoNo === 'EfeitoReativo') {
                    return compStmt(no.corpo);
                }
                if (no.tipoNo === 'Spawn') {
                    const fB = compStmt(no.corpo);
                    return async (env) => { const p = Promise.resolve().then(() => fB(env)); p.catch(() => { }); return p; };
                }
                if (no.tipoNo === 'EventoOn') {
                    return async () => true;
                }
                if (no.tipoNo === 'SinalDecl') {
                    const nmS = String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, ''), fV = no.valorInicial ? compExpr(no.valorInicial) : (async () => undefined);
                    return async (env) => { const v = await fV(env); env.set(nmS, v); return v; };
                }
                if (no.tipoNo === 'BlocoCodigo') {
                    return async () => undefined;
                }
                if (no.tipoNo === 'ChamadaWit') {
                    const fArgs = (no.argumentos || []).map((a) => compExpr(a));
                    return async (env) => {
                        const vals = [];
                        for (let i = 0; i < fArgs.length; i++) vals.push(await fArgs[i](env));
                        return await env.call(no.metodo || '', vals);
                    };
                }
                if (no.tipoNo === 'Para') {
                    const nm = String(no.variavel || '_it').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    return [`${pad}for (const _item of (${emitExpr(no.iteravel)} || [])) {`, `${pad}  rt.set(${JSON.stringify(nm)}, _item);`, ...emitStmt(no.corpo, niv + 1), `${pad}}`];
                }
                if (no.tipoNo === 'ComTimeout') {
                    return [`${pad}await Promise.race([(async () => {`, ...emitStmt(no.corpo, niv + 1), `${pad}})(), new Promise((_, rej) => setTimeout(() => rej(new Error('Timeout excedido')), ${emitExpr(no.ms)}))]);`];
                }
                if (no.tipoNo === 'Tentar') {
                    const ln = [`${pad}try {`, ...emitStmt(no.blocoTry, niv + 1)];
                    if (no.blocoCatch) ln.push(`${pad}} catch (_e) {`, `${pad}  rt.set(${JSON.stringify(no.varCatch || '_err')}, { message: String(_e?.message || _e), type: _e?.name || 'AutomationError', timestamp: Date.now(), toString() { return this.message; } });`, ...emitStmt(no.blocoCatch, niv + 1));
                    if (no.blocoFinally) ln.push(`${pad}} finally {`, ...emitStmt(no.blocoFinally, niv + 1));
                    ln.push(`${pad}}`);
                    return ln;
                }
                if (no.tipoNo === 'Paralelo') {
                    const rStr = (no.ramos || []).map((rm) => `${pad}  (async () => {\n${emitStmt(rm, niv + 2).join('\n')}\n${pad}  })()`).join(',\n');
                    return [`${pad}await Promise.allSettled([\n${rStr}\n${pad}]);`];
                }
                if (no.tipoNo === 'Retorno') return [`${pad}return ${no.valor ? emitExpr(no.valor) : 'undefined'};`];
                if (no.tipoNo === 'FluxoControle') {
                    if (no.comando === 'break') return [`${pad}break;`];
                    if (no.comando === 'continue') return [`${pad}continue;`];
                    return [`${pad}throw new Error(${no.alvo ? emitExpr(no.alvo) : JSON.stringify(no.comando)});`];
                }
                return [`${pad}${emitExpr(no)};`];
            };

            const cab = [
                `// Transpilado automaticamente da IR Tipada Nível 2 / AST Normalizada (Modo 2 — Execução V8)`,
                `// Origem: ${unidade.arquivo || 'script.marca'} | Slots Locais: ${slots.length}`,
                `export async function ${nomeFn}(rt, wit) {`,
                `  const slots = new Array(${slots.length});`,
                ...emitStmt(unidade.raiz, 1),
                `}`
            ];
            return { ok: true, nomeFuncao: nomeFn, codigoJs: cab.join('\n') };
        }

        /**
         * 2) Compilador de Closures V8-Nativas 100% CSP-Safe (sem eval / sem new Function):
         *    Compila a AST Normalizada uma única vez em uma árvore de funções JS puras pré-resolvidas,
         *    eliminando o overhead de dispatch/switch de interpretação em laços quentes no V8.
         */
        /**
         * ADR-055 (Prioridade -99 CWS MV3): Compila uma subárvore AST marcada como `isPureSync`
         * em closure JS síncrona nativa otimizada pelo V8/TurboFan (ZERO eval, ZERO new Function,
         * ZERO sandbox, ZERO await em laços quentes), com Bailout seguro caso qualquer nó não-puro surja.
         */
        compilarSubarvorePuraV8(noAst) {
            if (!noAst || typeof noAst !== 'object' || !noAst.isPureSync) return null;
            const compE = (no) => {
                if (!no || typeof no !== 'object') return () => undefined;
                if (no.tipoNo === 'Literal') { const v = no.valor; return () => v; }
                if (no.tipoNo === 'Identificador') {
                    if (typeof no.slotLocal === 'number') { const sl = no.slotLocal; return (env) => env.slots[sl]; }
                    const nm = String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    return (env) => env.get(nm);
                }
                if (no.tipoNo === 'ExpressaoUnaria') {
                    const a = compE(no.argumento), op = no.operador;
                    if (op === '!') return (env) => !a(env);
                    if (op === '-') return (env) => -Number(a(env));
                    if (op === '+') return (env) => +Number(a(env));
                    return (env) => typeof a(env);
                }
                if (no.tipoNo === 'ExpressaoBinaria') {
                    if (no.operador === '->') {
                        const eP = compE(no.esquerda);
                        const alvoP = (no.direita && (no.direita.nome || no.direita.valor || no.direita.lexema)) ? String(no.direita.nome || no.direita.valor || no.direita.lexema).replace(/^(?:\$\$_?|\$__?|\$_?)/, '') : '';
                        return (env) => { const vP = eP(env); if (alvoP && typeof env.setVar === 'function') env.setVar(alvoP, vP); return vP; };
                    }
                    if (no.operador === '|>' || no.operador === '|') {
                        const eP = compE(no.esquerda);
                        let fnP = '', argsC = [];
                        if (no.direita && no.direita.tipoNo === 'Identificador') fnP = String(no.direita.nome || '').trim();
                        else if (no.direita && no.direita.tipoNo === 'ChamadaFuncao' && no.direita.chamado) {
                            fnP = String(no.direita.chamado.nome || '').trim();
                            argsC = (no.direita.argumentos || []).map((ag) => compE(ag));
                        }
                        if (fnP) return (env) => {
                            const vP = eP(env);
                            const Pe = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || null;
                            return (Pe && typeof Pe.executarEstagio === 'function') ? Pe.executarEstagio(vP, fnP, argsC.map((f) => f(env)), env) : vP;
                        };
                    }
                    const e = compE(no.esquerda), d = compE(no.direita), op = no.operador;
                    if (op === '&') return (env) => String(e(env) ?? '') + String(d(env) ?? '');
                    if (op === '+') return (env) => { const x = e(env), y = d(env); if (Array.isArray(x)) return Array.isArray(y) ? x.concat(y) : x.concat([y]); return (typeof x === 'number' && typeof y === 'number') ? (x + y) : (String(x ?? '') + String(y ?? '')); };
                    if (op === '-') return (env) => { const x = e(env), y = d(env); return (typeof x === 'string' && y) ? x.split(String(y)).join('') : (Number(x) - Number(y)); };
                    if (op === '*') return (env) => { const x = e(env), y = d(env); return (typeof x === 'string' && typeof y === 'number') ? x.repeat(Math.max(0, Math.trunc(y))) : (Number(x) * Number(y)); };
                    if (op === '/') return (env) => { const y = Number(d(env)); return y !== 0 ? Number(e(env)) / y : 0; };
                    if (op === '%') return (env) => { const y = Number(d(env)); return y !== 0 ? Number(e(env)) % y : 0; };
                    if (op === '===') return (env) => e(env) === d(env);
                    if (op === '!==') return (env) => e(env) !== d(env);
                    if (op === '!=' || op === '<>') return (env) => e(env) != d(env);
                    if (op === '?:') return (env) => { const x = e(env); return x ? x : d(env); };
                    if (op === '??') return (env) => { const x = e(env); return (x !== null && x !== undefined) ? x : d(env); };
                    if (op === '!==') return (env) => e(env) !== d(env);
                    if (op === '==') return (env) => e(env) == d(env);
                    if (op === '!=' || op === '<>') return (env) => e(env) != d(env);
                    if (op === '<') return (env) => e(env) < d(env);
                    if (op === '<=') return (env) => e(env) <= d(env);
                    if (op === '>') return (env) => e(env) > d(env);
                    if (op === '>=') return (env) => e(env) >= d(env);
                    if (op === '&&') return (env) => e(env) ? Boolean(d(env)) : false;
                    if (op === '||') return (env) => e(env) ? true : Boolean(d(env));
                    if (op === '??') return (env) => { const x = e(env); return (x !== null && x !== undefined) ? x : d(env); };
                    if (op === '?:') return (env) => { const x = e(env); return x ? x : d(env); };
                    if (op === '..') return (env) => env.range(e(env), d(env));
                    throw new Error('BAILOUT_OP:' + op);
                }
                if (no.tipoNo === 'Chamada') {
                    const fn = achatar(no.chamado).toLowerCase();
                    const fArgs = (no.argumentos || []).map((a) => compE(a && a.tipoNo === 'ArgumentoNomeado' ? a.valor : a));
                    if (fn === 'concat' || fn === 'concatenate') return (env) => fArgs.map((f) => { const v = f(env); return v == null ? '' : String(v); }).join('');
                    if (fn === 'coalesce') return (env) => { for (let i = 0; i < fArgs.length; i++) { const v = fArgs[i](env); if (v !== null && v !== undefined && String(v).trim() !== '') return v; } return ''; };
                    if (fn === 'isblank' || fn === 'isblankorerror') return (env) => { const v = fArgs[0] ? fArgs[0](env) : ''; return v === null || v === undefined || String(v).trim() === ''; };
                    if (fn === 'str.trim') return (env) => String((fArgs[0] && fArgs[0](env)) ?? '').trim();
                    if (fn === 'str.upper') return (env) => String((fArgs[0] && fArgs[0](env)) ?? '').toUpperCase();
                    if (fn === 'str.lower') return (env) => String((fArgs[0] && fArgs[0](env)) ?? '').toLowerCase();
                    if (fn === 'str.len') return (env) => String((fArgs[0] && fArgs[0](env)) ?? '').length;
                    if (fn === 'tonumber') return (env) => Number(String((fArgs[0] && fArgs[0](env)) ?? 0).replace(',', '.')) || 0;
                    if (fn === 'tostring') return (env) => String((fArgs[0] && fArgs[0](env)) ?? '');
                    throw new Error('BAILOUT_CALL:' + fn);
                }
                if (no.tipoNo === 'Se') {
                    const c = compE(no.condicao), t = compE(no.consequente), f = no.alternativo ? compE(no.alternativo) : (() => null);
                    return (env) => c(env) ? t(env) : f(env);
                }
                if (no.tipoNo === 'ExpressaoCondicional') {
                    const fC = compE(no.condicao), fT = compE(no.consequente), fF = compE(no.alternativo);
                    return (env) => (fC(env) ? fT(env) : fF(env));
                }
                if (no.tipoNo === 'LiteralArray') {
                    const fEls = (no.elementos || []).map((e) => compE(e));
                    return (env) => fEls.map((f) => f(env));
                }
                if (no.tipoNo === 'LiteralObjeto') {
                    const fProps = (no.propriedades || []).map((pr) => ({
                        chave: pr.chave,
                        computado: Boolean(pr.computado),
                        fK: pr.computado ? compE(pr.chaveExpr) : null,
                        fV: compE(pr.valor)
                    }));
                    return (env) => {
                        const obj = {};
                        for (let i = 0; i < fProps.length; i++) {
                            const p = fProps[i];
                            const k = p.computado ? String(p.fK(env)) : p.chave;
                            if (k !== '__proto__' && k !== 'prototype') obj[k] = p.fV(env);
                        }
                        return obj;
                    };
                }
                if (no.tipoNo === 'TemplateString') {
                    const qs = Array.isArray(no.quasis) ? no.quasis : [''];
                    const fExs = (no.expressoes || []).map((e) => compE(e));
                    return (env) => {
                        let s = String(qs[0] ?? '');
                        for (let i = 0; i < fExs.length; i++) s += String(fExs[i](env) ?? '') + String(qs[i + 1] ?? '');
                        return s;
                    };
                }
                throw new Error('BAILOUT_EXPR:' + no.tipoNo);
            };
            const compS = (no) => {
                if (!no || typeof no !== 'object') return () => undefined;
                if (no.tipoNo === 'Bloco' || no.tipoNo === 'Programa') {
                    const fns = (no.corpo || []).map((st) => compS(st));
                    return (env) => {
                        let ult;
                        for (let i = 0; i < fns.length; i++) {
                            const r = fns[i](env);
                            if (r && typeof r === 'object' && (r.__s === RET_TAG || r.__s === BRK_TAG || r.__s === CNT_TAG)) return r;
                            ult = r;
                        }
                        return ult;
                    };
                }
                if (no.tipoNo === 'Atribuicao') {
                    const fv = compE(no.valor), op = no.operador || '=';
                    if (typeof no.slotLocal === 'number') {
                        const sl = no.slotLocal;
                        if (op === '=') return (env) => { env.slots[sl] = fv(env); };
                        if (op === '+=') return (env) => { const v = fv(env), c = env.slots[sl]; env.slots[sl] = (typeof c === 'string' || typeof v === 'string') ? (String(c ?? '') + String(v ?? '')) : (Number(c || 0) + Number(v || 0)); };
                        if (op === '-=') return (env) => { env.slots[sl] = Number(env.slots[sl] || 0) - Number(fv(env) || 0); };
                    if (op === '&=') return (env) => { env.slots[sl] = String(env.slots[sl] ?? '') + String(fv(env) ?? ''); };
                    if (op === '%=') return (env) => { env.slots[sl] = Number(env.slots[sl] || 0) % Number(fv(env) || 1); };
                    if (op === '^=' || op === '**=') return (env) => { env.slots[sl] = Math.pow(Number(env.slots[sl] || 0), Number(fv(env) || 0)); };
                    }
                    const nm = achatar(no.alvo);
                    if (op === '=') return (env) => { env.set(nm, fv(env)); };
                    if (op === '+=') return (env) => { const v = fv(env), c = env.get(nm); env.set(nm, (typeof c === 'string' || typeof v === 'string') ? (String(c ?? '') + String(v ?? '')) : (Number(c || 0) + Number(v || 0))); };
                    throw new Error('BAILOUT_ASG:' + op);
                }
                if (no.tipoNo === 'Se') {
                    const c = compE(no.condicao), t = compS(no.consequente), f = no.alternativo ? compS(no.alternativo) : null;
                    return (env) => c(env) ? t(env) : (f ? f(env) : undefined);
                }
                if (no.tipoNo === 'Enquanto') {
                    const c = compE(no.condicao), b = compS(no.corpo);
                    const limFixo = (no.maxIteracoes && no.maxIteracoes.tipoNo === 'Literal') ? (Number(no.maxIteracoes.valor) || 20000) : 20000;
                    return (env) => {
                        let it = 0;
                        while (it++ < limFixo && c(env)) {
                            env.tickSync();
                            const r = b(env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                        }
                    };
                }
                if (no.tipoNo === 'Para') {
                    const fi = compE(no.iteravel), b = compS(no.corpo), nm = String(no.variavel || '_it').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    return (env) => {
                        const arr = fi(env);
                        if (!Array.isArray(arr)) return;
                        for (let i = 0; i < arr.length; i++) {
                            env.tickSync();
                            env.set(nm, arr[i]);
                            const r = b(env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                        }
                    };
                }
                /* ADR-101 / ROOT-28: Equalização do Fast Sync Tier (Modo 2 V8) com os demais nós síncronos da AST */
                if (no.tipoNo === 'InstrucaoDesabilitada') return () => undefined;
                if (no.tipoNo === 'DeclaracaoVar' || no.tipoNo === 'SinalDecl') {
                    const fIniS = (no.inicializador || no.valorInicial) ? compE(no.inicializador || no.valorInicial) : (() => undefined);
                    if (typeof no.slotLocal === 'number') { const sl = no.slotLocal; return (env) => { env.slots[sl] = fIniS(env); }; }
                    const nmD = String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    return (env) => { env.set(nmD, fIniS(env)); };
                }
                if (no.tipoNo === 'ParaClassico') {
                    const fIni = no.inicializador ? compS(no.inicializador) : null;
                    const fCond = no.condicao ? compE(no.condicao) : (() => true);
                    const fUpd = no.atualizacao ? compS(no.atualizacao) : null;
                    const fCorpo = compS(no.corpo);
                    const limPc = (no.maxIteracoes && no.maxIteracoes.tipoNo === 'Literal') ? (Number(no.maxIteracoes.valor) || 20000) : 20000;
                    return (env) => {
                        if (fIni) fIni(env);
                        let it = 0;
                        while (it++ < limPc && fCond(env)) {
                            env.tickSync();
                            const r = fCorpo(env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                            if (fUpd) fUpd(env);
                        }
                    };
                }
                if (no.tipoNo === 'FazerEnquanto') {
                    const fC = compE(no.condicao), fB = compS(no.corpo);
                    const limDw = (no.maxIteracoes && no.maxIteracoes.tipoNo === 'Literal') ? (Number(no.maxIteracoes.valor) || 20000) : 20000;
                    return (env) => {
                        let it = 0;
                        do {
                            env.tickSync();
                            const r = fB(env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                        } while (++it < limDw && fC(env));
                    };
                }
                if (no.tipoNo === 'Loop') {
                    const fB = compS(no.corpo);
                    const limLp = (no.maxIteracoes && no.maxIteracoes.tipoNo === 'Literal') ? (Number(no.maxIteracoes.valor) || 20000) : 1000;
                    return (env) => {
                        for (let it = 0; it < limLp; it++) {
                            env.tickSync();
                            const r = fB(env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                        }
                    };
                }
                if (no.tipoNo === 'Switch') {
                    const fD = compE(no.discriminante);
                    const casosS = (no.casos || []).map((cs) => ({
                        ehDef: !cs || !cs.teste,
                        fT: cs && cs.teste ? compE(cs.teste) : null,
                        fPs: (cs && Array.isArray(cs.corpo) ? cs.corpo : []).map((st) => compS(st))
                    }));
                    return (env) => {
                        const vD = fD(env);
                        let hit = casosS.find((c) => !c.ehDef && c.fT && c.fT(env) === vD) || casosS.find((c) => c.ehDef) || null;
                        if (!hit) return undefined;
                        let ult;
                        for (let i = 0; i < hit.fPs.length; i++) {
                            const r = hit.fPs[i](env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                            ult = r;
                        }
                        return ult;
                    };
                }
                if (no.tipoNo === 'Retorno') {
                    const fv = no.valor ? compE(no.valor) : (() => undefined);
                    return (env) => ({ __s: RET_TAG, valor: fv(env) });
                }
                if (no.tipoNo === 'FluxoControle') {
                    if (no.comando === 'break') return () => ({ __s: BRK_TAG });
                    if (no.comando === 'continue') return () => ({ __s: CNT_TAG });
                }
                throw new Error('BAILOUT_STMT:' + no.tipoNo);
            };
            try { return compS(noAst); } catch (_) { return null; }
        }

        compilarPlanoV8CspSafe(unidade) {
            if (!unidade || !unidade.raiz) return null;
            if (this._cachePlanos.has(unidade)) return this._cachePlanos.get(unidade);

            const compExpr = (no) => {
                if (!no || typeof no !== 'object') return () => undefined;
                if (no.tipoNo === 'Literal') { const v = no.valor; return () => v; }
                if (no.tipoNo === 'Identificador') {
                    if (typeof no.slotLocal === 'number') { const sl = no.slotLocal; return (env) => env.slots[sl]; }
                    const nm = String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    return (env) => env.get(nm);
                }
                if (no.tipoNo === 'AcessoMembro') {
                    const fnO = compExpr(no.objeto);
                    if (no.computado) {
                        const fnP = compExpr(no.propriedade);
                        return async (env) => { const o = await fnO(env); const p = await fnP(env); return o != null ? o[p] : undefined; };
                    }
                    const prop = no.propriedade;
                    return async (env) => { const o = await fnO(env); return o != null ? o[prop] : undefined; };
                }
                if (no.tipoNo === 'ExpressaoUnaria') {
                    const fnA = compExpr(no.argumento);
                    const op = no.operador;
                    if (op === '!') return async (env) => !(await fnA(env));
                    if (op === '-') return async (env) => -Number(await fnA(env));
                    if (op === '+') return async (env) => +Number(await fnA(env));
                    return async (env) => typeof (await fnA(env));
                }
                if (no.tipoNo === 'ExpressaoBinaria') {
                    if (no.operador === '->') {
                        const fnEP = compExpr(no.esquerda);
                        const alvoP = (no.direita && (no.direita.nome || no.direita.valor || no.direita.lexema)) ? String(no.direita.nome || no.direita.valor || no.direita.lexema).replace(/^(?:\$\$_?|\$__?|\$_?)/, '') : '';
                        return async (env) => { const vP = await fnEP(env); if (alvoP && typeof env.setVar === 'function') env.setVar(alvoP, vP); return vP; };
                    }
                    if (no.operador === '|>' || no.operador === '|') {
                        const fnEP = compExpr(no.esquerda);
                        let fnP = '', argsC = [];
                        if (no.direita && no.direita.tipoNo === 'Identificador') fnP = String(no.direita.nome || '').trim();
                        else if (no.direita && no.direita.tipoNo === 'ChamadaFuncao' && no.direita.chamado) {
                            fnP = String(no.direita.chamado.nome || '').trim();
                            argsC = (no.direita.argumentos || []).map((ag) => compExpr(ag));
                        }
                        if (fnP) return async (env) => {
                            const vP = await fnEP(env);
                            const valsA = [];
                            for (let ia = 0; ia < argsC.length; ia++) valsA.push(await argsC[ia](env));
                            const Pe = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || null;
                            const Pa = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngineAsync) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngineAsync) || null;
                            if (Pe && typeof Pe.executarEstagio === 'function') {
                                const rP = Pe.executarEstagio(vP, fnP, valsA, env);
                                if (rP !== undefined) return rP;
                            }
                            if (Pa && typeof Pa.executarAsync === 'function') {
                                const argS = valsA.map((x) => JSON.stringify(x)).join(', ');
                                return await Pa.executarAsync(vP, valsA.length > 0 ? `${fnP}(${argS})` : fnP, env);
                            }
                            return vP;
                        };
                    }
                    const fnE = compExpr(no.esquerda), fnD = compExpr(no.direita), op = no.operador;
                    if (op === '+') return async (env) => { const a = await fnE(env), b = await fnD(env); return (typeof a === 'number' && typeof b === 'number') ? (a + b) : (String(a ?? '') + String(b ?? '')); };
                    if (op === '-') return async (env) => { const a = await fnE(env), b = await fnD(env); return (typeof a === 'string' && b) ? a.split(String(b)).join('') : (Number(a) - Number(b)); };
                    if (op === '*') return async (env) => Number(await fnE(env)) * Number(await fnD(env));
                    if (op === '/') return async (env) => { const a = Number(await fnE(env)), b = Number(await fnD(env)); return b !== 0 ? a / b : 0; };
                    if (op === '%') return async (env) => { const a = Number(await fnE(env)), b = Number(await fnD(env)); return b !== 0 ? a % b : 0; };
                    if (op === '===') return async (env) => (await fnE(env)) === (await fnD(env));
                    if (op === '!==') return async (env) => (await fnE(env)) !== (await fnD(env));
                    if (op === '==') return async (env) => (await fnE(env)) == (await fnD(env));
                    if (op === '!=' || op === '<>') return async (env) => (await fnE(env)) != (await fnD(env));
                    if (op === '<') return async (env) => (await fnE(env)) < (await fnD(env));
                    if (op === '<=') return async (env) => (await fnE(env)) <= (await fnD(env));
                    if (op === '>') return async (env) => (await fnE(env)) > (await fnD(env));
                    if (op === '>=') return async (env) => (await fnE(env)) >= (await fnD(env));
                    if (op === '&&') return async (env) => (await fnE(env)) ? Boolean(await fnD(env)) : false;
                    if (op === '||') return async (env) => (await fnE(env)) ? true : Boolean(await fnD(env));
                    if (op === '??') return async (env) => { const a = await fnE(env); return (a !== null && a !== undefined) ? a : (await fnD(env)); };
                    if (op === '?:') return async (env) => { const a = await fnE(env); return a ? a : (await fnD(env)); };
                    if (op === '~') return async (env) => String((await fnE(env)) ?? '').toLowerCase().includes(String((await fnD(env)) ?? '').toLowerCase());
                    if (op === '^') return async (env) => String((await fnE(env)) ?? '').toLowerCase().startsWith(String((await fnD(env)) ?? '').toLowerCase());
                    if (op === '..') return async (env) => env.range(await fnE(env), await fnD(env));
                    return () => null;
                }
                if (no.tipoNo === 'Chamada') {
                    const fnNm = achatar(no.chamado);
                    const fnsArgs = (no.argumentos || []).map((a) => compExpr(a && a.tipoNo === 'ArgumentoNomeado' ? a.valor : a));
                    return async (env) => {
                        const vals = new Array(fnsArgs.length);
                        for (let i = 0; i < fnsArgs.length; i++) vals[i] = await fnsArgs[i](env);
                        return await env.call(fnNm, vals);
                    };
                }
                if (no.tipoNo === 'CadeiaFallback') {
                    const fnsR = (no.ramos || []).map((rm) => compStmt(rm));
                    return async (env) => {
                        let ult = null;
                        for (let i = 0; i < fnsR.length; i++) {
                            try {
                                const v = await fnsR[i](env);
                                if (v !== undefined && v !== null && v !== false && !(typeof v === 'string' && v.trim() === '')) return v;
                                ult = v;
                            } catch (_) { ult = null; }
                        }
                        return ult;
                    };
                }
                if (no.tipoNo === 'Se' || no.tipoNo === 'ExpressaoCondicional') {
                    const fC = compExpr(no.condicao), fT = compExpr(no.consequente), fE = no.alternativo ? compExpr(no.alternativo) : null;
                    return async (env) => (await fC(env)) ? (await fT(env)) : (fE ? await fE(env) : null);
                }
                return () => undefined;
            };

            const compExprSync = (no) => {
                if (!no || typeof no !== 'object') return () => undefined;
                if (no.tipoNo === 'Literal') { const v = no.valor; return () => v; }
                if (no.tipoNo === 'Identificador') {
                    if (typeof no.slotLocal === 'number') { const sl = no.slotLocal; return (env) => env.slots[sl]; }
                    const nm = String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    return (env) => env.get(nm);
                }
                if (no.tipoNo === 'ExpressaoBinaria') {
                    if (no.operador === '|>' || no.operador === '|') {
                        const eP = compExprSync(no.esquerda);
                        let fnP = '', argsC = [];
                        if (no.direita && no.direita.tipoNo === 'Identificador') fnP = String(no.direita.nome || '').trim();
                        else if (no.direita && no.direita.tipoNo === 'ChamadaFuncao' && no.direita.chamado) {
                            fnP = String(no.direita.chamado.nome || '').trim();
                            argsC = (no.direita.argumentos || []).map((ag) => compExprSync(ag));
                        }
                        if (fnP) return (env) => {
                            const vP = eP(env);
                            const Pe = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || null;
                            return (Pe && typeof Pe.executarEstagio === 'function') ? Pe.executarEstagio(vP, fnP, argsC.map((f) => f(env)), env) : vP;
                        };
                    }
                    const e = compExprSync(no.esquerda), d = compExprSync(no.direita), op = no.operador;
                    if (op === '+') return (env) => { const a = e(env), b = d(env); return (typeof a === 'number' && typeof b === 'number') ? (a + b) : (String(a ?? '') + String(b ?? '')); };
                    if (op === '*') return (env) => { const x = e(env), y = d(env); return (typeof x === 'string' && typeof y === 'number') ? x.repeat(Math.max(0, Math.trunc(y))) : (Number(x) * Number(y)); };
                    if (op === '-') return (env) => Number(e(env)) - Number(d(env));
                    if (op === '/') return (env) => { const b = Number(d(env)); return b !== 0 ? Number(e(env)) / b : 0; };
                    if (op === '===') return (env) => e(env) === d(env);
                    if (op === '<') return (env) => e(env) < d(env);
                    if (op === '>') return (env) => e(env) > d(env);
                    return () => null;
                }
                if (no.tipoNo === 'Se' || no.tipoNo === 'ExpressaoCondicional') {
                    const c = compExprSync(no.condicao), t = compExprSync(no.consequente), f = no.alternativo ? compExprSync(no.alternativo) : (() => null);
                    return (env) => c(env) ? t(env) : f(env);
                }
                return () => undefined;
            };

            const compStmt = (no) => {
                if (!no || typeof no !== 'object') return async () => undefined;
                if (no.tipoNo === 'Programa' || no.tipoNo === 'Bloco') {
                    const fns = (no.corpo || []).map((st) => compStmt(st));
                    return async (env) => {
                        let ult = undefined;
                        for (let i = 0; i < fns.length; i++) {
                            const r = await fns[i](env);
                            if (r && typeof r === 'object' && (r.__s === RET_TAG || r.__s === BRK_TAG || r.__s === CNT_TAG)) return r;
                            ult = r;
                        }
                        return ult;
                    };
                }
                if (no.tipoNo === 'InstrucaoDesabilitada') return async () => undefined;
                if (no.tipoNo === 'DeclaracaoVar') {
                    const fV = no.inicializador ? compExpr(no.inicializador) : (() => undefined);
                    if (typeof no.slotLocal === 'number') { const sl = no.slotLocal; return async (env) => { env.slots[sl] = await fV(env); }; }
                    const nm = String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    return async (env) => { env.set(nm, await fV(env)); };
                }
                if (no.tipoNo === 'Atribuicao') {
                    const fV = compExpr(no.valor), op = no.operador || '=';
                    if (typeof no.slotLocal === 'number') {
                        const sl = no.slotLocal;
                        if (op === '=') return async (env) => { env.slots[sl] = await fV(env); };
                        if (op === '+=') return async (env) => { const v = await fV(env), c = env.slots[sl]; env.slots[sl] = (typeof c === 'string' || typeof v === 'string') ? (String(c ?? '') + String(v ?? '')) : (Number(c || 0) + Number(v || 0)); };
                        if (op === '-=') return async (env) => { env.slots[sl] = Number(env.slots[sl] || 0) - Number(await fV(env) || 0); };
                    if (op === '&=') return async (env) => { env.slots[sl] = String(env.slots[sl] ?? '') + String(await fV(env) ?? ''); };
                    if (op === '%=') return async (env) => { env.slots[sl] = Number(env.slots[sl] || 0) % Number(await fV(env) || 1); };
                    if (op === '^=' || op === '**=') return async (env) => { env.slots[sl] = Math.pow(Number(env.slots[sl] || 0), Number(await fV(env) || 0)); };
                    }
                    const nm = achatar(no.alvo);
                    if (op === '=') return async (env) => { env.set(nm, await fV(env)); };
                    if (op === '+=') return async (env) => { const v = await fV(env), c = env.get(nm); env.set(nm, (typeof c === 'string' || typeof v === 'string') ? (String(c ?? '') + String(v ?? '')) : (Number(c || 0) + Number(v || 0))); };
                    return async (env) => { env.set(nm, await fV(env)); };
                }
                if (no.tipoNo === 'FormulaReativa') {
                    const fSync = compExprSync(no.expressao), alvo = no.alvo, deps = no.dependencias || [];
                    return async (env) => env.reactive(alvo, deps, () => fSync(env));
                }
                if (no.tipoNo === 'Se') {
                    const fC = compExpr(no.condicao), fT = compStmt(no.consequente), fE = no.alternativo ? compStmt(no.alternativo) : null;
                    return async (env) => (await fC(env)) ? (await fT(env)) : (fE ? await fE(env) : undefined);
                }
                if (no.tipoNo === 'Enquanto') {
                    const fC = compExpr(no.condicao), fB = compStmt(no.corpo);
                    const fMax = no.maxIteracoes ? compExpr(no.maxIteracoes) : (() => 1000);
                    return async (env) => {
                        const lim = Number(await fMax(env)) || 1000;
                        let it = 0;
                        while (it++ < lim && await fC(env)) {
                            env.tick();
                            const r = await fB(env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                        }
                    };
                }
                if (no.tipoNo === 'Para') {
                    const fIt = compExpr(no.iteravel), fB = compStmt(no.corpo), nm = String(no.variavel || '_it').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    return async (env) => {
                        const arr = await fIt(env);
                        if (!Array.isArray(arr)) return;
                        for (let i = 0; i < arr.length; i++) {
                            env.tick();
                            env.set(nm, arr[i]);
                            const r = await fB(env);
                            if (r && r.__s === RET_TAG) return r;
                            if (r && r.__s === BRK_TAG) break;
                        }
                    };
                }
                if (no.tipoNo === 'Tentar') {
                    const fT = compStmt(no.blocoTry), fC = no.blocoCatch ? compStmt(no.blocoCatch) : null, fF = no.blocoFinally ? compStmt(no.blocoFinally) : null, vc = no.varCatch || '_err';
                    return async (env) => {
                        try { return await fT(env); } catch (e) {
                            if (fC) { env.set(vc, String((e && e.message) || e)); return await fC(env); }
                            if (String(no.onError || '').toLowerCase() !== 'continue') throw e;
                        } finally { if (fF) await fF(env); }
                    };
                }
                if (no.tipoNo === 'Paralelo') {
                    const fRs = (no.ramos || []).map((rm) => compStmt(rm));
                    return async (env) => { await Promise.allSettled(fRs.map((f) => f(env))); };
                }
                if (no.tipoNo === 'Retorno') {
                    const fV = no.valor ? compExpr(no.valor) : (() => undefined);
                    return async (env) => ({ __s: RET_TAG, valor: await fV(env) });
                }
                if (no.tipoNo === 'FluxoControle') {
                    if (no.comando === 'break') return async () => ({ __s: BRK_TAG });
                    if (no.comando === 'continue') return async () => ({ __s: CNT_TAG });
                    const fA = no.alvo ? compExpr(no.alvo) : (() => no.comando);
                    return async (env) => { throw new Error(String((await fA(env)) || no.comando)); };
                }
                return compExpr(no);
            };

            const plano = compStmt(unidade.raiz);
            this._cachePlanos.set(unidade, plano);
            return plano;
        }

        async executarNoModoV8(unidadeEntrada, opcoes = {}) {
            const unidade = (unidadeEntrada && unidadeEntrada.raiz) ? unidadeEntrada : { arquivo: 'script.marca', raiz: unidadeEntrada, slotsLocais: [] };
            if (!unidade || !unidade.raiz) return { ok: false, sucesso: false, modo: 'modo2_hibrido', erro: 'AST inválida.' };

            const tIni = Date.now();
            const planoFn = this.compilarPlanoV8CspSafe(unidade);
            const fonteJs = opcoes.incluirCodigoJs ? this.transpilarParaJsFonte(unidade).codigoJs : '';
            const SigCls = (root && root.JusGovMarcaSignalsReativos) || null;
            const motorReativo = opcoes.motorReativo || (typeof SigCls === 'function' ? new SigCls() : null);
            const escopoCtx = opcoes.variaveisContexto || Object.create(null);
            if (motorReativo) Object.keys(escopoCtx).forEach((k) => { if (!k.startsWith('__')) motorReativo.criar(k, escopoCtx[k]); });

            const ponte = opcoes.ponteWit || this._ponteWit || null;
            const maxGas = Number(opcoes.maxGas || 0);
            let ticks = 0;

            const env = {
                slots: new Array((unidade.slotsLocais || []).length),
                get: (nm) => {
                    if (motorReativo) { const vs = motorReativo.obter(nm, undefined); if (vs !== undefined) return vs; }
                    return escopoCtx[nm];
                },
                set: (nm, val) => {
                    escopoCtx[nm] = val;
                    if (motorReativo) motorReativo.definir(nm, val, 'imperativo_v8');
                },
                reactive: (alvo, deps, fnCalc) => {
                    if (motorReativo) {
                        const v = motorReativo.computado(alvo, deps, fnCalc);
                        escopoCtx[alvo] = v;
                        motorReativo.observar(alvo, (nv) => { escopoCtx[alvo] = nv; });
                        return v;
                    }
                    const vf = fnCalc(); escopoCtx[alvo] = vf; return vf;
                },
                range: (a, b) => {
                    const i0 = Math.trunc(Number(a) || 0), i1 = Math.trunc(Number(b) || 0), s = i0 <= i1 ? 1 : -1, out = [];
                    for (let k = i0; s > 0 ? k <= i1 : k >= i1; k += s) { out.push(k); if (out.length >= 2000) break; }
                    return out;
                },
                tick: () => {
                    ticks++;
                    if (maxGas > 0 && ticks > maxGas) throw Object.assign(new Error(`Cota de Gas excedida no Modo 2 V8 (${maxGas}).`), { codigo: 'V8_GAS_ESGOTADO' });
                },
                call: async (fnNm, args) => {
                    if (ponte && ponte.possui(fnNm)) return await ponte.invocarWit(fnNm, args, { contextoId: opcoes.contextoId || 'v8', capabilities: opcoes.capabilities || null });
                    const fl = fnNm.toLowerCase();
                    if (fl === 'concat' || fl === 'concatenate') return args.map((x) => (x === null || x === undefined ? '' : String(x))).join('');
                    if (fl === 'coalesce') return args.find((x) => x !== null && x !== undefined && String(x).trim() !== '') ?? '';
                    if (fl === 'isblank' || fl === 'isblankorerror') return args[0] === null || args[0] === undefined || String(args[0]).trim() === '';
                    return null;
                }
            };

            try {
                const resRaw = await planoFn(env);
                const resultado = (resRaw && typeof resRaw === 'object' && resRaw.__s === RET_TAG) ? resRaw.valor : resRaw;
                return {
                    ok: true, sucesso: true, modo: 'modo2_hibrido',
                    resultado, passosExecutados: ticks, duracaoMs: Math.max(1, Date.now() - tIni),
                    variaveis: escopoCtx, codigoJsTranspilado: fonteJs,
                    grafoReativo: motorReativo ? motorReativo.exportarGrafoDependencias() : null
                };
            } catch (err) {
                return { ok: false, sucesso: false, modo: 'modo2_hibrido', erro: String((err && err.message) || err), duracaoMs: Math.max(1, Date.now() - tIni), variaveis: escopoCtx, codigoJsTranspilado: fonteJs };
            }
        }
    }

    return JusGovMarcaTranspiladorJs;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "transpilador_ast_js";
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
            origem: "src/mod-automate/compiler/transpilador-ast-js.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
