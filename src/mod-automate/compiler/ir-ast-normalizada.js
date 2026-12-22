/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/ir-ast-normalizada.js
- Hash: 76da055579e7885c0d45afe06aca23ff
- Sign: 90bcb366f5083e341e799e30b434b85ae12ea35df55cec98286b71c276651e1d
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/ir-ast-normalizada.js
 * - Classe Exportada: JusGovMarcaIrAstNormalizada (self.JusGovMarcaIrAstNormalizada)
 * - Responsabilidade: Construtor, Verificador Estático Pré-Execução e Formatador Estrutural
 *   da IR Tipada / AST Normalizada da Linguagem Marca (slots locais O(1), pureza síncrona ROOT-40,
 *   rastreio de contratos WIT incluindo ui, db, prefs, date, calendar e table, Source Maps e checksum FNV-1a 64-bit).
 * - Referências: ADR-052, ADR-198, ADR-205, ROOT-22, ROOT-40, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovMarcaIrAstNormalizada = factory(root); }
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

    const FUNCOES_PURAS_SYNC = new Set([
        'text.concat', 'text.contains', 'text.startswith', 'text.endswith', 'text.trim', 'text.upper', 'text.lower',
        'text.len', 'text.split', 'text.join', 'text.replace', 'text.left', 'text.right', 'text.slice', 'text.indexof',
        'type.isblank', 'type.isblankorerror', 'type.isempty', 'type.tonumber', 'type.toint', 'type.tostring', 'type.toboolean',
        'logic.coalesce', 'logic.all', 'logic.any', 'logic.none', 'logic.xor', 'logic.between', 'logic.in',
        'list.slice', 'list.merge', 'list.compact', 'list.unique', 'list.flatten', 'list.zip', 'obj.has',
        'math.add', 'math.sum', 'math.sub', 'math.mul', 'math.div', 'math.mod', 'math.avg', 'math.abs', 'math.min', 'math.max', 'math.round', 'math.floor', 'math.ceil', 'math.trunc', 'math.int', 'math.clamp',
        'regex.parse', 'regex.test', 'regex.replace', 'date.today', 'date.parse', 'date.diff', 'date.compare', 'date.plaindate', 'date.plainadddays', 'date.plaindiffdays', 'date.isbusinessday', 'date.isholiday'
    ]);

    function calcularChecksumTexto64(texto) {
        const s = String(texto || ''); let h = 0xcbf29ce484222325n; const M = 0xffffffffffffffffn;
        for (let i = 0; i < s.length; i++) h = ((h ^ BigInt(s.charCodeAt(i) & 0xffff)) * 0x100000001b3n) & M;
        return h.toString(16).padStart(16, '0');
    }

    function achatarCaminho(no) {
        if (!no || typeof no !== 'object') return '';
        if (no.tipoNo === 'Identificador') return String(no.nome || '').replace(/^(?:\$\$__?|\$__?|&_)/, '');
        if (no.tipoNo === 'AcessoMembro') { const b = achatarCaminho(no.objeto); return no.computado ? `${b}[]` : (b ? `${b}.${no.propriedade}` : String(no.propriedade || '')); }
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
            const astNormalizadaIn = (AdaptEstree && typeof AdaptEstree.ehAstExterna === 'function' && AdaptEstree.ehAstExterna(astEntrada)) ? AdaptEstree.normalizar(astEntrada) : astEntrada;
            const arquivo = String(opcoes.arquivo || (astNormalizadaIn && astNormalizadaIn.metadados && astNormalizadaIn.metadados.arquivo) || 'script.marca');
            const OtimCls = (root && root.JusGovMarcaOtimizador) || null;
            let astBase = astNormalizadaIn;
            let relOtim = { nosAntes: 0, nosDepois: 0, removidos: 0, foldings: 0, propagacoes: 0, ramosDobrados: 0, esperasFundidas: 0, anfElevacoes: 0, ssaVersoesLocais: 0, cseEliminadas: 0, passes: 0 };
            if (typeof OtimCls === 'function' && opcoes.otimizar !== false) {
                const resOt = new OtimCls().otimizarAst(astNormalizadaIn);
                if (resOt && resOt.ast) { astBase = resOt.ast; relOtim = resOt.relatorio || relOtim; }
            }

            const slotsLocais = [], mapaTiposLeve = {}, mapaSlots = new Map(), formulasReativas = [], contratosWitUsados = new Set(), sourceMap = [], resumoSemanticoIr = {};
            let seqNo = 0, nosPurosCandidatos = 0;

            const calcularPurezaSincrona = (no) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return true;
                const t = no.tipoNo;
                if (['Literal', 'Identificador', 'InstrucaoDesabilitada', 'ReferenciaThis', 'ReferenciaSuper'].includes(t)) return true;
                if (['Paralelo', 'ComLock', 'ComTimeout', 'Retentar', 'EventoOn', 'Spawn', 'BlocoCodigo', 'ChamadaWit', 'CadeiaFallback', 'Esperar', 'ImportacaoModulo', 'EfeitoReativo'].includes(t)) return false;
                if (t === 'Chamada') {
                    const fn = achatarCaminho(no.chamado).toLowerCase();
                    if (!FUNCOES_PURAS_SYNC.has(fn)) return false;
                    return (no.argumentos || []).every((a) => calcularPurezaSincrona(a && a.tipoNo === 'ArgumentoNomeado' ? a.valor : a));
                }
                if (t === 'ExpressaoUnaria') return no.operador !== '++' && no.operador !== '--' && calcularPurezaSincrona(no.argumento);
                if (t === 'ExpressaoBinaria') return no.operador !== '->' && calcularPurezaSincrona(no.esquerda) && calcularPurezaSincrona(no.direita) && (!no.passo || calcularPurezaSincrona(no.passo));
                if (t === 'ExpressaoCondicional') return calcularPurezaSincrona(no.condicao) && calcularPurezaSincrona(no.consequente) && calcularPurezaSincrona(no.alternativo);
                if (t === 'TemplateString') return (no.expressoes || []).every(calcularPurezaSincrona);
                if (t === 'Espalhamento') return calcularPurezaSincrona(no.argumento);
                if (t === 'LiteralArray') {
                    if (no.comprehension) return calcularPurezaSincrona(no.comprehension.iteravel) && (!no.comprehension.filtro || calcularPurezaSincrona(no.comprehension.filtro)) && calcularPurezaSincrona(no.comprehension.expr);
                    return (no.elementos || []).every(calcularPurezaSincrona);
                }
                if (t === 'LiteralObjeto') {
                    if (no.comprehension) return calcularPurezaSincrona(no.comprehension.iteravel) && (!no.comprehension.filtro || calcularPurezaSincrona(no.comprehension.filtro)) && calcularPurezaSincrona(no.comprehension.chaveExpr) && calcularPurezaSincrona(no.comprehension.valor);
                    return (no.propriedades || []).every((pr) => pr && (pr.espalhamento ? calcularPurezaSincrona(pr.argumento) : ((!pr.chaveExpr || calcularPurezaSincrona(pr.chaveExpr)) && calcularPurezaSincrona(pr.valor))));
                }
                if (t === 'AcessoMembro') return calcularPurezaSincrona(no.objeto) && (!no.computado || calcularPurezaSincrona(no.propriedade));
                if (t === 'DeclaracaoVar') return !no.inicializador || calcularPurezaSincrona(no.inicializador);
                if (t === 'Atribuicao') return calcularPurezaSincrona(no.valor);
                if (t === 'Retorno') return !no.valor || calcularPurezaSincrona(no.valor);
                if (t === 'FluxoControle') return !['defer', 'unset', 'delete', 'stop', 'exit'].includes(String(no.comando || '').toLowerCase());
                if (t === 'Se') return calcularPurezaSincrona(no.condicao) && calcularPurezaSincrona(no.consequente) && (!no.alternativo || calcularPurezaSincrona(no.alternativo));
                if (t === 'Switch' && no.ehExpressao) return calcularPurezaSincrona(no.discriminante) && (no.casos || []).every((cs) => (!cs.teste || calcularPurezaSincrona(cs.teste)) && (!cs.guarda || calcularPurezaSincrona(cs.guarda)) && (cs.corpo || []).every(calcularPurezaSincrona));
                if (t === 'Programa' || t === 'Bloco') return (no.corpo || []).every(calcularPurezaSincrona);
                return false;
            };

            const ehLocalSlot = (nm) => { const s = String(nm || '').trim().replace(/^(?:\$\$__?|\$__?|&_)/, ''); return Boolean(s && (s.startsWith('_') || /^local\./i.test(s))); };
            const alocarSlot = (nm) => {
                const s = String(nm || '').trim().replace(/^(?:\$\$__?|\$__?|&_)|^local\./i, ''), kl = s.toLowerCase();
                if (mapaSlots.has(kl)) return mapaSlots.get(kl);
                const idx = slotsLocais.length; slotsLocais.push(s); mapaSlots.set(kl, idx); return idx;
            };

            const enriquecer = (no, prof = 0) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return no;
                const clone = Object.assign({}, no), noId = ++seqNo;
                clone.noId = noId; clone.profundidade = prof; clone.especializacao = clone.especializacao || 'GENERICO';
                resumoSemanticoIr[clone.tipoNo] = (resumoSemanticoIr[clone.tipoNo] || 0) + 1;
                if (clone.tipoNo === 'Enquanto' || clone.tipoNo === 'FazerEnquanto' || clone.tipoNo === 'Para' || clone.tipoNo === 'ParaClassico') resumoSemanticoIr.Loop = (resumoSemanticoIr.Loop || 0) + 1;
                else if (clone.tipoNo === 'SinalDecl') resumoSemanticoIr.SignalDecl = (resumoSemanticoIr.SignalDecl || 0) + 1;
                sourceMap.push({ noId, tipoNo: clone.tipoNo, arquivo, linha: (clone.loc && clone.loc.linha) || 0, coluna: (clone.loc && clone.loc.coluna) || 0 });

                if (clone.tipoNo === 'Identificador') { const nm = String(clone.nome || '').replace(/^(?:\$\$__?|\$__?|&_)/, ''); if (ehLocalSlot(nm)) clone.slotLocal = alocarSlot(nm); }
                else if (clone.tipoNo === 'DeclaracaoVar') { const nm = String(clone.nome || '').replace(/^(?:\$\$__?|\$__?|&_)/, ''); if (nm) { if (!clone.escopoLexico) clone.slotLocal = alocarSlot(nm); mapaTiposLeve[nm] = clone.tipoDado || 'auto'; } }
                else if (clone.tipoNo === 'Atribuicao') { const cam = achatarCaminho(clone.alvo); if (ehLocalSlot(cam)) clone.slotLocal = alocarSlot(cam); }
                else if (clone.tipoNo === 'FormulaReativa') formulasReativas.push({ noId, alvo: clone.alvo, dependencias: Array.isArray(clone.dependencias) ? clone.dependencias.slice() : [], linha: (clone.loc && clone.loc.linha) || 0 });
                else if (clone.tipoNo === 'Chamada') {
                    const fn = achatarCaminho(clone.chamado);
                    if (/^(?:web|tab|dom|sync|global|dialog|clipboard|ui|db|prefs|http|lock|fsm|signal|flow|date|calendar|table|##_)/i.test(fn)) contratosWitUsados.add(fn);
                } else if (clone.tipoNo === 'ChamadaWit') contratosWitUsados.add(`${clone.iface}.${clone.metodo}`);

                const alocarPadraoSlots = (pd) => {
                    if (!pd || typeof pd !== 'object') return;
                    if (pd.kind === 'id' && pd.name && ehLocalSlot(pd.name)) alocarSlot(pd.name);
                    else if (pd.kind === 'rest' && pd.name && ehLocalSlot(pd.name)) alocarSlot(pd.name);
                    else if (pd.kind === 'default') alocarPadraoSlots(pd.left);
                    else if (pd.kind === 'array') (pd.elements || []).forEach(alocarPadraoSlots);
                    else if (pd.kind === 'object') (pd.properties || []).forEach((pr) => { if (pr) { if (pr.rest && pr.name && ehLocalSlot(pr.name)) alocarSlot(pr.name); else alocarPadraoSlots(pr.target); } });
                };
                if (clone.padrao) alocarPadraoSlots(clone.padrao);
                if (clone.padraoCatch) alocarPadraoSlots(clone.padraoCatch);
                if (clone.padraoErro) alocarPadraoSlots(clone.padraoErro);
                Object.keys(clone).forEach((k) => {
                    if (['loc', 'tipoNo', 'noId', 'profundidade', 'especializacao', 'slotLocal'].includes(k)) return;
                    const v = clone[k];
                    if (k === 'comprehension' && v && typeof v === 'object') {
                        if (v.padrao) alocarPadraoSlots(v.padrao);
                        clone[k] = Object.assign({}, v, {
                            iteravel: v.iteravel && v.iteravel.tipoNo ? enriquecer(v.iteravel, prof + 1) : v.iteravel,
                            filtro: v.filtro && v.filtro.tipoNo ? enriquecer(v.filtro, prof + 1) : v.filtro,
                            expr: v.expr && v.expr.tipoNo ? enriquecer(v.expr, prof + 1) : v.expr,
                            chaveExpr: v.chaveExpr && v.chaveExpr.tipoNo ? enriquecer(v.chaveExpr, prof + 1) : v.chaveExpr,
                            valor: v.valor && v.valor.tipoNo ? enriquecer(v.valor, prof + 1) : v.valor
                        });
                    } else if (Array.isArray(v)) {
                        clone[k] = v.map((it) => {
                            if (it && typeof it === 'object' && it.tipoNo) return enriquecer(it, prof + 1);
                            if (it && typeof it === 'object' && Array.isArray(it.corpo)) {
                                return Object.assign({}, it, {
                                    teste: it.teste && it.teste.tipoNo ? enriquecer(it.teste, prof + 1) : it.teste,
                                    testes: Array.isArray(it.testes) ? it.testes.map((t2) => (t2 && t2.tipoNo ? enriquecer(t2, prof + 1) : t2)) : it.testes,
                                    guarda: it.guarda && it.guarda.tipoNo ? enriquecer(it.guarda, prof + 1) : it.guarda,
                                    corpo: it.corpo.map((c2) => (c2 && c2.tipoNo ? enriquecer(c2, prof + 1) : c2))
                                });
                            }
                            if (k === 'propriedades' && it && typeof it === 'object') {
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
                clone.isPureSync = calcularPurezaSincrona(clone);
                if (clone.isPureSync && ['Enquanto', 'FazerEnquanto', 'Para', 'Bloco', 'FormulaReativa'].includes(clone.tipoNo)) nosPurosCandidatos++;
                return clone;
            };

            const raizNorm = enriquecer(astBase, 0), listaWit = Array.from(contratosWitUsados);
            const checksum = calcularChecksumTexto64(JSON.stringify({ arquivo, totalNos: seqNo, slotsLocais, listaWit, formulasReativas }));
            const unidade = { formato: 'MARCA_IR_NIVEL2_DEV', arquivo, geradoEm: Date.now(), checksum, totalNos: seqNo, nivelArquitetura: 'Nivel_1_AST_Normalizada + Nivel_2_IR_Tipada', tiposLeves: mapaTiposLeve, resumoSemanticoIr, nosPurosCandidatos, slotsLocais, formulasReativas, contratosWitUsados: listaWit, otimizacao: relOtim, sourceMap, raiz: raizNorm };
            unidade.verificacao = this.verificarUnidade(unidade, opcoes);
            return unidade;
        }

        verificarUnidade(unidade, opcoes = {}) {
            const erros = [], avisos = [], maxProf = Number(opcoes.maxProfundidade || 64), maxNos = Number(opcoes.maxNos || 25000);
            if (!unidade || !unidade.raiz) return { ok: false, seguro: false, erros: [{ codigo: 'VER_AST_NULA', linha: 1, mensagem: 'IR/AST Normalizada nula.' }], avisos, profundidadeMaxima: 0, totalNos: 0, totalSlotsLocais: 0, totalFormulasReativas: 0, totalContratosWit: 0 };
            let profMax = 0, qtdNos = 0;
            const visitar = (no) => {
                if (!no || typeof no !== 'object' || !no.tipoNo) return;
                qtdNos++; const linha = (no.loc && no.loc.linha) || 0;
                if (!NOS_PERMITIDOS.has(no.tipoNo)) { erros.push({ codigo: 'VER_NO_PROIBIDO', linha, mensagem: `Nó AST não autorizado "${no.tipoNo}".` }); return; }
                if (typeof no.profundidade === 'number') { if (no.profundidade > profMax) profMax = no.profundidade; if (no.profundidade > maxProf) erros.push({ codigo: 'VER_PROFUNDIDADE_EXCEDIDA', linha, mensagem: `Profundidade excedeu ${maxProf}.` }); }
                if (no.tipoNo === 'BlocoCodigo' && /\beval\s*\(|\bnew\s+Function\s*\(/.test(String(no.codigo || ''))) erros.push({ codigo: 'VER_CSP_PROIBIDO', linha, mensagem: 'eval/Function bloqueado (ROOT-00).' });
                if (no.tipoNo === 'Chamada') { const fn = achatarCaminho(no.chamado).toLowerCase(); if (fn === 'eval' || fn === 'function' || fn === 'fx') erros.push({ codigo: 'VER_CHAMADA_PROIBIDA', linha, mensagem: `Chamada proibida "${fn}()".` }); }
                Object.keys(no).forEach((k) => {
                    if (k === 'loc' || k === 'tipoNo') return;
                    const v = no[k];
                    if (k === 'comprehension' && v && typeof v === 'object') { if (v.iteravel) visitar(v.iteravel); if (v.filtro) visitar(v.filtro); if (v.expr) visitar(v.expr); if (v.chaveExpr) visitar(v.chaveExpr); if (v.valor) visitar(v.valor); }
                    else if (Array.isArray(v)) v.forEach((it) => { if (it && typeof it === 'object' && it.tipoNo) visitar(it); else if (it && typeof it === 'object' && Array.isArray(it.corpo)) { if (it.teste && it.teste.tipoNo) visitar(it.teste); if (Array.isArray(it.testes)) it.testes.forEach(visitar); if (it.guarda && it.guarda.tipoNo) visitar(it.guarda); it.corpo.forEach(visitar); } else if (k === 'propriedades' && it && typeof it === 'object') { if (it.chaveExpr && it.chaveExpr.tipoNo) visitar(it.chaveExpr); if (it.valor && it.valor.tipoNo) visitar(it.valor); if (it.argumento && it.argumento.tipoNo) visitar(it.argumento); } });
                    else if (v && typeof v === 'object' && v.tipoNo) visitar(v);
                });
            };
            visitar(unidade.raiz);
            if (qtdNos > maxNos) erros.push({ codigo: 'VER_LIMITE_NOS', linha: 1, mensagem: `Unidade excedeu teto de nós (${qtdNos} > ${maxNos}).` });
            return { ok: erros.length === 0, seguro: erros.length === 0, erros, avisos, profundidadeMaxima: profMax, totalNos: qtdNos, totalSlotsLocais: (unidade.slotsLocais || []).length, totalFormulasReativas: (unidade.formulasReativas || []).length, totalContratosWit: (unidade.contratosWitUsados || []).length };
        }

        desmontarParaTexto(unidade) {
            if (!unidade || !unidade.raiz) return '; IR Tipada / AST Normalizada vazia.';
            return `; IR Tipada (${unidade.formato}) - ${unidade.arquivo} | Nós: ${unidade.totalNos || 0} | Slots: ${(unidade.slotsLocais || []).length} | WIT: ${(unidade.contratosWitUsados || []).length} | Checksum: ${unidade.checksum || '-'}`;
        }
    }
    return JusGovMarcaIrAstNormalizada;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'ir_ast_normalizada';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/ir-ast-normalizada.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
