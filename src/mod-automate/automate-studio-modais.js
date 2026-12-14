/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-studio-modais.js
- Hash: 993221ce4a4d5241b5df4b1858671434
- Sign: 7cd36f4c54a7a8de61dfea70e6a955159270ed8990d49bdb31f0cc3f3b607cff
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-studio-modais.js
 * - Classe Exportada: JusGovStudioModais (window.JusGovStudioModais)
 * - Métodos Públicos: abrirModalDiagnosticosCamada1, abrirModalEspecificacaoFormalJg, abrirModalPromptIaExterna
 * - Responsabilidade: Desacoplar do monólito automate-studio.js os modais de Diagnóstico do Compilador,
 *   Guia Marca (catálogo pesquisável e download de especificações) e Gerador de Prompt para IA Externa.
 * - Regras / Seções: ADR-028 (Modularização e Separação de Classes), ARQ-49
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovStudioModais = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
const _comEnviarRuntime = (msg, cb) => {
    const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicacaoUi) || null;
    if (com && typeof com.enviarRuntime === 'function') return com.enviarRuntime('ui_studio_modais', msg, cb);
    const env = (msg && typeof msg === 'object') ? Object.assign({}, msg, { owner: msg.owner || 'ui_studio_modais', dataMensagemIso: msg.dataMensagemIso || new Date().toISOString(), viaComunicacao: true }) : msg;
    return (typeof cb === 'function') ? chrome.runtime.sendMessage(env, cb) : chrome.runtime.sendMessage(env);
};
const _comEnviarAba = (tabId, msg, a3, a4) => {
    const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicacaoUi) || null;
    if (com && typeof com.enviarAba === 'function') return com.enviarAba('ui_studio_modais', tabId, msg, a3, a4);
    const env = (msg && typeof msg === 'object') ? Object.assign({}, msg, { owner: msg.owner || 'ui_studio_modais', dataMensagemIso: msg.dataMensagemIso || new Date().toISOString(), viaComunicacao: true }) : msg;
    if (a4 !== undefined) return chrome.tabs.sendMessage(tabId, env, a3, a4);
    if (a3 !== undefined) return chrome.tabs.sendMessage(tabId, env, a3);
    return chrome.tabs.sendMessage(tabId, env);
};

    /* Helper de criação DOM com tradução automática de tokens de tema nativo claro/escuro */
    function dom(tag, estilos, texto) {
        const e = document.createElement(tag);
        if (estilos) {
            const estNorm = (typeof window !== 'undefined' && window.JusGovLibUiTema && typeof window.JusGovLibUiTema.traduzirEstiloInlineStudio === 'function')
                ? window.JusGovLibUiTema.traduzirEstiloInlineStudio(estilos)
                : estilos;
            Object.assign(e.style, estNorm);
        }
        if (texto !== undefined && texto !== null) e.textContent = String(texto);
        return e;
    }

    /* Classe dedicada aos modais auxiliares do Studio (Diagnósticos, Guia Marca e Prompt IA Externa) */
    class JusGovStudioModais {
        constructor(hostIde) {
            this.ide = hostIde;
        }

        abrirModalDiagnosticosCamada1(res, origemAcao = 'compilar') {
            const ide = this.ide;
            if (typeof document === 'undefined') return;
            const ant = document.getElementById('jusgov-studio-modal-diag-c1'); if (ant) ant.remove();
            const ov = document.createElement('div');
            ov.id = 'jusgov-studio-modal-diag-c1';
            ov.setAttribute('data-jusgov-ignore', 'true');
            ov.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(2,6,23,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';
            const card = document.createElement('div');
            card.style.cssText = 'width:100%;max-width:820px;max-height:85vh;overflow:auto;background:#0f172a;color:#f8fafc;border:1px solid #eab308;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;font-family:Inter,system-ui,sans-serif;';
            const hdr = document.createElement('div');
            hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;';
            const tit = document.createElement('strong');
            const qtdOps = (res.unidadeIrAst && typeof res.unidadeIrAst.totalNos === 'number') ? res.unidadeIrAst.totalNos : 0;
            const qtdOtim = (res.unidadeIrAst && res.unidadeIrAst.otimizacao) ? Number(res.unidadeIrAst.otimizacao.removidos || 0) : 0;
            tit.textContent = `🔬 Compilador Marca (${origemAcao}) — Tokens: ${res.totalTokens || 0} · AST: ${(res.resumoAst && res.resumoAst.totalNos) || 0} · IR Nível 2: ${qtdOps} nós (-${qtdOtim} otim.)`;
            const btnX = document.createElement('button');
            btnX.type = 'button';
            btnX.textContent = 'Fechar';
            btnX.style.cssText = 'padding:4px 10px;border-radius:5px;border:1px solid #475569;background:#1e293b;color:#f8fafc;cursor:pointer;';
            btnX.addEventListener('click', () => ov.remove());
            hdr.append(tit, btnX);
            card.appendChild(hdr);

            const todos = [
                ...(Array.isArray(res.erros) ? res.erros.map((e) => Object.assign({ severidade: 'erro' }, e)) : []),
                ...(Array.isArray(res.avisos) ? res.avisos.map((a) => Object.assign({ severidade: 'aviso' }, a)) : [])
            ];
            if (todos.length === 0) {
                const okDiv = document.createElement('div');
                okDiv.style.cssText = 'padding:10px;border-radius:6px;background:#052e16;color:#86efac;font-size:12px;';
                okDiv.textContent = '✓ Nenhum erro léxico, sintático ou semântico encontrado.';
                card.appendChild(okDiv);
            } else {
                todos.forEach((it) => {
                    const row = document.createElement('div');
                    const ehErr = it.severidade === 'erro';
                    row.style.cssText = `padding:6px 8px;border-radius:5px;border:1px solid ${ehErr ? '#dc2626' : '#ca8a04'};background:${ehErr ? '#450a0a' : '#422006'};font-size:11.5px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;`;
                    const txtBox = document.createElement('div');
                    txtBox.style.cssText = 'flex:1;min-width:220px;display:flex;flex-direction:column;gap:2px;';
                    const lnMain = document.createElement('div');
                    const locStr = it.alvoId ? ` · ${it.alvoTipo || 'item'}:${it.alvoId}` : '';
                    const linStr = it.linha ? ` · L${it.linha}` : '';
                    lnMain.textContent = `${ehErr ? '⛔' : '⚠'} [${String(it.fase || 'parser').toUpperCase()} · ${it.codigo || 'DIAG'}${locStr}${linStr}] ${it.mensagem || ''}`;
                    txtBox.appendChild(lnMain);
                    if (it.trecho) {
                        const trEl = document.createElement('code');
                        trEl.style.cssText = 'font-family:Consolas,monospace;font-size:10px;color:#cbd5e1;opacity:0.9;';
                        trEl.textContent = it.trecho;
                        txtBox.appendChild(trEl);
                    }
                    row.appendChild(txtBox);
                    if (it.alvoTipo && typeof ide.navegarParaApontamentoParser === 'function') {
                        const btnIr = document.createElement('button');
                        btnIr.type = 'button';
                        btnIr.textContent = '➜ Ir ao item';
                        btnIr.style.cssText = `padding:3px 8px;border-radius:4px;border:1px solid ${ehErr ? '#f87171' : '#fbbf24'};background:${ehErr ? '#991b1b' : '#92400e'};color:#ffffff;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap;`;
                        btnIr.addEventListener('click', () => {
                            ov.remove();
                            ide.navegarParaApontamentoParser(it);
                        });
                        row.appendChild(btnIr);
                    }
                    card.appendChild(row);
                });
            }
            /* Exibe desmontagem legível do Bytecode IR otimizado (Camada 3) para auditoria técnica */
            if (res.disassemblyIr) {
                const detIr = document.createElement('details');
                detIr.style.cssText = 'margin-top:6px;border:1px solid #334155;border-radius:6px;padding:6px 8px;background:#020617;';
                const sumIr = document.createElement('summary');
                sumIr.style.cssText = 'cursor:pointer;font-size:11.5px;font-weight:700;color:#7dd3fc;';
                sumIr.textContent = '🧬 Inspecionar IR Tipada Nível 2 / AST Normalizada (AOT)';
                const preIr = document.createElement('pre');
                preIr.style.cssText = 'margin:6px 0 0;max-height:240px;overflow:auto;font-family:Consolas,monospace;font-size:10.5px;color:#cbd5e1;white-space:pre;';
                preIr.textContent = res.disassemblyIr;
                detIr.append(sumIr, preIr);
                card.appendChild(detIr);
            }
            ov.appendChild(card);
            ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
            (document.documentElement || document.body).appendChild(ov);
        }

        abrirModalEspecificacaoFormalJg() {
            const ide = this.ide;
            const ant = document.getElementById('jusgov-studio-modal-spec-jg'); if (ant) ant.remove();

            /* Catalogo exaustivo estruturado da Linguagem Marca (.marca / .md) 100% em PT-BR com busca e filtro por categoria */
            const secoesCatalogo = [
                {
                    id: 'metadados',
                    titulo: 'Metadados & Multicontexto',
                    itens: [
                        ['- data: DD/MM/AAAA HH:MM:SS', 'Cabeçalho do contexto', 'Data canônica do script. Exibida no Studio e no tooltip do popup; se superior à versão ativa, executa stop + cleanup + reload automático.'],
                        ['- escopo: global | local', 'global_browser | guia_mestre', 'global = instância única no navegador (transfere ministatus para filha se a mãe fechar); local = 1 instância independente e numerada por guia-mãe, isolando guias manuais.'],
                        ['- partida: auto | manual', 'auto_url | manual_guia', 'auto = inicia automaticamente ao abrir/navegar para URL do contexto (fica "dormindo" sem guia aberta); manual = inicia somente pelo Play.'],
                        ['FX(...) [DESCONTINUADO]', 'PROIBIDO', 'Removido definitivamente do motor; bloqueado pelo validador de sintaxe (alerta amarelo). Substitua por funções nativas e esperas por evento.']
                    ]
                },
                {
                    id: 'escopos',
                    titulo: 'Escopos, Variáveis & Tipagem',
                    itens: [
                        ['global.<nome>', 'Escopo Global', 'Variável compartilhada entre todas as automações e guias durante a sessão do navegador.'],
                        ['ctx.<nome> / ide.<nome>', 'Escopo de Contexto', 'Estado isolado da instância da automação (guia-mãe e suas guias filhas); limpo no stop/cleanup.'],
                        ['local.<nome> / var <nome>', 'Escopo Local', 'Variável exclusiva do método ou subfluxo atual; descartada ao retornar.'],
                        ['Tipos Canônicos', 'string | number | boolean | date | list | record | table | tabRef', 'Tipagem explícita no Studio e na tabela ## Propriedades e Estado Inicial.'],
                        ['bind(ide.VAR, obj.Id[1], "Text", event="auto", onError="zerar"|"manter_anterior")', 'Vínculo DOM (somente leitura)', 'Sincroniza automaticamente variável de contexto com elemento DOM e bloqueia sobrescrita acidental.']
                    ]
                },
                {
                    id: 'esperas',
                    titulo: 'Esperas por Evento',
                    itens: [
                        ['aguardarElementos(alvo, todos=false, apenasVisiveis=true, timeoutMs=15000, estabilizacaoMs=250)', 'Retorna boolean / { ok, elementos }', 'Observa mutações via MutationObserver e aguarda estabilização do DOM antes de cliques críticos (evita guias em branco).'],
                        ['aguardarAberturaJanela(filtroUrlOuTitulo, timeoutMs=15000)', 'Retorna { tabId, url, title }', 'Aguarda reativamente o evento janela_aberta sem polling cego.'],
                        ['aguardarCarregamentoPagina(timeoutMs=20000, estabilizacaoMs=200)', 'Retorna boolean / { ok, readyState }', 'Aguarda readyState === "complete", ausência de .loaderWrapper visíveis e estabilização do DOM.'],
                        ['dom.waitMount / dom.waitChange / dom.waitGone(obj, timeoutMs)', 'Retorna boolean', 'Esperas reativas de montagem, alteração de texto ou desaparecimento via MutationObserver.'],
                        ['net.afterAction(urlMatch, timeoutMs) { ... }', 'Retorna resposta/status', 'Aguarda requisição de rede disparada pelo bloco interno sem usar pausas fixas.']
                    ]
                },
                {
                    id: 'fluxo',
                    titulo: 'Fluxo, Concorrência & Erros',
                    itens: [
                        ['if (cond) { } else if (c2) { } else { }', 'Condicional', 'Ramificação determinística; aceita web.exists(obj.Id), !isBlank(v), comparações e regex.'],
                        ['switch (expr) { case == "A": case contains("B"): case startsWith(">"): case regex("..."): default: }', 'Seleção múltipla', 'Avaliação ordenada com operadores de igualdade, substring, prefixo, regex e vazio.'],
                        ['while (cond) max=50 { } / for (var item in lista) { }', 'Laços seguros', 'Laços com limite máximo anti-loop infinito e suporte a break / continue / checkStop().'],
                        ['try "Nome" onError="continue"|"ignore" { } catch (err) { } finally { }', 'Tratamento de erros', 'Captura exceções sem derrubar o ciclo da automação.'],
                        ['retry(times=3, waitMs=1000, backoff="exponential") { } onFail (err) { }', 'Retentativa declarativa', 'Repete bloco instável com backoff progressivo.'],
                        ['parallel(modo="allSettled", timeoutMs=30000) { branch { } branch { } }', 'Execução paralela', 'Executa ramos independentes simultaneamente com timeout global.'],
                        ['with lock(ide.s_Lock, "exclusive") { }', 'Exclusão mútua', 'Previne colisão entre gatilhos reativos concorrentes sobre a mesma tela.'],
                        ['scope("chave") { spawn("w1") { } } / scope.cancel("chave:*")', 'Escopos canceláveis', 'Aborta imediatamente rotinas pendentes ao trocar de processo ou clicar rapidamente.']
                    ]
                },
                {
                    id: 'webdom',
                    titulo: 'Web, DOM & Multi-Guia',
                    itens: [
                        ['web.click / web.fill / web.check / web.hover / web.sendKeys(obj, ...)', 'Interação DOM', 'Opera atravessando iframes same-origin automaticamente via >> e cadeia de prioridades (1, 2, 3...).'],
                        ['web.text / web.number / web.count / web.readAll / web.exists / web.hasNumber(obj)', 'Leitura DOM', 'Extrai texto, números, contagens ou coleções com suporte a índices obj.Id[1], [last] e :eq(N).'],
                        ['web.clickMatching(obj, regex, attr, ignoreCase, limit) / web.clickText(obj, txt, mode="cascata")', 'Clique semântico', 'Localiza e clica em itens dinâmicos por expressão regular ou texto visível em cascata.'],
                        ['ui.ensureOpen(btnObj, indObj, timeoutMs) / ui.ensureClosed(...)', 'Idempotência UI', 'Garante painel aberto ou fechado sem sofrer duplo clique acidental.'],
                        ['tab.check(url, obj, regex, expected, mode) / tab.action(url, ..., action="clickAndClose")', 'Controle Multi-Guia', 'Inspeciona e executa ações em guias filhas (ex.: URL parcial da guia filha) controladas pela guia-mãe.'],
                        ['tab.current / tab.list / tab.focus / tab.close / tab.on(ref) { } / tab.background(ref) { }', 'Gestão de Guias', 'Gerencia guias filhas rastreadas sem interferir em guias manuais abertas pelo usuário.']
                    ]
                },
                {
                    id: 'sigilos_condicoes',
                    titulo: 'Símbolos de Tipo ($Var, @Obj, #Janela, funcao()), Waits & Condições',
                    itens: [
                        ['$Variavel | @Objeto | #Janela | %Evento | funcao()', 'Sigilos Canônicos', 'Padrão exibido e gerado pelo Studio (sempre com () em funções mesmo sem parâmetros, @ em objetos e $ em variáveis). A importação/execução aceita obrigatoriamente COM ou SEM símbolos e sem diferenciar maiúsculas/minúsculas.'],
                        ['await ide.wait(500); | waitMs($ms); | wait 300', 'Wait em Milissegundos', 'Espera obrigatória em milissegundos suportada em todos os motores, aceitando número literal ou variável/expressão.'],
                        ['@Objeto.exists | !@Objeto.exists | web.exists(@Objeto) | tab.exists("url") | window.exists(#Janela)', 'Existência de Objetos e Janelas', 'Verifica presença/ausência de elementos DOM (inclusive Shadow DOM/iframes), subtelas ativas e guias abertas no navegador.'],
                        ['$A = funcaoX(); | $A = $X = $Y; | $A = Z() = H(); | $A = Z() === H();', 'Variáveis com Condições e Funções', 'Atribui diretamente resultados de funções (inclusive assíncronas) e comparações booleanas a variáveis (aceitando =, == e === em condições).']
                    ]
                },
                {
                    id: 'jsts_tradutores',
                    titulo: 'JS/TS Avançado (code, do..while), Tradutores & Diff',
                    itens: [
                        ['code { const { a, b = 1 } = obj; const arr = lista.filter(x => x > 0); }', 'Bloco JS/TS Seguro', 'Executa trechos JavaScript/TypeScript avançados (optional chaining ?., nullish ??, ternário ? :, template literals, destructuring, spread, arrow functions e anotações TS) 100% MV3-safe sem eval.'],
                        ['do { ... } while (condicao) max=100;', 'Laço do..while', 'Garante execução de ao menos 1 iteração antes de testar a condição, com suporte a expressões JS/TS nativas.'],
                        ['parametrosEntrada: a: string, b?: number = 10, ...resto: string[]', 'Parâmetros Estendidos', 'Suporta tipagem inline estilo TypeScript, parâmetros opcionais (?), valores padrão e rest parameters.'],
                        ['Tradutores Multi-Linguagem (Importar / Compilar)', '8 Linguagens', 'Importação e tradução automática de JavaScript, TypeScript, Python (indentação → chaves), C++, Java, C#, VBScript, Pascal e Marca para o padrão JavaScript OO estendido.'],
                        ['Importação Parcial (Padrão) + Sobrescrever + Diff Nativo', 'Merge / Diff IA', 'Importar arquivos .md/.diff ou colar respostas de IA externa mescla apenas os trechos enviados sem apagar o restante, suporta Unified Diff (@@) e Diff sintético (-/+), e oferece opção explícita de Sobrescrever Tudo.']
                    ]
                },
                {
                    id: 'observadores_reativos',
                    titulo: 'Observadores Reativos Zero-Polling (Auto-Refresh de Variáveis)',
                    itens: [
                        ['dom.watchObject(@Id, { var: "v_X", prop: "Text", regex: "...", onRefresh: "rotina" })', 'Observer 2 Níveis', 'Observa aparecimento via Observer global e anexa MutationObserver direcionado no nó encontrado para dar refresh automático na variável vinculada (zero setInterval).'],
                        ['await dom.waitAndSync(@Id, "v_X", "Text", 15000)', 'Aguardar + Sincronizar', 'Aguarda reativamente o objeto existir no DOM/Iframe/Shadow DOM e atualiza imediatamente a variável associada sem pausas fixas.'],
                        ['dom.refreshBindings(@Id?)', 'Refresh Sob Demanda', 'Força releitura imediata das variáveis vinculadas ao objeto ou a todos os objetos observados.'],
                        ['dom.unwatchObject($id) / dom.unwatchAll()', 'Encerrar Observação', 'Desconecta observadores específicos ou todos os ativos, liberando memória.']
                    ]
                },
                {
                    id: 'web_moderno',
                    titulo: 'Web Moderno (CSS/XPath, Shadow DOM, Eventos, DOM APIs)',
                    itens: [
                        ['CSS Moderno: :has(), :is(), :where(), [id^="..."], [id$="..."], [class*="..."]', 'Seletor CSS', 'Seletores de pai (:has), agrupamento sem elevar especificidade (:is/:where) e correspondência parcial de atributos.'],
                        ['XPath Moderno: //button[contains(normalize-space(), "...")] | //span[text()="..."]/ancestor::tr//button', 'Seletor XPath', 'Busca por texto normalizado e navegação reversa na árvore DOM (ancestor::, ..), funcionando em Document, iframes e Shadow DOM.'],
                        ['host >>> interno | await web.shadow(host, sel) | await web.inFrame(iframe, sel, acao?)', 'Shadow DOM & Iframes', 'Travessia profunda de #shadow-root abertos aninhados, iframes same-origin (com detecção segura de cross-origin) e MutationObserver automático em Shadow DOM.'],
                        ['await web.pointerClick(@obj) | await web.dispatch(@obj, tipo, { bubbles: true, composed: true })', 'Eventos Realistas', 'Disparo de PointerEvent + MouseEvent + InputEvent + CustomEvent com composed: true e setter nativo de protótipo para React, Angular, Vue e Web Components.'],
                        ['web.rect(@obj) | web.isVisible(@obj) | web.isObscured(@obj)', 'DOMRect & Sobreposição', 'Coordenadas getBoundingClientRect(), visibilidade computada, viewport e detecção de sobreposição via elementFromPoint.'],
                        ['web.dataset(@obj, chave?) | web.setDataset(@obj, chave, valor)', 'Dataset (data-*)', 'Leitura e escrita direta no objeto elemento.dataset mapeando atributos data-* para camelCase.'],
                        ['dom.metaSet(@obj, k, v) / metaGet(@obj, k) | dom.markSeen(@obj, tag?) / isSeen(@obj, tag?)', 'WeakMap & WeakSet', 'Associação de metadados e rastreamento de nós DOM processados com coleta automática de memória (zero memory leak).']
                    ]
                },
                {
                    id: 'paradigmas',
                    titulo: 'JavaScript OO, Autômatos & Multi-Paradigma',
                    itens: [
                        ['Padrão Oficial: Marca em Inglês (```marca)', 'Saída Padrão do Studio', 'Todo código gerado pelo Studio e salvo em .md utiliza a pseudolinguagem Marca tipada em inglês ($Var, @Obj, #Win, %Evt, func(), waitForElements, waitForPageLoad). O intermediador traduz automaticamente Python, JS, TS, VBScript, C, C++, Pascal, Pascal OO, C#, Java, Power Automate, CSS, MD e JSON.'],
                        ['await fsm.define(id, { inicial, estados }) / transition(id, ev) / state(id) / can(id, ev)', 'Statecharts / FSM', 'Máquinas de Estados Finitos previsíveis com guardas condicionais, hooks onEnter/onExit, histórico e FSM de protocolo de rede (IDLE -> REQUESTING -> COMPLETED|FAILED -> CLOSED).'],
                        ['schema.validate(dados, jsonSchema)', 'Autômato JSON Schema', 'Validação estrutural formal (type, required, enum, pattern Regex, min/max, objetos aninhados) para formulários, payloads e saídas de IA/LLM.'],
                        ['signal.create(nome, val) / get(nome) / set(nome, val)', 'Reativo (FRP / Signals)', 'Fluxos de dados reativos com propagação automática para estados derivados (zero polling).'],
                        ['fn.map / filter / reduce / unique / sortBy / freeze / pick / omit', 'Funcional (PF)', 'Transformações puras e imutáveis de coleções sem efeitos colaterais.']
                    ]
                },
                {
                    id: 'stdlib',
                    titulo: 'StdLib, Tabelas & Diálogos',
                    itens: [
                        ['Concat(a, b, ...) / "a" + "b" / "123abc456" - "abc" - "6" + "r"', 'Álgebra de Strings', 'Concatenação (+ e Concat/Concatenar recursivo com variáveis e funções) e subtração de substrings (- e str.remove), suportando aspas duplas "" e simples \'\'.'],
                        ['str.trim / lower / upper / len / split / join / contains / startsWith / endsWith / slice / replace', 'Manipulação de texto', 'Biblioteca pura de strings sem dependência de JavaScript arbitrário.'],
                        ['regex.parse / match / matchAll / replace / escape', 'Expressões regulares', 'Extração estruturada de códigos, datas, marcadores e padrões de texto.'],
                        ['math.int / floor / ceil / mod / min / max / abs', 'Matemática', 'Operações numéricas seguras com proteção contra NaN.'],
                        ['date.today / now / parse(str, "dd/MM/yyyy", "pt-BR") / diff(d1, d2, "days") / compare(d1, d2)', 'Datas', 'Cálculo de prazos, diferenças em dias e comparação cronológica.'],
                        ['table.<id>.search / lookup / first / append', 'Tabelas declarativas', 'Consulta e atualização de matrizes definidas no contexto (.md).'],
                        ['dialog.message / input / select / form(screenId) | clipboard.get / set', 'Interação com usuário', 'Exibe formulários declarativos e interage com a área de transferência.'],
                        ['isBlank / isError / isBlankOrError / coalesce / toString / toNumber / toInt / toBoolean', 'Coerção e guarda', 'Funções de verificação segura de valores nulos, vazios ou tipados.']
                    ]
                }
            ];

            const montarTextoPlano = (catFiltro = 'TODAS', termoBusca = '') => {
                const q = String(termoBusca || '').trim().toLowerCase();
                const linhas = ['# Catálogo Exaustivo — Linguagem Marca (.marca / .md)', ''];
                secoesCatalogo.forEach((sec) => {
                    if (catFiltro !== 'TODAS' && sec.id !== catFiltro) return;
                    const filtrados = sec.itens.filter((it) => !q || it.some((c) => String(c).toLowerCase().includes(q)));
                    if (filtrados.length === 0) return;
                    linhas.push(`## ${sec.titulo}`);
                    filtrados.forEach(([assinatura, retorno, desc]) => {
                        linhas.push(`- \`${assinatura}\`  [${retorno}]`);
                        linhas.push(`  ${desc}`);
                    });
                    linhas.push('');
                });
                return linhas.join('\n');
            };

            const ov = dom('div', { position: 'fixed', inset: '0', zIndex: '2147483646', background: 'rgba(2, 6, 23, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px' });
            ov.id = 'jusgov-studio-modal-spec-jg'; ov.setAttribute('data-jusgov-ignore', 'true');
            const card = dom('div', { width: '100%', maxWidth: '940px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', gap: '8px', background: '#0f172a', border: '1px solid #8b5cf6', borderRadius: '10px', padding: '14px', color: '#f8fafc', boxShadow: '0 16px 40px rgba(0,0,0,0.65)' });
            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            topo.appendChild(dom('strong', { color: '#e9d5ff', fontSize: '13.5px' }, '📘 Catálogo Exaustivo Interativo — Linguagem Marca (.marca)'));
            const btns = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap' });

            let catAtiva = 'TODAS';
            const barraFiltro = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' });
            const inpBusca = document.createElement('input');
            inpBusca.type = 'search';
            inpBusca.placeholder = 'Filtrar função, parâmetro, escopo ou evento (ex.: aguardar, global, tab, retry)...';
            inpBusca.style.cssText = 'flex: 1; min-width: 220px; padding: 5px 9px; border-radius: 6px; border: 1px solid #334155; background: #020617; color: #f8fafc; font-size: 11.5px;';
            barraFiltro.appendChild(inpBusca);

            const faixaCats = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
            const listaVisual = dom('div', { flex: '1', minHeight: '360px', maxHeight: '58vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', padding: '8px', background: '#020617', border: '1px solid #334155', borderRadius: '6px' });

            const renderizarCatalogo = () => {
                listaVisual.textContent = '';
                const q = String(inpBusca.value || '').trim().toLowerCase();
                let totalEncontrados = 0;
                secoesCatalogo.forEach((sec) => {
                    if (catAtiva !== 'TODAS' && sec.id !== catAtiva) return;
                    const itens = sec.itens.filter((it) => !q || it.some((c) => String(c).toLowerCase().includes(q)));
                    if (itens.length === 0) return;
                    totalEncontrados += itens.length;
                    const bl = dom('div', { display: 'flex', flexDirection: 'column', gap: '4px' });
                    bl.appendChild(dom('div', { fontSize: '11.5px', fontWeight: '800', color: '#c4b5fd', borderBottom: '1px solid #1e293b', paddingBottom: '2px' }, sec.titulo));
                    itens.forEach(([assinatura, retorno, desc]) => {
                        const row = dom('div', { padding: '5px 7px', borderRadius: '5px', background: '#0f172a', border: '1px solid #1e293b', display: 'flex', flexDirection: 'column', gap: '2px' });
                        const hdr = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
                        const cod = dom('code', { color: assinatura.includes('DESCONTINUADO') ? '#fca5a5' : '#7dd3fc', fontFamily: 'Consolas, monospace', fontSize: '11px', fontWeight: '700' }, assinatura);
                        const ret = dom('span', { fontSize: '10px', padding: '1px 5px', borderRadius: '4px', background: '#1e293b', color: '#fde68a', fontFamily: 'Consolas, monospace' }, retorno);
                        hdr.append(cod, ret);
                        const dEl = dom('div', { fontSize: '11px', color: '#cbd5e1', lineHeight: '1.35' }, desc);
                        row.append(hdr, dEl);
                        bl.appendChild(row);
                    });
                    listaVisual.appendChild(bl);
                });
                if (totalEncontrados === 0) {
                    listaVisual.appendChild(dom('div', { color: '#94a3b8', fontSize: '11.5px', fontStyle: 'italic', padding: '10px' }, 'Nenhum item encontrado para este filtro.'));
                }
            };

            const botoesCat = [];
            [{ id: 'TODAS', titulo: 'Tudo' }].concat(secoesCatalogo).forEach((sc) => {
                const bc = dom('button', { padding: '3px 7px', borderRadius: '5px', border: '1px solid #334155', background: sc.id === 'TODAS' ? '#4c1d95' : '#0f172a', color: '#e2e8f0', fontSize: '10.5px', cursor: 'pointer' }, sc.titulo);
                bc.type = 'button';
                bc.addEventListener('click', () => {
                    catAtiva = sc.id;
                    botoesCat.forEach((x) => { x.el.style.background = (x.id === catAtiva) ? '#4c1d95' : '#0f172a'; });
                    renderizarCatalogo();
                });
                botoesCat.push({ id: sc.id, el: bc });
                faixaCats.appendChild(bc);
            });
            inpBusca.addEventListener('input', renderizarCatalogo);
            renderizarCatalogo();

            const baixarSpec = async (arqNome, rotulo) => {
                try {
                    const urlExt = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
                        ? chrome.runtime.getURL('src/mod-automate/specs/' + arqNome)
                        : ('../mod-automate/specs/' + arqNome);
                    const r = await fetch(urlExt);
                    const conteudo = (r && r.ok) ? await r.text() : montarTextoPlano('TODAS', '');
                    const blob = new Blob([conteudo], { type: 'text/markdown;charset=utf-8' });
                    const urlB = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = urlB; a.download = arqNome;
                    (document.documentElement || document.body).appendChild(a); a.click(); a.remove();
                    setTimeout(() => URL.revokeObjectURL(urlB), 1000);
                    ide.avisoTexto = 'Download iniciado: ' + rotulo; ide.avisoTipo = 'ok'; ide.renderizar();
                } catch (_) {
                    ide.avisoTexto = 'Falha ao baixar ' + arqNome; ide.avisoTipo = 'erro'; ide.renderizar();
                }
            };
            btns.appendChild(ide._btnIde('⬇ Linguagem Marca', '#0f766e', '#ffffff', () => baixarSpec('17_ESPECIFICACAO_LINGUAGEM_MARCA.md', 'Linguagem Marca')));
            btns.appendChild(ide._btnIde('⬇ Formato .md', '#0369a1', '#ffffff', () => baixarSpec('18_ESPECIFICACAO_FORMATO_MD_MARCA.md', 'Formato .md')));
            btns.appendChild(ide._btnIde('⬇ Formato .json', '#1d4ed8', '#ffffff', () => baixarSpec('19_ESPECIFICACAO_FORMATO_JSON_MARCA.md', 'Formato .json')));
            btns.appendChild(ide._btnIde('📋 Copiar Catálogo p/ IA', '#6d28d9', '#ffffff', async () => {
                const textoCompleto = montarTextoPlano('TODAS', '');
                try { await navigator.clipboard.writeText(textoCompleto); } catch (_) { }
                ide.avisoTexto = 'Catálogo exaustivo da Linguagem Marca copiado!'; ide.avisoTipo = 'ok'; ide.renderizar();
            }));
            btns.appendChild(ide._btnIde('Fechar', '#334155', '#e2e8f0', () => ov.remove()));
            topo.appendChild(btns);
            card.appendChild(topo);
            card.appendChild(barraFiltro);
            card.appendChild(faixaCats);
            card.appendChild(listaVisual);
            ov.appendChild(card); ov.addEventListener('click', (ev) => { if (ev.target === ov) ov.remove(); });
            (document.documentElement || document.body).appendChild(ov);
        }

        abrirModalPromptIaExterna(ctx, cmdOpcional) {
            const ide = this.ide;
            const ant = document.getElementById('jusgov-studio-modal-ia'); if (ant) ant.remove();
            const parserMd = ide._obterParserMd();
            const pacoteCtx = { variaveisGlobaisPreDefinidas: ide.obterTodasGlobaisPreDefinidas(), variaveisPadrao: (ctx.estadoInicial && ctx.estadoInicial.variaveis) || {}, contextos: [Object.assign({}, clonar(ctx), { repositorioObjetos: ide.obterObjetosContexto(ctx), comandosInternos: cmdOpcional ? [clonar(cmdOpcional)] : ide.obterComandosContexto(ctx) })] };
            const mdAtual = parserMd ? parserMd.serializarDadosParaMarkdown(pacoteCtx) : '';
            const cabGuia = [
                'Você é um especialista na linguagem Literate RPA .md + JavaScript/TypeScript OO Estendido do motor JusGovBR (Chrome MV3).',
                'IMPORTAÇÃO INTELIGENTE: Por padrão o Studio faz MERGE PARCIAL (você pode retornar APENAS os métodos/objetos/trechos alterados, ou um bloco ```diff / linhas -antigo +novo, sem precisar reenviar o arquivo inteiro).',
                'REGRAS E PRIMITIVAS COMPLETAS (Sintaxe JS/TS Ultra-Expandida):',
                '- CONVENÇÃO VISUAL DE SIGILOS (padrão gerado pelo Studio; aceita com ou sem símbolo e 100% case-insensitive): $Variavel (`$v_Flag`), @Objeto (`@Obj_Botao`), #Janela (`#Win_Tela`), %Evento (`%Evt_X`) e funções SEMPRE com `()` (`ide.funcao()`). Suporta `wait(ms)`, `@Obj.exists`, `tab.exists("url")`, `window.exists(#Win)` e variáveis com condições/funções (`$A = funcaoX()`, `$A = $X = $Y`, `$A = Z() = H()`).',
                '- Padrão OFICIAL gerado: Pseudolinguagem Marca tipada em inglês em blocos ```marca (`ide.prop`, `await ide.metodo()`, `===`, `!==`, `?.`, `??`, `? :`, `` `template ${x}` ``, `const { a } = obj`, parâmetros opcionais `p?: number = 10`, `do { ... } while (cond);`, e blocos `code { ... }` para JS/TS avançado).',
                '- Tradutores na importação/compilação: aceita nativamente JavaScript, TypeScript, Python, C++, Java, C#, VBScript, Pascal, Marca e formato DIFF (unified @@ ou -/+).',
                '- Suporte Web Moderno completo: CSS (:has(), :is(), :where(), ^=/$=/ *=), XPath (normalize-space(), ancestor::), Shadow DOM (host >>> interno, ide.web.shadow/shadowAll, MutationObserver em shadowRoot), Iframes (ide.web.inFrame), Eventos realistas (ide.web.pointerClick, ide.web.dispatch com bubbles+composed:true), DOMRect (ide.web.rect/isVisible/isObscured), Dataset (ide.web.dataset/setDataset) e WeakMap/WeakSet sem memory leak (ide.dom.metaSet/metaGet/markSeen/isSeen).',
                '- Paradigmas nativos suportados em todos os níveis: POO (`ide.*`), Eventos (`ide.event.*`), Funcional (`ide.fn.map/filter/reduce/unique/sortBy/freeze`), Reativo (`ide.signal.create/get/set`), Statecharts/FSM (`ide.fsm.define/transition/state/can`), JSON Schema (`ide.schema.validate`) e Declarativo/Imperativo. Nunca use eval/new Function.',
                '- Objetos DOM atravessam iframes same-origin automaticamente, suportam ${ide.var} e :eq(N).',
                '- Expressões/Estado: ide.x = "val", ide.n += 1, ide.n -= 1, isBlank/isEmpty/Trim/Upper/Lower/Len/Contains/StartsWith/EndsWith/Sum/Min/Max/Int/Round/Number/Text/If/Coalesce/Switch.',
                '- Fluxo/Concorrência: if (cond) { } else if (c2) { } else { }, if (web.exists(obj.id)) { }, if (!web.exists(obj.id)) { }, switch ("${ide.v}") { case "A": case ~"Contem": case ^"Pref": default: }, while (cond) max=50 { }, for (it of ide.lista) { }, for (i = 0..10) { }, try "Nome" onError="continue" { } catch (v_Erro) { }, parallel(modo="allSettled", timeoutMs=25000) { branch { ... } branch { ... } }, with lock(ide.s_Lock, "intent_write") { }, off <stmt>, break, continue, checkStop(), return x, stop("msg").',
                '- Chamadas: ide.metodo(), ide.r = ide.metodo(), async ide.metodoParalelo().',
                '- Eventos e Vínculos DOM (sempre sintaxe Marca em inglês): gatilhos ao_abrir_pagina | ao_carregar_frame | ao_carregar_parte | ao_existir_objeto | ao_ocultar_objeto | ao_evento_objeto | ao_mudar_titulo | ao_mutar_dom; bind(ide.NPROC, obj.processoPublico[1], "Text", event="auto"); índices obj.id[1], obj.id[2], obj.id[last] e curingas <a class="processo-publico *">.',
                '- Web/DOM: subtela.read("id"), status("txt"), wait(300), web.click(obj.id[1]), ide.ok = web.check(obj.id), web.fill(obj.id, "txt"), ide.t = web.text(obj.id[1]), ide.n = web.number(obj.divContador), ide.qtd = web.count(obj.itens), ide.temN = web.hasNumber(obj.div), ide.tit = web.title(), ide.arr = web.readAll(obj.id), web.clickMatching(obj.id, "${ide.rx}", atributo="title"), web.clickText(obj.menu, "txt"), web.hover(obj.id), web.sendKeys("Enter", objeto=obj.id), web.navigate("url"), web.wait(obj.id, 8000), web.waitGone(obj.spinner, 12000), web.waitContent("txt"), ide.ok = web.contains("txt").',
                '- Multi-Guia: ide.ok = tab.check("url", obj.id, regex="(...)", esperado="${ide._Proc}", modo="igual"), tab.action("url", objeto="id", esperado="${ide._Proc}", modo="diferente", acao="clicar_e_fechar", objetoAcao="idBtn", seVar="v_Flag").',
                '- Utilitários & StdLib Marca: str.trim/lower/upper/len/split/join/contains/startsWith/endsWith/indexOf/slice/left/right/replace; regex.parse/match/matchAll/replace/escape; math.int/floor/ceil/mod/min/max/abs; date.today/now/parse("dd/MM/yyyy","pt-BR")/diff/compare; table.<id>.search/lookup/first/append; isBlank/isError/isBlankOrError/coalesce/toString/toNumber/toInt/toBoolean.',
                '- Motor Reativo Marca v2 (ZERO polling / ZERO magia implícita): dom.waitChange / dom.waitMount / dom.waitGone / dom.onMount / dom.onChange (MutationObserver); net.afterAction(urlMatch, timeoutMs); ui.ensureOpen / ui.ensureClosed (idempotentes anti-duplo-clique); event.emit / event.wait; scope("chave") / scope.cancel("padrao:*") / spawn(..., detached=true); tab.background / tab.on / tab.waitFocus; host.hasCapability; runtime.isRunning("main").',
                '- Seletores & Vínculos DOM: suporte a cadeia de prioridades (1,2,3...), travessia cross-iframe >>, [attr@="regex"], [text@="regex"], :eq(N), web.clickText(..., modo="cascata"), web.clickMatching(..., limite=1). Cada vínculo DOM possui política individualizada aoFalhar ("zerar" | "manter_anterior") e sincroniza automaticamente ao atualizar o objeto.',
                '', '--- CÓDIGO .MD ATUAL (' + (cmdOpcional ? ('Rotina: ' + cmdOpcional.id) : ('Contexto: ' + ctx.id)) + ') ---', mdAtual, '', '--- MEU PEDIDO PARA A IA ---', '[Descreva aqui o que deseja criar ou alterar]'
            ].join('\n');

            const ov = dom('div', { position: 'fixed', inset: '0', zIndex: '2147483646', background: 'rgba(2, 6, 23, 0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px' });
            ov.id = 'jusgov-studio-modal-ia'; ov.setAttribute('data-jusgov-ignore', 'true');
            const card = dom('div', { width: '100%', maxWidth: '880px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', gap: '8px', background: '#0f172a', border: '1px solid #8b5cf6', borderRadius: '10px', padding: '14px', color: '#f8fafc', boxShadow: '0 16px 40px rgba(0,0,0,0.65)' });
            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            topo.appendChild(dom('strong', { color: '#e9d5ff', fontSize: '13.5px' }, '🤖 Modelo Completo da Linguagem Marca (.md) p/ IA Externa'));
            const btns = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' });
            const txt = dom('textarea', { width: '100%', minHeight: '360px', flex: '1', padding: '10px', background: '#020617', color: '#fde68a', border: '1px solid #334155', borderRadius: '6px', fontFamily: 'Consolas, monospace', fontSize: '11.5px', lineHeight: '1.4', boxSizing: 'border-box' });
            txt.value = cabGuia;

            const selDialetoIa = dom('select', { padding: '4px 7px', borderRadius: '5px', border: '1px solid #475569', background: '#1e293b', color: '#f8fafc', fontSize: '11px' });
            [
                ['auto', '🌐 Auto (JS/TS/Py/C++/Java/C#/Diff)'],
                ['javascript', 'JavaScript OO'], ['typescript', 'TypeScript'], ['python', 'Python'],
                ['cpp', 'C++'], ['java', 'Java'], ['csharp', 'C#'], ['vbscript', 'VBScript'],
                ['pascal', 'Pascal'], ['diff', '± Diff (Patch)']
            ].forEach(([v, r]) => { const o = document.createElement('option'); o.value = v; o.textContent = r; selDialetoIa.appendChild(o); });

            let sobrescreverTudoIa = false;
            const btnModoMerge = ide._btnIde('🧩 Mesclar Parcial', '#0e7490', '#ffffff', () => {
                sobrescreverTudoIa = !sobrescreverTudoIa;
                btnModoMerge.textContent = sobrescreverTudoIa ? '♻️ Sobrescrever Tudo' : '🧩 Mesclar Parcial';
                btnModoMerge.style.background = sobrescreverTudoIa ? '#991b1b' : '#0e7490';
                btnModoMerge.title = sobrescreverTudoIa
                    ? 'Atenção: substituirá todo o contexto atual pelo código colado'
                    : 'Padrão seguro: mescla apenas os trechos presentes ou aplica Diff sem apagar o restante';
            });
            btnModoMerge.title = 'Padrão seguro: mescla apenas os trechos presentes ou aplica Diff sem apagar o restante';

            btns.appendChild(selDialetoIa);
            btns.appendChild(btnModoMerge);
            btns.appendChild(ide._btnIde('📋 Copiar p/ IA', '#6d28d9', '#ffffff', async () => { try { await navigator.clipboard.writeText(txt.value); } catch (_) { txt.select(); document.execCommand('copy'); } ide.avisoTexto = 'Prompt completo JS/TS + código .md copiado!'; ide.avisoTipo = 'ok'; ide.renderizar(); }));
            btns.appendChild(ide._btnIde('📥 Compilar / Aplicar', '#059669', '#ffffff', async () => {
                if (!parserMd) return;
                let bruto = txt.value.trim();
                const dicaLang = selDialetoIa.value === 'auto' ? '' : selDialetoIa.value;
                const DiffCls = (typeof window !== 'undefined' && window.JusGovMarcaDiffPatcher) || null;
                const ehDiff = Boolean(dicaLang === 'diff' || (DiffCls && DiffCls.ehFormatoDiff(bruto)));
                let notaOp = '';

                if (cmdOpcional && !/^#\s*(?:Contexto|Classe):/im.test(bruto) && !/^##\s+(?:Metodo|Rotina)/im.test(bruto)) {
                    let codigoAlvo = bruto;
                    if (ehDiff && DiffCls) {
                        const codigoAtualRot = (typeof parserMd.serializarPassosParaJavaScriptOO === 'function'
                            ? parserMd.serializarPassosParaJavaScriptOO(cmdOpcional.passos || [], 0, cmdOpcional)
                            : parserMd.serializarPassosParaJg(cmdOpcional.passos || [], 0)).join('\n');
                        const resD = DiffCls.aplicarDiff(codigoAtualRot, bruto);
                        if (!resD.aplicado) {
                            ide.avisoTexto = '⚠ Diff não localizou trechos correspondentes na rotina "' + cmdOpcional.id + '".';
                            ide.avisoTipo = 'erro'; ide.renderizar(); return;
                        }
                        codigoAlvo = resD.textoResultante;
                        notaOp = ' (' + resD.relatorio + ')';
                    }
                    const mFence = codigoAlvo.match(/^```([a-z0-9+#_-]+)?\s*\r?\n([\s\S]*?)```\s*$/i);
                    const langDetect = dicaLang || (mFence && mFence[1]) || '';
                    const limpoCod = mFence ? mFence[2] : codigoAlvo.replace(/^```[a-z0-9+#_-]*\s*/i, '').replace(/```\s*$/, '');
                    ide.empilharUndoComando();
                    const novosPassos = parserMd.compilarBlocoJgParaPassos(limpoCod.split(/\r?\n/), langDetect);
                    cmdOpcional.passos = (!sobrescreverTudoIa && !ehDiff && Array.isArray(cmdOpcional.passos) && /^\s*\/\/\s*APPEND\b/i.test(limpoCod))
                        ? cmdOpcional.passos.concat(novosPassos)
                        : novosPassos;
                    ide.marcarComandoSujo(); ov.remove();
                    ide.avisoTexto = 'Código traduzido e compilado em "' + cmdOpcional.id + '"' + notaOp + '! Clique em Salvar (Ctrl+S).';
                    ide.avisoTipo = 'ok'; ide.renderizar(); return;
                }

                if (ehDiff && DiffCls) {
                    const resDMd = DiffCls.aplicarDiff(mdAtual, bruto);
                    if (!resDMd.aplicado) {
                        ide.avisoTexto = '⚠ Diff não casou no documento .md do contexto "' + ctx.id + '".';
                        ide.avisoTipo = 'erro'; ide.renderizar(); return;
                    }
                    bruto = resDMd.textoResultante;
                    notaOp = ' (' + resDMd.relatorio + ')';
                } else if (!/^#\s*(?:Contexto|Classe):/im.test(bruto)) {
                    if (/^##\s+/m.test(bruto)) {
                        bruto = `# Contexto: ${ctx.id} - ${ctx.nome || ctx.id}\n\n` + bruto;
                    } else {
                        const langTag = dicaLang || 'javascript';
                        bruto = `# Contexto: ${ctx.id} - ${ctx.nome || ctx.id}\n\n## Metodo Primario: Cmd_IA_${Date.now().toString(36).slice(-4)} - Rotina IA\n- gatilho: manual\n\n\`\`\`${langTag}\n${bruto}\n\`\`\`\n`;
                    }
                }

                const resValComp = ide.executarValidacaoSintaxeStudio(bruto, 'compilar');
                if (resValComp && Array.isArray(resValComp.erros) && resValComp.erros.length > 0) {
                    ide.avisoTexto = '⚠ Erros detectados na compilação: ' + resValComp.erros.map((e) => `L${e.linha}: ${e.mensagem}`).join(' | ');
                    ide.avisoTipo = 'erro';
                    ide.renderizar();
                }
                const compilado = parserMd.compilarMarkdownParaDados(bruto);
                if (compilado && Array.isArray(compilado.contextos) && compilado.contextos.length > 0) {
                    const cNovo = compilado.contextos[0];
                    const modoAnexarFinal = !sobrescreverTudoIa;
                    if (typeof ide._mesclarGlobaisImportadas === 'function') ide._mesclarGlobaisImportadas(compilado.variaveisGlobaisPreDefinidas || [], [cNovo]);
                    ide._aplicarContextoImportado(cNovo, ctx.id, ctx.nome, ctx.urlsBase, modoAnexarFinal, false);
                    ide.cacheRascunhosCmd = {}; ide.cacheRascunhosObj = {};
                    ov.remove();
                    await ide.persistirTudo((modoAnexarFinal ? 'Trechos mesclados parcialmente' : 'Contexto sobrescrito integralmente') + ' em "' + ctx.id + '"' + notaOp + '!');
                }
            }));
            btns.appendChild(ide._btnIde('Fechar (Esc)', '#334155', '#e2e8f0', () => ov.remove()));
            topo.appendChild(btns); card.appendChild(topo);
            card.appendChild(dom('div', { fontSize: '11px', color: '#94a3b8' }, 'Guia completo também disponível em docs/16_PROMPT_MODELO_IA_EXTERNA_MARCA.md. Copie para sua IA externa ou cole a resposta aqui e clique em Compilar.'));
            card.appendChild(txt); ov.appendChild(card); ov.addEventListener('click', (ev) => { if (ev.target === ov) ov.remove(); });
            (document.documentElement || document.body).appendChild(ov);
        }
    }

    return JusGovStudioModais;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_studio_modais";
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
            origem: "src/mod-automate/automate-studio-modais.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
