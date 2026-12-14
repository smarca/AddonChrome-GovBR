/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/ir-ast-normalizada.js
- Hash: f309a8fff555526d6399bfa39bad29c0
- Sign: 7ef282b058e8bedf1774cf7235b9d027d9c03a45f28dae03d7a1f45f2bb5f008
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/ir-ast-normalizada.js
 * - Classe Exportada: JusGovMarcaIrAstNormalizada (self.JusGovMarcaIrAstNormalizada)
 * - Responsabilidade: Construtor, Verificador Estático Pré-Execução e Formatador Estrutural
 *   da IR Tipada / AST Normalizada Poliglota Universal da Linguagem Marca (substitui o antigo
 *   bytecode proprietário preservando 100% do aprendizado: slots locais numéricos O(1),
 *   verificador estático de segurança/tipos/profundidade/WIT, grafo de fórmulas reativas Power Fx,
 *   Source Maps por nó e checksum FNV-1a 64-bit).
 * - Referências: ADR-052, ADR-053, ARQ-83, ROOT-22 (Safe-Delete), ROOT-23, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovMarcaIrAstNormalizada = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const NOS_PERMITIDOS = new Set([
        'Programa', 'Bloco', 'DeclaracaoVar', 'Atribuicao', 'Chamada', 'ArgumentoNomeado',
        'ExpressaoBinaria', 'ExpressaoUnaria', 'AcessoMembro', 'Literal', 'Identificador',
        'Se', 'Switch', 'FazerEnquanto', 'CadeiaFallback', 'BlocoCodigo', 'Enquanto', 'Para',
        'Loop', 'Tentar', 'Retentar', 'Paralelo', 'ComLock', 'ComTimeout', 'Escopo', 'Spawn', 'EventoOn',
        'Retorno', 'FluxoControle', 'InstrucaoDesabilitada',
        'FormulaReativa', 'SinalDecl', 'EfeitoReativo', 'ChamadaWit',
        'DeclaracaoClasse', 'MetodoClasse', 'NovaInstancia', 'ReferenciaThis', 'ReferenciaSuper',
        'DeclaracaoFuncao', 'ExpressaoFuncao', 'ImportacaoModulo', 'ExportacaoModulo', 'ExportacaoPadrao',
        'ParaClassico', 'LiteralArray', 'LiteralObjeto', 'ExpressaoCondicional', 'Esperar', 'TemplateString', 'Espalhamento'
    ]);

    function calcularChecksumTexto64(texto) {
        const s = String(texto || '');
        let h = 0xcbf29ce484222325n;
        const M = 0xffffffffffffffffn;
        for (let i = 0; i < s.length; i++) {
            h = ((h ^ BigInt(s.charCodeAt(i) & 0xffff)) * 0x100000001b3n) & M;
        }
        return h.toString(16).padStart(16, '0');
    }

    function achatarCaminho(no) {
        if (!no || typeof no !== 'object') return '';
        if (no.tipoNo === 'Identificador') return String(no.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
        if (no.tipoNo === 'AcessoMembro') {
            const b = achatarCaminho(no.objeto);
            return no.computado ? `${b}[]` : (b ? `${b}.${no.propriedade}` : String(no.propriedade || ''));
        }
        return '';
    }

    class JusGovMarcaIrAstNormalizada {
        static get NULL_OBJECT() {
            return Object.freeze({
                construirUnidadeNormalizada: (ast) => ({ formato: 'MARCA_IR_NIVEL2_DEV', raiz: ast, slotsLocais: [], formulasReativas: [], contratosWitUsados: [], sourceMap: [], verificacao: { ok: true, erros: [], avisos: [] } }),
                verificarUnidade: () => ({ ok: true, seguro: true, erros: [], avisos: [] }),
                desmontarParaTexto: () => '; IR Tipada / AST Normalizada indisponível.'
            });
        }

        construirUnidadeNormalizada(astEntrada, opcoes = {}) {
            const AdaptEstree = (root && root.JusGovMarcaAdaptadorEstree) || null;
            const astNormalizadaIn = (AdaptEstree && typeof AdaptEstree.ehAstExterna === 'function' && AdaptEstree.ehAstExterna(astEntrada))
                ? AdaptEstree.normalizar(astEntrada)
                : astEntrada;
            const arquivo = String(opcoes.arquivo || (astNormalizadaIn && astNormalizadaIn.metadados && astNormalizadaIn.metadados.arquivo) || 'script.marca');
            const OtimCls = (root && root.JusGovMarcaOtimizador) || null;
            let astBase = astNormalizadaIn;
            let relOtim = { nosAntes: 0, nosDepois: 0, removidos: 0, foldings: 0, propagacoes: 0, ramosDobrados: 0, esperasFundidas: 0, anfElevacoes: 0, ssaVersoesLocais: 0, cseEliminadas: 0, passes: 0 };

            if (typeof OtimCls === 'function' && opcoes.otimizar !== false) {
                const resOt = new OtimCls().otimizarAst(astNormalizadaIn);
                if (resOt && resOt.ast) {
                    astBase = resOt.ast;
                    relOtim = resOt.relatorio || relOtim;
                }
            }

            const slotsLocais = [];
            const mapaTiposLeve = {};
            const mapaSlots = new Map();
            const formulasReativas = [];
            const contratosWitUsados = new Set();
            const sourceMap = [];
            let seqNo = 0;
            const MAPA_CATEGORIA_IR = Object.freeze({
                Programa: 'Block', Bloco: 'Block',
                DeclaracaoVar: 'VarDecl', Atribuicao: 'Assign',
                Literal: 'Literal', Identificador: 'Identifier',
                ExpressaoBinaria: 'BinaryExpr', ExpressaoUnaria: 'UnaryExpr', ArgumentoNomeado: 'NamedArg',
                Se: 'If', Switch: 'Switch',
                Enquanto: 'Loop', FazerEnquanto: 'DoWhileLoop', Para: 'ForOfLoop', Loop: 'BoundedLoop', ParaClassico: 'ForLoop',
                Tentar: 'TryCatchFinally', Retentar: 'RetryBlock', CadeiaFallback: 'FallbackChain',
                Retorno: 'Return', FluxoControle: 'BreakContinue', InstrucaoDesabilitada: 'NoopDisabled',
                Chamada: 'Call', ChamadaWit: 'WitCall', BlocoCodigo: 'CodeBlock',
                AcessoMembro: 'MemberAccess', NovaInstancia: 'NewInstance',
                DeclaracaoClasse: 'ClassDecl', MetodoClasse: 'MethodDecl', ReferenciaThis: 'ThisRef', ReferenciaSuper: 'SuperRef',
                DeclaracaoFuncao: 'FuncDecl', ExpressaoFuncao: 'FuncExpr',
                ImportacaoModulo: 'Import', ExportacaoModulo: 'Export', ExportacaoPadrao: 'ExportDefault',
                LiteralArray: 'ArrayExpr', LiteralObjeto: 'ObjectExpr',
                ExpressaoCondicional: 'Ternary', Esperar: 'Await', TemplateString: 'Template', Espalhamento: 'Spread',
                FormulaReativa: 'ReactiveFormula', SinalDecl: 'SignalDecl', EfeitoReativo: 'ReactiveEffect',
                ComTimeout: 'Timeout', ComLock: 'Lock', Paralelo: 'Parallel', Escopo: 'Scope', Spawn: 'Spawn', EventoOn: 'EventListener'
            });
            const resumoSemanticoIr = {};
            let nosPurosCandidatos = 0;
            const FUNCOES_PURAS_SYNC = new Set(['isblank', 'isblankorerror', 'concat', 'concatenate', 'coalesce', 'str.trim', 'str.upper', 'str.lower', 'str.len', 'str.split', 'tonumber', 'tostring', 'math.abs', 'math.min', 'math.max', 'math.round', 'math.int']);
            const calcularPurezaSincrona = (no) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return true;
                const t = no.tipoNo;
                if (['Literal', 'Identificador', 'InstrucaoDesabilitada', 'ReferenciaThis', 'ReferenciaSuper'].includes(t)) return true;
                if (['Paralelo', 'ComLock', 'ComTimeout', 'Retentar', 'EventoOn', 'Spawn', 'BlocoCodigo', 'ChamadaWit', 'CadeiaFallback', 'Esperar', 'ImportacaoModulo', 'EfeitoReativo'].includes(t)) return false;
                if (t === 'ArgumentoNomeado') return calcularPurezaSincrona(no.valor);
                if (t === 'Espalhamento') return calcularPurezaSincrona(no.argumento);
                if (t === 'Switch') return calcularPurezaSincrona(no.discriminante) && (no.casos || []).every((cs) => (!cs.teste || calcularPurezaSincrona(cs.teste)) && (cs.corpo || []).every(calcularPurezaSincrona));
                if (t === 'Loop' || t === 'Escopo') return calcularPurezaSincrona(no.corpo);
                if (t === 'Tentar') return calcularPurezaSincrona(no.blocoTry) && (!no.blocoCatch || calcularPurezaSincrona(no.blocoCatch)) && (!no.blocoFinally || calcularPurezaSincrona(no.blocoFinally));
                if (t === 'SinalDecl') return !no.valorInicial || calcularPurezaSincrona(no.valorInicial);
                if (t === 'NovaInstancia') return (no.argumentos || []).every(calcularPurezaSincrona);
                if (t === 'DeclaracaoClasse') return (no.metodos || []).every(calcularPurezaSincrona);
                if (t === 'MetodoClasse' || t === 'DeclaracaoFuncao' || t === 'ExpressaoFuncao') return !no.assincrono && calcularPurezaSincrona(no.corpo);
                if (t === 'ExportacaoModulo' || t === 'ExportacaoPadrao') return !no.declaracao || calcularPurezaSincrona(no.declaracao);
                if (t === 'Chamada') {
                    const fn = achatarCaminho(no.chamado).toLowerCase();
                    if (!FUNCOES_PURAS_SYNC.has(fn)) return false;
                    return (no.argumentos || []).every((a) => calcularPurezaSincrona(a && a.tipoNo === 'ArgumentoNomeado' ? a.valor : a));
                }
                if (t === 'ExpressaoUnaria') return calcularPurezaSincrona(no.argumento);
                if (t === 'ExpressaoBinaria') {
                    if (no.operador === '->') return false;
                    if (no.operador === '|>' || no.operador === '|') {
                        const Pe = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || null;
                        const fnP = (no.direita && (no.direita.nome || (no.direita.chamado && no.direita.chamado.nome))) || '';
                        if (Pe && fnP && typeof Pe.obterContratoDominio === 'function') {
                            const cP = Pe.obterContratoDominio(fnP);
                            if (cP && (cP.contratoTipo === 'Element' || (cP.dominioInfo && cP.dominioInfo.ehDomOuEfeito))) return false;
                        }
                        return calcularPurezaSincrona(no.esquerda);
                    }
                    return calcularPurezaSincrona(no.esquerda) && calcularPurezaSincrona(no.direita);
                }
                if (t === 'AcessoMembro') return calcularPurezaSincrona(no.objeto) && (!no.computado || calcularPurezaSincrona(no.propriedade));
                if (t === 'DeclaracaoVar') return !no.inicializador || calcularPurezaSincrona(no.inicializador);
                if (t === 'Atribuicao') return calcularPurezaSincrona(no.valor);
                if (t === 'FormulaReativa') return calcularPurezaSincrona(no.expressao);
                if (t === 'Retorno') return !no.valor || calcularPurezaSincrona(no.valor);
                if (t === 'FluxoControle') return no.comando === 'break' || no.comando === 'continue';
                if (t === 'Se') return calcularPurezaSincrona(no.condicao) && calcularPurezaSincrona(no.consequente) && (!no.alternativo || calcularPurezaSincrona(no.alternativo));
                if (t === 'Enquanto' || t === 'FazerEnquanto') return calcularPurezaSincrona(no.condicao) && calcularPurezaSincrona(no.corpo);
                if (t === 'Para') return calcularPurezaSincrona(no.iteravel) && calcularPurezaSincrona(no.corpo);
                if (t === 'ParaClassico') return (!no.inicializador || calcularPurezaSincrona(no.inicializador)) && (!no.condicao || calcularPurezaSincrona(no.condicao)) && (!no.atualizacao || calcularPurezaSincrona(no.atualizacao)) && calcularPurezaSincrona(no.corpo);
                if (t === 'ExpressaoCondicional') return calcularPurezaSincrona(no.condicao) && calcularPurezaSincrona(no.consequente) && calcularPurezaSincrona(no.alternativo);
                if (t === 'LiteralArray') return (no.elementos || []).every((e) => e && e.tipoNo !== 'Espalhamento' && calcularPurezaSincrona(e));
                if (t === 'LiteralObjeto') return (no.propriedades || []).every((p) => p && !p.espalhamento && (!p.computado || calcularPurezaSincrona(p.chaveExpr)) && calcularPurezaSincrona(p.valor));
                if (t === 'TemplateString') return (no.expressoes || []).every((e) => calcularPurezaSincrona(e));
                if (t === 'Programa' || t === 'Bloco') return (no.corpo || []).every((st) => calcularPurezaSincrona(st));
                return false;
            };

            const ehLocalSlot = (nm) => {
                const s = String(nm || '').trim().replace(/^(?:\$\$_?|\$_?|&_)/, '');
                return Boolean(s && (s.startsWith('_') || /^local\./i.test(s)));
            };
            const alocarSlot = (nm) => {
                const s = String(nm || '').trim().replace(/^\$|^local\./i, '');
                const kl = s.toLowerCase();
                if (mapaSlots.has(kl)) return mapaSlots.get(kl);
                const idx = slotsLocais.length;
                slotsLocais.push(s);
                mapaSlots.set(kl, idx);
                return idx;
            };

            const enriquecer = (no, prof = 0) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                const clone = Object.assign({}, no);
                const noId = ++seqNo;
                clone.noId = noId;
                clone.profundidade = prof;
                clone.categoriaIr = MAPA_CATEGORIA_IR[clone.tipoNo] || clone.tipoNo;
                resumoSemanticoIr[clone.categoriaIr] = (resumoSemanticoIr[clone.categoriaIr] || 0) + 1;
                clone.especializacao = clone.especializacao || 'GENERICO';
                sourceMap.push({
                    noId,
                    tipoNo: clone.tipoNo,
                    arquivo,
                    linha: (clone.loc && clone.loc.linha) || 0,
                    coluna: (clone.loc && clone.loc.coluna) || 0
                });

                if (clone.tipoNo === 'Identificador') {
                    const nm = String(clone.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    if (ehLocalSlot(nm)) clone.slotLocal = alocarSlot(nm);
                } else if (clone.tipoNo === 'DeclaracaoVar') {
                    const nm = String(clone.nome || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    if (nm) {
                        if (!clone.escopoLexico) clone.slotLocal = alocarSlot(nm);
                        mapaTiposLeve[nm] = clone.tipoDado || 'auto';
                    }
                } else if (clone.tipoNo === 'Atribuicao') {
                    const cam = achatarCaminho(clone.alvo);
                    if (ehLocalSlot(cam)) clone.slotLocal = alocarSlot(cam);
                } else if (clone.tipoNo === 'FormulaReativa') {
                    formulasReativas.push({
                        noId,
                        alvo: clone.alvo,
                        dependencias: Array.isArray(clone.dependencias) ? clone.dependencias.slice() : [],
                        linha: (clone.loc && clone.loc.linha) || 0
                    });
                } else if (clone.tipoNo === 'Chamada') {
                    const fn = achatarCaminho(clone.chamado);
                    if (/^(?:web|tab|dom|sync|global|dialog|clipboard|waitFor)/i.test(fn)) {
                        contratosWitUsados.add(fn);
                    }
                } else if (clone.tipoNo === 'ChamadaWit') {
                    contratosWitUsados.add(`${clone.iface}.${clone.metodo}`);
                } else if (clone.tipoNo === 'Para' && clone.variavel) {
                    const nmP = String(clone.variavel).replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    if (nmP) clone.slotLocal = alocarSlot(nmP);
                } else if (clone.tipoNo === 'Tentar' && clone.varCatch) {
                    const nmTc = String(clone.varCatch).replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    if (nmTc) { clone.slotLocal = alocarSlot(nmTc); mapaTiposLeve[nmTc] = 'error'; }
                } else if (clone.tipoNo === 'Retentar' && clone.varErro) {
                    const nmRe = String(clone.varErro).replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    if (nmRe) { clone.slotLocal = alocarSlot(nmRe); mapaTiposLeve[nmRe] = 'error'; }
                } else if (clone.tipoNo === 'SinalDecl' && clone.nome) {
                    const nmSg = String(clone.nome).replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    if (nmSg) { clone.slotLocal = alocarSlot(nmSg); mapaTiposLeve[nmSg] = 'signal'; }
                } else if (clone.tipoNo === 'DeclaracaoClasse' && clone.nome) {
                    mapaTiposLeve[clone.nome] = 'record';
                } else if (clone.tipoNo === 'DeclaracaoFuncao' && clone.nome) {
                    mapaTiposLeve[clone.nome] = 'any';
                }

                Object.keys(clone).forEach((k) => {
                    if (k === 'loc' || k === 'tipoNo' || k === 'noId' || k === 'profundidade' || k === 'especializacao' || k === 'slotLocal' || k === 'categoriaIr') return;
                    const v = clone[k];
                    if (Array.isArray(v)) {
                        clone[k] = v.map((it) => {
                            if (it && typeof it === 'object' && it.tipoNo) return enriquecer(it, prof + 1);
                            if (it && typeof it === 'object' && Array.isArray(it.corpo)) {
                                return Object.assign({}, it, {
                                    teste: it.teste && it.teste.tipoNo ? enriquecer(it.teste, prof + 1) : it.teste,
                                    corpo: it.corpo.map((c2) => (c2 && c2.tipoNo ? enriquecer(c2, prof + 1) : c2))
                                });
                            }
                            if (it && typeof it === 'object' && !it.tipoNo && (it.valor || it.chaveExpr || it.argumento)) {
                                return Object.assign({}, it, {
                                    chaveExpr: it.chaveExpr && it.chaveExpr.tipoNo ? enriquecer(it.chaveExpr, prof + 1) : it.chaveExpr,
                                    valor: it.valor && it.valor.tipoNo ? enriquecer(it.valor, prof + 1) : it.valor,
                                    argumento: it.argumento && it.argumento.tipoNo ? enriquecer(it.argumento, prof + 1) : it.argumento
                                });
                            }
                            return it;
                        });
                    } else if (v && typeof v === 'object' && v.tipoNo) {
                        clone[k] = enriquecer(v, prof + 1);
                    }
                });
                /* ADR-055: Análise estática de pureza síncrona (`isPureSync`) para promoção automática no Modo 2 Híbrido (Tiered Execution CWS-Safe) */
                clone.isPureSync = calcularPurezaSincrona(clone);
                if (clone.isPureSync && ['Enquanto', 'FazerEnquanto', 'Para', 'ParaClassico', 'Bloco', 'FormulaReativa'].includes(clone.tipoNo)) {
                    nosPurosCandidatos++;
                }
                return clone;
            };

            const raizNorm = enriquecer(astBase, 0);
            const listaWit = Array.from(contratosWitUsados);
            const checksum = calcularChecksumTexto64(JSON.stringify({ arquivo, totalNos: seqNo, slotsLocais, listaWit, formulasReativas }));

            const unidade = {
                formato: 'MARCA_IR_NIVEL2_DEV',
                arquivo,
                geradoEm: Date.now(),
                checksum,
                totalNos: seqNo,
                nivelArquitetura: 'Nivel_1_AST_Normalizada + Nivel_2_IR_Tipada_Simplificada',
                tiposLeves: mapaTiposLeve,
                resumoSemanticoIr,
                nosPurosCandidatos,
                slotsLocais,
                formulasReativas,
                contratosWitUsados: listaWit,
                otimizacao: relOtim,
                sourceMap,
                raiz: raizNorm
            };
            unidade.verificacao = this.verificarUnidade(unidade, opcoes);
            return unidade;
        }

        verificarUnidade(unidade, opcoes = {}) {
            const erros = [];
            const avisos = [];
            const maxProf = Number(opcoes.maxProfundidade || 64);
            const maxNos = Number(opcoes.maxNos || 25000);
            if (!unidade || !unidade.raiz) {
                return { ok: false, seguro: false, erros: [{ codigo: 'VER_AST_NULA', linha: 1, mensagem: 'IR/AST Normalizada nula ou malformada.' }], avisos, profundidadeMaxima: 0, totalNos: 0, totalSlotsLocais: 0, totalFormulasReativas: 0, totalContratosWit: 0 };
            }

            let profMax = 0;
            let qtdNos = 0;
            const visitar = (no) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return;
                qtdNos++;
                const linha = (no.loc && no.loc.linha) || 0;
                if (!NOS_PERMITIDOS.has(no.tipoNo)) {
                    erros.push({ codigo: 'VER_NO_PROIBIDO', linha, mensagem: `Tipo de nó AST não autorizado "${no.tipoNo}" bloqueado pelo Verificador.` });
                    return;
                }
                if (typeof no.profundidade === 'number') {
                    if (no.profundidade > profMax) profMax = no.profundidade;
                    if (no.profundidade > maxProf) {
                        erros.push({ codigo: 'VER_PROFUNDIDADE_EXCEDIDA', linha, mensagem: `Profundidade de aninhamento excedeu limite seguro (${maxProf}).` });
                    }
                }
                if (no.tipoNo === 'BlocoCodigo' && /\beval\s*\(|\bnew\s+Function\s*\(/.test(String(no.codigo || ''))) {
                    erros.push({ codigo: 'VER_CSP_PROIBIDO', linha, mensagem: 'BlocoCodigo contém eval/new Function bloqueado pela política CSP MV3.' });
                }
                if (no.tipoNo === 'ComTimeout' && no.ms && no.ms.tipoNo === 'Literal' && Number(no.ms.valor) < 0) {
                    erros.push({ codigo: 'VER_TIMEOUT_NEGATIVO', linha, mensagem: `ComTimeout negativo (${no.ms.valor}ms) rejeitado pelo Verificador.` });
                }
                if (no.tipoNo === 'Chamada') {
                    const fn = achatarCaminho(no.chamado).toLowerCase();
                    if (fn === 'eval' || fn === 'function' || fn === 'fx') {
                        erros.push({ codigo: 'VER_CHAMADA_PROIBIDA', linha, mensagem: `Chamada insegura ou descontinuada "${fn}()" bloqueada pela política CSP MV3.` });
                    }
                }
                if (typeof no.slotLocal === 'number' && (no.slotLocal < 0 || no.slotLocal >= (unidade.slotsLocais || []).length)) {
                    erros.push({ codigo: 'VER_SLOT_INVALIDO', linha, mensagem: `Slot local #${no.slotLocal} fora dos limites da tabela de slots.` });
                }
                Object.keys(no).forEach((k) => {
                    if (k === 'loc' || k === 'tipoNo') return;
                    const v = no[k];
                    if (Array.isArray(v)) {
                        v.forEach((it) => {
                            if (it && typeof it === 'object' && it.tipoNo) visitar(it); else if (it && typeof it === 'object') { if (it.valor && it.valor.tipoNo) visitar(it.valor); if (it.chaveExpr && it.chaveExpr.tipoNo) visitar(it.chaveExpr); if (it.argumento && it.argumento.tipoNo) visitar(it.argumento); }
                            else if (it && typeof it === 'object' && Array.isArray(it.corpo)) {
                                if (it.teste && it.teste.tipoNo) visitar(it.teste);
                                it.corpo.forEach((c2) => visitar(c2));
                            }
                        });
                    } else if (v && typeof v === 'object' && v.tipoNo) visitar(v);
                });
            };
            visitar(unidade.raiz);

            if (qtdNos > maxNos) {
                erros.push({ codigo: 'VER_LIMITE_NOS', linha: 1, mensagem: `Unidade excedeu teto de nós permitidos (${qtdNos} > ${maxNos}).` });
            }

            return {
                ok: erros.length === 0,
                seguro: erros.length === 0,
                erros,
                avisos,
                profundidadeMaxima: profMax,
                totalNos: qtdNos,
                totalSlotsLocais: (unidade.slotsLocais || []).length,
                totalFormulasReativas: (unidade.formulasReativas || []).length,
                totalContratosWit: (unidade.contratosWitUsados || []).length
            };
        }

        desmontarParaTexto(unidade) {
            if (!unidade || !unidade.raiz) return '; IR Tipada / AST Normalizada vazia.';
            const ot = unidade.otimizacao || {};
            const linhas = [
                `; IR Tipada / AST Normalizada Poliglota (${unidade.formato || 'MARCA_IR_NIVEL2_DEV'}) — ${unidade.arquivo || 'script.marca'}`,
                `; Nós: ${unidade.totalNos || 0} | Slots Locais O(1): ${(unidade.slotsLocais || []).length} | Fórmulas Reativas (Fx): ${(unidade.formulasReativas || []).length} | Contratos WIT: ${(unidade.contratosWitUsados || []).length} | Otimizações AOT: -${ot.removidos || 0} nós (${ot.foldings || 0} fold, ${ot.propagacoes || 0} prop, ${ot.ramosDobrados || 0} branch, ${ot.anfElevacoes || 0} ANF, ${ot.cseEliminadas || 0} CSE/SSA-local)`,
                `; Checksum FNV-1a 64-bit: ${unidade.checksum || '-'}`,
                ''
            ];
            const fmtNo = (no, niv = 0) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return;
                const pad = '  '.repeat(niv);
                const loc = (no.loc && no.loc.linha) ? ` ; L${no.loc.linha}` : '';
                const slot = (typeof no.slotLocal === 'number') ? ` [slot#${no.slotLocal}]` : '';
                const esp = (no.especializacao && no.especializacao !== 'GENERICO') ? ` <${no.especializacao}>` : '';
                let det = '';
                if (no.tipoNo === 'Literal') det = ` ${JSON.stringify(no.valor)} (${no.tipoLiteral || typeof no.valor})`;
                else if (no.tipoNo === 'Identificador') det = ` ${no.nome}`;
                else if (no.tipoNo === 'Atribuicao') det = ` ${achatarCaminho(no.alvo)} ${no.operador}`;
                else if (no.tipoNo === 'FormulaReativa') det = ` $${no.alvo} := [deps: ${(no.dependencias || []).join(', ') || 'nenhuma'}]`;
                else if (no.tipoNo === 'Chamada') det = ` ${achatarCaminho(no.chamado)}(${(no.argumentos || []).length} args)`;
                else if (no.tipoNo === 'ExpressaoBinaria') det = ` (${no.operador})`;
                else if (no.tipoNo === 'FluxoControle') det = ` ${no.comando}`;
                linhas.push(`${pad}#${String(no.noId || 0).padStart(3, '0')} ${no.tipoNo}${det}${slot}${esp}${loc}`);
                if (linhas.length > 350) return;
                Object.keys(no).forEach((k) => {
                    if (['loc', 'tipoNo', 'noId', 'profundidade', 'especializacao', 'slotLocal', 'metadados'].includes(k)) return;
                    const v = no[k];
                    if (Array.isArray(v)) {
                        v.forEach((it) => {
                            if (it && typeof it === 'object' && it.tipoNo) fmtNo(it, niv + 1);
                            else if (it && typeof it === 'object' && Array.isArray(it.corpo)) {
                                linhas.push(`${pad}  case ${it.tipo === 'default' ? 'default' : (it.operador || '==')}:`);
                                it.corpo.forEach((c2) => fmtNo(c2, niv + 2));
                            }
                        });
                    } else if (v && typeof v === 'object' && v.tipoNo) fmtNo(v, niv + 1);
                });
            };
            fmtNo(unidade.raiz, 0);
            return linhas.join('\n');
        }
    }

    return JusGovMarcaIrAstNormalizada;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "ir_ast_normalizada";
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
            origem: "src/mod-automate/compiler/ir-ast-normalizada.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
