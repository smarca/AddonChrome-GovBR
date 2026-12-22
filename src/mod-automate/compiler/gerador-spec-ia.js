/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/gerador-spec-ia.js
- Hash: b9c8e44d0adae6693c11ea2e75127585
- Sign: c7457ebbe450b8a58d481340fdb3586864609c92b3f9e579403f54916b6c4542
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/gerador-spec-ia.js
 * - Classe Exportada: GeradorSpecIa (self.JusGovGeradorSpecIa / self.JusGovInstanciaGeradorSpecIa) extends BaseModulo
 * - Responsabilidade: Programação Assistida por IA (Parte 3.1) - fluxo estruturado
 *   Spec -> .md -> Validação/Teste Online sobre catalogo-ssot.json / catalogo-ssot.json,
 *   gerando prompts canônicos para IAs externas e compilando/auditando pacotes .md em conformidade
 *   com ROOT-00, ROOT-29, ROOT-39 (100% inglês + espaços em operadores) e ADR-183 (zero nomes fixos .md).
 * - Referências: ARQ-142, ADR-181 (Onda 3 / Parte 3.1), ADR-189, ROOT-00, ROOT-22, ROOT-38, ROOT-39, ENG-00, ENG-03, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        /* ENG-03: Guarda de idempotência preservando instância única */
        if (root && typeof root.JusGovGeradorSpecIa === 'function') return;
        const Cls = factory(root);
        root.JusGovGeradorSpecIa = Cls;
        if (!root.JusGovInstanciaGeradorSpecIa) {
            try { root.JusGovInstanciaGeradorSpecIa = new Cls(); } catch (_) { }
        }
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const BasePai = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'GeradorSpecIa'; } inicializar() { return true; } destruir() { return true; } };

    const CERCA = String.fromCharCode(96, 96, 96);
    const RX_REMOTO_PROIBIDO = /^(?:https?:|\/\/|data:|blob:|javascript:)|\.\./i;
    const SIGILOS_CANONICOS = Object.freeze([
        '$_<UID> (variavel contexto/DOM)',
        '$__<UID> (variavel local)',
        '&_<UID> (constante imutavel)',
        '$$_<UID> (global compartilhada)',
        '@_<UID> (objeto DOM)',
        '#_<UID> (janela/subtela/iframe)',
        '%_<UID> (evento)',
        '@@_<UID> (dialogo declarativo)',
        '##_<UID> (tabela/matriz)',
        '<UID>() (rotina)'
    ]);
    const PRIMITIVAS_MODERNAS_159 = Object.freeze([
        'Fluxo/Texto/Regex/Math/Tipo/Lista/Obj (ROOT-40 Variadicos): flow.wait/status/stop/log/checkStop, text.concat/trim/upper/lower/len/equals/notEquals/equalsIgnoreCase/notEqualsIgnoreCase/has/notHas/contains/notContains/startsWith/notStartsWith/endsWith/notEndsWith/matches/notMatches/slice/replace, regex.test/notTest/match/notMatch/matchAll/parse/replace/escape, math.add/sub/mul/div/sum/avg/min/max, type.isBlank/isEmpty/toString/toNumber/toInt/toBoolean, logic.coalesce/all/any/none/xor/between/notBetween/in/notIn, list.has/notHas/contains/notContains/isEmpty/notEmpty/merge/compact/unique/flatten/zip, obj.has/notHas/hasKey/notHasKey/hasValue/notHasValue',
        'DOM/Web: web.exists, web.notExists, web.click, web.smartClick, web.clickMatching, web.fill, web.smartFill, web.read, web.readAll, web.has, web.notHas, web.contains, web.notContains, web.hasClass, web.notHasClass, web.hasId, web.notHasId, web.hasAttr, web.notHasAttr, web.hasText, web.notHasText, web.ensureOpen, web.ensureClosed, web.wait, web.waitGone, web.waitContent, web.waitChange, web.waitForElements, web.waitForPageLoad, window.waitForOpen',
        'UI In-Place 0ms: ui.mount, ui.unmount, ui.enhanceEach, ui.unenhance, ui.popover, ui.closePopover, ui.moveBefore, ui.clearAll, ui.insertCss, ui.removeCss',
        'Estilos DOM: dom.addClass, dom.removeClass, dom.toggleClass, dom.setStyle, dom.removeStyle, dom.moveBefore, dom.watchObject, dom.waitAndSync, dom.state',
        'Abas/Rede: tab.exists, tab.verify, tab.read, tab.open, tab.focus, tab.close, tab.waitLoaded, http.pageFetch, http.request, sync.netIdle, sync.netWait, sync.routeWait',
        'Dados/Gatilhos/159: db.put/get/delete/list/query/clear, prefs.get/set/all/reset, file.opfsWrite/opfsRead/opfsDelete/opfsList/download, trigger.hotkey/unhotkey/menu/unmenu/schedule, date.plainDate/plainAddDays/plainDiffDays, math.sumPrecise, text.fuzzyMatch, browser.publicSuffix',
        'Calendario/Extenso: date.isBusinessDay, date.isHoliday, date.holidayInfo, date.nextBusinessDay, date.businessDaysBetween, calendar.parseIcs, calendar.refreshIcs, text.toWords, text.toCartorial, currency.toWords, number.toWords',
        'Reatividade & Modulos Locais (MV3): SIGNAL $_x = 0, EFFECT ($_x) BEGIN ... END, IMPORT { fn } FROM "./local.marca", EXPORT FUNCTION fn() BEGIN ... END (proibido URL remota)'
    ]);

    const NULL_GERADOR_SPEC = Object.freeze({
        exportarDefinicaoLinguagemIa: () => '',
        exportarGuiaCompletoMarkdownIa: () => '',
        gerarPromptIa: () => '',
        gerarMdDeSpec: () => '',
        validarEPrepararTesteOnline: () => ({ ok: false, erros: [{ codigo: 'GERADOR_INDISPONIVEL', mensagem: 'Gerador Spec IA indisponível.' }], avisos: [] }),
        executarFluxoSpecParaMd: () => ({ ok: false, md: '', erros: [{ codigo: 'GERADOR_INDISPONIVEL', mensagem: 'Gerador Spec IA indisponível.' }] })
    });

    const _escCel = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim() || '-';

    class GeradorSpecIa extends BasePai {
        #catalogoCache = null;

        constructor(opcoes = {}) {
            super('GeradorSpecIa');
            if (opcoes && opcoes.catalogo && typeof opcoes.catalogo === 'object') {
                this.#catalogoCache = opcoes.catalogo;
            }
        }

        static get NULL_OBJECT() { return NULL_GERADOR_SPEC; }

        definirCatalogo(catalogo) {
            if (catalogo && typeof catalogo === 'object') { this.#catalogoCache = catalogo; return true; }
            return false;
        }

        obterResumoCatalogo() {
            const cat = this.#catalogoCache || (root && root.JusGovCatalogoSsot) || null;
            const kws = (cat && Array.isArray(cat.palavrasChave)) ? cat.palavrasChave : ['if', 'else', 'while', 'for', 'try', 'catch', 'finally', 'retry', 'parallel', 'with', 'lock', 'signal', 'effect', 'import', 'from', 'export', 'return', 'await', 'function', 'class', 'let', 'const', 'var', 'off'];
            return {
                versao: String((cat && cat.versao) || '0.0.0-dev'),
                totalPalavrasChave: kws.length,
                palavrasChaveAmostra: kws.slice(0, 32),
                sigilos: SIGILOS_CANONICOS,
                primitivas: PRIMITIVAS_MODERNAS_159
            };
        }

        /* Exporta a definicao oficial da Linguagem Marca v2.5 (modo: 'completo' | 'compacto') */
        exportarDefinicaoLinguagemIa(opcoes = {}) {
            const modo = String((opcoes && opcoes.modo) || 'completo').toLowerCase() === 'compacto' ? 'compacto' : 'completo';
            const cat = this.obterResumoCatalogo();
            if (modo === 'compacto') {
                return [
                    'DEFINICAO COMPACTA DA LINGUAGEM MARCA v2.5 (ROOT-00/27/29/39/40):',
                    '- Sintaxe: en_US MAIUSCULO, zero {} de bloco, zero ; final, zero await; BEGIN...END para multiplas linhas; EXPR para atribuicoes; espaco obrigatorio em operadores binarios.',
                    '- Comentarios: // texto (padrao), # texto, REM texto, /* bloco */, OFF desativa linha/bloco.',
                    '- Sigilos: ' + cat.sigilos.join(', ') + '.',
                    '- Escopos: LOCAL ($__ funcao + sub-chamadas, auto-desaloca), GLOBAL ($_ contexto), SHARED ($$_ entre contextos), UNSET (nulo depois remove), tabelaControle.',
                    '- Operadores: == === != !== <> < <= > >= | ~ ~= !~ !~= !*= ^ ^~ !^ !^= $= !$= ~/ !~/ =~ | IN/NOT IN | BETWEEN/NOT BETWEEN | IS/IS NOT | DIV MOD ** AND OR NOT XOR | ?? ?: ?. |> [-1].',
                    '- Metodos diretos: .has() .notHas() .contains() .notContains() .startsWith() .notStartsWith() .endsWith() .notEndsWith() .equals() .notEquals() .equalsIgnoreCase() .notEqualsIgnoreCase() .matches() .notMatches() .isEmpty() .notEmpty() .hasKey() .notHasKey() .hasValue() .notHasValue().',
                    '- Predicados Web: web.has/notHas/contains/notContains/hasClass/notHasClass/hasId/notHasId/hasAttr/notHasAttr/hasText/notHasText (ou @_Obj.hasClass("cls")).',
                    '- Seletores compostos: = != *= !*= ^= !^= $= !$= ~= @= !@= (Text/OwnText/Title/class/id/atributos), >> (iframe), >>> (Shadow DOM).',
                    '- .md independente (0.md, 1.md...): ## Sub-Automacoes (13 cols, Concorrente), ## Eventos (9 cols), - externa: true (paralela no minipopup), - parametrosEntrada:.',
                    '- Seguranca MV3: zero eval/new Function/URL remota; forma objeto.metodo(...) obrigatoria (ROOT-40); cerca ' + CERCA + 'marca (CSS em ' + CERCA + 'css).'
                ].join('\n');
            }
            return [
                'DEFINICAO OFICIAL COMPLETA DA LINGUAGEM MARCA v2.5 (ROOT-00/27/29/39/40):',
                '1. SINTAXE CANONICA & REGRAS LEXICAS:',
                '   - TODAS as instrucoes e operadores-palavra em ingles e MAIUSCULO claro.',
                '   - ZERO chaves de bloco { }, ZERO ponto-e-virgula ; no fim de linha e ZERO await.',
                '   - Blocos com multiplas linhas usam BEGIN ... END (opcional em linha unica; aceito no fim do cabecalho: IF cond THEN BEGIN).',
                '   - Atribuicoes/expressoes usam EXPR na frente (ex.: EXPR $__x = 10, $__y += 2, $__i++).',
                '   - Espacos obrigatorios antes/depois de operadores binarios (exceto unarios, ++, --, ..., .., ..=, ::, ?., =>).',
                '   - Comentarios: // texto (inicio ou inline, padrao IA externa), # texto ou REM texto (inicio), /* bloco */. Espaco obrigatorio apos // e #. OFF desativa linha/bloco.',
                '   - Introspeccao: obj.attrs/methods/members/parents/children/inspect(alvo, "self"|"parents"|"children"|"all") (alias reflect.*).',
                '2. SIGILOS CANONICOS, ESCOPOS FORMAIS & DESALOCACAO:',
                '   - Sigilos sem chaves: ' + cat.sigilos.join(', ') + '.',
                '   - LOCAL $__x = val: existe na funcao atual e nas funcoes chamadas por ela; desalocada automaticamente ao sair.',
                '   - GLOBAL $_x = val: acessivel em todo o contexto atual; proibida para outros contextos.',
                '   - SHARED $$_x = val: compartilhada entre contextos (G.GET / G.SET).',
                '   - UNSET $__x, $__y: primeiro define como NULL/vazio e depois remove da tabela de variaveis.',
                '   - tabelaControle: registro unificado de variaveis, constantes, objetos, janelas, tabelas e rotinas no compilador e no runtime.',
                '3. TABELA COMPLETA DE OPERADORES (POSITIVOS & NEGADOS):',
                '   - Igualdade/Ordem: == === != !== <> < <= > >= | Comparacao encadeada: 0 < $__x <= 100.',
                '   - Padrao textual (case-insensitive): ~ e ~= (contem) | !~, !~= e !*= (NAO contem) | ^ e ^~ (inicia com) | !^ e !^= (NAO inicia com) | $= (termina com) | !$= (NAO termina com).',
                '   - Regex: ~/ e =~ (casa regex) | !~/ (NAO casa regex).',
                '   - Conjunto/Intervalo/Tipo: IN / NOT IN | BETWEEN a AND b / NOT BETWEEN a AND b | IS / IS NOT (number, string, list, record, null, blank, empty, int).',
                '   - Aritmeticos/Logicos/Nullish/Pipe: ** (dir), * / DIV % MOD, + - & | AND/&& OR/|| NOT/! XOR | ?? ?: ?. ??= ||= &&= | |> universal | indice negativo $__arr[-1].',
                '   - Literais: 1_000_000, 0xFF, 0b1010, 0o755, 1.5e-3, 500ms, 2s, 1.5m, 1h, 1d | Interpolacao $"...${ expr }..." e `...${ expr }...`.',
                '4. METODOS EQUIVALENTES EM VALORES & PREDICADOS WEB/DOM:',
                '   - Valores (String/Array/Object, sem mutar prototipos): .has(), .notHas(), .contains(), .notContains(), .startsWith(), .notStartsWith(), .endsWith(), .notEndsWith(), .equals(), .notEquals(), .equalsIgnoreCase(), .notEqualsIgnoreCase(), .matches(), .notMatches(), .isEmpty(), .notEmpty(), .hasKey(), .notHasKey(), .hasValue(), .notHasValue().',
                '   - StdLib (ROOT-40): text.equals/notEquals/equalsIgnoreCase/notEqualsIgnoreCase/has/notHas/contains/notContains/startsWith/notStartsWith/endsWith/notEndsWith/matches/notMatches | regex.test/notTest/match/notMatch/matchAll/parse/replace/escape | list.has/contains/notHas/notContains/isEmpty/notEmpty | obj.has/notHas/hasKey/notHasKey/hasValue/notHasValue | logic.in/notIn/between/notBetween.',
                '   - DOM/Web: web.has/notHas/contains/notContains/hasClass/notHasClass/hasId/notHasId/hasAttr/notHasAttr/hasText/notHasText (tambem @_Obj.hasClass("ativo")).',
                '5. SELETORES COMPOSTOS & CONSULTA EM TABELAS:',
                '   - Seletores: = != *= !*= ^= !^= $= !$= ~= @= !@= aplicaveis a Text, OwnText, Title, class, id e qualquer atributo HTML. Combinadores >> (iframe) e >>> (Shadow DOM).',
                '   - Tabelas: ##_Tab.lookup(col, val, operator = "equals|notEquals|contains|notContains|startsWith|notStartsWith|endsWith|notEndsWith|regex|notRegex", map = "colDest") (aceita tambem == != *= !*= ^= !^= $= !$= @= !@=).',
                '6. COMANDOS MULTI-PARAMETRO, FLUXO, ERROS & CONCORRENCIA:',
                '   - Multi-parametro: LET/VAR/CONST/EXPR/RETURN/SWAP/INC/DEC/TOGGLE/ZERO/EMPTY/PUSH/POP/SHIFT/UNSHIFT/CLAMP/DEFAULT/REQUIRE/SILENT/COALESCE/CONCAT/JOIN/UNSET/DELETE/G.GET/G.SET/LOCK/UNLOCK/WAIT/CLICK/FILL/READ/CALL/PRINT/STATUS/STOP/ASSERT.',
                '   - Controle: IF/ELSEIF/ELIF/ELSE | GUARD/UNLESS | FOR (C++/OF/IN/:) | TIMES/EVERY/WHILE/UNTIL/REPEAT..UNTIL/LOOP | MATCH/SWITCH (aceita CASE com ~=, !~=, !^=, !$=, !~/, !*=, =~, ^~, ranges 1..10, guards IF, coringa _).',
                '   - Erros & Concorrencia: TRY/CATCH/FINALLY | FALLBACK/OR | RETRY/ONFAIL | PARALLEL/BRANCH | DEFER | MEASURE -> $__ms | LOCK/UNLOCK | WITH TIMEOUT.',
                '7. ESTRUTURA COMPLETA DE PACOTES .MD INDEPENDENTES (0.md, 1.md...):',
                '   - Cada arquivo .md e independente (sem heranca entre arquivos). Cerca obrigatoria ' + CERCA + 'marca (CSS em ' + CERCA + 'css).',
                '   - Secoes: ## Globais Compartilhadas, ## Constantes Imutaveis, ## Preferencias, ## Propriedades e Estado Inicial, ## Vinculos de Variaveis DOM, ## Subtelas, Subframes & Estados, ## Objetos DOM, ## Estilos CSS, ## Tabela: <Nome>, ## Telas e Dialogos (### Tela: <id>), ## Sub-Automacoes (13 colunas com Concorrente e isolamento de janelas/objetos/comandos/eventos), ## Eventos (9 colunas com alvoTipo/objetoId para criacao de objeto DOM) e ## Metodo Primario/Interno: <UID> - <Descricao>.',
                '   - Diretivas de rotina: - subtela:, - gatilho:, - externa: true (aparece no minipopup quando a janela e compativel e roda em paralelo), - parametrosEntrada:, - variaveisLocais:, - contrato:, - ativo:.',
                '   - Estilos reduzidos recomendados ao gerar contextos/layers: Classico, Otimizado e Moderno (com campo multi-linhas - instrucoes: detalhando o que faz na pratica e a metodologia).',
                '8. SEGURANCA MV3 & PRIMITIVAS MODERNAS NATIVAS (CHROMIUM 159+):',
                '   - Zero eval(), zero new Function(), zero URL remota em IMPORT (apenas modulos locais). Forma objeto.metodo(...) obrigatoria (ROOT-40).',
                ...cat.primitivas.map((p) => '   - ' + p)
            ].join('\n');
        }

        /* Gera guia Markdown autocontido completo pronto para copiar ou baixar e anexar em IA externa */
        exportarGuiaCompletoMarkdownIa(contexto = null, opcoes = {}) {
            const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            const modo = String(opts.modo || 'completo').toLowerCase() === 'compacto' ? 'compacto' : 'completo';
            const out = ['# Guia Oficial Completo da Linguagem Marca v2.5 para IA', '', this.exportarDefinicaoLinguagemIa({ modo })];
            if (opts.incluirCatalogo !== false) {
                const Std = (root && (root.JusGovMarcaStdlibAjudaIntrospeccao || root.JusGovMarcaStdlibCryptoAmbiente)) || null;
                const itens = (Std && typeof Std.obterCatalogoAjudaLinguagem === 'function') ? Std.obterCatalogoAjudaLinguagem() : [];
                if (Array.isArray(itens) && itens.length > 0) {
                    out.push('', `## Catálogo Completo de Sintaxe, Operadores e StdLib (${itens.length} itens)`);
                    const porCat = new Map();
                    itens.forEach((it) => { if (!it) return; const c = it.categoria || 'Geral'; if (!porCat.has(c)) porCat.set(c, []); porCat.get(c).push(it); });
                    porCat.forEach((arr, catNm) => {
                        out.push('', `### ${catNm}`);
                        arr.forEach((it) => {
                            out.push(`- \`${it.assinatura}\` [retorno: ${it.retorno || 'any'}]`);
                            if (it.mascara) out.push(`  Máscara: \`${String(it.mascara).replace(/\r?\n/g, ' \\n ')}\``);
                            out.push(`  ${it.resumo || ''} ${it.detalhe || ''}`.trim());
                            if (it.exemplo) out.push(`  Exemplo: \`${String(it.exemplo).replace(/\r?\n/g, ' | ')}\``);
                        });
                    });
                }
            }
            if (contexto && typeof contexto === 'object' && contexto.id) {
                const subs = (Array.isArray(contexto.subtelas) ? contexto.subtelas : []).map((s) => s && s.id).filter(Boolean);
                const objs = Object.keys((contexto.repositorioObjetos && typeof contexto.repositorioObjetos === 'object') ? contexto.repositorioObjetos : {});
                const vars = Object.keys((contexto.estadoInicial && contexto.estadoInicial.variaveis) || contexto.variaveisPadrao || {});
                const tabs = (Array.isArray(contexto.tabelas) ? contexto.tabelas : []).map((t) => t && t.id).filter(Boolean);
                const evts = (Array.isArray(contexto.eventos) ? contexto.eventos : []).map((e) => e && e.id).filter(Boolean);
                const layers = (Array.isArray(contexto.subAutomacoes) ? contexto.subAutomacoes : []).map((l) => l && l.id).filter(Boolean);
                const rts = (Array.isArray(contexto.comandosInternos) ? contexto.comandosInternos : []).map((c) => c ? `${c.id}()${c.externa ? ' [EXTERNA]' : ''}` : '').filter(Boolean);
                out.push('', `## Inventário do Contexto Ativo: ${contexto.id} - ${contexto.nome || contexto.id}`);
                if (Array.isArray(contexto.urlsBase) && contexto.urlsBase.length > 0) out.push(`- urlsBase: ${contexto.urlsBase.join(' | ')}`);
                if (subs.length) out.push(`- Subtelas (#_): ${subs.join(', ')}`);
                if (objs.length) out.push(`- Objetos DOM (@_): ${objs.join(', ')}`);
                if (vars.length) out.push(`- Variáveis ($_): ${vars.join(', ')}`);
                if (tabs.length) out.push(`- Tabelas (##_): ${tabs.join(', ')}`);
                if (evts.length) out.push(`- Eventos (%_): ${evts.join(', ')}`);
                if (layers.length) out.push(`- Sub-Automações (Layers): ${layers.join(', ')}`);
                if (rts.length) out.push(`- Rotinas: ${rts.join(', ')}`);
            }
            if (opts.incluirTemplateMd !== false) {
                out.push('', '## Modelo Mínimo Válido (.md)', CERCA + 'markdown', '# Contexto: exemplo_site - Exemplo', '- linguagemPadrao: marca', '- urlsBase: https://exemplo.gov.br/*', '', '## Objetos DOM', '| ID | Subtela | Tipo | Seletor | Descricao |', '| :--- | :--- | :--- | :--- | :--- |', '| Botao | tela_principal | CSS | button[id^="btn-"][class!*="disabled"] | Botão principal |', '', '## Metodo Primario: main - Execução principal', '- subtela: tela_principal', '- gatilho: ao_abrir_pagina', '- externa: true', CERCA + 'marca', 'LOCAL $__msg = "Pronto"', 'IF web.hasClass(@_Botao, "ativo") AND $__msg !~= "erro" THEN', '  CLICK @_Botao', 'UNSET $__msg', CERCA, CERCA);
            }
            return out.join('\n');
        }

        /* Gera prompt canonico para IA externa (suporta modo completo/compacto e inclusao de catalogo) */
        gerarPromptIa(contexto = null, opcoes = {}) {
            const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            const objetivo = String(opts.objetivo || 'Criar ou refatorar automacao/modificacao de pagina em formato .md Marca').trim();
            const out = ['Voce e um engenheiro especialista na linguagem Marca v2.5 (.md) da plataforma JusGovBR (Chrome MV3, Chromium 159+, Motor Unico AST).', `OBJETIVO: ${objetivo}`];
            if (opts.incluirDefinicao !== false) out.push('', this.exportarDefinicaoLinguagemIa({ modo: opts.modo || 'completo' }));
            if (opts.incluirCatalogo === true) out.push('', this.exportarGuiaCompletoMarkdownIa(null, { modo: 'compacto', incluirCatalogo: true, incluirTemplateMd: false }));
            if (contexto && typeof contexto === 'object' && contexto.id) {
                const subIds = (Array.isArray(contexto.subtelas) ? contexto.subtelas : []).map((s) => s && s.id).filter(Boolean);
                const objIds = Object.keys((contexto.repositorioObjetos && typeof contexto.repositorioObjetos === 'object') ? contexto.repositorioObjetos : {});
                const varIds = Object.keys((contexto.estadoInicial && contexto.estadoInicial.variaveis) || contexto.variaveisPadrao || {});
                const prefIds = Object.keys((contexto.preferenciasDeclaradas && typeof contexto.preferenciasDeclaradas === 'object') ? contexto.preferenciasDeclaradas : {});
                const evtIds = (Array.isArray(contexto.eventos) ? contexto.eventos : []).map((e) => e && e.id).filter(Boolean);
                const tabIds = (Array.isArray(contexto.tabelas) ? contexto.tabelas : []).map((t) => t && t.id).filter(Boolean);
                const layerIds = (Array.isArray(contexto.subAutomacoes) ? contexto.subAutomacoes : []).map((l) => l && l.id).filter(Boolean);
                const rtIds = (Array.isArray(contexto.comandosInternos) ? contexto.comandosInternos : []).map((c) => c ? `${c.id}()${c.externa ? ' [EXTERNA]' : ''}` : '').filter(Boolean);
                out.push('', `CONTEXTO EXISTENTE (${contexto.id} - ${contexto.nome || contexto.id}):`);
                if (Array.isArray(contexto.urlsBase) && contexto.urlsBase.length > 0) out.push(`- urlsBase: ${contexto.urlsBase.join(' | ')}`);
                if (subIds.length > 0) out.push(`- Subtelas (#_): ${subIds.slice(0, 20).join(', ')}`);
                if (objIds.length > 0) out.push(`- Objetos DOM (@_): ${objIds.slice(0, 40).join(', ')}`);
                if (varIds.length > 0) out.push(`- Variaveis ($_): ${varIds.slice(0, 30).join(', ')}`);
                if (prefIds.length > 0) out.push(`- Preferencias (ctx.prefs): ${prefIds.slice(0, 20).join(', ')}`);
                if (tabIds.length > 0) out.push(`- Tabelas (##_): ${tabIds.slice(0, 20).join(', ')}`);
                if (evtIds.length > 0) out.push(`- Eventos (%_): ${evtIds.slice(0, 20).join(', ')}`);
                if (layerIds.length > 0) out.push(`- Sub-Automacoes: ${layerIds.slice(0, 15).join(', ')}`);
                if (rtIds.length > 0) out.push(`- Rotinas: ${rtIds.slice(0, 30).join(', ')}`);
            }
            if (opts.instrucoesExtras) out.push('', 'INSTRUCOES ADICIONAIS:', String(opts.instrucoesExtras).trim());
            return out.join('\n');
        }

        /* Converte um objeto Spec estruturado em arquivo .md canônico 100% compatível com automate-parser-md.js */
        gerarMdDeSpec(specObj = {}) {
            if (!specObj || typeof specObj !== 'object') return '';
            const id = String(specObj.id || 'contexto_custom').replace(/[^A-Za-z0-9_-]/g, '_');
            const nome = String(specObj.nome || id).trim();
            const out = [];

            if (Array.isArray(specObj.globais) && specObj.globais.length > 0) {
                out.push('## Globais Compartilhadas', '', '| Nome | Tipo | Valor Inicial | Semaforo | Permissoes | Descricao |', '| :--- | :--- | :--- | :--- | :--- | :--- |');
                specObj.globais.forEach((g) => {
                    if (g && g.nome) out.push(`| ${_escCel(g.nome)} | ${_escCel(g.tipo || 'string')} | ${_escCel(g.valorInicial)} | ${_escCel(g.semaforo || 'rwlock')} | ${Math.max(1, Number(g.permissoes) || 1)} | ${_escCel(g.descricao)} |`);
                });
                out.push('');
            }

            out.push(`# Contexto: ${id} - ${nome}`, '');
            out.push('- linguagemPadrao: marca');
            out.push(`- canal: ${String(specObj.canal || 'beta')}`);
            if (specObj.somenteBase === true) out.push('- somenteBase: true');
            out.push(`- habilitado: ${specObj.habilitado === false ? 'false' : 'true'}`);
            if (Array.isArray(specObj.herda) && specObj.herda.length > 0) {
                const herdaSeg = specObj.herda.map((h) => String(h || '').trim()).filter((h) => h && !RX_REMOTO_PROIBIDO.test(h));
                if (herdaSeg.length > 0) out.push(`- herda: ${herdaSeg.join(' | ')}`);
            }
            if (Array.isArray(specObj.urlsBase) && specObj.urlsBase.length > 0) out.push(`- urlsBase: ${specObj.urlsBase.join(' | ')}`);
            if (Array.isArray(specObj.dominiosAutoAtivacao) && specObj.dominiosAutoAtivacao.length > 0) out.push(`- dominiosAutoAtivacao: ${specObj.dominiosAutoAtivacao.join(' | ')}`);
            out.push(`- escopoExecucao: ${String(specObj.escopoExecucao || 'guia_mestre')}`);
            out.push(`- modoPartida: ${String(specObj.modoPartida || 'manual_guia')}`);
            out.push('');

            if (Array.isArray(specObj.constantes) && specObj.constantes.length > 0) {
                out.push('## Constantes Imutaveis', '', '| Nome | Tipo | Valor | Descricao |', '| :--- | :--- | :--- | :--- |');
                specObj.constantes.forEach((c) => { if (c && c.nome) out.push(`| ${_escCel(c.nome)} | ${_escCel(c.tipo || 'string')} | ${_escCel(c.valor)} | ${_escCel(c.descricao)} |`); });
                out.push('');
            }

            if (Array.isArray(specObj.preferencias) && specObj.preferencias.length > 0) {
                out.push('## Preferencias', '', '| Chave | Tipo | Valor Padrao | Descricao |', '| :--- | :--- | :--- | :--- |');
                specObj.preferencias.forEach((p) => { if (p && p.chave) out.push(`| ${_escCel(p.chave)} | ${_escCel(p.tipo || 'string')} | ${_escCel(p.valorPadrao)} | ${_escCel(p.descricao)} |`); });
                out.push('');
            }

            if (Array.isArray(specObj.variaveis) && specObj.variaveis.length > 0) {
                const temVDes = specObj.variaveis.some((v) => v && v.desabilitado === true);
                out.push('## Propriedades e Estado Inicial', '', temVDes ? '| Variavel | Tipo | Valor Inicial | Ativo |' : '| Variavel | Tipo | Valor Inicial |', temVDes ? '| :--- | :--- | :--- | :--- |' : '| :--- | :--- | :--- |');
                specObj.variaveis.forEach((v) => { if (v && v.nome) out.push(`| ${_escCel(v.nome)} | ${_escCel(v.tipo || 'string')} | ${_escCel(v.valorInicial)} |${temVDes ? ` ${!v.desabilitado} |` : ''}`); });
                out.push('');
            }

            if (Array.isArray(specObj.subtelas) && specObj.subtelas.length > 0) {
                out.push('## Subtelas, Subframes & Estados', '', '| ID | Tipo | Pai | Nome | Rotas | Excluir Rotas |', '| :--- | :--- | :--- | :--- | :--- | :--- |');
                specObj.subtelas.forEach((s) => { if (s && s.id) out.push(`| ${_escCel(s.id)} | ${_escCel(s.tipo || 'janela')} | ${_escCel(s.pai)} | ${_escCel(s.nome || s.id)} | ${_escCel(Array.isArray(s.rotas) ? s.rotas.join(', ') : s.rotas)} | ${_escCel(Array.isArray(s.excluirRotas) ? s.excluirRotas.join(', ') : s.excluirRotas)} |`); });
                out.push('');
            }

            if (Array.isArray(specObj.objetos) && specObj.objetos.length > 0) {
                const temODes = specObj.objetos.some((o) => o && o.desabilitado === true);
                out.push('## Objetos DOM', '', temODes ? '| ID | Subtela | Tipo | Seletor | Descricao | Ativo |' : '| ID | Subtela | Tipo | Seletor | Descricao |', temODes ? '| :--- | :--- | :--- | :--- | :--- | :--- |' : '| :--- | :--- | :--- | :--- | :--- |');
                specObj.objetos.forEach((o) => { if (o && o.id && o.seletor) out.push(`| ${_escCel(o.id)} | ${_escCel(o.subtela || 'tela_principal')} | ${_escCel(o.tipo || 'CSS')} | ${_escCel(o.seletor)} | ${_escCel(o.descricao || o.id)} |${temODes ? ` ${!o.desabilitado} |` : ''}`); });
                out.push('');
            }

            if (Array.isArray(specObj.estilosCss) && specObj.estilosCss.length > 0) {
                out.push('## Estilos CSS', '');
                specObj.estilosCss.forEach((cssItem) => {
                    const txtCss = typeof cssItem === 'string' ? cssItem.trim() : String((cssItem && cssItem.css) || '').trim();
                    const cssLimpo = txtCss.split(CERCA).join('');
                    if (cssLimpo) out.push(CERCA + 'css', cssLimpo, CERCA, '');
                });
            }

            if (Array.isArray(specObj.tabelas) && specObj.tabelas.length > 0) {
                specObj.tabelas.forEach((tb) => {
                    if (!tb || !tb.id || !Array.isArray(tb.linhas) || tb.linhas.length === 0) return;
                    const cols = Array.isArray(tb.colunas) && tb.colunas.length > 0 ? tb.colunas : Object.keys(tb.linhas[0] || {});
                    if (cols.length === 0) return;
                    out.push(`## Tabela: ${String(tb.id).replace(/[^A-Za-z0-9_]/g, '_')}`);
                    if (tb.persistente === true) out.push('- persistente: true');
                    out.push('| ' + cols.map(_escCel).join(' | ') + ' |');
                    out.push('| ' + cols.map(() => ':---').join(' | ') + ' |');
                    tb.linhas.forEach((row) => out.push('| ' + cols.map((c) => _escCel(row && row[c])).join(' | ') + ' |'));
                    out.push('');
                });
            }

            if (Array.isArray(specObj.subAutomacoes) && specObj.subAutomacoes.length > 0) {
                out.push('## Sub-Automacoes', '', '| ID | Nome | Descricao | Ativo | AutoIniciar | Concorrente | ModoPartida | Escopo | CicloMs | Janelas | Comandos | Eventos | Variaveis |', '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
                specObj.subAutomacoes.forEach((sa) => {
                    if (!sa || !sa.id) return;
                    out.push(`| ${_escCel(sa.id)} | ${_escCel(sa.nome || sa.id)} | ${_escCel(sa.descricao)} | ${sa.ativo === false ? 'false' : 'true'} | ${sa.autoIniciar === true ? 'true' : 'false'} | ${sa.permitirConcorrencia === true ? 'true' : 'false'} | ${_escCel(sa.modoPartida || 'manual_guia')} | ${_escCel(sa.escopoExecucao || 'guia_mestre')} | ${Number(sa.cicloMs) || 0} | ${_escCel(Array.isArray(sa.janelas) ? sa.janelas.join(', ') : sa.janelas)} | ${_escCel(Array.isArray(sa.comandos) ? sa.comandos.join(', ') : sa.comandos)} | ${_escCel(Array.isArray(sa.eventos) ? sa.eventos.join(', ') : sa.eventos)} | ${_escCel(Array.isArray(sa.variaveis) ? sa.variaveis.join(', ') : sa.variaveis)} |`);
                });
                out.push('');
            }
            if (Array.isArray(specObj.eventos) && specObj.eventos.length > 0) {
                out.push('## Eventos', '', '| ID | Nome | AlvoTipo | ObjetoId | SubtelaId | Evento | Comandos | UmaVezPor | Ativo |', '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
                specObj.eventos.forEach((ev) => {
                    if (!ev || !ev.id) return;
                    out.push(`| ${_escCel(ev.id)} | ${_escCel(ev.nome || ev.id)} | ${_escCel(ev.alvoTipo || 'objeto')} | ${_escCel(ev.objetoId)} | ${_escCel(ev.subtelaId)} | ${_escCel(ev.evento || 'criacao')} | ${_escCel(Array.isArray(ev.comandos) ? ev.comandos.join(', ') : ev.comandos)} | ${_escCel(ev.executarUmaVezPor)} | ${ev.ativo === false ? 'false' : 'true'} |`);
                });
                out.push('');
            }
            if (Array.isArray(specObj.rotinas) && specObj.rotinas.length > 0) {
                specObj.rotinas.forEach((rt) => {
                    if (!rt || !rt.id) return;
                    const tipoR = String(rt.tipo || '').toLowerCase() === 'interna' ? 'Interno' : 'Primario';
                    out.push(`## Metodo ${tipoR}: ${String(rt.id).trim()} - ${String(rt.nome || rt.id).trim()}`);
                    out.push(`- subtela: ${String(rt.subtela || 'tela_principal')}`);
                    out.push(`- gatilho: ${String(rt.gatilho || 'manual')}`);
                    if (rt.externa === true) out.push('- externa: true');
                    if (rt.parametrosEntrada) out.push(`- parametrosEntrada: ${Array.isArray(rt.parametrosEntrada) ? rt.parametrosEntrada.join(', ') : String(rt.parametrosEntrada)}`);
                    out.push(`- ativo: ${rt.ativo === false ? 'false' : 'true'}`);
                    out.push(CERCA + 'marca');
                    const codRt0 = String(rt.codigo || '').split(CERCA).join('').trim();
                    const PmdCls = root && root.JusGovAutomateParserMd;
                    out.push((PmdCls && typeof PmdCls.normalizarChamadasParaFormaObjeto === 'function') ? PmdCls.normalizarChamadasParaFormaObjeto(codRt0) : codRt0);
                    out.push(CERCA, '');
                });
            }

            return out.join('\n').trim() + '\n';
        }

        /* Valida .md gerado via parser + auditor + trava ROOT-00 e prepara payload para Teste Online */
        validarEPrepararTesteOnline(mdTexto, opcoes = {}) {
            const texto = String(mdTexto || '').trim();
            if (!texto) return { ok: false, erros: [{ codigo: 'MD_VAZIO', mensagem: 'Conteúdo Markdown vazio.' }], avisos: [], dados: null };
            const erros = [];
            const avisos = [];
            /* ROOT-00: Inspeciona exclusivamente blocos cercados de código e CSS (evita falso positivo em prosa/comentários) */
            const rxBloco = new RegExp(CERCA + '([A-Za-z0-9_+#-]*)\\r?\\n([\\s\\S]*?)' + CERCA, 'g');
            let mBlk = null;
            while ((mBlk = rxBloco.exec(texto)) !== null) {
                const langB = String(mBlk[1] || '').toLowerCase();
                const corpoB = String(mBlk[2] || '');
                if (langB === 'css') {
                    if (/@import\s+(?:url\s*\()?\s*['"]?\s*(?:https?:|\/\/)/i.test(corpoB) || /javascript\s*:/i.test(corpoB)) {
                        erros.push({ codigo: 'SEC_CSS_REMOTO_PROIBIDO', mensagem: 'CSS com @import remoto ou protocolo javascript: bloqueado por ROOT-00.' });
                    }
                } else {
                    const semCom = corpoB.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
                    if (/\beval\s*\(|new\s+Function\s*\(/i.test(semCom)) {
                        erros.push({ codigo: 'SEC_EVAL_PROIBIDO', mensagem: 'Uso de eval() ou new Function() bloqueado por ROOT-00.' });
                    }
                    const semStr = semCom.replace(/\$?"(?:\\.|[^"\\])*"|\$?'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '""');
                    if (/[\$@#%]\{/.test(semStr)) {
                        avisos.push({ codigo: 'SIGILO_CHAVES_LEGADO', mensagem: 'Evite chaves em sigilos (${...}/@{...}/#{...}/%{...}); use sigilos canônicos sem chaves (ROOT-27 / ROOT-29).' });
                    }
                    const mBare = semStr.match(/(?<![.\w$])(concat|trim|upper|lower|add|sub|mul|div|sum|avg|isBlank|isEmpty|coalesce|wait|sleep|status|stop|checkStop|msgbox|waitForElements|waitForPageLoad|waitForWindow)\s*\(/i);
                    if (mBare) {
                        avisos.push({ codigo: 'CHAMADA_SEM_OBJETO_PAI', mensagem: `Chamada nativa "${mBare[1]}()" sem objeto pai viola ROOT-40; use a forma objeto.metodo(...) (ex.: text.concat, math.add, flow.wait, type.isBlank).` });
                    }
                }
            }
            const ParserMd = root && root.JusGovAutomateParserMd;
            let dados = null;
            if (typeof ParserMd === 'function') {
                try {
                    const pMd = new ParserMd();
                    dados = pMd.compilarMarkdownParaDados(texto);
                    if (dados && dados.diagnosticoParser && Array.isArray(dados.diagnosticoParser.erros)) {
                        dados.diagnosticoParser.erros.forEach((e) => erros.push(e));
                    }
                    const AudCls = root && root.JusGovMarcaAuditorParserProfundo;
                    if (typeof AudCls === 'function' && dados && Array.isArray(dados.contextos)) {
                        const aud = new AudCls({ parserMd: pMd });
                        dados.contextos.forEach((cx) => {
                            if (!cx || cx.somenteBase || cx.habilitado === false) return;
                            const rep = aud.auditarContextoCompleto(cx, { incluirRoundTrip: Boolean(opcoes && opcoes.incluirRoundTrip) });
                            if (rep && Array.isArray(rep.erros)) erros.push(...rep.erros);
                            if (rep && Array.isArray(rep.avisos)) avisos.push(...rep.avisos);
                        });
                    }
                } catch (e) {
                    erros.push({ codigo: 'EXCECAO_COMPILACAO_SPEC', mensagem: String((e && e.message) || e) });
                }
            } else {
                avisos.push({ codigo: 'PARSER_MD_INDISPONIVEL', mensagem: 'Parser Markdown não carregado neste contexto.' });
            }
            const ctx0 = (dados && Array.isArray(dados.contextos)) ? (dados.contextos.find((c) => c && !c.somenteBase) || dados.contextos[0] || null) : null;
            const cmds = (ctx0 && Array.isArray(ctx0.comandosInternos)) ? ctx0.comandosInternos : [];
            const cmd0 = cmds.find((c) => c && /^(main|principal|executar|inicio)$/i.test(String(c.id || c.nome || ''))) || cmds[0] || null;
            const payloadTesteOnline = cmd0 ? {
                acao: 'AUTOMATE_TESTAR_PASSO_ONLINE',
                contextoId: (ctx0 && ctx0.id) || 'spec_ia',
                codigoFonte: String(cmd0.codigoFonteMarca || ''),
                unidadeIrAst: cmd0.unidadeIrAst || cmd0.ast || null
            } : null;
            return { ok: erros.length === 0, erros, avisos, dados, contextoPrincipal: ctx0, rotinaPrincipal: cmd0, codigoPrincipal: cmd0 ? String(cmd0.codigoFonteMarca || '') : '', payloadTesteOnline };
        }

        /* Fluxo completo Spec -> .md -> Validação/Teste Online */
        executarFluxoSpecParaMd(specOuMd, opcoes = {}) {
            const md = (typeof specOuMd === 'string') ? specOuMd : this.gerarMdDeSpec(specOuMd);
            const val = this.validarEPrepararTesteOnline(md, opcoes);
            return Object.assign({ md }, val);
        }
    }

    return GeradorSpecIa;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'gerador_spec_ia';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/gerador-spec-ia.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
