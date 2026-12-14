/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-studio.js
- Hash: 8418252a725ee8b978fecbb498274ca3
- Sign: 11c054637568a0aa29dc24f1e7653d7c057f78f1bd4668d74d0812dc6d370b28
- ============================================================================ */

/*
 * @MAPA-IA:
 * - ADR-021..026 (Árvore sem ambiguidades, Duplicar-como-Base universal, Editor Código Bidirecional, Hash+Sign) | Classe Exportada: JusGovOptionsAutomate (window.JusGovOptionsAutomate)
 * - Dependencia Visual: JusGovOptionsAutomateVisual (automate-studio-visual.js)
 * - Canal: 4. Beta (Isolado - fora de mod-debug ate promocao estavel)
 * - Responsabilidade: Studio Integrado de Automacao v4 - combina Arvore
 *   Hierarquica Condensada multi-nivel (Contexto -> Categoria -> Subtela ->
 *   Item) com Interface Visual Avancada (Mapa Arquitetural em 3 colunas,
 *   Fluxograma de Nos/Bifurcacoes e Modo Split Codigo + Fluxograma), Barra de
 *   Abas Abertas, Undo/Redo, Drag & Drop de passos, Ctrl+S e execucao direta
 *   a partir do Banco de Dados JSON.
 */

(function () {
    'use strict';
const _comEnviarRuntime = (msg, cb) => {
    const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicacaoUi) || null;
    if (com && typeof com.enviarRuntime === 'function') return com.enviarRuntime('ui_studio', msg, cb);
    const env = (msg && typeof msg === 'object') ? Object.assign({}, msg, { owner: msg.owner || 'ui_studio', dataMensagemIso: msg.dataMensagemIso || new Date().toISOString(), viaComunicacao: true }) : msg;
    return (typeof cb === 'function') ? chrome.runtime.sendMessage(env, cb) : chrome.runtime.sendMessage(env);
};
const _comEnviarAba = (tabId, msg, a3, a4) => {
    const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicacaoUi) || null;
    if (com && typeof com.enviarAba === 'function') return com.enviarAba('ui_studio', tabId, msg, a3, a4);
    const env = (msg && typeof msg === 'object') ? Object.assign({}, msg, { owner: msg.owner || 'ui_studio', dataMensagemIso: msg.dataMensagemIso || new Date().toISOString(), viaComunicacao: true }) : msg;
    if (a4 !== undefined) return chrome.tabs.sendMessage(tabId, env, a3, a4);
    if (a3 !== undefined) return chrome.tabs.sendMessage(tabId, env, a3);
    return chrome.tabs.sendMessage(tabId, env);
};

    const CHAVE_CONTEXTOS_USUARIO = 'jusgovAutomateContextosUsuario';
    const CHAVE_COMANDOS_USUARIO = 'jusgovAutomateComandosUsuario';
    const CHAVE_COMANDOS_OVERRIDES = 'jusgovAutomateComandosOverrides';
    const CHAVE_OBJETOS_USUARIO = 'jusgovAutomateObjetosUsuario';
    const CHAVE_GLOBAIS_USUARIO = 'jusgovAutomateGlobaisUsuario';
    const CHAVE_GLOBAIS_OCULTAS = 'jusgovAutomateGlobaisOcultas';
    const CHAVE_VARIAVEIS_USUARIO = 'jusgovAutomateVariaveisUsuario';
    const CHAVE_CONTEXTOS_OCULTOS = 'jusgovAutomateContextosOcultos';

    const CATALOGO_ACOES = [
        { acao: 'SET_STATUS', icone: '📡', cor: '#34d399', tag: 'STATUS', rotuloCurto: 'Status na Barra', rotulo: 'Exibir Status / Substatus na Barra' },
        { acao: 'CLICK', icone: '🖱️', cor: '#60a5fa', tag: 'CLICK', rotuloCurto: 'Clicar Objeto', rotulo: 'Clicar / Ativar Objeto da Página' },
        { acao: 'CLICK_IF_UNCHECKED', icone: '☑️', cor: '#60a5fa', tag: 'CHECK', rotuloCurto: 'Marcar Checkbox', rotulo: 'Marcar Checkbox se Desmarcado' },
        { acao: 'POPULATE_TEXT', icone: '✏️', cor: '#facc15', tag: 'INPUT', rotuloCurto: 'Preencher Texto', rotulo: 'Preencher Campo de Texto' },
        { acao: 'GET_ELEMENT_DETAIL', icone: '🔍', cor: '#38bdf8', tag: 'READ', rotuloCurto: 'Ler Elemento', rotulo: 'Ler Texto / Atributo de Objeto' },
        { acao: 'WAIT_ELEMENT', icone: '⏳', cor: '#94a3b8', tag: 'WAIT+', rotuloCurto: 'Aguardar Aparecer', rotulo: 'Aguardar Objeto Aparecer' },
        { acao: 'WAIT_NOT_ELEMENT', icone: '⏳', cor: '#94a3b8', tag: 'WAIT-', rotuloCurto: 'Aguardar Sumir', rotulo: 'Aguardar Objeto Sumir (Ampulheta)' },
        { acao: 'WAIT_MS', icone: '⏱️', cor: '#94a3b8', tag: 'DELAY', rotuloCurto: 'Pausa (ms)', rotulo: 'Aguardar Tempo (ms)' },
        { acao: 'IF_CONDITION', icone: '🔀', cor: '#c084fc', tag: 'IF', rotuloCurto: 'Decisão Se/Senão', rotulo: 'Condição Se / Senão (Bloco)' },
        { acao: 'LOOP_WHILE', icone: '🔁', cor: '#fb923c', tag: 'WHILE', rotuloCurto: 'Laço Enquanto', rotulo: 'Loop Enquanto com Limite (Bloco)' },
        { acao: 'LOOP_FOREACH', icone: '🔁', cor: '#fb923c', tag: 'FOREACH', rotuloCurto: 'Para Cada', rotulo: 'Loop Para Cada Item (Bloco)' },
        { acao: 'TAB_CHECK_MATCH', icone: '🗂️', cor: '#2dd4bf', tag: 'TAB?', rotuloCurto: 'Confirmar Guia DOM', rotulo: 'Confirmar Objeto DOM em Outra Guia' },
        { acao: 'TAB_ACTION_MATCH', icone: '⚡', cor: '#2dd4bf', tag: 'TAB!', rotuloCurto: 'Agir em Guia DOM', rotulo: 'Agir / Preencher / Fechar Guia por DOM' },
        { acao: 'MSGBOX', icone: '💬', cor: '#38bdf8', tag: 'MSGBOX', rotuloCurto: 'MsgBox', rotulo: 'MsgBox (Popup Alerta / Confirmação JS)' },
        { acao: 'SET_VAR', icone: '🔢', cor: '#a3e635', tag: 'VAR', rotuloCurto: 'Definir Variável', rotulo: 'Definir ou Atualizar Variável do Contexto' },
        { acao: 'BIND_VAR_DOM', icone: '🔗', cor: '#22d3ee', tag: 'BIND', rotuloCurto: 'Vincular Var <-> DOM', rotulo: 'Associar Variável a Objeto DOM e Eventos' },
        { acao: 'GLOBAL_GET', icone: '🌐', cor: '#f59e0b', tag: 'G.GET', rotuloCurto: 'Ler Global Pré-Def', rotulo: 'Ler Variável Global Pré-Definida (c/ Semáforo)' },
        { acao: 'GLOBAL_SET', icone: '🌐', cor: '#f59e0b', tag: 'G.SET', rotuloCurto: 'Gravar Global Pré-Def', rotulo: 'Gravar Variável Global Pré-Definida (c/ Semáforo)' },
        { acao: 'SEMAPHORE_ACQUIRE', icone: '🚦', cor: '#ef4444', tag: 'LOCK', rotuloCurto: 'Adquirir Semáforo', rotulo: 'Adquirir Semáforo Multi-Processo (Mutex/N)' },
        { acao: 'SEMAPHORE_RELEASE', icone: '🟢', cor: '#22c55e', tag: 'UNLOCK', rotuloCurto: 'Liberar Semáforo', rotulo: 'Liberar Semáforo Multi-Processo' },
        { acao: 'SEMAPHORE_DELEGATE', icone: '🪪', cor: '#a855f7', tag: 'DELEG', rotuloCurto: 'Delegar Token Semáforo', rotulo: 'Substabelecer Permissão de Semáforo por Token' },
        { acao: 'SEMAPHORE_REVOKE', icone: '🚫', cor: '#f43f5e', tag: 'REVOG', rotuloCurto: 'Revogar Delegação', rotulo: 'Revogar Token Delegado (Com Reserva)' },
        { acao: 'REGEX_PARSE', icone: '🧬', cor: '#f472b6', tag: 'REGEX', rotuloCurto: 'Extrair Regex', rotulo: 'Extrair Grupo via Expressão Regular' },
        { acao: 'REGEX_REPLACE', icone: '🧬', cor: '#f472b6', tag: 'REPL', rotuloCurto: 'Substituir Regex', rotulo: 'Substituir Texto via Regex' },
        { acao: 'CALL_SUBFLOW', icone: '🧩', cor: '#818cf8', tag: 'CALL', rotuloCurto: 'Chamar Sub (Int/Ext)', rotulo: 'Chamar Sub-rotina Interna ou Externa (c/ Args e Retorno)' },
        { acao: 'CALL_PATH', icone: '🧭', cor: '#38bdf8', tag: 'PATH()', rotuloCurto: 'Caminho Pontuado (abc.x.y())', rotulo: 'Chamar Método/Ação em Caminho Hierárquico (Página.Janela.Objeto.acao())' },
        { acao: 'CALL_EVENT', icone: '🔔', cor: '#34d399', tag: 'EVENT', rotuloCurto: 'Disparar Evento', rotulo: 'Disparar Evento (Executar seus Comandos)' },
        { acao: 'RETRY_BLOCK', icone: '🔁', cor: '#f59e0b', tag: 'RETRY', rotuloCurto: 'Bloco Retry', rotulo: 'Repetir Bloco em Caso de Erro (Espera Progressiva)' },
        { acao: 'TAB_SCOPE', icone: '🗂️', cor: '#2dd4bf', tag: 'TAB.ON', rotuloCurto: 'Escopo de Guia', rotulo: 'Executar Bloco no Escopo de uma Guia (tab.on)' },
        { acao: 'ONCE_PER_KEY', icone: '🔑', cor: '#38bdf8', tag: 'ONCE', rotuloCurto: 'Executar 1x por Chave', rotulo: 'Executar Bloco Apenas 1x por Chave Única' },
        { acao: 'THROW_ERROR', icone: '💥', cor: '#ef4444', tag: 'THROW', rotuloCurto: 'Lançar Erro', rotulo: 'Lançar Exceção (capturável por Try/Catch)' },
        { acao: 'RETURN', icone: '↩️', cor: '#a78bfa', tag: 'RETURN', rotuloCurto: 'Retornar Valor', rotulo: 'Encerrar Sub-rotina e Retornar Valor' },
        { acao: 'TRY_CATCH', icone: '🛡️', cor: '#10b981', tag: 'TRY', rotuloCurto: 'Try / Catch (Continuar se Falhar)', rotulo: 'Bloco Protegido Tentar / Capturar Exceção' },
        { acao: 'PARALLEL', icone: '⚡', cor: '#f59e0b', tag: 'PARAL', rotuloCurto: 'Paralelo (Multi-Ramo)', rotulo: 'Executar Múltiplos Ramos Simultaneamente' },
        { acao: 'READ_SUBTELA_STATES', icone: '🧭', cor: '#38bdf8', tag: 'ESTADOS', rotuloCurto: 'Ler Estados Subtela', rotulo: 'Ler Estados Declarativos da Subtela' },
        { acao: 'EVAL_EXPRESSION', icone: 'ƒx', cor: '#a3e635', tag: 'EXPR', rotuloCurto: 'Expressão JS/TS ($A = Z() = H())', rotulo: 'Avaliar Expressão JS/TS / Condição / Função' },
        { acao: 'LOOP_DO_WHILE', icone: '🔁', cor: '#fb923c', tag: 'DO..WH', rotuloCurto: 'Laço Do..While', rotulo: 'Loop Fazer..Enquanto (executa ao menos 1x)' },
        { acao: 'CODE_BLOCK', icone: '🧩', cor: '#38bdf8', tag: 'CODE', rotuloCurto: 'Bloco JS/TS (code)', rotulo: 'Bloco Avançado JS/TS (?. ?? => destructuring)' },
        { acao: 'TAB_EXISTS', icone: '🗂️', cor: '#2dd4bf', tag: 'TAB?', rotuloCurto: 'Guia Existe?', rotulo: 'Verificar Existência de Guia/Aba por URL/Título' },
        { acao: 'TAB_READ', icone: '📖', cor: '#2dd4bf', tag: 'TAB.R', rotuloCurto: 'Ler de Outra Guia', rotulo: 'Ler Texto/Valor de @Objeto em Outra Guia para $Variavel' },
        { acao: 'FALLBACK_CHAIN', icone: '🛟', cor: '#f59e0b', tag: 'FAILBK', rotuloCurto: 'Cadeia Failback', rotulo: 'Cadeia de Contingência Prioritária (fallback { } or { })' },
        { acao: 'WINDOW_EXISTS', icone: '🪟', cor: '#2dd4bf', tag: 'WIN?', rotuloCurto: 'Janela # Existe?', rotulo: 'Verificar Existência de Janela / Subtela (#Janela)' },
        { acao: 'DOM_WATCH_OBJECT', icone: '👁️', cor: '#22d3ee', tag: 'WATCH', rotuloCurto: 'Observar @Obj', rotulo: 'Observar @Objeto (2 Níveis Zero-Polling + Auto-Refresh $Var)' },
        { acao: 'DOM_WAIT_AND_SYNC', icone: '⚡', cor: '#22d3ee', tag: 'SYNC', rotuloCurto: 'Aguardar+Sync @Obj', rotulo: 'Aguardar @Objeto e Sincronizar $Variavel' },
        { acao: 'DOM_REFRESH_BINDINGS', icone: '🔄', cor: '#22d3ee', tag: 'REFR', rotuloCurto: 'Refresh Vínculos', rotulo: 'Forçar Refresh das Variáveis Vinculadas' },
        { acao: 'WEB_POINTER_CLICK', icone: '🖱️', cor: '#60a5fa', tag: 'P.CLK', rotuloCurto: 'Clique Realista', rotulo: 'Clique PointerEvent + MouseEvent (composed: true)' },
        { acao: 'WEB_SHADOW', icone: '🌑', cor: '#a78bfa', tag: 'SHDW', rotuloCurto: 'Shadow DOM', rotulo: 'Consultar Elemento em Shadow DOM (host >>> sel)' },
        { acao: 'WEB_RECT', icone: '📐', cor: '#38bdf8', tag: 'RECT', rotuloCurto: 'DOMRect / Visível', rotulo: 'Ler Posição, Visibilidade ou Sobreposição de @Objeto' },
        { acao: 'WEB_DATASET', icone: '🏷️', cor: '#facc15', tag: 'DATA*', rotuloCurto: 'Dataset (data-*)', rotulo: 'Ler ou Gravar Atributo data-* via dataset' },
        { acao: 'FSM_TRANSITION', icone: '🔀', cor: '#c084fc', tag: 'FSM', rotuloCurto: 'Transição FSM', rotulo: 'Disparar Transição em Statechart (FSM)' },
        { acao: 'SIGNAL_SET', icone: '⚡', cor: '#c4b5fd', tag: 'SIG', rotuloCurto: 'Atualizar Signal', rotulo: 'Atualizar Signal Reativo (FRP)' },
        { acao: 'VAR_INC', icone: '📈', cor: '#a3e635', tag: 'INC', rotuloCurto: 'Aumentar Variável', rotulo: 'Incrementar Variável Numérica' },
        { acao: 'VAR_DEC', icone: '📉', cor: '#a3e635', tag: 'DEC', rotuloCurto: 'Diminuir Variável', rotulo: 'Decrementar Variável Numérica' },
        { acao: 'LIST_CREATE', icone: '📋', cor: '#38bdf8', tag: 'LIST+', rotuloCurto: 'Criar Lista', rotulo: 'Criar Nova Lista Vazia' },
        { acao: 'LIST_ADD', icone: '➕', cor: '#38bdf8', tag: 'L.ADD', rotuloCurto: 'Adicionar à Lista', rotulo: 'Adicionar Item à Lista' },
        { acao: 'LIST_REMOVE', icone: '➖', cor: '#38bdf8', tag: 'L.REM', rotuloCurto: 'Remover da Lista', rotulo: 'Remover Item da Lista' },
        { acao: 'LIST_SORT', icone: '⇅', cor: '#38bdf8', tag: 'L.SORT', rotuloCurto: 'Classificar Lista', rotulo: 'Ordenar Lista Alfabeticamente' },
        { acao: 'LIST_UNIQUE', icone: '✨', cor: '#38bdf8', tag: 'L.UNIQ', rotuloCurto: 'Remover Duplicados', rotulo: 'Remover Itens Duplicados da Lista' },
        { acao: 'LIST_FILTER', icone: '🔎', cor: '#38bdf8', tag: 'L.FILT', rotuloCurto: 'Filtrar Lista', rotulo: 'Filtrar Itens da Lista por Termo' },
        { acao: 'TABLE_LOOKUP', icone: '📊', cor: '#2dd4bf', tag: 'LOOKUP', rotuloCurto: 'Consultar Tabela', rotulo: 'Consultar Linha na Matriz / Tabela de Dados' },
        { acao: 'JSON_PARSE', icone: '{}', cor: '#facc15', tag: 'J.PARSE', rotuloCurto: 'JSON -> Objeto', rotulo: 'Converter JSON em Objeto' },
        { acao: 'JSON_STRINGIFY', icone: '{}', cor: '#facc15', tag: 'J.STR', rotuloCurto: 'Objeto -> JSON', rotulo: 'Converter Objeto em Texto JSON' },
        { acao: 'SWITCH', icone: '🎛️', cor: '#c084fc', tag: 'SWITCH', rotuloCurto: 'Switch / Case', rotulo: 'Seleção Múltipla Switch / Case / Default' },
        { acao: 'LOOP_RANGE', icone: '🔢', cor: '#fb923c', tag: 'RANGE', rotuloCurto: 'Loop Numérico', rotulo: 'Loop de Índice De/Até/Passo' },
        { acao: 'BREAK', icone: '⏹️', cor: '#fb923c', tag: 'BREAK', rotuloCurto: 'Sair do Loop', rotulo: 'Interromper Loop Atual (Break)' },
        { acao: 'CONTINUE', icone: '⏭️', cor: '#fb923c', tag: 'NEXT', rotuloCurto: 'Próximo Loop', rotulo: 'Avançar para Próxima Iteração (Continue)' },
        { acao: 'GROUP', icone: '📦', cor: '#94a3b8', tag: 'BLOCK', rotuloCurto: 'Bloco', rotulo: 'Bloco Organizacional de Instruções' },
        { acao: 'COMMENT', icone: '💬', cor: '#64748b', tag: 'REM', rotuloCurto: 'Comentário', rotulo: 'Comentário Documental no Fluxo' },
        { acao: 'REGION', icone: '📁', cor: '#64748b', tag: 'REGION', rotuloCurto: 'Região Dobrável', rotulo: 'Agrupar Passos em Região Nomeada' },
        { acao: 'ERROR_BLOCK', icone: '🛡️', cor: '#10b981', tag: 'ERR.BLK', rotuloCurto: 'Erro no Bloco', rotulo: 'Bloco Protegido com Política de Erro' },
        { acao: 'STOP_FLOW', icone: '🛑', cor: '#ef4444', tag: 'STOP', rotuloCurto: 'Parar Fluxo', rotulo: 'Interromper Execução do Fluxo' },
        { acao: 'DIALOG_MESSAGE', icone: '💬', cor: '#60a5fa', tag: 'DLG.MSG', rotuloCurto: 'Diálogo Mensagem', rotulo: 'Exibir Diálogo de Mensagem c/ Timeout' },
        { acao: 'DIALOG_INPUT', icone: '⌨️', cor: '#60a5fa', tag: 'DLG.IN', rotuloCurto: 'Diálogo Entrada', rotulo: 'Solicitar Valor ao Usuário' },
        { acao: 'DIALOG_SELECT_LIST', icone: '📜', cor: '#60a5fa', tag: 'DLG.LST', rotuloCurto: 'Diálogo Lista', rotulo: 'Escolher Opção de Lista Interativa' },
        { acao: 'DIALOG_FORM', icone: '⚙️', cor: '#60a5fa', tag: 'DLG.CFG', rotuloCurto: 'Diálogo Formulário', rotulo: 'Formulário de Parâmetros da Automação' },
        { acao: 'HOVER_ELEMENT', icone: '👆', cor: '#60a5fa', tag: 'HOVER', rotuloCurto: 'Passar Mouse', rotulo: 'Passar Mouse sobre Objeto Web' },
        { acao: 'CLICK_LINK', icone: '🔗', cor: '#60a5fa', tag: 'LINK', rotuloCurto: 'Clicar Link/Menu', rotulo: 'Clicar em Link ou Item de Menu por Texto' },
        { acao: 'SEND_KEYS', icone: '⌨️', cor: '#facc15', tag: 'KEYS', rotuloCurto: 'Enviar Tecla', rotulo: 'Disparar Tecla no Elemento Focado' },
        { acao: 'WAIT_WEB_CONTENT', icone: '⏳', cor: '#94a3b8', tag: 'WAIT.PG', rotuloCurto: 'Aguardar Conteúdo', rotulo: 'Aguardar Objeto ou Texto na Página Web' },
        { acao: 'IF_WEB_CONTAINS', icone: '🔎', cor: '#c084fc', tag: 'WEB?', rotuloCurto: 'Se Página Contiver', rotulo: 'Verificar se Página Contém Objeto ou Texto' },
        { acao: 'NAVIGATE_URL', icone: '🌐', cor: '#2dd4bf', tag: 'GOTO.URL', rotuloCurto: 'Acessar URL', rotulo: 'Navegar para Endereço Web' },
        { acao: 'COMPUTE_DATE_OFFSET', icone: '📅', cor: '#a3e635', tag: 'DATA+', rotuloCurto: 'Somar Dias Data', rotulo: 'Calcular Data com Deslocamento de Dias' },
        { acao: 'WEB_READ_ALL', icone: '📑', cor: '#38bdf8', tag: 'READ*', rotuloCurto: 'Ler Lista DOM', rotulo: 'Ler Texto/Atributo de Todos os Elementos' },
        { acao: 'WEB_CLICK_MATCHING', icone: '🎯', cor: '#60a5fa', tag: 'CLK*', rotuloCurto: 'Clicar por Regex', rotulo: 'Clicar Todos Elementos que Casam Regex' },
        { acao: 'DIALOG_DATE', icone: '📅', cor: '#60a5fa', tag: 'DLG.DT', rotuloCurto: 'Diálogo Data', rotulo: 'Caixa de Seleção de Data Compacta' },
        { acao: 'CLIPBOARD_GET', icone: '📋', cor: '#f472b6', tag: 'CLIP.R', rotuloCurto: 'Ler Clipboard', rotulo: 'Obter Texto da Área de Transferência' },
        { acao: 'CLIPBOARD_SET', icone: '📋', cor: '#f472b6', tag: 'CLIP.W', rotuloCurto: 'Gravar Clipboard', rotulo: 'Definir Texto na Área de Transferência' },
        { acao: 'CLIPBOARD_CLEAR', icone: '🧹', cor: '#f472b6', tag: 'CLIP.C', rotuloCurto: 'Limpar Clipboard', rotulo: 'Limpar Área de Transferência' },
        { acao: 'BROWSER_ACTION', icone: '🌐', cor: '#38bdf8', tag: 'BROWSER', rotuloCurto: 'Função Browser', rotulo: 'Ação / Leitura Específica do Browser' },
        { acao: 'MATRIX_OP', icone: '🧊', cor: '#2dd4bf', tag: 'MATRIX', rotuloCurto: 'Matriz Nomeada/ND', rotulo: 'Criar / Ler / Gravar Matriz Nomeada ou N-Dimensional' },
        { acao: 'DISPATCH_ACTION', icone: '📨', cor: '#818cf8', tag: 'IPC', rotuloCurto: 'Mensagem SW', rotulo: 'Enviar Comando ao Background SW' },
        { acao: 'AGUARDAR_ABERTURA_JANELA', icone: '🪟', cor: '#2dd4bf', tag: 'WAIT.WIN', rotuloCurto: "Aguardar Janela", rotulo: "Aguardar Abertura de Nova Janela/Guia" },
        { acao: 'AGUARDAR_CARREGAMENTO_PAGINA', icone: '⏳', cor: '#34d399', tag: 'WAIT.LD', rotuloCurto: "Aguardar Página", rotulo: "Aguardar Carregamento e Estabilização da Página" },
        { acao: 'AGUARDAR_ELEMENTOS', icone: '⏳', cor: '#38bdf8', tag: 'WAIT.EL*', rotuloCurto: "Aguardar Elementos", rotulo: "Aguardar Um ou Mais @Objetos Estabilizarem" },
        { acao: 'ATTACH_TAB', icone: '🔗', cor: '#2dd4bf', tag: 'TAB.ATT', rotuloCurto: "Anexar Guia", rotulo: "Anexar Contexto a Guia Existente" },
        { acao: 'CLICK_DOWNLOAD', icone: '⬇️', cor: '#60a5fa', tag: 'DL.CLK', rotuloCurto: "Clicar Download", rotulo: "Clicar em Link/Botão de Download" },
        { acao: 'CLOSE_TAB', icone: '✖️', cor: '#f87171', tag: 'TAB-', rotuloCurto: "Fechar Guia", rotulo: "Fechar Guia Específica" },
        { acao: 'CONST_SET', icone: '💎', cor: '#f472b6', tag: 'CONST', rotuloCurto: "Definir Constante", rotulo: "Declarar Constante Imutável no Runtime (const.set)" },
        { acao: 'CREATE_TAB', icone: '➕', cor: '#2dd4bf', tag: 'TAB+', rotuloCurto: "Criar Guia", rotulo: "Criar Nova Guia no Navegador" },
        { acao: 'DOM_UNWATCH_OBJECT', icone: '🙈', cor: '#94a3b8', tag: 'UNWATCH', rotuloCurto: "Parar Observação", rotulo: "Encerrar Observação Reativa de @Objeto" },
        { acao: 'DOM_WAIT_CHANGE', icone: '⏳', cor: '#22d3ee', tag: 'WAIT.CH', rotuloCurto: "Aguardar Mudança", rotulo: "Aguardar Alteração de Texto/Atributo em @Objeto" },
        { acao: 'DOM_WEAK_META', icone: '🏷️', cor: '#22d3ee', tag: 'META', rotuloCurto: "Metadado DOM", rotulo: "Marcar/Consultar Metadado WeakMap em Elemento DOM" },
        { acao: 'EVENT_EMIT', icone: '🔔', cor: '#34d399', tag: 'EV.EMIT', rotuloCurto: "Emitir Evento", rotulo: "Emitir Evento Interno no Barramento de Espera" },
        { acao: 'EVENT_WAIT', icone: '⏳', cor: '#34d399', tag: 'EV.WAIT', rotuloCurto: "Aguardar Evento", rotulo: "Aguardar Disparo de Evento Interno" },
        { acao: 'EXIT_SUBFLOW', icone: '↩️', cor: '#a78bfa', tag: 'EXIT', rotuloCurto: "Sair Subfluxo", rotulo: "Encerrar Sub-rotina Atual" },
        { acao: 'FN_TRANSFORM', icone: 'λ', cor: '#c084fc', tag: 'FN', rotuloCurto: "Transformar Lista", rotulo: "Pipeline Funcional (filter/map/reduce/sortBy)" },
        { acao: 'FSM_DEFINE', icone: '🔀', cor: '#c084fc', tag: 'FSM.DEF', rotuloCurto: "Definir FSM", rotulo: "Declarar Máquina de Estados Finitos (Statechart)" },
        { acao: 'FSM_STATE', icone: '🔀', cor: '#c084fc', tag: 'FSM.ST', rotuloCurto: "Ler Estado FSM", rotulo: "Consultar Estado Atual da Máquina de Estados" },
        { acao: 'GET_LAST_ERROR', icone: '⚠️', cor: '#f87171', tag: 'ERR.LST', rotuloCurto: "Último Erro", rotulo: "Obter Último Erro Capturado na Sessão" },
        { acao: 'GOTO', icone: '↪️', cor: '#94a3b8', tag: 'GOTO', rotuloCurto: "Saltar para Rótulo", rotulo: "Salto Incondicional para Rótulo (Label)" },
        { acao: 'IF_STOP_REQUESTED', icone: '🛑', cor: '#94a3b8', tag: 'CHK.STP', rotuloCurto: "Checar Parada", rotulo: "Verificar se Parada Foi Solicitada (checkStop)" },
        { acao: 'LABEL', icone: '🏷️', cor: '#94a3b8', tag: 'LABEL', rotuloCurto: "Rótulo", rotulo: "Marcador de Destino para Salto" },
        { acao: 'LIST_CLEAR', icone: '🧹', cor: '#38bdf8', tag: 'L.CLR', rotuloCurto: "Limpar Lista", rotulo: "Esvaziar Lista" },
        { acao: 'LIST_COMMON', icone: '∩', cor: '#38bdf8', tag: 'L.COM', rotuloCurto: "Interseção Listas", rotulo: "Itens Comuns Entre Duas Listas" },
        { acao: 'LIST_MERGE', icone: '🔗', cor: '#38bdf8', tag: 'L.MRG', rotuloCurto: "Mesclar Listas", rotulo: "Unir Duas Listas" },
        { acao: 'LIST_REVERSE', icone: '🔁', cor: '#38bdf8', tag: 'L.REV', rotuloCurto: "Inverter Lista", rotulo: "Inverter Ordem dos Itens da Lista" },
        { acao: 'LIST_SHUFFLE', icone: '🔀', cor: '#38bdf8', tag: 'L.SHF', rotuloCurto: "Embaralhar Lista", rotulo: "Embaralhar Itens da Lista" },
        { acao: 'LIST_SUBTRACT', icone: '➖', cor: '#38bdf8', tag: 'L.SUB', rotuloCurto: "Subtrair Listas", rotulo: "Remover Itens de Lista B da Lista A" },
        { acao: 'MATH_RANDOM', icone: '🎲', cor: '#a3e635', tag: 'RAND', rotuloCurto: "Número Aleatório", rotulo: "Gerar Número Aleatório" },
        { acao: 'MATH_TRUNC', icone: '🔢', cor: '#a3e635', tag: 'TRUNC', rotuloCurto: "Truncar Número", rotulo: "Extrair Parte Inteira de Número" },
        { acao: 'NET_AFTER_ACTION', icone: '🌐', cor: '#34d399', tag: 'NET.ACT', rotuloCurto: "Ação + Rede", rotulo: "Executar Ação e Aguardar Resposta de Rede" },
        { acao: 'WEB_LOCATE', icone: '🔎', cor: '#22d3ee', tag: 'LOCATE', rotuloCurto: "Localizar 7 Níveis", rotulo: "Localizador Web Resiliente 7 Níveis (Sufixo ID + Unicidade)" },
        { acao: 'WEB_SMART_CLICK', icone: '🎯', cor: '#38bdf8', tag: 'SM.CLK', rotuloCurto: "Clique Resiliente", rotulo: "Clique Web Resiliente (AJAX Guard + Localizador 7 Níveis + Multi-Iframe)" },
        { acao: 'WEB_SMART_FILL', icone: '✏️', cor: '#facc15', tag: 'SM.FIL', rotuloCurto: "Preencher Resiliente", rotulo: "Preenchimento Web Resiliente (Setter Nativo + AJAX Guard)" },
        { acao: 'WEB_SMART_SELECT', icone: '🎛️', cor: '#38bdf8', tag: 'SM.SEL', rotuloCurto: "Selecionar Resiliente", rotulo: "Seleção Web Resiliente em Dropdown/Select" },
        { acao: 'WEB_WAIT_READY', icone: '⏳', cor: '#34d399', tag: 'RDY.W', rotuloCurto: "Aguardar AJAX/Overlays", rotulo: "Aguardar Página Livre de Overlays/Spinners e Filas AJAX" },
        { acao: 'SCHEMA_VALIDATE', icone: '✅', cor: '#34d399', tag: 'SCHEMA', rotuloCurto: "Validar Esquema", rotulo: "Validar Dados Contra Esquema Declarativo" },
        { acao: 'SCOPE_CANCEL', icone: '🛑', cor: '#f87171', tag: 'SC.CANC', rotuloCurto: "Cancelar Escopo", rotulo: "Cancelar Esperas Pendentes por Padrão de Escopo" },
        { acao: 'SIGNAL_GET', icone: '⚡', cor: '#c4b5fd', tag: 'SIG.GET', rotuloCurto: "Ler Signal", rotulo: "Consultar Valor de Signal Reativo" },
        { acao: 'SYNC_BARRIER', icone: '🚧', cor: '#34d399', tag: 'S.BAR', rotuloCurto: "Barreira Paralela", rotulo: "Sincronizar N Ramos Paralelos em Barreira" },
        { acao: 'SYNC_DOM_STABLE', icone: '🧬', cor: '#34d399', tag: 'S.DOM', rotuloCurto: "Sync DOM Estável", rotulo: "Aguardar Estabilização de Mutações DOM" },
        { acao: 'SYNC_IN_VIEWPORT', icone: '👁️', cor: '#34d399', tag: 'S.VIEW', rotuloCurto: "Sync Viewport", rotulo: "Aguardar Elemento Visível na Viewport" },
        { acao: 'SYNC_LATCH', icone: '🔒', cor: '#34d399', tag: 'S.LATCH', rotuloCurto: "CountDown Latch", rotulo: "Controle de Sincronização CountDownLatch" },
        { acao: 'SYNC_NET_IDLE', icone: '🌐', cor: '#34d399', tag: 'S.NET', rotuloCurto: "Sync Rede Ociosa", rotulo: "Aguardar Rede Ociosa (Network Idle)" },
        { acao: 'SYNC_NET_WAIT', icone: '🌐', cor: '#34d399', tag: 'S.REQ', rotuloCurto: "Sync Requisição", rotulo: "Aguardar Requisição Fetch/XHR Específica" },
        { acao: 'SYNC_QUEUE', icone: '📥', cor: '#34d399', tag: 'S.QUEUE', rotuloCurto: "Fila Sync", rotulo: "Operação em Fila Sincronizada (Push/Pop/Size)" },
        { acao: 'SYNC_RATE_LIMIT', icone: '⏱️', cor: '#34d399', tag: 'S.RATE', rotuloCurto: "Throttle/Debounce", rotulo: "Aplicar Controle de Frequência (Throttle/Debounce)" },
        { acao: 'SYNC_ROUTE_WAIT', icone: '🧭', cor: '#34d399', tag: 'S.ROUTE', rotuloCurto: "Sync Rota SPA", rotulo: "Aguardar Mudança de Rota SPA" },
        { acao: 'SYNC_SIGNAL', icone: '📡', cor: '#34d399', tag: 'S.SIG', rotuloCurto: "Emitir Sinal Sync", rotulo: "Emitir Sinal de Sincronização Entre Ramos" },
        { acao: 'SYNC_WAIT_SIGNAL', icone: '📡', cor: '#34d399', tag: 'S.WSIG', rotuloCurto: "Aguardar Sinal Sync", rotulo: "Aguardar Sinal de Sincronização" },
        { acao: 'SYNC_WAIT_STATE', icone: '🧭', cor: '#34d399', tag: 'S.STATE', rotuloCurto: "Sync Estado", rotulo: "Definir ou Aguardar Chave de Estado Compartilhado" },
        { acao: 'TABLE_ADD', icone: '➕', cor: '#2dd4bf', tag: 'TBL+', rotuloCurto: "Adicionar na Tabela", rotulo: "Inserir Registro em Matriz/Tabela 2D" },
        { acao: 'TAB_CLOSE', icone: '✖️', cor: '#f87171', tag: 'TAB.CLS', rotuloCurto: "Fechar Guia (#Win)", rotulo: "Fechar Guia(s) Filha(s) por #Win ou Padrão de URL" },
        { acao: 'TAB_FOCUS', icone: '🎯', cor: '#2dd4bf', tag: 'TAB.FOC', rotuloCurto: "Focar Guia", rotulo: "Ativar/Focar Guia ou Voltar para Guia Anterior" },
        { acao: 'TAB_HAS_OBJECT', icone: '🔎', cor: '#2dd4bf', tag: 'TAB.OBJ?', rotuloCurto: "Objeto na Guia?", rotulo: "Verificar Existência de @Objeto em Guia/Subframe Externo" },
        { acao: 'TAB_IS_BLANK', icone: '📄', cor: '#f59e0b', tag: 'BLANK?', rotuloCurto: "Guia em Branco?", rotulo: "Verificar se Guia/Subframe Está em Branco ou Página de Erro" },
        { acao: 'TAB_OPEN', icone: '🌐', cor: '#2dd4bf', tag: 'TAB.OPN', rotuloCurto: "Abrir Nova Guia", rotulo: "Abrir Nova Guia por URL (Chrome Tabs API)" },
        { acao: 'TAB_READ_ALL', icone: '📑', cor: '#2dd4bf', tag: 'TAB.R*', rotuloCurto: "Ler Todos de Guia", rotulo: "Ler Lista Completa de @Objetos em Guia Externa" },
        { acao: 'TAB_STATE', icone: '🪟', cor: '#2dd4bf', tag: 'TAB.ST', rotuloCurto: "Estado da Guia", rotulo: "Inspecionar Estado Completo de Guia/Janela (#Win) e Subframe" },
        { acao: 'TAB_VERIFY', icone: '✅', cor: '#10b981', tag: 'TAB.VER', rotuloCurto: "Verificar Guia (#Win)", rotulo: "Validar Guia Aberta, Carregada, Não em Branco, @Objeto e Processo Exigido" },
        { acao: 'TAB_WAIT_CLOSE', icone: '⏳', cor: '#2dd4bf', tag: 'TAB.WCL', rotuloCurto: "Aguardar Fechar Guia", rotulo: "Aguardar Fechamento de Guia Externa" },
        { acao: 'TAB_WAIT_FOCUS', icone: '👁️', cor: '#2dd4bf', tag: 'TAB.WFOC', rotuloCurto: "Aguardar Foco Guia", rotulo: "Aguardar Usuário Retornar o Foco para Esta Guia" },
        { acao: 'TAB_WAIT_LOADED', icone: '⏳', cor: '#2dd4bf', tag: 'TAB.LD', rotuloCurto: "Aguardar Carga Guia", rotulo: "Aguardar Término de Carregamento da Guia/Documento (Não em Branco)" },
        { acao: 'TAB_WAIT_OBJECT', icone: '⏳', cor: '#2dd4bf', tag: 'TAB.WOBJ', rotuloCurto: "Aguardar @Obj na Guia", rotulo: "Aguardar Presença de @Objeto em Guia/Subframe Externo" },
        { acao: 'UI_ENSURE_CLOSED', icone: '⚡', cor: '#38bdf8', tag: 'UI_ENSUR', rotuloCurto: "UI_ENSURE_CLOSED", rotulo: "UI_ENSURE_CLOSED" },
        { acao: 'UI_ENSURE_OPEN', icone: '⚡', cor: '#38bdf8', tag: 'UI_ENSUR', rotuloCurto: "UI_ENSURE_OPEN", rotulo: "UI_ENSURE_OPEN" },
        { acao: 'VAR_DESTROY', icone: '🗑️', cor: '#f87171', tag: 'UNSET', rotuloCurto: "Destruir Variável", rotulo: "Remover Variável Mutável da Memória (var.destroy)" },
        { acao: 'WEB_CLICK_FIRST_VISIBLE', icone: '🖱️', cor: '#60a5fa', tag: 'CLK.VIS', rotuloCurto: "Clicar 1º Visível", rotulo: "Clicar no Primeiro Elemento Visível na Viewport" },
        { acao: 'WEB_CLICK_TEXT', icone: '🔗', cor: '#60a5fa', tag: 'CLK.TXT', rotuloCurto: "Clicar por Texto", rotulo: "Clicar em Item/Link por Texto em Cascata" },
        { acao: 'WEB_DISPATCH', icone: '⚡', cor: '#facc15', tag: 'DISP', rotuloCurto: "Disparar Evento DOM", rotulo: "Disparar Evento DOM Customizado/Nativo" },
        { acao: 'WEB_IN_FRAME', icone: '🖼️', cor: '#38bdf8', tag: 'IFRAME', rotuloCurto: "Agir em Iframe", rotulo: "Consultar/Agir em Elemento Dentro de Iframe" },
        { acao: 'WEB_READ_FIRST_VISIBLE', icone: '🔍', cor: '#38bdf8', tag: 'RD.VIS', rotuloCurto: "Ler 1º Visível", rotulo: "Ler Primeiro Elemento Visível na Viewport" }
    ];

    const MAPA_ACOES = {};
    CATALOGO_ACOES.forEach((a) => { MAPA_ACOES[a.acao] = a; });

    const GATILHOS = [
        { valor: 'ao_abrir_pagina', rotulo: '⚡ Ao abrir página da rota' },
        { valor: 'ao_carregar_frame', rotulo: '🪟 Ao carregar frame ou iframe' },
        { valor: 'ao_carregar_parte', rotulo: '📦 Ao carregar div / parte da página' },
        { valor: 'ao_existir_objeto', rotulo: '🧩 Ao objeto aparecer (ou conter nº)' },
        { valor: 'ao_ocultar_objeto', rotulo: '👻 Ao objeto desaparecer' },
        { valor: 'ao_evento_objeto', rotulo: '🖱️ Ao clicar / alterar objeto' },
        { valor: 'ao_mudar_titulo', rotulo: '🏷️ Ao mudar título da página' },
        { valor: 'ao_mutar_dom', rotulo: '🧬 Ao mutar DOM / conteúdo' },
        { valor: 'ao_selecionar_processo', rotulo: '⚡ Ao selecionar novo item / registro' },
        { valor: 'ao_carregar_frame_tarefa', rotulo: '🪟 Ao carregar subframe / área dinâmica' },
        { valor: 'ciclo_continuo', rotulo: '🔄 Ciclo contínuo' },
        { valor: 'manual', rotulo: '📜 Subfluxo / Chamada Manual' }
    ];

    const CATALOGO_EVENTOS_JANELA = [
        { id: 'abertura', rotulo: '📂 Abertura (Load / Entrada na Rota)', observer: 'load/route' },
        { id: 'pre_fechamento', rotulo: '🚪 Pré-fechamento (Antes de Fechar / BeforeUnload)', observer: 'beforeunload/pagehide' },
        { id: 'fechamento', rotulo: '❌ Fechamento (Unload / Saída da Rota)', observer: 'unload/route_exit' },
        { id: 'refresh', rotulo: '🔄 Refresh (Recarregamento)', observer: 'navigation.reload' },
        { id: 'mudanca_conteudo', rotulo: '🧬 Mudança de Conteúdo (MutationObserver)', observer: 'MutationObserver' },
        { id: 'navegacao', rotulo: '🧭 Navegação (Mudança de URL / Hash)', observer: 'hashchange/popstate' },
        { id: 'mudanca_titulo', rotulo: '🏷️ Mudança de Título', observer: 'title_observer' },
        { id: 'foco', rotulo: '🎯 Foco (Focus na Janela)', observer: 'window.focus' },
        { id: 'perda_foco', rotulo: '💤 Perda de Foco (Blur na Janela)', observer: 'window.blur' },
        { id: 'visibilidade', rotulo: '👁️ Visibilidade da Aba (VisibilityChange)', observer: 'visibilitychange' },
        { id: 'redimensionar', rotulo: '📐 Redimensionamento (Resize)', observer: 'window.resize' },
        { id: 'carregar_frame', rotulo: '🪟 Carregamento de Frame / Iframe', observer: 'iframe.load' },
        { id: 'ciclo_continuo', rotulo: '🔄 Ciclo Contínuo (Polling)', observer: 'interval' }
    ];

    const CATALOGO_EVENTOS_OBJETO = [
        { id: 'criacao', rotulo: '✨ Ao aparecer na página', observer: 'MutationObserver:appear' },
        { id: 'remocao', rotulo: '👻 Ao desaparecer da página', observer: 'MutationObserver:disappear' },
        { id: 'click', rotulo: '🖱️ Clique (Click)', observer: 'DOM:click' },
        { id: 'dblclick', rotulo: '🖱️ Duplo Clique (DblClick)', observer: 'DOM:dblclick' },
        { id: 'contextmenu', rotulo: '📋 Botão Direito (ContextMenu)', observer: 'DOM:contextmenu' },
        { id: 'mudanca_conteudo', rotulo: '🧬 Mudança de Conteúdo / Texto', observer: 'MutationObserver:text' },
        { id: 'mudanca_atributo', rotulo: '🏷️ Mudança de Atributo / Classe', observer: 'MutationObserver:attr' },
        { id: 'change', rotulo: '📝 Alteração de Valor (Change)', observer: 'DOM:change' },
        { id: 'input', rotulo: '⌨️ Digitação (Input)', observer: 'DOM:input' },
        { id: 'focus', rotulo: '🎯 Foco (Focus)', observer: 'DOM:focus' },
        { id: 'blur', rotulo: '💤 Perda de Foco (Blur)', observer: 'DOM:blur' },
        { id: 'mouseover', rotulo: '👆 Passar o Mouse (Hover / MouseOver)', observer: 'DOM:mouseover' },
        { id: 'keydown', rotulo: '⌨️ Tecla Pressionada (KeyDown)', observer: 'DOM:keydown' },
        { id: 'keyup', rotulo: '⌨️ Tecla Solta (KeyUp)', observer: 'DOM:keyup' },
        { id: 'submit', rotulo: '📨 Envio de Formulário (Submit)', observer: 'DOM:submit' },
        { id: 'habilitado', rotulo: '🔓 Ficou Habilitado (!disabled)', observer: 'StateObserver:enabled' },
        { id: 'desabilitado', rotulo: '🔒 Ficou Desabilitado (disabled)', observer: 'StateObserver:disabled' },
        { id: 'visivel', rotulo: '👁️ Ficou Visível (Visible)', observer: 'StateObserver:visible' },
        { id: 'oculto', rotulo: '🙈 Ficou Oculto (Hidden)', observer: 'StateObserver:hidden' },
        { id: 'contem_numero', rotulo: '🔢 Objeto Contém Número', observer: 'StateObserver:hasNumber' }
    ];

    const OPERADORES = [
        'igual', 'diferente', 'contem', 'maior', 'menor',
        'truthy', 'falsy', 'existeElemento', 'naoExisteElemento',
        'paginaContemTexto', 'paginaNaoContemTexto'
    ];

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

    function clonar(v) {
        return JSON.parse(JSON.stringify(v));
    }

    class JusGovOptionsAutomate {
        constructor(containerId) {
            this.containerId = containerId || 'containerAutomateComandosObjetos';
            this.container = null;
            this.dadosBase = {};

            this.contextosInternos = [];
            this.contextosUsuario = [];
            this.comandosUsuario = [];
            this.comandosOverrides = {};
            this.objetosUsuario = {};
            this.globaisInternas = [];
            this.globaisUsuario = [];
            this.globaisOcultas = [];
            this.variaveisUsuario = {};
            this.variaveisVivasGuia = null;
            this.estadoTesteVivo = {};
            this.inspecaoObjetoVivo = {};
            this.guiaAbertaPorCtx = {};
            this.sugestoesOnlineCache = {};
            this._sugestaoOnlinePendente = {};
            this.testeContinuo = null;
            this.objEditInline = null;
            this.abaVariaveisAtiva = 'todas';
            this.matrizSelecionadaId = '';
            this.rascunhoNovaVarEscalar = null;
            this.rascunhoNovoVinculoDom = null;
            this.rascunhoNovaMatriz = null;
            this.rotinasExpandidas = {};
            this.rotinasPaisExpandidas = {};
            this.mapaVisualAmpliado = {};
            this.subtelasAmpliado = false;
            /* ADR-017: Visao ampla colapsada no inicio + switch ciclico Sintese / Analitico / Detalhado */
            this.nivelDetalheStudio = 'sintese'; // 'sintese' | 'analitico' | 'detalhado'
            this.tudoExpandidoStudio = false;
            this.autoAprendizadoUi = (typeof window !== 'undefined' && typeof window.JusGovUiAutoAprendizado === 'function')
                ? new window.JusGovUiAutoAprendizado({ escopo: 'studio' })
                : null;
            if (this.autoAprendizadoUi) {
                this.autoAprendizadoUi.carregar().then((prefsUi) => {
                    if (prefsUi && prefsUi.nivelDetalhe) this.nivelDetalheStudio = prefsUi.nivelDetalhe;
                    if (prefsUi && typeof prefsUi.tudoExpandido === 'boolean') this.tudoExpandidoStudio = prefsUi.tudoExpandido;
                    if (prefsUi && prefsUi.orientacao) this.mapaVisualOrientacao = prefsUi.orientacao;
                    this._aplicarClasseNivelDetalheRaiz();
                }).catch(() => { });
            }
            this.painelBuscaGlobalAberto = false;
            this.termoBuscaGlobal = '';
            this.rascunhoNovaGlobal = null;
            this.statusGlobaisVivo = {};
            this.rascunhoNovaInternaSem = null;
            this.rascunhoNovaAssocGlobal = null;
            this.rascunhoNovoEstadoSub = null;
            this.rascunhoNovaRegiaoSub = null;
            this.rascunhoEvento = null;
            this.gravadorAcoesAtivo = false;
            this._listenerGravadorStorage = null;

            // Navegacao em arvore hierarquica + barra de abas abertas
            this.contextoAbertoId = null;
            this.visaoAtual = { tipo: 'raiz_contexto', filtroSubtela: 'TODAS', itemId: null };
            this.modoRaizContexto = 'visual'; // 'visual' | 'pastas'
            /* ADR-112 / UX-95: Modo inicial do editor detectado automaticamente pelo tamanho do monitor (grande = Split, pequeno = Código Condensado) */
            this.modoEditorComando = this.obterModoEditorIdealPorMonitor();
            /* ADR-114 / ADR-115 / UX-101: Idioma padrão dos comandos ('pt_BR' | 'en_US'), sincronizado com Opções (Help sempre em pt_BR) */
            this.idiomaCodigoAutomate = 'pt_BR';
            try {
                if (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense && typeof window.JusGovAutomateStudioIntellisense.carregarCatalogo === 'function') {
                    window.JusGovAutomateStudioIntellisense.carregarCatalogo().catch(() => { });
                }
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    chrome.storage.local.get(['jusgovAutomatePrefsPadrao'], (dPr) => {
                        const pr = (dPr && dPr.jusgovAutomatePrefsPadrao) || {};
                        if (pr.idiomaCodigo === 'en_US' || pr.idiomaCodigo === 'pt_BR') this.idiomaCodigoAutomate = pr.idiomaCodigo;
                    });
                }
            } catch (_) { }
            this.pilhaHistorico = [];
            this.abasAbertas = []; // [{ chave, tipo, itemId, titulo, sujo }]

            /* ADR-017: Todos os nos hierarquicos colapsados no inicio (visao ampla), expansivel em 1 clique no cabecalho */
            this.nosExpandidos = {
                subtelas: false,
                eventos: false,
                comandos: false,
                objetos: false,
                variaveis: false,
                dialogos: false
            };

            this.buscaArvore = '';
            this.buscaLista = '';

            // Rascunhos em memoria (preservados por aba aberta!)
            this.cacheRascunhosCmd = {};
            this.cacheRascunhosObj = {};
            this.pilhaUndoCmd = [];
            this.pilhaRedoCmd = [];
            this.caminhoLinhaEditando = null;
            this.caminhoLinhaSelecionada = null;
            this.objetosSelecionadosLote = [];
            this.rascunhoLoteObjetos = null;
            this.arrastandoPasso = null;
            this.historicoUndoSeletor = [];
            this.rascunhoNovoContexto = null;
            this.rascunhoNovaSubtela = null;
            this.editandoPropriedadesCtx = false;
            this.alturaManualPx = null;
            this.larguraArvoreManualPx = null;
            try {
                const lw = Number(localStorage.getItem('jusgovAutomateStudioLarguraArvorePx'));
                if (Number.isFinite(lw) && lw >= 170 && lw <= 620) this.larguraArvoreManualPx = lw;
            } catch (_) { }
            try {
                const hSalva = Number(localStorage.getItem('jusgovAutomateStudioAlturaPx'));
                if (Number.isFinite(hSalva) && hSalva >= 360) this.alturaManualPx = hSalva;
            } catch (_) { }

            this.avisoTexto = '';
            this.avisoTipo = 'ok';
            if (typeof window !== 'undefined') window.__JUSGOV_STUDIO_ATUAL__ = this;

            this.motorVisual = (typeof window !== 'undefined' && typeof window.JusGovOptionsAutomateVisual === 'function')
                ? new window.JusGovOptionsAutomateVisual(this)
                : null;

            this._registrarAtalhoTeclado();
            this._registrarMenuCopiarNomes();
            this._conectarObserverMonitorGlobalStudio();
        }

        _registrarMenuCopiarNomes() {
            if (typeof document === 'undefined' || this._menuCopiarNomesRegistrado) return;
            this._menuCopiarNomesRegistrado = true;
            const removerMenu = () => {
                const ant = document.getElementById('jusgov-studio-ctx-copy');
                if (ant && ant.parentNode) ant.parentNode.removeChild(ant);
            };
            const copiarTexto = async (valor) => {
                const s = String(valor || '');
                if (!s) return;
                try {
                    if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(s);
                    else throw new Error('fallback');
                } catch (_) {
                    const ta = document.createElement('textarea');
                    ta.value = s;
                    ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
                    document.body.appendChild(ta);
                    ta.select();
                    try { document.execCommand('copy'); } catch (_e) { }
                    document.body.removeChild(ta);
                }
                this.avisoTexto = 'Copiado: ' + s;
                this.avisoTipo = 'ok';
                const toast = document.createElement('div');
                toast.textContent = '📋 Copiado: ' + s;
                toast.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:2147483647;background:#0f172a;color:#6ee7b7;border:1px solid #059669;border-radius:6px;padding:6px 10px;font-size:11px;font-family:Consolas,monospace;box-shadow:0 6px 18px rgba(0,0,0,0.45);pointer-events:none;';
                document.body.appendChild(toast);
                setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 1600);
            };
            const extrairNomeAlvo = (elInicial) => {
                if (!elInicial || !(elInicial instanceof Element)) return null;
                const comAttr = elInicial.closest('[data-copiar-nome]');
                if (comAttr && comAttr.dataset && comAttr.dataset.copiarNome) {
                    return String(comAttr.dataset.copiarNome).trim();
                }
                const rxPref = /@?(?:Obj_|Win_|CMD_|Cmd_|Evt_|Var_|cfg_|tabela|v_|c_|s_|t_|al_|g_|pje_)[A-Za-z0-9_.\-ºª]+/i;
                let cur = elInicial;
                for (let d = 0; d < 4 && cur && cur !== this.container; d++) {
                    const txt = String(cur.textContent || '').replace(/\s+/g, ' ').trim();
                    if (txt && txt.length <= 160) {
                        const mPref = txt.match(rxPref);
                        if (mPref) return mPref[0];
                        const tag = (cur.tagName || '').toUpperCase();
                        if (tag === 'STRONG' || tag === 'CODE' || tag === 'BUTTON' || tag === 'SPAN' || tag === 'TD' || cur.classList.contains('st-leaf')) {
                            const limpo = txt
                                .replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF⚡📌🔒🧩📍📊🏛️🪟⚙️📄✏️✎✓✕×🚫\s]+/gu, '')
                                .replace(/\s*(?:\[\d+\]|\(\d+\))\s*$/g, '')
                                .trim();
                            if (/^@?[A-Za-z_][A-Za-z0-9_.\-ºª]{1,64}$/.test(limpo)) return limpo;
                        }
                    }
                    cur = cur.parentElement;
                }
                return null;
            };
            document.addEventListener('click', removerMenu);
            document.addEventListener('scroll', removerMenu, true);
            document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') removerMenu(); });
            /* ADR-037: Menu de botão direito unificado exclusivamente em shell._abrirMenuContextoStudio (sem menus sobrepostos) */
        }

        _registrarAtalhoTeclado() {
            if (typeof document === 'undefined') return;
            document.addEventListener('keydown', (ev) => {
                if (ev.key === 'Escape') {
                    const mCtx = document.getElementById('jusgov-studio-context-menu');
                    if (mCtx) { mCtx.remove(); return; }
                    const mIa = document.getElementById('jusgov-studio-modal-ia');
                    if (mIa) { mIa.remove(); return; }
                }
                if (!this.container || !this.contextoAbertoId || !this.container.offsetParent) return;
                const el = ev.target;
                const tag = (el && el.tagName) ? el.tagName.toUpperCase() : '';
                const editandoTexto = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el && el.isContentEditable);
                if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
                    if (['editor_comando', 'editor_objeto', 'editor_objetos_lote'].includes(this.visaoAtual.tipo)) {
                        ev.preventDefault();
                        const ctx = this.obterContexto(this.contextoAbertoId);
                        if (!ctx) return;
                        if (this.visaoAtual.tipo === 'editor_comando') this._salvarComandoAtual(ctx);
                        else if (this.visaoAtual.tipo === 'editor_objeto') this._salvarObjetoAtual(ctx);
                        else this._salvarObjetosLoteAtual(ctx);
                    }
                } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && this.visaoAtual.tipo === 'editor_comando' && !editandoTexto) {
                    ev.preventDefault();
                    this.desfazerPassoComando();
                } else if (!ev.ctrlKey && !ev.metaKey && !ev.altKey && ev.key === 'Backspace' && !editandoTexto) {
                    if (document.getElementById('jusgov-studio-modal-ia')) return;
                    const mCtx = document.getElementById('jusgov-studio-context-menu');
                    if (mCtx) mCtx.remove();
                    ev.preventDefault();
                    this.voltarUmNivel();
                }
            });
        }

        _formatarSegmentoUid(seg) {
            const STOP_PT = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'a', 'o', 'as', 'os', 'para', 'por', 'com', 'um', 'uma']);
            const semAcento = String(seg || '')
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                .trim();
            if (!semAcento) return '';
            const tokens = semAcento.split(/\s+/).filter(Boolean);
            const filtrados = tokens.length > 1
                ? tokens.filter((t) => !STOP_PT.has(t.toLowerCase()))
                : tokens;
            const usar = filtrados.length > 0 ? filtrados : tokens;
            const norm = usar.map((tok) => {
                const limpo = tok.replace(/[^A-Za-z0-9$-]/g, '');
                if (!limpo) return '';
                return limpo.split('-').filter(Boolean).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('-');
            }).filter(Boolean);
            return norm.join('-');
        }

        _sanitizarUid(bruto) {
            const raw = String(bruto || '').trim();
            if (!raw) return '';
            return raw.split('_')
                .map((seg) => this._formatarSegmentoUid(seg))
                .filter(Boolean)
                .join('_');
        }

        _removerPrefixoPadrao(nome) {
            return String(nome || '').trim().replace(/^(?:Obj|Var|Win|Cmd|Mat|Dlg|Reg|Est|Glb|v)_+/i, '');
        }

        /* ADR-102 / ROOT-29: Prefixos redundantes (Obj_, Win_, Var_, Evt_, Cmd_) abolidos — apenas C_ permanece para Constantes imutáveis */
        /* ADR-103 / ROOT-29: Todos os prefixos redundantes (Obj_, Win_, Var_, Evt_, Cmd_, C_) abolidos — sigilo + _ identifica o tipo (&_Const, $_Var, @_Obj, #_Tela, %_Evt, $$_Global) */
        _aplicarPrefixoUid(bruto, _tipoPrefixo = '') {
            const limpo = this._sanitizarUid(bruto);
            if (!limpo) return '';
            return limpo.replace(/^(?:Obj|Win|Var|Evt|Cmd|C)_+/i, '') || limpo;
        }

        _sugerirNomeComPai(tipoPrefixo, nomeBase = '', nomePai = '', nomeJanela = '') {
            const partesBrutas = [nomeBase, nomePai, nomeJanela]
                .map((x) => this._sanitizarUid(this._removerPrefixoPadrao(x)).replace(/^_+|_+$/g, ''))
                .filter(Boolean);
            const partesFinais = [];
            partesBrutas.forEach((pt) => {
                const ptLow = pt.toLowerCase();
                const jaContido = partesFinais.some((ex) => {
                    const exLow = ex.toLowerCase();
                    return exLow === ptLow || exLow.includes(ptLow);
                });
                if (!jaContido) partesFinais.push(pt);
            });
            const miolo = partesFinais.join('_');
            if (tipoPrefixo === 'C_') return miolo ? this._aplicarPrefixoUid(miolo, 'C_') : 'C_VALOR';
            return miolo || 'Item';
        }

        _obterNomeJanelaSubtela(ctx, subtelaId) {
            if (!ctx || !subtelaId) return '';
            const st = (Array.isArray(ctx.subtelas) ? ctx.subtelas : []).find((s) => s && s.id === subtelaId);
            return st ? (st.nome || st.id || '') : '';
        }

        _obterCaminhoQualificadoObjeto(ctx, ob) {
            if (!ob || !ob.id) return '';
            if (!ob.subtelaId) return 'Win.' + ob.id;
            const mapa = new Map((Array.isArray(ctx && ctx.subtelas) ? ctx.subtelas : []).filter((s) => s && s.id).map((s) => [s.id, s]));
            const cadeia = [];
            let cur = mapa.get(ob.subtelaId);
            let g = 0;
            while (cur && g++ < 10) {
                cadeia.unshift(cur.nome || cur.id);
                cur = cur.paiSubtelaId ? mapa.get(cur.paiSubtelaId) : null;
            }
            return (cadeia.length > 0 ? cadeia.join('.') : 'Win') + '.' + ob.id;
        }

        _propagarRenomeacaoNoContexto(ctx, tipo, antigo, novo) {
            if (!ctx || !antigo || !novo || antigo === novo) return;
            const escRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const rxTok = new RegExp('(^|[^A-Za-z0-9_$-])' + escRx(antigo) + '(?=$|[^A-Za-z0-9_$-])', 'g');
            const subStr = (str) => (typeof str === 'string' && str.includes(antigo)) ? str.replace(rxTok, '$1' + novo) : str;

            const atualizarPassos = (lista) => {
                if (!Array.isArray(lista)) return;
                lista.forEach((p) => {
                    if (!p || typeof p !== 'object') return;
                    if (tipo === 'objeto') {
                        ['objeto', 'objetoAlvo', 'objetoOrigem', 'objetoDestino', 'objetoMenu'].forEach((k) => {
                            if (typeof p[k] === 'string') p[k] = subStr(p[k]);
                        });
                    } else if (tipo === 'variavel') {
                        ['variavel', 'variavelDestino', 'variavelResultados', 'variavelItem', 'variavelIndice', 'condicao', 'valor', 'texto', 'expressao', 'url', 'titulo'].forEach((k) => {
                            if (typeof p[k] === 'string') p[k] = subStr(p[k]);
                        });
                    } else if (tipo === 'janela') {
                        if (p.subtelaId === antigo) p.subtelaId = novo;
                        ['objeto', 'objetoAlvo', 'condicao', 'expressao'].forEach((k) => {
                            if (typeof p[k] === 'string') p[k] = subStr(p[k]);
                        });
                    }
                    if (Array.isArray(p.passos)) atualizarPassos(p.passos);
                    if (Array.isArray(p.entao)) atualizarPassos(p.entao);
                    if (Array.isArray(p.senao)) atualizarPassos(p.senao);
                    if (Array.isArray(p.ramos)) p.ramos.forEach((rm) => atualizarPassos(Array.isArray(rm) ? rm : (rm && rm.passos)));
                    if (Array.isArray(p.aoErro)) atualizarPassos(p.aoErro);
                });
            };

            const atualizarCmdObj = (cmd) => {
                if (!cmd || typeof cmd !== 'object') return;
                if (tipo === 'janela' && cmd.subtelaId === antigo) cmd.subtelaId = novo;
                if (typeof cmd.codigoJg === 'string') cmd.codigoJg = subStr(cmd.codigoJg);
                atualizarPassos(cmd.passos);
            };

            if (Array.isArray(this.comandosUsuario)) {
                this.comandosUsuario.forEach((c) => { if (c && (!c.contextoId || c.contextoId === ctx.id)) atualizarCmdObj(c); });
            }
            if (this.comandosOverrides && typeof this.comandosOverrides === 'object') {
                Object.keys(this.comandosOverrides).forEach((k) => atualizarCmdObj(this.comandosOverrides[k]));
            }
            if (this.cacheRascunhosCmd && typeof this.cacheRascunhosCmd === 'object') {
                Object.keys(this.cacheRascunhosCmd).forEach((k) => {
                    const rc = this.cacheRascunhosCmd[k];
                    if (rc && (!rc.contextoId || rc.contextoId === ctx.id)) atualizarCmdObj(rc);
                });
            }
            if (tipo === 'objeto') {
                const slotV = this._garantirSlotVariaveisUsuario(ctx.id);
                if (slotV && Array.isArray(slotV.vinculosDom)) {
                    slotV.vinculosDom.forEach((v) => { if (v && v.objeto === antigo) v.objeto = novo; });
                }
            }
            const idxCuEv = this.contextosUsuario.findIndex((x) => x && x.id === ctx.id);
            const evsAtuais = idxCuEv >= 0 && Array.isArray(this.contextosUsuario[idxCuEv].eventos)
                ? this.contextosUsuario[idxCuEv].eventos
                : (Array.isArray(ctx.eventos) ? clonar(ctx.eventos) : null);
            if (Array.isArray(evsAtuais)) {
                let alterouEv = false;
                evsAtuais.forEach((ev) => {
                    if (!ev || typeof ev !== 'object') return;
                    if (tipo === 'janela' && ev.subtelaId === antigo) { ev.subtelaId = novo; alterouEv = true; }
                    if (tipo === 'objeto' && ev.objetoId === antigo) { ev.objetoId = novo; alterouEv = true; }
                    if (tipo === 'comando' && Array.isArray(ev.comandos)) {
                        ev.comandos = ev.comandos.map((cm) => {
                            if (cm === antigo) { alterouEv = true; return novo; }
                            return cm;
                        });
                    }
                });
                if (alterouEv) {
                    if (idxCuEv >= 0) this.contextosUsuario[idxCuEv].eventos = evsAtuais;
                    else this.contextosUsuario.push({ id: ctx.id, eventos: evsAtuais });
                }
            }
        }

        _gerarUidPorReferencia(textoBase, fallbackPrefixo = 'Obj') {
            const limpo = String(textoBase || '')
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                .replace(/[^\p{L}\p{N}\s_-]+/gu, ' ')
                .trim()
                .replace(/\s+/g, '_')
                .replace(/^_+|_+$/g, '')
                .slice(0, 26);
            const sufixo = Math.random().toString(36).slice(2, 5);
            const base = limpo || fallbackPrefixo;
            return this._aplicarPrefixoUid(base + '_' + sufixo, 'Obj_');
        }

        obterMetaAcao(tipo) {
            return MAPA_ACOES[String(tipo || '').toUpperCase()] || { icone: '▪️', cor: '#94a3b8', tag: tipo, rotuloCurto: tipo, rotulo: tipo };
        }

        _ehModoEmbed() {
            if (typeof window === 'undefined') return false;
            try {
                if (window !== window.top) return true;
                return /[?&]embed=1\b/.test(String(window.location && window.location.search || ''));
            } catch (_) {
                return true;
            }
        }

        _notificarAlturaPaiEmbed() {
            if (!this._ehModoEmbed() || typeof window === 'undefined' || !window.parent || window.parent === window) return;
            try {
                const h = Math.max(460, Math.ceil((this.container && this.container.scrollHeight) || document.documentElement.scrollHeight || 540));
                window.parent.postMessage({ tipo: 'JUSGOV_STUDIO_IFRAME_HEIGHT', altura: h }, '*');
            } catch (_) { }
        }

        async _sincronizarCatalogoExternoJson() {
            if (this._catalogoExternoCarregado) return;
            this._catalogoExternoCarregado = true;
            try {
                let dadosCat = null;
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function' && typeof fetch === 'function') {
                    const resp = await fetch(chrome.runtime.getURL('src/mod-automate/automate-studio-catalogo.json')).catch(() => null);
                    if (resp && resp.ok) {
                        const tx = await resp.text();
                        const limpo = tx.replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim();
                        if (limpo) dadosCat = JSON.parse(limpo);
                    }
                }
                if (dadosCat && typeof dadosCat === 'object') {
                    if (Array.isArray(dadosCat.acoes) && dadosCat.acoes.length > 0) {
                        CATALOGO_ACOES.length = 0;
                        dadosCat.acoes.forEach((a) => { CATALOGO_ACOES.push(a); MAPA_ACOES[a.acao] = a; });
                    }
                    if (Array.isArray(dadosCat.gatilhos) && dadosCat.gatilhos.length > 0) {
                        GATILHOS.length = 0; dadosCat.gatilhos.forEach((g) => GATILHOS.push(g));
                    }
                    if (Array.isArray(dadosCat.eventosJanela) && dadosCat.eventosJanela.length > 0) {
                        CATALOGO_EVENTOS_JANELA.length = 0; dadosCat.eventosJanela.forEach((e) => CATALOGO_EVENTOS_JANELA.push(e));
                    }
                    if (Array.isArray(dadosCat.eventosObjeto) && dadosCat.eventosObjeto.length > 0) {
                        CATALOGO_EVENTOS_OBJETO.length = 0; dadosCat.eventosObjeto.forEach((e) => CATALOGO_EVENTOS_OBJETO.push(e));
                    }
                    if (Array.isArray(dadosCat.operadores) && dadosCat.operadores.length > 0) {
                        OPERADORES.length = 0; dadosCat.operadores.forEach((o) => OPERADORES.push(o));
                    }
                }
            } catch (_) { }
        }

        async inicializar() {
            this._sincronizarCatalogoExternoJson();
            if (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente && typeof window.JusGovMarcaStdlibCryptoAmbiente.carregarCatalogoAjudaDefinicao === 'function') {
                window.JusGovMarcaStdlibCryptoAmbiente.carregarCatalogoAjudaDefinicao().catch(() => { });
            }
            this.container = document.getElementById(this.containerId);
            if (!this.container) return;
            if (typeof document !== 'undefined' && document.body) {
                document.body.classList.toggle('modo-embed', this._ehModoEmbed());
                document.body.classList.toggle('modo-ampliado', !this._ehModoEmbed());
            }
            if (!this.motorVisual && typeof window !== 'undefined' && typeof window.JusGovOptionsAutomateVisual === 'function') {
                this.motorVisual = new window.JusGovOptionsAutomateVisual(this);
            }
            await this.carregarDados();
            this._processarParametrosUrlStudio();
            this._vincularControlesTopoStandalone();
            this._instalarObservadorEmbed();
            this._inicializarProtocoloLiveStudio();
            this.renderizar();
        }

        /* ADR-083 (1a): Conecta o Studio ao JusGovStudioMessageBus, JusGovDiagnosticService e JusGovChromePortBridge */
        _inicializarProtocoloLiveStudio() {
            if (this._studioBus) return;
            const BusCls = (typeof window !== 'undefined' && window.JusGovStudioMessageBus) || null;
            const DiagCls = (typeof window !== 'undefined' && window.JusGovDiagnosticService) || null;
            if (typeof BusCls !== 'function') return;
            this._studioBus = new BusCls();
            this._studioDiagService = (typeof DiagCls === 'function') ? new DiagCls(this._studioBus) : null;
            this._studioPortBridge = null;
            this._studioPortBridgeUnsub = null;
            this._studioBridgeTabId = 0;
            this._studioDebugPausaLive = null;
            this._studioUltimoDiagLive = null;
            this._studioBreakpointsSet = new Set();

            this._studioBus.on('Diagnostic.reported', (diag) => {
                this._studioUltimoDiagLive = diag;
                this._atualizarDiagBoxLiveStudio(diag);
            });
            this._studioBus.on('Debugger.breakpointsChanged', (evBp) => {
                if (!evBp || evBp.origin === 'studio') return;
                if (Array.isArray(evBp.lines)) this._aplicarBreakpointsExternosStudio(evBp.lines);
            });
            this._studioBus.on('Debugger.paused', (evP) => {
                const topF = (evP && Array.isArray(evP.callStack) && evP.callStack[0]) ? evP.callStack[0] : null;
                const varsPlanas = Object.assign(
                    {},
                    (evP && evP.varsPorEscopo && evP.varsPorEscopo.ambiente) || {},
                    (evP && evP.varsPorEscopo && evP.varsPorEscopo.globais) || {},
                    (evP && evP.varsPorEscopo && evP.varsPorEscopo.contexto) || {},
                    (evP && evP.varsPorEscopo && evP.varsPorEscopo.locais) || {},
                    (evP && evP.vars) || {},
                    (topF && topF.locals) || {}
                );
                this._studioDebugPausaLive = {
                    linha: Number((topF && topF.line) || (evP && evP.linha) || 0),
                    rotina: String((topF && topF.name) || 'rotina'),
                    reason: String((evP && evP.reason) || 'step'),
                    callStack: (evP && Array.isArray(evP.callStack)) ? evP.callStack : [],
                    varsPorEscopo: (evP && evP.varsPorEscopo) || null,
                    varsPlanas,
                    ts: Date.now()
                };
                this._atualizarBannerPausaLiveStudio();
                this._renderizarGutterBreakpointsStudio();
                this._atualizarDestaqueFluxoLiveStudio(true);
                this._atualizarDestaqueCondensadoLiveStudio(true);
            });
            this._studioBus.on('Debugger.resumed', () => {
                this._studioDebugPausaLive = null;
                this._atualizarBannerPausaLiveStudio();
                this._renderizarGutterBreakpointsStudio();
                this._atualizarDestaqueFluxoLiveStudio(false);
                this._atualizarDestaqueCondensadoLiveStudio(false);
            });
            this._studioBus.on('Execution.finished', () => {
                this._studioDebugPausaLive = null;
                this._atualizarBannerPausaLiveStudio();
                this._renderizarGutterBreakpointsStudio();
                this._atualizarDestaqueFluxoLiveStudio(false);
                this._atualizarDestaqueCondensadoLiveStudio(false);
            });

            /* Hidrata tabId e breakpoints ativos do storage + sincronização bidirecional com Side Panel */
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.get(['jusgovSidePanelUltimoAlvo', 'jusgovDebugBreakpointsAtivos'], (d) => {
                    const ult = d && d.jusgovSidePanelUltimoAlvo;
                    if (ult && Number(ult.tabId) > 0) this._conectarBridgeAbaStudio(Number(ult.tabId));
                    const regBp = d && d.jusgovDebugBreakpointsAtivos;
                    if (regBp && Array.isArray(regBp.lines)) this._aplicarBreakpointsExternosStudio(regBp.lines);
                });
                if (chrome.storage.onChanged && typeof chrome.storage.onChanged.addListener === 'function') {
                    chrome.storage.onChanged.addListener((changes, area) => {
                        if (area !== 'local' || !changes || !changes.jusgovDebugBreakpointsAtivos) return;
                        const nv = changes.jusgovDebugBreakpointsAtivos.newValue;
                        if (nv && nv.origin !== 'studio' && Array.isArray(nv.lines)) {
                            this._aplicarBreakpointsExternosStudio(nv.lines);
                        }
                    });
                }
            }
        }

        /* ADR-084 (1a): Gestão de Breakpoints clicáveis no Studio sincronizados com Side Panel e Motor */
        _obterBreakpointsStudio() {
            if (!this._studioBreakpointsSet) this._studioBreakpointsSet = new Set();
            return Array.from(this._studioBreakpointsSet).sort((a, b) => a - b);
        }

        _alternarBreakpointStudio(numLinha) {
            const n = Number(numLinha);
            if (!Number.isInteger(n) || n <= 0) return;
            if (!this._studioBreakpointsSet) this._studioBreakpointsSet = new Set();
            if (this._studioBreakpointsSet.has(n)) this._studioBreakpointsSet.delete(n);
            else this._studioBreakpointsSet.add(n);
            this._publicarBreakpointsStudio();
        }

        _limparBreakpointsStudio() {
            if (!this._studioBreakpointsSet) this._studioBreakpointsSet = new Set();
            this._studioBreakpointsSet.clear();
            this._publicarBreakpointsStudio();
        }

        _publicarBreakpointsStudio() {
            const bps = this._obterBreakpointsStudio();
            const rotId = (this._studioEditorLiveRef && this._studioEditorLiveRef.cmdId)
                || (this._studioFluxoLiveRef && this._studioFluxoLiveRef.cmdId) || '';
            this._renderizarGutterBreakpointsStudio();
            this._atualizarChipsBreakpointsFluxoStudio();
            this._atualizarChipsBreakpointsCondensadoStudio();
            if (this._studioBus) {
                this._studioBus.emit('Debugger.breakpointsChanged', { file: rotId, lines: bps, origin: 'studio' });
                if (this._studioPortBridge && this._studioPortBridge.estaConectado()) {
                    this._studioBus.send('Debugger.setBreakpoints', { file: rotId, lines: bps, origin: 'studio' }, 2500).catch(() => { });
                }
            }
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    chrome.storage.local.set({
                        jusgovDebugBreakpointsAtivos: { lines: bps, rotinaId: rotId, origin: 'studio', ts: Date.now() }
                    }).catch(() => { });
                }
            } catch (_) { }
        }

        _aplicarBreakpointsExternosStudio(linesRaw) {
            if (!this._studioBreakpointsSet) this._studioBreakpointsSet = new Set();
            const novoSet = new Set(
                (Array.isArray(linesRaw) ? linesRaw : []).map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0)
            );
            this._studioBreakpointsSet = novoSet;
            this._renderizarGutterBreakpointsStudio();
            this._atualizarChipsBreakpointsFluxoStudio();
            this._atualizarChipsBreakpointsCondensadoStudio();
        }

        _renderizarGutterBreakpointsStudio() {
            const ref = this._studioEditorLiveRef;
            if (!ref || !ref.gutter || !ref.gutter.isConnected || !ref.txtEd) return;
            const totalLinhas = Math.max(1, String(ref.txtEd.value || '').split(/\r?\n/).length);
            const bpSet = this._studioBreakpointsSet || new Set();
            const linhaPausada = (this._studioDebugPausaLive && Number(this._studioDebugPausaLive.linha)) || 0;

            ref.gutter.textContent = '';
            const frag = document.createDocumentFragment();
            for (let ln = 1; ln <= totalLinhas; ln++) {
                const temBp = bpSet.has(ln);
                const ehPausa = linhaPausada > 0 && ln === linhaPausada;
                const row = document.createElement('div');
                row.className = 'studio-bp-row' + (temBp ? ' has-bp' : '') + (ehPausa ? ' is-paused' : '');
                row.dataset.linha = String(ln);
                row.title = `Linha ${ln} — clique para ${temBp ? 'remover' : 'marcar'} breakpoint sincronizado`;
                const dot = document.createElement('span');
                dot.className = 'studio-bp-dot';
                dot.textContent = ehPausa ? '▶' : (temBp ? '●' : '');
                const num = document.createElement('span');
                num.textContent = String(ln);
                row.append(dot, num);
                row.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    this._alternarBreakpointStudio(ln);
                });
                frag.appendChild(row);
            }
            ref.gutter.appendChild(frag);
            ref.gutter.scrollTop = ref.txtEd.scrollTop;

            if (ref.btnBpResumo && ref.btnBpResumo.isConnected) {
                const qtd = bpSet.size;
                ref.btnBpResumo.textContent = qtd > 0 ? `🔴 ${qtd} BP` : '⚪ 0 BP';
                ref.btnBpResumo.title = qtd > 0
                    ? `Breakpoints ativos: L${Array.from(bpSet).sort((a, b) => a - b).join(', L')} — clique para limpar todos`
                    : 'Clique no número da linha na margem esquerda para marcar breakpoints sincronizados com o Painel Lateral';
            }
        }

        _atualizarChipsBreakpointsFluxoStudio() {
            const refF = this._studioFluxoLiveRef;
            if (!refF || !refF.palco || !refF.palco.isConnected) return;
            const bpSet = this._studioBreakpointsSet || new Set();
            refF.palco.querySelectorAll('[data-studio-bp-linha]').forEach((chip) => {
                const ln = Number(chip.dataset.studioBpLinha || 0);
                const temBp = bpSet.has(ln);
                chip.classList.toggle('has-bp', temBp);
                chip.textContent = (temBp ? '🔴 ' : '') + 'L' + ln;
                chip.title = `Linha ${ln} — clique para ${temBp ? 'remover' : 'marcar'} breakpoint sincronizado`;
            });
        }

        /* ADR-084 (1b): Destaca o nó/bloco exato no Fluxograma Visual quando `Debugger.paused` ocorrer */
        _atualizarDestaqueFluxoLiveStudio(rolarAteNo = false) {
            const refF = this._studioFluxoLiveRef;
            if (!refF || !refF.palco || !refF.palco.isConnected) return;
            const p = this._studioDebugPausaLive;

            /* Limpa destaques anteriores no Fluxograma */
            refF.palco.querySelectorAll('.studio-no-dbg-pausado').forEach((el) => el.classList.remove('studio-no-dbg-pausado'));
            refF.palco.querySelectorAll('.studio-badge-dbg-pausado').forEach((el) => el.remove());

            if (!p || !p.linha) {
                if (refF.fluxoPauseBanner) refF.fluxoPauseBanner.style.display = 'none';
                return;
            }

            const VisCls = (typeof window !== 'undefined' && window.JusGovOptionsAutomateVisual) || null;
            const passoHit = (VisCls && typeof VisCls.resolverPassoParaLinha === 'function' && refF.mapaLinhas)
                ? VisCls.resolverPassoParaLinha(refF.mapaLinhas, p.linha)
                : null;

            let elAlvo = null;
            if (passoHit && passoHit.caminho) {
                const candidatos = refF.palco.querySelectorAll('[data-studio-passo-caminho]');
                for (let i = 0; i < candidatos.length; i++) {
                    if (candidatos[i].dataset.studioPassoCaminho === passoHit.caminho) {
                        elAlvo = candidatos[i];
                        break;
                    }
                }
            }
            if (!elAlvo) {
                const todosNos = refF.palco.querySelectorAll('[data-studio-passo-linha]');
                for (let i = 0; i < todosNos.length; i++) {
                    const ini = Number(todosNos[i].dataset.studioPassoLinha || 0);
                    const fim = Number(todosNos[i].dataset.studioPassoLinhaFim || ini);
                    if (p.linha >= ini && p.linha <= fim) elAlvo = todosNos[i];
                }
            }

            if (refF.fluxoPauseBanner) {
                refF.fluxoPauseBanner.style.display = 'flex';
                if (refF.fluxoPauseTxt) {
                    const acTxt = passoHit ? ` · Bloco ${passoHit.acao}` : '';
                    refF.fluxoPauseTxt.textContent = `⏸ Fluxo Pausado em ${p.rotina}() · Linha L${p.linha}${acTxt} (${p.reason})`;
                }
            }

            /* Remove popovers antigos antes de anexar o novo */
            refF.palco.querySelectorAll('.studio-vars-popover-wrap').forEach((el) => el.remove());

            if (elAlvo) {
                elAlvo.classList.add('studio-no-dbg-pausado');
                const hdrAlvo = elAlvo.firstElementChild;
                if (hdrAlvo) {
                    const badge = document.createElement('span');
                    badge.className = 'studio-badge-dbg-pausado';
                    badge.textContent = `⏸ PAUSADO L${p.linha}`;
                    hdrAlvo.insertBefore(badge, hdrAlvo.firstChild);

                    /* ADR-085 (1b): Popover rápido no cabeçalho do nó pausado com os valores ao vivo das variáveis usadas no passo */
                    const varsDoNo = String(elAlvo.dataset.studioPassoVars || '').split(',').map((s) => s.trim()).filter(Boolean);
                    const mapaV = (p.varsPlanas && typeof p.varsPlanas === 'object') ? p.varsPlanas : {};
                    const chavesMostrar = varsDoNo.length > 0 ? varsDoNo : Object.keys(mapaV).slice(0, 8);
                    if (chavesMostrar.length > 0) {
                        const wrapPop = document.createElement('span');
                        wrapPop.className = 'studio-vars-popover-wrap';
                        const btnPop = document.createElement('button');
                        btnPop.type = 'button';
                        btnPop.className = 'studio-vars-popover-btn';
                        btnPop.textContent = `📦 ${chavesMostrar.length} var${chavesMostrar.length > 1 ? 's' : ''}`;
                        btnPop.title = 'Passe o mouse ou clique para inspecionar valores ao vivo das variáveis deste passo';
                        btnPop.addEventListener('click', (evP) => { evP.stopPropagation(); wrapPop.classList.toggle('is-open'); });
                        const cardPop = document.createElement('div');
                        cardPop.className = 'studio-vars-popover-card';
                        const titPop = document.createElement('div');
                        titPop.style.cssText = 'color:#38bdf8;font-weight:800;margin-bottom:2px;';
                        titPop.textContent = varsDoNo.length > 0 ? `📦 Variáveis do Passo (L${p.linha})` : `📦 Variáveis Ativas (L${p.linha})`;
                        cardPop.appendChild(titPop);
                        chavesMostrar.slice(0, 12).forEach((vk) => {
                            const rPop = document.createElement('div');
                            rPop.className = 'studio-vars-pop-row';
                            const spK = document.createElement('span');
                            spK.className = 'studio-vars-pop-k';
                            spK.textContent = '$' + vk;
                            const rawV = Object.prototype.hasOwnProperty.call(mapaV, vk) ? mapaV[vk] : undefined;
                            const valFmt = rawV === undefined ? '(indefinida)' : (rawV === '' ? '∅' : (typeof rawV === 'object' ? JSON.stringify(rawV) : String(rawV)));
                            const spV = document.createElement('span');
                            spV.className = 'studio-vars-pop-v';
                            spV.textContent = valFmt.slice(0, 100);
                            spV.title = valFmt;
                            rPop.append(spK, spV);
                            cardPop.appendChild(rPop);
                        });
                        wrapPop.append(btnPop, cardPop);
                        badge.insertAdjacentElement('afterend', wrapPop);
                    }
                }
                if (rolarAteNo && typeof elAlvo.scrollIntoView === 'function') {
                    try { elAlvo.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) { }
                }
            }
        }

        /* ADR-085 (1a): Sincronia de Breakpoints + Destaque Pausado na Visão Condensada de Linhas (Algoritmo) */
        _atualizarChipsBreakpointsCondensadoStudio() {
            const refC = this._studioCondensadoLiveRef;
            if (!refC || !refC.box || !refC.box.isConnected) return;
            const bpSet = this._studioBreakpointsSet || new Set();
            refC.box.querySelectorAll('[data-studio-cond-bp-linha]').forEach((chip) => {
                const ln = Number(chip.dataset.studioCondBpLinha || 0);
                const temBp = bpSet.has(ln);
                chip.classList.toggle('has-bp', temBp);
                chip.textContent = (temBp ? '● ' : '') + String(ln).padStart(2, '0');
                chip.title = `Linha ${ln} — clique para ${temBp ? 'remover' : 'marcar'} breakpoint sincronizado`;
            });
        }

        _atualizarDestaqueCondensadoLiveStudio(rolarAteLinha = false) {
            const refC = this._studioCondensadoLiveRef;
            if (!refC || !refC.box || !refC.box.isConnected) return;
            const p = this._studioDebugPausaLive;
            refC.box.querySelectorAll('.studio-algo-row-pausado').forEach((el) => el.classList.remove('studio-algo-row-pausado'));
            refC.box.querySelectorAll('.studio-badge-dbg-pausado').forEach((el) => el.remove());
            if (!p || !p.linha) {
                if (refC.algoPauseBanner) refC.algoPauseBanner.style.display = 'none';
                return;
            }
            const VisCls = (typeof window !== 'undefined' && window.JusGovOptionsAutomateVisual) || null;
            const hitC = (VisCls && typeof VisCls.resolverPassoParaLinha === 'function' && refC.mapaLinhas)
                ? VisCls.resolverPassoParaLinha(refC.mapaLinhas, p.linha)
                : null;
            let rowAlvo = null;
            if (hitC && hitC.caminho) {
                const rows = refC.box.querySelectorAll('[data-studio-cond-caminho]');
                for (let i = 0; i < rows.length; i++) {
                    if (rows[i].dataset.studioCondCaminho === hitC.caminho) { rowAlvo = rows[i]; break; }
                }
            }
            if (!rowAlvo) {
                const rowsL = refC.box.querySelectorAll('[data-studio-cond-linha]');
                for (let i = 0; i < rowsL.length; i++) {
                    const ini = Number(rowsL[i].dataset.studioCondLinha || 0);
                    const fim = Number(rowsL[i].dataset.studioCondLinhaFim || ini);
                    if (p.linha >= ini && p.linha <= fim) rowAlvo = rowsL[i];
                }
            }
            if (refC.algoPauseBanner) {
                refC.algoPauseBanner.style.display = 'flex';
                if (refC.algoPauseTxt) {
                    refC.algoPauseTxt.textContent = `⏸ Algoritmo Pausado em ${p.rotina}() · Linha L${p.linha}${hitC ? ' (' + hitC.acao + ')' : ''}`;
                }
            }
            if (rowAlvo) {
                rowAlvo.classList.add('studio-algo-row-pausado');
                const esqEl = rowAlvo.firstElementChild;
                if (esqEl) {
                    const bP = document.createElement('span');
                    bP.className = 'studio-badge-dbg-pausado';
                    bP.textContent = `▶ L${p.linha}`;
                    esqEl.insertBefore(bP, esqEl.firstChild);
                }
                if (rolarAteLinha && typeof rowAlvo.scrollIntoView === 'function') {
                    try { rowAlvo.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) { }
                }
            }
        }

        _conectarBridgeAbaStudio(tabId) {
            const tid = Number(tabId || 0);
            if (!tid || !this._studioBus || tid === this._studioBridgeTabId) return;
            const BridgeCls = (typeof window !== 'undefined' && window.JusGovChromePortBridge) || null;
            if (typeof BridgeCls !== 'function') return;
            if (this._studioPortBridgeUnsub) { try { this._studioPortBridgeUnsub(); } catch (_) { } this._studioPortBridgeUnsub = null; }
            if (this._studioPortBridge) { try { this._studioPortBridge.disconnect(); } catch (_) { } this._studioPortBridge = null; }
            this._studioBridgeTabId = tid;
            this._studioPortBridge = new BridgeCls(`studio-ui:${tid}`);
            this._studioPortBridgeUnsub = this._studioBus.attachBridge(this._studioPortBridge);
        }

        _selecionarLinhaNoEditorStudio(taEl, numLinha) {
            if (!taEl || !numLinha || numLinha < 1) return;
            const linhas = String(taEl.value || '').split('\n');
            const idx = Math.max(0, Math.min(linhas.length - 1, Number(numLinha) - 1));
            let posIni = 0;
            for (let i = 0; i < idx; i++) posIni += linhas[i].length + 1;
            const posFim = posIni + (linhas[idx] ? linhas[idx].length : 0);
            try {
                taEl.focus();
                taEl.setSelectionRange(posIni, posFim);
                const alturaLn = 17.4;
                taEl.scrollTop = Math.max(0, (idx * alturaLn) - (taEl.clientHeight / 3));
            } catch (_) { }
        }

        _atualizarDiagBoxLiveStudio(diag) {
            const ref = this._studioEditorLiveRef;
            if (!ref || !ref.diagBox || !ref.diagBox.isConnected) return;
            if (!diag || !Array.isArray(diag.errors)) return;
            const errs = diag.errors;
            if (errs.length === 0) {
                ref.diagBox.style.color = '#6ee7b7';
                ref.diagBox.style.borderLeft = '3px solid #10b981';
                ref.diagBox.style.cursor = 'default';
                ref.diagBox.onclick = null;
                ref.diagBox.textContent = `✓ Diagnóstico ao vivo (${String(diag.lang || 'marca').toUpperCase()}): 0 erros sintáticos.`;
            } else {
                const e0 = errs[0];
                ref.diagBox.style.color = '#fca5a5';
                ref.diagBox.style.borderLeft = '3px solid #ef4444';
                ref.diagBox.style.cursor = 'pointer';
                ref.diagBox.title = 'Clique para saltar diretamente para a linha com erro';
                ref.diagBox.textContent = `⛔ [Ao Vivo · ${String(diag.lang || '').toUpperCase()}] L${e0.line}:C${e0.col} — ${e0.message}${errs.length > 1 ? ` (+${errs.length - 1} erro(s))` : ''}`;
                ref.diagBox.onclick = () => this._selecionarLinhaNoEditorStudio(ref.txtEd, e0.line);
            }
        }

        _atualizarBannerPausaLiveStudio() {
            const ref = this._studioEditorLiveRef;
            if (!ref || !ref.pauseBanner || !ref.pauseBanner.isConnected) return;
            const p = this._studioDebugPausaLive;
            if (!p || !p.linha) {
                ref.pauseBanner.style.display = 'none';
                return;
            }
            ref.pauseBanner.style.display = 'flex';
            if (ref.pauseBannerTxt) {
                ref.pauseBannerTxt.textContent = `⏸ Depurador Pausado em ${p.rotina}() · Linha L${p.linha} (${p.reason}) — clique para ir à linha`;
            }
            if (ref.txtEd && ref.txtEd.isConnected) {
                this._selecionarLinhaNoEditorStudio(ref.txtEd, p.linha);
            }
        }

        _processarParametrosUrlStudio() {
            if (typeof window === 'undefined' || !window.location || !window.location.search || this._paramsUrlAplicados) return;
            this._paramsUrlAplicados = true;
            try {
                const qs = new URLSearchParams(window.location.search);
                const ctxParam = String(qs.get('ctx') || '').trim();
                const hostParam = String(qs.get('host') || '').trim();
                const urlParam = String(qs.get('url') || '').trim();
                const novoCtx = qs.get('novoContexto') === '1';

                const badge = document.getElementById('badgeOrigemPaginaStudio');
                if (badge) {
                    badge.textContent = '';
                    badge.style.display = 'none';
                }

                if (ctxParam && this.obterContexto(ctxParam)) {
                    this.entrarNoContexto(ctxParam);
                    return;
                }
                if (novoCtx) {
                    let baseInicial = 'https://';
                    if (urlParam) {
                        try {
                            const uo = new URL(urlParam);
                            baseInicial = uo.origin + '/';
                        } catch (_) {
                            baseInicial = urlParam;
                        }
                    } else if (hostParam) {
                        baseInicial = 'https://' + hostParam + '/';
                    }
                    const TLD_IGNORAR = new Set(['www', 'com', 'br', 'gov', 'jus', 'org', 'net', 'edu', 'mil', 'leg', 'mp', 'def', 'cloud', 'io', 'app', 'dev', 'co', 'uk', 'us', 'es', 'pt']);
                    const partesHost = String(hostParam || '').toLowerCase().split('.').map((x) => x.trim()).filter((x) => x && !TLD_IGNORAR.has(x));
                    const paresDom = (partesHost.length > 0 ? partesHost.slice(0, 2) : ['Novo', 'Site'])
                        .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1).replace(/[^a-z0-9-]/gi, ''));
                    const idSugerido = paresDom.filter(Boolean).join('-').slice(0, 28) || ('Ctx-' + Date.now().toString(36).slice(-4));
                    this.contextoAbertoId = null;
                    this.rascunhoNovoContexto = {
                        id: idSugerido,
                        nome: hostParam ? ('Automação - ' + hostParam) : '',
                        urlsBase: baseInicial
                    };
                }
            } catch (_) { }
        }

        _vincularControlesTopoStandalone() {
            if (this._ehModoEmbed() || this._topoVinculado) return;
            this._topoVinculado = true;
            const tituloHome = document.getElementById('tituloHomeStudio');
            if (tituloHome) {
                tituloHome.title = 'Voltar para a tela principal de Contextos (em modo Auto, restaura a visualização padrão)';
                tituloHome.addEventListener('click', () => {
                    if (!this.contextoAbertoId) {
                        const emFixo = Boolean(this.autoAprendizadoUi && this.autoAprendizadoUi.obterModoControle() === 'fixado');
                        if (!emFixo) this._resetarVisualizacaoPadraoStudio(true, 'Visualização restaurada ao padrão (modo Auto).');
                        return;
                    }
                    this.sairParaListaContextos({ origemTituloTopo: true });
                });
            }
            const chk = document.getElementById('chkStudioAutomateAtivo');
            if (!chk || typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.sync) return;
            chrome.storage.sync.get(['automatePjeAtivo'], (r) => {
                chk.checked = Boolean(r && r.automatePjeAtivo);
            });
            chk.addEventListener('change', () => {
                const v = Boolean(chk.checked);
                chrome.storage.sync.set({ automatePjeAtivo: v });
                if (!v && typeof chrome.runtime !== 'undefined' && typeof chrome.runtime.sendMessage === 'function') {
                    _comEnviarRuntime({ acao: 'AUTOMATE_ENCERRAR_SESSAO', escopo: 'todas' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            });
            if (chrome.storage.onChanged) {
                chrome.storage.onChanged.addListener((ch, area) => {
                    if (area === 'sync' && ch.automatePjeAtivo !== undefined) {
                        chk.checked = Boolean(ch.automatePjeAtivo.newValue);
                    } else if (area === 'local' && (ch[CHAVE_CONTEXTOS_USUARIO] || ch[CHAVE_COMANDOS_USUARIO] || ch[CHAVE_COMANDOS_OVERRIDES] || ch[CHAVE_OBJETOS_USUARIO] || ch[CHAVE_GLOBAIS_USUARIO] || ch[CHAVE_VARIAVEIS_USUARIO])) {
                        this.carregarDados().then(() => this.renderizar()).catch(() => { });
                    }
                });
            }
        }

        _instalarObservadorEmbed() {
            if (!this._ehModoEmbed() || this._obsEmbed || typeof ResizeObserver !== 'function' || !this.container) return;
            this._obsEmbed = new ResizeObserver(() => this._notificarAlturaPaiEmbed());
            this._obsEmbed.observe(this.container);
        }

        _truncarUrlAteInterrogacao(urlStr) {
            const s = String(urlStr || '').trim();
            if (!s) return '';
            const idxQ = s.indexOf('?');
            return idxQ >= 0 ? s.slice(0, idxQ + 1) : s;
        }

        _obterParserMd() {
            if (!this._instParserMd && typeof window !== 'undefined' && typeof window.JusGovAutomateParserMd === 'function') {
                this._instParserMd = new window.JusGovAutomateParserMd();
            }
            return this._instParserMd || null;
        }

        async carregarDados() {
            let carregado = { contextos: [], variaveisGlobaisPreDefinidas: [] };
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    const rPacs = await new Promise((res) => {
                        _comEnviarRuntime({ acao: 'OBTER_PACOTES_MODULO', modulo: 'mod-automate' }, (x) => res(chrome.runtime.lastError ? null : x));
                    });
                    if (rPacs && rPacs.ok && Array.isArray(rPacs.itens) && rPacs.itens.length > 0) {
                        const mesc = { contextos: [], variaveisGlobaisPreDefinidas: [] };
                        const idsV = new Set();
                        const nomesContagem = new Map();
                        const addP = (p) => {
                            if (!p || typeof p !== 'object') return;
                            const cs = Array.isArray(p.contextos) ? p.contextos : (p.id ? [p] : []);
                            cs.forEach((cOrig) => {
                                if (!cOrig || !cOrig.id) return;
                                let c = cOrig;
                                let idFinal = String(c.id);
                                if (idsV.has(idFinal)) {
                                    let nDup = 2;
                                    while (idsV.has(idFinal + '_' + nDup)) nDup++;
                                    idFinal = idFinal + '_' + nDup;
                                    c = Object.assign({}, c, { id: idFinal, nome: String(c.nome || c.id).trim() + ' (' + nDup + ')' });
                                    if (Array.isArray(c.comandosInternos)) {
                                        c.comandosInternos = c.comandosInternos.map((cm) => cm ? Object.assign({}, cm, { contextoId: idFinal }) : cm);
                                    }
                                }
                                idsV.add(idFinal);
                                mesc.contextos.push(c);
                            });
                            const gs = Array.isArray(p.variaveisGlobaisPreDefinidas) ? p.variaveisGlobaisPreDefinidas : (Array.isArray(p.globais) ? p.globais : []);
                            gs.forEach((g) => { if (g && g.nome && !mesc.variaveisGlobaisPreDefinidas.some((x) => x && x.nome === g.nome)) mesc.variaveisGlobaisPreDefinidas.push(g); });
                        };
                        /* ADR-096 / UX-83: Pacotes .json e .md com erro crítico abrem no Studio marcados como QUEBRADO (BROKEN) para correção no editor */
                        const criarContextoQuebrado = (itPac, motivoErr) => {
                            const arq = String((itPac && itPac.arquivo) || 'pacote');
                            const idQ = 'broken_' + arq.replace(/[^A-Za-z0-9_-]+/g, '_');
                            const txtBruto = String((itPac && itPac.texto) || '');
                            return {
                                id: idQ,
                                nome: `${arq} (Quebrado)`,
                                habilitado: false,
                                urlsBase: [],
                                subtelas: [],
                                repositorioObjetos: {},
                                matrizes: {},
                                eventos: [],
                                _quebradoCritico: true,
                                _motivoQuebra: String(motivoErr || 'Erro crítico ao carregar pacote.'),
                                _arquivoOrigem: arq,
                                _codigoBrutoPacote: txtBruto,
                                comandosInternos: [{
                                    id: 'pacote_quebrado',
                                    nome: `pacote_quebrado (${arq})`,
                                    contextoId: idQ,
                                    tipoRotina: 'primaria',
                                    gatilho: 'manual',
                                    ativo: false,
                                    descricao: `Código bruto de ${arq} — corrija o erro: ${String(motivoErr || '')}`,
                                    passos: [{ acao: 'PARSER_ERROR', linha: 1, codigoBruto: txtBruto.slice(0, 600), motivo: String(motivoErr || 'Erro crítico de parse.') }]
                                }]
                            };
                        };

                        rPacs.itens.filter((it) => it && it.tipo === 'json').forEach((it) => {
                            if (it.dados && !it.erroCarga) addP(it.dados);
                            else addP(criarContextoQuebrado(it, it.erroCarga || 'JSON inválido ou vazio.'));
                        });
                        const ClsMdSt = (typeof window !== 'undefined' && typeof window.JusGovAutomateParserMd === 'function') ? window.JusGovAutomateParserMd : null;
                        rPacs.itens.filter((it) => it && it.tipo === 'md' && it.texto).forEach((it) => {
                            if (!ClsMdSt) {
                                addP(criarContextoQuebrado(it, 'Parser Markdown (JusGovAutomateParserMd) indisponível — verifique erros de sintaxe na extensão.'));
                                return;
                            }
                            try {
                                const parserSt = new ClsMdSt();
                                const compMd = parserSt.compilarMarkdownParaDados(it.texto);
                                if (compMd && Array.isArray(compMd.contextos) && compMd.contextos.length > 0) {
                                    addP(compMd);
                                } else {
                                    addP(criarContextoQuebrado(it, 'Nenhum contexto (# Contexto: id - Nome) reconhecido no arquivo Markdown.'));
                                }
                            } catch (errMdSt) {
                                addP(criarContextoQuebrado(it, (errMdSt && errMdSt.message) || errMdSt));
                            }
                        });
                        carregado = mesc;
                    }
                    // Carga sequencial 1.md, 2.md... / 1.json, 2.json... via OBTER_PACOTES_MODULO
                } catch (_) { }
            }

            this.dadosBase = carregado || {};
            this.globaisInternas = Array.isArray(this.dadosBase.variaveisGlobaisPreDefinidas) ? clonar(this.dadosBase.variaveisGlobaisPreDefinidas) : [];
            this.contextosInternos = Array.isArray(this.dadosBase.contextos) && this.dadosBase.contextos.length > 0
                ? clonar(this.dadosBase.contextos) : [];

            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                const st = await new Promise((res) => {
                    chrome.storage.local.get([
                        CHAVE_CONTEXTOS_USUARIO,
                        CHAVE_COMANDOS_USUARIO,
                        CHAVE_COMANDOS_OVERRIDES,
                        CHAVE_OBJETOS_USUARIO, CHAVE_GLOBAIS_USUARIO,
                        CHAVE_GLOBAIS_OCULTAS, CHAVE_VARIAVEIS_USUARIO
                    ], (r) => res(r || {}));
                });
                this.contextosUsuario = Array.isArray(st[CHAVE_CONTEXTOS_USUARIO]) ? st[CHAVE_CONTEXTOS_USUARIO] : [];
                this.comandosUsuario = Array.isArray(st[CHAVE_COMANDOS_USUARIO]) ? st[CHAVE_COMANDOS_USUARIO] : [];
                this.comandosOverrides = (st[CHAVE_COMANDOS_OVERRIDES] && typeof st[CHAVE_COMANDOS_OVERRIDES] === 'object') ? st[CHAVE_COMANDOS_OVERRIDES] : {};
                this.objetosUsuario = (st[CHAVE_OBJETOS_USUARIO] && typeof st[CHAVE_OBJETOS_USUARIO] === 'object') ? st[CHAVE_OBJETOS_USUARIO] : {};
                this.globaisUsuario = Array.isArray(st[CHAVE_GLOBAIS_USUARIO]) ? st[CHAVE_GLOBAIS_USUARIO] : [];
                this.globaisOcultas = Array.isArray(st[CHAVE_GLOBAIS_OCULTAS]) ? st[CHAVE_GLOBAIS_OCULTAS] : [];
                this.variaveisUsuario = (st[CHAVE_VARIAVEIS_USUARIO] && typeof st[CHAVE_VARIAVEIS_USUARIO] === 'object') ? st[CHAVE_VARIAVEIS_USUARIO] : {};
                const stOcultos = await new Promise((res) => chrome.storage.local.get([CHAVE_CONTEXTOS_OCULTOS], (r) => res(r || {})));
                this.contextosOcultos = Array.isArray(stOcultos[CHAVE_CONTEXTOS_OCULTOS]) ? stOcultos[CHAVE_CONTEXTOS_OCULTOS] : [];
            }
            await this.atualizarStatusGlobaisVivo(false);
        }

        async atualizarStatusGlobaisVivo(reRenderizar = true) {
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
            try {
                const resp = await new Promise((res) => {
                    _comEnviarRuntime({ acao: 'AUTOMATE_GLOBAL_STATUS' }, (r) => res(chrome.runtime.lastError ? null : r));
                });
                if (resp && resp.sucesso && resp.variaveis) {
                    this.statusGlobaisVivo = resp.variaveis;
                    if (reRenderizar) this.renderizar();
                }
            } catch (_) { }
        }

        obterDadosParaBackupGlobal() {
            return {
                contextosUsuario: clonar(this.contextosUsuario),
                comandosUsuario: clonar(this.comandosUsuario),
                comandosOverrides: clonar(this.comandosOverrides),
                objetosUsuario: clonar(this.objetosUsuario),
                globaisUsuario: clonar(this.globaisUsuario),
                globaisOcultas: clonar(this.globaisOcultas),
                variaveisUsuario: clonar(this.variaveisUsuario),
                contextosOcultos: clonar(this.contextosOcultos || [])
            };
        }

        async persistirTudo(msg) {
            /* Carimba dataModificacao (DD/MM/AAAA HH:MM:SS) no contexto aberto e valida sintaxe ao salvar */
            try {
                if (this.contextoAbertoId) {
                    const dtNow = new Date();
                    const pad2 = (n) => String(n).padStart(2, '0');
                    const carimbo = `${pad2(dtNow.getDate())}/${pad2(dtNow.getMonth() + 1)}/${dtNow.getFullYear()} ${pad2(dtNow.getHours())}:${pad2(dtNow.getMinutes())}:${pad2(dtNow.getSeconds())}`;
                    const idxCu = Array.isArray(this.contextosUsuario) ? this.contextosUsuario.findIndex((c) => c && c.id === this.contextoAbertoId) : -1;
                    if (idxCu >= 0) this.contextosUsuario[idxCu].dataModificacao = carimbo;
                    else if (Array.isArray(this.contextosUsuario)) this.contextosUsuario.push({ id: this.contextoAbertoId, dataModificacao: carimbo });
                    const parserVal = typeof this._obterParserMd === 'function' ? this._obterParserMd() : null;
                    const ctxAtualSalvo = typeof this.obterContexto === 'function' ? this.obterContexto(this.contextoAbertoId) : null;
                    if (parserVal && ctxAtualSalvo && typeof parserVal.exportarDadosParaMarkdown === 'function') {
                        const mdGerado = parserVal.exportarDadosParaMarkdown({ contextos: [ctxAtualSalvo] });
                        this.executarValidacaoSintaxeStudio(mdGerado, 'salvar');
                    }
                }
            } catch (_) { }
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                await new Promise((res) => {
                    chrome.storage.local.set({
                        [CHAVE_CONTEXTOS_USUARIO]: this.contextosUsuario,
                        [CHAVE_COMANDOS_USUARIO]: this.comandosUsuario,
                        [CHAVE_COMANDOS_OVERRIDES]: this.comandosOverrides,
                        [CHAVE_OBJETOS_USUARIO]: this.objetosUsuario, [CHAVE_GLOBAIS_USUARIO]: this.globaisUsuario,
                        [CHAVE_GLOBAIS_OCULTAS]: this.globaisOcultas,
                        [CHAVE_VARIAVEIS_USUARIO]: this.variaveisUsuario,
                        [CHAVE_CONTEXTOS_OCULTOS]: Array.isArray(this.contextosOcultos) ? this.contextosOcultos : []
                    }, res);
                });
            }
            const abaAtSalva = this.obterAbaVisao(this.visaoAtual);
            if (abaAtSalva) abaAtSalva.sujo = false;
            if (this.contextoAbertoId) {
                const ctxPosSalvar = this.obterContexto(this.contextoAbertoId);
                if (ctxPosSalvar) this.executarAuditoriaProfundaContexto(ctxPosSalvar, 'apos_salvar');
            }
            if (msg) {
                this.avisoTexto = msg;
                this.avisoTipo = 'ok';
            }
            this.renderizar();
        }

        // =====================================================================
        // NAVEGACAO HIERARQUICA + BARRA DE ABAS ABERTAS
        // =====================================================================
        /* ADR-032: Obtém ou executa Auditoria Profunda de Parser para o contexto (sem falsos positivos) */
        obterAuditoriaParserContexto(ctx, forcar = false) {
            if (!ctx || !ctx.id) return null;
            if (!this._auditoriaParserPorCtx) this._auditoriaParserPorCtx = {};
            if (!forcar && this._auditoriaParserPorCtx[ctx.id]) return this._auditoriaParserPorCtx[ctx.id];
            return this.executarAuditoriaProfundaContexto(ctx, 'auto');
        }

        executarAuditoriaProfundaContexto(ctx, origemAcao = 'abrir_contexto') {
            if (!ctx || !ctx.id) return null;
            if (!this._auditoriaParserPorCtx) this._auditoriaParserPorCtx = {};
            const AudCls = (typeof window !== 'undefined' && typeof window.JusGovMarcaAuditorParserProfundo === 'function')
                ? window.JusGovMarcaAuditorParserProfundo
                : ((typeof self !== 'undefined' && typeof self.JusGovMarcaAuditorParserProfundo === 'function') ? self.JusGovMarcaAuditorParserProfundo : null);
            const parserMd = this._obterParserMd();
            if (!AudCls) return null;
            const aud = new AudCls({ parserMd });
            const pacV = this._obterPacoteVariaveisContexto(ctx);
            const rel = aud.auditarContextoCompleto(ctx, {
                comandos: this.obterComandosContexto(ctx),
                objetos: this.obterObjetosContexto(ctx),
                eventos: this.obterEventosContexto(ctx),
                vinculosDom: pacV ? pacV.vinculosDom : [],
                incluirRoundTrip: true
            });
            this._auditoriaParserPorCtx[ctx.id] = rel;
            this._ultimoDiagnosticoCamada1 = Object.assign({}, this._ultimoDiagnosticoCamada1 || {}, {
                valido: rel.ok,
                ok: rel.ok,
                contextoId: ctx.id,
                origemAcao,
                erros: rel.erros,
                avisos: rel.avisos,
                totalErros: rel.totalErros,
                totalAvisos: rel.totalAvisos
            });
            if (rel.totalErros > 0) {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try {
                        _comEnviarRuntime({
                            acao: 'AUTOMATE_MONITOR_PUBLICAR_DIAGNOSTICO',
                            diagnostico: {
                                severidade: 'erro', fase: 'parser', codigo: 'QUEBRA_PARSER_STUDIO',
                                contextoId: ctx.id, mensagem: `Studio detectou ${rel.totalErros} quebra(s) de parser em "${ctx.nome || ctx.id}".`
                            }
                        }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    } catch (_) { }
                }
            }
            return rel;
        }

        /* ADR-032: Navegação em 1 clique do apontamento de parser direto para o item com erro no Studio */
        navegarParaApontamentoParser(item, ctxOpcional = null) {
            const ctx = ctxOpcional || (this.contextoAbertoId ? this.obterContexto(this.contextoAbertoId) : null);
            if (!item || !ctx) return;
            const tp = String(item.alvoTipo || '').toLowerCase();
            const id = String(item.alvoId || '');
            if (tp === 'comando' && id) {
                const cHit = this.obterComandosContexto(ctx).find((c) => c && (c.id === id || c.nome === id));
                if (cHit) {
                    if (item.codigo === 'PASSO_QUEBRA_PARSER' || item.codigo === 'LINHA_NAO_RECONHECIDA' || item.codigo === 'DELIMITADOR_DESBALANCEADO' || item.codigo === 'BLOCO_NAO_FECHADO') {
                        this.modoEditorComando = 'codigo';
                    }
                    this.abrirItemEmAba('editor_comando', cHit.id, cHit.nomePad || cHit.nome || cHit.id);
                    return;
                }
            }
            if (tp === 'objeto' && id) {
                this.abrirItemEmAba('editor_objeto', id, '@' + id);
                return;
            }
            if (tp === 'evento' && id) {
                const evHit = this.obterEventosContexto(ctx).find((e) => e && e.id === id);
                if (evHit) this.rascunhoEvento = Object.assign(clonar(evHit), { _origId: evHit.id });
                this.navegarPara({ tipo: 'eventos', itemId: id });
                return;
            }
            if (tp === 'variavel') {
                this.abaVariaveisAtiva = 'vinculos';
                this.navegarPara({ tipo: 'variaveis' });
                return;
            }
            if (tp === 'subtela' && id) {
                const stHit = (ctx.subtelas || []).find((s) => s && s.id === id);
                if (stHit && typeof this._abrirEdicaoSubtelaDireta === 'function') {
                    this._abrirEdicaoSubtelaDireta(ctx, stHit);
                    return;
                }
                this.navegarPara({ tipo: 'subtelas' });
                return;
            }
            if (tp === 'dialogo') {
                this.navegarPara({ tipo: 'dialogos', itemId: id || '' });
                return;
            }
            this.navegarPara({ tipo: 'raiz_contexto' });
        }

        /* ADR-032: Banner destacado de Quebra de Parser no topo do Studio */
        _renderizarBannerAuditoriaParser(ctx) {
            const rel = this.obterAuditoriaParserContexto(ctx, false);
            if (!rel || (rel.totalErros === 0 && rel.totalAvisos === 0)) return null;
            const temErro = rel.totalErros > 0;
            const primeiro = temErro ? rel.erros[0] : rel.avisos[0];

            const banner = dom('div', {
                padding: '6px 10px',
                background: temErro ? '#450a0a' : '#422006',
                borderBottom: '1px solid ' + (temErro ? '#ef4444' : '#f59e0b'),
                color: temErro ? '#fecaca' : '#fde68a',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
                fontSize: '11.5px'
            });
            const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: '1', minWidth: '220px' });
            esq.appendChild(dom('strong', { color: temErro ? '#f87171' : '#fbbf24' },
                temErro
                    ? `⛔ QUEBRA DE PARSER: ${rel.totalErros} erro(s)${rel.totalAvisos > 0 ? (' · ' + rel.totalAvisos + ' aviso(s)') : ''}`
                    : `⚠ Auditoria do Parser: ${rel.totalAvisos} aviso(s) estruturais`
            ));
            if (primeiro) {
                esq.appendChild(dom('span', { color: temErro ? '#fee2e2' : '#fef3c7', fontFamily: 'Consolas, monospace', fontSize: '10.5px' },
                    `[${primeiro.codigo || 'PARSER'}] ${primeiro.mensagem || ''}`
                ));
            }
            const dir = dom('div', { display: 'flex', gap: '5px', alignItems: 'center', flexShrink: '0' });
            if (primeiro) {
                dir.appendChild(this._btnIde(temErro ? '➜ Ir ao 1º Erro' : '➜ Ir ao 1º Aviso', temErro ? '#b91c1c' : '#b45309', '#ffffff', () => {
                    this.navegarParaApontamentoParser(primeiro, ctx);
                }));
            }
            dir.appendChild(this._btnIde('🔬 Ver Relatório', '#1e293b', '#f8fafc', () => {
                this.abrirModalDiagnosticosCamada1(rel, 'auditoria_profunda');
            }));
            dir.appendChild(this._btnIde('↻ Reauditar', '#334155', '#e2e8f0', () => {
                this.executarAuditoriaProfundaContexto(ctx, 'reauditar');
                this.renderizar();
            }));
            banner.append(esq, dir);
            return banner;
        }

        entrarNoContexto(ctxId) {
            this.pilhaHistorico = [];
            this.abasAbertas = [];
            this.cacheRascunhosCmd = {};
            this.cacheRascunhosObj = {};
            this.contextoAbertoId = ctxId;
            const ctxEnt = this.obterContexto(ctxId);
            this.atualizarPresencaGuiaCtx(ctxEnt);
            if (ctxId && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                _comEnviarRuntime({ acao: 'AUTOMATE_SIDEPANEL_SELECIONAR_CONTEXTO_STUDIO', contextoId: ctxId }, (respSel) => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    if (respSel && respSel.ok && Number(respSel.tabId) > 0 && typeof this._conectarBridgeAbaStudio === 'function') {
                        this._conectarBridgeAbaStudio(Number(respSel.tabId));
                    }
                });
            }
            this.visaoAtual = { tipo: 'raiz_contexto', filtroSubtela: 'TODAS', itemId: null };
            this.buscaLista = '';
            /* ADR-032: Parser profundo automático imediato ao carregar/abrir a automação no Studio! */
            if (ctxEnt) {
                const relAud = this.executarAuditoriaProfundaContexto(ctxEnt, 'ao_abrir_studio');
                if (relAud && relAud.totalErros > 0) {
                    this.avisoTexto = `⛔ Quebra de parser detectada ao abrir "${ctxEnt.nome || ctxEnt.id}": ${relAud.totalErros} erro(s). Verifique o banner no topo.`;
                    this.avisoTipo = 'erro';
                }
            }
            this.renderizar();
        }

        _resetarVisualizacaoPadraoStudio(limparAprendizado = true, msgAviso = '') {
            const pad = (limparAprendizado && this.autoAprendizadoUi)
                ? this.autoAprendizadoUi.resetarParaPadraoFabrica()
                : { nivelDetalhe: 'sintese', tudoExpandido: false, orientacao: 'horizontal' };
            this.nivelDetalheStudio = (pad && pad.nivelDetalhe) || 'sintese';
            this.tudoExpandidoStudio = Boolean(pad && pad.tudoExpandido);
            this.mapaVisualOrientacao = (pad && pad.orientacao) || 'horizontal';
            this.subtelasAmpliado = false;
            this.mapaVisualAmpliado = {};
            this.rotinasExpandidas = {};
            this.rotinasPaisExpandidas = {};
            this.modoRaizContexto = 'visual';
            this.buscaArvore = '';
            this.buscaLista = '';
            this.nosExpandidos = {
                subtelas: false,
                eventos: false,
                comandos: false,
                objetos: false,
                variaveis: false,
                dialogos: false
            };
            if (limparAprendizado) {
                this.larguraArvoreManualPx = null;
                try { localStorage.removeItem('jusgovAutomateStudioLarguraArvorePx'); } catch (_) { }
            }
            this._aplicarClasseNivelDetalheRaiz();
            if (msgAviso) {
                this.avisoTexto = msgAviso;
                this.avisoTipo = 'ok';
            }
            this.renderizar();
        }

        sairParaListaContextos(opcoes = {}) {
            const qtdSujas = Array.isArray(this.abasAbertas) ? this.abasAbertas.filter((a) => a && (a.sujo || a.suja)).length : 0;
            if (qtdSujas > 0 && typeof window !== 'undefined' && typeof window.confirm === 'function') {
                if (!window.confirm(`Existem ${qtdSujas} guia(s) interna(s) com alterações não salvas. Deseja sair sem salvar?`)) {
                    return;
                }
            }
            this.contextoAbertoId = null;
            this.pilhaHistorico = [];
            this.abasAbertas = [];
            /* ADR-062: Ao voltar totalmente à lista principal de contextos, se em modo Auto (não Fixo), limpa aprendizado e restaura visualização padrão */
            const emModoFixo = Boolean(this.autoAprendizadoUi && this.autoAprendizadoUi.obterModoControle() === 'fixado');
            if (!emModoFixo) {
                this._resetarVisualizacaoPadraoStudio(true, opcoes && opcoes.origemTituloTopo ? 'Aprendizado limpo e visualização restaurada ao padrão (modo Auto).' : '');
                return;
            }
            this.renderizar();
        }

        _descreverVisaoCurta(v) {
            if (!v) return 'Contextos';
            if (v.itemId) return String(v.itemId);
            const m = { raiz_contexto: 'Arquitetura', comandos: 'Comandos', eventos: 'Eventos', objetos: 'Objetos', subtelas: 'Subtelas', variaveis: 'Variáveis & Matrizes', editor_objetos_lote: 'Lote Objetos', statecharts_signals: 'Statecharts & Signals', eng_camadas_linguagem: 'Camadas da Linguagem', eng_modulos_sistema: 'Módulos do Sistema' };
            return m[v.tipo] || v.tipo || 'Anterior';
        }

        _aplicarClasseNivelDetalheRaiz() {
            if (typeof document === 'undefined') return;
            const host = document.getElementById('containerAutomateComandosObjetos');
            if (!host) return;
            host.classList.remove('jg-visao-sintese', 'jg-visao-analitico', 'jg-visao-detalhado');
            host.classList.add('jg-visao-' + (this.nivelDetalheStudio || 'sintese'));
        }

        /* ADR-062: Expandir/Colapsar do cabeçalho atua apenas nos painéis, colunas e sub-rotinas — NÃO expande nem altera a árvore lateral (que tem seus próprios botões ⊞/⊟) */
        _alternarExpandirColapsarTudoStudio(ctx, expandirForcado = null) {
            const nv = typeof expandirForcado === 'boolean' ? expandirForcado : !this.tudoExpandidoStudio;
            this.tudoExpandidoStudio = nv;
            this.subtelasAmpliado = nv;
            this.mapaVisualAmpliado = { col1: nv, col2: nv, col3: nv };
            if (ctx && typeof this.obterComandosContexto === 'function') {
                this.obterComandosContexto(ctx).forEach((c) => {
                    if (c && c.id) this.rotinasExpandidas[c.id] = nv;
                });
            }
            if (this.autoAprendizadoUi) this.autoAprendizadoUi.salvarPreferenciaLayout({ tudoExpandido: nv });
            this.renderizar();
        }

        _ciclarNivelDetalheStudio(ctx) {
            const ordem = ['sintese', 'analitico', 'detalhado'];
            const idx = ordem.indexOf(this.nivelDetalheStudio || 'sintese');
            const prox = ordem[(idx + 1) % ordem.length];
            this.nivelDetalheStudio = prox;
            if (prox === 'sintese') {
                this.tudoExpandidoStudio = false;
                this.subtelasAmpliado = false;
                this.mapaVisualAmpliado = { col1: false, col2: false, col3: false };
            } else if (prox === 'analitico') {
                this.tudoExpandidoStudio = false;
                this.subtelasAmpliado = true;
                this.mapaVisualAmpliado = { col1: true, col2: false, col3: false };
            } else {
                this.tudoExpandidoStudio = true;
                this.subtelasAmpliado = true;
                this.mapaVisualAmpliado = { col1: true, col2: true, col3: true };
            }
            this._aplicarClasseNivelDetalheRaiz();
            if (this.autoAprendizadoUi) this.autoAprendizadoUi.salvarPreferenciaLayout({ nivelDetalhe: prox, tudoExpandido: this.tudoExpandidoStudio });
            this.renderizar();
        }

        /* ADR-034: Descritor canônico universal de qualquer visão do Studio para fixação em guias paralelas */
        _obterDescriptorAbaVisao(visao, ctxOpcional = null) {
            const v = visao || this.visaoAtual || { tipo: 'raiz_contexto', filtroSubtela: 'TODAS', itemId: null };
            const ctx = ctxOpcional || (this.contextoAbertoId ? this.obterContexto(this.contextoAbertoId) : null);
            const t = String(v.tipo || 'raiz_contexto');
            const fSub = String(v.filtroSubtela || 'TODAS');
            const idIt = v.itemId || null;
            const nomeSub = (sid) => {
                if (!sid || sid === 'TODAS') return '';
                if (sid === '__contexto__') return 'Contexto';
                const hit = ctx && Array.isArray(ctx.subtelas) ? ctx.subtelas.find((s) => s && s.id === sid) : null;
                return (hit && hit.nome) || sid;
            };

            if (t === 'raiz_contexto') {
                return { chave: 'raiz_contexto', tipo: 'raiz_contexto', itemId: null, filtroSubtela: 'TODAS', icone: '🗺️', titulo: 'Mapa Arquitetural' };
            }
            if (t === 'editor_comando') {
                const cObj = ctx ? this.obterComandosContexto(ctx).find((c) => c && c.id === idIt) : null;
                const rasc = this.cacheRascunhosCmd && this.cacheRascunhosCmd[idIt];
                const nm = String((rasc && rasc.nome) || (cObj && (cObj.nomePad || cObj.nome)) || idIt || 'Comando').replace(/\(\)\s*$/, '');
                return { chave: 'editor_comando:' + idIt, tipo: 'editor_comando', itemId: idIt, filtroSubtela: fSub, icone: '⚡', titulo: nm + '()' };
            }
            if (t === 'editor_objeto') {
                return { chave: 'editor_objeto:' + idIt, tipo: 'editor_objeto', itemId: idIt, filtroSubtela: fSub, icone: '🧩', titulo: '@' + String(idIt || 'Objeto') };
            }
            if (t === 'editor_objetos_lote') {
                const lt = this.cacheLoteObjetos && this.cacheLoteObjetos[idIt];
                return { chave: 'editor_objetos_lote:' + idIt, tipo: 'editor_objetos_lote', itemId: idIt, filtroSubtela: fSub, icone: '📦', titulo: (lt && lt.titulo) || String(idIt || 'Lote Objetos') };
            }
            if (t === 'objetos') {
                const ns = nomeSub(fSub);
                return { chave: 'objetos:' + fSub, tipo: 'objetos', itemId: null, filtroSubtela: fSub, icone: '🧩', titulo: ns ? `Objetos (#${ns})` : 'Objetos (@)' };
            }
            if (t === 'comandos') {
                const ns = nomeSub(fSub);
                return { chave: 'comandos:' + fSub, tipo: 'comandos', itemId: null, filtroSubtela: fSub, icone: '⚡', titulo: ns ? `Comandos (#${ns})` : 'Comandos ()' };
            }
            if (t === 'subtelas') {
                if (idIt) {
                    return { chave: 'subtelas:' + idIt, tipo: 'subtelas', itemId: idIt, filtroSubtela: idIt, icone: '🌐', titulo: '#' + nomeSub(idIt) };
                }
                if (fSub === '__contexto__') {
                    return { chave: 'subtelas:__contexto__', tipo: 'subtelas', itemId: null, filtroSubtela: '__contexto__', icone: '🏛️', titulo: '#Contexto' };
                }
                return { chave: 'subtelas:TODAS', tipo: 'subtelas', itemId: null, filtroSubtela: 'TODAS', icone: '🌐', titulo: 'Telas #' };
            }
            if (t === 'variaveis' || t === 'estado' || t === 'regras') {
                const abaV = String(v.abaVariaveisAtiva || this.abaVariaveisAtiva || 'todas');
                const mapaVarTit = { todas: 'Variáveis $', escalares: 'Escalares $', vinculos: 'Vínculos DOM', matrizes: 'Matrizes', globais: 'Globais' };
                const mapaVarIc = { todas: '🔢', escalares: '📦', vinculos: '🔗', matrizes: '📊', globais: '🌐' };
                return { chave: 'variaveis:' + abaV, tipo: 'variaveis', itemId: null, filtroSubtela: 'TODAS', abaVariaveisAtiva: abaV, icone: mapaVarIc[abaV] || '🔢', titulo: mapaVarTit[abaV] || 'Variáveis ($)' };
            }
            if (t === 'eventos') {
                if (idIt) {
                    const evH = ctx ? this.obterEventosContexto(ctx).find((e) => e && e.id === idIt) : null;
                    return { chave: 'eventos:' + idIt, tipo: 'eventos', itemId: idIt, filtroSubtela: 'TODAS', icone: '🔔', titulo: '%' + ((evH && evH.nome) || idIt) };
                }
                return { chave: 'eventos:TODOS', tipo: 'eventos', itemId: null, filtroSubtela: 'TODAS', icone: '🔔', titulo: 'Eventos %' };
            }
            if (t === 'dialogos') {
                const idD = String(v.dialogoSelecionadoId !== undefined ? v.dialogoSelecionadoId : (idIt || this.dialogoSelecionadoId || ''));
                return { chave: 'dialogos:' + (idD || 'TODOS'), tipo: 'dialogos', itemId: idD || null, filtroSubtela: 'TODAS', dialogoSelecionadoId: idD, icone: '💬', titulo: idD ? `Diálogo: ${idD}` : 'Diálogos' };
            }
            if (t === 'parametros_iniciais') return { chave: 'parametros_iniciais', tipo: 'parametros_iniciais', itemId: null, filtroSubtela: 'TODAS', icone: '🎛️', titulo: 'Parâmetros' };
            if (t === 'statecharts_signals') return { chave: 'statecharts_signals', tipo: 'statecharts_signals', itemId: null, filtroSubtela: 'TODAS', icone: '🔀', titulo: 'Statecharts' };
            if (t === 'erros_auditoria') return { chave: 'erros_auditoria', tipo: 'erros_auditoria', itemId: null, filtroSubtela: 'TODAS', icone: '💡', titulo: 'Erros & Diagnósticos' };
            if (t === 'timetravel_traces') return { chave: 'timetravel_traces', tipo: 'timetravel_traces', itemId: null, filtroSubtela: 'TODAS', icone: '⏪', titulo: 'Time-Travel' };
            if (t === 'pipeline_compilador') return { chave: 'pipeline_compilador', tipo: 'pipeline_compilador', itemId: null, filtroSubtela: 'TODAS', icone: '⚙️', titulo: 'Compilador & VM' };
            if (t === 'eng_camadas_linguagem') return { chave: 'eng_camadas_linguagem', tipo: 'eng_camadas_linguagem', itemId: null, filtroSubtela: 'TODAS', icone: '🏗️', titulo: 'Camadas da Linguagem' };
            if (t === 'eng_modulos_sistema') return { chave: 'eng_modulos_sistema', tipo: 'eng_modulos_sistema', itemId: null, filtroSubtela: 'TODAS', icone: '🛡️', titulo: 'Módulos do Sistema' };
            if (t === 'configuracoes_ctx') return { chave: 'configuracoes_ctx', tipo: 'configuracoes_ctx', itemId: null, filtroSubtela: 'TODAS', icone: '⚙️', titulo: 'Configurações' };
            return { chave: t + ':' + (idIt || fSub), tipo: t, itemId: idIt, filtroSubtela: fSub, icone: '📄', titulo: this._descreverVisaoCurta(v) };
        }

        /* Verifica se uma visão (ou chave) está fixada na barra de guias paralelas */
        estaVisaoFixada(visaoOuChave, ctxOpcional = null) {
            if (!Array.isArray(this.abasAbertas)) return false;
            const chave = typeof visaoOuChave === 'string'
                ? visaoOuChave
                : this._obterDescriptorAbaVisao(visaoOuChave, ctxOpcional).chave;
            return this.abasAbertas.some((a) => a && a.chave === chave && a.fixada === true);
        }

        /* Obtém o registro da aba para uma visão ou chave */
        obterAbaVisao(visaoOuChave, ctxOpcional = null) {
            if (!Array.isArray(this.abasAbertas)) return null;
            const chave = typeof visaoOuChave === 'string'
                ? visaoOuChave
                : this._obterDescriptorAbaVisao(visaoOuChave, ctxOpcional).chave;
            return this.abasAbertas.find((a) => a && a.chave === chave) || null;
        }

        /* Sincroniza a visão atual na barra de abas como guia temporária (preview) caso não esteja fixada */
        _sincronizarAbaPreviewParaVisao(visao, opcoes = {}) {
            if (!Array.isArray(this.abasAbertas)) this.abasAbertas = [];
            const desc = this._obterDescriptorAbaVisao(visao);
            if (!desc || !desc.chave) return null;
            if (desc.tipo === 'raiz_contexto' && !opcoes.forcarFixar) return null;

            const existente = this.abasAbertas.find((a) => a && a.chave === desc.chave);
            if (existente) {
                if (opcoes.titulo) existente.titulo = String(opcoes.titulo);
                else existente.titulo = desc.titulo;
                existente.icone = desc.icone;
                if (opcoes.forcarFixar) existente.fixada = true;
                if (opcoes.sujo) { existente.sujo = true; existente.fixada = true; }
                return existente;
            }

            const novaAba = Object.assign({}, desc, {
                titulo: opcoes.titulo ? String(opcoes.titulo) : desc.titulo,
                fixada: Boolean(opcoes.forcarFixar || opcoes.sujo),
                sujo: Boolean(opcoes.sujo)
            });

            /* Se for preview (não fixada), substitui a guia temporária anterior não-fixada e não-suja */
            if (!novaAba.fixada) {
                const idxPreviewAnt = this.abasAbertas.findIndex((a) => a && !a.fixada && !a.sujo);
                if (idxPreviewAnt >= 0) {
                    this.abasAbertas.splice(idxPreviewAnt, 1, novaAba);
                    return novaAba;
                }
            }
            this.abasAbertas.push(novaAba);
            return novaAba;
        }

        /* Fixa explicitamente qualquer visão em uma guia paralela (e opcionalmente navega para ela) */
        fixarVisaoEmGuia(visao, opcoes = {}) {
            const vAlvo = Object.assign({ filtroSubtela: 'TODAS', itemId: null }, visao || this.visaoAtual);
            const aba = this._sincronizarAbaPreviewParaVisao(vAlvo, {
                forcarFixar: true,
                sujo: Boolean(opcoes.sujo),
                titulo: opcoes.titulo
            });
            if (opcoes.navegar) {
                if (vAlvo.abaVariaveisAtiva) this.abaVariaveisAtiva = vAlvo.abaVariaveisAtiva;
                if (vAlvo.dialogoSelecionadoId !== undefined) this.dialogoSelecionadoId = vAlvo.dialogoSelecionadoId;
                this.navegarPara(vAlvo, { manterFixada: true });
            } else if (!opcoes.silencioso) {
                this.renderizar();
            }
            return aba;
        }

        /* Alterna fixação de qualquer visão (botão 📌 no canto superior esquerdo ou na árvore lateral) */
        alternarFixacaoVisao(visao, opcoes = {}) {
            const vAlvo = visao || this.visaoAtual;
            const desc = this._obterDescriptorAbaVisao(vAlvo);
            const aba = this.obterAbaVisao(desc.chave);
            if (aba && aba.fixada) {
                this.fecharAba(desc.chave);
                return false;
            }
            this.fixarVisaoEmGuia(vAlvo, { navegar: Boolean(opcoes.navegar) });
            return true;
        }

        /* ADR-034: Marca a visão atual como modificada e não salva, fixando-a AUTOMATICAMENTE como guia paralela */
        marcarVisaoAtualSujaEAutoFixar(ctxOpcional = null, atualizarDomAoVivo = false) {
            const ctx = ctxOpcional || (this.contextoAbertoId ? this.obterContexto(this.contextoAbertoId) : null);
            const desc = this._obterDescriptorAbaVisao(this.visaoAtual, ctx);
            const aba = this._sincronizarAbaPreviewParaVisao(this.visaoAtual, { forcarFixar: true, sujo: true });
            if (atualizarDomAoVivo && typeof document !== 'undefined' && this.container) {
                /* Atualiza estado visual do botão 📌 e da faixa de abas sem destruir foco de digitação */
                const btnFix = this.container.querySelector('[data-jusgov-btn-fixar-visao="true"]');
                if (btnFix) {
                    btnFix.textContent = '📌●';
                    btnFix.style.background = '#78350f';
                    btnFix.style.borderColor = '#f59e0b';
                    btnFix.style.color = '#fef3c7';
                    btnFix.title = 'Alterações não salvas — guia fixada automaticamente!';
                }
                const faixaAtual = this.container.querySelector('[data-jusgov-barra-abas="true"]');
                if (faixaAtual && faixaAtual.parentNode && ctx) {
                    const novaFaixa = this._renderizarBarraAbasAbertas(ctx);
                    faixaAtual.parentNode.replaceChild(novaFaixa, faixaAtual);
                }
            }
            void desc;
            return aba;
        }

        navegarPara(novaVisao) {
            if (this.autoAprendizadoUi && novaVisao && novaVisao.tipo) {
                this.autoAprendizadoUi.registrarUso('visao:' + novaVisao.tipo);
            }
            this.avisoTexto = '';
            const snap = clonar(this.visaoAtual);
            snap._rotuloRetorno = this._descreverVisaoCurta(this.visaoAtual);
            this.pilhaHistorico.push(snap);
            if (novaVisao && novaVisao.abaVariaveisAtiva) this.abaVariaveisAtiva = novaVisao.abaVariaveisAtiva;
            if (novaVisao && novaVisao.dialogoSelecionadoId !== undefined) this.dialogoSelecionadoId = novaVisao.dialogoSelecionadoId;
            this.visaoAtual = Object.assign({ filtroSubtela: 'TODAS', itemId: null }, novaVisao);
            this.caminhoLinhaEditando = null;
            this.caminhoLinhaSelecionada = null;
            this.pilhaUndoCmd = [];
            this.pilhaRedoCmd = [];
            this._sincronizarAbaPreviewParaVisao(this.visaoAtual);
            this.renderizar();
        }

        abrirItemEmAba(tipoEditor, itemId, titulo, opcoes = {}) {
            const ehNovoCmd = tipoEditor === 'editor_comando' && Boolean(this.cacheRascunhosCmd && this.cacheRascunhosCmd[itemId] && this.cacheRascunhosCmd[itemId]._novo);
            const ehNovoObj = tipoEditor === 'editor_objeto' && Boolean(this.cacheRascunhosObj && this.cacheRascunhosObj[itemId] && this.cacheRascunhosObj[itemId]._novo);
            const autoFixar = Boolean(opcoes.fixar || ehNovoCmd || ehNovoObj || tipoEditor === 'editor_objetos_lote');
            const novaV = { tipo: tipoEditor, itemId, filtroSubtela: this.visaoAtual.filtroSubtela };
            this._sincronizarAbaPreviewParaVisao(novaV, {
                forcarFixar: autoFixar,
                sujo: Boolean(opcoes.sujo || ehNovoCmd || ehNovoObj),
                titulo: titulo ? String(titulo) : undefined
            });
            this.navegarPara(novaV);
        }

        /**
         * Frente 7: Validacao automatica de sintaxe no Studio (importar, compilar, salvar)
         * com retorno estruturado e sinalizador visual amarelo (⚠) na barra de status.
         */
        /**
         * ADR-012 / ADR-013: Conecta o Studio em modo leitura ao Monitoramento Global Sempre Ativo
         * via Port seletivo (JUSGOV_OBSERVER::studio). Ao fechar o Studio, a porta desconecta
         * automaticamente, garantindo custo zero de CPU durante o runtime puro.
         */
        _conectarObserverMonitorGlobalStudio() {
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.connect !== 'function') return;
            if (this._portaObserverStudio) return;
            try {
                const port = chrome.runtime.connect({ name: 'JUSGOV_OBSERVER::studio' });
                this._portaObserverStudio = port;
                this._estadoMonitorGlobalStudio = { estado: null, watchdog: null, erros: [], ultimoAst: null, telemetria: [] };
                port.onMessage.addListener((msg) => {
                    if (!msg || !msg.__jusgovObserver) return;
                    if (msg.topico === 'estado') this._estadoMonitorGlobalStudio.estado = msg.dados;
                    else if (msg.topico === 'watchdog') this._estadoMonitorGlobalStudio.watchdog = msg.dados;
                    else if (msg.topico === 'ast') this._estadoMonitorGlobalStudio.ultimoAst = msg.dados;
                    else if (msg.topico === 'telemetria') {
                        if (msg.dados && msg.dados.tipo === 'replay' && Array.isArray(msg.dados.itens)) {
                            this._estadoMonitorGlobalStudio.telemetria = msg.dados.itens.slice(-40);
                        } else if (msg.dados) {
                            this._estadoMonitorGlobalStudio.telemetria.push(Object.assign({ ts: msg.ts || Date.now() }, msg.dados));
                            if (this._estadoMonitorGlobalStudio.telemetria.length > 50) this._estadoMonitorGlobalStudio.telemetria.shift();
                        }
                        if (this.visaoAtual && this.visaoAtual.tipo === 'statecharts_signals' && !this._timerRefreshSignals) {
                            this._timerRefreshSignals = setTimeout(() => { this._timerRefreshSignals = null; this.renderizar(); }, 350);
                        }
                    }
                    else if (msg.topico === 'erros') {
                        if (msg.dados && msg.dados.tipo === 'replay' && Array.isArray(msg.dados.itens)) {
                            this._estadoMonitorGlobalStudio.erros = msg.dados.itens.slice(-40);
                        } else if (msg.dados) {
                            this._estadoMonitorGlobalStudio.erros.push(msg.dados);
                            if (this._estadoMonitorGlobalStudio.erros.length > 50) this._estadoMonitorGlobalStudio.erros.shift();
                        }
                    }
                });
                port.onDisconnect.addListener(() => { this._portaObserverStudio = null; });
                if (typeof window !== 'undefined') {
                    window.addEventListener('beforeunload', () => {
                        try { if (this._portaObserverStudio) this._portaObserverStudio.disconnect(); } catch (_) { }
                    }, { once: true });
                }
            } catch (_) { }
        }

        /**
         * Exibe modal leve na raiz HTML com todos os erros/avisos da Camada 1 (Lexer, Parser, AST, Semântico)
         * e o histórico de incidentes lido diretamente do Monitoramento Global.
         */
        abrirModalDiagnosticosCamada1(res, origemAcao = 'compilar') {
            if (!this._modaisStudio && typeof window !== 'undefined' && typeof window.JusGovStudioModais === 'function') {
                this._modaisStudio = new window.JusGovStudioModais(this);
            }
            if (this._modaisStudio) return this._modaisStudio.abrirModalDiagnosticosCamada1(res, origemAcao);
        }

        executarValidacaoSintaxeStudio(textoMd, origemAcao = 'compilar') {
            try {
                const parser = (typeof JusGovAutomateParserMd === 'function') ? new JusGovAutomateParserMd() : null;
                const res = (parser && typeof parser.validarSintaxeCompleta === 'function')
                    ? parser.validarSintaxeCompleta(textoMd, { arquivo: (this.contextoAbertoId || 'contexto') + '.md' })
                    : { valido: true, erros: [], avisos: [] };
                /* Camada 3: gera unidade de Bytecode IR otimizada e desmontagem sempre que a AST estiver disponível */
                try {
                    if (res && res.ast && typeof JusGovMarcaIrAstNormalizada === 'function') {
                        const irN = new JusGovMarcaIrAstNormalizada();
                        res.unidadeIrAst = irN.construirUnidadeNormalizada(res.ast, { arquivo: (this.contextoAbertoId || 'contexto') + '.md' });
                        res.disassemblyIr = irN.desmontarParaTexto(res.unidadeIrAst);
                    }
                } catch (_) { }
                /* ADR-115: Auditoria Universal do Contrato de Parâmetros no contexto inteiro */
                try {
                    const IntAud = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                    const ctxAud = this.obterContextoAberto ? this.obterContextoAberto() : null;
                    if (IntAud && typeof IntAud.auditarContratoContexto === 'function' && ctxAud) {
                        const rCtr = IntAud.auditarContratoContexto(ctxAud);
                        res.auditoriaContratoStudio = rCtr;
                        if (!rCtr.ok && Array.isArray(rCtr.erros)) {
                            res.erros = (res.erros || []).concat(rCtr.erros.map((e) => ({
                                linha: 1, codigo: 'CONTRATO_PARAM', rotinaId: e.rotinaId || '',
                                mensagem: `[${e.local}.${e.campo}] ${e.mensagem}`
                            })));
                            res.valido = false;
                        }
                        if (Array.isArray(rCtr.avisos) && rCtr.avisos.length > 0) {
                            res.avisos = (res.avisos || []).concat(rCtr.avisos.map((a) => ({
                                linha: 1, codigo: 'CONTRATO_AVISO', rotinaId: a.rotinaId || '',
                                mensagem: `[${a.local}.${a.campo}] ${a.mensagem}`
                            })));
                        }
                    }
                } catch (_) { }
                this._ultimoDiagnosticoCamada1 = res;

                /* Publica resumo da Camada 1 no Monitoramento Global centralizado (ADR-012) */
                try {
                    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                        _comEnviarRuntime({
                            acao: 'AUTOMATE_MONITOR_PUBLICAR_COMPILACAO',
                            contextoId: this.contextoAbertoId || 'padrao',
                            resultado: {
                                origemAcao,
                                valido: res.valido,
                                totalTokens: res.totalTokens || 0,
                                resumoAst: res.resumoAst || null,
                                erros: res.erros || [],
                                avisos: res.avisos || []
                            }
                        }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    }
                } catch (_) { }

                const totalAlertas = (res.erros ? res.erros.length : 0) + (res.avisos ? res.avisos.length : 0);
                if (typeof document !== 'undefined') {
                    let badge = document.getElementById('jusgov-studio-alerta-sintaxe');
                    if (!badge) {
                        badge = document.createElement('span');
                        badge.id = 'jusgov-studio-alerta-sintaxe';
                        badge.style.cssText = 'display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;margin-left:8px;cursor:pointer;';
                        badge.addEventListener('click', () => {
                            if (this._ultimoDiagnosticoCamada1) this.abrirModalDiagnosticosCamada1(this._ultimoDiagnosticoCamada1, origemAcao);
                        });
                        const hdr = document.querySelector('.ide-topbar, .studio-header, header');
                        if (hdr) hdr.appendChild(badge);
                    }
                    const infoNos = (res.resumoAst && res.resumoAst.totalNos) ? ` · ${res.resumoAst.totalNos} nós AST` : '';
                    if (totalAlertas > 0) {
                        badge.style.background = '#fef08a';
                        badge.style.color = '#854d0e';
                        badge.style.border = '1px solid #eab308';
                        badge.textContent = `⚠ ${res.erros.length} erro(s), ${res.avisos.length} aviso(s) (${origemAcao}${infoNos})`;
                        badge.title = 'Clique para ver diagnóstico detalhado (Lexer/Parser/AST/Semântico):\n' + [...res.erros, ...res.avisos].map((x) => `L${x.linha}:C${x.coluna || 1} [${x.codigo}] ${x.mensagem}`).join('\n');
                    } else {
                        badge.style.background = '#dcfce7';
                        badge.style.color = '#166534';
                        badge.style.border = '1px solid #86efac';
                        badge.textContent = `✓ Camada 1 OK (${origemAcao}${infoNos})`;
                        badge.title = 'Lexer, Parser, AST e Análise Semântica sem erros ou avisos. Clique para inspecionar.';
                    }
                }
                return res;
            } catch (_) {
                return { valido: true, erros: [], avisos: [] };
            }
        }

        /**
         * Frente 7: Renderiza botao expansivel '01 sub' substituindo o controle antigo de subfluxos,
         * agrupando subfluxos, variaveis, objetos e janelas por escopo hierarquico (Global -> Contexto -> Local).
         */
        renderizarBotaoSubfluxosExpansivel(ctx, onSelecionarSub) {
            const subs = Array.isArray(ctx && ctx.subfluxos) ? ctx.subfluxos : [];
            const qtdStr = String(subs.length).padStart(2, '0');
            const wrap = document.createElement('div');
            wrap.className = 'jusgov-subfluxos-expansivel';
            wrap.style.cssText = 'position:relative;display:inline-flex;align-items:center;';
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'jusgov-btn-01-sub';
            btn.textContent = `${qtdStr} sub ▾`;
            btn.style.cssText = 'padding:3px 9px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid #94a3b8;background:#f8fafc;color:#0f172a;cursor:pointer;';
            const painel = document.createElement('div');
            painel.style.cssText = 'display:none;position:absolute;top:100%;left:0;z-index:9999;min-width:260px;max-height:320px;overflow:auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 10px 25px rgba(15,23,42,.18);padding:8px;margin-top:4px;';
            const addSecao = (titulo, itens) => {
                const h = document.createElement('div');
                h.textContent = titulo;
                h.style.cssText = 'font-size:10.5px;font-weight:800;color:#1d4ed8;text-transform:uppercase;margin:6px 0 3px;border-bottom:1px solid #e2e8f0;padding-bottom:2px;';
                painel.appendChild(h);
                if (!itens || itens.length === 0) {
                    const vazio = document.createElement('div');
                    vazio.textContent = '(nenhum)';
                    vazio.style.cssText = 'font-size:11px;color:#64748b;padding:2px 4px;';
                    painel.appendChild(vazio);
                    return;
                }
                itens.forEach((it) => {
                    const row = document.createElement('div');
                    row.textContent = typeof it === 'string' ? it : (it.nome || it.id || String(it));
                    row.style.cssText = 'font-size:11.5px;padding:3px 6px;border-radius:4px;cursor:pointer;color:#0f172a;';
                    row.addEventListener('click', () => {
                        painel.style.display = 'none';
                        if (typeof onSelecionarSub === 'function') onSelecionarSub(it);
                    });
                    painel.appendChild(row);
                });
            };
            addSecao('Escopo Global (Variáveis / Janelas)', Object.keys((ctx && ctx.variaveisGlobais) || {}));
            addSecao('Escopo Contexto (Subfluxos / Objetos)', subs);
            addSecao('Escopo Local (Variáveis Locais)', Object.keys((ctx && ctx.variaveisLocais) || {}));
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                painel.style.display = painel.style.display === 'none' ? 'block' : 'none';
            });
            wrap.appendChild(btn);
            wrap.appendChild(painel);
            return wrap;
        }

                fecharAba(chave, ev) {
            /* Frente 7: Aviso de alteracoes nao salvas ao fechar guia interna no Studio */
            const abaAlvo = Array.isArray(this.abasAbertas) ? this.abasAbertas.find((a) => a && a.chave === chave) : null;
            if (abaAlvo && (abaAlvo.sujo || abaAlvo.suja) && typeof window !== 'undefined' && typeof window.confirm === 'function') {
                if (!window.confirm(`A guia "${abaAlvo.titulo || chave}" possui alterações não salvas. Deseja fechar sem salvar?`)) {
                    return;
                }
            }
            if (ev) ev.stopPropagation();
            const idx = this.abasAbertas.findIndex((a) => a.chave === chave);
            if (idx < 0) return;
            const aba = this.abasAbertas[idx];
            delete this.cacheRascunhosCmd[aba.itemId];
            delete this.cacheRascunhosObj[aba.itemId];
            this.abasAbertas.splice(idx, 1);
            const descAtualF = this._obterDescriptorAbaVisao(this.visaoAtual);
            if (descAtualF.chave === aba.chave) {
                if (this.abasAbertas.length > 0) {
                    const prox = this.abasAbertas[Math.max(0, idx - 1)];
                    if (prox.abaVariaveisAtiva) this.abaVariaveisAtiva = prox.abaVariaveisAtiva;
                    if (prox.dialogoSelecionadoId !== undefined) this.dialogoSelecionadoId = prox.dialogoSelecionadoId;
                    this.visaoAtual = { tipo: prox.tipo, itemId: prox.itemId || null, filtroSubtela: prox.filtroSubtela || 'TODAS', abaVariaveisAtiva: prox.abaVariaveisAtiva, dialogoSelecionadoId: prox.dialogoSelecionadoId };
                } else {
                    this.visaoAtual = { tipo: 'raiz_contexto', filtroSubtela: 'TODAS', itemId: null };
                }
            }
            this.renderizar();
        }

        voltarUmNivel() {
            this.caminhoLinhaEditando = null;
            this.caminhoLinhaSelecionada = null;
            if (this.pilhaHistorico.length > 0) {
                this.visaoAtual = this.pilhaHistorico.pop();
                this.renderizar();
            } else {
                this.sairParaListaContextos();
            }
        }

        _listarChamadoresDaRotina(ctx, cmdAlvo) {
            if (!ctx || !cmdAlvo) return [];
            const alvos = new Set([String(cmdAlvo.id || '').toLowerCase(), String(cmdAlvo.nomePad || '').toLowerCase()].filter(Boolean));
            const out = [];
            this.obterComandosContexto(ctx).forEach((c) => {
                if (!c || c.id === cmdAlvo.id) return;
                const subs = Array.from(this._extrairSubfluxosChamadosPassos(c.passos || []));
                if (subs.some((s) => alvos.has(String(s || '').toLowerCase()))) out.push(c.id);
            });
            return out;
        }

        marcarComandoSujo() {
            this.marcarVisaoAtualSujaEAutoFixar(null, true);
        }

        empilharUndoComando() {
            const cmd = this.cacheRascunhosCmd[this.visaoAtual.itemId];
            if (!cmd) return;
            this.pilhaUndoCmd.push(clonar(cmd.passos));
            if (this.pilhaUndoCmd.length > 40) this.pilhaUndoCmd.shift();
            this.pilhaRedoCmd = [];
        }

        desfazerPassoComando() {
            const cmd = this.cacheRascunhosCmd[this.visaoAtual.itemId];
            if (!cmd || this.pilhaUndoCmd.length === 0) return;
            this.pilhaRedoCmd.push(clonar(cmd.passos));
            cmd.passos = this.pilhaUndoCmd.pop();
            this.renderizar();
        }

        refazerPassoComando() {
            const cmd = this.cacheRascunhosCmd[this.visaoAtual.itemId];
            if (!cmd || this.pilhaRedoCmd.length === 0) return;
            this.pilhaUndoCmd.push(clonar(cmd.passos));
            cmd.passos = this.pilhaRedoCmd.pop();
            this.renderizar();
        }

        async alternarAtivoComandoRapido(ctx, cmd) {
            const novoAtivo = !(cmd.ativo !== false);
            if (cmd._origem === 'interno') {
                const atual = Object.assign({}, clonar(cmd), this.comandosOverrides[cmd.id] || {}, { ativo: novoAtivo });
                delete atual._origem;
                delete atual._editado;
                this.comandosOverrides[cmd.id] = atual;
            } else if (cmd._idxUsuario >= 0) {
                this.comandosUsuario[cmd._idxUsuario].ativo = novoAtivo;
            }
            delete this.cacheRascunhosCmd[cmd.id];
            const chams = !novoAtivo ? this._listarChamadoresDaRotina(ctx, cmd) : [];
            if (!novoAtivo && chams.length > 0) {
                await this.persistirTudo('');
                this.avisoTexto = 'Rotina "' + cmd.id + '" desabilitada. Ela é chamada por [' + chams.join(', ') + '] - o motor emitirá aviso no console e continuará sem erro/abort.';
                this.avisoTipo = 'alerta';
                this.renderizar();
            } else {
                await this.persistirTudo('Rotina "' + (cmd.nome || cmd.id) + '" ' + (novoAtivo ? 'habilitada' : 'desabilitada (chamadas continuarão com aviso sem abortar)') + '.');
            }
        }

        // =====================================================================
        // CONSULTA DE DADOS DO CONTEXTO
        // =====================================================================
        listarContextos() {
            const ocultos = new Set(Array.isArray(this.contextosOcultos) ? this.contextosOcultos : []);
            const out = this.contextosInternos
                .filter((c) => c && c.id && !ocultos.has(c.id))
                .map((c) => Object.assign({}, clonar(c), { _origem: 'interno' }));
            this.contextosUsuario.forEach((cu) => {
                if (!cu || !cu.id || ocultos.has(cu.id)) return;
                const i = out.findIndex((x) => x.id === cu.id);
                if (i >= 0) out[i] = Object.assign({}, out[i], clonar(cu), { _origem: 'interno', _editado: true });
                else out.push(Object.assign({}, clonar(cu), { _origem: 'usuario' }));
            });
            return out;
        }

        /* ADR-051: Coleta TODAS as variáveis globais referenciadas por um contexto (associações + comandos/passos/expressões) */
        _coletarGlobaisUsadasPorContexto(ctx) {
            const setG = new Set();
            if (!ctx || typeof ctx !== 'object') return setG;
            const addNome = (nm) => {
                const limpo = String(nm || '').trim().replace(/^\$\{|\}$|^\$|^global\./ig, '').trim();
                if (limpo) setG.add(limpo);
            };
            (Array.isArray(ctx.variaveisGlobaisAssociadas) ? ctx.variaveisGlobaisAssociadas : []).forEach((a) => {
                if (a && (a.globalNome || a.globalOrigem)) addNome(a.globalNome || a.globalOrigem);
            });
            const varrerPassosG = (passos) => {
                if (!Array.isArray(passos)) return;
                passos.forEach((p) => {
                    if (!p || typeof p !== 'object') return;
                    const ac = String(p.acao || '').toUpperCase();
                    if ((ac === 'GLOBAL_GET' || ac === 'GLOBAL_SET') && p.variavel) addNome(p.variavel);
                    if (ac.startsWith('SEMAPHORE_') && p.escopo === 'global' && p.variavel) addNome(p.variavel);
                    const sJson = JSON.stringify(p);
                    let m;
                    const rxG = /\$\$([A-Za-z_][A-Za-z0-9_.-]*)|\$(g_[A-Za-z0-9_.-]+)|\bglobal\.(?:get|set)\s*\(\s*["']?\${0,2}([A-Za-z0-9_.-]+)/gi;
                    while ((m = rxG.exec(sJson)) !== null) {
                        addNome(m[1] || m[2] || m[3]);
                    }
                });
            };
            const cmds = (typeof this.obterComandosContexto === 'function')
                ? this.obterComandosContexto(ctx)
                : (Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : []);
            cmds.forEach((c) => { if (c && Array.isArray(c.passos)) varrerPassosG(c.passos); });
            return setG;
        }

        /* ADR-051: Recria/desoculta e mescla automaticamente todas as variáveis globais declaradas ou referenciadas na importação */
        _mesclarGlobaisImportadas(globaisImp = [], contextosImp = []) {
            if (!Array.isArray(this.globaisUsuario)) this.globaisUsuario = [];
            if (!Array.isArray(this.globaisOcultas)) this.globaisOcultas = [];
            const declaradas = new Map();
            (Array.isArray(globaisImp) ? globaisImp : []).forEach((g) => {
                if (!g || !g.nome) return;
                const nm = String(g.nome).trim().replace(/^\$/, '');
                if (nm) declaradas.set(nm.toLowerCase(), Object.assign({}, clonar(g), { nome: nm }));
            });
            /* Auto-infere globais referenciadas nos contextos importados que eventualmente não vieram na tabela ## Globais Compartilhadas */
            (Array.isArray(contextosImp) ? contextosImp : []).forEach((ci) => {
                const refs = this._coletarGlobaisUsadasPorContexto(ci);
                refs.forEach((nmRef) => {
                    if (!declaradas.has(nmRef.toLowerCase())) {
                        const existenteInt = (this.globaisInternas || []).find((x) => x && x.nome && x.nome.toLowerCase() === nmRef.toLowerCase());
                        declaradas.set(nmRef.toLowerCase(), existenteInt ? clonar(existenteInt) : {
                            nome: nmRef,
                            tipo: 'string',
                            valorPadrao: '',
                            descricao: 'Recriada automaticamente na importação',
                            semaforo: { ativo: true, modo: 'rwlock', maxPermissoes: 1, tempoBloqueioSeg: 15, esperaSeg: -1 }
                        });
                    }
                });
            });
            let criadasOuRestauradas = 0;
            declaradas.forEach((gDef) => {
                const nm = gDef.nome;
                const nmLow = nm.toLowerCase();
                /* Desoculta caso tenha sido removida em exclusão anterior de contexto */
                this.globaisOcultas = this.globaisOcultas.filter((h) => String(h || '').toLowerCase() !== nmLow);
                const idxU = this.globaisUsuario.findIndex((x) => x && String(x.nome || '').toLowerCase() === nmLow);
                if (idxU >= 0) {
                    this.globaisUsuario[idxU] = Object.assign({}, this.globaisUsuario[idxU], gDef);
                } else {
                    this.globaisUsuario.push(gDef);
                }
                criadasOuRestauradas++;
            });
            return criadasOuRestauradas;
        }

        async excluirContexto(ctx) {
            if (!ctx || !ctx.id) return;
            const nomeExib = ctx.nome || ctx.id;
            if (typeof confirm === 'function' && !confirm(`Deseja excluir o contexto "${nomeExib}" (${ctx.id}) e todas as suas subtelas, rotinas, objetos e variáveis (incluindo globais órfãs sem uso em outros contextos)?`)) {
                return;
            }
            const idAlvo = ctx.id;
            const globaisDoExcluido = this._coletarGlobaisUsadasPorContexto(ctx);
            this.contextosUsuario = (this.contextosUsuario || []).filter((x) => x && x.id !== idAlvo);
            this.comandosUsuario = (this.comandosUsuario || []).filter((c) => c && c.contextoId !== idAlvo);
            Object.keys(this.objetosUsuario || {}).forEach((kObj) => {
                const o = this.objetosUsuario[kObj];
                if (o && o.contextoId === idAlvo) delete this.objetosUsuario[kObj];
            });
            if (this.variaveisUsuario && this.variaveisUsuario[idAlvo]) {
                delete this.variaveisUsuario[idAlvo];
            }
            if (ctx._origem === 'interno') {
                if (!Array.isArray(this.contextosOcultos)) this.contextosOcultos = [];
                if (!this.contextosOcultos.includes(idAlvo)) this.contextosOcultos.push(idAlvo);
            }
            /* ADR-051: Garbage Collector Inteligente de Variáveis Globais Órfãs */
            const restantes = this.listarContextos().filter((c) => c && c.id !== idAlvo);
            const globaisAindaEmUsoLow = new Set();
            restantes.forEach((cRest) => {
                this._coletarGlobaisUsadasPorContexto(cRest).forEach((gNm) => globaisAindaEmUsoLow.add(String(gNm).toLowerCase()));
            });
            const candidatasRemocao = new Set(Array.from(globaisDoExcluido));
            if (restantes.length === 0) {
                this.obterTodasGlobaisPreDefinidas().forEach((g) => { if (g && g.nome) candidatasRemocao.add(g.nome); });
            }
            let globaisRemovidas = 0;
            if (!Array.isArray(this.globaisOcultas)) this.globaisOcultas = [];
            candidatasRemocao.forEach((gNome) => {
                const gLow = String(gNome || '').toLowerCase();
                if (!gLow || globaisAindaEmUsoLow.has(gLow)) return;
                const antesU = (this.globaisUsuario || []).length;
                this.globaisUsuario = (this.globaisUsuario || []).filter((g) => g && String(g.nome || '').toLowerCase() !== gLow);
                const estavaInterna = (this.globaisInternas || []).some((g) => g && String(g.nome || '').toLowerCase() === gLow);
                if (estavaInterna && !this.globaisOcultas.some((h) => String(h || '').toLowerCase() === gLow)) {
                    const nomeReal = ((this.globaisInternas || []).find((g) => g && String(g.nome || '').toLowerCase() === gLow) || {}).nome || gNome;
                    this.globaisOcultas.push(nomeReal);
                    globaisRemovidas++;
                } else if ((this.globaisUsuario || []).length < antesU) {
                    globaisRemovidas++;
                }
            });
            if (this.contextoAbertoId === idAlvo) {
                this.contextoAbertoId = null;
                this.pilhaHistorico = [];
                this.abasAbertas = [];
            }
            const notaG = globaisRemovidas > 0 ? ` (${globaisRemovidas} global(is) órfã(s) removida(s))` : '';
            await this.persistirTudo(`Contexto "${nomeExib}" excluído com sucesso${notaG}.`);
        }

        obterContexto(id) {
            return this.listarContextos().find((c) => c.id === id) || null;
        }

        obterObjetosContexto(ctx) {
            if (!ctx) return {};
            const base = (ctx.repositorioObjetos && typeof ctx.repositorioObjetos === 'object') ? clonar(ctx.repositorioObjetos) : {};
            const out = {};
            Object.keys(base).forEach((id) => {
                const ov = this.objetosUsuario[id];
                out[id] = Object.assign({}, base[id], ov ? clonar(ov) : {}, { _id: id, _origem: 'interno', _editado: Boolean(ov) });
            });
            Object.keys(this.objetosUsuario).forEach((id) => {
                const u = this.objetosUsuario[id];
                if (!out[id] && ((u.contextoId === ctx.id) || (!u.contextoId && ctx._origem === 'interno'))) {
                    out[id] = Object.assign({}, clonar(u), { _id: id, _origem: 'usuario', _editado: false });
                }
            });
            return out;
        }

        obterComandosContexto(ctx) {
            if (!ctx) return [];
            const base = Array.isArray(ctx.comandosInternos) ? clonar(ctx.comandosInternos) : [];
            const lista = [];
            const idxPorId = new Map();
            base.forEach((c) => {
                if (!c || !c.id) return;
                const ov = this.comandosOverrides[c.id];
                const item = Object.assign({}, c, ov ? clonar(ov) : {}, { id: c.id, _origem: 'interno', _editado: Boolean(ov) });
                if (idxPorId.has(c.id)) {
                    lista[idxPorId.get(c.id)] = item;
                } else {
                    idxPorId.set(c.id, lista.length);
                    lista.push(item);
                }
            });
            this.comandosUsuario.forEach((cu, idxUsr) => {
                if (!cu || !cu.id) return;
                if ((cu.contextoId || '') === ctx.id) {
                    const itemUsr = Object.assign({}, clonar(cu), { _origem: 'usuario', _idxUsuario: idxUsr, _editado: false });
                    if (idxPorId.has(cu.id)) {
                        lista[idxPorId.get(cu.id)] = itemUsr;
                    } else {
                        idxPorId.set(cu.id, lista.length);
                        lista.push(itemUsr);
                    }
                }
            });
            return lista;
        }

        obterEventosContexto(ctx) {
            if (!ctx || !Array.isArray(ctx.eventos)) return [];
            return clonar(ctx.eventos);
        }

        async _salvarEventosContexto(ctx, novasEventos, msgAviso = '') {
            if (!ctx || !ctx.id) return;
            const idxCu = this.contextosUsuario.findIndex((x) => x && x.id === ctx.id);
            if (idxCu >= 0) this.contextosUsuario[idxCu].eventos = novasEventos;
            else this.contextosUsuario.push({ id: ctx.id, eventos: novasEventos });
            await this.persistirTudo(msgAviso);
        }

        _criarBadgeOnlineOffline(online, tipOn = '', tipOff = '', ctxRef = null) {
            const on = Boolean(online);
            const pill = dom('span', {
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 7px',
                borderRadius: '999px',
                fontSize: '10px',
                fontWeight: '700',
                background: on ? '#064e3b' : '#1e293b',
                color: on ? '#6ee7b7' : '#94a3b8',
                border: '1px solid ' + (on ? '#059669' : '#475569'),
                cursor: 'pointer',
                userSelect: 'none'
            }, on ? '● Online' : '○ Offline');
            pill.title = on
                ? (tipOn || 'Online - clique para executar teste ao vivo nos itens')
                : (tipOff || 'Offline - clique para verificar guias abertas e tentar ficar Online');
            pill.addEventListener('click', async (ev) => {
                ev.stopPropagation();
                const ctxAlvo = ctxRef || (typeof this.obterContextoAtual === 'function' ? this.obterContextoAtual() : null);
                if (!ctxAlvo) return;
                const executarRefreshGlobalTodosModulos = async () => {
                    await this.executarPseudoTesteContexto(ctxAlvo, false, false);
                    /* Alimenta tambem o editor de objeto ativo e sugestoes de subtela quando abertos */
                    try {
                        if (this.visaoAtual && this.visaoAtual.tipo === 'editor_objeto' && this.visaoAtual.itemId && typeof this.verificarObjetoNaGuia === 'function') {
                            const objsMap = this.obterObjetosContexto(ctxAlvo) || {};
                            const obAt = objsMap[this.visaoAtual.itemId];
                            if (obAt) await this.verificarObjetoNaGuia(ctxAlvo, obAt);
                        }
                        if (typeof this.consultarSugestoesOnlineSubtela === 'function') {
                            await this.consultarSugestoesOnlineSubtela(ctxAlvo, 'janela', '', false);
                        }
                    } catch (_) { }
                };
                if (on) {
                    pill.textContent = '↻ Sincronizando...';
                    pill.style.color = '#fcd34d';
                    await executarRefreshGlobalTodosModulos();
                } else {
                    pill.textContent = '↻ Verificando...';
                    pill.style.color = '#fcd34d';
                    const ficouOn = await this.atualizarPresencaGuiaCtx(ctxAlvo, true);
                    if (ficouOn) {
                        await executarRefreshGlobalTodosModulos();
                    } else {
                        if (ctxAlvo && this.estadoTesteVivo) delete this.estadoTesteVivo[ctxAlvo.id];
                        this.variaveisVivasGuia = null;
                        this.inspecaoObjetoVivo = {};
                        this.avisoTexto = 'Nenhuma guia compatível aberta encontrada.';
                        this.avisoTipo = 'alerta';
                        this.renderizar();
                    }
                }
            });
            return pill;
        }

        obterContextoAtual() {
            return this.contextoAbertoId ? this.obterContexto(this.contextoAbertoId) : null;
        }

        _resolverCadeiaFramesSubtela(ctx, subtelaId) {
            if (!ctx || !subtelaId) return [];
            const subs = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const mapa = new Map(subs.map((s) => [s.id, s]));
            const cadeia = [];
            const visit = new Set();
            let atual = mapa.get(subtelaId);
            while (atual && !visit.has(atual.id)) {
                visit.add(atual.id);
                if (atual.tipoContainer === 'iframe' && atual.seletorFrame) {
                    cadeia.unshift(String(atual.seletorFrame).trim());
                }
                atual = atual.paiSubtelaId ? mapa.get(atual.paiSubtelaId) : null;
            }
            return cadeia.filter(Boolean);
        }

        _extrairSubfluxosChamadosPassos(passos, conj) {
            if (!Array.isArray(passos) || !conj) return;
            passos.forEach((p) => {
                if (!p || typeof p !== 'object') return;
                if (p.subfluxo || p.comando || p.rotina) conj.add(String(p.subfluxo || p.comando || p.rotina));
                if (Array.isArray(p.passos)) this._extrairSubfluxosChamadosPassos(p.passos, conj);
                if (Array.isArray(p.entao)) this._extrairSubfluxosChamadosPassos(p.entao, conj);
                if (Array.isArray(p.senao)) this._extrairSubfluxosChamadosPassos(p.senao, conj);
            });
        }

        _listarCatalogoObjeto(inspObj = null) {
            const onlineEncontrado = Boolean(inspObj && inspObj.encontrado);
            const attrsPadrao = ['Text', 'value', 'href', 'src', 'title', 'id', 'class', 'name', 'checked', 'disabled', 'selected', 'aria-label', 'data-id', 'innerHTML', 'PageTitle'];
            const funcsPadrao = ['click()', 'focus()', 'blur()', 'scrollIntoView()', 'select()', 'submit()', 'getText()', 'getAttribute()', 'exists()', 'count()'];
            const evsPadrao = ['click', 'dblclick', 'change', 'input', 'focus', 'blur', 'submit', 'keydown', 'keyup', 'mouseover', 'appear', 'disappear', 'mutate'];
            const attrsVivo = (onlineEncontrado && Array.isArray(inspObj.atributosDisponiveis) && inspObj.atributosDisponiveis.length > 0) ? inspObj.atributosDisponiveis : [];
            const propsVivo = (onlineEncontrado && inspObj.propriedades && typeof inspObj.propriedades === 'object') ? Object.keys(inspObj.propriedades) : [];
            const funcsVivo = (onlineEncontrado && Array.isArray(inspObj.funcoesDisponiveis) && inspObj.funcoesDisponiveis.length > 0) ? inspObj.funcoesDisponiveis : [];
            const evsVivo = (onlineEncontrado && Array.isArray(inspObj.eventosDisponiveis) && inspObj.eventosDisponiveis.length > 0) ? inspObj.eventosDisponiveis : [];
            const uniq = (arr) => Array.from(new Set(arr.filter(Boolean)));
            return {
                onlineEncontrado,
                atributos: uniq(attrsVivo.concat(propsVivo, attrsPadrao)),
                funcoes: uniq(funcsVivo.concat(funcsPadrao)),
                eventos: uniq(evsVivo.concat(evsPadrao))
            };
        }

        normalizarSeletores(obj) {
            if (!obj || typeof obj !== 'object') return [];
            if (Array.isArray(obj.seletores) && obj.seletores.length > 0) {
                return obj.seletores.filter((s) => s && s.expressao !== undefined).map((s) => ({
                    tipo: String(s.tipo || 'css').toUpperCase(),
                    expressao: String(s.expressao || '')
                }));
            }
            if (obj.seletor) return [{ tipo: String(obj.tipo || 'CSS').toUpperCase(), expressao: String(obj.seletor) }];
            return [];
        }

        validarSeletor(expr, tipo) {
            const s = String(expr || '').trim();
            if (!s) return { ok: false, msg: 'Vazio' };
            if (s.includes('${') || /:eq\(\d+\)/i.test(s) || /^<[a-zA-Z0-9-]+\s+[^>]+>$/.test(s) || /^[a-zA-Z0-9-]+\s+class\s+/i.test(s) || /\.[a-zA-Z0-9_-]+\*$/.test(s)) return { ok: true, dinamico: true };
            try {
                if (String(tipo || '').toUpperCase().includes('XPATH') || s.startsWith('/') || s.startsWith('(')) {
                    document.evaluate(s, document, null, XPathResult.ANY_TYPE, null);
                    return { ok: true };
                }
                document.createDocumentFragment().querySelector(s);
                return { ok: true };
            } catch (e) {
                return { ok: false, msg: e.message };
            }
        }

        coletarObjsPassos(passos, conj) {
            if (!Array.isArray(passos)) return;
            passos.forEach((p) => {
                if (!p || typeof p !== 'object') return;
                if (p.objeto) conj.add(p.objeto);
                if (p.objetoVerificar) conj.add(p.objetoVerificar);
                if (p.objetoAcao) conj.add(p.objetoAcao);
                if (p.condicao && p.condicao.objeto) conj.add(p.condicao.objeto);
                if (Array.isArray(p.passos)) this.coletarObjsPassos(p.passos, conj);
                if (Array.isArray(p.entao)) this.coletarObjsPassos(p.entao, conj);
                if (Array.isArray(p.senao)) this.coletarObjsPassos(p.senao, conj);
            });
        }

        mapearReferenciasObjetos(ctx) {
            const mapa = {};
            this.obterComandosContexto(ctx).forEach((cmd) => {
                const s = new Set(Array.isArray(cmd.objetosUsados) ? cmd.objetosUsados : []);
                this.coletarObjsPassos(cmd.passos, s);
                s.forEach((idObj) => {
                    if (!mapa[idObj]) mapa[idObj] = [];
                    mapa[idObj].push({ id: cmd.id, nome: cmd.nome || cmd.id });
                });
            });
            return mapa;
        }

        contarPassosTotais(passos) {
            if (!Array.isArray(passos)) return 0;
            let total = 0;
            passos.forEach((p) => {
                if (!p) return;
                total += 1 + this.contarPassosTotais(p.passos) + this.contarPassosTotais(p.entao) + this.contarPassosTotais(p.senao);
            });
            return total;
        }

        obterListaPaiEIndice(raizPassos, caminho) {
            let listaAtual = raizPassos;
            for (let i = 0; i < caminho.length - 1; i += 2) {
                const idx = caminho[i];
                const chaveFilho = caminho[i + 1];
                const item = listaAtual[idx];
                if (!item[chaveFilho]) item[chaveFilho] = [];
                listaAtual = item[chaveFilho];
            }
            return { lista: listaAtual, idx: caminho[caminho.length - 1] };
        }

        _calcularHashAutomate(texto) {
            if (typeof self !== 'undefined' && self.JusGovConfigHelpers && typeof self.JusGovConfigHelpers.calcularHashPayloadExportacao === 'function') {
                return self.JusGovConfigHelpers.calcularHashPayloadExportacao(texto);
            }
            const str = String(texto || '');
            let h1 = 0xcbf29ce484222325n;
            let h2 = 0x100000001b3n;
            const M = 0xffffffffffffffffn;
            for (let i = 0; i < str.length; i++) {
                const c = BigInt(str.charCodeAt(i));
                h1 = ((h1 ^ c) * 0x100000001b3n) & M;
                h2 = ((h2 + c + BigInt(i + 1)) * 0x9e3779b97f4a7c15n) & M;
                h1 = ((h1 << 13n) | (h1 >> 51n)) & M;
                h2 = ((h2 << 17n) | (h2 >> 47n)) & M;
            }
            return h1.toString(16).padStart(16, '0') + h2.toString(16).padStart(16, '0');
        }

        _envolverComCabecalhoHash(conteudoBruto, escopo, ext = 'json') {
            const norm = String(conteudoBruto || '').replace(/\r\n?/g, '\n');
            const versaoAtual = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function')
                ? String((chrome.runtime.getManifest() || {}).version || '0.0.0')
                : '0.0.0';
            const dataIso = new Date().toISOString();
            const helpers = (typeof self !== 'undefined' && self.JusGovConfigHelpers) ? self.JusGovConfigHelpers : null;
            if (helpers && typeof helpers.gerarCabecalhoPadraoArquivo === 'function') {
                const cab = helpers.gerarCabecalhoPadraoArquivo({
                    tipoComentario: ext,
                    modulo: 'Automação de Tarefas (Beta)',
                    origem: 'automate',
                    escopo,
                    versaoAddon: versaoAtual,
                    dataExportacao: dataIso,
                    conteudo: norm
                });
                return cab.cabecalho + '\n' + norm;
            }
            const hash = this._calcularHashAutomate(norm);
            const abre = ext === 'md' ? '<!--' : '/*';
            const fecha = ext === 'md' ? '-->' : '*/';
            return `${abre} ============================================================================\n- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente\n- Autor/Contato: smarca@gmail.com\n- Módulo: Automação de Tarefas (Beta)\n- Origem: automate\n- Hash: ${hash}\n- Escopo: ${escopo}\n- Versão do Addon: ${versaoAtual}\n- Data da Exportação: ${dataIso}\n- ============================================================================ ${fecha}\n${norm}`;
        }

        _validarEExtrairCabecalhoHash(textoBruto) {
            const bruto = String(textoBruto || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
            const helpers = (typeof self !== 'undefined' && self.JusGovConfigHelpers) ? self.JusGovConfigHelpers : null;
            if (helpers && typeof helpers.verificarIntegridadeConteudo === 'function') {
                const verif = helpers.verificarIntegridadeConteudo(bruto, 'md');
                const meta = verif.metadados || {};
                const origemArq = String(meta.origem || '').trim().toLowerCase();
                if (origemArq && !origemArq.includes('automate') && !origemArq.includes('pacotes/')) {
                    return { ok: false, motivo: 'Este arquivo pertence a "' + origemArq + '" e nao pode ser importado em Automacao.' };
                }
                if (!verif.ok) {
                    return { ok: false, motivo: verif.mensagem || 'Falha de verificação de integridade (Sign/Hash).' };
                }
                return { ok: true, temHash: Boolean(verif.verificado), escopo: meta.escopo || '', payload: verif.payloadTexto };
            }
            const payloadLimpo = bruto.replace(/^\s*(?:\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->)\s*/, '').trim();
            return { ok: true, temHash: false, escopo: '', payload: payloadLimpo };
        }

        async exportarJson(ctxAlvo = null) {
            const parserMd = this._obterParserMd();
            const listaCtx = ctxAlvo ? [ctxAlvo] : this.listarContextos();
            const contextosConsolidados = listaCtx.map((c) => {
                const cp = clonar(c);
                cp.repositorioObjetos = this.obterObjetosContexto(c);
                cp.comandosInternos = this.obterComandosContexto(c);
                const pac = this._obterPacoteVariaveisContexto(c);
                cp.estadoInicial = Object.assign({}, cp.estadoInicial || {}, { variaveis: pac.escalares || {} });
                cp.variaveisVinculadasDom = pac.vinculosDom || [];
                cp.matrizes = pac.matrizes || {};
                return cp;
            });
            const escopo = ctxAlvo ? 'contexto_unico' : 'backup_todos';
            const pacoteDados = {
                tipoExportacao: escopo,
                variaveisGlobaisPreDefinidas: ctxAlvo ? this.obterTodasGlobaisPreDefinidas().filter((g) => g && this._coletarGlobaisUsadasPorContexto(ctxAlvo).has(g.nome)) : this.obterTodasGlobaisPreDefinidas(),
                variaveisPadrao: (!ctxAlvo && this.dadosBase.variaveisPadrao) ? this.dadosBase.variaveisPadrao : {},
                contextos: contextosConsolidados
            };
            /* ADR-115: Portão de Contrato Universal + Sintaxe ao EXPORTAR (.md / .json) */
            const IntExp = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
            if (IntExp && typeof IntExp.auditarContratoContexto === 'function') {
                const errosExp = [];
                contextosConsolidados.forEach((cxE) => {
                    const rE = IntExp.auditarContratoContexto(cxE);
                    if (rE && !rE.ok) errosExp.push(...rE.erros.map((e) => `${cxE.id}/${e.local}.${e.campo}: ${e.mensagem}`));
                });
                if (errosExp.length > 0) {
                    this.notificarCentral('erro', `Exportação bloqueada pelo Contrato Universal (${errosExp.length} violação(ões)): ${errosExp[0]}`, { origem: 'exportar', codigo: 'CONTRATO_EXPORTAR' }); return;
                }
            }
            const conteudoJson = this._envolverComCabecalhoHash(JSON.stringify(pacoteDados, null, 2), escopo, 'json');
            const conteudoMd = parserMd ? this._envolverComCabecalhoHash(parserMd.serializarDadosParaMarkdown(pacoteDados), escopo, 'md') : conteudoJson;
            const agora = new Date();
            const pad2 = (n) => String(n).padStart(2, '0');
            const sufixo = `${String(agora.getFullYear()).slice(-2)}${pad2(agora.getMonth() + 1)}${pad2(agora.getDate())}_${pad2(agora.getHours())}${pad2(agora.getMinutes())}`;
            const prefixoNome = ctxAlvo ? `JusGovBR-Ctx_${ctxAlvo.id}` : 'JusGovBR-Automate';
            let ext = parserMd ? 'md' : 'json';
            if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
                try {
                    const tipos = parserMd
                        ? [
                            { description: 'Pacote Markdown (.md)', accept: { 'text/markdown': ['.md'] } },
                            { description: 'Pacote JSON (.json)', accept: { 'application/json': ['.json'] } }
                        ]
                        : [{ description: 'Pacote JSON (.json)', accept: { 'application/json': ['.json'] } }];
                    const handle = await window.showSaveFilePicker({
                        suggestedName: `${prefixoNome}_${sufixo}.${ext}`,
                        types: tipos
                    });
                    const nomeEsc = String((handle && handle.name) || '').toLowerCase();
                    if (nomeEsc.endsWith('.json') || !parserMd) ext = 'json';
                    else ext = 'md';
                    const writable = await handle.createWritable();
                    await writable.write(ext === 'md' ? conteudoMd : conteudoJson);
                    await writable.close();
                } catch (errSal) {
                    if (errSal && errSal.name === 'AbortError') return;
                    const blobFb = new Blob([ext === 'md' ? conteudoMd : conteudoJson], { type: ext === 'md' ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8' });
                    const urlFb = URL.createObjectURL(blobFb);
                    const aFb = document.createElement('a');
                    aFb.href = urlFb; aFb.download = `${prefixoNome}_${sufixo}.${ext}`;
                    document.body.appendChild(aFb); aFb.click(); aFb.remove();
                    setTimeout(() => URL.revokeObjectURL(urlFb), 1000);
                }
            } else {
                const blob = new Blob([ext === 'md' ? conteudoMd : conteudoJson], { type: ext === 'md' ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url; a.download = `${prefixoNome}_${sufixo}.${ext}`;
                document.body.appendChild(a); a.click(); a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
            this.avisoTexto = ctxAlvo
                ? `Contexto "${ctxAlvo.nome || ctxAlvo.id}" exportado com Hash (.${ext})!`
                : `Backup completo de contextos exportado com Hash (.${ext})!`;
            this.avisoTipo = 'ok';
            this.renderizar();
        }

        _aplicarContextoImportado(ctxImp, idDestino, nomeDestino, urlsBaseDestino, modoAnexar = false, forcarDesabilitado = false) {
            const cp = clonar(ctxImp || {});
            cp.id = idDestino;
            if (nomeDestino) cp.nome = nomeDestino;
            if (Array.isArray(urlsBaseDestino) && urlsBaseDestino.length > 0) {
                cp.urlsBase = clonar(urlsBaseDestino);
            }
            if (forcarDesabilitado) cp.habilitado = false;
            if (Array.isArray(this.contextosOcultos)) {
                this.contextosOcultos = this.contextosOcultos.filter((x) => x !== idDestino);
            }

            const idxU = this.contextosUsuario.findIndex((x) => x && x.id === idDestino);
            if (modoAnexar && idxU >= 0) {
                const atual = clonar(this.contextosUsuario[idxU]);
                const subsAt = Array.isArray(atual.subtelas) ? atual.subtelas.slice() : [];
                (Array.isArray(cp.subtelas) ? cp.subtelas : []).forEach((stImp) => {
                    if (!stImp || !stImp.id) return;
                    const ixS = subsAt.findIndex((s) => s && s.id === stImp.id);
                    if (ixS >= 0) subsAt[ixS] = stImp;
                    else subsAt.push(stImp);
                });
                atual.subtelas = subsAt;
                if (Array.isArray(cp.eventos)) {
                    const evsAt = Array.isArray(atual.eventos) ? atual.eventos.slice() : [];
                    cp.eventos.forEach((evImp) => {
                        if (!evImp || !evImp.id) return;
                        const ixE = evsAt.findIndex((e) => e && e.id === evImp.id);
                        if (ixE >= 0) evsAt[ixE] = evImp;
                        else evsAt.push(evImp);
                    });
                    atual.eventos = evsAt;
                }
                if (cp.telasDialogo && typeof cp.telasDialogo === 'object') {
                    atual.telasDialogo = Object.assign({}, atual.telasDialogo || {}, cp.telasDialogo);
                }
                if (cp.parametrosInicializacao && typeof cp.parametrosInicializacao === 'object') {
                    atual.parametrosInicializacao = Object.assign({}, atual.parametrosInicializacao || {}, cp.parametrosInicializacao);
                }
                if (Array.isArray(cp.contratosParametros) && cp.contratosParametros.length > 0) {
                    const ctrsAt = Array.isArray(atual.contratosParametros) ? atual.contratosParametros.slice() : [];
                    cp.contratosParametros.forEach((ctImp) => {
                        if (!ctImp || !ctImp.clausula) return;
                        const ixC = ctrsAt.findIndex((x) => x && x.escopo === ctImp.escopo && x.alvo === ctImp.alvo);
                        if (ixC >= 0) ctrsAt[ixC] = ctImp;
                        else ctrsAt.push(ctImp);
                    });
                    atual.contratosParametros = ctrsAt;
                }
                this.contextosUsuario[idxU] = atual;
            } else {
                if (idxU >= 0) this.contextosUsuario[idxU] = cp;
                else this.contextosUsuario.push(cp);
            }

            // Objetos: em modo substituir limpa os do contexto destino antes; em modo anexar apenas sobrescreve os existentes e apensa novos
            if (!modoAnexar) {
                Object.keys(this.objetosUsuario).forEach((kExist) => {
                    if (this.objetosUsuario[kExist] && this.objetosUsuario[kExist].contextoId === idDestino) {
                        delete this.objetosUsuario[kExist];
                    }
                });
            }
            const objs = cp.repositorioObjetos || {};
            Object.keys(objs).forEach((kObj) => {
                this.objetosUsuario[kObj] = Object.assign({}, objs[kObj], { contextoId: idDestino });
            });

            // Comandos
            if (!modoAnexar) {
                this.comandosUsuario = this.comandosUsuario.filter((u) => !(u && u.contextoId === idDestino));
            }
            (cp.comandosInternos || []).forEach((ci) => {
                if (!ci || !ci.id) return;
                const cmdCopia = Object.assign({}, ci, { contextoId: idDestino });
                if (this.contextosInternos.some((x) => x.id === idDestino)) {
                    this.comandosOverrides[ci.id] = cmdCopia;
                } else {
                    const idxC = this.comandosUsuario.findIndex((u) => u && u.id === ci.id && u.contextoId === idDestino);
                    if (idxC >= 0) this.comandosUsuario[idxC] = cmdCopia;
                    else this.comandosUsuario.push(cmdCopia);
                }
            });

            // Variáveis, Vínculos DOM e Matrizes
            const slot = this._garantirSlotVariaveisUsuario(idDestino);
            if (cp.estadoInicial && cp.estadoInicial.variaveis) {
                slot.escalares = modoAnexar
                    ? Object.assign({}, slot.escalares || {}, clonar(cp.estadoInicial.variaveis))
                    : clonar(cp.estadoInicial.variaveis);
            }
            if (Array.isArray(cp.variaveisVinculadasDom)) {
                if (modoAnexar) {
                    const curV = Array.isArray(slot.vinculosDom) ? slot.vinculosDom.slice() : [];
                    cp.variaveisVinculadasDom.forEach((vImp) => {
                        if (!vImp || !vImp.variavel) return;
                        const ixV = curV.findIndex((x) => x && x.variavel === vImp.variavel);
                        if (ixV >= 0) curV[ixV] = clonar(vImp);
                        else curV.push(clonar(vImp));
                    });
                    slot.vinculosDom = curV;
                } else {
                    slot.vinculosDom = clonar(cp.variaveisVinculadasDom);
                }
            }
            if (cp.matrizes && typeof cp.matrizes === 'object') {
                slot.matrizes = modoAnexar
                    ? Object.assign({}, slot.matrizes || {}, clonar(cp.matrizes))
                    : clonar(cp.matrizes);
            }
        }

        importarJson(ctxAlvo = null, modoAnexar = true) {
            const inp = document.createElement('input');
            inp.type = 'file';
            inp.accept = '.md,.json,.diff,.patch,.js,.ts,.py,.cpp,.java,.cs,.vbs,.pas,text/markdown,application/json,text/plain';
            inp.addEventListener('change', async () => {
                const f = inp.files && inp.files[0];
                if (!f) return;
                try {
                    const brutoRaw = await f.text();
                    const verHash = this._validarEExtrairCabecalhoHash(brutoRaw);
                    if (!verHash.ok) {
                        this.avisoTexto = 'Falha na importação: ' + verHash.motivo;
                        this.avisoTipo = 'erro';
                        this.renderizar();
                        return;
                    }
                    let bruto = verHash.payload;
                    const parserMd = this._obterParserMd();
                    const DiffCls = (typeof window !== 'undefined' && window.JusGovMarcaDiffPatcher) || null;
                    let contextosImp = [];
                    let globaisImp = [];
                    let tipoExpArq = verHash.escopo || '';
                    let resumoExtra = '';

                    const nomeArqLow = String(f.name || '').toLowerCase();
                    const extMatch = nomeArqLow.match(/\.([a-z0-9]+)$/);
                    const extArq = extMatch ? extMatch[1] : '';

                    if (ctxAlvo && parserMd && (extArq === 'diff' || extArq === 'patch' || (DiffCls && DiffCls.ehFormatoDiff(bruto)))) {
                        const pacoteAtual = {
                            variaveisGlobaisPreDefinidas: this.obterTodasGlobaisPreDefinidas(),
                            variaveisPadrao: (ctxAlvo.estadoInicial && ctxAlvo.estadoInicial.variaveis) || {},
                            contextos: [Object.assign({}, clonar(ctxAlvo), { repositorioObjetos: this.obterObjetosContexto(ctxAlvo), comandosInternos: this.obterComandosContexto(ctxAlvo) })]
                        };
                        const mdBase = parserMd.serializarDadosParaMarkdown(pacoteAtual);
                        const resDiff = DiffCls ? DiffCls.aplicarDiff(mdBase, bruto) : { aplicado: false };
                        if (!resDiff.aplicado) throw new Error('Nenhum bloco do Diff pôde ser casado no contexto atual.');
                        bruto = resDiff.textoResultante;
                        resumoExtra = ` (${resDiff.relatorio})`;
                    }

                    const mapaExtDialeto = { js: 'javascript', ts: 'typescript', py: 'python', cpp: 'cpp', java: 'java', cs: 'csharp', vbs: 'vbscript', pas: 'pascal' };
                    if (ctxAlvo && parserMd && Object.prototype.hasOwnProperty.call(mapaExtDialeto, extArq)) {
                        const nomeRot = this._sanitizarUid(String(f.name || 'RotinaImportada').replace(/\.[^.]+$/, '')) || 'Cmd_Importado';
                        const passosTrad = parserMd.compilarBlocoJgParaPassos(bruto.split(/\r?\n/), mapaExtDialeto[extArq]);
                        contextosImp = [{
                            id: ctxAlvo.id, nome: ctxAlvo.nome, urlsBase: ctxAlvo.urlsBase,
                            comandosInternos: [{ id: nomeRot, nome: nomeRot + ' (' + mapaExtDialeto[extArq] + ')', tipoRotina: 'primaria', gatilho: 'manual', ativo: true, passos: passosTrad }]
                        }];
                        resumoExtra = ` (traduzido de ${mapaExtDialeto[extArq]} para JavaScript OO)`;
                    } else if (extArq === 'md' || extArq === 'diff' || extArq === 'patch' || (!extArq.endsWith('json') && (bruto.trim().startsWith('#') || /^##\s+/m.test(bruto) || /```/.test(bruto)))) {
                        if (!parserMd) throw new Error('Parser Markdown indisponivel.');
                        let mdParaCompilar = bruto;
                        if (ctxAlvo && !/^#\s*(?:Contexto|Classe):/im.test(mdParaCompilar)) {
                            mdParaCompilar = `# Contexto: ${ctxAlvo.id} - ${ctxAlvo.nome || ctxAlvo.id}\n\n` + mdParaCompilar;
                        }
                        this.executarValidacaoSintaxeStudio(mdParaCompilar, 'importar');
                        const ast = parserMd.compilarMarkdownParaDados(mdParaCompilar);
                        contextosImp = Array.isArray(ast.contextos) ? ast.contextos : [];
                        globaisImp = Array.isArray(ast.variaveisGlobaisPreDefinidas) ? ast.variaveisGlobaisPreDefinidas : [];
                    } else {
                        const j = JSON.parse(bruto);
                        if (j.tipoExportacao) tipoExpArq = String(j.tipoExportacao);
                        if (Array.isArray(j.contextos)) {
                            contextosImp = j.contextos;
                        } else if (j.id && (j.subtelas || j.comandosInternos || j.repositorioObjetos)) {
                            contextosImp = [j];
                            if (!tipoExpArq) tipoExpArq = 'contexto_unico';
                        } else if (!ctxAlvo) {
                            if (Array.isArray(j.contextosUsuario)) this.contextosUsuario = j.contextosUsuario;
                            if (Array.isArray(j.comandosUsuario)) this.comandosUsuario = j.comandosUsuario;
                            if (j.comandosOverrides && typeof j.comandosOverrides === 'object') this.comandosOverrides = j.comandosOverrides;
                            if (j.objetosUsuario && typeof j.objetosUsuario === 'object') this.objetosUsuario = j.objetosUsuario;
                            if (Array.isArray(j.globaisUsuario)) this.globaisUsuario = j.globaisUsuario;
                            this.cacheRascunhosCmd = {};
                            this.cacheRascunhosObj = {};
                            await this.persistirTudo('Banco JSON importado com sucesso.');
                            return;
                        }
                    }

                    if (contextosImp.length === 0) {
                        throw new Error('Nenhum contexto encontrado no arquivo importado.');
                    }
                    /* ADR-115: Portão de Contrato Universal + ROOT-00 obrigatório ao IMPORTAR (.md / .json / .diff / dialetos) */
                    const IntImp = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                    if (IntImp && typeof IntImp.auditarContratoContexto === 'function') {
                        const errosImp = [];
                        contextosImp.forEach((cxI) => {
                            const rI = IntImp.auditarContratoContexto(cxI);
                            if (rI && !rI.ok) errosImp.push(...rI.erros.map((e) => `${(cxI && cxI.id) || 'ctx'}/${e.local}.${e.campo}: ${e.mensagem}`));
                        });
                        if (errosImp.length > 0) {
                            throw new Error(`Importação bloqueada pelo Contrato Universal (${errosImp.length} erro(s)): ${errosImp[0]}`);
                        }
                    }

                    if (ctxAlvo) {
                        // Importação INTERNA: mescla também globais compartilhadas declaradas/referenciadas (ADR-051)
                        this._mesclarGlobaisImportadas(globaisImp, [contextosImp[0]]);
                        this._aplicarContextoImportado(contextosImp[0], ctxAlvo.id, ctxAlvo.nome, ctxAlvo.urlsBase, modoAnexar, false);
                        this.cacheRascunhosCmd = {};
                        this.cacheRascunhosObj = {};
                        await this.persistirTudo(modoAnexar
                            ? `Trechos mesclados parcialmente no contexto "${ctxAlvo.nome || ctxAlvo.id}"${resumoExtra}!`
                            : `Conteúdo sobrescrito integralmente no contexto "${ctxAlvo.nome || ctxAlvo.id}"${resumoExtra}!`);
                        return;
                    }

                    // Importação EXTERNA:
                    // Regra de Hash (UX-38): sem hash -> importa desabilitado; com hash válido -> preserva habilitação da configuração importada; nunca ignora contextos.
                    const forcarDesabPorHash = !verHash.temHash;
                    const atuais = this.listarContextos();
                    const ehBackupTodos = (tipoExpArq === 'backup_todos') || (contextosImp.length > 1 && tipoExpArq !== 'contexto_unico');
                    if (ehBackupTodos) {
                        this._mesclarGlobaisImportadas(globaisImp, contextosImp);
                        let atualizados = 0;
                        let criados = 0;
                        contextosImp.forEach((ci) => {
                            if (!ci || (!ci.id && !ci.nome)) return;
                            const matchExist = atuais.find((c) => c.id === ci.id || (ci.nome && c.nome && c.nome.toLowerCase() === ci.nome.toLowerCase()));
                            if (matchExist) {
                                this._aplicarContextoImportado(ci, matchExist.id, matchExist.nome, ci.urlsBase || matchExist.urlsBase, false, forcarDesabPorHash);
                                atualizados++;
                            } else {
                                const novoId = this._sanitizarUid(ci.id || ci.nome) || ('ctx_' + Date.now().toString(36).slice(-4) + '_' + criados);
                                this._aplicarContextoImportado(ci, novoId, ci.nome || novoId, ci.urlsBase, false, forcarDesabPorHash);
                                criados++;
                            }
                        });
                        this.cacheRascunhosCmd = {};
                        this.cacheRascunhosObj = {};
                        const notaHash = forcarDesabPorHash ? ' (sem hash: importados desabilitados)' : ' (hash válido)';
                        await this.persistirTudo(`Backup importado${notaHash}: ${atualizados} atualizado(s), ${criados} novo(s).`);
                    } else {
                        const ci = contextosImp[0];
                        const qtdGlobImp = this._mesclarGlobaisImportadas(globaisImp, [ci]);
                        const matchExist = atuais.find((c) => c.id === ci.id || (ci.nome && c.nome && c.nome.toLowerCase() === ci.nome.toLowerCase()));
                        const idAlvo = matchExist ? matchExist.id : (this._sanitizarUid(ci.id || ci.nome) || ('ctx_' + Date.now().toString(36).slice(-4)));
                        if (Array.isArray(this.contextosOcultos)) {
                            this.contextosOcultos = this.contextosOcultos.filter((x) => x !== idAlvo && x !== ci.id);
                        }
                        this._aplicarContextoImportado(ci, idAlvo, ci.nome || idAlvo, ci.urlsBase, false, forcarDesabPorHash);
                        if (qtdGlobImp > 0) resumoExtra += ` · ${qtdGlobImp} global(is) sincronizada(s)`;
                        this.cacheRascunhosCmd = {};
                        this.cacheRascunhosObj = {};
                        const notaHash = forcarDesabPorHash ? ' (sem hash: desabilitado)' : '';
                        await this.persistirTudo(matchExist
                            ? `Contexto "${ci.nome || idAlvo}" sobrescrito com sucesso${notaHash}${resumoExtra}!`
                            : `Novo contexto "${ci.nome || idAlvo}" importado com sucesso${notaHash}${resumoExtra}!`);
                    }
                } catch (err) {
                    this.avisoTexto = 'Falha ao importar arquivo: ' + String(err && err.message ? err.message : err);
                    this.avisoTipo = 'erro';
                    this.renderizar();
                }
            });
            inp.click();
        }
        // =====================================================================
        // RENDERIZADOR RAIZ COM PRESERVACAO DE FOCO ZERO-FLICKER
        // =====================================================================
        renderizar() {
            if (!this.container) return;
            try {
                const chkTopo = document.getElementById('chkStudioAutomateAtivo');
                const wrapTopo = chkTopo && chkTopo.closest ? chkTopo.closest('.studio-controles-topo') : null;
                if (wrapTopo) wrapTopo.style.display = this.contextoAbertoId ? 'none' : '';
            } catch (_) { }

            // Captura foco atual para nao interromper digitacao nos filtros
            const elAtivo = document.activeElement;
            const focusId = (elAtivo && elAtivo.dataset && elAtivo.dataset.ideFocusId) ? elAtivo.dataset.ideFocusId : null;
            const selIni = (focusId && typeof elAtivo.selectionStart === 'number') ? elAtivo.selectionStart : null;
            const selFim = (focusId && typeof elAtivo.selectionEnd === 'number') ? elAtivo.selectionEnd : null;

            while (this.container.firstChild) this.container.removeChild(this.container.firstChild);

            const shell = dom('div', {
                background: '#0f172a',
                color: '#e2e8f0',
                border: '1px solid #334155',
                borderRadius: '8px',
                display: 'flex',
                flexDirection: 'column',
                flex: '1',
                minHeight: '0',
                overflow: 'hidden',
                fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
                fontSize: '12px',
                lineHeight: '1.35',
                userSelect: 'text',
                boxShadow: '0 4px 16px rgba(15, 23, 42, 0.18)'
            });
            shell.setAttribute('data-jusgov-ignore', 'true');



            shell.addEventListener('contextmenu', (ev) => {
                ev.preventDefault();
                this._abrirMenuContextoStudio(ev);
            });
            if (!this.contextoAbertoId) {
                shell.appendChild(this._renderizarSeletorContextosRaiz());
            } else {
                const ctx = this.obterContexto(this.contextoAbertoId);
                if (!ctx) {
                    this.contextoAbertoId = null;
                    shell.appendChild(this._renderizarSeletorContextosRaiz());
                } else {
                    shell.appendChild(this._renderizarBarraTopoIde(ctx));
                    const bannerParserEl = this._renderizarBannerAuditoriaParser(ctx);
                    if (bannerParserEl) shell.appendChild(bannerParserEl);
                    if (this.editandoPropriedadesCtx) {
                        shell.appendChild(this._renderizarPainelPropriedadesContexto(ctx));
                    }
                    shell.appendChild(this._renderizarBarraAbasAbertas(ctx));
                    const usarLarguraManual = Number.isFinite(this.larguraArvoreManualPx) && this.larguraArvoreManualPx >= 170;
                    const colEsqTpl = usarLarguraManual ? (Math.round(this.larguraArvoreManualPx) + 'px') : 'minmax(185px, max-content)';
                    const corpo = dom('div', {
                        display: 'grid',
                        gridTemplateColumns: colEsqTpl + ' 6px minmax(0, 1fr)',
                        flex: '1',
                        minHeight: '0',
                        overflow: 'hidden'
                    });
                    let arvoreEl;
                    try {
                        arvoreEl = this._renderizarArvoreLateral(ctx);
                    } catch (errArv) {
                        arvoreEl = dom('div', { padding: '8px', color: '#fca5a5', fontSize: '11px', background: '#1e1b2e' },
                            '⚠ Erro ao montar árvore: ' + String((errArv && errArv.message) || errArv));
                    }
                    if (!usarLarguraManual && arvoreEl) {
                        arvoreEl.style.maxWidth = '42vw';
                    }
                    const divisorV = dom('div', {
                        width: '6px',
                        cursor: 'ew-resize',
                        background: '#0f172a',
                        borderLeft: '1px solid #1e293b',
                        borderRight: '1px solid #1e293b',
                        transition: 'background 0.15s'
                    });
                    divisorV.title = usarLarguraManual
                        ? ('Largura manual: ' + Math.round(this.larguraArvoreManualPx) + 'px (arraste p/ ajustar · duplo clique = Automática)')
                        : 'Largura automática (arraste p/ ajustar manualmente · duplo clique = Automática)';
                    divisorV.addEventListener('mouseenter', () => { divisorV.style.background = '#0284c7'; });
                    divisorV.addEventListener('mouseleave', () => { divisorV.style.background = '#0f172a'; });
                    divisorV.addEventListener('mousedown', (ev) => {
                        if (ev.button !== 0) return;
                        ev.preventDefault();
                        const xIni = ev.clientX;
                        const wIni = arvoreEl.getBoundingClientRect().width;
                        arvoreEl.style.maxWidth = 'none';
                        const aoMover = (em) => {
                            const novaW = Math.max(170, Math.min(620, Math.round(wIni + (em.clientX - xIni))));
                            this.larguraArvoreManualPx = novaW;
                            corpo.style.gridTemplateColumns = novaW + 'px 6px minmax(0, 1fr)';
                        };
                        const aoSoltar = () => {
                            document.removeEventListener('mousemove', aoMover);
                            document.removeEventListener('mouseup', aoSoltar);
                            try {
                                if (Number.isFinite(this.larguraArvoreManualPx)) {
                                    localStorage.setItem('jusgovAutomateStudioLarguraArvorePx', String(this.larguraArvoreManualPx));
                                }
                            } catch (_) { }
                            this.renderizar();
                        };
                        document.addEventListener('mousemove', aoMover);
                        document.addEventListener('mouseup', aoSoltar);
                    });
                    divisorV.addEventListener('dblclick', () => {
                        this.larguraArvoreManualPx = null;
                        try { localStorage.removeItem('jusgovAutomateStudioLarguraArvorePx'); } catch (_) { }
                        this.renderizar();
                    });
                    corpo.appendChild(arvoreEl);
                    corpo.appendChild(divisorV);
                    let wsEl;
                    try {
                        wsEl = this._renderizarWorkspaceDireito(ctx);
                    } catch (errWs) {
                        wsEl = dom('div', { padding: '12px', color: '#fca5a5', background: '#1e1b2e', fontSize: '12px' },
                            '⚠ Erro ao renderizar visão: ' + String((errWs && errWs.message) || errWs));
                    }
                    corpo.appendChild(wsEl);
                    shell.appendChild(corpo);
                    shell.appendChild(this._renderizarStatusBarRodape(ctx));
                }
            }

            if (this.avisoTexto) {
                const erro = this.avisoTipo === 'erro';
                const alerta = this.avisoTipo === 'alerta';
                const ehEmbed = this._ehModoEmbed();
                const textoAviso = String(this.avisoTexto).trim();
                const textoLimpoUx26 = textoAviso.replace(/^[⛔❌]\s*/u, '⚠ ');
                const prefixoAviso = /^[✓✅⚠ℹ]/.test(textoLimpoUx26) ? '' : ((erro || alerta) ? '⚠ ' : '✓ ');
                const fita = dom('div', ehEmbed ? {
                    padding: '6px 12px',
                    background: erro ? '#7f1d1d' : (alerta ? '#78350f' : '#064e3b'),
                    color: erro ? '#fecaca' : (alerta ? '#fde68a' : '#a7f3d0'),
                    borderTop: '1px solid #334155',
                    borderRadius: '0 0 8px 8px',
                    fontSize: '11.5px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px'
                } : {
                    position: 'fixed',
                    bottom: '14px',
                    right: '18px',
                    zIndex: '9999',
                    maxWidth: 'min(560px, calc(100vw - 36px))',
                    padding: '8px 12px',
                    background: erro ? '#7f1d1d' : (alerta ? '#78350f' : '#064e3b'),
                    color: erro ? '#fecaca' : (alerta ? '#fde68a' : '#a7f3d0'),
                    border: '1px solid ' + (erro ? '#ef4444' : (alerta ? '#f59e0b' : '#10b981')),
                    borderRadius: '8px',
                    boxShadow: '0 8px 24px rgba(2, 6, 23, 0.55)',
                    fontSize: '11.5px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px'
                });
                fita.style.cursor = 'pointer';
                fita.title = 'Clique ou pressione qualquer tecla para fechar';
                fita.appendChild(dom('span', null, prefixoAviso + textoLimpoUx26));
                if (this._timerAvisoToast) { clearTimeout(this._timerAvisoToast); this._timerAvisoToast = null; }
                if (this._limpadorToastEventos) { try { this._limpadorToastEventos(); } catch (_) { } this._limpadorToastEventos = null; }
                const fecharToast = () => {
                    if (this._timerAvisoToast) { clearTimeout(this._timerAvisoToast); this._timerAvisoToast = null; }
                    if (this._limpadorToastEventos) { try { this._limpadorToastEventos(); } catch (_) { } this._limpadorToastEventos = null; }
                    this.avisoTexto = '';
                    if (fita && fita.parentNode) fita.remove();
                };
                fita.addEventListener('click', (ev) => { ev.stopPropagation(); fecharToast(); });
                const bx = dom('button', { background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontWeight: '700', fontSize: '14px', lineHeight: '1' }, '×');
                bx.type = 'button';
                bx.addEventListener('click', (ev) => { ev.stopPropagation(); fecharToast(); });
                fita.appendChild(bx);
                shell.appendChild(fita);
                this._timerAvisoToast = setTimeout(fecharToast, erro ? 8000 : 4500);
                if (typeof document !== 'undefined') {
                    const fnTecla = (kev) => {
                        if (kev && (kev.key === 'Control' || kev.key === 'Shift' || kev.key === 'Alt' || kev.key === 'Meta')) return;
                        fecharToast();
                    };
                    const fnVis = () => { if (document.hidden) fecharToast(); };
                    const fnBlur = () => fecharToast();
                    document.addEventListener('keydown', fnTecla, true);
                    document.addEventListener('visibilitychange', fnVis);
                    if (typeof window !== 'undefined') window.addEventListener('blur', fnBlur);
                    this._limpadorToastEventos = () => {
                        document.removeEventListener('keydown', fnTecla, true);
                        document.removeEventListener('visibilitychange', fnVis);
                        if (typeof window !== 'undefined') window.removeEventListener('blur', fnBlur);
                    };
                }
            }

            this.container.appendChild(shell);
            setTimeout(() => this._notificarAlturaPaiEmbed(), 20);

            if (focusId) {
                const novoFoco = this.container.querySelector('[data-ide-focus-id="' + focusId + '"]');
                if (novoFoco) {
                    novoFoco.focus();
                    if (selIni !== null && typeof novoFoco.setSelectionRange === 'function') {
                        try { novoFoco.setSelectionRange(selIni, selFim); } catch (_) { }
                    }
                }
            }
        }

        // =====================================================================
        // NIVEL 0: SELECAO DE CONTEXTOS (ENTRADA LIMPA DA ABA BETA)
        // =====================================================================
        _renderizarSeletorContextosRaiz() {
            const wrap = dom('div', { padding: '12px' });

            const barra = dom('div', {
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                paddingBottom: '10px',
                marginBottom: '10px',
                borderBottom: '1px solid #1e293b'
            });

            const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            esq.appendChild(dom('span', { fontWeight: '800', fontSize: '13px', color: '#f8fafc' }, '⚡ STUDIO DE AUTOMAÇÃO POR CONTEXTOS'));
            esq.appendChild(this._pill('⚡ Contextos executam em paralelo com sincronização segura', '#1e293b', '#38bdf8'));

            const dir = dom('div', { display: 'flex', gap: '5px', flexWrap: 'wrap' });
            dir.appendChild(this._btnIde('📘 Guia Marca', '#4c1d95', '#e9d5ff', () => this.abrirModalEspecificacaoFormalJg()));
            dir.appendChild(this._btnIde('+ Novo Contexto de Site', '#2563eb', '#ffffff', () => {
                this.rascunhoNovoContexto = { id: 'ctx_' + Date.now().toString(36).slice(-4), nome: '', urlsBase: '//' };
                this.renderizar();
            }));
            const btnExportar = this._btnIde('⬇', '#1e293b', '#cbd5e1', () => this.exportarJson());
            btnExportar.title = 'Exportar Automações (.md)';
            dir.appendChild(btnExportar);
            const btnImportar = this._btnIde('⬆', '#1e293b', '#cbd5e1', () => this.importarJson());
            btnImportar.title = 'Importar Automações (.md ou .json)';
            dir.appendChild(btnImportar);

            barra.appendChild(esq);
            barra.appendChild(dir);
            wrap.appendChild(barra);

            if (this.rascunhoNovoContexto) {
                wrap.appendChild(this._renderizarFormNovoContexto());
            }

            const grade = dom('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '10px' });
            this.listarContextos().forEach((ctx) => {
                const cmds = this.obterComandosContexto(ctx);
                const objs = this.obterObjetosContexto(ctx);
                const eventos = cmds.filter((c) => c.gatilho && c.gatilho !== 'manual');
                const subfluxos = cmds.filter((c) => !c.gatilho || c.gatilho === 'manual');
                const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];

                const card = dom('div', {
                    padding: '12px',
                    background: 'linear-gradient(145deg, #1e293b 0%, #0f172a 100%)',
                    border: '1px solid #334155',
                    borderLeft: '4px solid #3b82f6',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                });
                card.addEventListener('mouseenter', () => { card.style.borderColor = '#60a5fa'; });
                card.addEventListener('mouseleave', () => { card.style.borderColor = '#334155'; card.style.borderLeftColor = '#3b82f6'; });
                card.addEventListener('click', () => this.entrarNoContexto(ctx.id));

                const audCard = (typeof this.obterAuditoriaParserContexto === 'function') ? this.obterAuditoriaParserContexto(ctx, false) : null;
                const qtdErrosCritCard = (audCard && Array.isArray(audCard.erros)) ? audCard.erros.length : 0;
                const ehQuebradoCritico = Boolean(ctx._quebradoCritico === true || qtdErrosCritCard > 0);
                const ctxHabilitado = ctx.habilitado !== false;
                if (ehQuebradoCritico) {
                    card.style.borderColor = '#dc2626';
                    card.style.borderLeftColor = '#ef4444';
                    card.style.background = 'linear-gradient(145deg, #2a1215 0%, #0f172a 100%)';
                } else if (!ctxHabilitado) {
                    card.style.opacity = '0.62';
                    card.style.borderLeftColor = '#64748b';
                }
                const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' });
                topo.appendChild(dom('strong', { fontSize: '13.5px', color: ehQuebradoCritico ? '#fecaca' : '#f8fafc' }, (ehQuebradoCritico ? '⚠️ ' : '🌐 ') + (ctx.nome || ctx.id)));
                const badgesTopo = dom('div', { display: 'flex', alignItems: 'center', gap: '4px' });
                if (ehQuebradoCritico) {
                    const pillBrk = this._pill(`⛔ QUEBRADO (${qtdErrosCritCard || 1})`, '#7f1d1d', '#fecaca');
                    pillBrk.title = ctx._motivoQuebra || `${qtdErrosCritCard} erro(s) crítico(s) impedem execução no Minipopup — clique para abrir no editor e corrigir`;
                    badgesTopo.appendChild(pillBrk);
                }
                if (this.guiaAbertaPorCtx && this.guiaAbertaPorCtx[ctx.id] !== undefined) {
                    badgesTopo.appendChild(this._criarBadgeOnlineOffline(this.guiaAbertaPorCtx[ctx.id] !== false, "", "", ctx));
                }
                badgesTopo.appendChild(this._btnIde(
                    ctxHabilitado ? '✅ Habilitado' : '⛔ Desabilitado',
                    ctxHabilitado ? '#065f46' : '#334155',
                    ctxHabilitado ? '#6ee7b7' : '#cbd5e1',
                    async (ev) => {
                        ev.stopPropagation();
                        const novoEstado = !ctxHabilitado;
                        const idxCu = this.contextosUsuario.findIndex((x) => x && x.id === ctx.id);
                        if (idxCu >= 0) this.contextosUsuario[idxCu].habilitado = novoEstado;
                        else this.contextosUsuario.push({ id: ctx.id, habilitado: novoEstado });
                        await this.persistirTudo('Contexto "' + (ctx.nome || ctx.id) + '" ' + (novoEstado ? 'habilitado (visível no Play).' : 'desabilitado (oculto no Play).'));
                    }
                ));
                badgesTopo.appendChild(this._pill(ctx._origem === 'interno' ? 'INTERNO' : 'USUÁRIO', '#020617', '#38bdf8'));
                topo.appendChild(badgesTopo);
                card.appendChild(topo);

                const urlsWrap = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px' });
                (ctx.urlsBase || []).forEach((u) => {
                    urlsWrap.appendChild(dom('code', {
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: '#020617',
                        border: '1px solid #1e293b',
                        color: '#34d399',
                        fontSize: '11px'
                    }, u));
                });
                card.appendChild(urlsWrap);

                const metricas = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '6px' });
                metricas.appendChild(this._pill(ctx.escopoExecucao === 'guia_mestre' ? '📑 Guia Mestre' : '🌐 Global (Browser)', '#0f172a', '#38bdf8'));
                metricas.appendChild(this._pill(ctx.modoPartida === 'auto_url' ? '⚡ Auto URL' : '✋ Manual (+Filhas)', '#0f172a', '#fbbf24'));
                metricas.appendChild(this._pill('🌐 ' + subtelas.length + ' subtelas', '#0f172a', '#cbd5e1'));
                metricas.appendChild(this._pill('⚡ ' + eventos.length + ' eventos ativos', '#0f172a', '#34d399'));
                metricas.appendChild(this._pill('📜 ' + subfluxos.length + ' subfluxos', '#0f172a', '#c084fc'));
                if (ctx.dataModificacao) metricas.appendChild(this._pill('🕒 ' + ctx.dataModificacao, '#0f172a', '#fde68a'));
                metricas.appendChild(this._pill('🧩 ' + Object.keys(objs).length + ' objetos', '#0f172a', '#60a5fa'));
                card.appendChild(metricas);

                const rod = dom('div', { display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginTop: '2px', gap: '6px', flexWrap: 'wrap' });
                if (ehQuebradoCritico) {
                    const bVerErrCtx = this._btnIde(`💡 Ver Erros (${qtdErrosCritCard || 1})`, '#7f1d1d', '#fecaca', (ev) => {
                        ev.stopPropagation();
                        this.entrarNoContexto(ctx.id);
                        this.filtroCategoriaErros = 'todas';
                        this.navegarPara({ tipo: 'erros_auditoria' });
                    });
                    bVerErrCtx.title = 'Abrir direto na Central de Erros deste contexto para corrigir';
                    rod.appendChild(bVerErrCtx);
                }
                const bAbrirEd = this._btnIde('✏️ Abrir / Editar', '#1d4ed8', '#ffffff', (ev) => {
                    ev.stopPropagation();
                    this.entrarNoContexto(ctx.id);
                });
                bAbrirEd.title = `Abrir "${ctx.nome || ctx.id}" no editor do Studio`;
                rod.appendChild(bAbrirEd);
                const bExpCtx = this._btnIde('⬇ Exportar', '#1e293b', '#cbd5e1', (ev) => { ev.stopPropagation(); this.exportarJson(ctx); });
                bExpCtx.title = `Exportar contexto "${ctx.nome || ctx.id}" (.md / .json com Hash)`;
                rod.appendChild(bExpCtx);
                card.appendChild(rod);

                grade.appendChild(card);
            });

            wrap.appendChild(grade);
            wrap.appendChild(this._renderizarPainelGlobaisPreDefinidas());
            return wrap;
        }

        obterTodasGlobaisPreDefinidas() {
            const lista = this.globaisInternas.map((g) => Object.assign({}, clonar(g), { _origem: 'interno' }));
            this.globaisUsuario.forEach((gu, idx) => {
                if (!gu || !gu.nome) return;
                const i = lista.findIndex((x) => x.nome === gu.nome);
                if (i >= 0) lista[i] = Object.assign({}, lista[i], clonar(gu), { _origem: 'interno', _editado: true, _idxUsuario: idx });
                else lista.push(Object.assign({}, clonar(gu), { _origem: 'usuario', _idxUsuario: idx }));
            });
            const ocultas = new Set(Array.isArray(this.globaisOcultas) ? this.globaisOcultas : []);
            return lista.filter((g) => !ocultas.has(g.nome));
        }

        _contarUsosGlobal(nomeGlobal) {
            const associacoes = [];
            const nmLow = String(nomeGlobal || '').toLowerCase();
            this.listarContextos().forEach((c) => {
                const assocs = Array.isArray(c.variaveisGlobaisAssociadas) ? c.variaveisGlobaisAssociadas : [];
                let achouAssoc = false;
                assocs.forEach((a) => {
                    if (a && String(a.globalNome || '').toLowerCase() === nmLow) {
                        associacoes.push({ ctxId: c.id, ctxNome: c.nome || c.id, apelido: a.apelido || nomeGlobal });
                        achouAssoc = true;
                    }
                });
                if (!achouAssoc) {
                    const usadas = this._coletarGlobaisUsadasPorContexto(c);
                    if (Array.from(usadas).some((u) => String(u).toLowerCase() === nmLow)) {
                        associacoes.push({ ctxId: c.id, ctxNome: c.nome || c.id, apelido: nomeGlobal });
                    }
                }
            });
            return { total: associacoes.length, associacoes };
        }

        _renderizarPainelGlobaisPreDefinidas() {
            const box = dom('div', {
                marginTop: '12px',
                padding: '6px 8px',
                background: '#0b1120',
                border: '1px solid #334155',
                borderLeft: '4px solid #f59e0b',
                borderRadius: '8px'
            });

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' });
            const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            esq.appendChild(dom('strong', { color: '#fde68a', fontSize: '12.5px' }, '🔒 Variáveis Compartilhadas entre Contextos'));
            esq.appendChild(this._pill('Acesso sincronizado entre guias', '#1e293b', '#f59e0b'));
            topo.appendChild(esq);
            const acoesTopo = dom('div', { display: 'flex', gap: '5px', alignItems: 'center' });
            const btnRef = this._btnIde('↻', '#1e293b', '#38bdf8', () => this.atualizarStatusGlobaisVivo(true));
            btnRef.title = 'Atualizar estado ao vivo, bloqueios e datas de mudança';
            acoesTopo.appendChild(btnRef);
            acoesTopo.appendChild(this._btnIde('+ Nova Global', '#b45309', '#ffffff', () => {
                this.rascunhoNovaGlobal = {
                    _modoForm: 'criar',
                    nome: 'g_MinhaGlobal',
                    tipo: 'string',
                    valorPadrao: '',
                    descricao: '',
                    modo: 'barreira_mutex',
                    chaveAcesso: '',
                    maxPermissoes: 1,
                    tempoBloqueioSeg: 15,
                    esperaSeg: -1,
                    retencaoEscritaMs: 0
                };
                this.renderizar();
            }));
            topo.appendChild(acoesTopo);
            box.appendChild(topo);

            if (this.rascunhoNovaGlobal) {
                const r = this.rascunhoNovaGlobal;
                const ehEdicao = r._modoForm === 'editar';
                const fg = dom('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '6px', alignItems: 'end', marginBottom: '8px', padding: '8px', background: '#1e293b', borderRadius: '6px', border: '1px solid #f59e0b' });
                const iNm = this._inputIde('UID Global (ex: $$NomeGlobal)', r.nome);
                if (ehEdicao) iNm.input.readOnly = true;
                const sTp = this._selectIde('Tipo', [{ valor: 'string', rotulo: 'string' }, { valor: 'number', rotulo: 'number' }, { valor: 'boolean', rotulo: 'boolean' }, { valor: 'json', rotulo: 'json (Objeto/Fila)' }], r.tipo || 'string');
                const sMd = this._selectIde('Sincronização', [
                    { valor: 'barreira_mutex', rotulo: 'Acesso exclusivo com fila de espera' }
                ], 'barreira_mutex');
                const iKey = this._inputIde('Chave de Acesso (opc.)', r.chaveAcesso || '');
                iKey.input.placeholder = 'Livre se vazio';
                const iBlq = this._inputIde('Bloqueio Máx / Lease (s)', String(r.tempoBloqueioSeg !== undefined ? r.tempoBloqueioSeg : 15));
                const iLs = this._inputIde('Espera Fila (s, <0 = ∞)', String(r.esperaSeg !== undefined ? r.esperaSeg : -1));
                const iRet = this._inputIde('Retenção Escrita (ms)', String(r.retencaoEscritaMs || 0));
                const iPm = this._inputIde('Permissões (se Semáforo)', String(r.maxPermissoes || 1));
                const iValP = this._inputIde('Valor Inicial', r.valorPadrao !== undefined ? String(r.valorPadrao) : '');
                const iDs = this._inputIde('Descrição', r.descricao || '');
                const bs = dom('div', { display: 'flex', gap: '4px' });
                bs.appendChild(this._btnIde('Salvar', '#059669', '#ffffff', async () => {
                    const nome = iNm.input.value.trim().replace(/\s+/g, '_');
                    if (!nome) return;
                    const espNum = Number(iLs.input.value);
                    const esperaSeg = Number.isFinite(espNum) ? espNum : -1;
                    const bloqSeg = Math.max(1, Number(iBlq.input.value) || 15);
                    const retMs = Math.max(0, Number(iRet.input.value) || 0);
                    const modoSel = 'barreira_mutex';
                    const maxPerm = 1;
                    const objGlobal = {
                        nome,
                        tipo: sTp.select.value,
                        valorPadrao: iValP.input.value,
                        descricao: iDs.input.value.trim(),
                        semaforo: {
                            ativo: true,
                            modo: modoSel,
                            chaveAcesso: iKey.input.value.trim(),
                            maxPermissoes: maxPerm,
                            tempoBloqueioSeg: bloqSeg,
                            esperaSeg,
                            retencaoEscritaMs: retMs,
                            leaseMs: bloqSeg * 1000,
                            timeoutMs: esperaSeg < 0 ? -1 : Math.round(esperaSeg * 1000)
                        }
                    };
                    const idxExistente = this.globaisUsuario.findIndex((x) => x && x.nome === nome);
                    if (idxExistente >= 0) this.globaisUsuario[idxExistente] = objGlobal;
                    else this.globaisUsuario.push(objGlobal);
                    this.rascunhoNovaGlobal = null;
                    await this.persistirTudo('Variável global compartilhada "' + nome + '" salva!');
                }));
                bs.appendChild(this._btnIde('×', '#334155', '#e2e8f0', () => { this.rascunhoNovaGlobal = null; this.renderizar(); }));
                fg.appendChild(iNm.wrap); fg.appendChild(sTp.wrap); fg.appendChild(sMd.wrap); fg.appendChild(iKey.wrap);
                fg.appendChild(iBlq.wrap); fg.appendChild(iLs.wrap); fg.appendChild(iRet.wrap); fg.appendChild(iPm.wrap);
                fg.appendChild(iValP.wrap); fg.appendChild(iDs.wrap); fg.appendChild(bs);
                box.appendChild(fg);
            }

            /* ADR-107 / UX-91 / ROOT-30: Grade padronizada compartilhada para Globais Compartilhadas ($$_UID) */
            const globaisLista = this.obterTodasGlobaisPreDefinidas();
            const lista = dom('div', { width: '100%' });
            if (globaisLista.length === 0) {
                lista.appendChild(dom('div', { padding: '8px', color: '#94a3b8', fontSize: '11px', fontStyle: 'italic' }, 'Nenhuma variável compartilhada cadastrada. Clique em "+ Nova Global" para criar.'));
            } else {
                const linhasGlb = globaisLista.map((g) => {
                    const sem = g.semaforo || { ativo: true, modo: 'rwlock', maxPermissoes: 1, tempoBloqueioSeg: 15, esperaSeg: -1, timeoutMs: -1, leaseMs: 15000 };
                    const modoSem = String(sem.modo || 'rwlock').toLowerCase();
                    const espG = typeof sem.esperaSeg === 'number' ? sem.esperaSeg : -1;
                    const bloqG = typeof sem.tempoBloqueioSeg === 'number' ? sem.tempoBloqueioSeg : Math.max(1, Math.round((sem.leaseMs || 15000) / 1000));
                    const stVivo = (this.statusGlobaisVivo && this.statusGlobaisVivo['global:' + g.nome]) || null;
                    const usos = this._contarUsosGlobal(g.nome);
                    const chHierG = 'glb:' + g.nome;
                    const grpHierG = this._criarParHierarquiaGenerico(chHierG, usos.total, 0, `Associada em ${usos.total} contexto(s)`, 'Escritas globais', { simbEsq: 'L', simbDir: 'E' });
                    const acimaG = this._hierarquiaExpandidaPadrao && this._hierarquiaExpandidaPadrao[chHierG + ':p']
                        ? this._criarPainelRefsHierarquia('pai', 'Contextos', (usos.associacoes || []).map((a) => ({ rotulo: `${a.ctxNome} [${a.apelido}]`, cor: '#c084fc' })))
                        : null;

                    const uidG = '$$_' + String(g.nome || '').replace(/^\${1,2}_?/, '');
                    const lblG = dom('strong', { color: '#fbbf24', fontFamily: 'Consolas, monospace' }, uidG);
                    lblG.title = `${uidG}${g.descricao ? '\n' + g.descricao : ''}`;

                    const txtModo = modoSem === 'rwlock' ? '🔒 RWLock' : (modoSem === 'rwlock_intent' ? '✍️ IntentRW' : (modoSem === 'readonly' ? '👁️ ReadOnly' : (modoSem === 'barreira' ? '🚧 Barreira' : (modoSem === 'semaforo' ? ('🚦 Sem(' + (sem.maxPermissoes || 1) + ')') : '🚦 Mutex'))));
                    const pillCfg = this._pill(txtModo + (sem.chaveAcesso ? ' 🔑' : '') + ' · ' + bloqG + 's/' + (espG < 0 ? '∞' : espG + 's'), '#020617', '#34d399');

                    const valAtualBruto = (stVivo && stVivo.valor !== undefined) ? stVivo.valor : g.valorPadrao;
                    const valAtualStr = (valAtualBruto === undefined || valAtualBruto === null || valAtualBruto === '') ? '(vazio)' : (typeof valAtualBruto === 'object' ? JSON.stringify(valAtualBruto).slice(0, 60) : String(valAtualBruto).slice(0, 60));
                    const elValG = dom('span', { color: '#a7f3d0', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, valAtualStr + (stVivo && stVivo.bloqueada ? ' 🔒' : ''));
                    elValG.title = valAtualStr;

                    const acoesRow = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '3px' });
                    acoesRow.appendChild(this._microBtn('✎', 'Editar controle, chave de acesso e tempos de bloqueio/espera', false, () => {
                        this.rascunhoNovaGlobal = {
                            _modoForm: 'editar', nome: g.nome, tipo: g.tipo || 'string',
                            valorPadrao: g.valorPadrao !== undefined ? String(g.valorPadrao) : '',
                            descricao: g.descricao || '', modo: modoSem, chaveAcesso: sem.chaveAcesso || '',
                            maxPermissoes: sem.maxPermissoes || 1, tempoBloqueioSeg: bloqG, esperaSeg: espG, retencaoEscritaMs: sem.retencaoEscritaMs || 0
                        };
                        this.renderizar();
                    }, '#38bdf8'));
                    if (g._editado && g._origem === 'interno') {
                        acoesRow.appendChild(this._microBtn('↺', 'Restaurar configuração padrão da global interna', false, async () => {
                            this.globaisUsuario.splice(g._idxUsuario, 1);
                            await this.persistirTudo('Configuração padrão de "' + uidG + '" restaurada.');
                        }, '#fbbf24'));
                    }
                    const podeExcluir = usos.total === 0;
                    acoesRow.appendChild(this._microBtn('×', podeExcluir ? 'Excluir variável global (0 usos)' : ('Em uso por ' + usos.total + ' associação(ões)'), !podeExcluir, async () => {
                        if (g._origem === 'usuario' && g._idxUsuario >= 0) {
                            this.globaisUsuario.splice(g._idxUsuario, 1);
                        } else {
                            if (!Array.isArray(this.globaisOcultas)) this.globaisOcultas = [];
                            if (!this.globaisOcultas.includes(g.nome)) this.globaisOcultas.push(g.nome);
                            if (g._editado && g._idxUsuario >= 0) this.globaisUsuario.splice(g._idxUsuario, 1);
                        }
                        try {
                            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                                _comEnviarRuntime({ acao: 'AUTOMATE_GLOBAL_EXCLUIR', chave: 'global:' + g.nome }, () => { void chrome.runtime.lastError; });
                            }
                        } catch (_) { }
                        await this.persistirTudo('Variável global "' + uidG + '" excluída.');
                    }, '#fca5a5'));

                    return {
                        chave: g.nome,
                        bg: '#1e293b',
                        borda: '#334155',
                        bordaEsq: '#fbbf24',
                        acimaEl: acimaG,
                        celulas: {
                            hier: grpHierG,
                            uid: lblG,
                            tipo: dom('span', { color: '#94a3b8', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, g.tipo || 'string'),
                            semaforo: pillCfg,
                            valor: elValG,
                            descricao: g.descricao || '',
                            acoes: acoesRow
                        }
                    };
                });
                lista.appendChild(this._renderizarGradeEntidadesPadronizada({
                    itens: linhasGlb,
                    mostrarCabecalho: true,
                    colunas: [
                        { id: 'hier', titulo: 'L / E', largura: '96px', obrigatoria: true },
                        { id: 'uid', titulo: 'UID $$_', minCh: 14, maxCh: 30, obrigatoria: true },
                        { id: 'tipo', titulo: 'Tipo', largura: '60px', obrigatoria: true },
                        { id: 'semaforo', titulo: 'Semáforo / Lease', minCh: 18, maxCh: 28, obrigatoria: true },
                        { id: 'valor', titulo: 'Valor Atual', minCh: 10, maxCh: 24 },
                        { id: 'descricao', titulo: 'Descrição', prioridadeBaixa: true, minPx: 90, peso: 1.2 },
                        { id: 'acoes', titulo: 'Ações', largura: 'auto', obrigatoria: true }
                    ]
                }));
            }
            box.appendChild(lista);
            return box;
        }
        _renderizarFormNovoContexto() {
            const r = this.rascunhoNovoContexto;
            const box = dom('div', { padding: '10px', marginBottom: '10px', background: '#1e293b', border: '1px solid #3b82f6', borderRadius: '6px' });
            box.appendChild(dom('div', { fontWeight: '700', color: '#93c5fd', marginBottom: '6px' }, '✨ Criar Novo Contexto Fechado de Site'));
            const g = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1.5fr 2fr auto', gap: '6px', alignItems: 'end' });
            const iId = this._inputIde('UID (único)', r.id);
            const iNome = this._inputIde('Descrição', r.nome);
            const iUrls = this._inputIde('URLs Base separadas por vírgula (sem https:// usa // para http/https)', r.urlsBase);
            const botoes = dom('div', { display: 'flex', gap: '4px' });
            botoes.appendChild(this._btnIde('Criar e Abrir', '#059669', '#ffffff', async () => {
                const id = this._sanitizarUid(iId.input.value);
                const nome = iNome.input.value.trim() || id;
                const normUrlDom = (u) => {
                    const s = String(u || '').trim();
                    if (!s || s === '//') return '';
                    if (/^https?:\/\//i.test(s) || s.startsWith('//') || s.startsWith('/')) return s;
                    return '//' + s;
                };
                const urls = iUrls.input.value.split(',').map(normUrlDom).filter(Boolean);
                if (!id || urls.length === 0) {
                    this.avisoTexto = 'Informe UID válido (sem espaços) e ao menos 1 URL Base.';
                    this.avisoTipo = 'erro';
                    this.renderizar();
                    return;
                }
                if (this.listarContextos().some((c) => c && c.id === id)) {
                    this.avisoTexto = 'UID "' + id + '" já existe! Escolha um UID único.';
                    this.avisoTipo = 'erro';
                    this.renderizar();
                    return;
                }
                this.contextosUsuario.push({
                    id, nome, canal: 'beta', origem: 'usuario', isolamento: 'fechado_poo', habilitado: true,
                    permitirExecucoesParalelas: r.permitirExecucoesParalelas === true,
                    sempreAtivo: r.sempreAtivo === true,
                    escopoExecucao: r.escopoExecucao === 'guia_mestre' ? 'guia_mestre' : 'global_browser',
                    modoPartida: r.modoPartida || 'manual_guia',
                    urlsBase: urls,
                    dominiosAutoAtivacao: urls.map((u) => u.replace(/\/+$/, '') + '/*'),
                    estadoInicial: { configuracao: {}, sessao: {} },
                    subtelas: [],
                    comandosInternos: [], repositorioObjetos: {}, matrizes: {}
                });
                this.rascunhoNovoContexto = null;
                await this.persistirTudo('Contexto "' + nome + '" criado.');
                this.entrarNoContexto(id);
            }));
            botoes.appendChild(this._btnIde('Cancelar', '#334155', '#e2e8f0', () => { this.rascunhoNovoContexto = null; this.renderizar(); }));
            g.appendChild(iId.wrap);
            g.appendChild(iNome.wrap);
            g.appendChild(iUrls.wrap);
            g.appendChild(botoes);
            box.appendChild(g);
            return box;
        }

        // =====================================================================
        // BARRA DE TOPO + BARRA DE ABAS ABERTAS DA IDE
        // =====================================================================
        _renderizarBarraTopoIde(ctx) {
            this._aplicarClasseNivelDetalheRaiz();
            const barra = dom('div', {
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '4px 8px',
                padding: '4px 8px',
                background: 'linear-gradient(90deg, #020617 0%, #0b172a 100%)',
                borderBottom: '1px solid #1d4ed8'
            });

            /* === ESQUERDA COMPACTA: Voltar + Breadcrumb + Nome + URLs compactadas === */
            const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', minWidth: '0' });
            const topoHist = this.pilhaHistorico.length > 0 ? this.pilhaHistorico[this.pilhaHistorico.length - 1] : null;
            const bVoltar = this._btnIde(topoHist ? '↩' : '←', '#334155', '#f8fafc', () => this.voltarUmNivel());
            bVoltar.title = topoHist ? ('Voltar: ' + (topoHist._rotuloRetorno || this._descreverVisaoCurta(topoHist)) + ' (Backspace)') : 'Voltar para lista de Contextos';
            bVoltar.style.padding = '2px 7px';
            esq.appendChild(bVoltar);

            const bcRaiz = dom('span', { color: '#60a5fa', cursor: 'pointer', fontFamily: 'Consolas, monospace', fontSize: '11px' }, 'ctx');
            bcRaiz.title = 'Lista de Contextos';
            bcRaiz.addEventListener('click', () => this.sairParaListaContextos());
            esq.appendChild(bcRaiz);
            esq.appendChild(dom('span', { color: '#475569', fontSize: '11px' }, '/'));

            const bcCtx = dom('span', { color: '#f8fafc', cursor: 'pointer', fontWeight: '700', fontSize: '12px' }, '🏛️ ' + (ctx.nome || ctx.id));
            bcCtx.title = `Contexto ${ctx.id} — clique para abrir o Mapa Geral`;
            bcCtx.addEventListener('click', () => this.navegarPara({ tipo: 'raiz_contexto' }));
            esq.appendChild(bcCtx);

            /* URLs Base compactadas no cabeçalho (primeira URL + contador +N com tooltip completo) */
            const urlsBase = Array.isArray(ctx.urlsBase) ? ctx.urlsBase.filter(Boolean) : [];
            if (urlsBase.length > 0) {
                const urlCurta = String(urlsBase[0]).replace(/^https?:\/\//i, '').replace(/\/+$/, '');
                const chipUrl = dom('code', {
                    padding: '1px 6px', borderRadius: '4px', background: '#020617',
                    border: '1px solid #1d4ed8', color: '#60a5fa', fontSize: '10px',
                    maxWidth: '210px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer'
                }, urlCurta + (urlsBase.length > 1 ? ` +${urlsBase.length - 1}` : ''));
                chipUrl.title = 'URLs Base do Contexto (clique para copiar):\n' + urlsBase.join('\n');
                chipUrl.addEventListener('click', async () => {
                    try { await navigator.clipboard.writeText(urlsBase.join('\n')); } catch (_) { }
                    this.avisoTexto = 'URL(s) base copiadas.'; this.avisoTipo = 'ok'; this.renderizar();
                });
                esq.appendChild(chipUrl);
            }

            if (this.visaoAtual.tipo !== 'raiz_contexto') {
                esq.appendChild(dom('span', { color: '#475569', fontSize: '11px' }, '/'));
                esq.appendChild(dom('span', { color: '#94a3b8', fontFamily: 'Consolas, monospace', fontSize: '11px' }, this._descreverVisaoCurta({ tipo: this.visaoAtual.tipo })));
                if (this.visaoAtual.itemId) {
                    esq.appendChild(dom('span', { color: '#475569', fontSize: '11px' }, '/'));
                    esq.appendChild(dom('span', { color: '#fbbf24', fontWeight: '700', fontFamily: 'Consolas, monospace', fontSize: '11px' }, this.visaoAtual.itemId));
                }
            }

            /* === DIREITA UNIFICADA: Ações Críticas + Switches Cíclicos + Online Global === */
            const dir = dom('div', { display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' });

            const rodandoTeste = Boolean(this.testeContinuo && this.testeContinuo.ativo && this.testeContinuo.contextoId === ctx.id);
            const guiaAberta = !(this.guiaAbertaPorCtx && this.guiaAbertaPorCtx[ctx.id] === false);

            /* 0) Indicador de Saúde do Parser Profundo (ADR-032) */
            const audTopo = this.obterAuditoriaParserContexto(ctx, false);
            if (audTopo) {
                const temErrT = audTopo.totalErros > 0;
                const temAvT = audTopo.totalAvisos > 0;
                const rotAud = temErrT ? `⛔ Parser (${audTopo.totalErros})` : (temAvT ? `⚠ Parser (${audTopo.totalAvisos})` : '✓ Parser OK');
                const bgAud = temErrT ? '#991b1b' : (temAvT ? '#92400e' : '#065f46');
                const btnAudTopo = this._btnIde(rotAud, bgAud, '#ffffff', () => {
                    const relAtual = this.executarAuditoriaProfundaContexto(ctx, 'botao_topo');
                    this.abrirModalDiagnosticosCamada1(relAtual || audTopo, 'auditoria_profunda');
                });
                btnAudTopo.title = 'Clique para reauditar profundamente e inspecionar o relatório do Parser';
                dir.appendChild(btnAudTopo);
            }

            const tipoVisAtual = String((this.visaoAtual && this.visaoAtual.tipo) || 'mapa');
            const aplicaNivelDetalhe = ['mapa', 'subtelas', 'comandos', 'objetos', 'variaveis'].includes(tipoVisAtual);
            const aplicaExpandirTudo = ['mapa', 'subtelas', 'comandos', 'objetos', 'eventos', 'variaveis', 'dialogos'].includes(tipoVisAtual);
            const aplicaOrientacao = ['mapa', 'editor_comando'].includes(tipoVisAtual);

            if (guiaAberta || rodandoTeste) {
                const btnTeste = this._btnIde(rodandoTeste ? ('■ ' + this.testeContinuo.segundosRestantes + 's') : '▶ Testar', rodandoTeste ? '#b91c1c' : '#059669', '#ffffff', () => this.alternarTesteContinuoContexto(ctx));
                btnTeste.dataset.ideBtnTesteCont = '1'; btnTeste.className = 'jg-btn-switch-ciclico';
                btnTeste.title = rodandoTeste ? `Parar teste contínuo (ciclo #${this.testeContinuo.ciclos})` : 'Executar teste contínuo ao vivo nas guias abertas (5s)';
                dir.appendChild(btnTeste);
            }
            if (tipoVisAtual !== 'pipeline_compilador') {
                const btnDbgTopo = this._btnIde('🐞 Debug', '#895503', '#fef3c7', () => { if (this._painelPipeline) this._painelPipeline._abaAtiva = 'ir_ast'; this.navegarPara({ tipo: 'pipeline_compilador' }); });
                btnDbgTopo.className = 'jg-btn-switch-ciclico'; btnDbgTopo.title = 'Abrir IR/AST, WIT & Runtime';
                dir.appendChild(btnDbgTopo);
            }
            if (aplicaNivelDetalhe) {
                const mapaNivel = {
                    sintese: { txt: '👁 Síntese', bg: '#1e293b', fg: '#93c5fd', tip: 'Modo Síntese. Clique: Síntese → Analítico → Detalhado' },
                    analitico: { txt: '📊 Analítico', bg: '#1e3a8a', fg: '#bfdbfe', tip: 'Modo Analítico. Clique: Analítico → Detalhado → Síntese' },
                    detalhado: { txt: '🔬 Detalhe', bg: '#4c1d95', fg: '#e9d5ff', tip: 'Modo Detalhado. Clique para retornar a Síntese' }
                };
                const stNiv = mapaNivel[this.nivelDetalheStudio] || mapaNivel.sintese;
                const btnNivel = this._btnIde(stNiv.txt, stNiv.bg, stNiv.fg, () => this._ciclarNivelDetalheStudio(ctx));
                btnNivel.className = 'jg-btn-switch-ciclico'; btnNivel.title = stNiv.tip;
                dir.appendChild(btnNivel);
            }
            if (aplicaExpandirTudo) {
                const btnExpTudo = this._btnIde(this.tudoExpandidoStudio ? '⊟ Colapsar' : '⊞ Expandir', this.tudoExpandidoStudio ? '#334155' : '#0f766e', '#f8fafc', () => this._alternarExpandirColapsarTudoStudio(ctx));
                btnExpTudo.className = 'jg-btn-switch-ciclico';
                btnExpTudo.title = this.tudoExpandidoStudio ? 'Colapsar painéis e relações expandidas' : 'Expandir painéis e relações hierárquicas';
                dir.appendChild(btnExpTudo);
            }
            if (aplicaOrientacao) {
                const ehVert = this.mapaVisualOrientacao === 'vertical';
                const btnOri = this._btnIde(ehVert ? '⇅ Vert' : '⇄ Horiz', ehVert ? '#1d4ed8' : '#334155', '#f8fafc', () => {
                    this.mapaVisualOrientacao = ehVert ? 'horizontal' : 'vertical';
                    if (this.autoAprendizadoUi) this.autoAprendizadoUi.salvarPreferenciaLayout({ orientacao: this.mapaVisualOrientacao });
                    this.renderizar();
                });
                btnOri.className = 'jg-btn-switch-ciclico'; btnOri.title = ehVert ? 'Alternar para Horizontal' : 'Alternar para Vertical';
                dir.appendChild(btnOri);
            }

            /* 5) Botão ONLINE / OFFLINE UNIFICADO (funciona para TODOS os módulos abaixo) */
            const badgeOnGlobal = this._criarBadgeOnlineOffline(
                guiaAberta,
                'Online (Unificado) — clique para sincronizar e testar ao vivo TODOS os módulos abaixo (Telas, Objetos, Variáveis e Comandos)',
                'Offline (Unificado) — clique para verificar guias abertas e conectar todos os módulos',
                ctx
            );
            badgeOnGlobal.id = 'jusgov-studio-online-unificado';
            dir.appendChild(badgeOnGlobal);

            /* 6) Switch Cíclico Ativo <-> Inativo do contexto */
            const ctxHabAtual = ctx.habilitado !== false;
            const btnAtivo = this._btnIde(ctxHabAtual ? '● Ativo' : '○ Off', ctxHabAtual ? '#064e3b' : '#1e293b', ctxHabAtual ? '#6ee7b7' : '#94a3b8', async () => {
                const novoHab = !ctxHabAtual;
                ctx.habilitado = novoHab;
                const idxU = Array.isArray(this.contextosUsuario) ? this.contextosUsuario.findIndex((x) => x && x.id === ctx.id) : -1;
                if (idxU >= 0) this.contextosUsuario[idxU].habilitado = novoHab;
                await this.persistirTudo(`Contexto "${ctx.id}" ${novoHab ? 'ativado' : 'desabilitado'}.`);
            });
            btnAtivo.className = 'jg-btn-switch-ciclico';
            btnAtivo.title = ctxHabAtual ? 'Contexto ativo — clique para desabilitar' : 'Contexto desabilitado — clique para ativar';
            dir.appendChild(btnAtivo);

            /* 7) Switch de Soberania do Autoaprendizado UI (Auto -> Fixo -> Reset) */
            const modoUi = this.autoAprendizadoUi ? this.autoAprendizadoUi.obterModoControle() : 'auto';
            const rotUi = modoUi === 'fixado' ? '📌 Fixo' : '🧠 Auto';
            const btnUiLearn = this._btnIde(rotUi, modoUi === 'fixado' ? '#78350f' : '#1e293b', modoUi === 'fixado' ? '#fde68a' : '#c4b5fd', (ev) => {
                if (!this.autoAprendizadoUi) return;
                if (ev && ev.shiftKey) {
                    this._resetarVisualizacaoPadraoStudio(true, 'Todo o aprendizado foi limpo e a visualização voltou ao padrão.');
                    return;
                }
                const novoFixo = modoUi !== 'fixado';
                this.autoAprendizadoUi.definirFixadoManual(novoFixo);
                this.avisoTexto = novoFixo ? 'Layout fixado manualmente (preservado ao voltar para a tela principal).' : 'Modo Auto ativo (coleta silenciosa + restaura padrão ao voltar à tela principal).';
                this.avisoTipo = 'ok';
                this.renderizar();
            });
            /* ADR-062: Botão direito limpa todo o aprendizado e restaura visualização padrão */
            btnUiLearn.addEventListener('contextmenu', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                this._resetarVisualizacaoPadraoStudio(true, 'Todo o aprendizado foi limpo e a visualização voltou ao padrão.');
            });
            btnUiLearn.className = 'jg-btn-switch-ciclico';
            btnUiLearn.title = (modoUi === 'fixado'
                ? 'Layout fixado manualmente — clique para reativar Autoaprendizado'
                : 'Autoaprendizado ativo — clique para Fixar (em modo Auto, voltar pelo título no topo também restaura o padrão)') + '\nBotão Direito (ou Shift+Clique): Limpar todo o aprendizado e restaurar visualização padrão.';
            dir.appendChild(btnUiLearn);

            /* 8) Botão compacto de Configurações */
            const btnCfg = this._microBtn('⚙️', 'Abrir Configurações do Contexto', false, () => this.navegarPara({ tipo: 'configuracoes_ctx' }), '#38bdf8');
            btnCfg.className = 'jg-btn-switch-ciclico';
            dir.appendChild(btnCfg);

            barra.appendChild(esq);
            barra.appendChild(dir);
            return barra;
        }

        _renderizarBarraAbasAbertas(ctx) {
            const faixa = dom('div', {
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                padding: '3px 8px 0 8px',
                background: '#090f1d',
                borderBottom: '1px solid #1e293b',
                overflowX: 'auto'
            });
            faixa.setAttribute('data-jusgov-barra-abas', 'true');

            const descAtual = this._obterDescriptorAbaVisao(this.visaoAtual, ctx);

            // Guia fixa base: Mapa Arquitetural do Contexto
            const ativaHome = descAtual.chave === 'raiz_contexto';
            const tabHome = dom('div', {
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '6px 6px 0 0',
                background: ativaHome ? '#0f172a' : 'transparent',
                border: ativaHome ? '1px solid #334155' : '1px solid transparent',
                borderBottom: 'none',
                color: ativaHome ? '#38bdf8' : '#94a3b8',
                fontWeight: ativaHome ? '700' : '500',
                fontSize: '11px',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
            }, '🗺️ Arquitetura (' + ctx.id + ')');
            tabHome.title = 'Visão geral — Mapa Arquitetural do Contexto';
            tabHome.addEventListener('click', () => this.navegarPara({ tipo: 'raiz_contexto', filtroSubtela: 'TODAS' }));
            faixa.appendChild(tabHome);

            this.abasAbertas.forEach((aba) => {
                if (!aba || aba.chave === 'raiz_contexto') return;
                const ativa = descAtual.chave === aba.chave;
                const ehFixa = Boolean(aba.fixada || aba.sujo);
                const tab = dom('div', {
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 7px 4px 8px',
                    borderRadius: '6px 6px 0 0',
                    background: ativa ? '#0f172a' : '#0b1324',
                    border: ativa
                        ? ('1px ' + (ehFixa ? 'solid #38bdf8' : 'dashed #475569'))
                        : ('1px ' + (ehFixa ? 'solid #1e293b' : 'dashed #1e293b')),
                    borderBottom: 'none',
                    color: aba.sujo ? '#fbbf24' : (ativa ? '#f8fafc' : '#94a3b8'),
                    fontSize: '11px',
                    fontStyle: ehFixa ? 'normal' : 'italic',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    maxWidth: '235px'
                });
                tab.title = aba.sujo
                    ? `${aba.titulo} — Alterações não salvas (fixada automaticamente)`
                    : (ehFixa
                        ? `${aba.titulo} — Guia fixada em paralelo (× para fechar)`
                        : `${aba.titulo} — Guia temporária (clique em 📌 ou dê duplo clique para fixar em paralelo)`);

                tab.addEventListener('click', () => {
                    if (aba.abaVariaveisAtiva) this.abaVariaveisAtiva = aba.abaVariaveisAtiva;
                    if (aba.dialogoSelecionadoId !== undefined) this.dialogoSelecionadoId = aba.dialogoSelecionadoId;
                    this.navegarPara({
                        tipo: aba.tipo,
                        itemId: aba.itemId || null,
                        filtroSubtela: aba.filtroSubtela || 'TODAS',
                        abaVariaveisAtiva: aba.abaVariaveisAtiva,
                        dialogoSelecionadoId: aba.dialogoSelecionadoId
                    });
                });
                tab.addEventListener('contextmenu', (ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    this._abrirMenuContextoStudio(ev, { origem: 'aba', aba, rotulo: aba.titulo || aba.chave });
                });
                tab.addEventListener('dblclick', (ev) => {
                    ev.stopPropagation();
                    if (!aba.fixada) {
                        aba.fixada = true;
                        this.renderizar();
                    }
                });

                const btnPinTab = dom('span', {
                    fontSize: '10px',
                    opacity: ehFixa ? '1' : '0.45',
                    color: aba.sujo ? '#fbbf24' : (ehFixa ? '#38bdf8' : '#94a3b8'),
                    cursor: 'pointer',
                    padding: '0 1px'
                }, '📌');
                btnPinTab.title = ehFixa ? 'Guia fixada (clique para desafixar/fechar)' : 'Fixar esta guia em paralelo';
                btnPinTab.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    if (ehFixa) {
                        this.fecharAba(aba.chave, ev);
                    } else {
                        aba.fixada = true;
                        this.renderizar();
                    }
                });
                tab.appendChild(btnPinTab);

                const icone = aba.icone || (aba.tipo === 'editor_comando' ? '⚡' : (aba.tipo === 'editor_objetos_lote' ? '📦' : '🧩'));
                const rotulo = String(aba.titulo || aba.itemId || aba.tipo);
                const lbl = dom('span', { overflow: 'hidden', textOverflow: 'ellipsis' }, icone + ' ' + rotulo + (aba.sujo ? ' ●' : ''));
                tab.appendChild(lbl);

                const btnX = dom('span', { color: '#64748b', fontWeight: '700', padding: '0 2px', marginLeft: '2px' }, '×');
                btnX.title = 'Fechar guia';
                btnX.addEventListener('mouseenter', () => { btnX.style.color = '#f87171'; });
                btnX.addEventListener('mouseleave', () => { btnX.style.color = '#64748b'; });
                btnX.addEventListener('click', (ev) => this.fecharAba(aba.chave, ev));
                tab.appendChild(btnX);

                faixa.appendChild(tab);
            });

            if (this.abasAbertas.length >= 2) {
                const btnFecharTodas = dom('button', {
                    marginLeft: 'auto', padding: '2px 7px', borderRadius: '4px',
                    border: '1px solid #334155', background: '#0f172a', color: '#94a3b8',
                    fontSize: '10px', cursor: 'pointer', whiteSpace: 'nowrap'
                }, '× Fechar guias');
                btnFecharTodas.type = 'button';
                btnFecharTodas.title = 'Fechar todas as guias internas abertas no Studio';
                btnFecharTodas.addEventListener('click', () => {
                    const sujas = this.abasAbertas.filter((a) => a && (a.sujo || a.suja));
                    if (sujas.length > 0 && typeof window !== 'undefined' && typeof window.confirm === 'function') {
                        if (!window.confirm(`Existem ${sujas.length} guia(s) com alterações não salvas. Deseja fechar todas sem salvar?`)) return;
                    }
                    this.abasAbertas.forEach((a) => { delete this.cacheRascunhosCmd[a.itemId]; delete this.cacheRascunhosObj[a.itemId]; });
                    this.abasAbertas = [];
                    this.visaoAtual = { tipo: 'raiz_contexto', filtroSubtela: 'TODAS', itemId: null };
                    this.renderizar();
                });
                faixa.appendChild(btnFecharTodas);
            }

            return faixa;
        }

        // =====================================================================
        // PAINEL ESQUERDO: ARVORE HIERARQUICA MULTI-NIVEL SEM PERDA DE FOCO
        // =====================================================================
        _renderizarPainelPropriedadesContexto(ctx) {
            const box = dom('div', {
                padding: '8px 12px',
                background: '#0b172a',
                borderBottom: '1px solid #0d9488',
                display: 'grid',
                gridTemplateColumns: '0.9fr 1.1fr 2fr auto',
                gap: '8px',
                alignItems: 'end'
            });
            const iUid = this._inputIde('UID do Contexto', ctx.id || '');
            const iNome = this._inputIde('Descrição', ctx.nome || ctx.id);
            const iUrls = this._inputIde('URLs Base separadas por vírgula (rotas relativas /... herdam todos estes domínios)', (ctx.urlsBase || []).join(', '));
            const acoes = dom('div', { display: 'flex', gap: '5px' });
            acoes.appendChild(this._btnIde('💾 Salvar Propriedades', '#059669', '#ffffff', async () => {
                const antigoId = ctx.id;
                const novoUid = iUid.input.value.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
                if (!novoUid) {
                    this.avisoTexto = 'Informe um UID válido para o contexto.';
                    this.avisoTipo = 'erro';
                    this.renderizar();
                    return;
                }
                if (novoUid !== antigoId && (this.obterContextos().some((x) => x && x.id === novoUid))) {
                    this.avisoTexto = 'Já existe outro contexto com o UID "' + novoUid + '".';
                    this.avisoTipo = 'erro';
                    this.renderizar();
                    return;
                }
                const novoNome = iNome.input.value.trim() || ctx.nome || novoUid;
                const novasUrls = iUrls.input.value.split(',').map((u) => { const s = String(u || '').trim(); if (!s || s === '//') return ''; return (/^https?:\/\//i.test(s) || s.startsWith('//') || s.startsWith('/')) ? s : ('//' + s); }).filter(Boolean);
                if (novasUrls.length === 0) {
                    this.avisoTexto = 'Informe ao menos 1 URL Base válida para o contexto.';
                    this.avisoTipo = 'erro';
                    this.renderizar();
                    return;
                }
                const idxCu = this.contextosUsuario.findIndex((x) => x && x.id === antigoId);
                const patch = {
                    id: novoUid,
                    nome: novoNome,
                    urlsBase: novasUrls,
                    dominiosAutoAtivacao: novasUrls.map((u) => u.replace(/\/+$/, '') + '/*')
                };
                if (idxCu >= 0) Object.assign(this.contextosUsuario[idxCu], patch);
                else this.contextosUsuario.push(patch);
                if (novoUid !== antigoId) {
                    ctx.id = novoUid;
                    if (this.variaveisUsuario && this.variaveisUsuario[antigoId] && !this.variaveisUsuario[novoUid]) {
                        this.variaveisUsuario[novoUid] = this.variaveisUsuario[antigoId];
                        delete this.variaveisUsuario[antigoId];
                    }
                    if (this.contextoSelecionadoId === antigoId) this.contextoSelecionadoId = novoUid;
                }
                this.editandoPropriedadesCtx = false;
                await this.persistirTudo('Propriedades e URLs Base de "' + novoUid + '" atualizadas!');
            }));
            acoes.appendChild(this._btnIde('Fechar', '#334155', '#e2e8f0', () => {
                this.editandoPropriedadesCtx = false;
                this.renderizar();
            }));
            box.appendChild(iUid.wrap);
            box.appendChild(iNome.wrap);
            box.appendChild(iUrls.wrap);
            box.appendChild(acoes);
            return box;
        }

        _renderizarAlcaResizeVertical(corpoEl) {
            const modoAuto = !(Number.isFinite(this.alturaManualPx) && this.alturaManualPx >= 360);
            const alca = dom('div', {
                height: '12px',
                background: '#090f1d',
                borderTop: '1px solid #1e293b',
                borderRadius: '0 0 8px 8px',
                cursor: 'ns-resize',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#64748b',
                fontSize: '10px',
                fontFamily: 'Consolas, monospace',
                userSelect: 'none'
            }, modoAuto ? '═══ ↕ Altura Automática (arraste aqui para ajustar manualmente) ═══' : ('═══ ↕ Altura Manual: ' + Math.round(this.alturaManualPx) + 'px (arraste p/ ajustar · duplo clique = Auto) ═══'));

            alca.addEventListener('mousedown', (ev) => {
                if (ev.button !== 0) return;
                ev.preventDefault();
                const yIni = ev.clientY;
                const hIni = corpoEl.getBoundingClientRect().height;
                const aoMover = (em) => {
                    const novaH = Math.max(360, Math.round(hIni + (em.clientY - yIni)));
                    this.alturaManualPx = novaH;
                    corpoEl.style.minHeight = novaH + 'px';
                    corpoEl.style.height = novaH + 'px';
                    alca.textContent = '═══ ↕ Altura Manual: ' + novaH + 'px (duplo clique = Auto) ═══';
                };
                const aoSoltar = () => {
                    document.removeEventListener('mousemove', aoMover);
                    document.removeEventListener('mouseup', aoSoltar);
                    try {
                        if (Number.isFinite(this.alturaManualPx)) {
                            localStorage.setItem('jusgovAutomateStudioAlturaPx', String(this.alturaManualPx));
                        }
                    } catch (_) { }
                    this.renderizar();
                };
                document.addEventListener('mousemove', aoMover);
                document.addEventListener('mouseup', aoSoltar);
            });
            alca.addEventListener('dblclick', () => {
                this.alturaManualPx = null;
            this.larguraArvoreManualPx = null;
            try {
                const lw = Number(localStorage.getItem('jusgovAutomateStudioLarguraArvorePx'));
                if (Number.isFinite(lw) && lw >= 170 && lw <= 620) this.larguraArvoreManualPx = lw;
            } catch (_) { }
                try { localStorage.removeItem('jusgovAutomateStudioAlturaPx'); } catch (_) { }
                this.renderizar();
            });
            return alca;
        }

        /* =====================================================================
         * ADR-022: Helpers Universais "Duplicar / Criar como Base" para TODOS os Tipos
         * (Janelas/Subtelas, Objetos, Variáveis/Matrizes, Eventos, Comandos e Diálogos)
         * ===================================================================== */
        _abrirEdicaoSubtelaDireta(ctx, st) {
            if (!ctx || !st) return;
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const idxSt = subtelas.findIndex((s) => s && s.id === st.id);
            if (idxSt < 0) return;
            this.subtelasAmpliado = true;
            this.rascunhoNovaSubtela = null;
            this.rascunhoEdicaoSubtela = {
                idx: idxSt,
                nome: st.nome || st.id,
                tipoContainer: st.tipoContainer || 'janela',
                seletorFrame: st.seletorFrame || '',
                paiSubtelaId: st.paiSubtelaId || '',
                rotas: (Array.isArray(st.rotas) ? st.rotas : []).join(' | '),
                titulos: (Array.isArray(st.titulos) ? st.titulos : []).join(' | '),
                variavelRetornoTitulo: st.variavelRetornoTitulo || ''
            };
            this.navegarPara({ tipo: 'subtelas', filtroSubtela: st.id, itemId: st.id });
        }

        _duplicarSubtelaComoBase(ctx, st) {
            if (!ctx || !st) return;
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const ids = new Set(subtelas.map((x) => x && x.id).filter(Boolean));
            const novoNome = this._gerarSufixoUnico(st.nome || st.id || 'NovaTela', ids);
            this.rascunhoEdicaoSubtela = null;
            this.rascunhoNovaSubtela = {
                nome: novoNome,
                tipoContainer: st.tipoContainer || 'janela',
                seletorFrame: st.seletorFrame || '',
                paiSubtelaId: st.paiSubtelaId || '',
                rotas: (Array.isArray(st.rotas) ? st.rotas : []).join(' | '),
                titulos: (Array.isArray(st.titulos) ? st.titulos : []).join(' | '),
                variavelRetornoTitulo: st.variavelRetornoTitulo || ''
            };
            this.avisoTexto = 'Nova janela pré-preenchida com base em "#' + (st.nome || st.id) + '". Ajuste e clique em Adicionar.';
            this.avisoTipo = 'ok';
            this.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS' });
        }

        _duplicarObjetoComoBase(ctx, idObj) {
            if (!ctx || !idObj) return;
            const objs = this.obterObjetosContexto(ctx);
            const orig = objs && objs[idObj];
            if (!orig) return;
            const idsExist = new Set(Object.keys(objs || {}));
            const novoId = this._gerarSufixoUnico(idObj, idsExist);
            const copia = clonar(orig);
            copia.id = novoId;
            copia._id = novoId;
            copia._novo = true;
            copia._origem = 'usuario';
            copia.contextoId = ctx.id;
            copia.descricao = (orig.descricao || orig.nomeOriginalPad || idObj) + ' (cópia)';
            this.cacheRascunhosObj[novoId] = copia;
            this.abrirItemEmAba('editor_objeto', novoId, '@' + novoId);
            this.avisoTexto = 'Objeto criado com base em "@' + idObj + '" como "@' + novoId + '". Salve com Ctrl+S.';
            this.avisoTipo = 'ok';
        }

        _duplicarEventoComoBase(ctx, ev) {
            if (!ctx || !ev) return;
            const evs = this.obterEventosContexto(ctx);
            const idsExist = new Set(evs.map((e) => e && e.id).filter(Boolean));
            const novoId = this._gerarSufixoUnico(ev.id || ev.nome || 'NovoEvento', idsExist);
            const copia = clonar(ev);
            copia._origId = '';
            copia.id = novoId;
            copia.nome = novoId;
            this.rascunhoEvento = copia;
            this.avisoTexto = 'Novo evento pré-preenchido com base em "%' + (ev.nome || ev.id) + '". Revise e clique em Salvar Evento.';
            this.avisoTipo = 'ok';
            this.navegarPara({ tipo: 'eventos' });
        }

        _duplicarComandoComoBase(ctx, cmd) {
            if (!ctx || !cmd) return;
            const idsCmdsExist = new Set(this.obterComandosContexto(ctx).map((x) => x && x.id).filter(Boolean));
            const novoId = this._gerarSufixoUnico(cmd.id, idsCmdsExist);
            const copia = clonar(cmd);
            delete copia.status;
            copia._novo = true;
            copia._origem = 'usuario';
            copia.id = novoId;
            copia.nome = (cmd.nome || cmd.id) + ' (' + novoId.split('_').pop() + ')';
            copia.ativo = false;
            copia.desabilitado = true;
            this.cacheRascunhosCmd[novoId] = copia;
            this.abrirItemEmAba('editor_comando', novoId, copia.nome);
            this.avisoTexto = 'Função duplicada como "' + novoId + '()" (desabilitada por padrão). Salve com Ctrl+S.';
            this.avisoTipo = 'ok';
        }

        async _duplicarDialogoComoBase(ctx, idDlg) {
            if (!ctx || !idDlg || !ctx.telasDialogo || !ctx.telasDialogo[idDlg]) return;
            const idsExist = new Set(Object.keys(ctx.telasDialogo));
            const novoId = this._gerarSufixoUnico(idDlg, idsExist);
            const copia = clonar(ctx.telasDialogo[idDlg]);
            copia.id = novoId;
            copia.titulo = (copia.titulo || idDlg) + ' (Cópia)';
            ctx.telasDialogo[novoId] = copia;
            this.dialogoSelecionadoId = novoId;
            await this._salvarTelasDialogoContexto(ctx, 'Diálogo "' + novoId + '" criado com base em "' + idDlg + '".');
            this.navegarPara({ tipo: 'dialogos', itemId: novoId });
        }

        async _duplicarMatrizComoBase(ctx, idMatriz) {
            if (!ctx || !idMatriz) return;
            const pac = this._obterPacoteVariaveisContexto(ctx);
            const orig = pac && pac.matrizes && pac.matrizes[idMatriz];
            if (!Array.isArray(orig)) return;
            const idsExist = new Set(Object.keys(pac.matrizes || {}));
            const novoId = this._gerarSufixoUnico(idMatriz, idsExist);
            const slot = this._garantirSlotVariaveisUsuario(ctx.id);
            slot.matrizes[novoId] = clonar(orig);
            this.abaVariaveisAtiva = 'matrizes';
            this.matrizSelecionadaId = novoId;
            await this.persistirTudo('Matriz "' + novoId + '" duplicada com base em "' + idMatriz + '".');
            this.navegarPara({ tipo: 'variaveis', itemId: novoId });
        }

        obterCatalogosEventos() {
            return { janela: CATALOGO_EVENTOS_JANELA, objeto: CATALOGO_EVENTOS_OBJETO };
        }

        _obterModuloArvore() {
            if (!this._moduloArvore && typeof window !== 'undefined' && typeof window.JusGovStudioArvore === 'function') {
                this._moduloArvore = new window.JusGovStudioArvore(this);
            }
            return this._moduloArvore || null;
        }

        _obterModuloPaineis() {
            if (!this._moduloPaineis && typeof window !== 'undefined' && typeof window.JusGovStudioPaineis === 'function') {
                this._moduloPaineis = new window.JusGovStudioPaineis(this);
            }
            return this._moduloPaineis || null;
        }

        _renderizarArvoreLateral(ctx) {
            const modArv = this._obterModuloArvore();
            return modArv ? modArv.renderizarArvoreLateral(ctx) : dom('div', { padding: '8px', color: '#94a3b8' }, 'Árvore indisponível.');
        }

        /* ADR-034: Botão padronizado "Fixar Guia (📌)" no canto superior esquerdo de TODA tela/visão do Studio */
        _injetarBotaoFixarNoCantoSuperiorEsquerdo(alvoEl, ctx) {
            if (!alvoEl || alvoEl.nodeType !== 1) return;
            const desc = this._obterDescriptorAbaVisao(this.visaoAtual, ctx);
            const ehHome = desc.chave === 'raiz_contexto';
            const aba = this.obterAbaVisao(desc.chave);
            const estaFixada = ehHome || Boolean(aba && (aba.fixada || aba.sujo));
            const estaSuja = Boolean(aba && aba.sujo);

            const btnPin = dom('button', {
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '3px',
                padding: '2px 6px',
                borderRadius: '5px',
                border: '1px solid ' + (estaSuja ? '#f59e0b' : (estaFixada ? '#38bdf8' : '#334155')),
                background: estaSuja ? '#78350f' : (estaFixada ? '#1e3a8a' : '#0f172a'),
                color: estaSuja ? '#fef3c7' : (estaFixada ? '#e0f2fe' : '#94a3b8'),
                fontSize: '11px',
                fontWeight: '700',
                cursor: ehHome ? 'default' : 'pointer',
                lineHeight: '1.2',
                flexShrink: '0',
                opacity: estaFixada ? '1' : '0.85'
            }, estaSuja ? '📌●' : '📌');
            btnPin.type = 'button';
            btnPin.setAttribute('data-jusgov-btn-fixar-visao', 'true');
            btnPin.title = ehHome
                ? 'Arquitetura permanece sempre disponível na 1ª guia'
                : (estaSuja
                    ? 'Alterações não salvas — guia fixada automaticamente (clique para fechar/descartar)'
                    : (estaFixada
                        ? 'Guia fixada em paralelo — clique para desafixar e fechar'
                        : 'Fixar esta tela como guia paralela (poderá ser fechada com ×)'));

            if (!ehHome) {
                btnPin.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    this.alternarFixacaoVisao(this.visaoAtual);
                });
            }

            /* Localiza o primeiro <strong> de título na faixa superior esquerda da visão para alinhar perfeitamente ao lado */
            const primeiroFilho = alvoEl.firstElementChild;
            let tituloAlvo = null;
            if (primeiroFilho && !ehHome) {
                const strongCand = primeiroFilho.tagName === 'STRONG' ? primeiroFilho : primeiroFilho.querySelector('strong');
                if (strongCand) {
                    const paiS = strongCand.parentElement;
                    const emTabela = Boolean(strongCand.closest && strongCand.closest('table, tbody, thead'));
                    if (!emTabela && paiS) tituloAlvo = strongCand;
                }
            }

            if (tituloAlvo && tituloAlvo.parentElement) {
                const pai = tituloAlvo.parentElement;
                const jaFlex = pai.style && pai.style.display && pai.style.display.includes('flex');
                const ehSpaceBetween = pai.style && pai.style.justifyContent === 'space-between';
                if (jaFlex && !ehSpaceBetween) {
                    pai.insertBefore(btnPin, tituloAlvo);
                } else {
                    const grp = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: '0' });
                    pai.insertBefore(grp, tituloAlvo);
                    grp.append(btnPin, tituloAlvo);
                }
            } else {
                const faixaTopPin = dom('div', {
                    display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px'
                });
                faixaTopPin.appendChild(btnPin);
                faixaTopPin.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12.5px' }, `${desc.icone} ${desc.titulo}`));
                alvoEl.insertBefore(faixaTopPin, alvoEl.firstChild);
            }
        }

        /* ADR-034: Detecta alterações em campos editáveis de QUALQUER tela e auto-fixa a guia como não salva */
        _vincularAutoFixacaoAoEditar(alvoEl, ctx) {
            if (!alvoEl || alvoEl.nodeType !== 1 || alvoEl.__jusgovAutoFixBound) return;
            alvoEl.__jusgovAutoFixBound = true;
            const ehCampoFiltroOuLeitura = (el) => {
                if (!el || el.nodeType !== 1) return true;
                const tag = String(el.tagName || '').toUpperCase();
                if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return true;
                if (el.readOnly || el.disabled) return true;
                const tp = String(el.type || '').toLowerCase();
                if (tp === 'range' || tp === 'search' || tp === 'file') return true;
                const fid = String((el.dataset && el.dataset.ideFocusId) || '').toLowerCase();
                if (fid.startsWith('busca-') || fid.includes('filtro')) return true;
                const ph = String(el.placeholder || '').toLowerCase();
                if (ph.startsWith('filtrar') || ph.includes('🔍')) return true;
                return false;
            };
            const aoEditar = (ev) => {
                if (this.visaoAtual && (this.visaoAtual.tipo === 'raiz_contexto' || this.visaoAtual.tipo === 'timetravel_traces' || this.visaoAtual.tipo === 'statecharts_signals' || this.visaoAtual.tipo === 'erros_auditoria' || this.visaoAtual.tipo === 'eng_camadas_linguagem' || this.visaoAtual.tipo === 'eng_modulos_sistema')) return;
                if (ehCampoFiltroOuLeitura(ev && ev.target)) return;
                this.marcarVisaoAtualSujaEAutoFixar(ctx, true);
            };
            alvoEl.addEventListener('input', aoEditar, true);
            alvoEl.addEventListener('change', aoEditar, true);
        }

        _renderizarWorkspaceDireito(ctx) {
            const usarAlturaManual = Number.isFinite(this.alturaManualPx) && this.alturaManualPx >= 360;
            const area = dom('div', {
                padding: '10px 12px',
                overflowX: 'auto',
                maxHeight: usarAlturaManual ? '100%' : 'none',
                overflowY: usarAlturaManual ? 'auto' : 'visible'
            });
            const t = this.visaoAtual.tipo;
            try {
                let res = null;
                if (t === 'raiz_contexto') res = this._wsRaizContexto(area, ctx);
                else if (t === 'subtelas') res = this._wsSubtelas(area, ctx);
                else if (t === 'eventos') res = this._wsEventos(area, ctx);
                else if (t === 'comandos') res = this._wsListaComandos(area, ctx, false);
                else if (t === 'objetos') res = this._wsListaObjetos(area, ctx);
                else if (t === 'editor_comando') res = this._wsEditorComandoIde(area, ctx);
                else if (t === 'editor_objeto') res = this._wsEditorObjetoIde(area, ctx);
                else if (t === 'editor_objetos_lote') res = this._wsEditorObjetosLote(area, ctx);
                else {
                    if (this.painelBuscaGlobalAberto) area.appendChild(this._renderizarPainelBuscaGlobal(ctx));
                    if (t === 'dialogos') res = this._wsDialogos(area, ctx);
                    else if (t === 'parametros_iniciais') res = this._wsParametrosIniciais(area, ctx);
                    else if (t === 'statecharts_signals') res = this._wsStatechartsESignals(area, ctx);
                    else if (t === 'erros_auditoria') res = this._wsErrosAuditoria(area, ctx);
                    else if (t === 'timetravel_traces') res = this._wsTimeTravelTraces(area, ctx);
                    else if (t === 'pipeline_compilador') res = this._wsPipelineCompilador(area, ctx);
                else if (t === 'eng_camadas_linguagem') res = this._wsEngenhariaCamadasLinguagem(area, ctx);
                else if (t === 'eng_modulos_sistema') res = this._wsEngenhariaModulosSistema(area, ctx);
                    else if (t === 'configuracoes_ctx') res = this._wsConfiguracoesContexto(area, ctx);
                    else if (t === 'variaveis' || t === 'estado' || t === 'regras') res = this._wsVariaveisEMatrizes(area, ctx);
                    else res = this._wsRaizContexto(area, ctx);
                }
                const alvoEl = (res && res.nodeType === 1) ? res : area;
                this._injetarBotaoFixarNoCantoSuperiorEsquerdo(alvoEl, ctx);
                this._vincularAutoFixacaoAoEditar(alvoEl, ctx);
                return alvoEl;
            } catch (errWs) {
                const bxErr = dom('div', { padding: '12px', background: '#450a0a', border: '1px solid #ef4444', borderRadius: '6px', color: '#fecaca', display: 'flex', flexDirection: 'column', gap: '8px' });
                bxErr.appendChild(dom('strong', null, '⚠ Erro ao renderizar esta seção (' + t + '): ' + (errWs && errWs.message ? errWs.message : String(errWs))));
                bxErr.appendChild(this._btnIde('↩ Voltar ao Mapa do Contexto', '#1e293b', '#e2e8f0', () => this.navegarPara({ tipo: 'raiz_contexto' })));
                area.appendChild(bxErr);
                return area;
            }
        }

        /* ADR-035: Painel visual completo de Compilador, Autômatos, Bytecode Rígido e Paralelismo Mestre-Escravo */
        _wsPipelineCompilador(area, ctx) {
            if (!this._moduloPipelineStudio && typeof window !== 'undefined' && typeof window.JusGovStudioPipeline === 'function') {
                this._moduloPipelineStudio = new window.JusGovStudioPipeline(this);
            }
            if (this._moduloPipelineStudio && typeof this._moduloPipelineStudio.renderizarPainelPipeline === 'function') {
                area.appendChild(this._moduloPipelineStudio.renderizarPainelPipeline(ctx));
            } else {
                area.appendChild(dom('div', { padding: '10px', color: '#94a3b8' }, 'Módulo visual do Pipeline/Compilador indisponível.'));
            }
            return area;
        }

        /* ARQ-30: Painel visual de Time-Travel Debugging, Traces, Failbacks e Auto-Cura em 1 Clique */
        _wsEngenhariaCamadasLinguagem(area, ctx) {
            const g = typeof globalThis !== 'undefined' ? globalThis : window;
            const diag = (typeof this._agruparProblemasAuditoriaContexto === 'function' && ctx)
                ? this._agruparProblemasAuditoriaContexto(ctx, true)
                : { totalErros: 0, totalAvisos: 0, totalGeral: 0 };

            const wrap = document.createElement('div');
            wrap.style.cssText = 'padding:16px;display:flex;flex-direction:column;gap:12px;color:#e2e8f0;';

            const hdr = document.createElement('div');
            hdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;border-bottom:1px solid #334155;padding-bottom:10px;';
            const tit = document.createElement('h2');
            tit.textContent = '🏗️ Camadas da Linguagem Marca (Status Atual no Código)';
            tit.style.cssText = 'margin:0;font-size:15px;color:#f8fafc;';
            hdr.appendChild(tit);

            const acoes = document.createElement('div');
            acoes.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
            acoes.appendChild(this._btnIde('🔄 Revalidar Camadas', '#0f766e', '#ccfbf1', () => this.renderizarAreaTrabalho()));
            acoes.appendChild(this._btnIde('🧬 Abrir Compilador/IR', '#1d4ed8', '#dbeafe', () => this.navegarPara({ tipo: 'pipeline_compilador' })));
            if (diag.totalGeral > 0) {
                acoes.appendChild(this._btnIde(`💡 Ver Erros (${diag.totalGeral})`, '#991b1b', '#fee2e2', () => this.navegarPara({ tipo: 'erros_auditoria' })));
            }
            hdr.appendChild(acoes);
            wrap.appendChild(hdr);

            const todosProb = Array.isArray(diag.todos) ? diag.todos : [];
            const fmtVeredito = (lista) => {
                const errs = lista.filter((x) => x.severidade !== 'aviso');
                const avis = lista.filter((x) => x.severidade === 'aviso');
                if (errs.length > 0) {
                    const msg1 = String(errs[0].mensagem || errs[0].codigo || 'falha').slice(0, 70);
                    return `❌ Reprovou (${errs.length} erro(s), ${avis.length} aviso(s)) - ${msg1}`;
                }
                if (avis.length > 0) return `⚠️ Passou com avisos (0 erros, ${avis.length} aviso(s))`;
                return '✅ Passou (0 erros, 0 avisos)';
            };
            const probParser = todosProb.filter((x) => ['parser', 'serializador', 'lexico'].includes(String(x.fase || '').toLowerCase()) || String(x.codigo || '').includes('PARSER'));
            const probSem = todosProb.filter((x) => !probParser.includes(x));
            const qtdRot = ctx && Array.isArray(ctx.rotinas) ? ctx.rotinas.length : 0;
            const qtdObj = ctx && Array.isArray(ctx.objetos) ? ctx.objetos.length : 0;
            const qtdGuias = ctx && Array.isArray(ctx.subtelas) ? ctx.subtelas.length : 0;
            const qtdEvt = ctx && Array.isArray(ctx.eventos) ? ctx.eventos.length : 0;
            const qtdVar = ctx && ctx.variaveis ? Object.keys(ctx.variaveis).length : 0;

            const camadas = [
                {
                    id: '0_specs',
                    nivel: '0. Especificação & Definição',
                    status: ` | ${qtdRot} rotina(s), ${qtdObj} @_Objeto(s), ${qtdGuias} #_Guia(s), ${qtdEvt} %_Evento(s), ${qtdVar} $_Var(s)`,
                    ok: true,
                    fn: () => { this.filtroCamadaEng = ''; this.renderizarAreaTrabalho(); }
                },
                {
                    id: '1_parser',
                    nivel: '1. Análise Léxica & Sintática',
                    status: `${g.JusGovAutomateParserMd ? 'Parser ativo' : 'Parser indisponível'} | ${g.JusGovMarcaLexer ? 'Lexer ativo' : 'Lexer sob demanda'} | ; opcional, @_Objeto, #_Guia`,
                    ok: Boolean(g.JusGovAutomateParserMd),
                    fn: () => this.navegarPara({ tipo: 'pipeline_compilador' })
                },
                {
                    id: '2_ir_ast',
                    nivel: '2. Validação Semântica & IR',
                    status: fmtVeredito(probSem),
                    ok: diag.totalErros === 0,
                    fn: () => this.navegarPara({ tipo: diag.totalGeral > 0 ? 'erros_auditoria' : 'pipeline_compilador' })
                },
                {
                    id: '3_wit',
                    nivel: '3. Contratos de Integração',
                    status: `${g.JusGovPonteWitWebIdl ? 'Contratos ativos' : 'Contratos em runtime da página'} | Operações de elementos e guias sincronizadas`,
                    ok: true,
                    fn: () => this.navegarPara({ tipo: 'pipeline_compilador' })
                },
                {
                    id: '4_motor',
                    nivel: '4. Execução de Fluxo',
                    status: `${g.JusGovAutomateMotorFluxo ? 'Motor carregado' : 'Motor em runtime da aba'} | Leitura de estado, espera inteligente e controle de guias`,
                    ok: true,
                    fn: () => this.navegarPara({ tipo: 'timetravel_traces' })
                },
                {
                    id: '5_reativo',
                    nivel: '5. Observação Reativa & Pipes',
                    status: `${g.JusGovObservadorObjetosReativo ? 'Observador ativo' : 'Observador em runtime'} | condicao, css, xpath, tema, loading, disappear, %_Evento + 301 Pipes`,
                    ok: true,
                    fn: () => this.navegarPara({ tipo: 'statecharts_signals' })
                },
                {
                    id: '6_pos_runtime',
                    nivel: '6. Integração & Interface',
                    status: `Studio & Autocomplete ativos | Roteamento de guias e pausa online sincronizada`,
                    ok: true,
                    fn: () => { this.filtroCamadaEng = ''; this.renderizarAreaTrabalho(); }
                }
            ];

            const filtradas = this.filtroCamadaEng ? camadas.filter((c) => c.id === this.filtroCamadaEng) : camadas;
            const tbl = document.createElement('table');
            tbl.style.cssText = 'width:100%;border-collapse:collapse;font-size:12px;background:#0f172a;border:1px solid #334155;border-radius:6px;overflow:hidden;';
            const thead = document.createElement('thead');
            const trH = document.createElement('tr');
            trH.style.cssText = 'background:#1e293b;text-align:left;border-bottom:1px solid #334155;';
            ['Nível / Camada', 'Status Atual', 'Ação Permitida'].forEach((col) => {
                const th = document.createElement('th');
                th.textContent = col;
                th.style.cssText = 'padding:8px 10px;color:#94a3b8;font-weight:600;';
                trH.appendChild(th);
            });
            thead.appendChild(trH);
            tbl.appendChild(thead);

            const tbody = document.createElement('tbody');
            filtradas.forEach((c) => {
                const tr = document.createElement('tr');
                tr.style.cssText = 'border-bottom:1px solid #1e293b;';
                const td1 = document.createElement('td');
                td1.textContent = c.nivel;
                td1.style.cssText = 'padding:8px 10px;font-weight:600;color:#f8fafc;';
                
                const td3 = document.createElement('td');
                td3.textContent = (c.ok ? '🟢 ' : '🟡 ') + c.status;
                td3.style.cssText = 'padding:8px 10px;color:#e2e8f0;';
                const td4 = document.createElement('td');
                td4.style.cssText = 'padding:8px 10px;';
                td4.appendChild(this._btnIde('Inspecionar', '#334155', '#f8fafc', c.fn));
                tr.appendChild(td1);
                tr.appendChild(td3);
                tr.appendChild(td4);
                tbody.appendChild(tr);
            });
            tbl.appendChild(tbody);
            wrap.appendChild(tbl);

            if (todosProb.length > 0) {
                const titAl = document.createElement('h3');
                titAl.textContent = `⚠️ Mensagens de Erro & Aviso (${todosProb.length})`;
                titAl.style.cssText = 'margin:8px 0 0 0;font-size:13px;color:#fde68a;';
                wrap.appendChild(titAl);

                const tblAl = document.createElement('table');
                tblAl.style.cssText = 'width:100%;border-collapse:collapse;font-size:12px;background:#0f172a;border:1px solid #334155;border-radius:6px;overflow:hidden;';
                const theadAl = document.createElement('thead');
                const trHAl = document.createElement('tr');
                trHAl.style.cssText = 'background:#1e293b;text-align:left;border-bottom:1px solid #334155;';
                ['Módulo / Camada Originária', 'Tipo', 'Alvo / Linha', 'Mensagem / Detalhe'].forEach((c) => {
                    const th = document.createElement('th');
                    th.textContent = c;
                    th.style.cssText = 'padding:6px 10px;color:#94a3b8;font-weight:600;';
                    trHAl.appendChild(th);
                });
                theadAl.appendChild(trHAl);
                tblAl.appendChild(theadAl);
                const tbodyAl = document.createElement('tbody');
                const limparTxtUi = (s) => String(s || '').replace(/[A-Za-z0-9_.-]+\.(?:js|json|html)\b/gi, '[módulo]').trim();
                todosProb.slice(0, 40).forEach((p) => {
                    const tr = document.createElement('tr');
                    tr.style.cssText = 'border-bottom:1px solid #1e293b;';
                    const modOrig = limparTxtUi(p.fase || p.alvoTipo || 'Compilador').toUpperCase();
                    const tipoAl = p.severidade === 'aviso' ? '⚠️ Aviso' : '❌ Erro';
                    const alvoLinha = `${limparTxtUi(p.alvoId || p.rotinaId || '-')}${p.linha ? ' (L' + p.linha + ')' : ''}`;
                    const msgAl = limparTxtUi((p.codigo ? '[' + p.codigo + '] ' : '') + (p.mensagem || 'Problema detectado'));
                    [modOrig, tipoAl, alvoLinha, msgAl].forEach((val, idx) => {
                        const td = document.createElement('td');
                        td.textContent = val;
                        td.style.cssText = idx === 0 ? 'padding:6px 10px;font-weight:600;color:#f8fafc;' : 'padding:6px 10px;color:#cbd5e1;';
                        tr.appendChild(td);
                    });
                    tbodyAl.appendChild(tr);
                });
                tblAl.appendChild(tbodyAl);
                wrap.appendChild(tblAl);
            }

            area.appendChild(wrap);
            return wrap;
        }

        _wsEngenhariaModulosSistema(area, ctx) {
            const g = typeof globalThis !== 'undefined' ? globalThis : window;
            const wrap = document.createElement('div');
            wrap.style.cssText = 'padding:16px;display:flex;flex-direction:column;gap:12px;color:#e2e8f0;';

            const hdr = document.createElement('div');
            hdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;border-bottom:1px solid #334155;padding-bottom:10px;';
            const tit = document.createElement('h2');
            tit.textContent = '🛡️ Módulos do Sistema (Health, Watchdog, Comunicação & Observer)';
            tit.style.cssText = 'margin:0;font-size:15px;color:#f8fafc;';
            hdr.appendChild(tit);

            const diagCtx = (ctx && typeof this._agruparProblemasAuditoriaContexto === 'function') ? this._agruparProblemasAuditoriaContexto(ctx, false) : { todos: [] };
            const alertasMod = [];
            const boxResp = document.createElement('div');
            boxResp.style.cssText = 'font-size:12px;padding:8px 10px;background:#0f172a;border:1px solid #334155;border-radius:6px;color:#cbd5e1;';
            boxResp.textContent = 'Estado online: clique em "Atualizar Online" ou consulte Health / Watchdog diretamente.';

            const consultarIpc = (acao, rotulo) => {
                try {
                    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                        _comEnviarRuntime({ acao }, (resp) => {
                            if (chrome.runtime.lastError) {
                                boxResp.textContent = `${rotulo}: IPC indisponível (${chrome.runtime.lastError.message})`;
                                return;
                            }
                            boxResp.textContent = `${rotulo} (${new Date().toLocaleString('pt-BR')}): ${JSON.stringify(resp || {})}`;
                        });
                    } else {
                        boxResp.textContent = `${rotulo}: runtime Chrome indisponível neste contexto.`;
                    }
                } catch (e) {
                    boxResp.textContent = `${rotulo}: erro ${String((e && e.message) || e)}`;
                }
            };

            const acoes = document.createElement('div');
            acoes.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
            acoes.appendChild(this._btnIde('🔄 Atualizar Online', '#0f766e', '#ccfbf1', () => this.renderizarAreaTrabalho()));
            acoes.appendChild(this._btnIde('🩺 Consultar Health', '#991b1b', '#fee2e2', () => consultarIpc('AUTOMATE_HEALTH_STATUS_PUBLICO', 'Health Central')));
            acoes.appendChild(this._btnIde('🐕 Consultar Watchdog', '#92400e', '#fef3c7', () => consultarIpc('AUTOMATE_WATCHDOG_STATUS_PUBLICO', 'Watchdog Paralelo')));
            hdr.appendChild(acoes);
            wrap.appendChild(hdr);
            wrap.appendChild(boxResp);

            const hSt = (g.JusGovAutomateHealthCentral && typeof g.JusGovAutomateHealthCentral.obterStatusPublicoErros === 'function')
                ? g.JusGovAutomateHealthCentral.obterStatusPublicoErros()
                : null;
            const wSt = (g.JusGovAutomateWatchdogParalelo && typeof g.JusGovAutomateWatchdogParalelo.obterStatusPublicoModulos === 'function')
                ? g.JusGovAutomateWatchdogParalelo.obterStatusPublicoModulos()
                : null;

            const modulos = [
                {
                    id: 'health',
                    nome: '❤️ Health Central',
                    canal: 'Consulta direta em memória e tempo real',
                    status: hSt ? `${hSt.haErros ? '🔴 Com erros' : '🟢 Sem erros'} (${hSt.dataHora || hSt.atualizadoEm || 'agora'})` : (g.JusGovAutomateHealthCentral ? '🟢 Carregado em memória' : '🟡 Sob demanda'),
                    detalhe: hSt ? `Erros ativos: ${hSt.totalErrosAtivos ?? 0} | Histórico: ${hSt.totalHistorico ?? 0}` : 'Use "Consultar Health" para ler estado datado.'
                },
                {
                    id: 'watchdog',
                    nome: '🐕 Watchdog Paralelo & Clássico',
                    canal: 'Consulta direta em memória e tempo real',
                    status: wSt ? `🟢 Ativo (${wSt.dataHora || wSt.atualizadoEm || 'agora'})` : (g.JusGovAutomateWatchdogParalelo || g.JusGovAutomateWatchdog ? '🟢 Carregado em memória' : '🟡 Sob demanda'),
                    detalhe: wSt ? `Módulos monitorados: ${wSt.modulos ? Object.keys(wSt.modulos).length : 0}` : 'Use "Consultar Watchdog" para ler estado datado.'
                },
                {
                    id: 'comunicacao',
                    nome: '📡 Comunicação & IPC',
                    canal: 'Transporte direto em memória com failback seguro',
                    status: g.JusGovBarramentoProtocolo ? '🟢 Barramento ativo' : '🟢 Canal chrome.runtime ativo',
                    detalhe: (g.JusGovComunicacaoUi && typeof g.JusGovComunicacaoUi.obterMetricas === 'function') ? (() => { const cm = g.JusGovComunicacaoUi.obterMetricas(); const trS = (g.JusGovComunicacaoUi && typeof g.JusGovComunicacaoUi.obterStatusTriade === 'function') ? g.JusGovComunicacaoUi.obterStatusTriade() : null; return `Memória: ${cm.totalMemoria} | IPC: ${cm.totalIpc} | Latência: ${cm.latenciaMediaMs}ms | DLQ: ${cm.dlqCount}${trS ? ' | Tríade P2 OK: ' + trS.totalPulsosOciosos : ''}`; })() : 'Ponte unificada entre Studio, SidePanel, Minipopup e Guias.'
                },
                {
                    id: 'observer',
                    nome: '👁️ Barramento Observer',
                    canal: 'MutationObserver + Observador Reativo de Objetos',
                    status: (g.JusGovAutomateBarramentoObserver || g.JusGovObservadorObjetosReativo) ? '🟢 Carregado em memória' : '🟡 Sob demanda na aba alvo',
                    detalhe: 'Suporte a condicao, css, xpath, tema, loading, disappear e disparo de %_Evento.'
                },
                {
                    id: 'monitor',
                    nome: '📊 Monitor Global',
                    canal: 'Telemetria de execução & pausa sincronizada online',
                    status: g.JusGovAutomateMonitorGlobal ? '🟢 Carregado em memória' : '🟡 Via SidePanel / Minipopup',
                    detalhe: 'Sincroniza estado de pausa entre Minipopup, Monitor e Debug.'
                }
            ];

            const filtrados = this.filtroModuloSist ? modulos.filter((m) => m.id === this.filtroModuloSist) : modulos;
            const tbl = document.createElement('table');
            tbl.style.cssText = 'width:100%;border-collapse:collapse;font-size:12px;background:#0f172a;border:1px solid #334155;border-radius:6px;overflow:hidden;';
            const thead = document.createElement('thead');
            const trH = document.createElement('tr');
            trH.style.cssText = 'background:#1e293b;text-align:left;border-bottom:1px solid #334155;';
            ['Módulo', 'Canal / Arquitetura', 'Status Online (Data/Hora)', 'Detalhes / Telemetria'].forEach((col) => {
                const th = document.createElement('th');
                th.textContent = col;
                th.style.cssText = 'padding:8px 10px;color:#94a3b8;font-weight:600;';
                trH.appendChild(th);
            });
            thead.appendChild(trH);
            tbl.appendChild(thead);

            const tbody = document.createElement('tbody');
            filtrados.forEach((m) => {
                const tr = document.createElement('tr');
                tr.style.cssText = 'border-bottom:1px solid #1e293b;';
                [m.nome, m.canal, m.status, m.detalhe].forEach((val, idx) => {
                    const td = document.createElement('td');
                    td.textContent = val;
                    td.style.cssText = idx === 0 ? 'padding:8px 10px;font-weight:600;color:#f8fafc;' : 'padding:8px 10px;color:#cbd5e1;';
                    tr.appendChild(td);
                });
                tbody.appendChild(tr);
            });
            tbl.appendChild(tbody);
            wrap.appendChild(tbl);
                        const secAlMod = document.createElement('div');
            secAlMod.style.cssText = 'display:none;flex-direction:column;gap:6px;margin-top:6px;';
            const titAlMod = document.createElement('h3');
            titAlMod.style.cssText = 'margin:0;font-size:13px;color:#fde68a;';
            secAlMod.appendChild(titAlMod);
            const tblAlMod = document.createElement('table');
            tblAlMod.style.cssText = 'width:100%;border-collapse:collapse;font-size:12px;background:#0f172a;border:1px solid #334155;border-radius:6px;overflow:hidden;';
            const theadAlMod = document.createElement('thead');
            const trHAlMod = document.createElement('tr');
            trHAlMod.style.cssText = 'background:#1e293b;text-align:left;border-bottom:1px solid #334155;';
            ['Módulo / Owner Originário', 'Tipo', 'Data / Local', 'Mensagem Detalhada'].forEach((c) => {
                const th = document.createElement('th');
                th.textContent = c;
                th.style.cssText = 'padding:6px 10px;color:#94a3b8;font-weight:600;';
                trHAlMod.appendChild(th);
            });
            theadAlMod.appendChild(trHAlMod);
            tblAlMod.appendChild(theadAlMod);
            const tbodyAlMod = document.createElement('tbody');
            tblAlMod.appendChild(tbodyAlMod);
            secAlMod.appendChild(tblAlMod);
            wrap.appendChild(secAlMod);

            const renderAlertasMod = () => {
                while (tbodyAlMod.firstChild) tbodyAlMod.removeChild(tbodyAlMod.firstChild);
                if (alertasMod.length === 0) {
                    secAlMod.style.display = 'none';
                    return;
                }
                secAlMod.style.display = 'flex';
                titAlMod.textContent = `⚠️ Mensagens de Erro & Aviso (${alertasMod.length})`;
                alertasMod.slice(0, 40).forEach((al) => {
                    const tr = document.createElement('tr');
                    tr.style.cssText = 'border-bottom:1px solid #1e293b;';
                    [al.modulo, al.tipo, al.local, al.msg].forEach((val, idx) => {
                        const td = document.createElement('td');
                        td.textContent = val;
                        td.style.cssText = idx === 0 ? 'padding:6px 10px;font-weight:600;color:#f8fafc;' : 'padding:6px 10px;color:#cbd5e1;';
                        tr.appendChild(td);
                    });
                    tbodyAlMod.appendChild(tr);
                });
            };

            if (Array.isArray(diagCtx.todos)) {
                diagCtx.todos.forEach((p) => {
                    alertasMod.push({
                        modulo: String(p.fase || p.alvoTipo || 'Compilador').toUpperCase(),
                        tipo: p.severidade === 'aviso' ? '⚠️ Aviso' : '❌ Erro',
                        local: `${p.alvoId || p.rotinaId || '-'}${p.linha ? ' L' + p.linha : ''}`,
                        msg: String(p.mensagem || p.codigo || 'Problema no contexto').replace(/[A-Za-z0-9_.-]+\.(?:js|json|html)\b/gi, '[módulo]')
                    });
                });
            }
            renderAlertasMod();

            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                _comEnviarRuntime({ acao: 'AUTOMATE_HEALTH_STATUS_PUBLICO' }, (rh) => {
                    void chrome.runtime.lastError;
                    const hp = (rh && rh.statusPublico) ? rh.statusPublico : rh;
                    if (hp && Array.isArray(hp.modulosComErro)) {
                        hp.modulosComErro.forEach((m) => {
                            alertasMod.push({
                                modulo: String(m.owner || m.id || 'Health Central'),
                                tipo: '❌ Erro',
                                local: String(m.ultimoErroFmt || 'agora'),
                                msg: String(m.ultimoErroMsg || 'Erro reportado').replace(/[A-Za-z0-9_.-]+\.(?:js|json|html)\b/gi, '[módulo]')
                            });
                        });
                        renderAlertasMod();
                    }
                    _comEnviarRuntime({ acao: 'AUTOMATE_WATCHDOG_STATUS_PUBLICO' }, (rw) => {
                        void chrome.runtime.lastError;
                        const wp = (rw && rw.statusPublico) ? rw.statusPublico : rw;
                        if (wp && Array.isArray(wp.modulos)) {
                            wp.modulos.filter((m) => !m.ativo).forEach((m) => {
                                alertasMod.push({
                                    modulo: String(m.nome || m.id || 'Watchdog'),
                                    tipo: '⚠️ Aviso',
                                    local: String(m.ultimaMudancaFmt || 'agora'),
                                    msg: `Módulo inativo (${m.estado || 'inativo'})`
                                });
                            });
                            renderAlertasMod();
                        }
                    });
                });
            }

            area.appendChild(wrap);
            return wrap;
        }

        _wsTimeTravelTraces(area, ctx) {
            if (!this._moduloTimeTravel && typeof window !== 'undefined' && typeof window.JusGovStudioTimeTravel === 'function') {
                this._moduloTimeTravel = new window.JusGovStudioTimeTravel(this);
            }
            if (this._moduloTimeTravel && typeof this._moduloTimeTravel.renderizarPainelTimeTravel === 'function') {
                area.appendChild(this._moduloTimeTravel.renderizarPainelTimeTravel(ctx));
            } else {
                area.appendChild(dom('div', { padding: '10px', color: '#94a3b8' }, 'Módulo visual de Time-Travel & Traces indisponível.'));
            }
            return area;
        }

        _wsStatechartsESignals(area, ctx) {
            if (this.motorVisual && typeof this.motorVisual.renderizarPainelStatechartsESignals === 'function') {
                area.appendChild(this.motorVisual.renderizarPainelStatechartsESignals(ctx));
            } else {
                area.appendChild(dom('div', { padding: '10px', color: '#94a3b8' }, 'Módulo visual de Statecharts & Signals indisponível.'));
            }
            return area;
        }

        _coletarDialogosChamadosRotinas(ctx) {
            const saida = [];
            const cmds = this.obterComandosContexto(ctx);
            const telas = (ctx && ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
            const acoesDlg = new Set(['DIALOG_FORM', 'DIALOG_SELECT', 'DIALOG_INPUT', 'DIALOG_MESSAGE']);
            const percorrer = (passos, cmd) => {
                if (!Array.isArray(passos)) return;
                passos.forEach((p) => {
                    if (!p || typeof p !== 'object') return;
                    const ac = String(p.acao || '').toUpperCase();
                    if (acoesDlg.has(ac)) {
                        const defTela = (ac === 'DIALOG_FORM' && p.telaId && telas[p.telaId]) ? telas[p.telaId] : null;
                        const varsAlt = [];
                        if (defTela && Array.isArray(defTela.campos)) {
                            defTela.campos.forEach((cp) => { if (cp && cp.variavel) varsAlt.push(cp.variavel); });
                        }
                        if (p.itemDestino) varsAlt.push(p.itemDestino);
                        if (p.variavelDestino) varsAlt.push(p.variavelDestino);
                        if (p.variavel) varsAlt.push(p.variavel);
                        const botoes = defTela && Array.isArray(defTela.botoes)
                            ? defTela.botoes.join(' | ')
                            : (p.botoes || (ac === 'DIALOG_MESSAGE' ? 'OK | Cancel' : 'OK | Cancel'));
                        saida.push({
                            comandoId: cmd.id,
                            comandoNome: cmd.nome || cmd.id,
                            acao: ac,
                            telaId: p.telaId || '',
                            titulo: (defTela && defTela.titulo) || p.titulo || p.telaId || ac,
                            mensagem: p.mensagem || '',
                            variaveisAlteradas: Array.from(new Set(varsAlt)),
                            botaoDestino: p.botaoDestino || '',
                            botoes: String(botoes)
                        });
                    }
                    if (Array.isArray(p.passos)) percorrer(p.passos, cmd);
                    if (Array.isArray(p.passosEntao)) percorrer(p.passosEntao, cmd);
                    if (Array.isArray(p.passosSenao)) percorrer(p.passosSenao, cmd);
                    if (Array.isArray(p.ramos)) p.ramos.forEach((r) => percorrer(Array.isArray(r) ? r : (r && r.passos), cmd));
                    if (Array.isArray(p.casos)) p.casos.forEach((cs) => percorrer(cs && cs.passos, cmd));
                });
            };
            cmds.forEach((c) => percorrer(c.passos, c));
            return saida;
        }

        _wsConfiguracoesContexto(area, ctx) {
            const mp = this._obterModuloPaineis();
            return mp ? mp._wsConfiguracoesContexto(area, ctx) : area;
        }

        async _salvarParametrosIniciaisContexto(ctx, paramsObj, msg = 'Parâmetros de inicialização salvos!') {
            if (!ctx || !ctx.id) return;
            const copia = clonar(paramsObj || {});
            ctx.parametrosInicializacao = copia;
            const idxCu = this.contextosUsuario.findIndex((x) => x && x.id === ctx.id);
            if (idxCu >= 0) {
                this.contextosUsuario[idxCu].parametrosInicializacao = copia;
            } else {
                this.contextosUsuario.push({ id: ctx.id, parametrosInicializacao: copia });
            }
            await this.persistirTudo(msg);
        }

        _wsParametrosIniciais(area, ctx) {
            const mp = this._obterModuloPaineis();
            return mp ? mp._wsParametrosIniciais(area, ctx) : area;
        }

        async _salvarTelasDialogoContexto(ctx, msg = 'Diálogos salvos com sucesso!') {
            if (!ctx || !ctx.id) return;
            const idxCu = this.contextosUsuario.findIndex((x) => x && x.id === ctx.id);
            const copiaTelas = clonar(ctx.telasDialogo || {});
            if (idxCu >= 0) {
                this.contextosUsuario[idxCu].telasDialogo = copiaTelas;
            } else {
                this.contextosUsuario.push({ id: ctx.id, telasDialogo: copiaTelas });
            }
            await this.persistirTudo(msg);
        }

        _wsDialogos(area, ctx) {
            const mp = this._obterModuloPaineis();
            return mp ? mp._wsDialogos(area, ctx) : area;
        }

        _wsRaizContexto(area, ctx) {
            const mp = this._obterModuloPaineis();
            return mp ? mp._wsRaizContexto(area, ctx) : area;
        }

        _extrairSubfluxosChamadosPassos(passos, acc = new Set()) {
            if (!Array.isArray(passos)) return acc;
            passos.forEach((p) => {
                if (!p || typeof p !== 'object') return;
                if (p.acao === 'CALL_SUBFLOW' && (p.subfluxo || p.nome)) {
                    acc.add(String(p.subfluxo || p.nome).replace(/\(\)\s*$/, '').trim());
                }
                if (p.acao === 'DOM_WATCH_OBJECT') {
                    ['onRefresh', 'onAppear', 'onDisappear'].forEach((kCb) => {
                        if (p[kCb] && typeof p[kCb] === 'string' && p[kCb].trim()) {
                            acc.add(p[kCb].trim().replace(/\(\)\s*$/, ''));
                        }
                    });
                }
                ['entao', 'senao', 'passos', 'tentar', 'capturar'].forEach((k) => {
                    if (Array.isArray(p[k])) this._extrairSubfluxosChamadosPassos(p[k], acc);
                });
                if (Array.isArray(p.ramos)) {
                    p.ramos.forEach((r) => this._extrairSubfluxosChamadosPassos(Array.isArray(r) ? r : (r && r.passos), acc));
                }
                if (Array.isArray(p.casos)) {
                    p.casos.forEach((cs) => this._extrairSubfluxosChamadosPassos(cs && cs.passos, acc));
                }
                if (p.fallback && typeof p.fallback === 'object') {
                    if (p.fallback.tipo === 'passo' && p.fallback.passo) this._extrairSubfluxosChamadosPassos([p.fallback.passo], acc);
                    else if (p.fallback.tipo === 'bloco' && Array.isArray(p.fallback.passos)) this._extrairSubfluxosChamadosPassos(p.fallback.passos, acc);
                    else if (p.fallback.tipo === 'cadeia' && Array.isArray(p.fallback.itens)) {
                        p.fallback.itens.forEach((itF) => {
                            if (itF && itF.tipo === 'passo' && itF.passo) this._extrairSubfluxosChamadosPassos([itF.passo], acc);
                            else if (itF && itF.tipo === 'bloco' && Array.isArray(itF.passos)) this._extrairSubfluxosChamadosPassos(itF.passos, acc);
                        });
                    }
                }
            });
            return acc;
        }

        _ehRotinaInterna(cmd) {
            if (!cmd) return false;
            if (cmd.tipoRotina === 'interna') return true;
            if (cmd.tipoRotina === 'primaria') return false;
            const gat = String(cmd.gatilho || 'manual');
            if (gat !== 'manual') return false;
            const idLow = String(cmd.id || '').toLowerCase();
            const nomeLow = String(cmd.nome || '').toLowerCase();
            if (idLow.includes('principal') || nomeLow.startsWith('main')) return false;
            return true;
        }

        async _alternarTipoRotina(ctx, cmd) {
            const novoTipo = this._ehRotinaInterna(cmd) ? 'primaria' : 'interna';
            const copia = clonar(cmd);
            copia.tipoRotina = novoTipo;
            if (cmd._origem === 'interno') {
                this.comandosOverrides[cmd.id] = copia;
            } else if (cmd._idxUsuario >= 0) {
                this.comandosUsuario[cmd._idxUsuario].tipoRotina = novoTipo;
            }
            if (this.cacheRascunhosCmd[cmd.id]) this.cacheRascunhosCmd[cmd.id].tipoRotina = novoTipo;
            await this.persistirTudo('Rotina "' + (cmd.nome || cmd.id) + '" marcada como ' + (novoTipo === 'interna' ? 'Interna / Acessória' : 'Primária') + '.');
        }

        _wsSubtelas(area, ctx) {
            const mp = this._obterModuloPaineis();
            return mp ? mp._wsSubtelas(area, ctx) : area;
        }

        _wsEventos(area, ctx) {
            const mp = this._obterModuloPaineis();
            return mp ? mp._wsEventos(area, ctx) : area;
        }

        _wsListaComandos(area, ctx, apenasEventos) {
            if (!this.rotinasExpandidas) this.rotinasExpandidas = {};
            if (!this.rotinasPaisExpandidas) this.rotinasPaisExpandidas = {};

            const todos = this.obterComandosContexto(ctx).filter((c) => {
                const ehEv = Boolean(c.gatilho && c.gatilho !== 'manual');
                if (apenasEventos && !ehEv) return false;
                if (this.visaoAtual.filtroSubtela === '__contexto__') {
                    const subsCmdSet = new Set((ctx.subtelas || []).map((s) => s.id));
                    const sidC = String((c && c.subtelaId) || '');
                    if (sidC && sidC !== '__contexto__' && subsCmdSet.has(sidC)) return false;
                } else if (this.visaoAtual.filtroSubtela !== 'TODAS' && c.subtelaId !== this.visaoAtual.filtroSubtela) return false;
                return true;
            });

            const todasCtx = this.obterComandosContexto(ctx);
            const eventosCtx = this.obterEventosContexto(ctx);
            const mapaCmdPorChave = new Map();
            todasCtx.forEach((x) => {
                if (x.id) mapaCmdPorChave.set(String(x.id).toLowerCase(), x);
                if (x.nomePad) mapaCmdPorChave.set(String(x.nomePad).toLowerCase(), x);
                if (x.nome) mapaCmdPorChave.set(String(x.nome).toLowerCase(), x);
            });

            /* ADR-033: Mapeamento completo bidirecional — Filhos (para baixo) e Pais/Chamadores (para cima, incluindo Eventos %) */
            const mapaFilhosPorCmdId = new Map();
            const mapaPaisPorCmdId = new Map();
            const registrarPai = (filhoId, entradaPai) => {
                if (!filhoId || !entradaPai || !entradaPai.id) return;
                if (!mapaPaisPorCmdId.has(filhoId)) mapaPaisPorCmdId.set(filhoId, []);
                const arr = mapaPaisPorCmdId.get(filhoId);
                if (!arr.some((x) => x.tipo === entradaPai.tipo && x.id === entradaPai.id)) {
                    arr.push(entradaPai);
                }
            };

            todasCtx.forEach((cPai) => {
                if (!cPai || !cPai.id) return;
                const chamados = Array.from(this._extrairSubfluxosChamadosPassos(cPai.passos));
                mapaFilhosPorCmdId.set(cPai.id, chamados);
                chamados.forEach((subNm) => {
                    const cFilho = mapaCmdPorChave.get(String(subNm || '').toLowerCase());
                    if (cFilho && cFilho.id && cFilho.id !== cPai.id) {
                        registrarPai(cFilho.id, { tipo: 'comando', id: cPai.id, nome: cPai.nome || cPai.id, cmd: cPai });
                    }
                });
            });

            eventosCtx.forEach((ev) => {
                if (!ev || !Array.isArray(ev.comandos)) return;
                ev.comandos.forEach((cRef) => {
                    const cr = String(cRef || '').replace(/\(\)\s*$/, '').trim().toLowerCase();
                    const cFilho = mapaCmdPorChave.get(cr);
                    if (cFilho && cFilho.id) {
                        registrarPai(cFilho.id, { tipo: 'evento', id: ev.id, nome: ev.nome || ev.id, ev });
                    }
                });
            });

            const obterPais = (cmdId) => mapaPaisPorCmdId.get(cmdId) || [];
            const obterFilhos = (cmdId) => mapaFilhosPorCmdId.get(cmdId) || [];

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' });
            const esqTopoCmd = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            esqTopoCmd.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12.5px' },
                (apenasEventos ? '⚡ Eventos Reativos' : '⚡ Comandos & Funções ()') + ' (' + todos.length + ')'));
            if (this.visaoAtual.filtroSubtela && this.visaoAtual.filtroSubtela !== 'TODAS') {
                esqTopoCmd.appendChild(this._btnIde('Filtro: #' + this.visaoAtual.filtroSubtela + ' ✕ Ver Todos', '#1e3a8a', '#bfdbfe', () => this.navegarPara({ tipo: 'comandos', filtroSubtela: 'TODAS' })));
            }
            topo.appendChild(esqTopoCmd);

            const inp = dom('input', { padding: '4px 8px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11.5px', minWidth: '200px' });
            inp.placeholder = 'Filtrar comando ou subfluxo...';
            inp.value = this.buscaLista;
            inp.dataset.ideFocusId = 'busca-lista-cmd';
            inp.addEventListener('input', () => { this.buscaLista = inp.value; this.renderizar(); });

            const dir = dom('div', { display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' });
            if (todos.length >= 8 || String(this.buscaLista || '').trim().length > 0) dir.appendChild(inp);
            const comPais = todos.filter((c) => obterPais(c.id).length > 0);
            const algumPaiAberto = comPais.some((c) => Boolean(this.rotinasPaisExpandidas[c.id]));
            if (comPais.length > 0) {
                dir.appendChild(this._btnIde(algumPaiAberto ? '⊟ Pais' : '⬆ Pais', algumPaiAberto ? '#1d4ed8' : '#1e293b', algumPaiAberto ? '#ffffff' : '#38bdf8', () => {
                    const novoEst = !algumPaiAberto;
                    comPais.forEach((c) => { this.rotinasPaisExpandidas[c.id] = novoEst; });
                    this.renderizar();
                }));
            }
            const comFilhos = todos.filter((c) => obterFilhos(c.id).length > 0 || (Array.isArray(c.passos) && c.passos.length > 0));
            const algumFilhoAberto = comFilhos.some((c) => Boolean(this.rotinasExpandidas[c.id]));
            if (comFilhos.length > 0) {
                dir.appendChild(this._btnIde(algumFilhoAberto ? '⊟ Filhos' : '⬇ Filhos', algumFilhoAberto ? '#6d28d9' : '#1e293b', algumFilhoAberto ? '#ffffff' : '#a78bfa', () => {
                    const novoEst = !algumFilhoAberto;
                    comFilhos.forEach((c) => { this.rotinasExpandidas[c.id] = novoEst; });
                    this.renderizar();
                }));
            }
            dir.appendChild(this._btnIde('+ Novo', '#2563eb', '#ffffff', () => this._iniciarNovoComando(ctx, apenasEventos ? 'ao_selecionar_processo' : 'manual')));
            topo.appendChild(dir);
            area.appendChild(topo);

            const q = this.buscaLista.trim().toLowerCase();
            const filtrados = todos.filter((c) => !q ||
                String(c.id || '').toLowerCase().includes(q) ||
                String(c.nome || '').toLowerCase().includes(q) ||
                String(c.nomePad || '').toLowerCase().includes(q));

            const padraoExpandido = filtrados.length <= 10;
            const primarias = filtrados.filter((c) => !this._ehRotinaInterna(c));
            const internas = filtrados.filter((c) => this._ehRotinaInterna(c));

            /* Helper visual padronizado: 1º botão = Para Cima (⬆ Pais), 2º botão = Para Baixo (⬇ Filhos) */
            const criarParBotoesHierarquia = (cRef, chavePaiState, chaveFilhoState, estaExpPai, estaExpFilho) => {
                const pais = obterPais(cRef.id);
                const filhos = obterFilhos(cRef.id);
                const podeFilhos = filhos.length > 0 || (Array.isArray(cRef.passos) && cRef.passos.length > 0);
                const podePais = pais.length > 0;
                const grpH = dom('div', { display: 'inline-flex', gap: '3px', alignItems: 'center', flexShrink: '0' });

                /* 1º Botão: Hierarquia PARA CIMA (Pais / Quem chama) */
                const txtCima = `${estaExpPai ? '▲' : '⬆'} ${String(pais.length).padStart(2, '0')}`;
                const btnCima = this._microBtn(
                    txtCima,
                    podePais
                        ? (`Hierarquia para cima (Pais): chamada por ${pais.length} item(ns) — clique para ${estaExpPai ? 'recolher' : 'expandir'}`)
                        : 'Nenhum chamador (rotina raiz / sem pais)',
                    !podePais,
                    (ev) => {
                        ev.stopPropagation();
                        this.rotinasPaisExpandidas[chavePaiState] = !estaExpPai;
                        this.renderizar();
                    },
                    podePais ? '#38bdf8' : '#475569'
                );
                Object.assign(btnCima.style, {
                    fontFamily: 'Consolas, monospace', fontSize: '10px', padding: '2px 5px', minWidth: '46px', textAlign: 'center',
                    background: estaExpPai ? '#0c4a6e' : undefined,
                    borderColor: estaExpPai ? '#38bdf8' : (podePais ? '#1e3a5f' : undefined)
                });

                /* 2º Botão: Hierarquia PARA BAIXO (Filhos / Sub-rotinas chamadas) */
                const txtBaixo = `${estaExpFilho ? '▼' : '⬇'} ${String(filhos.length).padStart(2, '0')}`;
                const btnBaixo = this._microBtn(
                    txtBaixo,
                    podeFilhos
                        ? (`Hierarquia para baixo (Filhos): chama ${filhos.length} sub-rotina(s) — clique para ${estaExpFilho ? 'recolher' : 'expandir'}`)
                        : 'Sem sub-rotinas ou nós para expandir',
                    !podeFilhos,
                    (ev) => {
                        ev.stopPropagation();
                        this.rotinasExpandidas[chaveFilhoState] = !estaExpFilho;
                        this.renderizar();
                    },
                    filhos.length > 0 ? '#a78bfa' : '#64748b'
                );
                Object.assign(btnBaixo.style, {
                    fontFamily: 'Consolas, monospace', fontSize: '10px', padding: '2px 5px', minWidth: '46px', textAlign: 'center',
                    background: estaExpFilho ? '#2e1065' : undefined,
                    borderColor: estaExpFilho ? '#a78bfa' : (filhos.length > 0 ? '#3b2466' : undefined)
                });

                grpH.append(btnCima, btnBaixo);
                return grpH;
            };

            /* Árvore PARA CIMA (Pais / Chamadores recursivos + Eventos %) */
            const renderizarArvorePais = (c, nivel, visitados) => {
                const pais = obterPais(c.id);
                const caixaP = dom('div', {
                    marginLeft: (18 + nivel * 14) + 'px', marginBottom: '4px', padding: '5px 8px',
                    background: '#081426', borderLeft: '2px solid #38bdf8', borderRadius: '0 4px 4px 0',
                    display: 'flex', flexDirection: 'column', gap: '3px'
                });
                caixaP.appendChild(dom('div', { fontSize: '10px', color: '#38bdf8', fontWeight: '700' },
                    `⬆ Chamado por / Pais (${String(pais.length).padStart(2, '0')}):`));

                pais.forEach((pItem) => {
                    if (pItem.tipo === 'evento') {
                        const evRow = dom('div', {
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px',
                            padding: '3px 7px', background: '#0c1f33', border: '1px solid #0e7490', borderRadius: '4px',
                            cursor: 'pointer', fontSize: '11px'
                        });
                        evRow.addEventListener('click', (evClick) => {
                            evClick.stopPropagation();
                            if (pItem.ev) this.rascunhoEvento = Object.assign(clonar(pItem.ev), { _origId: pItem.ev.id });
                            this.navegarPara({ tipo: 'eventos', itemId: pItem.id });
                        });
                        evRow.appendChild(dom('span', { color: '#6ee7b7', fontFamily: 'Consolas, monospace' }, `🔔 %${pItem.nome} (Evento)`));
                        evRow.appendChild(this._microBtn('Abrir Evento ➔', 'Editar evento chamador', false, (evClick) => {
                            evClick.stopPropagation();
                            if (pItem.ev) this.rascunhoEvento = Object.assign(clonar(pItem.ev), { _origId: pItem.ev.id });
                            this.navegarPara({ tipo: 'eventos', itemId: pItem.id });
                        }, '#34d399'));
                        caixaP.appendChild(evRow);
                        return;
                    }
                    const paiCmd = pItem.cmd;
                    if (!paiCmd) return;
                    const chUp = `UP::${c.id}::${paiCmd.id}`;
                    const chDn = `UPDN::${c.id}::${paiCmd.id}`;
                    const expUp = Boolean(this.rotinasPaisExpandidas[chUp]);
                    const expDn = Boolean(this.rotinasExpandidas[chDn]);
                    const paiRow = dom('div', {
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px',
                        padding: '3px 7px', background: '#0f1c2e', border: '1px solid #1e3a5f', borderRadius: '4px',
                        cursor: 'pointer', fontSize: '11px'
                    });
                    paiRow.addEventListener('click', (ev) => { ev.stopPropagation(); this.abrirItemEmAba('editor_comando', paiCmd.id, paiCmd.nome || paiCmd.id); });

                    const esqP = dom('div', { display: 'flex', alignItems: 'center', gap: '5px', minWidth: '0' });
                    esqP.appendChild(criarParBotoesHierarquia(paiCmd, chUp, chDn, expUp, expDn));
                    esqP.appendChild(this._microBtn(paiCmd.ativo !== false ? '●' : '○', 'Ativar/Desativar', false, async (ev) => { ev.stopPropagation(); await this.alternarAtivoComandoRapido(ctx, paiCmd); }, paiCmd.ativo !== false ? '#34d399' : '#64748b'));
                    esqP.appendChild(dom('span', { color: '#bae6fd', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, paiCmd.nome || paiCmd.id));
                    paiRow.appendChild(esqP);

                    const dirP = dom('div', { display: 'flex', alignItems: 'center', gap: '6px' });
                    dirP.appendChild(dom('span', { color: '#94a3b8', fontFamily: 'Consolas, monospace', fontSize: '10px' }, this.contarPassosTotais(paiCmd.passos) + ' nós'));
                    dirP.appendChild(this._microBtn('Editar ➔', 'Abrir no Studio', false, (ev) => { ev.stopPropagation(); this.abrirItemEmAba('editor_comando', paiCmd.id, paiCmd.nome || paiCmd.id); }, '#60a5fa'));
                    paiRow.appendChild(dirP);
                    caixaP.appendChild(paiRow);

                    if (expUp && !visitados.has(paiCmd.id) && nivel < 4) {
                        const proxV = new Set(visitados); proxV.add(paiCmd.id);
                        caixaP.appendChild(renderizarArvorePais(paiCmd, nivel + 1, proxV));
                    }
                    if (expDn && !visitados.has(paiCmd.id) && nivel < 3) {
                        const proxV = new Set(visitados); proxV.add(paiCmd.id);
                        caixaP.appendChild(renderizarArvoreSubENos(paiCmd, nivel + 1, proxV));
                    }
                });
                return caixaP;
            };

            /* Árvore PARA BAIXO (Nós, Recursos e Filhos / Sub-rotinas chamadas) */
            const renderizarArvoreSubENos = (c, nivel, visitados) => {
                const caixa = dom('div', { marginLeft: (18 + nivel * 14) + 'px', marginBottom: '5px', padding: '6px 8px', background: '#0b1120', borderLeft: '2px solid #a78bfa', borderRadius: '0 4px 4px 0', display: 'flex', flexDirection: 'column', gap: '4px' });
                const chamados = obterFilhos(c.id);
                const passosLista = Array.isArray(c.passos) ? c.passos : [];

                if (passosLista.length > 0) {
                    const linNos = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
                    linNos.appendChild(dom('span', { fontSize: '10px', color: '#94a3b8', fontWeight: '700' }, 'Nós (' + passosLista.length + '):'));
                    passosLista.slice(0, 14).forEach((p, idxP) => {
                        const ac = String((p && p.acao) || 'STEP').toUpperCase();
                        const meta = this.obterMetaAcao(ac);
                        const resumo = (p && (p.subfluxo || p.objeto || p.variavel || p.substatus || p.texto || '')) ? String(p.subfluxo || p.objeto || p.variavel || p.substatus || p.texto).slice(0, 18) : '';
                        const chipNo = dom('span', { padding: '1px 5px', borderRadius: '3px', background: '#020617', border: '1px solid #334155', color: meta.cor || '#cbd5e1', fontFamily: 'Consolas, monospace', fontSize: '10px', cursor: 'pointer' }, meta.tag + (resumo ? ':' + resumo : ''));
                        chipNo.title = 'Clique para editar o nó #' + (idxP + 1) + ' (' + ac + ') no Studio';
                        chipNo.addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            this.abrirItemEmAba('editor_comando', c.id, c.nome || c.id);
                            this.caminhoLinhaSelecionada = [idxP];
                            this.caminhoLinhaEditando = [idxP];
                            this.renderizar();
                        });
                        linNos.appendChild(chipNo);
                    });
                    if (passosLista.length > 14) linNos.appendChild(dom('span', { fontSize: '10px', color: '#64748b' }, '+' + (passosLista.length - 14) + '...'));
                    caixa.appendChild(linNos);
                }

                try {
                    const varsGlob = new Set(), varsCtx = new Set(), varsLoc = new Set(), objsUsados = new Set(), jansUsadas = new Set();
                    if (c.subtelaId) jansUsadas.add(String(c.subtelaId));
                    const varrerRecursos = (listaP) => {
                        (Array.isArray(listaP) ? listaP : []).forEach((p) => {
                            if (!p || typeof p !== 'object') return;
                            ['objeto', 'objetoVerificar', 'objetoAcao', 'alvo'].forEach((kO) => {
                                if (typeof p[kO] === 'string' && p[kO].trim()) objsUsados.add(p[kO].trim().replace(/^@_?|^obj\./i, ''));
                            });
                            ['variavel', 'variavelDestino', 'variavelFonte'].forEach((kV) => {
                                if (typeof p[kV] === 'string' && p[kV].trim()) {
                                    const vn = p[kV].trim().replace(/^\$/, '');
                                    if (vn.startsWith('global.')) varsGlob.add(vn);
                                    else if (vn.startsWith('_') || vn.startsWith('local.')) varsLoc.add(vn);
                                    else varsCtx.add(vn);
                                }
                            });
                            if (p.padraoUrl || p.janela) jansUsadas.add(String(p.padraoUrl || p.janela));
                            if (Array.isArray(p.entao)) varrerRecursos(p.entao);
                            if (Array.isArray(p.senao)) varrerRecursos(p.senao);
                            if (Array.isArray(p.passos)) varrerRecursos(p.passos);
                        });
                    };
                    varrerRecursos(c.passos);
                    if (varsGlob.size + varsCtx.size + varsLoc.size + objsUsados.size + jansUsadas.size > 0) {
                        const boxRec = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px', fontSize: '9.5px' });
                        const addGrpChip = (rot, setVals, bgC, fgC) => {
                            if (setVals.size === 0) return;
                            const listaV = Array.from(setVals).slice(0, 8);
                            const ch = dom('span', { padding: '1px 5px', borderRadius: '3px', background: bgC, color: fgC, fontFamily: 'Consolas, monospace' }, `${rot}: ${listaV.join(', ')}${setVals.size > 8 ? ' +' + (setVals.size - 8) : ''}`);
                            ch.title = Array.from(setVals).join(', ');
                            boxRec.appendChild(ch);
                        };
                        addGrpChip('🌐 Global', varsGlob, '#1e3a8a', '#bfdbfe');
                        addGrpChip('📦 Ctx', varsCtx, '#064e3b', '#a7f3d0');
                        addGrpChip('🔹 Local', varsLoc, '#334155', '#e2e8f0');
                        addGrpChip('🧩 Obj', objsUsados, '#3b0764', '#e9d5ff');
                        addGrpChip('🪟 Janela', jansUsadas, '#451a03', '#fde68a');
                        caixa.appendChild(boxRec);
                    }
                } catch (_) { }

                if (chamados.length > 0) {
                    caixa.appendChild(dom('div', { fontSize: '10px', color: '#a78bfa', fontWeight: '700', marginTop: '2px' },
                        `⬇ Sub-rotinas chamadas / Filhos (${String(chamados.length).padStart(2, '0')}):`));
                    chamados.forEach((subNome) => {
                        const subCmd = mapaCmdPorChave.get(String(subNome || '').toLowerCase());
                        if (!subCmd) {
                            caixa.appendChild(dom('div', { fontSize: '10.5px', color: '#64748b', fontFamily: 'Consolas, monospace', paddingLeft: '6px' }, '• ' + subNome + ' (nativa/externa)'));
                            return;
                        }
                        const chaveSubPaiExp = `DNUP::${c.id}::${subCmd.id}`;
                        const chaveSubExp = c.id + '::' + subCmd.id;
                        const subPaiAberto = Boolean(this.rotinasPaisExpandidas[chaveSubPaiExp]);
                        const subAberto = Boolean(this.rotinasExpandidas[chaveSubExp]);
                        const subRow = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', padding: '3px 7px', background: '#111827', border: '1px solid #1e293b', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' });
                        subRow.addEventListener('click', (ev) => { ev.stopPropagation(); this.abrirItemEmAba('editor_comando', subCmd.id, subCmd.nome || subCmd.id); });
                        const esqS = dom('div', { display: 'flex', alignItems: 'center', gap: '5px', minWidth: '0' });
                        esqS.appendChild(criarParBotoesHierarquia(subCmd, chaveSubPaiExp, chaveSubExp, subPaiAberto, subAberto));
                        esqS.appendChild(this._microBtn(subCmd.ativo !== false ? '●' : '○', 'Ativar/Desativar', false, async (ev) => { ev.stopPropagation(); await this.alternarAtivoComandoRapido(ctx, subCmd); }, subCmd.ativo !== false ? '#34d399' : '#64748b'));
                        esqS.appendChild(dom('span', { color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, subCmd.nome || subCmd.id));
                        subRow.appendChild(esqS);
                        const dirS = dom('div', { display: 'flex', alignItems: 'center', gap: '6px' });
                        dirS.appendChild(dom('span', { color: '#94a3b8', fontFamily: 'Consolas, monospace', fontSize: '10px' }, this.contarPassosTotais(subCmd.passos) + ' nós'));
                        dirS.appendChild(this._microBtn('Editar ➔', 'Abrir no Studio', false, (ev) => { ev.stopPropagation(); this.abrirItemEmAba('editor_comando', subCmd.id, subCmd.nome || subCmd.id); }, '#60a5fa'));
                        subRow.appendChild(dirS);
                        caixa.appendChild(subRow);
                        if (subPaiAberto && !visitados.has(subCmd.id) && nivel < 3) {
                            const proxVisP = new Set(visitados); proxVisP.add(subCmd.id);
                            caixa.appendChild(renderizarArvorePais(subCmd, nivel + 1, proxVisP));
                        }
                        if (subAberto && !visitados.has(subCmd.id) && nivel < 3) {
                            const proxVis = new Set(visitados); proxVis.add(subCmd.id);
                            caixa.appendChild(renderizarArvoreSubENos(subCmd, nivel + 1, proxVis));
                        }
                    });
                }
                return caixa;
            };

            const audCmdsCtx = (typeof this.obterAuditoriaParserContexto === 'function') ? this.obterAuditoriaParserContexto(ctx, false) : null;
            const renderizarBlocoRotinas = (tituloSecao, corSecao, itens) => {
                if (itens.length === 0) return;
                area.appendChild(dom('div', { marginTop: '8px', marginBottom: '4px', fontSize: '11px', fontWeight: '700', color: corSecao, letterSpacing: '0.2px' }, tituloSecao + ' (' + itens.length + ')'));
                const linhasGrade = itens.map((c) => {
                    const qtdLinhas = this.contarPassosTotais(c.passos);
                    const ehInt = this._ehRotinaInterna(c);
                    const pais = obterPais(c.id);
                    const chamados = obterFilhos(c.id);
                    const podeExpandirFilhos = chamados.length > 0 || (Array.isArray(c.passos) && c.passos.length > 0);
                    const expValFilhos = this.rotinasExpandidas[c.id];
                    const estaExpandidoFilhos = expValFilhos !== undefined ? Boolean(expValFilhos) : (padraoExpandido && !ehInt && chamados.length > 0);
                    const estaExpandidoPais = Boolean(this.rotinasPaisExpandidas[c.id]);
                    const uidCmd = String(c.id || c.nomePad || c.nome || 'rotina').replace(/\(\)\s*$/, '');
                    const descCmd = [c.nome && c.nome !== uidCmd ? c.nome : '', c.descricao || ''].filter(Boolean).join(' — ');
                    const diagCmd = this._obterDiagnosticoItemAuditoria(audCmdsCtx, 'comando', c.id, c.nome);
                    const tipCmd = `${uidCmd}()${descCmd ? '\n' + descCmd : ''}${diagCmd.total > 0 ? '\n' + diagCmd.tooltip : ''}\nTela: ${c.subtelaId ? '#_' + c.subtelaId : '#_Contexto'} · Gatilho: ${c.gatilho || 'manual'} · ${qtdLinhas} nó(s)`;

                    const grpBotoesH = criarParBotoesHierarquia(c, c.id, c.id, estaExpandidoPais, estaExpandidoFilhos);
                    const btnDiag = this._criarBotaoDiagnosticoSimbolo(diagCmd, () => this._abrirPrimeiroDiagnosticoItem(diagCmd, 'comando', c.id, uidCmd + '()'));
                    const btnDot = this._microBtn(c.ativo !== false ? '●' : '○', 'Alternar Ativo/Inativo', false, async (ev) => {
                        ev.stopPropagation();
                        await this.alternarAtivoComandoRapido(ctx, c);
                    }, c.ativo !== false ? '#34d399' : '#64748b');

                    const colUid = dom('div', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
                    colUid.dataset.lenMedida = String((uidCmd + '()' + (c._editado ? ' [EDITADO]' : '')).length);
                    colUid.appendChild(dom('strong', { color: diagCmd.qtdErros > 0 ? '#fca5a5' : (diagCmd.qtdAvisos > 0 ? '#fde68a' : (ehInt ? '#e2e8f0' : '#f8fafc')), fontFamily: 'Consolas, monospace' }, uidCmd + '()'));
                    if (c._editado) colUid.appendChild(dom('span', { color: '#fbbf24', marginLeft: '5px', fontSize: '10px' }, '[EDITADO]'));

                    const btnTipo = this._microBtn(ehInt ? '🔧 Interna ⇄' : '⚡ Primária ⇄', 'Alternar entre Rotina Primária e Rotina Interna/Acessória', false, async (ev) => {
                        ev.stopPropagation();
                        await this._alternarTipoRotina(ctx, c);
                    }, ehInt ? '#94a3b8' : '#34d399');
                    const acRowCmd = dom('div', { display: 'inline-flex', gap: '3px', alignItems: 'center' });
                    acRowCmd.appendChild(this._microBtn('⧉', 'Duplicar / Criar comando usando este como base', false, (ev) => { ev.stopPropagation(); this._duplicarComandoComoBase(ctx, c); }, '#cbd5e1'));
                    acRowCmd.appendChild(this._microBtn('✎', 'Abrir editor avançado do fluxo', false, (ev) => { ev.stopPropagation(); this.abrirItemEmAba('editor_comando', c.id, uidCmd + '()'); }, '#38bdf8'));

                    return {
                        chave: c.id,
                        bg: ehInt ? '#172033' : '#1e293b',
                        borda: ehInt ? '#334155' : '#475569',
                        bordaEsq: ehInt ? '#64748b' : '#34d399',
                        tooltip: tipCmd,
                        diag: diagCmd,
                        onClick: () => this.abrirItemEmAba('editor_comando', c.id, uidCmd + '()'),
                        acimaEl: (estaExpandidoPais && pais.length > 0) ? renderizarArvorePais(c, 0, new Set([c.id])) : null,
                        abaixoEl: (estaExpandidoFilhos && podeExpandirFilhos) ? renderizarArvoreSubENos(c, 0, new Set([c.id])) : null,
                        celulas: {
                            hier: grpBotoesH,
                            diag: btnDiag,
                            status: btnDot,
                            uid: colUid,
                            descricao: descCmd,
                            tela: dom('span', { color: '#94a3b8', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, c.subtelaId ? ('#_' + c.subtelaId) : '#_geral'),
                            gatilho: dom('span', { color: '#38bdf8', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, c.gatilho || 'manual'),
                            nos: dom('span', { color: '#cbd5e1', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, qtdLinhas + ' nós'),
                            tipo: btnTipo,
                            acoes: acRowCmd
                        }
                    };
                });
                area.appendChild(this._renderizarGradeEntidadesPadronizada({
                    itens: linhasGrade,
                    mostrarCabecalho: true,
                    marginBottom: '6px',
                    colunas: [
                        { id: 'hier', titulo: 'Pai / Filho', largura: '96px', obrigatoria: true },
                        { id: 'diag', titulo: '', largura: '22px' },
                        { id: 'status', titulo: '', largura: '24px', obrigatoria: true },
                        { id: 'uid', titulo: 'UID ()', minCh: 14, maxCh: 32, obrigatoria: true },
                        { id: 'descricao', titulo: 'Descrição', prioridadeBaixa: true, minPx: 90, peso: 1.3 },
                        { id: 'tela', titulo: 'Tela #_', minCh: 10, maxCh: 22 },
                        { id: 'gatilho', titulo: 'Gatilho', minCh: 8, maxCh: 22 },
                        { id: 'nos', titulo: 'Nós', largura: '56px', alinhamento: 'right', obrigatoria: true },
                        { id: 'tipo', titulo: 'Tipo', largura: '96px', obrigatoria: true },
                        { id: 'acoes', titulo: 'Ações', largura: 'auto', obrigatoria: true }
                    ]
                }));
            };

            renderizarBlocoRotinas('⚡ Rotinas Primárias (Execução Direta / Eventos)', '#34d399', primarias);
            renderizarBlocoRotinas('🔧 Rotinas Intermediárias / Internas / Acessórias (Sub-rotinas)', '#94a3b8', internas);
            return area;
        }

        _wsListaObjetos(area, ctx) {
            const objs = this.obterObjetosContexto(ctx);
            const refs = this.mapearReferenciasObjetos(ctx);

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' });
            const topoEsqObj = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            topoEsqObj.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12.5px' }, '🧩 Objetos DOM @ (' + Object.keys(objs).length + ')'));
            if (this.visaoAtual.filtroSubtela && this.visaoAtual.filtroSubtela !== 'TODAS') {
                topoEsqObj.appendChild(this._btnIde('Filtro: #' + this.visaoAtual.filtroSubtela + ' ✕ Ver Todos', '#1e3a8a', '#bfdbfe', () => this.navegarPara({ tipo: 'objetos', filtroSubtela: 'TODAS' })));
            }
/* Botão Online unificado no cabeçalho superior do Studio (ADR-017) */
            topo.appendChild(topoEsqObj);

            const inp = dom('input', { padding: '4px 8px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11.5px', minWidth: '220px' });
            inp.placeholder = 'Filtrar por ID, classe CSS ou XPath...';
            inp.value = this.buscaLista;
            inp.dataset.ideFocusId = 'busca-lista-obj';
            inp.addEventListener('input', () => { this.buscaLista = inp.value; this.renderizar(); });

            const dir = dom('div', { display: 'flex', gap: '6px' });
            if (Object.keys(objs).length >= 8 || String(this.buscaLista || '').trim().length > 0) dir.appendChild(inp);
            dir.appendChild(this._btnIde('+ Novo Objeto', '#0369a1', '#ffffff', () => this._iniciarNovoObjeto(ctx)));
            topo.appendChild(dir);
            area.appendChild(topo);

            const q = this.buscaLista.trim().toLowerCase();
            const subtelasCtx = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const opSubsInline = [{ valor: '', rotulo: '🏛️ Contexto' }].concat(subtelasCtx.map((s) => ({ valor: s.id, rotulo: (s.tipoContainer === 'iframe' ? '🪟 ' : '📌 ') + (s.nome || s.id) })));
            const estadoTeste = this.estadoTesteVivo && this.estadoTesteVivo[ctx.id];
            const temTeste = Boolean(estadoTeste && estadoTeste.ts);
            const guiasTeste = (estadoTeste && Array.isArray(estadoTeste.guias)) ? estadoTeste.guias : [];
            const subsAtivasTeste = new Set();
            guiasTeste.forEach((g) => {
                (g.subtelasAtivas || []).forEach((sn) => subsAtivasTeste.add(String(sn)));
                (g.subtelasAtivasIds || []).forEach((sid) => subsAtivasTeste.add(String(sid)));
            });

            const ids = Object.keys(objs).sort().filter((id) => {
                const o = objs[id];
                const subsListaSet = new Set(subtelasCtx.map((s) => s.id));
                const sIdObj = String(o.subtelaId || '');
                if (this.visaoAtual.filtroSubtela === '__contexto__') { if (sIdObj && sIdObj !== '__contexto__' && subsListaSet.has(sIdObj)) return false; }
                else if (this.visaoAtual.filtroSubtela !== 'TODAS' && sIdObj !== this.visaoAtual.filtroSubtela) return false;
                if (!q) return true;
                const sels = this.normalizarSeletores(o);
                return id.toLowerCase().includes(q) ||
                    String(o.nomeOriginalPad || o.descricao || '').toLowerCase().includes(q) ||
                    sels.some((s) => s.expressao.toLowerCase().includes(q));
            });

            const salvarInlineObj = async (idAlvo, oBase, selsBase, patchObj, msgAviso) => {
                const selsLimpos = selsBase.map((s) => ({ tipo: String(s.tipo || 'CSS').toLowerCase(), expressao: String(s.expressao || '').trim(), desabilitado: Boolean(s.desabilitado) })).filter((s) => s.expressao);
                this.objetosUsuario[idAlvo] = Object.assign({}, clonar(oBase), {
                    contextoId: ctx.id,
                    subtelaId: oBase.subtelaId || '',
                    seletor: selsLimpos[0] ? selsLimpos[0].expressao : (oBase.seletor || ''),
                    tipo: selsLimpos[0] ? selsLimpos[0].tipo.toUpperCase() : (oBase.tipo || 'CSS'),
                    seletores: selsLimpos
                }, patchObj);
                delete this.objetosUsuario[idAlvo]._id;
                delete this.objetosUsuario[idAlvo]._origem;
                delete this.objetosUsuario[idAlvo]._editado;
                delete this.cacheRascunhosObj[idAlvo];
                await this.persistirTudo(msgAviso || ('Objeto "' + idAlvo + '" atualizado.'));
            };

            /* ADR-107 / UX-91 / ROOT-30: Grade padronizada compartilhada para Objetos DOM (@_UID) com Pai/Filho (⬆ Usado em / ⬇ Vínculos), ⛔/⚠ e Descrição */
            const audObjsCtx = (typeof this.obterAuditoriaParserContexto === 'function') ? this.obterAuditoriaParserContexto(ctx, false) : null;
            const pacVarsObj = this._obterPacoteVariaveisContexto(ctx);
            const evsCtxObj = this.obterEventosContexto(ctx);
            const linhasObj = ids.map((id) => {
                const o = objs[id];
                const estaDesabObj = Boolean(o.desabilitado || o.desativado);
                const sels = this.normalizarSeletores(o);
                const sel0 = sels[0] || { tipo: 'CSS', expressao: '' };
                const stObj = o.subtelaId ? subtelasCtx.find((s) => s && s.id === o.subtelaId) : null;
                const janelaOk = !temTeste ? null : (!o.subtelaId
                    ? guiasTeste.length > 0
                    : (subsAtivasTeste.has(o.subtelaId) || (stObj && subsAtivasTeste.has(stObj.nome))));
                const histObj = (estadoTeste && estadoTeste.historicoObjs) ? estadoTeste.historicoObjs[id] : null;
                const objOk = (!temTeste || !janelaOk) ? null : Boolean(histObj && histObj.status === 'ok' && histObj.qtd > 0);
                const diagObj = this._obterDiagnosticoItemAuditoria(audObjsCtx, 'objeto', id);

                const idCleanO = String(id).replace(/^@_?/, '').toLowerCase();
                const cmdsUsam = (refs && Array.isArray(refs[id])) ? refs[id] : [];
                const evsUsam = (evsCtxObj || []).filter((e) => e && String(e.objetoId || '').replace(/^@_?/, '').toLowerCase() === idCleanO);
                const vincFilhos = (pacVarsObj && Array.isArray(pacVarsObj.vinculosDom) ? pacVarsObj.vinculosDom : []).filter((v) => v && String(v.objeto || '').replace(/^@_?/, '').toLowerCase() === idCleanO);
                const chHierO = 'obj:' + id;
                const grpHierO = this._criarParHierarquiaGenerico(
                    chHierO,
                    cmdsUsam.length + evsUsam.length,
                    vincFilhos.length,
                    `Usado em ${cmdsUsam.length} comando(s) e ${evsUsam.length} evento(s)`,
                    `${vincFilhos.length} vínculo(s) DOM derivado(s) deste objeto`
                );
                const acimaO = this._hierarquiaExpandidaPadrao && this._hierarquiaExpandidaPadrao[chHierO + ':p']
                    ? this._criarPainelRefsHierarquia('pai', 'Usado em', [].concat(
                        cmdsUsam.map((cid) => ({ rotulo: '⚡ ' + String(cid).replace(/\(\)\s*$/, '') + '()', cor: '#93c5fd', onClick: () => this.abrirItemEmAba('editor_comando', cid, cid + '()') })),
                        evsUsam.map((ev) => ({ rotulo: '🔔 %_' + String(ev.id || ev.nome).replace(/^%_?/, ''), cor: '#6ee7b7', onClick: () => this.navegarPara({ tipo: 'eventos', itemId: ev.id }) }))
                    )) : null;
                const abaixoO = this._hierarquiaExpandidaPadrao && this._hierarquiaExpandidaPadrao[chHierO + ':f']
                    ? this._criarPainelRefsHierarquia('filho', 'Vínculos DOM', vincFilhos.map((v) => ({
                        rotulo: '🎯 $_' + String(v.variavel || '').replace(/^\$_?/, '') + ' (' + (v.propriedade || 'Text') + ')',
                        cor: '#22d3ee',
                        onClick: () => this.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'vinculos' })
                    }))) : null;

                const selSub = document.createElement('select');
                Object.assign(selSub.style, {
                    padding: '2px 4px', borderRadius: '4px', background: '#020617',
                    color: janelaOk === true ? '#6ee7b7' : (janelaOk === false ? '#fca5a5' : '#cbd5e1'),
                    border: '1px solid ' + (janelaOk === true ? '#10b981' : (janelaOk === false ? '#ef4444' : '#334155')),
                    fontSize: '10.5px', fontFamily: 'Consolas, monospace', width: '100%'
                });
                selSub.title = janelaOk === true ? 'Janela/Subtela aberta (Online)' : (janelaOk === false ? 'Janela/Subtela não aberta (Offline)' : 'Janela / Subtela do objeto');
                opSubsInline.forEach((op) => {
                    const elO = dom('option', null, op.rotulo);
                    elO.value = op.valor;
                    if (op.valor === String(o.subtelaId || '')) elO.selected = true;
                    selSub.appendChild(elO);
                });
                selSub.addEventListener('change', async (ev) => {
                    ev.stopPropagation();
                    await salvarInlineObj(id, o, sels, { subtelaId: selSub.value }, 'Janela do objeto "@_' + id + '" atualizada.');
                });

                const lblUid = dom('strong', {
                    color: estaDesabObj ? '#94a3b8' : (objOk === true ? '#6ee7b7' : (objOk === false ? '#fca5a5' : (o._editado ? '#fbbf24' : '#38bdf8'))),
                    textDecoration: estaDesabObj ? 'line-through' : 'none',
                    fontFamily: 'Consolas, monospace', cursor: 'pointer'
                }, '@_' + String(id).replace(/^@_?/, ''));
                lblUid.title = `@_${id}${o.descricao ? '\n' + o.descricao : ''}${objOk === true ? '\nEncontrado na guia (' + (histObj.qtd || 1) + 'x)' : (objOk === false ? '\nNão encontrado na guia' : '')}`;
                lblUid.addEventListener('click', () => this.abrirItemEmAba('editor_objeto', id, '@_' + id));

                const selTp = document.createElement('select');
                Object.assign(selTp.style, { padding: '2px 3px', borderRadius: '4px', background: '#020617', color: '#f8fafc', border: '1px solid #334155', fontSize: '10.5px', fontFamily: 'Consolas, monospace', width: '100%' });
                ['CSS', 'XPATH', 'TEXTO'].forEach((t) => { const elO = dom('option', null, t); elO.value = t; if (t === String(sel0.tipo || 'CSS').toUpperCase()) elO.selected = true; selTp.appendChild(elO); });
                selTp.addEventListener('change', async (ev) => {
                    ev.stopPropagation();
                    const novaLista = sels.length > 0 ? sels.map((s, idx) => idx === 0 ? Object.assign({}, s, { tipo: selTp.value }) : s) : [{ tipo: selTp.value, expressao: '' }];
                    await salvarInlineObj(id, o, novaLista, { tipo: selTp.value }, 'Tipo do seletor de "@_' + id + '" atualizado.');
                });

                const inpSel = document.createElement('input');
                inpSel.type = 'text'; inpSel.value = sel0.expressao || ''; inpSel.placeholder = 'Seletor CSS / XPath...';
                Object.assign(inpSel.style, {
                    padding: '2px 6px', borderRadius: '4px', background: '#020617',
                    color: objOk === true ? '#6ee7b7' : (objOk === false ? '#fca5a5' : '#e2e8f0'),
                    border: '1px solid ' + (objOk === true ? '#10b981' : (objOk === false ? '#ef4444' : '#334155')),
                    fontSize: '11px', fontFamily: 'Consolas, monospace', width: '100%', boxSizing: 'border-box'
                });
                inpSel.title = sels.map((s) => '[' + s.tipo + '] ' + s.expressao).join('\n');
                const IntSelInl = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                inpSel.addEventListener('input', () => {
                    if (!IntSelInl) return;
                    const rS = IntSelInl.validarSeletorPorTipo(inpSel.value, selTp.value);
                    inpSel.style.borderColor = rS.ok ? '#334155' : '#ef4444';
                    if (!rS.ok) inpSel.title = '⚠ ' + rS.erros[0];
                });
                inpSel.addEventListener('change', async (ev) => {
                    ev.stopPropagation();
                    const novoExp = inpSel.value.trim();
                    if (IntSelInl) {
                        const rS = IntSelInl.validarSeletorPorTipo(novoExp, selTp.value);
                        if (!rS.ok) {
                            this.notificarCentral('erro', `Seletor bloqueado em "@_${id}": ${rS.erros[0]}`, { origem: 'objeto_inline', codigo: 'CONTRATO_SELETOR' }); return;
                        }
                    }
                    const novaLista = sels.length > 0 ? sels.map((s, idx) => idx === 0 ? Object.assign({}, s, { expressao: novoExp }) : s) : [{ tipo: selTp.value, expressao: novoExp }];
                    await salvarInlineObj(id, o, novaLista, { seletor: novoExp }, 'Seletor de "@_' + id + '" atualizado.');
                });

                const selCard = document.createElement('select');
                Object.assign(selCard.style, { padding: '2px 2px', borderRadius: '4px', background: '#020617', color: '#cbd5e1', border: '1px solid #334155', fontSize: '10px', fontFamily: 'Consolas, monospace', width: '100%' });
                [{ v: 'unico', r: '1:1' }, { v: 'multiplo', r: '1:N' }].forEach((cOp) => { const elO = dom('option', null, cOp.r); elO.value = cOp.v; if ((o.cardinalidade || 'unico') === cOp.v) elO.selected = true; selCard.appendChild(elO); });
                selCard.title = 'Cardinalidade (1:1 Único ou 1:N Múltiplo)';
                selCard.addEventListener('change', async (ev) => {
                    ev.stopPropagation();
                    await salvarInlineObj(id, o, sels, { cardinalidade: selCard.value }, 'Cardinalidade de "@_' + id + '" atualizada.');
                });

                const inpDesc = document.createElement('input');
                inpDesc.type = 'text'; inpDesc.value = o.descricao || ''; inpDesc.placeholder = 'Descrição...';
                inpDesc.title = o.descricao || 'Descrição / comentário do objeto';
                Object.assign(inpDesc.style, { padding: '2px 6px', borderRadius: '4px', background: '#020617', color: '#cbd5e1', border: '1px solid #334155', fontSize: '10.5px', width: '100%', boxSizing: 'border-box' });
                inpDesc.addEventListener('change', async (ev) => {
                    ev.stopPropagation();
                    await salvarInlineObj(id, o, sels, { descricao: inpDesc.value.trim() }, 'Descrição de "@_' + id + '" atualizada.');
                });

                const btnDotO = this._microBtn(estaDesabObj ? '○' : '●', estaDesabObj ? 'Desabilitado — clique para reativar objeto' : 'Ativo — clique para desabilitar objeto', false, async (ev) => {
                    ev.stopPropagation();
                    const novoDesab = !estaDesabObj;
                    await salvarInlineObj(id, o, sels, { desabilitado: novoDesab }, 'Objeto "@_' + id + '" ' + (novoDesab ? 'desabilitado.' : 'reativado.'));
                }, estaDesabObj ? '#64748b' : '#34d399');

                const acsObj = dom('div', { display: 'inline-flex', gap: '3px', alignItems: 'center' });
                acsObj.appendChild(this._microBtn('⧉', 'Duplicar objeto usando este como base', false, (ev) => { ev.stopPropagation(); this._duplicarObjetoComoBase(ctx, id); }, '#cbd5e1'));
                acsObj.appendChild(this._microBtn('✎', 'Abrir editor avançado do objeto', false, (ev) => { ev.stopPropagation(); this.abrirItemEmAba('editor_objeto', id, '@_' + id); }, '#38bdf8'));

                return {
                    chave: id,
                    bg: '#1e293b',
                    borda: '#334155',
                    bordaEsq: objOk === true ? '#10b981' : (objOk === false ? '#ef4444' : '#38bdf8'),
                    opacidade: estaDesabObj ? '0.52' : '1',
                    diag: diagObj,
                    acimaEl: acimaO,
                    abaixoEl: abaixoO,
                    celulas: {
                        hier: grpHierO,
                        diag: this._criarBotaoDiagnosticoSimbolo(diagObj, () => this._abrirPrimeiroDiagnosticoItem(diagObj, 'objeto', id, '@_' + id)),
                        status: btnDotO,
                        uid: lblUid,
                        tela: selSub,
                        tipo: selTp,
                        seletor: inpSel,
                        card: selCard,
                        descricao: inpDesc,
                        acoes: acsObj
                    }
                };
            });
            area.appendChild(this._renderizarGradeEntidadesPadronizada({
                itens: linhasObj,
                mostrarCabecalho: true,
                colunas: [
                    { id: 'hier', titulo: 'Pai / Filho', largura: '96px', obrigatoria: true },
                    { id: 'diag', titulo: '', largura: '22px' },
                    { id: 'status', titulo: '', largura: '24px', obrigatoria: true },
                    { id: 'uid', titulo: 'UID @_', minCh: 14, maxCh: 30, obrigatoria: true },
                    { id: 'tela', titulo: 'Tela #_', largura: '142px', obrigatoria: true },
                    { id: 'tipo', titulo: 'Tipo', largura: '66px', obrigatoria: true },
                    { id: 'seletor', titulo: 'Seletor', flex: true, minPx: 180, peso: 1.5, obrigatoria: true },
                    { id: 'card', titulo: 'Card.', largura: '52px', obrigatoria: true },
                    { id: 'descricao', titulo: 'Descrição', prioridadeBaixa: true, minPx: 95, peso: 0.9, obrigatoria: true },
                    { id: 'acoes', titulo: 'Ações', largura: 'auto', obrigatoria: true }
                ]
            }));
            return area;
        }

        // =====================================================================
        // NIVEL 2: STUDIO DE COMANDOS (4 MODOS: LINHAS | FLUXO | SPLIT | JSON)
        // =====================================================================
        _iniciarNovoComando(ctx, gatilhoPadrao) {
            const filtroStAt = (this.visaoAtual && this.visaoAtual.filtroSubtela && this.visaoAtual.filtroSubtela !== 'TODAS' && this.visaoAtual.filtroSubtela !== '__contexto__') ? this.visaoAtual.filtroSubtela : '';
            const sub = filtroStAt || '';
            const nomeJan = this._obterNomeJanelaSubtela(ctx, sub);
            const sufixoC = Date.now().toString(36).slice(-4);
            const novoId = this._sugerirNomeComPai('Cmd_', '', nomeJan || 'Contexto', '') + '_' + sufixoC;
            const stObjC = sub ? (ctx.subtelas || []).find((s) => s && s.id === sub) : null;
            const rotas = (stObjC && Array.isArray(stObjC.rotas) && stObjC.rotas.length > 0) ? stObjC.rotas : (ctx.urlsBase || ['*']);
            this.cacheRascunhosCmd[novoId] = {
                _novo: true,
                _origem: 'usuario',
                contextoId: ctx.id,
                subtelaId: sub,
                id: novoId,
                nome: 'Novo Comando',
                descricao: '',
                ativo: true,
                gatilho: gatilhoPadrao || 'manual',
                tipoRotina: 'procedimento',
                parametrosEntrada: '',
                retornoSaida: '',
                urlsAlvo: clonar(rotas),
                limites: { delayMs: 350, timeoutMs: 10000, maxIteracoes: 20 },
                passos: [{ acao: 'SET_STATUS', substatus: 'Executando...' }]
            };
            this.abrirItemEmAba('editor_comando', novoId, 'Novo Comando');
        }

        async _salvarComandoAtual(ctx) {
            const cmd = this.cacheRascunhosCmd[this.visaoAtual.itemId];
            if (!cmd) return;
            if (!cmd.nome || !String(cmd.nome).trim()) {
                this.avisoTexto = 'Informe o nome / descrição curta do comando antes de salvar.';
                this.avisoTipo = 'erro';
                this.renderizar();
                return;
            }
            const subEfetiva = String(cmd.subtelaId || '');
            const stObjS = subEfetiva ? (ctx.subtelas || []).find((s) => s && s.id === subEfetiva) : null;
            const rotasDer = (stObjS && Array.isArray(stObjS.rotas) && stObjS.rotas.length > 0)
                ? clonar(stObjS.rotas)
                : (Array.isArray(cmd.urlsAlvo) && cmd.urlsAlvo.length > 0 ? cmd.urlsAlvo : clonar(ctx.urlsBase || ['*']));
            const setObjs = new Set();
            this.coletarObjsPassos(cmd.passos, setObjs);
            const limpo = {
                contextoId: ctx.id,
                subtelaId: subEfetiva,
                id: cmd.id,
                nomePad: cmd.nomePad,
                nome: cmd.nome,
                descricao: cmd.descricao || '',
                ativo: cmd.ativo !== false,
                gatilho: cmd.gatilho || 'manual',
                tipoRotina: cmd.tipoRotina || 'procedimento',
                parametrosEntrada: String(cmd.parametrosEntrada || '').trim(),
                retornoSaida: String(cmd.retornoSaida || '').trim(),
                contrato: String(cmd.contrato || '').trim(),
                execucaoParalela: cmd.execucaoParalela === true,
                quandoTarefa: cmd.quandoTarefa || '',
                quandoMovimento: cmd.quandoMovimento || '',
                quandoObjetoExiste: cmd.quandoObjetoExiste || '',
                quandoObjetoAusente: cmd.quandoObjetoAusente || '',
                quandoTextoPagina: cmd.quandoTextoPagina || '',
                quandoNaoTextoPagina: cmd.quandoNaoTextoPagina || '',
                quandoTituloPagina: cmd.quandoTituloPagina || '',
                quandoObjetoNumero: cmd.quandoObjetoNumero || '',
                quandoFrame: cmd.quandoFrame || '',
                quandoObjetoEvento: cmd.quandoObjetoEvento || '',
                executarUmaVezPor: cmd.executarUmaVezPor || '',
                urlsAlvo: rotasDer,
                limites: cmd.limites || { delayMs: 350, timeoutMs: 10000, maxIteracoes: 20 },
                objetosUsados: Array.from(setObjs),
                passos: cmd.passos
            };
            /* ADR-115: Portão de Contrato Universal + Sintaxe ao SALVAR comando */
            const IntCmdS = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
            if (IntCmdS && typeof IntCmdS.auditarComando === 'function') {
                const rCmdS = IntCmdS.auditarComando(limpo);
                if (!rCmdS.ok) {
                    this.notificarCentral('erro', `Salvamento de "${cmd.nome}" bloqueado pelo Contrato (${rCmdS.erros.length} erro(s)): [${rCmdS.erros[0].local}.${rCmdS.erros[0].campo}] ${rCmdS.erros[0].mensagem}`, { origem: 'salvar_comando', codigo: 'CONTRATO_SALVAR_CMD' }); return;
                }
            }
            if (cmd._origem === 'interno') {
                this.comandosOverrides[cmd.id] = limpo;
            } else if (cmd._novo) {
                cmd._novo = false;
                cmd._idxUsuario = this.comandosUsuario.length;
                this.comandosUsuario.push(limpo);
            } else {
                this.comandosUsuario[cmd._idxUsuario] = limpo;
            }
            const aba = this.abasAbertas.find((a) => a.chave === 'editor_comando:' + cmd.id);
            if (aba) { aba.sujo = false; aba.titulo = cmd.nome; }
            await this.persistirTudo('Algoritmo "' + cmd.nome + '" salvo no BD (Ctrl+S) e ativo no motor!');
        }

        _wsEditorComandoIde(area, ctx) {
            const idAtual = this.visaoAtual.itemId;
            if (!this.cacheRascunhosCmd[idAtual]) {
                const existente = this.obterComandosContexto(ctx).find((c) => c.id === idAtual);
                if (!existente) {
                    area.appendChild(dom('div', { color: '#fca5a5' }, 'Comando não encontrado.'));
                    return area;
                }
                this.cacheRascunhosCmd[idAtual] = clonar(existente);
                if (!Array.isArray(this.cacheRascunhosCmd[idAtual].passos)) this.cacheRascunhosCmd[idAtual].passos = [];
            }

            const cmd = this.cacheRascunhosCmd[idAtual];
            const objsCtx = this.obterObjetosContexto(ctx);

            // Cabecalho compacto de propriedades do Comando
            const metaBox = dom('div', {
                padding: '8px 10px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '6px',
                marginBottom: '8px'
            });

            const g1 = dom('div', { display: 'grid', gridTemplateColumns: '1.5fr 1.1fr 1.2fr auto', gap: '6px', alignItems: 'end', marginBottom: '6px' });
            const fId = this._inputIde('UID', cmd.id || '');
            fId.input.disabled = !cmd._novo;
            if (cmd._novo) fId.input.addEventListener('input', () => { cmd.id = this._aplicarPrefixoUid(fId.input.value, 'Cmd_'); this.marcarComandoSujo(); });

            const opsEscopoCmd = [{ valor: '', rotulo: '🏛️ Contexto (Nível Raiz / Multi-Tela)' }].concat(
                (ctx.subtelas || []).map((s) => ({ valor: s.id, rotulo: (s.tipoContainer === 'iframe' ? '🪟 ' : '📍 ') + (s.nome || s.id) }))
            );
            const fSub = this._selectIde('Escopo / Tela', opsEscopoCmd, String(cmd.subtelaId || ''));
            fSub.select.addEventListener('change', () => {
                cmd.subtelaId = fSub.select.value;
                const st = cmd.subtelaId ? (ctx.subtelas || []).find((x) => x.id === cmd.subtelaId) : null;
                if (st && Array.isArray(st.rotas)) cmd.urlsAlvo = clonar(st.rotas);
                else if (!cmd.subtelaId) cmd.urlsAlvo = clonar(ctx.urlsBase || ['*']);
                this.marcarComandoSujo();
                this.renderizar();
            });

            const fTipoRot = this._selectIde('Tipo de Rotina', [
                { valor: 'procedimento', rotulo: '⚙️ Procedimento (sem retorno)' },
                { valor: 'funcao', rotulo: 'ƒx Função (retorna valor)' }
            ], cmd.tipoRotina === 'funcao' ? 'funcao' : 'procedimento');
            fTipoRot.select.addEventListener('change', () => {
                cmd.tipoRotina = fTipoRot.select.value;
                this.marcarComandoSujo();
                this.renderizar();
            });

            const chkWrap = dom('label', { display: 'flex', alignItems: 'center', gap: '5px', paddingBottom: '4px', cursor: 'pointer', color: '#34d399', fontWeight: '700' });
            const chkAtivo = document.createElement('input');
            chkAtivo.type = 'checkbox';
            chkAtivo.checked = cmd.ativo !== false;
            chkAtivo.addEventListener('change', () => {
                cmd.ativo = chkAtivo.checked;
                this.marcarComandoSujo();
                if (!cmd.ativo) {
                    const chams = this._listarChamadoresDaRotina(ctx, cmd);
                    if (chams.length > 0) {
                        this.avisoTexto = 'Atenção: "' + cmd.id + '" é chamada por [' + chams.join(', ') + ']. Desabilitada, registrará aviso no console e continuará sem erro/abort.';
                        this.avisoTipo = 'alerta';
                        this.renderizar();
                    }
                }
            });
            chkWrap.appendChild(chkAtivo);
            chkWrap.appendChild(dom('span', null, 'Ativo'));

            g1.appendChild(fId.wrap); g1.appendChild(fSub.wrap); g1.appendChild(fTipoRot.wrap); g1.appendChild(chkWrap);
            metaBox.appendChild(g1);

            const g2 = dom('div', { display: 'grid', gridTemplateColumns: '1.15fr 0.9fr 0.75fr 1fr', gap: '6px', alignItems: 'end' });
            const fParamsIn = this._inputIde('Parâmetros de Entrada (locais ou existentes, vírgula)', cmd.parametrosEntrada || '');
            fParamsIn.input.placeholder = 'Ex: procId, modo = "Sequencial"';
            fParamsIn.input.title = 'Variáveis existentes ou locais (ex: procId, modo = "Sequencial"). Variáveis declaradas aqui existem apenas no escopo local desta rotina.';
            fParamsIn.input.addEventListener('input', () => { cmd.parametrosEntrada = fParamsIn.input.value; this.marcarComandoSujo(); });

            const pacVarsCmd = this._obterPacoteVariaveisContexto(ctx);
            const domBoundSet = new Set((pacVarsCmd.vinculosDom || []).map((b) => b && b.variavel).filter(Boolean));
            const varsSaidaNomes = Object.keys(pacVarsCmd.escalares || {}).filter((nm) => !domBoundSet.has(nm)).sort();
            const opsSaida = [{ valor: '', rotulo: '(Nenhuma)' }].concat(varsSaidaNomes.map((nm) => ({ valor: nm, rotulo: nm })));
            const saidaAtual = String(cmd.retornoSaida || '').trim();
            if (saidaAtual && !opsSaida.some((o) => o.valor === saidaAtual)) {
                opsSaida.push({ valor: saidaAtual, rotulo: saidaAtual + (domBoundSet.has(saidaAtual) ? ' (⚠ vínculo DOM)' : ' (legado)') });
            }
            opsSaida.push({ valor: '__nova__', rotulo: '+ Criar nova variável...' });
            const fSaida = this._selectIde(cmd.tipoRotina === 'funcao' ? 'Retorno / Saída da Função' : 'Variável de Saída (opcional)', opsSaida, saidaAtual);
            fSaida.select.addEventListener('change', () => {
                if (fSaida.select.value === '__nova__') {
                    const novoNome = window.prompt('Nome da nova variável escalar de contexto (ex: Resultado):', 'Resultado');
                    if (novoNome && novoNome.trim()) {
                        const limpoNome = novoNome.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
                        if (domBoundSet.has(limpoNome)) { window.alert('⛔ "' + limpoNome + '" é vinculada a objeto DOM (somente leitura).'); this.renderizar(); return; }
                        this._garantirSlotVariaveisUsuario(ctx.id).escalares[limpoNome] = '';
                        cmd.retornoSaida = limpoNome;
                        this.marcarComandoSujo();
                    }
                    this.renderizar();
                    return;
                }
                cmd.retornoSaida = fSaida.select.value;
                this.marcarComandoSujo();
            });

            const fExecModo = this._selectIde('Concorrência', [
                { valor: 'false', rotulo: '⏭ Sequencial (Padrão)' },
                { valor: 'true', rotulo: '⚡ Paralela no Contexto' }
            ], cmd.execucaoParalela === true ? 'true' : 'false');
            fExecModo.select.title = 'Mesmo marcado como Sequencial, se este comando for acionado por Eventos, executará naturalmente em Paralelo (todos os Eventos são paralelos).';
            fExecModo.select.addEventListener('change', () => {
                cmd.execucaoParalela = (fExecModo.select.value === 'true');
                this.marcarComandoSujo();
            });

            const fDesc = this._inputIde('Descrição', cmd.descricao || cmd.nome || '');
            fDesc.input.addEventListener('input', () => {
                cmd.descricao = fDesc.input.value;
                cmd.nome = fDesc.input.value;
                this.marcarComandoSujo();
            });

            g2.appendChild(fParamsIn.wrap); g2.appendChild(fSaida.wrap); g2.appendChild(fExecModo.wrap); g2.appendChild(fDesc.wrap);
            metaBox.appendChild(g2);

            if (!Array.isArray(cmd.variaveisLocais)) cmd.variaveisLocais = [];
            const boxLoc = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center', marginTop: '6px', paddingTop: '5px', borderTop: '1px dashed #334155', fontSize: '10.5px' });
            boxLoc.appendChild(dom('span', { fontWeight: '700', color: '#c084fc' }, '🔒 Variáveis Locais (só nesta função):'));
            if (cmd.variaveisLocais.length === 0) {
                boxLoc.appendChild(dom('span', { color: '#64748b', fontStyle: 'italic' }, 'nenhuma'));
            } else {
                cmd.variaveisLocais.forEach((vl, idxL) => {
                    const chipL = dom('span', { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '1px 6px', borderRadius: '4px', background: '#1e1b4b', border: '1px solid #6366f1', color: '#e0e7ff', fontFamily: 'Consolas, monospace', fontSize: '10px' });
                    chipL.appendChild(dom('span', {}, `${vl.nome}:${vl.tipo || 'string'}=${JSON.stringify(vl.valor ?? '')}`));
                    chipL.appendChild(this._microBtn('×', 'Remover variável local', false, () => { cmd.variaveisLocais.splice(idxL, 1); this.marcarComandoSujo(); this.renderizar(); }, '#fca5a5'));
                    boxLoc.appendChild(chipL);
                });
            }
            boxLoc.appendChild(this._microBtn('+ Local', 'Declarar variável local exclusiva desta função', false, () => { this._rascunhoVarLocalCmdId = (this._rascunhoVarLocalCmdId === cmd.id) ? null : cmd.id; this.renderizar(); }, '#c084fc'));
            metaBox.appendChild(boxLoc);
            if (this._rascunhoVarLocalCmdId === cmd.id) {
                const fl = dom('div', { display: 'grid', gridTemplateColumns: '1fr 0.7fr 1.2fr auto', gap: '5px', alignItems: 'end', marginTop: '5px', padding: '6px 28px 6px 6px', background: '#0f172a', border: '1px solid #6366f1', borderRadius: '5px' });
                this._anexarBotaoFecharCanto(fl, () => { this._rascunhoVarLocalCmdId = null; this.renderizar(); }, 'Fechar');
                const iLocNm = this._inputIde('Nome da Local', 'loc_Temp');
                const sLocTp = this._selectIde('Tipo', [
                    { valor: 'string', rotulo: 'string (texto)' },
                    { valor: 'number', rotulo: 'number (número)' },
                    { valor: 'boolean', rotulo: 'boolean (lógico)' },
                    { valor: 'date', rotulo: 'date (data)' },
                    { valor: 'list', rotulo: 'list (lista/array)' },
                    { valor: 'record', rotulo: 'record (objeto JSON)' },
                    { valor: 'table', rotulo: 'table (tabela)' },
                    { valor: 'tabRef', rotulo: 'tabRef (referência de guia)' }
                ], 'string');
                const iLocVl = this._inputIde('Valor Inicial', '');
                const bLoc = dom('div', { display: 'flex', gap: '3px' });
                bLoc.appendChild(this._btnIde('Adicionar', '#4f46e5', '#fff', () => {
                    const nm = iLocNm.input.value.trim().replace(/^this\./, '').replace(/\s+/g, '_');
                    if (!nm) return;
                    if (domBoundSet.has(nm)) { window.alert('⛔ "' + nm + '" já é variável vinculada a objeto DOM (somente leitura).'); return; }
                    const tp = sLocTp.select.value; let vl = iLocVl.input.value;
                    if (tp === 'number') vl = Number(vl) || 0; else if (tp === 'boolean') vl = (vl === 'true' || vl === '1'); else if (tp === 'list' || tp === 'record' || tp === 'table') { try { vl = vl ? JSON.parse(vl) : (tp === 'record' ? {} : []); } catch (_) { vl = (tp === 'record' ? {} : []); } }
                    const exIdx = cmd.variaveisLocais.findIndex((x) => x && x.nome === nm);
                    if (exIdx >= 0) cmd.variaveisLocais[exIdx] = { nome: nm, tipo: tp, valor: vl }; else cmd.variaveisLocais.push({ nome: nm, tipo: tp, valor: vl });
                    this._rascunhoVarLocalCmdId = null; this.marcarComandoSujo(); this.renderizar();
                }));
                bLoc.appendChild(this._btnIde('×', '#334155', '#e2e8f0', () => { this._rascunhoVarLocalCmdId = null; this.renderizar(); }));
                fl.appendChild(iLocNm.wrap); fl.appendChild(sLocTp.wrap); fl.appendChild(iLocVl.wrap); fl.appendChild(bLoc);
                metaBox.appendChild(fl);
            }

            const barRefAlg = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center', marginTop: '6px', paddingTop: '5px', borderTop: '1px dashed #334155', fontSize: '10px', color: '#94a3b8' });
            barRefAlg.appendChild(dom('span', { fontWeight: '700', color: '#cbd5e1' }, '💡 Funções/Propriedades no Algoritmo:'));
            ['await tab.verify(#Win, @Obj, expected=$v, frame="iframe#...");', 'await tab.waitLoaded(#Win, 10000);', 'await tab.close(#Win);', 'await web.smartClick(@Obj);', 'const.set("NOME", valor);', 'var.destroy("tmp");', 'crypto.sha256($txt);', 'date.localIso();', 'mask.extractDates($txt);', '$tz = env.get("timezone");', 'await waitForElements(@Obj);', 'await waitForPageLoad();', 'await @Obj.click();', 'await web.pointerClick(@Obj);', 'await wait(300);', '$ok = @Obj.exists;'].forEach((tok) => {
                barRefAlg.appendChild(dom('code', { padding: '1px 5px', borderRadius: '3px', background: '#020617', border: '1px solid #334155', color: '#7dd3fc', fontSize: '9.5px' }, tok));
            });
            metaBox.appendChild(barRefAlg);
            area.appendChild(metaBox);

            // Barra de Modos de Visao (Linhas | Fluxo Visual | Split | JSON) + Undo/Redo/Clonar/Salvar
            const barraModos = dom('div', {
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '6px',
                marginBottom: '8px'
            });

            if (this.modoEditorComando === 'md' || this.modoEditorComando === 'json') this.modoEditorComando = 'codigo';
            const esqModos = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
            [
                { id: 'split', rotulo: '◫ Split (Código + Fluxograma)' },
                { id: 'fluxo', rotulo: '🎨 Fluxograma Visual' },
                { id: 'linhas', rotulo: '☰ Código Condensado' },
                { id: 'codigo', rotulo: '💻 Editor Código (JS/TS/8 Langs/IR)' }
            ].forEach((m) => {
                esqModos.appendChild(this._btnIde(
                    m.rotulo,
                    this.modoEditorComando === m.id ? '#2563eb' : '#1e293b',
                    '#ffffff',
                    () => { this.modoEditorComando = m.id; this.renderizar(); }
                ));
            });

            esqModos.appendChild(this._btnIde('↩ Undo', '#1e293b', '#cbd5e1', () => this.desfazerPassoComando(), this.pilhaUndoCmd.length === 0));
            esqModos.appendChild(this._btnIde('↪ Redo', '#1e293b', '#cbd5e1', () => this.refazerPassoComando(), this.pilhaRedoCmd.length === 0));

            const dirAcoes = dom('div', { display: 'flex', gap: '5px', flexWrap: 'wrap' });
            dirAcoes.appendChild(this._btnIde('🤖 Modelo p/ IA Externa', '#4c1d95', '#e9d5ff', () => this.abrirModalPromptIaExterna(ctx, cmd)));
            // FEAT-113: Gravador de Acoes / Bloco de Acoes (Action Recorder)
            dirAcoes.appendChild(this._btnIde(
                this.gravadorAcoesAtivo ? '⏹ Parar Gravação' : '🔴 Gravar Ações',
                this.gravadorAcoesAtivo ? '#991b1b' : '#7f1d1d',
                '#ffffff',
                () => this._alternarGravadorAcoesStudio(ctx, cmd)
            ));
            dirAcoes.appendChild(this._btnIde('📑 Duplicar Função', '#334155', '#e2e8f0', () => {
                const idsCmdsExist = new Set(this.obterComandosContexto(ctx).map((x) => x && x.id).filter(Boolean));
                const novoId = this._gerarSufixoUnico(cmd.id, idsCmdsExist);
                const copia = clonar(cmd);
                delete copia.status;
                copia._novo = true;
                copia._origem = 'usuario';
                copia.id = novoId;
                copia.nome = (cmd.nome || cmd.id) + ' (' + novoId.split('_').pop() + ')';
                copia.ativo = false;
                copia.desabilitado = true;
                this.cacheRascunhosCmd[novoId] = copia;
                this.abrirItemEmAba('editor_comando', novoId, copia.nome);
                this.avisoTexto = 'Função duplicada como "' + novoId + '" (desabilitada por padrão). Salve com Ctrl+S.';
                this.avisoTipo = 'ok';
            }));

            if (cmd._origem === 'interno' && (this.comandosOverrides[cmd.id] || cmd._editado)) {
                dirAcoes.appendChild(this._btnIde('↺ Restaurar Fábrica', '#78350f', '#fde68a', async () => {
                    delete this.comandosOverrides[cmd.id];
                    delete this.cacheRascunhosCmd[cmd.id];
                    await this.persistirTudo('Comando "' + cmd.id + '" restaurado ao original.');
                }));
            }
            if (cmd._origem === 'usuario' && !cmd._novo) {
                dirAcoes.appendChild(this._btnIde('🗑️ Excluir', '#7f1d1d', '#fecaca', async () => {
                    this.comandosUsuario.splice(cmd._idxUsuario, 1);
                    this.fecharAba('editor_comando:' + cmd.id);
                    await this.persistirTudo('Comando removido.');
                }));
            }
            dirAcoes.appendChild(this._btnIde('💾 Salvar (Ctrl+S)', '#059669', '#ffffff', () => this._salvarComandoAtual(ctx)));

            barraModos.appendChild(esqModos);
            barraModos.appendChild(dirAcoes);
            area.appendChild(barraModos);
            const audCmdCtx = this.obterAuditoriaParserContexto(ctx, false);
            const diagCmdAt = audCmdCtx && audCmdCtx.porComando && audCmdCtx.porComando[cmd.id];
            if (diagCmdAt && (diagCmdAt.erros > 0 || diagCmdAt.avisos > 0)) {
                const ehErrCmd = diagCmdAt.erros > 0;
                const boxDiagCmd = dom('div', {
                    padding: '6px 9px', marginBottom: '6px', borderRadius: '6px',
                    background: ehErrCmd ? '#450a0a' : '#422006',
                    border: '1px solid ' + (ehErrCmd ? '#ef4444' : '#f59e0b'),
                    color: ehErrCmd ? '#fecaca' : '#fde68a',
                    display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '11px'
                });
                const cabDC = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' });
                cabDC.appendChild(dom('strong', null, ehErrCmd ? `⛔ ${diagCmdAt.erros} quebra(s) de parser nesta rotina` : `⚠ ${diagCmdAt.avisos} aviso(s) nesta rotina`));
                if (this.modoEditorComando !== 'codigo') {
                    cabDC.appendChild(this._btnIde('💻 Abrir no Editor de Código', ehErrCmd ? '#b91c1c' : '#b45309', '#ffffff', () => {
                        this.modoEditorComando = 'codigo'; this.renderizar();
                    }));
                }
                boxDiagCmd.appendChild(cabDC);
                (diagCmdAt.itens || []).slice(0, 5).forEach((itC) => {
                    boxDiagCmd.appendChild(dom('div', { fontFamily: 'Consolas, monospace', fontSize: '10.5px' },
                        `${itC.severidade === 'erro' ? '⛔' : '⚠'} [${itC.codigo || 'PARSER'}]${itC.linha ? (' L' + itC.linha) : ''}: ${itC.mensagem || ''}`
                    ));
                });
                area.appendChild(boxDiagCmd);
            }

            /* ADR-022: Editor de Código Real, Bidirecional e Completo (JS/TS Estendido, Sigilos $, @, #, %, (),
             * Tradutores de 8 Linguagens, Diff Nativo, Snippets de todas as especificações, JSON Passos e IR Bytecode) */
            if (this.modoEditorComando === 'codigo') {
                const fmt = ['md', 'json', 'ir'].includes(this.formatoVisualizacaoCodigo) ? this.formatoVisualizacaoCodigo : 'md';
                const parserMd = this._obterParserMd();
                const serializarAtualJsTs = () => parserMd
                    ? (typeof parserMd.serializarPassosParaJavaScriptOO === 'function'
                        ? parserMd.serializarPassosParaJavaScriptOO(cmd.passos || [], 0, cmd)
                        : parserMd.serializarPassosParaJg(cmd.passos || [], 0)).join('\n')
                    : '';

                let conteudoInicial = '';
                if (fmt === 'json') {
                    conteudoInicial = JSON.stringify(cmd.passos || [], null, 2);
                } else if (fmt === 'ir') {
                    const codigoBaseIr = serializarAtualJsTs();
                    try {
                        const ParC = window.JusGovMarcaParser, IrAstC = window.JusGovMarcaIrAstNormalizada;
                        if (ParC && IrAstC) {
                            const pr = new ParC().analisarCodigo(codigoBaseIr, { arquivo: cmd.id + '.marca' });
                            const irOut = new IrAstC().construirUnidadeNormalizada(pr.ast, { arquivo: cmd.id + '.marca' });
                            conteudoInicial = new IrAstC().desmontarParaTexto(irOut) + '\n\n' + JSON.stringify(irOut, null, 2);
                        } else {
                            conteudoInicial = '// Compilador IR indisponível neste contexto.';
                        }
                    } catch (errIr) {
                        conteudoInicial = '// Falha ao gerar IR Tipada Nível 2 / AST Normalizada: ' + String(errIr && errIr.message || errIr);
                    }
                } else {
                    const chBuf = cmd.id + '::md';
                    if (!this._bufferEditorCodigo) this._bufferEditorCodigo = {};
                    conteudoInicial = this._bufferEditorCodigo[chBuf] !== undefined ? this._bufferEditorCodigo[chBuf] : serializarAtualJsTs();
                }

                const wrapCod = dom('div', { display: 'flex', flexDirection: 'column', gap: '6px' });

                /* Barra superior: Modo (JS/TS | JSON | IR) + Dialeto Tradutor + Ações Compilar / Validar / Reverter / Copiar */
                const barCod = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '5px', padding: '5px 8px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px' });
                const esqCod = dom('div', { display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' });
                esqCod.appendChild(this._btnIde('⚡ JS/TS Estendido', fmt === 'md' ? '#0284c7' : '#1e293b', '#ffffff', () => { this.formatoVisualizacaoCodigo = 'md'; this.renderizar(); }));
                esqCod.appendChild(this._btnIde('{ } JSON Passos', fmt === 'json' ? '#0284c7' : '#1e293b', '#ffffff', () => { this.formatoVisualizacaoCodigo = 'json'; this.renderizar(); }));
                esqCod.appendChild(this._btnIde('🧬 IR Tipada / AST', fmt === 'ir' ? '#6d28d9' : '#1e293b', '#ffffff', () => { this.formatoVisualizacaoCodigo = 'ir'; this.renderizar(); }));

                const selDialEd = dom('select', { padding: '3px 6px', borderRadius: '4px', border: '1px solid #475569', background: '#020617', color: '#e2e8f0', fontSize: '10.5px' });
                [
                    ['', '🌐 Auto (Marca + 14 Langs + Diff)'],
                    ['marca', 'Marca (Canônica / Inglês)'], ['python', 'Python'], ['javascript', 'JavaScript'],
                    ['typescript', 'TypeScript'], ['vbscript', 'VBScript / VBA'], ['c', 'C'],
                    ['cpp', 'C++'], ['pascal', 'Pascal'], ['pascal_oo', 'Pascal OO / Delphi'],
                    ['csharp', 'C#'], ['java', 'Java'], ['power_automate', 'Power Automate (PAD)'], ['power_fx', 'Power Fx (Fórmulas Reativas)'],
                    ['css', 'CSS'], ['md', 'Markdown (.md)'], ['json', 'JSON'], ['diff', '± Aplicar Diff']
                ].forEach(([v, r]) => { const o = document.createElement('option'); o.value = v; o.textContent = r; if (v === (this._dialetoEditorCodigo || '')) o.selected = true; selDialEd.appendChild(o); });
                selDialEd.addEventListener('change', () => { this._dialetoEditorCodigo = selDialEd.value; });
                if (fmt === 'md') esqCod.appendChild(selDialEd);

                const dirCod = dom('div', { display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' });
                const txtEd = dom('textarea', {
                    width: '100%', minHeight: '360px', resize: 'vertical', padding: '10px',
                    background: '#020617', color: fmt === 'json' ? '#a7f3d0' : (fmt === 'ir' ? '#c4b5fd' : '#fde68a'),
                    border: '1px solid #334155', borderRadius: '6px',
                    fontFamily: 'Consolas, "Cascadia Code", monospace', fontSize: '12px', lineHeight: '1.45',
                    boxSizing: 'border-box', tabSize: '2'
                });
                txtEd.spellcheck = false;
                txtEd.readOnly = (fmt === 'ir');
                txtEd.value = conteudoInicial;
                const diagBox = dom('div', { padding: '5px 8px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '5px', fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#94a3b8' },
                    fmt === 'ir' ? '🧬 Visualização da IR Tipada Nível 2 / AST Normalizada (sem bytecode proprietário).' : 'Pronto — edite livremente (Tab = 2 espaços · Ctrl+Enter = Aplicar no Fluxo · Ctrl+S = Compilar & Salvar).'
                );

                const inserirNoCursor = (trecho) => {
                    if (txtEd.readOnly) return;
                    const s = txtEd.selectionStart ?? txtEd.value.length;
                    const e = txtEd.selectionEnd ?? txtEd.value.length;
                    const antes = txtEd.value.slice(0, s);
                    const depois = txtEd.value.slice(e);
                    txtEd.value = antes + trecho + depois;
                    const pos = s + trecho.length;
                    txtEd.focus();
                    txtEd.setSelectionRange(pos, pos);
                    if (fmt === 'md') {
                        if (!this._bufferEditorCodigo) this._bufferEditorCodigo = {};
                        this._bufferEditorCodigo[cmd.id + '::md'] = txtEd.value;
                    }
                };

                const aplicarCodigoNoFluxo = (salvarDepois = false) => {
                    if (fmt === 'ir') return;
                    const bruto = txtEd.value;
                    try {
                        if (fmt === 'json') {
                            const arrJson = JSON.parse(bruto);
                            if (!Array.isArray(arrJson)) throw new Error('JSON deve ser uma lista ([]) de passos.');
                            this.empilharUndoComando();
                            cmd.passos = arrJson;
                            this.marcarComandoSujo();
                            diagBox.style.color = '#6ee7b7';
                            diagBox.textContent = '✓ JSON aplicado (' + arrJson.length + ' passos).';
                        } else if (parserMd) {
                            let codigoFinal = bruto;
                            const dicaD = selDialEd.value || '';
                            const DiffCls = window.JusGovMarcaDiffPatcher || null;
                            if (dicaD === 'diff' || (DiffCls && DiffCls.ehFormatoDiff(bruto))) {
                                const resD = DiffCls ? DiffCls.aplicarDiff(serializarAtualJsTs(), bruto) : { aplicado: false };
                                if (!resD.aplicado) throw new Error('Diff não casou nenhum trecho na rotina atual.');
                                codigoFinal = resD.textoResultante;
                            }
                            const novosPassos = parserMd.compilarBlocoJgParaPassos(codigoFinal.split(/\r?\n/), dicaD === 'diff' ? '' : dicaD);
                            this.empilharUndoComando();
                            cmd.passos = novosPassos;
                            if (this._bufferEditorCodigo) delete this._bufferEditorCodigo[cmd.id + '::md'];
                            this.marcarComandoSujo();
                            const resVal = typeof this.executarValidacaoSintaxeStudio === 'function' ? this.executarValidacaoSintaxeStudio(codigoFinal, 'editor') : null;
                            const nErr = (resVal && Array.isArray(resVal.erros)) ? resVal.erros.length : 0;
                            const nAv = (resVal && Array.isArray(resVal.avisos)) ? resVal.avisos.length : 0;
                            diagBox.style.color = nErr > 0 ? '#fca5a5' : '#6ee7b7';
                            diagBox.textContent = (nErr > 0 ? '⚠ ' : '✓ ') + 'Compilado em ' + novosPassos.length + ' passo(s)' + (nErr > 0 ? (' · ' + nErr + ' erro(s): ' + resVal.erros.map((x) => 'L' + x.linha + ': ' + x.mensagem).join(' | ')) : (nAv > 0 ? (' · ' + nAv + ' aviso(s)') : ' · 0 erros!'));
                        }
                        if (salvarDepois) {
                            this._salvarComandoAtual(ctx);
                        } else {
                            this.avisoTexto = 'Código compilado e sincronizado com o Fluxo Visual! Salve com Ctrl+S.';
                            this.avisoTipo = 'ok';
                            this.renderizar();
                        }
                    } catch (errComp) {
                        diagBox.style.color = '#fca5a5';
                        diagBox.textContent = '✗ Erro ao compilar: ' + String(errComp && errComp.message || errComp);
                    }
                };

                if (fmt !== 'ir') {
                    dirCod.appendChild(this._btnIde('⚡ Aplicar → Fluxo', '#059669', '#ffffff', () => aplicarCodigoNoFluxo(false)));
                    dirCod.appendChild(this._btnIde('✓ Validar', '#0369a1', '#ffffff', () => {
                        const IntermCls = window.JusGovMarcaIntermediadorLinguagem || null;
                        const resV = IntermCls
                            ? new IntermCls().validarAntesDeExecutar(txtEd.value, { dialeto: selDialEd.value || '', rotinaId: cmd.id, adaptarDialeto: true })
                            : (typeof this.executarValidacaoSintaxeStudio === 'function' ? this.executarValidacaoSintaxeStudio(txtEd.value, 'validar') : null);
                        const errs = (resV && Array.isArray(resV.erros)) ? resV.erros : [];
                        const avs = (resV && Array.isArray(resV.avisos)) ? resV.avisos : [];
                        const NormCls = window.JusGovMarcaNormalizadorSintaxe || null;
                        const dialDet = (resV && resV.dialetoDetectado) || (NormCls ? NormCls.detectarDialeto(txtEd.value, selDialEd.value || '') : 'marca');
                        diagBox.style.color = errs.length > 0 ? '#fca5a5' : (avs.length > 0 ? '#fde68a' : '#6ee7b7');
                        diagBox.textContent = `Dialeto: ${dialDet} · ${txtEd.value.split(/\r?\n/).length} linhas · ${errs.length} erro(s), ${avs.length} aviso(s)` + (errs.length > 0 ? ' → ' + errs.map((e) => `L${e.linha}: ${e.mensagem}`).join(' | ') : '');
                    }));
                    dirCod.appendChild(this._btnIde('↺ Recarregar', '#334155', '#e2e8f0', () => {
                        if (this._bufferEditorCodigo) delete this._bufferEditorCodigo[cmd.id + '::md'];
                        this.renderizar();
                    }));
                }
                const btnBpResumo = this._btnIde('⚪ 0 BP', '#1e293b', '#fca5a5', () => {
                    if (this._studioBreakpointsSet && this._studioBreakpointsSet.size > 0) this._limparBreakpointsStudio();
                });
                dirCod.appendChild(btnBpResumo);
                dirCod.appendChild(this._btnIde('📋 Copiar', '#334155', '#e2e8f0', async () => {
                    try { await navigator.clipboard.writeText(txtEd.value); } catch (_) { }
                    this.avisoTexto = 'Código copiado para a área de transferência!'; this.avisoTipo = 'ok'; this.renderizar();
                }));
                barCod.append(esqCod, dirCod);
                wrapCod.appendChild(barCod);

                /* Barra de Inserção Rápida de Sigilos ($Var, @Obj, #Jan, %Evt, func()) e Snippets de TODAS as Especificações */
                if (fmt === 'md') {
                    const barIns = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center', padding: '5px 7px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '6px' });
                    const mkSelectIns = (rotulo, itens, cor) => {
                        const s = dom('select', { padding: '2px 5px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: cor, fontSize: '10.5px', fontFamily: 'Consolas, monospace', maxWidth: '150px' });
                        const o0 = document.createElement('option'); o0.value = ''; o0.textContent = rotulo; s.appendChild(o0);
                        itens.forEach((it) => { const o = document.createElement('option'); o.value = it; o.textContent = it; s.appendChild(o); });
                        s.addEventListener('change', () => { if (s.value) { inserirNoCursor(s.value); s.value = ''; } });
                        return s;
                    };
                    const pacVEd = this._obterPacoteVariaveisContexto(ctx);
                    const lstVarsEd = Array.from(new Set([].concat(Object.keys(pacVEd.escalares || {}), (pacVEd.vinculosDom || []).map((v) => v && v.variavel).filter(Boolean)))).sort().map((v) => '$' + v);
                    const lstObjsEd = Object.keys(objsCtx || {}).sort().map((o) => '@' + o);
                    const lstJansEd = (Array.isArray(ctx.subtelas) ? ctx.subtelas : []).map((s) => '#' + (s.id || s.nome));
                    const lstEvtsEd = this.obterEventosContexto(ctx).map((e) => '%' + (e.id || e.nome));
                    const lstFnsEd = this.obterComandosContexto(ctx).map((c) => 'await ' + String(c.id || '').replace(/\(\)\s*$/, '') + '();');

                    const IntClsEd = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                    const ctrlIntEd = (!txtEd.readOnly && IntClsEd && typeof IntClsEd.anexar === 'function')
                        ? IntClsEd.anexar(txtEd, {
                            container: wrapCod,
                            helpBar: diagBox,
                            multilinha: true,
                            obterIdioma: () => this.idiomaCodigoAutomate || 'pt_BR',
                            obterVariaveis: () => [].concat(lstVarsEd, lstObjsEd, lstJansEd, lstEvtsEd),
                            aoAlterar: (nv) => {
                                if (fmt === 'md') {
                                    if (!this._bufferEditorCodigo) this._bufferEditorCodigo = {};
                                    this._bufferEditorCodigo[cmd.id + '::md'] = nv;
                                }
                            }
                        })
                        : null;
                    const btnWizEd = this._microBtn(
                        '🪄 Wizard 90 Cats',
                        'Abrir Wizard dinâmico de fórmulas Pipe (90 categorias / 592 funções, parâmetros tipados e ajuda em pt_BR)',
                        false,
                        () => { if (ctrlIntEd && typeof ctrlIntEd.abrirWizard === 'function') ctrlIntEd.abrirWizard(); },
                        '#a78bfa'
                    );
                    const btnLangEd = this._microBtn(
                        this.idiomaCodigoAutomate === 'en_US' ? '🇺🇸 en_US ⇄ pt_BR' : '🇧🇷 pt_BR ⇄ en_US',
                        'Alternar idioma de sugestões/exibição dos comandos Pipe (ajuda e dicas permanecem sempre em pt_BR)',
                        false,
                        () => {
                            this.idiomaCodigoAutomate = this.idiomaCodigoAutomate === 'en_US' ? 'pt_BR' : 'en_US';
                            btnLangEd.textContent = this.idiomaCodigoAutomate === 'en_US' ? '🇺🇸 en_US ⇄ pt_BR' : '🇧🇷 pt_BR ⇄ en_US';
                            if (ctrlIntEd && typeof ctrlIntEd.atualizarIdioma === 'function') ctrlIntEd.atualizarIdioma();
                        },
                        '#38bdf8'
                    );
                    barIns.append(
                        mkSelectIns('+$Variavel', lstVarsEd, '#a3e635'),
                        mkSelectIns('+@Objeto', lstObjsEd, '#38bdf8'),
                        mkSelectIns('+#Janela', lstJansEd, '#2dd4bf'),
                        mkSelectIns('+%Evento', lstEvtsEd, '#34d399'),
                        mkSelectIns('+funcao()', lstFnsEd, '#c4b5fd'),
                        btnWizEd,
                        btnLangEd
                    );

                    /* ADR-086 (1b): Catálogo Categorizado & Ajuda Expansível puxados da Fonte Única (`definicao-linguagem-marca.json`) */
                    const StdHelp = (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente) || null;
                    const catalogoAjuda = (StdHelp && typeof StdHelp.obterCatalogoAjudaLinguagem === 'function')
                        ? StdHelp.obterCatalogoAjudaLinguagem()
                        : [];
                    const categoriasDisp = ['Todas'].concat(Array.from(new Set(catalogoAjuda.map((it) => it && it.categoria).filter(Boolean))));
                    if (!this._categoriaAjudaEditor) this._categoriaAjudaEditor = 'Todas';

                    const selCatAjuda = dom('select', {
                        padding: '2px 5px', borderRadius: '4px', border: '1px solid #0284c7',
                        background: '#082f49', color: '#e0f2fe', fontSize: '10.5px', fontWeight: '700', maxWidth: '185px'
                    });
                    selCatAjuda.title = 'Filtrar snippets e ajuda por categoria da linguagem Marca';
                    categoriasDisp.forEach((catNm) => {
                        const oC = document.createElement('option');
                        oC.value = catNm;
                        oC.textContent = '📂 ' + catNm;
                        if (catNm === this._categoriaAjudaEditor) oC.selected = true;
                        selCatAjuda.appendChild(oC);
                    });

                    const btnToggleHelp = dom('button', {
                        border: '1px solid #0284c7', background: '#0c4a6e', color: '#e0f2fe',
                        borderRadius: '4px', padding: '2px 7px', fontSize: '10.5px', fontWeight: '700', cursor: 'pointer', whiteSpace: 'nowrap'
                    }, '📖 Ajuda & Sintaxe');
                    btnToggleHelp.type = 'button';
                    btnToggleHelp.title = 'Expandir catálogo completo de ajuda, sintaxe e exemplos';

                    const chipsBox = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center', width: '100%' });
                    const helpPanel = document.createElement('div');
                    helpPanel.className = 'studio-help-panel';

                    const renderizarChipsEAjuda = (termoBusca = '') => {
                        const catSel = selCatAjuda.value || 'Todas';
                        const termo = String(termoBusca || '').trim().toLowerCase();
                        const filtrados = catalogoAjuda.filter((it) => {
                            if (!it) return false;
                            if (catSel !== 'Todas' && it.categoria !== catSel) return false;
                            if (termo && !`${it.rotulo} ${it.assinatura} ${it.resumo} ${it.detalhe} ${it.categoria}`.toLowerCase().includes(termo)) return false;
                            return true;
                        });

                        chipsBox.textContent = '';
                        filtrados.forEach((item) => {
                            const ch = dom('button', {
                                border: '1px solid #334155', background: '#0f172a', color: '#cbd5e1',
                                borderRadius: '4px', padding: '1.5px 5px', fontSize: '10px', fontFamily: 'Consolas, monospace',
                                cursor: 'pointer', whiteSpace: 'nowrap'
                            }, '+' + item.rotulo);
                            ch.type = 'button';
                            ch.title = `[${item.categoria}] ${item.assinatura}\n${item.resumo}\n\nExemplo:\n${item.exemplo || ''}`;
                            ch.addEventListener('mouseenter', () => { ch.style.borderColor = '#38bdf8'; ch.style.color = '#f8fafc'; });
                            ch.addEventListener('mouseleave', () => { ch.style.borderColor = '#334155'; ch.style.color = '#cbd5e1'; });
                            ch.addEventListener('click', () => { inserirNoCursor(item.snippet || ''); this._renderizarGutterBreakpointsStudio(); });
                            chipsBox.appendChild(ch);
                        });

                        if (helpPanel.classList.contains('is-open')) {
                            helpPanel.textContent = '';
                            const topH = dom('div', { display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '2px' });
                            const inpBuscaH = dom('input', {
                                flex: '1', padding: '3px 7px', borderRadius: '4px', border: '1px solid #334155',
                                background: '#020617', color: '#e2e8f0', fontSize: '10.5px'
                            });
                            inpBuscaH.type = 'text';
                            inpBuscaH.placeholder = 'Pesquisar função, sintaxe ou exemplo (ex: md5, date, const, parallel, pje)...';
                            inpBuscaH.value = termoBusca;
                            inpBuscaH.addEventListener('input', () => renderizarChipsEAjuda(inpBuscaH.value));
                            topH.append(
                                inpBuscaH,
                                dom('span', { color: '#7dd3fc', fontSize: '10px', whiteSpace: 'nowrap' }, `${filtrados.length} item(ns)`)
                            );
                            helpPanel.appendChild(topH);

                            filtrados.forEach((item) => {
                                const det = document.createElement('details');
                                det.className = 'studio-help-item';
                                const sum = document.createElement('summary');
                                const spSig = document.createElement('span');
                                spSig.className = 'studio-help-sig';
                                spSig.textContent = item.assinatura;
                                const spRes = document.createElement('span');
                                spRes.className = 'studio-help-resumo';
                                spRes.textContent = ' — ' + item.resumo;
                                const btnInsH = dom('button', {
                                    border: '1px solid #059669', background: '#064e3b', color: '#a7f3d0',
                                    borderRadius: '4px', padding: '1px 6px', fontSize: '10px', cursor: 'pointer', flexShrink: '0'
                                }, '➕ Inserir');
                                btnInsH.type = 'button';
                                btnInsH.addEventListener('click', (evI) => {
                                    evI.preventDefault(); evI.stopPropagation();
                                    inserirNoCursor(item.snippet || '');
                                    this._renderizarGutterBreakpointsStudio();
                                });
                                sum.append(spSig, spRes, btnInsH);
                                const corpoD = document.createElement('div');
                                corpoD.className = 'studio-help-detalhe';
                                corpoD.appendChild(dom('div', {}, `[${item.categoria}] ${item.detalhe || item.resumo}`));
                                if (item.exemplo) {
                                    const preEx = document.createElement('pre');
                                    preEx.className = 'studio-help-ex';
                                    preEx.textContent = item.exemplo;
                                    corpoD.appendChild(preEx);
                                }
                                det.append(sum, corpoD);
                                helpPanel.appendChild(det);
                            });
                        }
                    };

                    selCatAjuda.addEventListener('change', () => {
                        this._categoriaAjudaEditor = selCatAjuda.value;
                        renderizarChipsEAjuda('');
                    });
                    btnToggleHelp.addEventListener('click', () => {
                        helpPanel.classList.toggle('is-open');
                        btnToggleHelp.textContent = helpPanel.classList.contains('is-open') ? '📖 Fechar Ajuda' : '📖 Ajuda & Sintaxe';
                        renderizarChipsEAjuda('');
                    });

                    barIns.append(selCatAjuda, btnToggleHelp, chipsBox);
                    renderizarChipsEAjuda('');
                    wrapCod.appendChild(barIns);
                    wrapCod.appendChild(helpPanel);
                }

                /* ADR-083 (1a): Banner de Linha Pausada no Depurador sincronizado via StudioMessageBus + ChromePortBridge */
                const pauseBanner = dom('div', {
                    display: 'none', alignItems: 'center', justifyContent: 'space-between', gap: '6px',
                    padding: '4px 8px', background: 'rgba(245,158,11,0.16)', border: '1px solid #f59e0b',
                    borderLeft: '3px solid #f59e0b', borderRadius: '5px', fontSize: '11px',
                    fontFamily: '"Bahnschrift Condensed","Arial Narrow",Consolas,sans-serif', color: '#fde68a'
                });
                pauseBanner.id = 'studioDbgPausedBanner';
                const pauseBannerTxt = dom('span', { cursor: 'pointer', fontWeight: '700', flex: '1' }, '');
                pauseBannerTxt.addEventListener('click', () => {
                    if (this._studioDebugPausaLive && this._studioDebugPausaLive.linha) {
                        this._selecionarLinhaNoEditorStudio(txtEd, this._studioDebugPausaLive.linha);
                    }
                });
                const pauseBannerBtns = dom('div', { display: 'inline-flex', gap: '4px', flexShrink: '0' });
                pauseBannerBtns.append(
                    this._btnIde('⏭ Linha', '#1d4ed8', '#ffffff', () => { if (this._studioBus) this._studioBus.send('Debugger.stepOver', {}).catch(() => { }); }),
                    this._btnIde('⬇ Entrar', '#1d4ed8', '#ffffff', () => { if (this._studioBus) this._studioBus.send('Debugger.stepInto', {}).catch(() => { }); }),
                    this._btnIde('▶ Cont.', '#059669', '#ffffff', () => { if (this._studioBus) this._studioBus.send('Debugger.resume', {}).catch(() => { }); })
                );
                pauseBanner.append(pauseBannerTxt, pauseBannerBtns);

                /* ADR-084 (1a): Margem clicável de Breakpoints acoplada ao Editor de Código com rolagem sincronizada */
                const editorWrap = document.createElement('div');
                editorWrap.className = 'studio-code-editor-wrap';
                const gutter = document.createElement('div');
                gutter.id = 'studioCodeGutter';
                gutter.className = 'studio-code-gutter';
                txtEd.classList.add('studio-code-textarea-live');
                editorWrap.append(gutter, txtEd);

                this._studioEditorLiveRef = { txtEd, gutter, btnBpResumo, diagBox, selDialEd, pauseBanner, pauseBannerTxt, cmdId: cmd.id };

                const agendarDiagnosticoLiveStudio = () => {
                    if (fmt !== 'md' || !this._studioDiagService) return;
                    const NormC = window.JusGovMarcaNormalizadorSintaxe || null;
                    const dialEf = selDialEd.value || (NormC && typeof NormC.detectarDialeto === 'function' ? NormC.detectarDialeto(txtEd.value, '') : 'marca');
                    this._studioDiagService.scheduleValidation(`${cmd.id || 'rotina'}.${dialEf}`, txtEd.value, dialEf, 280);
                };
                selDialEd.addEventListener('change', agendarDiagnosticoLiveStudio);

                txtEd.addEventListener('scroll', () => { gutter.scrollTop = txtEd.scrollTop; }, { passive: true });
                txtEd.addEventListener('input', () => {
                    if (fmt === 'md') {
                        if (!this._bufferEditorCodigo) this._bufferEditorCodigo = {};
                        this._bufferEditorCodigo[cmd.id + '::md'] = txtEd.value;
                        agendarDiagnosticoLiveStudio();
                    }
                    this._renderizarGutterBreakpointsStudio();
                });
                txtEd.addEventListener('keydown', (ev) => {
                    if (ev.key === 'Tab' && !txtEd.readOnly) {
                        ev.preventDefault();
                        inserirNoCursor('  ');
                        this._renderizarGutterBreakpointsStudio();
                    } else if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
                        ev.preventDefault();
                        aplicarCodigoNoFluxo(false);
                    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
                        ev.preventDefault();
                        aplicarCodigoNoFluxo(true);
                    }
                });

                wrapCod.appendChild(pauseBanner);
                wrapCod.appendChild(editorWrap);
                wrapCod.appendChild(diagBox);
                this._renderizarGutterBreakpointsStudio();
                if (this._studioDebugPausaLive) this._atualizarBannerPausaLiveStudio();
                area.appendChild(wrapCod);
                return area;
            }

            if (this.modoEditorComando === 'fluxo' && this.motorVisual) {
                area.appendChild(this.motorVisual.renderizarFluxogramaComando(cmd, objsCtx, ctx));
                return area;
            }

            const painelLinhas = this._montarPainelCodigoCondensado(cmd, objsCtx, ctx);

            if (this.modoEditorComando === 'split' && this.motorVisual) {
                const gradeSplit = dom('div', {
                    display: 'grid',
                    gridTemplateColumns: 'minmax(340px, 1fr) minmax(380px, 1.15fr)',
                    gap: '10px',
                    alignItems: 'start'
                });
                gradeSplit.appendChild(painelLinhas);
                gradeSplit.appendChild(this.motorVisual.renderizarFluxogramaComando(cmd, objsCtx, ctx));
                area.appendChild(gradeSplit);
                return area;
            }

            area.appendChild(painelLinhas);
            return area;
        }

        _resolverAlvoCaminho(raizPassos, chaveJson) {
            if (!chaveJson || !Array.isArray(raizPassos)) return null;
            let cam;
            try { cam = JSON.parse(chaveJson); } catch (_) { return null; }
            if (!Array.isArray(cam) || cam.length === 0) return null;
            let curLista = raizPassos;
            for (let i = 0; i < cam.length - 1; i++) {
                const seg = cam[i];
                if (typeof seg === 'number') {
                    const obj = curLista[seg];
                    if (!obj) return null;
                    const prox = cam[i + 1];
                    if (typeof prox === 'string') { curLista = obj[prox]; i++; if (i === cam.length - 1) return null; }
                } else if (curLista && typeof curLista === 'object') {
                    curLista = curLista[seg];
                }
                if (!curLista) return null;
            }
            const ultIdx = cam[cam.length - 1];
            if (!Array.isArray(curLista) || typeof ultIdx !== 'number' || !curLista[ultIdx]) return null;
            return { passo: curLista[ultIdx], listaPai: curLista, idx: ultIdx, caminhoAtual: cam, caminhoBase: cam.slice(0, -1) };
        }

        _alternarGravadorAcoesStudio(ctx, cmd, listaDestinoForcada) {
            if (typeof chrome === 'undefined' || !chrome.tabs) return;
            if (!this.gravadorAcoesAtivo) {
                this.gravadorAcoesAtivo = true;
                this._alvoListaGravador = listaDestinoForcada || null;
                chrome.storage.local.set({ jusgovAutomateGravacaoPassos: [], jusgovAutomateGravadorAtivo: true });
                chrome.tabs.query({}, (abas) => {
                    (abas || []).forEach((a) => {
                        if (a && a.id && /^https?:\/\//i.test(String(a.url || ''))) {
                            _comEnviarAba(a.id, { acao: 'JUSGOV_GRAVADOR_ACOES_INICIAR' }, () => { void chrome.runtime.lastError; });
                        }
                    });
                });
                if (this._listenerGravadorStorage && chrome.storage && chrome.storage.onChanged) {
                    chrome.storage.onChanged.removeListener(this._listenerGravadorStorage);
                }
                if (chrome.storage && chrome.storage.onChanged) {
                    this._listenerGravadorStorage = (changes, areaName) => {
                        if (areaName !== 'local') return;
                        if (changes.jusgovAutomateGravadorAtivo && changes.jusgovAutomateGravadorAtivo.newValue === false && this.gravadorAcoesAtivo) {
                            this.gravadorAcoesAtivo = false;
                            this.avisoTexto = '⏹ Gravação encerrada pela página. Revise os passos gravados e clique em Salvar (Ctrl+S).';
                            this.avisoTipo = 'ok';
                            this.renderizar();
                            return;
                        }
                        if (!changes.jusgovAutomateGravacaoPassos || !this.gravadorAcoesAtivo) return;
                        const lista = Array.isArray(changes.jusgovAutomateGravacaoPassos.newValue) ? changes.jusgovAutomateGravacaoPassos.newValue : [];
                        const ult = lista[lista.length - 1];
                        if (!ult || !ult.objetoId) return;
                        const cmdVivo = this.cacheRascunhosCmd[this.visaoAtual.itemId] || cmd;
                        this.empilharUndoComando();
                        this.objetosUsuario[ult.objetoId] = {
                            contextoId: ctx.id, subtelaId: cmdVivo.subtelaId || '',
                            descricao: (ult.texto || ult.tag) + ' (Gravado)',
                            seletor: ult.seletor, tipo: ult.tipoSeletor || 'CSS',
                            seletores: [{ tipo: (ult.tipoSeletor || 'CSS').toLowerCase(), expressao: ult.seletor }]
                        };
                        const passoNovo = { acao: ult.acao, objeto: ult.objetoId };
                        if (ult.acao === 'POPULATE_TEXT') passoNovo.texto = ult.valor || '';

                        /* ADR-091 (ROOT-21): Se o Studio estiver na aba Código, gera e insere snippet resiliente genérico `web.smartClick`/`web.smartFill` no dialeto ativo */
                        const refEdGrav = this._studioEditorLiveRef;
                        if (this.modoEditorComando === 'codigo' && refEdGrav && refEdGrav.txtEd && refEdGrav.txtEd.isConnected) {
                            const dialGrav = String((refEdGrav.selDialEd && refEdGrav.selDialEd.value) || 'marca').toLowerCase();
                            const selBruto = String(ult.seletor || '');
                            const txtBotao = String(ult.texto || '').trim();
                            const descSmart = txtBotao ? `{ text: ${JSON.stringify(txtBotao)}, css: ${JSON.stringify(selBruto)} }` : JSON.stringify(selBruto);
                            let trechoGrav = '';
                            if (dialGrav === 'pascal' || dialGrav === 'pas' || dialGrav === 'pascal_oo') {
                                const alvoPas = (txtBotao || selBruto).replace(/'/g, "''");
                                if (ult.acao === 'POPULATE_TEXT') {
                                    const valPas = String(ult.valor || '').replace(/'/g, "''");
                                    trechoGrav = `  await web.smartFill('${alvoPas}', '${valPas}');\n`;
                                } else {
                                    trechoGrav = `  await web.smartClick('${alvoPas}');\n`;
                                }
                            } else if (dialGrav === 'javascript' || dialGrav === 'js' || dialGrav === 'typescript') {
                                if (ult.acao === 'POPULATE_TEXT') {
                                    trechoGrav = `await web.smartFill(${descSmart}, ${JSON.stringify(String(ult.valor || ''))});\n`;
                                } else {
                                    trechoGrav = `await web.smartClick(${descSmart});\n`;
                                }
                            } else {
                                if (ult.acao === 'POPULATE_TEXT') {
                                    trechoGrav = `await web.smartFill(${descSmart}, ${JSON.stringify(String(ult.valor || ''))}); // @${ult.objetoId}\n`;
                                } else {
                                    trechoGrav = `await web.smartClick(${descSmart}); // @${ult.objetoId}\n`;
                                }
                            }
                            const taG = refEdGrav.txtEd;
                            const sG = taG.selectionStart ?? taG.value.length;
                            const eG = taG.selectionEnd ?? taG.value.length;
                            const antG = taG.value.slice(0, sG);
                            const depG = taG.value.slice(eG);
                            const nlPre = antG.length > 0 && !antG.endsWith('\n') ? '\n' : '';
                            taG.value = antG + nlPre + trechoGrav + depG;
                            const nPos = (antG + nlPre + trechoGrav).length;
                            try { taG.setSelectionRange(nPos, nPos); } catch (_) { }
                            if (!this._bufferEditorCodigo) this._bufferEditorCodigo = {};
                            this._bufferEditorCodigo[cmdVivo.id + '::md'] = taG.value;
                            this._renderizarGutterBreakpointsStudio();
                        }

                        let inserido = false;
                        if (Array.isArray(this._alvoListaGravador)) {
                            this._alvoListaGravador.push(passoNovo);
                            inserido = true;
                        } else {
                            const sel = this._resolverAlvoCaminho(cmdVivo.passos, this.caminhoLinhaSelecionada || this.caminhoLinhaEditando);
                            if (sel && sel.passo) {
                                const tpSel = String(sel.passo.acao || '').toUpperCase();
                                if (tpSel === 'IF_CONDITION') { sel.passo.entao = sel.passo.entao || []; sel.passo.entao.push(passoNovo); inserido = true; }
                                else if (tpSel === 'LOOP_WHILE' || tpSel === 'LOOP_FOREACH' || tpSel === 'LOOP_RANGE') { sel.passo.passos = sel.passo.passos || []; sel.passo.passos.push(passoNovo); inserido = true; }
                                else if (tpSel === 'TRY_CATCH' || tpSel === 'ERROR_BLOCK') { sel.passo.tentar = sel.passo.tentar || []; sel.passo.tentar.push(passoNovo); inserido = true; }
                                else { sel.listaPai.splice(sel.idx + 1, 0, passoNovo); inserido = true; }
                            }
                        }
                        if (!inserido) cmdVivo.passos.push(passoNovo);
                        this.marcarComandoSujo();
                        this.renderizar();
                    };
                    chrome.storage.onChanged.addListener(this._listenerGravadorStorage);
                }
                this.avisoTexto = '🔴 Gravador ativo! Clique em botões/campos na guia do sistema (se houver IF/Loop selecionado, grava direto dentro do bloco!).';
                this.avisoTipo = 'ok';
            } else {
                this.gravadorAcoesAtivo = false;
                this._alvoListaGravador = null;
                chrome.storage.local.set({ jusgovAutomateGravadorAtivo: false });
                chrome.tabs.query({}, (abas) => {
                    (abas || []).forEach((a) => {
                        if (a && a.id) _comEnviarAba(a.id, { acao: 'JUSGOV_GRAVADOR_ACOES_PARAR' }, () => { void chrome.runtime.lastError; });
                    });
                });
                this.avisoTexto = '⏹ Gravação encerrada. Revise os passos gerados e clique em Salvar (Ctrl+S).';
                this.avisoTipo = 'ok';
            }
            this.renderizar();
        }

        abrirMenuContextoPasso(clientX, clientY, passo, listaPassos, idx, caminhoBase, caminhoAtual, cmdRaiz, objsCtx, ctx) {
            const ant = document.getElementById('jusgov-studio-context-menu');
            if (ant) ant.remove();
            const chaveCaminho = JSON.stringify(caminhoAtual);
            this.caminhoLinhaSelecionada = chaveCaminho;
            const tipo = String(passo.acao || passo.tipo || 'PASSO').toUpperCase();
            const estaOff = Boolean(passo.desabilitado || passo.desativado);
            const editandoEsta = this.caminhoLinhaEditando === chaveCaminho;

            /* Menu de contexto ultra-compacto e funcional (ADR-017 / ADR-018), montado na raiz HTML */
            const menu = dom('div', {
                position: 'fixed', zIndex: '2147483647', minWidth: '258px', maxWidth: '305px',
                background: '#0f172a', border: '1px solid #38bdf8', borderRadius: '7px',
                padding: '4px', boxShadow: '0 10px 28px rgba(0,0,0,0.72)',
                fontFamily: 'Inter, system-ui, sans-serif', fontSize: '11px', color: '#f8fafc',
                display: 'flex', flexDirection: 'column', gap: '2px'
            });
            menu.id = 'jusgov-studio-context-menu';
            menu.setAttribute('data-jusgov-ignore', 'true');

            const fecharMenu = () => {
                menu.remove();
                document.removeEventListener('mousedown', fecharFora, true);
                document.removeEventListener('keydown', fecharEsc, true);
            };
            const fecharFora = (ev) => { if (!menu.contains(ev.target)) fecharMenu(); };
            const fecharEsc = (ev) => { if (ev && ev.key === 'Escape') fecharMenu(); };

            const addSep = () => menu.appendChild(dom('div', { height: '1px', background: '#1e293b', margin: '2px 2px' }));

            const criarChipAcao = (rotulo, cor, bg, tip, acaoFn, desab = false) => {
                const b = dom('button', {
                    border: '1px solid ' + (desab ? '#1e293b' : '#334155'),
                    background: desab ? '#0b1120' : (bg || '#1e293b'),
                    color: desab ? '#475569' : (cor || '#e2e8f0'),
                    borderRadius: '4px', padding: '2px 6px', fontSize: '10.5px', fontWeight: '700',
                    cursor: desab ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap', lineHeight: '1.25'
                }, rotulo);
                b.type = 'button';
                b.disabled = Boolean(desab);
                if (tip) b.title = tip;
                if (!desab) {
                    b.addEventListener('mouseenter', () => { b.style.filter = 'brightness(1.18)'; });
                    b.addEventListener('mouseleave', () => { b.style.filter = 'none'; });
                    b.addEventListener('click', (ev) => { ev.stopPropagation(); fecharMenu(); acaoFn(); });
                }
                return b;
            };

            const addLinhaSplit = (rotuloEsq, corEsq, acaoEsq, botoesDir = [], tipEsq = '') => {
                const row = dom('div', {
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px',
                    padding: '3px 6px', borderRadius: '4px'
                });
                const lbl = dom('span', {
                    color: corEsq || '#e2e8f0', fontWeight: '600',
                    cursor: typeof acaoEsq === 'function' ? 'pointer' : 'default',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1'
                }, rotuloEsq);
                if (tipEsq) lbl.title = tipEsq;
                if (typeof acaoEsq === 'function') {
                    lbl.addEventListener('click', (ev) => { ev.stopPropagation(); fecharMenu(); acaoEsq(); });
                    row.addEventListener('mouseenter', () => { row.style.background = '#1e293b'; });
                    row.addEventListener('mouseleave', () => { row.style.background = 'transparent'; });
                }
                const dirBox = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: '0' });
                botoesDir.forEach((bt) => { if (bt) dirBox.appendChild(bt); });
                row.append(lbl, dirBox);
                menu.appendChild(row);
            };

            /* 1) Linha principal: Editar Inspetor + atalhos rápidos (Abrir Sub-rotina / Gravar) */
            const acoesTopo = [];
            if (tipo === 'CALL_SUBFLOW' && passo.subfluxo && ctx) {
                acoesTopo.push(criarChipAcao('↗ Sub', '#a5b4fc', '#1e1b4b', `Abrir sub-rotina "${passo.subfluxo}"`, () => {
                    const achou = this.obterComandosContexto(ctx).find((c) => c.id === passo.subfluxo || c.nomePad === passo.subfluxo || c.nome === passo.subfluxo);
                    if (achou) this.abrirItemEmAba('editor_comando', achou.id, achou.nomePad || achou.id);
                }));
            }
            acoesTopo.push(criarChipAcao('🔴 Gravar', '#fca5a5', '#450a0a', 'Gravar ações da guia a partir desta posição', () => {
                const lAlvo = tipo === 'IF_CONDITION' ? (passo.entao = passo.entao || []) : ((tipo === 'LOOP_WHILE' || tipo === 'LOOP_DO_WHILE' || tipo === 'LOOP_FOREACH') ? (passo.passos = passo.passos || []) : null);
                this._alternarGravadorAcoesStudio(ctx, cmdRaiz, lAlvo);
            }));
            addLinhaSplit(
                editandoEsta ? '✎ Fechar inspetor' : '✎ Editar linha',
                '#38bdf8',
                () => { this.caminhoLinhaEditando = editandoEsta ? null : chaveCaminho; this.renderizar(); },
                acoesTopo,
                'Abrir ou fechar o inspetor de parâmetros desta instrução'
            );

            addSep();

            /* 2) Inserir instrução: [↓ Abaixo] [↑ Acima] alinhados à direita na mesma linha (sem IF específico) */
            const inserirPassoNaPos = (posDestino) => {
                this.empilharUndoComando();
                listaPassos.splice(posDestino, 0, { acao: 'CLICK', objeto: Object.keys(objsCtx || {})[0] || '' });
                const nv = JSON.stringify(caminhoBase.concat([posDestino]));
                this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
            };
            addLinhaSplit(
                'Inserir instrução',
                '#a7f3d0',
                () => inserirPassoNaPos(idx + 1),
                [
                    criarChipAcao('↓ Abaixo', '#6ee7b7', '#064e3b', 'Inserir nova instrução abaixo desta linha', () => inserirPassoNaPos(idx + 1)),
                    criarChipAcao('↑ Acima', '#7dd3fc', '#0c4a6e', 'Inserir nova instrução acima desta linha', () => inserirPassoNaPos(idx))
                ],
                'Inserir nova instrução abaixo ou acima desta linha'
            );

            /* 3) Inserção interna contextual (apenas quando a linha é IF, LOOP ou PARALLEL) */
            if (tipo === 'IF_CONDITION') {
                addLinhaSplit('Dentro do IF', '#cbd5e1', null, [
                    criarChipAcao('+ Então', '#4ade80', '#052e16', 'Adicionar passo no ramo verdadeiro (ENTÃO)', () => {
                        this.empilharUndoComando(); passo.entao = passo.entao || []; passo.entao.push({ acao: 'CLICK', objeto: '' });
                        const nv = JSON.stringify(caminhoAtual.concat(['entao', passo.entao.length - 1]));
                        this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
                    }),
                    criarChipAcao('+ Senão', '#fca5a5', '#450a0a', 'Adicionar passo no ramo falso (SENÃO)', () => {
                        this.empilharUndoComando(); passo.senao = passo.senao || []; passo.senao.push({ acao: 'WAIT_MS', ms: 300 });
                        const nv = JSON.stringify(caminhoAtual.concat(['senao', passo.senao.length - 1]));
                        this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
                    })
                ]);
            } else if (tipo === 'LOOP_WHILE' || tipo === 'LOOP_DO_WHILE' || tipo === 'LOOP_FOREACH' || tipo === 'LOOP_RANGE') {
                addLinhaSplit('Dentro do Loop', '#cbd5e1', null, [
                    criarChipAcao('+ Passo', '#fdba74', '#431407', 'Adicionar passo interno ao laço', () => {
                        this.empilharUndoComando(); passo.passos = passo.passos || []; passo.passos.push({ acao: 'WAIT_MS', ms: 300 });
                        const nv = JSON.stringify(caminhoAtual.concat(['passos', passo.passos.length - 1]));
                        this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
                    })
                ]);
            } else if (tipo === 'PARALLEL') {
                addLinhaSplit('Bloco Paralelo', '#cbd5e1', null, [
                    criarChipAcao('+ Ramo', '#fde68a', '#451a03', 'Adicionar novo ramo paralelo', () => {
                        this.empilharUndoComando(); passo.ramos = passo.ramos || []; passo.ramos.push([{ acao: 'WAIT_MS', ms: 200 }]);
                        this.marcarComandoSujo(); this.renderizar();
                    })
                ]);
            }

            /* 4) Envolver esta linha em 1 única faixa compacta (IF / Paralelo / Loop / Try) */
            addLinhaSplit('Envolver', '#cbd5e1', null, [
                criarChipAcao('🔀 IF', '#d8b4fe', '#2e1065', 'Envolver esta linha em condição IF (...)', () => {
                    this.empilharUndoComando();
                    const mov = clonar(passo), o0 = Object.keys(objsCtx || {})[0] || 'meuObjeto';
                    listaPassos[idx] = { acao: 'IF_CONDITION', fx: 'web.exists(obj.' + o0 + ')', condicao: { operador: 'existeElemento', objeto: o0 }, entao: [mov], senao: [] };
                    this.caminhoLinhaEditando = chaveCaminho; this.marcarComandoSujo(); this.renderizar();
                }),
                criarChipAcao('⚡ Par', '#fde68a', '#451a03', 'Envolver esta linha em Bloco Paralelo', () => {
                    this.empilharUndoComando();
                    listaPassos[idx] = { acao: 'PARALLEL', modo: 'allSettled', timeoutRamoMs: 20000, ramos: [[clonar(passo)], []] };
                    this.marcarComandoSujo(); this.renderizar();
                }),
                criarChipAcao('🔁 Loop', '#fdba74', '#431407', 'Envolver esta linha em laço while', () => {
                    this.empilharUndoComando();
                    listaPassos[idx] = { acao: 'LOOP_WHILE', fx: 'true', condicao: { fx: 'true' }, maxIteracoes: 20, passos: [clonar(passo)] };
                    this.caminhoLinhaEditando = chaveCaminho; this.marcarComandoSujo(); this.renderizar();
                }),
                criarChipAcao('🛡️ Try', '#93c5fd', '#172554', 'Envolver esta linha em bloco try / catch', () => {
                    this.empilharUndoComando();
                    listaPassos[idx] = { acao: 'TRY_CATCH', rotulo: 'BlocoSeguro', onError: 'continue', tentar: [clonar(passo)], varErro: 'v_Erro', capturar: [] };
                    this.marcarComandoSujo(); this.renderizar();
                })
            ]);

            addSep();

            /* 5) Mover + Barra utilitária compacta (Off/On, Duplicar, Mover ↑/↓, Excluir) */
            const barraUtil = dom('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', padding: '2px 4px' });
            const grpEsqU = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '4px' });
            grpEsqU.appendChild(criarChipAcao(estaOff ? '✓ Ativar' : '🚫 Off', estaOff ? '#34d399' : '#fbbf24', estaOff ? '#064e3b' : '#422006', estaOff ? 'Reabilitar esta instrução' : 'Desabilitar instrução (off) sem apagar', () => {
                this.empilharUndoComando(); passo.desabilitado = !estaOff; delete passo.desativado;
                this.marcarComandoSujo(); this.renderizar();
            }));
            grpEsqU.appendChild(criarChipAcao('⧉ Duplicar', '#e2e8f0', '#1e293b', 'Duplicar esta instrução logo abaixo', () => {
                this.empilharUndoComando(); listaPassos.splice(idx + 1, 0, clonar(passo));
                this.marcarComandoSujo(); this.renderizar();
            }));

            const grpDirU = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '3px' });
            grpDirU.appendChild(criarChipAcao('↑', '#e2e8f0', '#1e293b', 'Mover linha para cima', () => {
                this.empilharUndoComando(); const t = listaPassos[idx - 1]; listaPassos[idx - 1] = listaPassos[idx]; listaPassos[idx] = t;
                this.caminhoLinhaSelecionada = JSON.stringify(caminhoBase.concat([idx - 1])); this.marcarComandoSujo(); this.renderizar();
            }, idx <= 0));
            grpDirU.appendChild(criarChipAcao('↓', '#e2e8f0', '#1e293b', 'Mover linha para baixo', () => {
                this.empilharUndoComando(); const t = listaPassos[idx + 1]; listaPassos[idx + 1] = listaPassos[idx]; listaPassos[idx] = t;
                this.caminhoLinhaSelecionada = JSON.stringify(caminhoBase.concat([idx + 1])); this.marcarComandoSujo(); this.renderizar();
            }, idx >= listaPassos.length - 1));
            grpDirU.appendChild(criarChipAcao('🗑️', '#fca5a5', '#7f1d1d', 'Excluir esta instrução', () => {
                this.empilharUndoComando(); listaPassos.splice(idx, 1);
                this.caminhoLinhaEditando = null; this.caminhoLinhaSelecionada = null; this.marcarComandoSujo(); this.renderizar();
            }));

            barraUtil.append(grpEsqU, grpDirU);
            menu.appendChild(barraUtil);

            (document.documentElement || document.body).appendChild(menu);
            const rect = menu.getBoundingClientRect();
            menu.style.left = Math.max(8, Math.min(clientX, window.innerWidth - rect.width - 10)) + 'px';
            menu.style.top = Math.max(8, Math.min(clientY, window.innerHeight - rect.height - 10)) + 'px';
            setTimeout(() => {
                document.addEventListener('mousedown', fecharFora, true);
                document.addEventListener('keydown', fecharEsc, true);
            }, 10);
        }

        _montarPainelCodigoCondensado(cmd, objsCtx, ctx) {
            const box = dom('div', { background: '#020617', border: '1px solid #334155', borderRadius: '6px', overflow: 'hidden', fontFamily: 'Consolas, "Cascadia Code", monospace', fontSize: '11.5px' });
            const selInfo = this._resolverAlvoCaminho(cmd.passos, this.caminhoLinhaSelecionada || this.caminhoLinhaEditando);
            const cab = dom('div', { padding: '5px 8px', background: '#0b1120', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '5px' });
            const esqTb = dom('div', { display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' });
            esqTb.appendChild(dom('span', { color: '#94a3b8', fontSize: '10.5px', fontWeight: '700', marginRight: '4px' }, '☰ ALGORITMO'));
            if (selInfo) {
                const tpSel = String(selInfo.passo.acao || 'PASSO').toUpperCase();
                const chSel = JSON.stringify(selInfo.caminhoAtual);
                const estaOff = Boolean(selInfo.passo.desabilitado || selInfo.passo.desativado);
                esqTb.appendChild(this._pill('Sel: ' + tpSel, '#1e293b', '#38bdf8'));
                esqTb.appendChild(this._microBtn('✎ Editar', 'Abrir/fechar inspetor da linha selecionada', false, () => { this.caminhoLinhaEditando = this.caminhoLinhaEditando === chSel ? null : chSel; this.renderizar(); }, '#38bdf8'));
                esqTb.appendChild(this._microBtn('↑', 'Subir selecionada', selInfo.idx === 0, () => { this.empilharUndoComando(); const t = selInfo.listaPai[selInfo.idx - 1]; selInfo.listaPai[selInfo.idx - 1] = selInfo.listaPai[selInfo.idx]; selInfo.listaPai[selInfo.idx] = t; this.caminhoLinhaSelecionada = JSON.stringify(selInfo.caminhoBase.concat([selInfo.idx - 1])); this.marcarComandoSujo(); this.renderizar(); }));
                esqTb.appendChild(this._microBtn('↓', 'Descer selecionada', selInfo.idx >= selInfo.listaPai.length - 1, () => { this.empilharUndoComando(); const t = selInfo.listaPai[selInfo.idx + 1]; selInfo.listaPai[selInfo.idx + 1] = selInfo.listaPai[selInfo.idx]; selInfo.listaPai[selInfo.idx] = t; this.caminhoLinhaSelecionada = JSON.stringify(selInfo.caminhoBase.concat([selInfo.idx + 1])); this.marcarComandoSujo(); this.renderizar(); }));
                esqTb.appendChild(this._microBtn('+ Abaixo', 'Inserir passo abaixo', false, () => { this.empilharUndoComando(); selInfo.listaPai.splice(selInfo.idx + 1, 0, { acao: 'CLICK', objeto: Object.keys(objsCtx)[0] || '' }); const nv = JSON.stringify(selInfo.caminhoBase.concat([selInfo.idx + 1])); this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar(); }, '#34d399'));
                if (tpSel === 'IF_CONDITION') {
                    esqTb.appendChild(this._microBtn('+Então', 'Adicionar em ENTÃO', false, () => { this.empilharUndoComando(); selInfo.passo.entao = selInfo.passo.entao || []; selInfo.passo.entao.push({ acao: 'CLICK', objeto: '' }); const nv = JSON.stringify(selInfo.caminhoAtual.concat(['entao', selInfo.passo.entao.length - 1])); this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar(); }, '#4ade80'));
                    esqTb.appendChild(this._microBtn('+Senão', 'Adicionar em SENÃO', false, () => { this.empilharUndoComando(); selInfo.passo.senao = selInfo.passo.senao || []; selInfo.passo.senao.push({ acao: 'WAIT_MS', ms: 300 }); const nv = JSON.stringify(selInfo.caminhoAtual.concat(['senao', selInfo.passo.senao.length - 1])); this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar(); }, '#f87171'));
                } else if (tpSel === 'PARALLEL') {
                    esqTb.appendChild(this._microBtn('+Ramo', 'Adicionar ramo paralelo', false, () => { this.empilharUndoComando(); selInfo.passo.ramos = selInfo.passo.ramos || []; selInfo.passo.ramos.push([{ acao: 'WAIT_MS', ms: 200 }]); this.marcarComandoSujo(); this.renderizar(); }, '#fcd34d'));
                }
                esqTb.appendChild(this._microBtn('⧉', 'Duplicar selecionada', false, () => { this.empilharUndoComando(); selInfo.listaPai.splice(selInfo.idx + 1, 0, clonar(selInfo.passo)); this.marcarComandoSujo(); this.renderizar(); }));
                esqTb.appendChild(this._microBtn(estaOff ? '✓ Ativar' : '🚫 Off', 'Ativar/Desabilitar instrução selecionada', false, () => { this.empilharUndoComando(); selInfo.passo.desabilitado = !estaOff; delete selInfo.passo.desativado; this.marcarComandoSujo(); this.renderizar(); }, estaOff ? '#34d399' : '#fbbf24'));
                esqTb.appendChild(this._microBtn('×', 'Excluir linha selecionada', false, () => { this.empilharUndoComando(); selInfo.listaPai.splice(selInfo.idx, 1); this.caminhoLinhaSelecionada = null; this.caminhoLinhaEditando = null; this.marcarComandoSujo(); this.renderizar(); }, '#fca5a5'));
            } else {
                esqTb.appendChild(dom('span', { color: '#64748b', fontSize: '10px' }, '(Clique na linha p/ editar · Botão direito ou ⋮ p/ menu completo)'));
            }
            cab.appendChild(esqTb);
            const dirTb = dom('div', { display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' });
            dirTb.appendChild(this._microBtn('+ //', 'Inserir comentário de linha (//)', false, () => {
                this.empilharUndoComando(); cmd.passos.push({ acao: 'COMMENT', modo: 'linha', texto: 'Comentário' });
                const nv = JSON.stringify([cmd.passos.length - 1]); this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
            }, '#94a3b8'));
            dirTb.appendChild(this._microBtn('+ /* */', 'Inserir comentário de bloco (/* ... */)', false, () => {
                this.empilharUndoComando(); cmd.passos.push({ acao: 'COMMENT', modo: 'bloco', texto: 'Comentário de bloco' });
                const nv = JSON.stringify([cmd.passos.length - 1]); this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
            }, '#94a3b8'));
            dirTb.appendChild(this._microBtn('+ Linha no Fim', 'Adicionar instrução ao final', false, () => {
                this.empilharUndoComando(); cmd.passos.push({ acao: 'CLICK', objeto: Object.keys(objsCtx)[0] || '' });
                const nv = JSON.stringify([cmd.passos.length - 1]); this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
            }, '#38bdf8'));
            cab.appendChild(dirTb);
            box.appendChild(cab);

            // Barra contextual de selecao multipla (Ctrl+Click / Shift+Click)
            const selsMulti = Array.isArray(this.linhasSelecionadas) ? this.linhasSelecionadas : [];
            if (selsMulti.length > 0) {
                const alvosMulti = selsMulti
                    .map((ch) => ({ ch, info: this._resolverAlvoCaminho(cmd.passos, ch) }))
                    .filter((x) => x.info);
                if (alvosMulti.length > 0) {
                    const mesmoPai = alvosMulti.every((x) => x.info.listaPai === alvosMulti[0].info.listaPai);
                    const barraMulti = dom('div', {
                        padding: '4px 8px', background: '#172554', borderBottom: '1px solid #1d4ed8',
                        display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap'
                    });
                    barraMulti.appendChild(this._pill(`✓ ${alvosMulti.length} selecionada(s)`, '#1e3a8a', '#93c5fd'));
                    const envolverEm = (tipoEnv) => {
                        if (!mesmoPai) return;
                        this.empilharUndoComando();
                        const listaPai = alvosMulti[0].info.listaPai;
                        const indices = alvosMulti.map((x) => x.info.idx).sort((a, b) => a - b);
                        const primeiroIdx = indices[0];
                        const extraidos = indices.map((i) => listaPai[i]);
                        for (let k = indices.length - 1; k >= 0; k--) listaPai.splice(indices[k], 1);
                        let novoNo = null;
                        if (tipoEnv === 'GROUP') novoNo = { acao: 'GROUP', nome: 'Bloco', passos: extraidos };
                        else if (tipoEnv === 'IF_CONDITION') novoNo = { acao: 'IF_CONDITION', condicao: { operador: 'existeElemento', objeto: '' }, entao: extraidos, senao: [] };
                        else if (tipoEnv === 'LOOP_WHILE') novoNo = { acao: 'LOOP_WHILE', fx: 'true', maxIteracoes: 10, passos: extraidos };
                        else if (tipoEnv === 'TRY_CATCH') novoNo = { acao: 'TRY_CATCH', nome: 'Bloco Protegido', variavelErro: 'v_Erro', tentar: extraidos, capturar: [] };
                        else if (tipoEnv === 'PARALLEL') novoNo = { acao: 'PARALLEL', modo: 'allSettled', ramos: [extraidos] };
                        if (novoNo) listaPai.splice(primeiroIdx, 0, novoNo);
                        this.linhasSelecionadas = [];
                        this.caminhoLinhaSelecionada = JSON.stringify(alvosMulti[0].info.caminhoBase.concat([primeiroIdx]));
                        this.caminhoLinhaEditando = this.caminhoLinhaSelecionada;
                        this.marcarComandoSujo(); this.renderizar();
                    };
                    if (mesmoPai) {
                        barraMulti.appendChild(this._microBtn('📦 Bloco', 'Envolver selecionadas em Bloco organizacional', false, () => envolverEm('GROUP'), '#cbd5e1'));
                        barraMulti.appendChild(this._microBtn('🔀 IF', 'Envolver selecionadas em condicional IF', false, () => envolverEm('IF_CONDITION'), '#4ade80'));
                        barraMulti.appendChild(this._microBtn('🔁 WHILE', 'Envolver selecionadas em laço WHILE', false, () => envolverEm('LOOP_WHILE'), '#fb923c'));
                        barraMulti.appendChild(this._microBtn('🛡️ TRY', 'Envolver selecionadas em TRY/CATCH', false, () => envolverEm('TRY_CATCH'), '#34d399'));
                        barraMulti.appendChild(this._microBtn('⚡ PARALELO', 'Envolver selecionadas em ramo PARALELO', false, () => envolverEm('PARALLEL'), '#fcd34d'));
                    }
                    barraMulti.appendChild(this._microBtn('🚫 Off/On', 'Alternar desabilitado nas selecionadas', false, () => {
                        this.empilharUndoComando();
                        alvosMulti.forEach((x) => { const off = Boolean(x.info.passo.desabilitado || x.info.passo.desativado); x.info.passo.desabilitado = !off; delete x.info.passo.desativado; });
                        this.marcarComandoSujo(); this.renderizar();
                    }, '#fbbf24'));
                    if (mesmoPai) {
                        barraMulti.appendChild(this._microBtn('🗑️ Excluir', 'Excluir todas as linhas selecionadas', false, () => {
                            this.empilharUndoComando();
                            const listaPai = alvosMulti[0].info.listaPai;
                            const indices = alvosMulti.map((x) => x.info.idx).sort((a, b) => b - a);
                            indices.forEach((i) => listaPai.splice(i, 1));
                            this.linhasSelecionadas = []; this.caminhoLinhaSelecionada = null; this.caminhoLinhaEditando = null;
                            this.marcarComandoSujo(); this.renderizar();
                        }, '#fca5a5'));
                    }
                    barraMulti.appendChild(this._microBtn('✕ Limpar', 'Limpar seleção múltipla', false, () => { this.linhasSelecionadas = []; this.renderizar(); }, '#94a3b8'));
                    box.appendChild(barraMulti);
                }
            }

            /* ADR-085 (1a): Banner ao vivo de pausa + mapeamento linha<->passo na Visão Condensada */
            const VisClsC = (typeof window !== 'undefined' && window.JusGovOptionsAutomateVisual) || null;
            const mapaLinhasCond = (VisClsC && typeof VisClsC.mapearLinhasPassos === 'function')
                ? VisClsC.mapearLinhasPassos(cmd && cmd.passos)
                : new Map();
            this._mapaLinhasCondensadoAtual = mapaLinhasCond;

            const algoPauseBanner = dom('div', {
                display: 'none', alignItems: 'center', justifyContent: 'space-between', gap: '6px',
                padding: '4px 8px', background: 'rgba(245,158,11,0.18)', borderBottom: '1px solid #f59e0b',
                borderLeft: '3px solid #f59e0b', fontSize: '10.5px',
                fontFamily: '"Bahnschrift Condensed","Arial Narrow",Consolas,sans-serif', color: '#fde68a'
            });
            algoPauseBanner.id = 'studioAlgoPausedBanner';
            const algoPauseTxt = dom('span', { fontWeight: '700', flex: '1', cursor: 'pointer' }, '');
            algoPauseTxt.addEventListener('click', () => this._atualizarDestaqueCondensadoLiveStudio(true));
            const algoPauseBtns = dom('div', { display: 'inline-flex', gap: '4px', flexShrink: '0' });
            algoPauseBtns.append(
                this._btnIde('⏭ Linha', '#1d4ed8', '#ffffff', () => { if (this._studioBus) this._studioBus.send('Debugger.stepOver', {}).catch(() => { }); }),
                this._btnIde('⬇ Entrar', '#1d4ed8', '#ffffff', () => { if (this._studioBus) this._studioBus.send('Debugger.stepInto', {}).catch(() => { }); }),
                this._btnIde('▶ Cont.', '#059669', '#ffffff', () => { if (this._studioBus) this._studioBus.send('Debugger.resume', {}).catch(() => { }); })
            );
            algoPauseBanner.append(algoPauseTxt, algoPauseBtns);
            box.appendChild(algoPauseBanner);

            const contadorRef = { num: 0 };
            this._renderizarBlocoLinhas(box, cmd.passos, [], 0, contadorRef, cmd, objsCtx, ctx);
            if (cmd.passos.length === 0) box.appendChild(dom('div', { padding: '12px', color: '#64748b' }, '// Algoritmo vazio - clique em "+ Linha no Fim" ou "🔴 Gravar Ações".'));
            this._studioCondensadoLiveRef = { box, algoPauseBanner, algoPauseTxt, mapaLinhas: mapaLinhasCond, cmdId: String((cmd && cmd.id) || '') };
            if (this._studioDebugPausaLive) setTimeout(() => this._atualizarDestaqueCondensadoLiveStudio(false), 0);
            return box;
        }

        _obterObjetosDesabilitadosDaLinha(passo, objsCtx) {
            if (!passo || typeof passo !== 'object' || !objsCtx) return [];
            const ids = new Set();
            const addId = (bruto) => {
                const s = String(bruto || '').trim().replace(/^obj\./i, '');
                if (!s || s === '__page__') return;
                const m = s.match(/^([A-Za-z0-9_$-]+)(?:\[[^\]]+\]|\.(?:first|primeiro|second|segundo|last|ultimo))?$/i);
                ids.add(m ? m[1] : s);
            };
            addId(passo.objeto);
            addId(passo.objetoVerificar);
            addId(passo.objetoAcao);
            addId(passo.objetoMenu);
            const varrerCond = (c) => {
                if (!c || typeof c !== 'object') return;
                addId(c.objeto);
                if (typeof c.fx === 'string') (c.fx.match(/\bobj\.([A-Za-z0-9_$-]+)/g) || []).forEach(addId);
                if (Array.isArray(c.regras)) c.regras.forEach(varrerCond);
            };
            varrerCond(passo.condicao);
            [passo.fx, passo.expressao].forEach((tx) => {
                if (typeof tx === 'string') (tx.match(/\bobj\.([A-Za-z0-9_$-]+)/g) || []).forEach(addId);
            });
            return Array.from(ids).filter((id) => objsCtx[id] && (objsCtx[id].desabilitado || objsCtx[id].desativado));
        }

        _renderizarBlocoLinhas(container, listaPassos, caminhoBase, nivel, contadorRef, cmdRaiz, objsCtx, ctx) {
            if (!Array.isArray(listaPassos)) return;
            listaPassos.forEach((passo, idx) => {
                contadorRef.num += 1;
                const numStr = String(contadorRef.num).padStart(2, '0');
                const caminhoAtual = caminhoBase.concat([idx]);
                const chaveCaminho = JSON.stringify(caminhoAtual);
                const editandoEsta = this.caminhoLinhaEditando === chaveCaminho;
                const multiSelEsta = Array.isArray(this.linhasSelecionadas) && this.linhasSelecionadas.includes(chaveCaminho);
                const selecionadaEsta = editandoEsta || multiSelEsta || this.caminhoLinhaSelecionada === chaveCaminho;
                const tipo = String(passo.acao || passo.tipo || 'PASSO').toUpperCase();
                const infoAcao = this.obterMetaAcao(tipo);
                const estaDesabPropria = Boolean(passo.desabilitado || passo.desativado);
                const objsSuspensos = this._obterObjetosDesabilitadosDaLinha(passo, objsCtx);
                const estaSuspensaPorObj = objsSuspensos.length > 0;
                const estaDesab = estaDesabPropria || estaSuspensaPorObj;

                const row = dom('div', {
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', padding: '3.5px 8px',
                    borderBottom: '1px solid #0f172a', borderLeft: selecionadaEsta ? '3px solid #38bdf8' : '3px solid transparent',
                    background: editandoEsta ? '#1e293b' : (selecionadaEsta ? '#0f1a2e' : 'transparent'),
                    opacity: estaDesab ? '0.48' : '1', cursor: 'pointer'
                });
                row.draggable = true;
                row.addEventListener('dragstart', (ev) => { this.arrastandoPasso = { lista: listaPassos, idx }; if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move'; });
                row.addEventListener('dragover', (ev) => { if (this.arrastandoPasso && this.arrastandoPasso.lista === listaPassos) { ev.preventDefault(); row.style.borderTop = '2px solid #38bdf8'; } });
                row.addEventListener('dragleave', () => { row.style.borderTop = ''; });
                row.addEventListener('drop', (ev) => {
                    row.style.borderTop = '';
                    if (!this.arrastandoPasso || this.arrastandoPasso.lista !== listaPassos) return;
                    ev.preventDefault(); const de = this.arrastandoPasso.idx; this.arrastandoPasso = null;
                    if (de === idx) return;
                    this.empilharUndoComando(); const movido = listaPassos.splice(de, 1)[0]; listaPassos.splice(idx, 0, movido);
                    this.marcarComandoSujo(); this.renderizar();
                });
                row.addEventListener('contextmenu', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.abrirMenuContextoPasso(ev.clientX, ev.clientY, passo, listaPassos, idx, caminhoBase, caminhoAtual, cmdRaiz, objsCtx, ctx); });

                const infoLnCond = this._mapaLinhasCondensadoAtual ? this._mapaLinhasCondensadoAtual.get(chaveCaminho) : null;
                const lnCondIni = infoLnCond ? infoLnCond.linhaInicio : contadorRef.num;
                const lnCondFim = infoLnCond ? infoLnCond.linhaFim : lnCondIni;
                row.dataset.studioCondLinha = String(lnCondIni);
                row.dataset.studioCondLinhaFim = String(lnCondFim);
                row.dataset.studioCondCaminho = chaveCaminho;

                const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', minWidth: '0', flex: '1' });
                const temBpCond = Boolean(this._studioBreakpointsSet && this._studioBreakpointsSet.has(lnCondIni));
                const btnBpCond = document.createElement('button');
                btnBpCond.type = 'button';
                btnBpCond.className = 'studio-fluxo-bp-chip' + (temBpCond ? ' has-bp' : '');
                btnBpCond.dataset.studioCondBpLinha = String(lnCondIni);
                btnBpCond.textContent = (temBpCond ? '● ' : '') + String(lnCondIni).padStart(2, '0');
                btnBpCond.title = `Linha ${lnCondIni} — clique para ${temBpCond ? 'remover' : 'marcar'} breakpoint sincronizado`;
                btnBpCond.addEventListener('click', (evBpC) => {
                    evBpC.stopPropagation();
                    this._alternarBreakpointStudio(lnCondIni);
                });
                esq.appendChild(btnBpCond);
                if (nivel > 0) esq.appendChild(dom('span', { color: '#334155', whiteSpace: 'pre' }, '│ '.repeat(nivel)));
                esq.appendChild(dom('span', { color: infoAcao.cor, fontWeight: '700', minWidth: '58px', flexShrink: '0', textDecoration: estaDesab ? 'line-through' : 'none' }, infoAcao.tag));
                const exprSpan = this._formatarExpressaoLinha(passo, tipo, ctx, objsCtx);
                if (estaDesab) exprSpan.style.textDecoration = 'line-through';
                esq.appendChild(exprSpan);
                if (estaSuspensaPorObj) {
                    const badgeSusp = dom('span', {
                        padding: '1px 5px', borderRadius: '4px', fontSize: '9.5px', fontWeight: '700',
                        background: '#451a03', color: '#fbbf24', border: '1px solid #b45309', flexShrink: '0'
                    }, '⏸ obj off: ' + objsSuspensos.map((i) => '@' + i).join(', '));
                    badgeSusp.title = tipo === 'IF_CONDITION'
                        ? 'Objeto desabilitado: IF avalia teste com objeto ausente e segue no ramo ENTÃO (true) ou SENÃO (false).'
                        : 'Objeto desabilitado: esta linha fica suspensa e continua na próxima ação.';
                    esq.appendChild(badgeSusp);
                }
                if (passo.comentario && tipo !== 'COMMENT') {
                    const spanCom = dom('span', {
                        marginLeft: 'auto', paddingLeft: '10px', color: '#64748b', fontStyle: 'italic',
                        fontSize: '10.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '38%'
                    }, '// ' + String(passo.comentario));
                    spanCom.title = '// ' + String(passo.comentario);
                    esq.appendChild(spanCom);
                }
                esq.addEventListener('click', (ev) => {
                    if (ev && (ev.ctrlKey || ev.metaKey)) {
                        if (!Array.isArray(this.linhasSelecionadas)) this.linhasSelecionadas = [];
                        const pos = this.linhasSelecionadas.indexOf(chaveCaminho);
                        if (pos >= 0) this.linhasSelecionadas.splice(pos, 1);
                        else this.linhasSelecionadas.push(chaveCaminho);
                        this._ultimaLinhaClicada = { lista: listaPassos, caminhoBase, idx };
                        this.renderizar();
                        return;
                    }
                    if (ev && ev.shiftKey && this._ultimaLinhaClicada && this._ultimaLinhaClicada.lista === listaPassos) {
                        const a = Math.min(this._ultimaLinhaClicada.idx, idx);
                        const b = Math.max(this._ultimaLinhaClicada.idx, idx);
                        this.linhasSelecionadas = [];
                        for (let k = a; k <= b; k++) this.linhasSelecionadas.push(JSON.stringify(caminhoBase.concat([k])));
                        this.renderizar();
                        return;
                    }
                    this.linhasSelecionadas = [];
                    this._ultimaLinhaClicada = { lista: listaPassos, caminhoBase, idx };
                    this.caminhoLinhaSelecionada = chaveCaminho;
                    this.caminhoLinhaEditando = editandoEsta ? null : chaveCaminho;
                    this.renderizar();
                });

                const ctrl = dom('div', { display: 'flex', gap: '3px', flexShrink: '0', alignItems: 'center' });
                ctrl.appendChild(this._microBtn(estaDesabPropria ? '🚫' : '✓', estaDesabPropria ? 'Reabilitar instrução (remover off)' : 'Desabilitar instrução sem apagar (off)', false, (ev) => {
                    ev.stopPropagation(); this.empilharUndoComando(); passo.desabilitado = !estaDesabPropria; delete passo.desativado; this.marcarComandoSujo(); this.renderizar();
                }, estaDesabPropria ? '#94a3b8' : '#34d399'));
                ctrl.appendChild(this._microBtn('⋮', 'Menu de ações (ou clique com botão direito)', false, (ev) => {
                    ev.stopPropagation(); const r = ev.currentTarget.getBoundingClientRect();
                    this.abrirMenuContextoPasso(r.left, r.bottom + 2, passo, listaPassos, idx, caminhoBase, caminhoAtual, cmdRaiz, objsCtx, ctx);
                }, '#cbd5e1'));

                row.appendChild(esq); row.appendChild(ctrl); container.appendChild(row);
                if (editandoEsta) container.appendChild(this._renderizarInspetorLinha(passo, objsCtx, ctx));

                if (tipo === 'IF_CONDITION') {
                    if (Array.isArray(passo.entao) && passo.entao.length > 0) {
                        container.appendChild(dom('div', { padding: '1px 8px 1px ' + (34 + nivel * 14) + 'px', color: '#4ade80', fontSize: '10.5px' }, '↳ ENTÃO:'));
                        this._renderizarBlocoLinhas(container, passo.entao, caminhoAtual.concat(['entao']), nivel + 1, contadorRef, cmdRaiz, objsCtx, ctx);
                    }
                    if (Array.isArray(passo.senao) && passo.senao.length > 0) {
                        container.appendChild(dom('div', { padding: '1px 8px 1px ' + (34 + nivel * 14) + 'px', color: '#f87171', fontSize: '10.5px' }, '↳ SENÃO:'));
                        this._renderizarBlocoLinhas(container, passo.senao, caminhoAtual.concat(['senao']), nivel + 1, contadorRef, cmdRaiz, objsCtx, ctx);
                    }
                } else if ((tipo === 'LOOP_WHILE' || tipo === 'LOOP_DO_WHILE' || tipo === 'LOOP_FOREACH' || tipo === 'LOOP_RANGE' || tipo === 'REGION' || tipo === 'GROUP' || tipo === 'RETRY_BLOCK' || tipo === 'TAB_SCOPE' || tipo === 'ONCE_PER_KEY') && Array.isArray(passo.passos) && passo.passos.length > 0) {
                    this._renderizarBlocoLinhas(container, passo.passos, caminhoAtual.concat(['passos']), nivel + 1, contadorRef, cmdRaiz, objsCtx, ctx);
                } else if (tipo === 'TRY_CATCH' || tipo === 'ERROR_BLOCK') {
                    if (Array.isArray(passo.tentar) && passo.tentar.length > 0) {
                        container.appendChild(dom('div', { padding: '1px 8px 1px ' + (34 + nivel * 14) + 'px', color: '#34d399', fontSize: '10.5px' }, '↳ 🛡️ TENTAR (' + (passo.nome || 'TRY') + '):'));
                        this._renderizarBlocoLinhas(container, passo.tentar, caminhoAtual.concat(['tentar']), nivel + 1, contadorRef, cmdRaiz, objsCtx, ctx);
                    }
                    if (Array.isArray(passo.capturar) && passo.capturar.length > 0) {
                        container.appendChild(dom('div', { padding: '1px 8px 1px ' + (34 + nivel * 14) + 'px', color: '#fbbf24', fontSize: '10.5px' }, '↳ ⚠ CAPTURAR ERRO (' + (passo.variavelErro || 'v_Erro') + '):'));
                        this._renderizarBlocoLinhas(container, passo.capturar, caminhoAtual.concat(['capturar']), nivel + 1, contadorRef, cmdRaiz, objsCtx, ctx);
                    }
                } else if (tipo === 'FALLBACK_CHAIN' && Array.isArray(passo.ramos)) {
                    passo.ramos.forEach((ramo, idxR) => {
                        const arrR = Array.isArray(ramo) ? ramo : [];
                        container.appendChild(dom('div', { padding: '1px 8px 1px ' + (34 + nivel * 14) + 'px', color: '#fbbf24', fontSize: '10.5px' }, (idxR === 0 ? '↳ 🛟 TENTATIVA #1:' : ('↳ 🛟 FAILBACK #' + (idxR + 1) + ':'))));
                        this._renderizarBlocoLinhas(container, arrR, caminhoAtual.concat(['ramos', idxR]), nivel + 1, contadorRef, cmdRaiz, objsCtx, ctx);
                    });
                } else if (tipo === 'PARALLEL' && Array.isArray(passo.ramos)) {
                    passo.ramos.forEach((ramo, idxR) => {
                        const arrR = Array.isArray(ramo) ? ramo : [];
                        container.appendChild(dom('div', { padding: '1px 8px 1px ' + (34 + nivel * 14) + 'px', color: '#f59e0b', fontSize: '10.5px' }, '↳ ⚡ RAMO PARALELO #' + (idxR + 1) + ':'));
                        this._renderizarBlocoLinhas(container, arrR, caminhoAtual.concat(['ramos', idxR]), nivel + 1, contadorRef, cmdRaiz, objsCtx, ctx);
                    });
                } else if (tipo === 'SWITCH' && Array.isArray(passo.casos)) {
                    passo.casos.forEach((cs, idxC) => {
                        const rotCaso = cs.tipo === 'padrao' ? 'default:' : ('case ' + (cs.tipo === 'contem' ? '~' : (cs.tipo === 'comecacom' ? '^' : '')) + '"' + (cs.valor || '') + '":');
                        container.appendChild(dom('div', { padding: '1px 8px 1px ' + (34 + nivel * 14) + 'px', color: '#c084fc', fontSize: '10.5px' }, '↳ ' + rotCaso));
                        this._renderizarBlocoLinhas(container, cs.passos || [], caminhoAtual.concat(['casos', idxC, 'passos']), nivel + 1, contadorRef, cmdRaiz, objsCtx, ctx);
                    });
                }
            });
        }

        _formatarExpressaoLinha(p, tipo, ctx, objsCtx) {
            const span = dom('span', { color: '#e2e8f0' });
            const mapaObjs = objsCtx || (ctx ? this.obterObjetosContexto(ctx) : {});
            /* ADR-021: Helpers visuais de sigilos canônicos ($Variavel, @Objeto, #Janela, %Evento, funcao()) */
            const fmtVar = (nm) => { const s = String(nm || '').trim().replace(/^\$/, ''); return s ? ('$' + s) : ''; };
            const fmtJan = (nm) => { const s = String(nm || '').trim().replace(/^#_?/, ''); return s ? ('#_' + s) : ''; };
            const fmtEvt = (nm) => { const s = String(nm || '').trim().replace(/^%_?/, ''); return s ? ('%_' + s) : ''; };
            const linkObj = (idObjRaw) => {
                const idObj = String(idObjRaw || '?').trim().replace(/^@_?/, '').replace(/^obj\./i, '');
                const b = dom('span', {
                    color: '#38bdf8',
                    background: 'rgba(56, 189, 248, 0.12)',
                    padding: '0 4px',
                    borderRadius: '3px',
                    cursor: 'pointer',
                    margin: '0 2px',
                    fontWeight: '600'
                }, '@' + idObj);
                const defO = mapaObjs[idObj];
                const selsO = defO ? this.normalizarSeletores(defO).map((s) => '[' + s.tipo + '] ' + s.expressao).join('\n') : '';
                b.title = 'Clique para abrir objeto "' + idObj + '"' + (selsO ? '\n' + selsO : '');
                b.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    this.abrirItemEmAba('editor_objeto', idObj, idObj);
                });
                return b;
            };

            if (tipo === 'CLICK' || tipo === 'CLICK_IF_UNCHECKED') {
                span.appendChild(linkObj(p.objeto || '?'));
            } else if (tipo === 'POPULATE_TEXT') {
                span.appendChild(linkObj(p.objeto || '?'));
                span.appendChild(dom('span', { color: '#fde047' }, ' <= "' + (p.texto || '') + '"'));
            } else if (tipo === 'GET_ELEMENT_DETAIL') {
                span.appendChild(linkObj(p.objeto || '?'));
                span.appendChild(dom('span', { color: '#94a3b8' }, '.' + (p.atributo || 'Own Text') + ' -> '));
                span.appendChild(dom('span', { color: '#a3e635', fontWeight: '600' }, fmtVar(p.variavelDestino || '')));
            } else if (tipo === 'WAIT_ELEMENT' || tipo === 'WAIT_NOT_ELEMENT') {
                span.appendChild(linkObj(p.objeto || '?'));
                span.appendChild(dom('span', { color: '#64748b' }, ' (' + (p.timeoutMs || 10000) + 'ms)'));
            } else if (tipo === 'WAIT_MS') {
                span.appendChild(dom('span', { color: '#cbd5e1' }, 'wait(' + (p.ms !== undefined ? p.ms : 0) + ' ms)'));
            } else if (tipo === 'SET_STATUS') {
                const s1 = p.status ? 'status="' + p.status + '" ' : '';
                const s2 = p.substatus ? 'sub="' + p.substatus + '"' : (p.texto ? '"' + p.texto + '"' : '');
                span.appendChild(dom('span', { color: '#6ee7b7' }, s1 + s2));
            } else if (tipo === 'TAB_CHECK_MATCH') {
                span.appendChild(dom('span', { color: '#94a3b8' }, 'guia("' + (p.padraoUrl || '') + '") '));
                if (p.objetoVerificar) span.appendChild(linkObj(p.objetoVerificar));
                span.appendChild(dom('span', { color: '#fde047' }, ' ' + (p.modoMatch || 'igual') + ' "' + (p.textoEsperado || '') + '" -> ' + (p.variavelDestino || '')));
            } else if (tipo === 'TAB_ACTION_MATCH') {
                span.appendChild(dom('span', { color: '#94a3b8' }, 'guia("' + (p.padraoUrl || '') + '", ' + (p.modoMatch || '') + ') => ' + (p.acaoNaAba || '') + ' '));
                if (p.objetoAcao) span.appendChild(linkObj(p.objetoAcao));
                if (p.textoPreencher) span.appendChild(dom('span', { color: '#fde047' }, ' <= "' + p.textoPreencher + '"'));
            } else if (tipo === 'IF_CONDITION' || tipo === 'LOOP_WHILE' || tipo === 'LOOP_DO_WHILE') {
                const c = p.condicao || {};
                const exprFx = String(p.fx || c.fx || '').trim();
                const pre = (tipo === 'LOOP_WHILE' || tipo === 'LOOP_DO_WHILE') ? ((tipo === 'LOOP_DO_WHILE' ? 'do..while ' : '') + '[máx ' + (p.maxIteracoes || 10) + 'x] ') : '';
                if (pre) span.appendChild(dom('span', { color: '#fb923c', fontWeight: '600' }, pre));
                if (exprFx) {
                    const partesObj = exprFx.split(/(?:\bobj\.|@)([A-Za-z0-9_-]+)\b/g);
                    for (let k = 0; k < partesObj.length; k++) {
                        if (k % 2 === 1) span.appendChild(linkObj(partesObj[k]));
                        else if (partesObj[k]) span.appendChild(dom('span', { color: '#e9d5ff' }, partesObj[k]));
                    }
                } else if (c.operador === 'existeElemento' || c.operador === 'naoExisteElemento') {
                    span.appendChild(dom('span', { color: '#d8b4fe' }, c.operador === 'naoExisteElemento' ? '!web.exists(' : 'web.exists('));
                    span.appendChild(linkObj(c.objeto || '?'));
                    span.appendChild(dom('span', { color: '#d8b4fe' }, ')'));
                } else if (c.operador === 'truthy' || c.operador === 'falsy') {
                    span.appendChild(dom('span', { color: '#e9d5ff' }, (c.operador === 'falsy' ? '!' : '') + (c.variavel || '(definir variável)')));
                } else if (c.variavel || c.texto || c.objeto) {
                    if (c.objeto) span.appendChild(linkObj(c.objeto));
                    else span.appendChild(dom('span', { color: '#f8fafc' }, c.variavel || c.texto || ''));
                    const mapaSimb = { igual: '==', diferente: '!=', maior: '>', menor: '<', contem: 'contém' };
                    span.appendChild(dom('span', { color: '#d8b4fe' }, ' ' + (mapaSimb[c.operador] || c.operador || '==') + ' '));
                    span.appendChild(dom('span', { color: '#fde047' }, JSON.stringify(c.direita !== undefined ? c.direita : '')));
                } else {
                    span.appendChild(dom('span', { color: '#94a3b8', fontStyle: 'italic' }, '(clique para definir condição)'));
                }
            } else if (tipo === 'SET_VAR') {
                span.appendChild(dom('span', { color: '#a3e635', fontWeight: '600' }, fmtVar(p.variavel || '') + ' = ' + JSON.stringify(p.valor)));
            } else if (tipo === 'CALL_SUBFLOW') {
                const ehExt = p.escopoChamada === 'externa' || (p.contextoAlvo && ctx && p.contextoAlvo !== ctx.id);
                const badgeEsc = ehExt ? ('🌐 ' + (p.contextoAlvo || 'ext') + '::') : '⚡ ';
                const rotSubFn = String(p.subfluxo || '?').replace(/\(\)\s*$/, '') + '()';
                const lkSub = dom('span', { color: ehExt ? '#fbbf24' : '#818cf8', fontWeight: '700', textDecoration: 'underline', cursor: 'pointer' }, badgeEsc + rotSubFn);
                lkSub.title = 'Clique para abrir a sub-rotina';
                lkSub.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    const ctxDest = ehExt && p.contextoAlvo ? this.obterContexto(p.contextoAlvo) : ctx;
                    if (ctxDest) {
                        const achou = this.obterComandosContexto(ctxDest).find((c) => c.id === p.subfluxo || c.nomePad === p.subfluxo || c.nome === p.subfluxo);
                        if (achou) {
                            if (ctxDest.id !== ctx.id) this.entrarNoContexto(ctxDest.id);
                            this.abrirItemEmAba('editor_comando', achou.id, achou.nomePad || achou.id);
                        }
                    }
                });
                span.appendChild(lkSub);
                if (p.variavelRetorno || p.variavelDestino) {
                    span.appendChild(dom('span', { color: '#34d399', fontWeight: '600' }, ' -> ' + fmtVar(p.variavelRetorno || p.variavelDestino)));
                }
            } else if (tipo === 'RETURN') {
                span.appendChild(dom('span', { color: '#c4b5fd' }, 'retornar ' + (p.variavel ? ('$' + p.variavel) : JSON.stringify(p.valor !== undefined ? p.valor : ''))));
            } else if (tipo === 'TRY_CATCH') {
                span.appendChild(dom('span', { color: '#6ee7b7' }, 'tentar(' + ((p.tentar && p.tentar.length) || 0) + ') / capturar(' + (p.variavelErro || '_ErroCapturado') + ': ' + ((p.capturar && p.capturar.length) || 0) + ')'));
            } else if (tipo === 'PARALLEL') {
                span.appendChild(dom('span', { color: '#fcd34d' }, (p.modo || 'allSettled') + ' · ' + ((p.ramos && p.ramos.length) || 0) + ' ramo(s) simultâneo(s)' + (p.variavelResultados ? (' -> ' + p.variavelResultados) : '')));
            } else if (tipo === 'GLOBAL_GET') {
                span.appendChild(dom('span', { color: '#fbbf24', fontWeight: '700' }, p.variavel || '?'));
                if (p.aguardarMudanca) span.appendChild(dom('span', { color: '#38bdf8' }, ' [aguardar mudança]'));
                if (p.chaveAcesso) span.appendChild(dom('span', { color: '#fde047' }, ' 🔑'));
                if (p.variavelDestino) span.appendChild(dom('span', { color: '#34d399' }, ' -> ' + p.variavelDestino));
                if (p.variavelMetadados) span.appendChild(dom('span', { color: '#94a3b8' }, ' (meta: ' + p.variavelMetadados + ')'));
            } else if (tipo === 'GLOBAL_SET') {
                const opEsc = p.operacaoEscrita && p.operacaoEscrita !== 'definir' ? (' [' + p.operacaoEscrita + '] ') : ' <= ';
                span.appendChild(dom('span', { color: '#fbbf24', fontWeight: '700' }, p.variavel || '?'));
                span.appendChild(dom('span', { color: '#fde047' }, opEsc + JSON.stringify(p.valor !== undefined ? p.valor : '')));
                if (p.chaveAcesso) span.appendChild(dom('span', { color: '#fde047' }, ' 🔑'));
                if (p.variavelDestino) span.appendChild(dom('span', { color: '#34d399' }, ' -> ' + p.variavelDestino));
            } else if (tipo === 'SEMAPHORE_ACQUIRE' || tipo === 'SEMAPHORE_RELEASE') {
                const txtEsc = (p.escopo || 'global') + '::' + (p.variavel || '?');
                span.appendChild(dom('span', { color: tipo === 'SEMAPHORE_ACQUIRE' ? '#fca5a5' : '#86efac', fontWeight: '700' }, txtEsc));
                if (p.chaveAcesso) span.appendChild(dom('span', { color: '#fde047' }, ' 🔑'));
            } else if (tipo === 'REGEX_PARSE' || tipo === 'REGEX_REPLACE') {
                span.appendChild(dom('span', { color: '#f472b6' }, (p.variavelFonte || '') + ' /' + (p.padrao || '') + '/ -> ' + (p.variavelDestino || '')));
            } else if (tipo === 'COMMENT') {
                span.appendChild(dom('span', { color: '#64748b', fontStyle: 'italic' }, '// ' + (p.texto || '')));
            } else if (tipo === 'READ_SUBTELA_STATES') {
                span.appendChild(dom('span', { color: '#38bdf8' }, 'subtela.read(' + fmtJan(p.subtelaId || '') + ')'));
            } else if (tipo === 'BIND_VAR_DOM') {
                span.appendChild(dom('span', { color: '#22d3ee', fontWeight: '700' }, fmtVar(p.variavel || '?') + ' <- '));
                span.appendChild(linkObj((p.objeto || '?') + (p.indice ? '[' + p.indice + ']' : '')));
                span.appendChild(dom('span', { color: '#fde68a' }, '.' + (p.propriedade || 'Text') + ' @ ' + (p.eventos || 'auto')));
            } else if (tipo === 'BROWSER_ACTION') {
                span.appendChild(dom('span', { color: '#38bdf8' }, 'browser.' + (p.metodo || 'url') + '(' + (p.alvo || '') + ')' + (p.variavelDestino ? (' -> ' + p.variavelDestino) : '')));
            } else if (tipo === 'MATRIX_OP') {
                span.appendChild(dom('span', { color: '#2dd4bf' }, 'matrix.' + (p.op || 'get') + '(' + (p.nome || '') + (Array.isArray(p.chaves) && p.chaves.length ? (', [' + p.chaves.join('][') + ']') : '') + ')' + (p.variavelDestino ? (' -> ' + p.variavelDestino) : '')));
            } else if (tipo === 'EVAL_EXPRESSION') {
                span.appendChild(dom('span', { color: '#a3e635', fontWeight: '600' }, fmtVar(p.variavel || '?') + ' = '));
                span.appendChild(dom('span', { color: '#fde68a' }, p.expressao || p.fx || ''));
            } else if (tipo === 'VAR_INC' || tipo === 'VAR_DEC') {
                span.appendChild(dom('span', { color: '#a3e635', fontWeight: '600' }, fmtVar(p.variavel || '?') + (tipo === 'VAR_INC' ? ' += ' : ' -= ') + (p.valor !== undefined ? p.valor : 1)));
            } else if (tipo === 'TABLE_LOOKUP') {
                span.appendChild(dom('span', { color: '#2dd4bf' }, 'table.' + (p.tabela || '?') + '.lookup("' + (p.colunaBusca || '') + '" ' + (p.operador || '==') + ' "' + (p.valorBusca || '') + '")' + (p.destinoEncontrada ? (' -> ' + p.destinoEncontrada) : '')));
            } else if (tipo === 'WEB_READ_ALL') {
                span.appendChild(linkObj(p.objeto || '?'));
                span.appendChild(dom('span', { color: '#38bdf8' }, '[todos].' + (p.atributo || 'Own Text') + ' -> ' + (p.variavelDestino || '')));
            } else if (tipo === 'WEB_CLICK_MATCHING') {
                span.appendChild(linkObj(p.objeto || '?'));
                span.appendChild(dom('span', { color: '#fde047' }, ' [' + (p.atributo || 'title') + ' ~ /' + (p.regex || '') + '/]'));
            } else if (tipo === 'CLICK_LINK') {
                span.appendChild(linkObj(p.objetoMenu || p.objeto || '?'));
                span.appendChild(dom('span', { color: '#fde047' }, ' texto="' + (p.texto || '') + '"'));
            } else if (tipo === 'HOVER_ELEMENT') {
                span.appendChild(linkObj(p.objeto || '?'));
            } else if (tipo === 'SEND_KEYS') {
                span.appendChild(dom('span', { color: '#facc15' }, 'tecla("' + (p.tecla || 'Enter') + '") '));
                if (p.objeto) span.appendChild(linkObj(p.objeto));
            } else if (tipo === 'WAIT_WEB_CONTENT') {
                span.appendChild(dom('span', { color: '#cbd5e1' }, 'aguardar "' + (p.texto || '') + '" (' + (p.timeoutMs || 10000) + 'ms)'));
            } else if (tipo === 'IF_WEB_CONTAINS') {
                span.appendChild(dom('span', { color: '#c084fc' }, 'web.contains("' + (p.texto || p.regex || '') + '")' + (p.variavelDestino ? (' -> ' + p.variavelDestino) : '')));
            } else if (tipo === 'NAVIGATE_URL') {
                span.appendChild(dom('span', { color: '#2dd4bf' }, p.url || ''));
            } else if (tipo === 'DIALOG_FORM') {
                span.appendChild(dom('span', { color: '#60a5fa' }, 'dialog.form("' + (p.telaId || '') + '")' + (p.botaoDestino ? (' -> ' + p.botaoDestino) : '')));
            } else if (tipo === 'DIALOG_MESSAGE') {
                span.appendChild(dom('span', { color: '#60a5fa' }, 'dialog.message("' + (p.titulo || '') + '")' + (p.botaoDestino ? (' -> ' + p.botaoDestino) : '')));
            } else if (tipo === 'DIALOG_INPUT') {
                span.appendChild(dom('span', { color: '#60a5fa' }, 'dialog.input("' + (p.titulo || '') + '") -> ' + (p.variavelDestino || '')));
            } else if (tipo === 'DIALOG_SELECT_LIST') {
                span.appendChild(dom('span', { color: '#60a5fa' }, 'dialog.select("' + (p.titulo || '') + '", itens=' + (p.itensVar || '-') + ') -> ' + (p.itemDestino || '')));
            } else if (tipo === 'DIALOG_DATE') {
                span.appendChild(dom('span', { color: '#60a5fa' }, 'dialog.date("' + (p.titulo || '') + '") -> ' + (p.variavelDestino || '')));
            } else if (tipo === 'SWITCH') {
                span.appendChild(dom('span', { color: '#c084fc' }, '(' + (p.expressao || '') + ') · ' + ((p.casos && p.casos.length) || 0) + ' caso(s)'));
            } else if (tipo === 'ERROR_BLOCK') {
                span.appendChild(dom('span', { color: '#6ee7b7' }, '"' + (p.nome || 'Bloco') + '" (onError=' + (p.modoErro || 'continue') + ')'));
            } else if (tipo === 'STOP_FLOW') {
                span.appendChild(dom('span', { color: '#f87171' }, 'stop("' + (p.mensagem || 'Encerrado') + '")'));
            } else if (tipo === 'IF_STOP_REQUESTED') {
                span.appendChild(dom('span', { color: '#94a3b8' }, 'checkStop()'));
            } else if (tipo === 'BREAK' || tipo === 'CONTINUE') {
                span.appendChild(dom('span', { color: '#fb923c' }, tipo.toLowerCase()));
            } else if (tipo === 'CODE_BLOCK') {
                const primLn = String(p.codigo || '').split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '(vazio)';
                span.appendChild(dom('span', { color: '#7dd3fc', fontFamily: 'Consolas, monospace' }, 'code { ' + primLn.slice(0, 68) + ' }'));
            } else if (tipo === 'PARSER_ERROR') {
                span.appendChild(dom('span', { color: '#fca5a5', background: '#7f1d1d', padding: '1px 5px', borderRadius: '3px', fontWeight: '700' }, '⛔ QUEBRA PARSER: ' + (p.motivo || p.codigoBruto || 'Sintaxe inválida')));
            } else if (tipo === 'FALLBACK_CHAIN') {
                span.appendChild(dom('span', { color: '#fbbf24', fontWeight: '700' }, 'fallback · ' + ((p.ramos && p.ramos.length) || 0) + ' ramo(s) prioritário(s)'));
            } else if (tipo === 'TAB_VERIFY') {
                span.appendChild(dom('span', { color: '#10b981', fontWeight: '600' }, 'tab.verify(' + (p.padraoUrl || '#Win') + ', '));
                span.appendChild(linkObj(p.objetoVerificar || '?'));
                span.appendChild(dom('span', { color: '#fde68a' }, (p.textoEsperado ? ', expected=' + p.textoEsperado : '') + (p.frameSeletor ? ', frame="' + p.frameSeletor + '"' : '') + ', ' + (p.aguardarCargaMs || 8000) + 'ms)'));
                if (p.variavelDestino) span.appendChild(dom('span', { color: '#a3e635', fontWeight: '600' }, ' -> ' + fmtVar(p.variavelDestino)));
            } else if (tipo === 'TAB_STATE') {
                span.appendChild(dom('span', { color: '#2dd4bf' }, 'tab.state(' + (p.padraoUrl || '#Win') + (p.objetoVerificar ? ', @_' + String(p.objetoVerificar).replace(/^@_?/, '') : '') + (p.frameSeletor ? ', frame="' + p.frameSeletor + '"' : '') + ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'TAB_WAIT_LOADED') {
                span.appendChild(dom('span', { color: '#2dd4bf' }, 'tab.waitLoaded(' + (p.padraoUrl || '#Win') + ', ' + (p.timeoutMs || 12000) + 'ms' + (p.frameSeletor ? ', frame="' + p.frameSeletor + '"' : '') + ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'TAB_IS_BLANK') {
                span.appendChild(dom('span', { color: '#fbbf24' }, 'tab.isBlank(' + (p.padraoUrl || '#Win') + ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'TAB_HAS_OBJECT' || tipo === 'TAB_WAIT_OBJECT') {
                span.appendChild(dom('span', { color: '#2dd4bf' }, (tipo === 'TAB_WAIT_OBJECT' ? 'tab.waitObject(' : 'tab.hasObject(') + (p.padraoUrl || '#Win') + ', '));
                span.appendChild(linkObj(p.objetoVerificar || '?'));
                span.appendChild(dom('span', { color: '#a3e635' }, (tipo === 'TAB_WAIT_OBJECT' ? (', ' + (p.timeoutMs || 10000) + 'ms') : '') + ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'TAB_CLOSE') {
                span.appendChild(dom('span', { color: '#f87171', fontWeight: '600' }, 'tab.close(' + (p.padraoUrl || '#Win') + (p.apenasFilhas !== false ? ', onlyChildren=true' : '') + ')'));
            } else if (tipo === 'TAB_OPEN' || tipo === 'TAB_WAIT_CLOSE' || tipo === 'TAB_FOCUS' || tipo === 'TAB_WAIT_FOCUS' || tipo === 'TAB_READ_ALL') {
                const nmT = { TAB_OPEN: 'tab.open', TAB_WAIT_CLOSE: 'tab.waitClose', TAB_FOCUS: 'tab.focus', TAB_WAIT_FOCUS: 'tab.waitFocus', TAB_READ_ALL: 'tab.readAll' }[tipo];
                span.appendChild(dom('span', { color: '#2dd4bf' }, nmT + '(' + (p.url || p.padraoUrl || (p.timeoutMs ? p.timeoutMs + 'ms' : '')) + ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'CONST_SET') {
                span.appendChild(dom('span', { color: '#f472b6', fontWeight: '700' }, 'const ' + fmtVar(p.variavel || p.nome || '?') + ' = '));
                span.appendChild(dom('span', { color: '#fde68a' }, JSON.stringify(p.valor ?? '')));
            } else if (tipo === 'VAR_DESTROY') {
                span.appendChild(dom('span', { color: '#f87171', fontWeight: '600' }, 'var.destroy(' + fmtVar(p.variavel || p.nome || '?') + ')'));
            } else if (tipo === 'WEB_SMART_CLICK' || tipo === 'WEB_SMART_FILL' || tipo === 'WEB_SMART_SELECT' || tipo === 'WEB_LOCATE' || tipo === 'WEB_WAIT_READY') {
                const fnWebRes = { WEB_SMART_CLICK: 'web.smartClick', WEB_SMART_FILL: 'web.smartFill', WEB_SMART_SELECT: 'web.smartSelect', WEB_LOCATE: 'web.locate', WEB_WAIT_READY: 'web.waitReady' }[tipo] || tipo;
                span.appendChild(dom('span', { color: '#38bdf8', fontWeight: '600' }, fnWebRes + '(' + (p.objeto || p.timeoutMs || '') + (p.texto ? ', "' + String(p.texto).slice(0, 32) + '"' : '') + (p.withinFrame ? ', frame="' + p.withinFrame + '"' : '') + ')'));
            } else if (tipo === 'AGUARDAR_ELEMENTOS' || tipo === 'AGUARDAR_CARREGAMENTO_PAGINA' || tipo === 'AGUARDAR_ABERTURA_JANELA') {
                const fnAg = { AGUARDAR_ELEMENTOS: 'waitForElements', AGUARDAR_CARREGAMENTO_PAGINA: 'waitForPageLoad', AGUARDAR_ABERTURA_JANELA: 'waitForWindow' }[tipo];
                span.appendChild(dom('span', { color: '#34d399' }, fnAg + '(' + (p.alvo ? '@_' + String(p.alvo).replace(/^@_?/, '') : (p.filtro || (p.estabilizacaoMs || 200) + 'ms')) + ')'));
            } else if (tipo.startsWith('SYNC_')) {
                span.appendChild(dom('span', { color: '#34d399' }, 'sync.' + tipo.slice(5).toLowerCase() + '(' + (p.nome || p.padraoUrl || p.chave || p.objeto || p.ms || '') + ')'));
            } else if (tipo.startsWith('LIST_') || tipo === 'EVENT_EMIT' || tipo === 'EVENT_WAIT' || tipo === 'SCOPE_CANCEL' || tipo === 'NET_AFTER_ACTION' || tipo === 'CLICK_DOWNLOAD' || tipo === 'GET_LAST_ERROR' || tipo === 'WEB_CLICK_TEXT' || tipo === 'WEB_CLICK_FIRST_VISIBLE' || tipo === 'WEB_READ_FIRST_VISIBLE' || tipo === 'TABLE_ADD' || tipo === 'WEB_IN_FRAME' || tipo === 'WEB_DISPATCH' || tipo === 'DOM_UNWATCH_OBJECT' || tipo === 'DOM_WAIT_CHANGE' || tipo === 'DOM_WEAK_META' || tipo === 'FSM_DEFINE' || tipo === 'FSM_STATE' || tipo === 'SIGNAL_GET' || tipo === 'SCHEMA_VALIDATE' || tipo === 'FN_TRANSFORM') {
                const alvoGen = p.objeto || p.variavel || p.evento || p.maquinaId || p.nome || p.tabela || p.padrao || p.urlMatch || p.iframe || '';
                span.appendChild(dom('span', { color: '#7dd3fc' }, tipo.toLowerCase().replace(/_/g, '.') + '(' + String(alvoGen).slice(0, 48) + ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'TAB_READ') {
                span.appendChild(dom('span', { color: '#2dd4bf' }, 'tab.read("' + (p.padraoUrl || '') + '", '));
                span.appendChild(linkObj(p.objetoVerificar || '?'));
                span.appendChild(dom('span', { color: '#a3e635', fontWeight: '600' }, ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'TAB_EXISTS') {
                span.appendChild(dom('span', { color: '#2dd4bf' }, 'tab.exists("' + (p.padraoUrl || '') + '")' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'WINDOW_EXISTS') {
                span.appendChild(dom('span', { color: '#2dd4bf' }, 'window.exists(' + fmtJan(p.alvo || '') + ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'DOM_WATCH_OBJECT') {
                span.appendChild(dom('span', { color: '#22d3ee' }, 'watch('));
                span.appendChild(linkObj(p.objeto || '?'));
                span.appendChild(dom('span', { color: '#a3e635' }, (p.variavel ? (' -> ' + fmtVar(p.variavel)) : '') + (p.onRefresh ? (' · ' + p.onRefresh + '()') : '') + ')'));
            } else if (tipo === 'DOM_WAIT_AND_SYNC') {
                span.appendChild(dom('span', { color: '#22d3ee' }, 'waitAndSync('));
                span.appendChild(linkObj(p.objeto || '?'));
                span.appendChild(dom('span', { color: '#a3e635' }, ' -> ' + fmtVar(p.variavel || p.variavelDestino || '?') + ')'));
            } else if (tipo === 'DOM_REFRESH_BINDINGS') {
                span.appendChild(dom('span', { color: '#22d3ee' }, 'refreshBindings(' + (p.objeto ? '@_' + String(p.objeto).replace(/^@_?/, '') : 'todos') + ')'));
            } else if (tipo === 'CALL_PATH') {
                span.appendChild(dom('span', { color: '#38bdf8', fontWeight: '700' }, String(p.caminho || '') + '()'));
                if (p.variavelDestino) span.appendChild(dom('span', { color: '#34d399', fontWeight: '600' }, ' -> ' + fmtVar(p.variavelDestino)));
            } else if (tipo === 'CALL_EVENT') {
                span.appendChild(dom('span', { color: '#34d399', fontWeight: '700' }, 'event.trigger(' + fmtEvt(p.evento || '?') + ')'));
            } else if (tipo === 'WEB_POINTER_CLICK') {
                span.appendChild(dom('span', { color: '#60a5fa' }, 'pointerClick(')); span.appendChild(linkObj(p.objeto || '?')); span.appendChild(dom('span', { color: '#60a5fa' }, ')'));
            } else if (tipo === 'WEB_SHADOW') {
                span.appendChild(dom('span', { color: '#a78bfa' }, 'shadow("' + (p.host || '') + '" >>> "' + (p.seletor || '') + '")' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'WEB_RECT') {
                span.appendChild(dom('span', { color: '#38bdf8' }, 'rect(')); span.appendChild(linkObj(p.objeto || '?')); span.appendChild(dom('span', { color: '#38bdf8' }, ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'WEB_DATASET') {
                span.appendChild(dom('span', { color: '#facc15' }, 'dataset(')); span.appendChild(linkObj(p.objeto || '?')); span.appendChild(dom('span', { color: '#facc15' }, (p.chave ? ', "' + p.chave + '"' : '') + ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'FSM_TRANSITION') {
                span.appendChild(dom('span', { color: '#c084fc' }, 'fsm.transition("' + (p.maquinaId || 'padrao') + '", "' + (p.evento || '') + '")'));
            } else if (tipo === 'SIGNAL_SET') {
                span.appendChild(dom('span', { color: '#c4b5fd' }, 'signal.set("' + (p.nome || '') + '", ' + JSON.stringify(p.valor ?? '') + ')'));
            } else if (tipo === 'MSGBOX') {
                span.appendChild(dom('span', { color: '#38bdf8' }, 'msgbox("' + (p.titulo || 'Aviso') + '", "' + String(p.mensagem || '').slice(0, 48) + '")' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'SEMAPHORE_DELEGATE' || tipo === 'SEMAPHORE_REVOKE') {
                const icS = tipo === 'SEMAPHORE_DELEGATE' ? 'delegar(' : 'revogar(';
                span.appendChild(dom('span', { color: tipo === 'SEMAPHORE_DELEGATE' ? '#c084fc' : '#fb7185', fontWeight: '700' }, icS + (p.variavel || p.token || '?') + ')'));
            } else if (tipo === 'RETRY_BLOCK') {
                span.appendChild(dom('span', { color: '#f59e0b', fontWeight: '700' }, 'retry(máx=' + (p.maxTentativas || 3) + ', espera=' + (p.backoffMs || 400) + 'ms) · ' + ((p.passos && p.passos.length) || 0) + ' passo(s)'));
            } else if (tipo === 'TAB_SCOPE') {
                span.appendChild(dom('span', { color: '#2dd4bf', fontWeight: '700' }, 'tab.on("' + (p.padraoUrl || '*') + '") · ' + ((p.passos && p.passos.length) || 0) + ' passo(s)'));
            } else if (tipo === 'ONCE_PER_KEY') {
                span.appendChild(dom('span', { color: '#38bdf8', fontWeight: '700' }, 'once("' + (p.chave || '') + '") · ' + ((p.passos && p.passos.length) || 0) + ' passo(s)'));
            } else if (tipo === 'THROW_ERROR') {
                span.appendChild(dom('span', { color: '#f87171', fontWeight: '700' }, 'throw "' + (p.mensagem || 'Erro') + '"'));
            } else if (tipo === 'LIST_CREATE') {
                span.appendChild(dom('span', { color: '#38bdf8' }, 'list.create() -> ' + fmtVar(p.variavel || p.variavelDestino || '?')));
            } else if (tipo === 'LIST_ADD' || tipo === 'LIST_REMOVE') {
                span.appendChild(dom('span', { color: '#38bdf8' }, 'list.' + (tipo === 'LIST_ADD' ? 'add' : 'remove') + '(' + fmtVar(p.variavel || '?') + ', ' + JSON.stringify(p.item ?? '') + ')'));
            } else if (tipo === 'LIST_SORT' || tipo === 'LIST_UNIQUE') {
                span.appendChild(dom('span', { color: '#38bdf8' }, 'list.' + (tipo === 'LIST_SORT' ? 'sort' : 'unique') + '(' + fmtVar(p.variavel || '?') + ')'));
            } else if (tipo === 'LIST_FILTER') {
                span.appendChild(dom('span', { color: '#38bdf8' }, 'list.filter(' + fmtVar(p.variavel || '?') + ', "' + (p.termo || '') + '")' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'JSON_PARSE' || tipo === 'JSON_STRINGIFY') {
                span.appendChild(dom('span', { color: '#facc15' }, 'json.' + (tipo === 'JSON_PARSE' ? 'parse' : 'stringify') + '(' + (p.variavel ? fmtVar(p.variavel) : String(p.texto || '').slice(0, 32)) + ')' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'GROUP') {
                span.appendChild(dom('span', { color: '#94a3b8', fontWeight: '700' }, 'bloco "' + (p.nome || 'Bloco') + '" (' + ((p.passos && p.passos.length) || 0) + ')'));
            } else if (tipo === 'COMPUTE_DATE_OFFSET') {
                span.appendChild(dom('span', { color: '#38bdf8' }, 'date.offset(' + (p.dataBase || 'hoje') + ', ' + (p.dias ?? 0) + 'd)' + (p.variavelDestino ? (' -> ' + fmtVar(p.variavelDestino)) : '')));
            } else if (tipo === 'DISPATCH_ACTION') {
                span.appendChild(dom('span', { color: '#a78bfa' }, 'dispatch(' + (p.tipoEvento || p.acaoEvento || 'evento') + ') '));
                if (p.objeto) span.appendChild(linkObj(p.objeto));
            } else if (tipo === 'LOOP_FOREACH') {
                span.appendChild(dom('span', { color: '#fb923c' }, (p.variavelItem || 'item') + ' of ' + (p.variavelLista || 'lista')));
            } else if (tipo === 'LOOP_RANGE') {
                span.appendChild(dom('span', { color: '#fb923c' }, (p.variavelIndice || 'i') + ' = ' + (p.de ?? 0) + '..' + (p.ate ?? 10)));
            } else if (tipo === 'REGION') {
                span.appendChild(dom('span', { color: '#94a3b8', fontWeight: '700' }, '📁 ' + (p.nome || 'Região')));
            } else if (tipo === 'CLIPBOARD_GET' || tipo === 'CLIPBOARD_SET' || tipo === 'CLIPBOARD_CLEAR') {
                span.appendChild(dom('span', { color: '#f472b6' }, tipo === 'CLIPBOARD_CLEAR' ? 'clipboard.clear()' : (tipo === 'CLIPBOARD_GET' ? ('-> ' + (p.variavelDestino || '')) : ('<= "' + (p.texto || '') + '"'))));
            } else {
                span.textContent = JSON.stringify(p);
            }
            const fbRaw = p ? (p.fallback !== undefined ? p.fallback : p.failback) : undefined;
            if (fbRaw !== undefined && this._ehFallbackModificado(fbRaw)) {
                const resumoFb = this._descreverFallbackCurto(fbRaw);
                const pillFb = dom('span', {
                    marginLeft: '6px', padding: '0 4px', borderRadius: '3px',
                    background: 'rgba(245, 158, 11, 0.16)', border: '1px solid #d97706',
                    color: '#fbbf24', fontSize: '9.5px', fontWeight: '700'
                }, resumoFb ? ('🛟 ' + resumoFb) : '🛟 fallback');
                pillFb.title = 'Fallback modificado: ' + (resumoFb || 'personalizado');
                span.appendChild(pillFb);
            }
            return span;
        }

        /* ADR-099 / UX-84: Oculta o indicador visual `🛟 fallback` para os padrões triviais (null, "", função vazia/nula ou bloco vazio), exibindo apenas os modificados */
        _ehFallbackModificado(fbSpec) {
            if (fbSpec === undefined || fbSpec === null) return false;
            const ehStrTrivial = (s) => {
                const t = String(s ?? '').trim();
                if (!t) return true;
                const tl = t.toLowerCase();
                if (tl === 'null' || tl === 'undefined' || tl === '""' || tl === "''" || tl === '{}' || tl === 'noop' || tl === 'noop()') return true;
                if (/^(?:async\s+)?\(\s*\)\s*=>\s*(?:\{\s*\}|null|undefined|""|'')$/i.test(t)) return true;
                if (/^(?:async\s+)?function(?:\s+[A-Za-z_]\w*)?\s*\(\s*\)\s*\{\s*(?:return(?:\s+(?:null|undefined|""|''))?\s*;?\s*)?\}$/i.test(t)) return true;
                return false;
            };
            if (typeof fbSpec === 'string') return !ehStrTrivial(fbSpec);
            if (typeof fbSpec !== 'object') return true;
            const tp = String(fbSpec.tipo || '').toLowerCase();
            if (tp === 'valor') {
                const v = fbSpec.valor;
                if (v === null || v === undefined) return false;
                if (typeof v === 'string' && ehStrTrivial(v)) return false;
                return true;
            }
            if (tp === 'expressao') {
                return !ehStrTrivial(fbSpec.expressao);
            }
            if (tp === 'bloco') {
                const ps = Array.isArray(fbSpec.passos) ? fbSpec.passos.filter((x) => x && x.acao !== 'COMMENT' && !x.desabilitado && !x.desativado) : [];
                return ps.length > 0;
            }
            if (tp === 'passo') {
                const ps = fbSpec.passo;
                if (!ps || typeof ps !== 'object' || ps.acao === 'COMMENT') return false;
                if (ps.acao === 'RETURN' && (ps.valor === undefined || ps.valor === null || ehStrTrivial(ps.valor))) return false;
                return true;
            }
            if (tp === 'cadeia') {
                const its = Array.isArray(fbSpec.itens) ? fbSpec.itens : [];
                return its.some((it) => this._ehFallbackModificado(it));
            }
            return Object.keys(fbSpec).length > 0;
        }

        _descreverFallbackCurto(fbSpec) {
            if (fbSpec === undefined || fbSpec === null) return '';
            if (typeof fbSpec === 'string') return fbSpec.trim().slice(0, 28);
            if (typeof fbSpec !== 'object') return String(fbSpec);
            if (fbSpec.tipo === 'valor') return JSON.stringify(fbSpec.valor);
            if (fbSpec.tipo === 'expressao') return String(fbSpec.expressao || '').trim().slice(0, 28);
            if (fbSpec.tipo === 'passo' && fbSpec.passo) {
                const p = fbSpec.passo;
                if (p.subfluxo) return p.subfluxo + '()';
                if (p.acao === 'WAIT_MS') return `wait(${p.ms || 0})`;
                return String(p.acao || 'passo').toLowerCase();
            }
            if (fbSpec.tipo === 'bloco' && Array.isArray(fbSpec.passos)) return `{ ${fbSpec.passos.length} passo(s) }`;
            if (fbSpec.tipo === 'cadeia' && Array.isArray(fbSpec.itens)) return `cadeia (${fbSpec.itens.length})`;
            return '';
        }

        _anexarBotaoFecharCanto(container, onFechar, titulo = 'Fechar painel') {
            if (!container) return;
            container.style.position = 'relative';
            if (!container.style.paddingRight || parseInt(container.style.paddingRight, 10) < 26) {
                container.style.paddingRight = '28px';
            }
            const btnX = dom('button', {
                position: 'absolute', top: '4px', right: '5px', zIndex: '5',
                width: '18px', height: '18px', padding: '0', borderRadius: '4px',
                background: 'transparent', color: '#94a3b8', border: '1px solid transparent',
                fontSize: '13px', lineHeight: '16px', fontWeight: '700', cursor: 'pointer',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
            }, '×');
            btnX.type = 'button';
            btnX.title = titulo;
            btnX.addEventListener('mouseenter', () => { btnX.style.color = '#fca5a5'; btnX.style.background = 'rgba(239, 68, 68, 0.16)'; btnX.style.borderColor = '#dc2626'; });
            btnX.addEventListener('mouseleave', () => { btnX.style.color = '#94a3b8'; btnX.style.background = 'transparent'; btnX.style.borderColor = 'transparent'; });
            btnX.addEventListener('click', (ev) => { ev.stopPropagation(); if (typeof onFechar === 'function') onFechar(); });
            container.appendChild(btnX);
        }

        /**
         * ADR-021: Mantém datalists atualizados com os sigilos canônicos do contexto aberto
         * ($Variavel, @Objeto, #Janela, %Evento, funcao()) para sugestão automática nos campos do Studio.
         */
        _garantirDatalistsSigilosStudio(ctx, objsCtx) {
            if (typeof document === 'undefined' || !ctx) return {};
            const host = document.documentElement || document.body;
            const garantirDl = (id, itens) => {
                let dl = document.getElementById(id);
                if (!dl) {
                    dl = document.createElement('datalist');
                    dl.id = id;
                    host.appendChild(dl);
                }
                dl.textContent = '';
                Array.from(new Set(itens.filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })).forEach((val) => {
                    const op = document.createElement('option');
                    op.value = val;
                    dl.appendChild(op);
                });
                return id;
            };

            const pacV = typeof this._obterPacoteVariaveisContexto === 'function' ? this._obterPacoteVariaveisContexto(ctx) : {};
            const cmdAt = (this.visaoAtual && this.visaoAtual.itemId && this.cacheRascunhosCmd) ? this.cacheRascunhosCmd[this.visaoAtual.itemId] : null;
            const varsLoc = (cmdAt && Array.isArray(cmdAt.variaveisLocais)) ? cmdAt.variaveisLocais.map((v) => v && v.nome).filter(Boolean) : [];
            const varsGlob = (typeof this.obterTodasGlobaisPreDefinidas === 'function' ? this.obterTodasGlobaisPreDefinidas() : []).map((g) => g && g.nome).filter(Boolean);
            const listaVars = []
                .concat(varsLoc)
                .concat(Object.keys(pacV.escalares || {}))
                .concat((pacV.vinculosDom || []).map((v) => v && v.variavel).filter(Boolean))
                .concat(varsGlob.map((g) => 'global.' + g))
                .map((v) => '$' + String(v).replace(/^\$/, ''));

            const listaObjs = Object.keys(objsCtx || this.obterObjetosContexto(ctx) || {}).map((id) => '@_' + String(id).replace(/^@_?/, ''));
            const listaJans = (Array.isArray(ctx.subtelas) ? ctx.subtelas : []).map((s) => s && s.id ? ('#_' + String(s.id).replace(/^#_?/, '')) : '').filter(Boolean);
            const listaEvts = (typeof this.obterEventosContexto === 'function' ? this.obterEventosContexto(ctx) : []).map((e) => e && e.id ? ('%_' + String(e.id).replace(/^%_?/, '')) : '').filter(Boolean);
            const listaFns = (typeof this.obterComandosContexto === 'function' ? this.obterComandosContexto(ctx) : [])
                .map((c) => c && c.id ? (String(c.id).replace(/\(\)\s*$/, '') + '()') : '')
                .filter(Boolean)
                .concat(['wait(300)', 'web.exists(@Obj)', 'web.notExists(@Obj)', 'tab.exists("")', 'window.exists(#Win)', 'dom.waitAndSync(@Obj, "$v")', 'dom.watchObject(@Obj)', 'isBlank($v)']);

            return {
                vars: garantirDl('jg-dl-sig-vars', listaVars),
                objs: garantirDl('jg-dl-sig-objs', listaObjs),
                jans: garantirDl('jg-dl-sig-jans', listaJans),
                evts: garantirDl('jg-dl-sig-evts', listaEvts),
                fns: garantirDl('jg-dl-sig-fns', listaFns),
                todos: garantirDl('jg-dl-sig-todos', [].concat(listaVars, listaObjs, listaJans, listaEvts, listaFns))
            };
        }

        _renderizarInspetorLinha(passo, objsCtx, ctx) {
            const dlIds = this._garantirDatalistsSigilosStudio(ctx, objsCtx);
            const limparSigiloVar = (s) => String(s || '').trim().replace(/^\$/, '');
            const fmtSigVar = (s) => { const v = limparSigiloVar(s); return v ? ('$' + v) : ''; };
            const box = dom('div', {
                margin: '4px 8px 6px 8px',
                padding: '8px 28px 8px 10px',
                background: '#0f172a',
                border: '1px solid #38bdf8',
                borderRadius: '6px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                gap: '6px',
                alignItems: 'end'
            });
            this._anexarBotaoFecharCanto(box, () => { this.caminhoLinhaEditando = null; this.renderizar(); }, 'Fechar editor de instrução');

            const mutar = (fn) => {
                this.empilharUndoComando();
                fn();
                this.marcarComandoSujo();
                this.renderizar();
            };

            const listaAcoes = CATALOGO_ACOES.map((a) => ({ valor: a.acao, rotulo: a.icone + ' ' + a.tag + ' - ' + a.rotuloCurto }));
            const selAc = this._selectIde('Instrução', listaAcoes, String(passo.acao || 'CLICK').toUpperCase());
            selAc.select.addEventListener('change', () => mutar(() => {
                passo.acao = selAc.select.value;
                if (passo.acao === 'IF_CONDITION' && !passo.condicao) { passo.condicao = { operador: 'truthy', variavel: '' }; passo.entao = passo.entao || []; passo.senao = passo.senao || []; }
                if (passo.acao === 'LOOP_WHILE' && !passo.condicao) { passo.condicao = { operador: 'falsy', variavel: '' }; passo.maxIteracoes = 3; passo.passos = passo.passos || []; }
                if (passo.acao === 'TRY_CATCH') { passo.tentar = passo.tentar || []; passo.capturar = passo.capturar || []; passo.variavelErro = passo.variavelErro || 'v_Erro'; }
                if (passo.acao === 'PARALLEL') { passo.modo = passo.modo || 'allSettled'; passo.ramos = passo.ramos || [[], []]; passo.timeoutRamoMs = passo.timeoutRamoMs || 15000; }
            }));
            box.appendChild(selAc.wrap);

            const opcoesObj = [{ valor: '', rotulo: '-- Nenhum --' }].concat(
                Object.keys(objsCtx).sort().map((id) => ({ valor: id, rotulo: '@' + id + (objsCtx[id].subtelaId ? (' (#' + objsCtx[id].subtelaId + ')') : '') }))
            );

            const subtelaCmdPadrao = (this.cacheRascunhosCmd[this.visaoAtual.itemId] && this.cacheRascunhosCmd[this.visaoAtual.itemId].subtelaId) || '';
            const criarBtnCapturaRapida = (rotuloBtn, aoCapturar) => this._btnIde(rotuloBtn || '🎯 Capturar', '#059669', '#ffffff', () => {
                this._capturarObjetoDaGuiaRapido(ctx, subtelaCmdPadrao, (idCap) => mutar(() => aoCapturar(idCap)));
            });

            const ac = String(passo.acao || '').toUpperCase();
            if (['CLICK', 'CLICK_IF_UNCHECKED', 'POPULATE_TEXT', 'GET_ELEMENT_DETAIL', 'WAIT_ELEMENT', 'WAIT_NOT_ELEMENT', 'WEB_READ_ALL', 'WEB_CLICK_MATCHING', 'HOVER_ELEMENT', 'WEB_POINTER_CLICK', 'WEB_RECT', 'WEB_DATASET', 'DOM_WATCH_OBJECT', 'DOM_WAIT_AND_SYNC'].includes(ac)) {
                const sObj = this._selectIde('Objeto DOM', opcoesObj, passo.objeto || '');
                sObj.select.addEventListener('change', () => mutar(() => { passo.objeto = sObj.select.value; }));
                const wrapObjCap = dom('div', { display: 'flex', gap: '4px', alignItems: 'end' });
                sObj.wrap.style.flex = '1';
                wrapObjCap.appendChild(sObj.wrap);
                wrapObjCap.appendChild(criarBtnCapturaRapida('🎯', (idCap) => { passo.objeto = idCap; }));
                box.appendChild(wrapObjCap);
            }

            if (ac === 'POPULATE_TEXT') {
                const wrapTxt = dom('div', { gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: '5px', padding: '6px 8px', background: '#0b1120', border: '1px solid #334155', borderRadius: '5px' });
                const iTxt = this._inputIde('Texto / Expressão (ex: $_Selecionado-Processo ou Concat("Nº ", $__Num))', passo.texto || '');
                const aplicarTxt = (nv) => mutar(() => { passo.texto = nv; });
                iTxt.input.addEventListener('change', () => aplicarTxt(iTxt.input.value));
                wrapTxt.appendChild(iTxt.wrap);
                wrapTxt.appendChild(this._criarBarraInsercaoExpressaoMarca(ctx, cmd, objsCtx, iTxt.input, aplicarTxt, { modo: 'texto' }));
                box.appendChild(wrapTxt);
            } else if (ac === 'GET_ELEMENT_DETAIL') {
                const iAt = this._inputIde('Atributo (Own Text, Value, Title)', passo.atributo || 'Own Text');
                iAt.input.addEventListener('change', () => mutar(() => { passo.atributo = iAt.input.value; }));
                const iVar = this._inputIde('Salvar em Variável', passo.variavelDestino || '');
                iVar.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = iVar.input.value; }));
                box.appendChild(iAt.wrap);
                box.appendChild(iVar.wrap);
            } else if (ac === 'WAIT_MS') {
                const iMs = this._inputIde('Tempo (ms ou $variavel)', String(passo.ms !== undefined ? passo.ms : 350));
                if (dlIds.vars) iMs.input.setAttribute('list', dlIds.vars);
                iMs.input.addEventListener('change', () => mutar(() => {
                    const rawMs = iMs.input.value.trim();
                    const nMs = Number(rawMs);
                    passo.ms = (rawMs !== '' && Number.isFinite(nMs)) ? Math.max(0, nMs) : rawMs;
                }));
                box.appendChild(iMs.wrap);
            } else if (ac === 'WAIT_ELEMENT' || ac === 'WAIT_NOT_ELEMENT') {
                const iTo = this._inputIde('Timeout (ms)', String(passo.timeoutMs || 10000));
                iTo.input.addEventListener('change', () => mutar(() => { passo.timeoutMs = Number(iTo.input.value) || 5000; }));
                box.appendChild(iTo.wrap);
            } else if (ac === 'SET_STATUS') {
                const iSt = this._inputIde('Status Principal (ex: Código / Etapa)', passo.status || '');
                iSt.input.addEventListener('change', () => mutar(() => { if (iSt.input.value) passo.status = iSt.input.value; else delete passo.status; }));
                const iSub = this._inputIde('Substatus (ex: Concat("Pronto: ", $__Proc))', passo.substatus || passo.texto || '');
                const aplicarSub = (nv) => mutar(() => { passo.substatus = nv; });
                iSub.input.addEventListener('change', () => aplicarSub(iSub.input.value));
                const iDet = this._inputIde('Detalhe (Tooltip)', passo.detalhe || '');
                iDet.input.addEventListener('change', () => mutar(() => { passo.detalhe = iDet.input.value; }));
                box.appendChild(iSt.wrap); box.appendChild(iSub.wrap); box.appendChild(iDet.wrap);
                const wSubBar = dom('div', { gridColumn: '1 / -1' });
                wSubBar.appendChild(this._criarBarraInsercaoExpressaoMarca(ctx, cmd, objsCtx, iSub.input, aplicarSub, { modo: 'texto' }));
                box.appendChild(wSubBar);
            } else if (ac === 'BIND_VAR_DOM') {
                const iVb = this._inputIde('Variável Destino', passo.variavel || 'NPROC');
                iVb.input.addEventListener('change', () => mutar(() => { passo.variavel = iVb.input.value.trim(); }));
                const sObB = this._selectIde('Objeto DOM (ou __page__)', [{ valor: '__page__', rotulo: '🏷️ Página (Título)' }].concat(opcoesObj), passo.objeto || '');
                sObB.select.addEventListener('change', () => mutar(() => { passo.objeto = sObB.select.value; }));
                const wrapB = dom('div', { display: 'flex', gap: '4px', alignItems: 'end' });
                sObB.wrap.style.flex = '1'; wrapB.appendChild(sObB.wrap); wrapB.appendChild(criarBtnCapturaRapida('🎯', (idCap) => { passo.objeto = idCap; }));
                const iIdxB = this._inputIde('Item (vazio, 1, 2, last)', passo.indice || '');
                iIdxB.input.addEventListener('change', () => mutar(() => { passo.indice = iIdxB.input.value.trim(); }));
                const sPrB = this._selectIde('Propriedade', [
                    { valor: 'Text', rotulo: 'Texto (Text)' },
                    { valor: 'number', rotulo: 'Número extraído (number)' },
                    { valor: 'value', rotulo: 'Valor campo (value)' },
                    { valor: 'exists', rotulo: 'Existe? (boolean)' },
                    { valor: 'hasnumber', rotulo: 'Contém nº? (boolean)' },
                    { valor: 'count', rotulo: 'Qtd itens (count)' },
                    { valor: 'pagetitle', rotulo: 'Título da Página' }
                ], passo.propriedade || 'Text');
                sPrB.select.addEventListener('change', () => mutar(() => { passo.propriedade = sPrB.select.value; }));
                const sEvB = this._selectIde('Eventos de Atualização', [
                    { valor: 'auto', rotulo: 'Automático (DOM/Clique/Carga)' },
                    { valor: 'click', rotulo: 'Ao clicar (click)' },
                    { valor: 'change,input', rotulo: 'Ao alterar valor (change/input)' },
                    { valor: 'load', rotulo: 'Ao carregar frame (load)' }
                ], passo.eventos || 'auto');
                sEvB.select.addEventListener('change', () => mutar(() => { passo.eventos = sEvB.select.value; }));
                box.appendChild(iVb.wrap); box.appendChild(wrapB); box.appendChild(iIdxB.wrap); box.appendChild(sPrB.wrap); box.appendChild(sEvB.wrap);
            } else if (ac === 'BROWSER_ACTION') {
                const sMb = this._selectIde('Função Browser', [
                    { valor: 'url', rotulo: 'url() - URL atual' }, { valor: 'domain', rotulo: 'domain() - Domínio' }, { valor: 'title', rotulo: 'title() - Título guia' },
                    { valor: 'reload', rotulo: 'reload() - Recarregar' }, { valor: 'back', rotulo: 'back() - Voltar' }, { valor: 'forward', rotulo: 'forward() - Avançar' },
                    { valor: 'scrollIntoView', rotulo: 'scrollIntoView(obj)' }, { valor: 'scrollTo', rotulo: 'scrollTo(x, y)' },
                    { valor: 'focus', rotulo: 'focus(obj)' }, { valor: 'blur', rotulo: 'blur(obj)' }, { valor: 'selectOption', rotulo: 'selectOption(obj, val)' },
                    { valor: 'openTab', rotulo: 'openTab(url)' }, { valor: 'closeTab', rotulo: 'closeTab(padraoUrl)' },
                    { valor: 'storageGet', rotulo: 'storageGet(chave)' }, { valor: 'storageSet', rotulo: 'storageSet(chave, val)' }, { valor: 'cookieGet', rotulo: 'cookieGet(nome)' }
                ], passo.metodo || 'url');
                sMb.select.addEventListener('change', () => mutar(() => { passo.metodo = sMb.select.value; }));
                const iAl = this._inputIde('Alvo / Objeto / Chave / URL', passo.alvo || ''); iAl.input.addEventListener('change', () => mutar(() => { passo.alvo = iAl.input.value; }));
                const iVl = this._inputIde('Valor (opc.)', passo.valor !== undefined ? String(passo.valor) : ''); iVl.input.addEventListener('change', () => mutar(() => { passo.valor = iVl.input.value; }));
                const iDs = this._inputIde('Salvar em Variável', passo.variavelDestino || ''); iDs.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = iDs.input.value.trim(); }));
                box.appendChild(sMb.wrap); box.appendChild(iAl.wrap); box.appendChild(iVl.wrap); box.appendChild(iDs.wrap);
            } else if (ac === 'MATRIX_OP') {
                const sOm = this._selectIde('Operação Matriz', [{ valor: 'create', rotulo: 'create (Criar Nomeada N-D)' }, { valor: 'set', rotulo: 'set (Gravar Célula)' }, { valor: 'get', rotulo: 'get (Ler Célula)' }], passo.op || 'get');
                sOm.select.addEventListener('change', () => mutar(() => { passo.op = sOm.select.value; }));
                const iNm = this._inputIde('UID', passo.nome || 'matriz'); iNm.input.addEventListener('change', () => mutar(() => { passo.nome = iNm.input.value.trim(); }));
                const iCh = this._inputIde('Dimensões / Chaves (vírgula)', Array.isArray(passo.chaves) ? passo.chaves.join(', ') : (passo.dimensoes || ''));
                iCh.input.addEventListener('change', () => mutar(() => { const arr = iCh.input.value.split(',').map((s) => s.trim()).filter(Boolean); if (passo.op === 'create') passo.dimensoes = arr.join(','); else passo.chaves = arr; }));
                const iVl = this._inputIde('Valor / Destino', passo.op === 'get' ? (passo.variavelDestino || '') : String(passo.valor ?? ''));
                iVl.input.addEventListener('change', () => mutar(() => { if (passo.op === 'get') passo.variavelDestino = iVl.input.value.trim(); else passo.valor = iVl.input.value; }));
                box.appendChild(sOm.wrap); box.appendChild(iNm.wrap); box.appendChild(iCh.wrap); box.appendChild(iVl.wrap);
            } else if (ac === 'SET_VAR') {
                const iVn = this._inputIde('Variável Destino ($_ / $__)', fmtSigVar(passo.variavel || ''));
                if (dlIds.vars) iVn.input.setAttribute('list', dlIds.vars);
                iVn.input.addEventListener('change', () => mutar(() => { passo.variavel = limparSigiloVar(iVn.input.value); }));
                const iVv = this._inputIde('Valor / Expressão', String(passo.valor !== undefined ? passo.valor : ''));
                const aplicarSv = (raw) => mutar(() => {
                    passo.valor = raw === 'true' ? true : (raw === 'false' ? false : (!Number.isNaN(Number(raw)) && raw !== '' ? Number(raw) : raw));
                });
                iVv.input.addEventListener('change', () => aplicarSv(iVv.input.value));
                box.appendChild(iVn.wrap); box.appendChild(iVv.wrap);
                const wSvBar = dom('div', { gridColumn: '1 / -1', padding: '5px 7px', background: '#0b1120', border: '1px solid #334155', borderRadius: '5px' });
                wSvBar.appendChild(this._criarBarraInsercaoExpressaoMarca(ctx, cmd, objsCtx, iVv.input, aplicarSv, { modo: 'expressao' }));
                box.appendChild(wSvBar);
            } else if (ac === 'GLOBAL_GET') {
                const opGlobais = [{ valor: '', rotulo: '-- Selecione Global --' }].concat(
                    this.obterTodasGlobaisPreDefinidas().map((g) => ({ valor: g.nome, rotulo: g.nome + ' (' + (g.tipo || 'string') + ')' }))
                );
                const sGl = this._selectIde('Variável Global', opGlobais, passo.variavel || '');
                sGl.select.addEventListener('change', () => mutar(() => { passo.variavel = sGl.select.value; }));
                const iDst = this._inputIde('Salvar Valor em', passo.variavelDestino || '');
                iDst.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = iDst.input.value.trim(); }));
                const iMeta = this._inputIde('Salvar Metadados/Data em', passo.variavelMetadados || '');
                iMeta.input.placeholder = 'Ex: v_MetaGlobal (opc.)';
                iMeta.input.addEventListener('change', () => mutar(() => {
                    const v = iMeta.input.value.trim();
                    if (v) passo.variavelMetadados = v; else delete passo.variavelMetadados;
                }));
                const sModoL = this._selectIde('Sincronização Leitura', [
                    { valor: 'atual', rotulo: 'Aguardar Desbloqueio e Ler Atual' },
                    { valor: 'mudanca', rotulo: 'Aguardar Próxima Mudança (Nova Versão)' }
                ], passo.aguardarMudanca ? 'mudanca' : 'atual');
                sModoL.select.addEventListener('change', () => mutar(() => { passo.aguardarMudanca = (sModoL.select.value === 'mudanca'); }));
                const iKey = this._inputIde('Chave de Acesso (opc.)', passo.chaveAcesso || '');
                iKey.input.addEventListener('change', () => mutar(() => {
                    const v = iKey.input.value.trim();
                    if (v) passo.chaveAcesso = v; else delete passo.chaveAcesso;
                }));
                const iEsp = this._inputIde('Espera Fila (s, vazio=padrão)', passo.esperaSeg !== undefined ? String(passo.esperaSeg) : '');
                iEsp.input.addEventListener('change', () => mutar(() => {
                    const raw = iEsp.input.value.trim();
                    if (raw === '') delete passo.esperaSeg; else passo.esperaSeg = Number(raw);
                }));
                box.appendChild(sGl.wrap); box.appendChild(iDst.wrap); box.appendChild(iMeta.wrap);
                box.appendChild(sModoL.wrap); box.appendChild(iKey.wrap); box.appendChild(iEsp.wrap);
            } else if (ac === 'GLOBAL_SET') {
                const opGlobais = [{ valor: '', rotulo: '-- Selecione Global --' }].concat(
                    this.obterTodasGlobaisPreDefinidas().map((g) => ({ valor: g.nome, rotulo: g.nome + ' (' + (g.tipo || 'string') + ')' }))
                );
                const sGl = this._selectIde('Variável Global', opGlobais, passo.variavel || '');
                sGl.select.addEventListener('change', () => mutar(() => { passo.variavel = sGl.select.value; }));
                const sOpE = this._selectIde('Operação Atômica', [
                    { valor: 'definir', rotulo: 'Definir Valor (Exclusivo)' },
                    { valor: 'se_diferente', rotulo: 'Gravar Só se Valor Mudou' },
                    { valor: 'incrementar', rotulo: 'Incrementar Número (+Valor)' },
                    { valor: 'fila_push', rotulo: 'Fila JSON: Enfileirar (Push)' },
                    { valor: 'fila_shift', rotulo: 'Fila JSON: Retirar 1º (Shift)' },
                    { valor: 'cas', rotulo: 'Compare-And-Swap (Por Versão)' }
                ], passo.operacaoEscrita || 'definir');
                sOpE.select.addEventListener('change', () => mutar(() => { passo.operacaoEscrita = sOpE.select.value; }));
                const iVal = this._inputIde('Valor / ${variavel}', passo.valor !== undefined ? String(passo.valor) : '');
                iVal.input.addEventListener('change', () => mutar(() => { passo.valor = iVal.input.value; }));
                const iKey = this._inputIde('Chave de Acesso (opc.)', passo.chaveAcesso || '');
                iKey.input.addEventListener('change', () => mutar(() => {
                    const v = iKey.input.value.trim();
                    if (v) passo.chaveAcesso = v; else delete passo.chaveAcesso;
                }));
                const iEsp = this._inputIde('Espera Fila (s, vazio=padrão)', passo.esperaSeg !== undefined ? String(passo.esperaSeg) : '');
                iEsp.input.addEventListener('change', () => mutar(() => {
                    const raw = iEsp.input.value.trim();
                    if (raw === '') delete passo.esperaSeg; else passo.esperaSeg = Number(raw);
                }));
                const iRet = this._inputIde('Reter Bloqueio Pós-Set (ms)', passo.retencaoEscritaMs !== undefined ? String(passo.retencaoEscritaMs) : '');
                iRet.input.addEventListener('change', () => mutar(() => {
                    const raw = iRet.input.value.trim();
                    if (raw === '') delete passo.retencaoEscritaMs; else passo.retencaoEscritaMs = Math.max(0, Number(raw) || 0);
                }));
                const iDst = this._inputIde('Salvar Valor/Item em (opc.)', passo.variavelDestino || '');
                iDst.input.addEventListener('change', () => mutar(() => {
                    const v = iDst.input.value.trim();
                    if (v) passo.variavelDestino = v; else delete passo.variavelDestino;
                }));
                box.appendChild(sGl.wrap); box.appendChild(sOpE.wrap); box.appendChild(iVal.wrap);
                box.appendChild(iKey.wrap); box.appendChild(iEsp.wrap); box.appendChild(iRet.wrap); box.appendChild(iDst.wrap);
            } else if (ac === 'SEMAPHORE_ACQUIRE' || ac === 'SEMAPHORE_RELEASE') {
                const sEsc = this._selectIde('Escopo', [{ valor: 'global', rotulo: 'Global Multi-Contexto' }, { valor: 'interno', rotulo: 'Interno do Contexto' }], passo.escopo || 'global');
                sEsc.select.addEventListener('change', () => mutar(() => { passo.escopo = sEsc.select.value; }));
                const iVar = this._inputIde('UID', passo.variavel || '');
                iVar.input.addEventListener('change', () => mutar(() => { passo.variavel = iVar.input.value.trim(); }));
                const iKey = this._inputIde('Chave de Acesso (opc.)', passo.chaveAcesso || '');
                iKey.input.addEventListener('change', () => mutar(() => {
                    const v = iKey.input.value.trim();
                    if (v) passo.chaveAcesso = v; else delete passo.chaveAcesso;
                }));
                box.appendChild(sEsc.wrap); box.appendChild(iVar.wrap); box.appendChild(iKey.wrap);
                if (ac === 'SEMAPHORE_ACQUIRE') {
                    const iBlq = this._inputIde('Tempo Bloqueio / Lease (s)', passo.tempoBloqueioSeg !== undefined ? String(passo.tempoBloqueioSeg) : '');
                    iBlq.input.addEventListener('change', () => mutar(() => {
                        const raw = iBlq.input.value.trim();
                        if (raw === '') delete passo.tempoBloqueioSeg; else passo.tempoBloqueioSeg = Math.max(1, Number(raw) || 15);
                    }));
                    const iEsp = this._inputIde('Espera Fila (s, <0=∞)', passo.esperaSeg !== undefined ? String(passo.esperaSeg) : '');
                    iEsp.input.addEventListener('change', () => mutar(() => {
                        const raw = iEsp.input.value.trim();
                        if (raw === '') delete passo.esperaSeg; else passo.esperaSeg = Number(raw);
                    }));
                    box.appendChild(iBlq.wrap); box.appendChild(iEsp.wrap);
                }
            } else if (ac === 'REGEX_PARSE' || ac === 'REGEX_REPLACE') {
                const iVf = this._inputIde('Variável Fonte', passo.variavelFonte || '');
                iVf.input.addEventListener('change', () => mutar(() => { passo.variavelFonte = iVf.input.value; }));
                const iRx = this._inputIde('Padrão Regex', passo.padrao || '');
                iRx.input.addEventListener('change', () => mutar(() => { passo.padrao = iRx.input.value; }));
                const iVd = this._inputIde('Variável Destino', passo.variavelDestino || '');
                iVd.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = iVd.input.value; }));
                box.appendChild(iVf.wrap); box.appendChild(iRx.wrap); box.appendChild(iVd.wrap);
            } else if (ac === 'COMMENT') {
                const iCm = this._inputIde('Texto do Comentário', passo.texto || '');
                iCm.input.addEventListener('change', () => mutar(() => { passo.texto = iCm.input.value; }));
                box.appendChild(iCm.wrap);
            } else if (ac === 'EVAL_EXPRESSION') {
                const iEvVar = this._inputIde('Variável Destino ($_ / $__)', fmtSigVar(passo.variavel || ''));
                if (dlIds.vars) iEvVar.input.setAttribute('list', dlIds.vars);
                iEvVar.input.addEventListener('change', () => mutar(() => { passo.variavel = limparSigiloVar(iEvVar.input.value); }));
                const iEvFx = this._inputIde('Expressão Marca / JS/TS (ex: $_X > 10 ? "Alto" : "Baixo" | $_Obj?.prop ?? 0)', passo.expressao || passo.fx || '');
                if (dlIds.todos) iEvFx.input.setAttribute('list', dlIds.todos);
                const aplicarEv = (nv) => mutar(() => { passo.expressao = nv; });
                iEvFx.input.addEventListener('change', () => aplicarEv(iEvFx.input.value));
                box.appendChild(iEvVar.wrap); box.appendChild(iEvFx.wrap);
                const wEvBar = dom('div', { gridColumn: '1 / -1', padding: '5px 7px', background: '#0b1120', border: '1px solid #334155', borderRadius: '5px' });
                wEvBar.appendChild(this._criarBarraInsercaoExpressaoMarca(ctx, cmd, objsCtx, iEvFx.input, aplicarEv, { modo: 'expressao' }));
                box.appendChild(wEvBar);
            } else if (ac === 'CODE_BLOCK') {
                const taCd = dom('textarea', { width: '100%', minHeight: '72px', padding: '5px 7px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#7dd3fc', fontFamily: 'Consolas, monospace', fontSize: '11px', boxSizing: 'border-box', gridColumn: '1 / -1' });
                taCd.placeholder = 'const { a } = $obj; $res = lista.filter(x => x > 0);';
                taCd.value = String(passo.codigo || '');
                const wTaCd = dom('div', { gridColumn: '1 / -1', position: 'relative', display: 'flex', flexDirection: 'column', gap: '3px' });
                const helpTaCd = dom('div', { fontSize: '10px', fontFamily: 'Consolas, monospace', color: '#94a3b8' }, '💡 Bloco de código flexível: Ctrl+Espaço abre 592 funções · Tab navega parâmetros · Contrato ROOT-00 ativo.');
                wTaCd.append(taCd, helpTaCd);
                const IntCd = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                if (IntCd) {
                    IntCd.anexarContratoCampo(taCd, 'expressao_marca', { container: wTaCd });
                    IntCd.anexar(taCd, {
                        container: wTaCd, helpBar: helpTaCd, multilinha: true,
                        obterIdioma: () => this.idiomaCodigoAutomate || 'pt_BR',
                        aoAlterar: (nv) => mutar(() => { passo.codigo = nv; })
                    });
                }
                taCd.addEventListener('change', () => mutar(() => { passo.codigo = taCd.value; }));
                box.appendChild(wTaCd);
            } else if (ac === 'TAB_EXISTS' || ac === 'WINDOW_EXISTS') {
                const iAlvoJan = this._inputIde(ac === 'TAB_EXISTS' ? 'URL / Título da Guia' : 'Janela / Subtela (#Janela)', ac === 'TAB_EXISTS' ? (passo.padraoUrl || '') : (passo.alvo ? ('#' + String(passo.alvo).replace(/^#_?/, '')) : ''));
                if (ac === 'WINDOW_EXISTS' && dlIds.jans) iAlvoJan.input.setAttribute('list', dlIds.jans);
                iAlvoJan.input.addEventListener('change', () => mutar(() => {
                    if (ac === 'TAB_EXISTS') passo.padraoUrl = iAlvoJan.input.value.trim();
                    else passo.alvo = iAlvoJan.input.value.trim().replace(/^#_?/, '');
                }));
                const iDestEx = this._inputIde('Salvar Boolean em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                if (dlIds.vars) iDestEx.input.setAttribute('list', dlIds.vars);
                iDestEx.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDestEx.input.value); }));
                box.appendChild(iAlvoJan.wrap); box.appendChild(iDestEx.wrap);
            } else if (ac === 'DOM_WATCH_OBJECT' || ac === 'DOM_WAIT_AND_SYNC') {
                const iVarObs = this._inputIde('Variável Associada ($Var)', fmtSigVar(passo.variavel || passo.variavelDestino || ''));
                if (dlIds.vars) iVarObs.input.setAttribute('list', dlIds.vars);
                iVarObs.input.addEventListener('change', () => mutar(() => { passo.variavel = limparSigiloVar(iVarObs.input.value); }));
                const iPropObs = this._inputIde('Propriedade (Text, value, href)', passo.propriedade || 'Text');
                iPropObs.input.addEventListener('change', () => mutar(() => { passo.propriedade = iPropObs.input.value.trim() || 'Text'; }));
                box.appendChild(iVarObs.wrap); box.appendChild(iPropObs.wrap);
                if (ac === 'DOM_WATCH_OBJECT') {
                    const iRotObs = this._inputIde('Ao Atualizar Chamar funcao()', passo.onRefresh ? (String(passo.onRefresh).replace(/\(\)\s*$/, '') + '()') : '');
                    if (dlIds.fns) iRotObs.input.setAttribute('list', dlIds.fns);
                    iRotObs.input.addEventListener('change', () => mutar(() => { passo.onRefresh = iRotObs.input.value.trim().replace(/\(\)\s*$/, ''); }));
                    box.appendChild(iRotObs.wrap);
                } else {
                    const iToutObs = this._inputIde('Timeout (ms)', String(passo.timeoutMs || 15000));
                    iToutObs.input.addEventListener('change', () => mutar(() => { passo.timeoutMs = Number(iToutObs.input.value) || 15000; }));
                    box.appendChild(iToutObs.wrap);
                }
            } else if (ac === 'WEB_SHADOW') {
                const iHostSh = this._inputIde('Host Shadow DOM (CSS)', passo.host || '');
                iHostSh.input.addEventListener('change', () => mutar(() => { passo.host = iHostSh.input.value.trim(); }));
                const iSelSh = this._inputIde('Seletor Interno', passo.seletor || '');
                iSelSh.input.addEventListener('change', () => mutar(() => { passo.seletor = iSelSh.input.value.trim(); }));
                const iDstSh = this._inputIde('Salvar em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                if (dlIds.vars) iDstSh.input.setAttribute('list', dlIds.vars);
                iDstSh.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDstSh.input.value); }));
                box.appendChild(iHostSh.wrap); box.appendChild(iSelSh.wrap); box.appendChild(iDstSh.wrap);
            } else if (ac === 'WEB_DATASET') {
                const iChDs = this._inputIde('Chave dataset (vazio=todos)', passo.chave || '');
                iChDs.input.addEventListener('change', () => mutar(() => { passo.chave = iChDs.input.value.trim(); }));
                const iDstDs = this._inputIde('Salvar em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                if (dlIds.vars) iDstDs.input.setAttribute('list', dlIds.vars);
                iDstDs.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDstDs.input.value); }));
                box.appendChild(iChDs.wrap); box.appendChild(iDstDs.wrap);
            } else if (ac === 'FSM_TRANSITION') {
                const iIdFsm = this._inputIde('Statechart ID', passo.maquinaId || 'fsm_fluxo_principal');
                iIdFsm.input.addEventListener('change', () => mutar(() => { passo.maquinaId = iIdFsm.input.value.trim(); }));
                const iEvFsm = this._inputIde('Evento FSM', passo.evento || '');
                iEvFsm.input.addEventListener('change', () => mutar(() => { passo.evento = iEvFsm.input.value.trim(); }));
                box.appendChild(iIdFsm.wrap); box.appendChild(iEvFsm.wrap);
            } else if (ac === 'SIGNAL_SET') {
                const iNmSig = this._inputIde('Nome do Signal', passo.nome || '');
                iNmSig.input.addEventListener('change', () => mutar(() => { passo.nome = iNmSig.input.value.trim(); }));
                const iVlSig = this._inputIde('Valor ($Var / texto)', passo.valor !== undefined ? String(passo.valor) : '');
                if (dlIds.vars) iVlSig.input.setAttribute('list', dlIds.vars);
                iVlSig.input.addEventListener('change', () => mutar(() => { passo.valor = iVlSig.input.value; }));
                box.appendChild(iNmSig.wrap); box.appendChild(iVlSig.wrap);
            } else if (ac === 'WEB_CLICK_MATCHING') {
                const iAtr = this._inputIde('Atributo (title, text)', passo.atributo || 'title');
                iAtr.input.addEventListener('change', () => mutar(() => { passo.atributo = iAtr.input.value.trim(); }));
                const iRgx = this._inputIde('Regex / ${variavel}', passo.regex || '');
                iRgx.input.addEventListener('change', () => mutar(() => { passo.regex = iRgx.input.value; }));
                box.appendChild(iAtr.wrap); box.appendChild(iRgx.wrap);
            } else if (ac === 'IF_CONDITION' || ac === 'LOOP_WHILE' || ac === 'LOOP_DO_WHILE') {
                if (!passo.condicao) passo.condicao = {};
                const fxAtual = String(passo.fx || passo.condicao.fx || '').trim();
                const modoCond = fxAtual ? 'fx' : ((passo.condicao.operador === 'existeElemento' || passo.condicao.operador === 'naoExisteElemento') ? 'objeto' : 'guiado');
                const sModoC = this._selectIde('Modo da Condição', [
                    { valor: 'fx', rotulo: 'ƒx Expressão Direta (Marca)' },
                    { valor: 'objeto', rotulo: '🧩 Objeto DOM Existe / Não Existe' },
                    { valor: 'guiado', rotulo: '⚖️ Comparar Variável / Página' }
                ], modoCond);
                sModoC.select.addEventListener('change', () => mutar(() => {
                    const nv = sModoC.select.value;
                    if (nv === 'fx') {
                        const exprSug = fxAtual || (passo.condicao.objeto ? ('web.exists(@_' + String(passo.condicao.objeto).replace(/^@_?/, '') + ')') : '$_Condicao');
                        passo.fx = exprSug; passo.condicao = { fx: exprSug };
                    } else if (nv === 'objeto') {
                        delete passo.fx; passo.condicao = { operador: 'existeElemento', objeto: passo.condicao.objeto || (Object.keys(objsCtx)[0] || '') };
                    } else {
                        delete passo.fx; passo.condicao = { operador: 'igual', variavel: passo.condicao.variavel || 'Modo', direita: '' };
                    }
                }));
                box.appendChild(sModoC.wrap);

                if (modoCond === 'fx') {
                    /* ADR-112 / ADR-113 / UX-97 / UX-98: Editor de Condição Marca usando barra DRY compartilhada */
                    const wrapCondFull = dom('div', { gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: '5px', padding: '6px 8px', background: '#0b1120', border: '1px solid #334155', borderRadius: '5px' });
                    const iFx = this._inputIde('Condição Marca (ex: $_Ativo && !isBlank($__Proc) && web.exists(@_Botao))', fxAtual);
                    Object.assign(iFx.input.style, { fontFamily: 'Consolas, monospace', fontSize: '11.5px', color: '#e2e8f0' });
                    const aplicarFx = (novoVal) => mutar(() => { passo.fx = String(novoVal || '').trim(); passo.condicao = { fx: passo.fx }; });
                    iFx.input.addEventListener('change', () => aplicarFx(iFx.input.value));
                    const linTopFx = dom('div', { display: 'flex', gap: '4px', alignItems: 'end' });
                    iFx.wrap.style.flex = '1';
                    linTopFx.appendChild(iFx.wrap);
                    linTopFx.appendChild(criarBtnCapturaRapida('🎯 +Obj', (idCap) => {
                        const clC = String(idCap || '').replace(/^@_?/, '');
                        const cur = (iFx.input.value || fxAtual).trim();
                        aplicarFx(cur ? (cur + ' && web.exists(@_' + clC + ')') : ('web.exists(@_' + clC + ')'));
                    }));
                    wrapCondFull.appendChild(linTopFx);
                    wrapCondFull.appendChild(this._criarBarraInsercaoExpressaoMarca(ctx, cmd, objsCtx, iFx.input, aplicarFx, { modo: 'condicao' }));
                    box.appendChild(wrapCondFull);
                } else if (modoCond === 'objeto') {
                    const sExOp = this._selectIde('Verificação DOM', [
                        { valor: 'existeElemento', rotulo: 'Existe na Página (web.exists)' },
                        { valor: 'naoExisteElemento', rotulo: 'Não Existe na Página (!web.exists)' }
                    ], passo.condicao.operador || 'existeElemento');
                    sExOp.select.addEventListener('change', () => mutar(() => { delete passo.fx; passo.condicao.operador = sExOp.select.value; }));
                    const sCo = this._selectIde('Objeto Alvo', opcoesObj, passo.condicao.objeto || '');
                    sCo.select.addEventListener('change', () => mutar(() => { delete passo.fx; passo.condicao.objeto = sCo.select.value; }));
                    const wCo = dom('div', { display: 'flex', gap: '4px', alignItems: 'end' });
                    sCo.wrap.style.flex = '1';
                    wCo.appendChild(sCo.wrap);
                    wCo.appendChild(criarBtnCapturaRapida('🎯 Capturar', (idCap) => { delete passo.fx; passo.condicao.objeto = idCap; }));
                    box.appendChild(sExOp.wrap); box.appendChild(wCo);
                } else {
                    const sOp = this._selectIde('Operador', OPERADORES.map((o) => ({ valor: o, rotulo: o })), passo.condicao.operador || 'igual');
                    sOp.select.addEventListener('change', () => mutar(() => { delete passo.fx; passo.condicao.operador = sOp.select.value; }));
                    const ehPagOp = String(passo.condicao.operador || '').startsWith('pagina');
                    const pacVIf = this._obterPacoteVariaveisContexto(ctx);
                    const varsLocaisCmd = String((cmd && cmd.parametrosEntrada) || '')
                        .split(',')
                        .map((p) => p.split('=')[0].trim())
                        .filter(Boolean);
                    const locaisDeclIf = (Array.isArray(cmd && cmd.variaveisLocais) ? cmd.variaveisLocais : []).map((v) => v && v.nome).filter(Boolean);
                    const constsIf = Object.keys((ctx && ctx.constantesContexto) || {});
                    const globsIf = (Array.isArray(ctx && ctx.variaveisGlobaisAssociadas) ? ctx.variaveisGlobaisAssociadas : []).map((g) => g && (g.globalNome || g.apelido)).filter(Boolean);
                    const todasVarsIf = Array.from(new Set([].concat(
                        varsLocaisCmd, locaisDeclIf, constsIf, globsIf,
                        Object.keys(pacVIf.escalares || {}),
                        (pacVIf.vinculosDom || []).map((v) => v && v.variavel).filter(Boolean)
                    ))).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
                    let iCv;
                    if (ehPagOp) {
                        iCv = this._inputIde('Texto na Página', passo.condicao.texto || '');
                        iCv.input.addEventListener('change', () => mutar(() => { delete passo.fx; passo.condicao.texto = iCv.input.value; }));
                    } else {
                        const valAtIf = passo.condicao.variavel || '';
                        const opsVarsIf = (todasVarsIf.length > 0 ? [] : [{ valor: '', rotulo: '-- Nenhuma variável (crie em Variáveis) --' }])
                            .concat(todasVarsIf.map((vn) => ({ valor: vn, rotulo: '$' + vn + (varsLocaisCmd.includes(vn) ? ' (local)' : '') })));
                        if (valAtIf && !todasVarsIf.includes(valAtIf)) opsVarsIf.unshift({ valor: valAtIf, rotulo: valAtIf + ' (não declarada)' });
                        iCv = this._selectIde('Variável', opsVarsIf, valAtIf);
                        iCv.select.addEventListener('change', () => mutar(() => { delete passo.fx; passo.condicao.variavel = iCv.select.value; }));
                    }
                    const dirEhVar = Boolean(passo.condicao.direitaVariavel);
                    const sTipoDir = this._selectIde('Tipo Comparação', [
                        { valor: 'valor', rotulo: 'Valor' },
                        { valor: 'variavel', rotulo: 'Variável' }
                    ], dirEhVar ? 'variavel' : 'valor');
                    sTipoDir.select.addEventListener('change', () => mutar(() => {
                        delete passo.fx;
                        if (sTipoDir.select.value === 'variavel') {
                            passo.condicao.direitaVariavel = todasVarsIf[0] || '';
                            delete passo.condicao.direita;
                        } else {
                            delete passo.condicao.direitaVariavel;
                        }
                    }));
                    let iCd;
                    if (dirEhVar) {
                        const valDirVar = passo.condicao.direitaVariavel || '';
                        const opsDirVar = (todasVarsIf.length > 0 ? [] : [{ valor: '', rotulo: '-- Nenhuma variável --' }])
                            .concat(todasVarsIf.map((vn) => ({ valor: vn, rotulo: '$' + vn + (varsLocaisCmd.includes(vn) ? ' (local)' : '') })));
                        if (valDirVar && !todasVarsIf.includes(valDirVar)) opsDirVar.unshift({ valor: valDirVar, rotulo: valDirVar + ' (não declarada)' });
                        iCd = this._selectIde('Comparar com (Variável)', opsDirVar, valDirVar);
                        iCd.select.addEventListener('change', () => mutar(() => { delete passo.fx; passo.condicao.direitaVariavel = iCd.select.value; }));
                    } else {
                        iCd = this._inputIde('Comparar com (Valor)', passo.condicao.direita !== undefined ? String(passo.condicao.direita) : '');
                        iCd.input.addEventListener('change', () => mutar(() => { delete passo.fx; passo.condicao.direita = iCd.input.value; }));
                    }
                    box.appendChild(sOp.wrap); box.appendChild(iCv.wrap); box.appendChild(sTipoDir.wrap); box.appendChild(iCd.wrap);
                }
                if (ac === 'LOOP_WHILE') {
                    const iMax = this._inputIde('Máx Iterações', String(passo.maxIteracoes || 15));
                    iMax.input.addEventListener('change', () => mutar(() => { passo.maxIteracoes = Number(iMax.input.value) || 15; }));
                    box.appendChild(iMax.wrap);
                }
            } else if (ac === 'TAB_CHECK_MATCH' || ac === 'TAB_ACTION_MATCH') {
                const iUrl = this._inputIde('Filtro URL da Guia', passo.padraoUrl || '');
                iUrl.input.addEventListener('change', () => mutar(() => { passo.padraoUrl = iUrl.input.value; }));
                const sOv = this._selectIde('Objeto p/ Conferir DOM', opcoesObj, passo.objetoVerificar || '');
                sOv.select.addEventListener('change', () => mutar(() => { passo.objetoVerificar = sOv.select.value; }));
                const sMd = this._selectIde('Modo Match', [{ valor: 'igual', rotulo: 'igual (==)' }, { valor: 'diferente', rotulo: 'diferente (!=)' }, { valor: 'contem', rotulo: 'contem' }], passo.modoMatch || 'igual');
                sMd.select.addEventListener('change', () => mutar(() => { passo.modoMatch = sMd.select.value; }));
                const iEsp = this._inputIde('Texto Esperado (${$v_Alvo})', passo.textoEsperado || '');
                iEsp.input.addEventListener('change', () => mutar(() => { passo.textoEsperado = iEsp.input.value; }));
                box.appendChild(iUrl.wrap); box.appendChild(sOv.wrap); box.appendChild(sMd.wrap); box.appendChild(iEsp.wrap);

                if (ac === 'TAB_CHECK_MATCH') {
                    const iDst = this._inputIde('Salvar Booleano em', passo.variavelDestino || 'v_AutosConfirmado');
                    iDst.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = iDst.input.value; }));
                    box.appendChild(iDst.wrap);
                } else {
                    const sAcAba = this._selectIde('Ação na Guia', [
                        { valor: 'clicar_e_fechar', rotulo: 'Clicar Objeto e Fechar Guia' },
                        { valor: 'preencher', rotulo: 'Preencher Objeto (Sinalizador)' },
                        { valor: 'clicar', rotulo: 'Apenas Clicar Objeto' },
                        { valor: 'fechar', rotulo: 'Apenas Fechar Guia' }
                    ], passo.acaoNaAba || 'clicar_e_fechar');
                    sAcAba.select.addEventListener('change', () => mutar(() => { passo.acaoNaAba = sAcAba.select.value; }));
                    const sOa = this._selectIde('Objeto da Ação', opcoesObj, passo.objetoAcao || '');
                    sOa.select.addEventListener('change', () => mutar(() => { passo.objetoAcao = sOa.select.value; }));
                    box.appendChild(sAcAba.wrap); box.appendChild(sOa.wrap);
                    if (passo.acaoNaAba === 'preencher') {
                        const iPr = this._inputIde('Texto a Preencher', passo.textoPreencher || '${_Processo_Agora_Tarefa_N}');
                        iPr.input.addEventListener('change', () => mutar(() => { passo.textoPreencher = iPr.input.value; }));
                        box.appendChild(iPr.wrap);
                    }
                }
            } else if (ac === 'CALL_SUBFLOW') {
                const ehExterna = passo.escopoChamada === 'externa' || Boolean(passo.contextoAlvo && passo.contextoAlvo !== ctx.id);
                const sEsc = this._selectIde('Escopo da Sub-rotina', [
                    { valor: 'interna', rotulo: '⚡ Interna (Mesmo Contexto)' },
                    { valor: 'externa', rotulo: '🌐 Externa (Outro Contexto / Guia)' }
                ], ehExterna ? 'externa' : 'interna');
                sEsc.select.addEventListener('change', () => mutar(() => {
                    passo.escopoChamada = sEsc.select.value;
                    if (passo.escopoChamada === 'interna') delete passo.contextoAlvo;
                    else if (!passo.contextoAlvo) {
                        const outro = this.listarContextos().find((c) => c.id !== ctx.id) || ctx;
                        passo.contextoAlvo = outro.id;
                    }
                }));
                box.appendChild(sEsc.wrap);

                let ctxFonteSubs = ctx;
                if (ehExterna) {
                    const opCtxs = this.listarContextos().map((c) => ({ valor: c.id, rotulo: c.id + ' - ' + (c.nome || c.id) }));
                    const sCtx = this._selectIde('Contexto Externo Alvo', opCtxs, passo.contextoAlvo || ctx.id);
                    sCtx.select.addEventListener('change', () => mutar(() => { passo.contextoAlvo = sCtx.select.value; }));
                    box.appendChild(sCtx.wrap);
                    ctxFonteSubs = this.obterContexto(passo.contextoAlvo) || ctx;

                    const sModoExt = this._selectIde('Execução Externa', [
                        { valor: 'local_isolado', rotulo: '📦 Sandbox Isolada (Mesma Guia)' },
                        { valor: 'aba_remota', rotulo: '🗂️ Guia Aberta do Domínio (IPC)' }
                    ], passo.modoExecucaoExterna || 'local_isolado');
                    sModoExt.select.addEventListener('change', () => mutar(() => { passo.modoExecucaoExterna = sModoExt.select.value; }));
                    box.appendChild(sModoExt.wrap);
                }

                const subs = [{ valor: '', rotulo: '-- Selecione ou digite --' }].concat(
                    this.obterComandosContexto(ctxFonteSubs).map((c) => ({ valor: c.nomePad || c.id, rotulo: (c.nomePad || c.id) + ' - ' + (c.nome || c.id) }))
                );
                const sSub = this._selectIde('Sub-rotina Alvo', subs, passo.subfluxo || '');
                sSub.select.addEventListener('change', () => mutar(() => { passo.subfluxo = sSub.select.value; }));
                box.appendChild(sSub.wrap);

                const iArgs = this._inputIde('Argumentos JSON (opcional)', passo.argumentos ? JSON.stringify(passo.argumentos) : '');
                iArgs.input.addEventListener('change', () => mutar(() => {
                    const raw = iArgs.input.value.trim();
                    if (!raw) { delete passo.argumentos; return; }
                    try { passo.argumentos = JSON.parse(raw); } catch (_) { }
                }));
                const iRet = this._inputIde('Salvar Retorno em Variável', passo.variavelRetorno || passo.variavelDestino || '');
                iRet.input.addEventListener('change', () => mutar(() => { passo.variavelRetorno = iRet.input.value.trim(); }));
                const sModoSub = this._selectIde('Execução da Chamada', [
                    { valor: 'false', rotulo: '⏭ Sequencial - Aguardar Concluir (Padrão)' },
                    { valor: 'true', rotulo: '⚡ Paralela - Disparar sem Aguardar' }
                ], passo.execucaoParalela === true ? 'true' : 'false');
                sModoSub.select.addEventListener('change', () => mutar(() => {
                    if (sModoSub.select.value === 'true') passo.execucaoParalela = true;
                    else delete passo.execucaoParalela;
                }));
                box.appendChild(iArgs.wrap);
                box.appendChild(iRet.wrap);
                box.appendChild(sModoSub.wrap);
            } else if (ac === 'RETURN') {
                const iVal = this._inputIde('Valor / ${variavel} a Retornar', passo.valor !== undefined ? String(passo.valor) : '');
                iVal.input.addEventListener('change', () => mutar(() => { passo.valor = iVal.input.value; }));
                box.appendChild(iVal.wrap);
            } else if (ac === 'TRY_CATCH') {
                const iVe = this._inputIde('Variável da Mensagem de Erro', passo.variavelErro || 'v_Erro');
                iVe.input.addEventListener('change', () => mutar(() => { passo.variavelErro = iVe.input.value.trim(); }));
                box.appendChild(iVe.wrap);
            } else if (ac === 'PARALLEL') {
                const sMd = this._selectIde('Sincronização Paralela', [
                    { valor: 'allSettled', rotulo: 'Aguardar Todos (sem interromper)' },
                    { valor: 'race', rotulo: '1º que Concluir Vence (race)' }
                ], passo.modo || 'allSettled');
                sMd.select.addEventListener('change', () => mutar(() => { passo.modo = sMd.select.value; }));
                const iTo = this._inputIde('Timeout por Ramo (ms)', String(passo.timeoutRamoMs || 15000));
                iTo.input.addEventListener('change', () => mutar(() => { passo.timeoutRamoMs = Number(iTo.input.value) || 15000; }));
                const iVr = this._inputIde('Salvar Resultados em', passo.variavelResultados || '');
                iVr.input.addEventListener('change', () => mutar(() => { passo.variavelResultados = iVr.input.value.trim(); }));
                box.appendChild(sMd.wrap); box.appendChild(iTo.wrap); box.appendChild(iVr.wrap);
            }

            if (ac === 'GROUP' || ac === 'REGION') {
                const iNomeG = this._inputIde('Nome do Bloco Organizacional', passo.nome || 'Bloco');
                iNomeG.input.addEventListener('change', () => mutar(() => { passo.nome = iNomeG.input.value.trim() || 'Bloco'; }));
                box.appendChild(iNomeG.wrap);
            } else if (ac === 'COMMENT') {
                const sModoC = this._selectIde('Tipo de Comentário', [
                    { valor: 'linha', rotulo: '// Linha única' },
                    { valor: 'bloco', rotulo: '/* Bloco multilinhas */' }
                ], passo.modo || (String(passo.texto || '').includes('\n') ? 'bloco' : 'linha'));
                sModoC.select.addEventListener('change', () => mutar(() => { passo.modo = sModoC.select.value; }));
                const wrapTxtC = dom('div', { display: 'flex', flexDirection: 'column', gap: '2px', gridColumn: '1 / -1' });
                wrapTxtC.appendChild(dom('label', { fontSize: '10.5px', color: '#94a3b8' }, 'Texto do Comentário'));
                const taC = dom('textarea', {
                    width: '100%', minHeight: '44px', background: '#0f172a', color: '#e2e8f0',
                    border: '1px solid #334155', borderRadius: '4px', padding: '4px 6px', fontSize: '11px', fontFamily: 'Consolas, monospace'
                });
                taC.value = String(passo.texto || '');
                taC.addEventListener('change', () => mutar(() => { passo.texto = taC.value; }));
                wrapTxtC.appendChild(taC);
                box.appendChild(sModoC.wrap);
                box.appendChild(wrapTxtC);
            } else {
                const iComent = this._inputIde('Comentário ao lado (//)', passo.comentario || '');
                iComent.input.placeholder = 'Nota opcional exibida à direita (// ...)';
                iComent.input.addEventListener('change', () => mutar(() => {
                    const v = iComent.input.value.trim();
                    if (v) passo.comentario = v; else delete passo.comentario;
                }));
                box.appendChild(iComent.wrap);
            }

            // Controles transversais Anti-Abort / Retry / Watchdog por passo
            const sPol = this._selectIde('Política de Erro', [
                { valor: 'continuar', rotulo: '🛡️ Continuar Fluxo se Falhar' },
                { valor: 'propagar', rotulo: '↗ Enviar ao Bloco TRY_CATCH' },
                { valor: 'abortar_fluxo', rotulo: '⛔ Abortar Comando' }
            ], passo.politicaErro || 'continuar');
            sPol.select.addEventListener('change', () => mutar(() => { passo.politicaErro = sPol.select.value; }));
            const iRetry = this._inputIde('Auto-Retry em Erro (x)', String(passo.tentativasErro || 0));
            iRetry.input.addEventListener('change', () => mutar(() => { passo.tentativasErro = Math.max(0, Number(iRetry.input.value) || 0); }));
            box.appendChild(sPol.wrap);
            box.appendChild(iRetry.wrap);


            /* ADR-027: Cobertura 100% do Inspetor Visual para TODAS as 91 ações do CATALOGO_ACOES */
            if (ac === 'LOOP_FOREACH') {
                const iIt = this._inputIde('Variável Item ($item)', fmtSigVar(passo.variavelItem || 'item'));
                if (dlIds.vars) iIt.input.setAttribute('list', dlIds.vars);
                iIt.input.addEventListener('change', () => mutar(() => { passo.variavelItem = limparSigiloVar(iIt.input.value) || 'item'; }));
                const iLst = this._inputIde('Lista / Expressão ($lista)', passo.expressaoLista || fmtSigVar(passo.variavelLista || ''));
                if (dlIds.vars) iLst.input.setAttribute('list', dlIds.vars);
                iLst.input.addEventListener('change', () => mutar(() => { passo.variavelLista = limparSigiloVar(iLst.input.value); }));
                box.append(iIt.wrap, iLst.wrap);
            } else if (ac === 'LOOP_RANGE') {
                const iVarR = this._inputIde('Índice ($i)', fmtSigVar(passo.variavelIndice || 'i'));
                iVarR.input.addEventListener('change', () => mutar(() => { passo.variavelIndice = limparSigiloVar(iVarR.input.value) || 'i'; }));
                const iDe = this._inputIde('De', String(passo.de ?? 1));
                iDe.input.addEventListener('change', () => mutar(() => { passo.de = Number(iDe.input.value) || 0; }));
                const iAte = this._inputIde('Até', String(passo.ate ?? 10));
                iAte.input.addEventListener('change', () => mutar(() => { passo.ate = Number(iAte.input.value) || 0; }));
                const iPas = this._inputIde('Passo', String(passo.passo ?? 1));
                iPas.input.addEventListener('change', () => mutar(() => { passo.passo = Number(iPas.input.value) || 1; }));
                box.append(iVarR.wrap, iDe.wrap, iAte.wrap, iPas.wrap);
            } else if (ac === 'MSGBOX' || ac === 'DIALOG_MESSAGE' || ac === 'DIALOG_INPUT' || ac === 'DIALOG_SELECT_LIST' || ac === 'DIALOG_DATE') {
                const iTitD = this._inputIde('Título', passo.titulo || '');
                iTitD.input.addEventListener('change', () => mutar(() => { passo.titulo = iTitD.input.value; }));
                const iMsgD = this._inputIde('Mensagem', passo.mensagem || '');
                iMsgD.input.addEventListener('change', () => mutar(() => { passo.mensagem = iMsgD.input.value; }));
                box.append(iTitD.wrap, iMsgD.wrap);
                if (ac === 'DIALOG_MESSAGE' || ac === 'MSGBOX') {
                    const iBts = this._inputIde('Botões (ex: OK|Cancelar)', passo.botoes || 'OK');
                    iBts.input.addEventListener('change', () => mutar(() => { passo.botoes = iBts.input.value; }));
                    const iToD = this._inputIde('Timeout (s)', String(passo.timeoutSeg ?? 30));
                    iToD.input.addEventListener('change', () => mutar(() => { passo.timeoutSeg = Number(iToD.input.value) || 30; }));
                    const iDstB = this._inputIde('Salvar Botão em ($Var)', fmtSigVar(passo.botaoDestino || passo.variavelDestino || ''));
                    if (dlIds.vars) iDstB.input.setAttribute('list', dlIds.vars);
                    iDstB.input.addEventListener('change', () => mutar(() => { passo.botaoDestino = limparSigiloVar(iDstB.input.value); }));
                    box.append(iBts.wrap, iToD.wrap, iDstB.wrap);
                } else if (ac === 'DIALOG_INPUT' || ac === 'DIALOG_DATE') {
                    const iPadD = this._inputIde('Valor Padrão', passo.valorPadrao || '');
                    iPadD.input.addEventListener('change', () => mutar(() => { passo.valorPadrao = iPadD.input.value; }));
                    const iDstI = this._inputIde('Salvar Valor em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                    if (dlIds.vars) iDstI.input.setAttribute('list', dlIds.vars);
                    iDstI.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDstI.input.value); }));
                    box.append(iPadD.wrap, iDstI.wrap);
                } else if (ac === 'DIALOG_SELECT_LIST') {
                    const iIts = this._inputIde('Variável Lista ($lista)', fmtSigVar(passo.itensVar || ''));
                    if (dlIds.vars) iIts.input.setAttribute('list', dlIds.vars);
                    iIts.input.addEventListener('change', () => mutar(() => { passo.itensVar = limparSigiloVar(iIts.input.value); }));
                    const iFix = this._inputIde('Opções Fixas (|)', passo.opcoesFixas || '');
                    iFix.input.addEventListener('change', () => mutar(() => { passo.opcoesFixas = iFix.input.value; }));
                    const iBtsL = this._inputIde('Botões (ex: ⚙ Configurar:Configurar|↺ Reiniciar:Reiniciar|Executar:OK)', passo.botoes || '');
                    iBtsL.input.addEventListener('change', () => mutar(() => { passo.botoes = iBtsL.input.value; }));
                    const iFecL = this._inputIde('Ação ao Fechar (× / Esc)', passo.acaoFechar || '');
                    iFecL.input.addEventListener('change', () => mutar(() => { passo.acaoFechar = iFecL.input.value.trim(); }));
                    const iDstL = this._inputIde('Salvar Escolha em ($Var)', fmtSigVar(passo.itemDestino || ''));
                    if (dlIds.vars) iDstL.input.setAttribute('list', dlIds.vars);
                    iDstL.input.addEventListener('change', () => mutar(() => { passo.itemDestino = limparSigiloVar(iDstL.input.value); }));
                    const iBtDstL = this._inputIde('Salvar Botão em ($Var)', fmtSigVar(passo.botaoDestino || ''));
                    if (dlIds.vars) iBtDstL.input.setAttribute('list', dlIds.vars);
                    iBtDstL.input.addEventListener('change', () => mutar(() => { passo.botaoDestino = limparSigiloVar(iBtDstL.input.value); }));
                    box.append(iIts.wrap, iFix.wrap, iBtsL.wrap, iFecL.wrap, iDstL.wrap, iBtDstL.wrap);
                }
            } else if (ac === 'DIALOG_FORM') {
                const opsTelas = [{ valor: '', rotulo: '-- Selecione a Tela --' }].concat(Object.keys((ctx && ctx.telasDialogo) || {}).map((k) => ({ valor: k, rotulo: k + ' - ' + ((ctx.telasDialogo[k] && ctx.telasDialogo[k].titulo) || k) })));
                const sTl = this._selectIde('Tela de Diálogo', opsTelas, passo.telaId || '');
                sTl.select.addEventListener('change', () => mutar(() => { passo.telaId = sTl.select.value; }));
                const iBtF = this._inputIde('Salvar Botão em ($Var)', fmtSigVar(passo.botaoDestino || ''));
                if (dlIds.vars) iBtF.input.setAttribute('list', dlIds.vars);
                iBtF.input.addEventListener('change', () => mutar(() => { passo.botaoDestino = limparSigiloVar(iBtF.input.value); }));
                box.append(sTl.wrap, iBtF.wrap);
            } else if (ac === 'CALL_PATH') {
                const iCam = this._inputIde('Caminho Pontuado (abc.x.y)', passo.caminho || '');
                if (dlIds.todos) iCam.input.setAttribute('list', dlIds.todos);
                iCam.input.addEventListener('change', () => mutar(() => { passo.caminho = iCam.input.value.trim(); passo.segmentos = passo.caminho.split('.').filter(Boolean); }));
                const iDstP = this._inputIde('Salvar Retorno em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                if (dlIds.vars) iDstP.input.setAttribute('list', dlIds.vars);
                iDstP.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDstP.input.value); }));
                box.append(iCam.wrap, iDstP.wrap);
            } else if (ac === 'CALL_EVENT') {
                const opsEvC = [{ valor: '', rotulo: '-- Selecione Evento --' }].concat(this.obterEventosContexto(ctx).map((e) => ({ valor: e.id, rotulo: '%' + (e.nome || e.id) })));
                const sEvC = this._selectIde('Evento Alvo (%)', opsEvC, passo.evento || '');
                sEvC.select.addEventListener('change', () => mutar(() => { passo.evento = sEvC.select.value; }));
                box.append(sEvC.wrap);
            } else if (ac === 'TAB_VERIFY' || ac === 'TAB_STATE' || ac === 'TAB_WAIT_LOADED' || ac === 'TAB_IS_BLANK' || ac === 'TAB_HAS_OBJECT' || ac === 'TAB_WAIT_OBJECT' || ac === 'TAB_CLOSE') {
                const iAlvoG = this._inputIde('Janela (#Win) ou URL', passo.padraoUrl || '');
                if (dlIds.janelas) iAlvoG.input.setAttribute('list', dlIds.janelas);
                iAlvoG.input.addEventListener('change', () => mutar(() => { passo.padraoUrl = iAlvoG.input.value.trim(); }));
                box.appendChild(iAlvoG.wrap);
                if (ac !== 'TAB_CLOSE') {
                    const iFrG = this._inputIde('Subframe específico (opc., ex: iframe#frame-tarefa)', passo.frameSeletor || '');
                    iFrG.input.addEventListener('change', () => mutar(() => { passo.frameSeletor = iFrG.input.value.trim(); }));
                    box.appendChild(iFrG.wrap);
                }
                if (ac === 'TAB_VERIFY' || ac === 'TAB_STATE' || ac === 'TAB_HAS_OBJECT' || ac === 'TAB_WAIT_OBJECT') {
                    const sObjG = this._selectIde('Objeto na Guia (@)', opcoesObj, passo.objetoVerificar || '');
                    sObjG.select.addEventListener('change', () => mutar(() => { passo.objetoVerificar = sObjG.select.value; }));
                    box.appendChild(sObjG.wrap);
                }
                if (ac === 'TAB_VERIFY') {
                    const iEspG = this._inputIde('Texto / Processo Esperado ($Var)', passo.textoEsperado || '');
                    if (dlIds.vars) iEspG.input.setAttribute('list', dlIds.vars);
                    iEspG.input.addEventListener('change', () => mutar(() => { passo.textoEsperado = iEspG.input.value; }));
                    const iRxG = this._inputIde('Regex Extração (opc.)', passo.regexExtrair || '');
                    iRxG.input.addEventListener('change', () => mutar(() => { passo.regexExtrair = iRxG.input.value; }));
                    box.append(iEspG.wrap, iRxG.wrap);
                }
                if (ac === 'TAB_VERIFY' || ac === 'TAB_WAIT_LOADED' || ac === 'TAB_WAIT_OBJECT') {
                    const kTo = ac === 'TAB_VERIFY' ? 'aguardarCargaMs' : 'timeoutMs';
                    const iToG = this._inputIde('Timeout / Espera (ms)', String(passo[kTo] ?? 8000));
                    iToG.input.addEventListener('change', () => mutar(() => { passo[kTo] = Math.max(0, Number(iToG.input.value) || 0); }));
                    box.appendChild(iToG.wrap);
                }
                const sFilG = this._selectIde('Apenas Guias Filhas?', [{ valor: 'true', rotulo: 'Sim (onlyChildren=true)' }, { valor: 'false', rotulo: 'Não (todas as guias)' }], String(passo.apenasFilhas !== false));
                sFilG.select.addEventListener('change', () => mutar(() => { passo.apenasFilhas = sFilG.select.value !== 'false'; }));
                const iDstG = this._inputIde('Salvar Resultado em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                if (dlIds.vars) iDstG.input.setAttribute('list', dlIds.vars);
                iDstG.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDstG.input.value); }));
                box.append(sFilG.wrap, iDstG.wrap);
            } else if (ac === 'WEB_SMART_CLICK' || ac === 'WEB_SMART_FILL' || ac === 'WEB_SMART_SELECT' || ac === 'WEB_LOCATE' || ac === 'WEB_WAIT_READY') {
                if (ac !== 'WEB_WAIT_READY') {
                    const iAlvW = this._inputIde('Alvo (@Obj, texto, css ou spec)', passo.objeto || '');
                    if (dlIds.objetos) iAlvW.input.setAttribute('list', dlIds.objetos);
                    iAlvW.input.addEventListener('change', () => mutar(() => { passo.objeto = iAlvW.input.value.trim(); }));
                    box.appendChild(iAlvW.wrap);
                }
                if (ac === 'WEB_SMART_FILL' || ac === 'WEB_SMART_SELECT') {
                    const kTxW = ac === 'WEB_SMART_SELECT' ? 'opcao' : 'texto';
                    const iTxW = this._inputIde(ac === 'WEB_SMART_SELECT' ? 'Opção' : 'Texto', passo[kTxW] || '');
                    if (dlIds.vars) iTxW.input.setAttribute('list', dlIds.vars);
                    iTxW.input.addEventListener('change', () => mutar(() => { passo[kTxW] = iTxW.input.value; }));
                    box.appendChild(iTxW.wrap);
                }
                const iFrW = this._inputIde('Subframe (opc.)', passo.withinFrame || '');
                iFrW.input.addEventListener('change', () => mutar(() => { passo.withinFrame = iFrW.input.value.trim(); }));
                const iBusyW = this._inputIde('Seletores de Ocupado (busySelectors / $C_BUSY_SELECTORS)', passo.busySelectors || '');
                if (dlIds.vars) iBusyW.input.setAttribute('list', dlIds.vars);
                iBusyW.input.addEventListener('change', () => mutar(() => { passo.busySelectors = iBusyW.input.value; }));
                const iToW = this._inputIde('Timeout (ms)', String(passo.timeoutMs || 15000));
                iToW.input.addEventListener('change', () => mutar(() => { passo.timeoutMs = Math.max(200, Number(iToW.input.value) || 15000); }));
                box.append(iFrW.wrap, iBusyW.wrap, iToW.wrap);
            } else if (ac === 'CONST_SET' || ac === 'VAR_DESTROY') {
                const iNmCv = this._inputIde(ac === 'CONST_SET' ? 'Nome da Constante' : 'Variável a Destruir', fmtSigVar(passo.variavel || passo.nome || ''));
                if (dlIds.vars) iNmCv.input.setAttribute('list', dlIds.vars);
                iNmCv.input.addEventListener('change', () => mutar(() => { passo.variavel = limparSigiloVar(iNmCv.input.value); }));
                box.appendChild(iNmCv.wrap);
                if (ac === 'CONST_SET') {
                    const iVlCv = this._inputIde('Valor Imutável', passo.valor !== undefined ? String(passo.valor) : '');
                    iVlCv.input.addEventListener('change', () => mutar(() => { passo.valor = iVlCv.input.value; }));
                    box.appendChild(iVlCv.wrap);
                }
            } else if (ac === 'TAB_READ') {
                const iUrlR = this._inputIde('Filtro URL da Guia', passo.padraoUrl || '');
                iUrlR.input.addEventListener('change', () => mutar(() => { passo.padraoUrl = iUrlR.input.value.trim(); }));
                const sObjR = this._selectIde('Objeto na Guia (@)', opcoesObj, passo.objetoVerificar || '');
                sObjR.select.addEventListener('change', () => mutar(() => { passo.objetoVerificar = sObjR.select.value; }));
                const iRxR = this._inputIde('Regex Extração (opc.)', passo.regexExtrair || '');
                iRxR.input.addEventListener('change', () => mutar(() => { passo.regexExtrair = iRxR.input.value; }));
                const iWtR = this._inputIde('Aguardar Carga (ms)', String(passo.aguardarCargaMs || 0));
                iWtR.input.addEventListener('change', () => mutar(() => { passo.aguardarCargaMs = Math.max(0, Number(iWtR.input.value) || 0); }));
                const iDstR = this._inputIde('Salvar Texto em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                if (dlIds.vars) iDstR.input.setAttribute('list', dlIds.vars);
                iDstR.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDstR.input.value); }));
                box.append(iUrlR.wrap, sObjR.wrap, iRxR.wrap, iWtR.wrap, iDstR.wrap);
            } else if (ac === 'FALLBACK_CHAIN') {
                const sPolF = this._selectIde('Critério de Failback', [
                    { valor: 'erro_ou_vazio', rotulo: 'Erro, falso ou vazio' },
                    { valor: 'erro', rotulo: 'Somente em exceção/erro' }
                ], passo.politica || 'erro_ou_vazio');
                sPolF.select.addEventListener('change', () => mutar(() => { passo.politica = sPolF.select.value; }));
                const btnAddRamoFb = this._btnIde('+ Adicionar Ramo Failback', '#b45309', '#ffffff', () => mutar(() => {
                    if (!Array.isArray(passo.ramos)) passo.ramos = [[]];
                    passo.ramos.push([]);
                }));
                box.append(sPolF.wrap, btnAddRamoFb);
            } else if (ac === 'RETRY_BLOCK') {
                const iMaxR = this._inputIde('Máx. Tentativas', String(passo.maxTentativas ?? 3));
                iMaxR.input.addEventListener('change', () => mutar(() => { passo.maxTentativas = Math.max(1, Number(iMaxR.input.value) || 3); }));
                const iBkR = this._inputIde('Backoff Inicial (ms)', String(passo.backoffMs ?? 400));
                iBkR.input.addEventListener('change', () => mutar(() => { passo.backoffMs = Math.max(50, Number(iBkR.input.value) || 400); }));
                box.append(iMaxR.wrap, iBkR.wrap);
            } else if (ac === 'TAB_SCOPE') {
                const iUrlS = this._inputIde('Padrão URL da Guia', passo.padraoUrl || '');
                iUrlS.input.addEventListener('change', () => mutar(() => { passo.padraoUrl = iUrlS.input.value.trim(); }));
                box.append(iUrlS.wrap);
            } else if (ac === 'ONCE_PER_KEY') {
                const iChO = this._inputIde('Chave Única ($Var)', passo.chave || '');
                if (dlIds.vars) iChO.input.setAttribute('list', dlIds.vars);
                iChO.input.addEventListener('change', () => mutar(() => { passo.chave = iChO.input.value; }));
                box.append(iChO.wrap);
            } else if (ac === 'THROW_ERROR' || ac === 'STOP_FLOW') {
                const iMsgE = this._inputIde('Mensagem', passo.mensagem || '');
                iMsgE.input.addEventListener('change', () => mutar(() => { passo.mensagem = iMsgE.input.value; }));
                box.append(iMsgE.wrap);
            } else if (ac === 'VAR_INC' || ac === 'VAR_DEC') {
                const iVarId = this._inputIde('Variável ($Var)', fmtSigVar(passo.variavel || ''));
                if (dlIds.vars) iVarId.input.setAttribute('list', dlIds.vars);
                iVarId.input.addEventListener('change', () => mutar(() => { passo.variavel = limparSigiloVar(iVarId.input.value); }));
                const iQtdId = this._inputIde('Delta', String(passo.valor ?? 1));
                iQtdId.input.addEventListener('change', () => mutar(() => { passo.valor = Number(iQtdId.input.value) || 1; }));
                box.append(iVarId.wrap, iQtdId.wrap);
            } else if (['LIST_CREATE', 'LIST_ADD', 'LIST_REMOVE', 'LIST_SORT', 'LIST_UNIQUE', 'LIST_FILTER'].includes(ac)) {
                const iVarL = this._inputIde('Variável Lista ($lista)', fmtSigVar(passo.variavel || ''));
                if (dlIds.vars) iVarL.input.setAttribute('list', dlIds.vars);
                iVarL.input.addEventListener('change', () => mutar(() => { passo.variavel = limparSigiloVar(iVarL.input.value); }));
                box.append(iVarL.wrap);
                if (ac === 'LIST_ADD' || ac === 'LIST_REMOVE') {
                    const iItemL = this._inputIde('Item / Valor', passo.item !== undefined ? String(passo.item) : '');
                    iItemL.input.addEventListener('change', () => mutar(() => { passo.item = iItemL.input.value; }));
                    box.append(iItemL.wrap);
                } else if (ac === 'LIST_FILTER') {
                    const iTermL = this._inputIde('Termo de Filtro', passo.termo || '');
                    iTermL.input.addEventListener('change', () => mutar(() => { passo.termo = iTermL.input.value; }));
                    const iDstFl = this._inputIde('Salvar Resultado em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                    if (dlIds.vars) iDstFl.input.setAttribute('list', dlIds.vars);
                    iDstFl.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDstFl.input.value); }));
                    box.append(iTermL.wrap, iDstFl.wrap);
                }
            } else if (ac === 'TABLE_LOOKUP') {
                const iTb = this._inputIde('Tabela / Matriz', passo.tabela || '');
                iTb.input.addEventListener('change', () => mutar(() => { passo.tabela = iTb.input.value.trim(); }));
                const iCol = this._inputIde('Coluna Busca', passo.colunaBusca || '');
                iCol.input.addEventListener('change', () => mutar(() => { passo.colunaBusca = iCol.input.value.trim(); }));
                const iValB = this._inputIde('Valor Busca', passo.valorBusca || '');
                iValB.input.addEventListener('change', () => mutar(() => { passo.valorBusca = iValB.input.value; }));
                const iMapC = this._inputIde('Mapeamento (Col=>Var;...)', passo.mapearColunas || '');
                iMapC.input.addEventListener('change', () => mutar(() => { passo.mapearColunas = iMapC.input.value; }));
                box.append(iTb.wrap, iCol.wrap, iValB.wrap, iMapC.wrap);
            } else if (ac === 'JSON_PARSE' || ac === 'JSON_STRINGIFY') {
                const iSrcJ = this._inputIde(ac === 'JSON_PARSE' ? 'Texto JSON / ${$Var}' : 'Variável Origem ($Var)', ac === 'JSON_PARSE' ? (passo.texto || '') : fmtSigVar(passo.variavel || ''));
                if (dlIds.vars) iSrcJ.input.setAttribute('list', dlIds.vars);
                iSrcJ.input.addEventListener('change', () => mutar(() => {
                    if (ac === 'JSON_PARSE') passo.texto = iSrcJ.input.value;
                    else passo.variavel = limparSigiloVar(iSrcJ.input.value);
                }));
                const iDstJ = this._inputIde('Salvar em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                if (dlIds.vars) iDstJ.input.setAttribute('list', dlIds.vars);
                iDstJ.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDstJ.input.value); }));
                box.append(iSrcJ.wrap, iDstJ.wrap);
            } else if (ac === 'SWITCH') {
                const iExpS = this._inputIde('Expressão / Variável ($Var)', passo.expressao || passo.fx || '');
                if (dlIds.vars) iExpS.input.setAttribute('list', dlIds.vars);
                iExpS.input.addEventListener('change', () => mutar(() => { passo.expressao = iExpS.input.value; }));
                const btnAddCs = this._btnIde('+ Novo Case', '#7e22ce', '#ffffff', () => mutar(() => {
                    if (!Array.isArray(passo.casos)) passo.casos = [];
                    passo.casos.push({ tipo: 'igual', valor: 'valor', passos: [] });
                }));
                box.append(iExpS.wrap, btnAddCs);
            } else if (ac === 'ERROR_BLOCK') {
                const iNmEb = this._inputIde('Nome do Bloco', passo.nome || 'Protegido');
                iNmEb.input.addEventListener('change', () => mutar(() => { passo.nome = iNmEb.input.value; }));
                const sMdEb = this._selectIde('Política em Erro', [{ valor: 'continue', rotulo: 'Continuar' }, { valor: 'stop', rotulo: 'Parar Fluxo' }], passo.modoErro || 'continue');
                sMdEb.select.addEventListener('change', () => mutar(() => { passo.modoErro = sMdEb.select.value; }));
                box.append(iNmEb.wrap, sMdEb.wrap);
            } else if (ac === 'CLICK_LINK') {
                const sObLk = this._selectIde('Container / Menu (@)', opcoesObj, passo.objetoMenu || passo.objeto || '');
                sObLk.select.addEventListener('change', () => mutar(() => { passo.objetoMenu = sObLk.select.value; }));
                const iTxtLk = this._inputIde('Texto do Link / Item', passo.texto || '');
                iTxtLk.input.addEventListener('change', () => mutar(() => { passo.texto = iTxtLk.input.value; }));
                box.append(sObLk.wrap, iTxtLk.wrap);
            } else if (ac === 'SEND_KEYS') {
                const iTcl = this._inputIde('Tecla (Enter, Escape, Tab)', passo.tecla || 'Enter');
                iTcl.input.addEventListener('change', () => mutar(() => { passo.tecla = iTcl.input.value.trim() || 'Enter'; }));
                const sObSk = this._selectIde('Objeto Focado (opc.)', opcoesObj, passo.objeto || '');
                sObSk.select.addEventListener('change', () => mutar(() => { passo.objeto = sObSk.select.value; }));
                box.append(iTcl.wrap, sObSk.wrap);
            } else if (ac === 'WAIT_WEB_CONTENT' || ac === 'IF_WEB_CONTAINS') {
                const iTxtPg = this._inputIde('Texto / Regex na Página', passo.texto || passo.regex || '');
                iTxtPg.input.addEventListener('change', () => mutar(() => { passo.texto = iTxtPg.input.value; }));
                const iDstPg = this._inputIde(ac === 'WAIT_WEB_CONTENT' ? 'Timeout (ms)' : 'Salvar Boolean em ($Var)', ac === 'WAIT_WEB_CONTENT' ? String(passo.timeoutMs || 10000) : fmtSigVar(passo.variavelDestino || ''));
                iDstPg.input.addEventListener('change', () => mutar(() => {
                    if (ac === 'WAIT_WEB_CONTENT') passo.timeoutMs = Number(iDstPg.input.value) || 10000;
                    else passo.variavelDestino = limparSigiloVar(iDstPg.input.value);
                }));
                box.append(iTxtPg.wrap, iDstPg.wrap);
            } else if (ac === 'NAVIGATE_URL') {
                const iUrlNv = this._inputIde('URL de Destino', passo.url || '');
                iUrlNv.input.addEventListener('change', () => mutar(() => { passo.url = iUrlNv.input.value.trim(); }));
                box.append(iUrlNv.wrap);
            } else if (ac === 'COMPUTE_DATE_OFFSET') {
                const iDtB = this._inputIde('Data Base (vazio=hoje)', passo.dataBase || '');
                iDtB.input.addEventListener('change', () => mutar(() => { passo.dataBase = iDtB.input.value; }));
                const iDias = this._inputIde('Dias (+/-)', String(passo.dias ?? 0));
                iDias.input.addEventListener('change', () => mutar(() => { passo.dias = Number(iDias.input.value) || 0; }));
                const iDstDt = this._inputIde('Salvar Data em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                if (dlIds.vars) iDstDt.input.setAttribute('list', dlIds.vars);
                iDstDt.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDstDt.input.value); }));
                box.append(iDtB.wrap, iDias.wrap, iDstDt.wrap);
            } else if (ac === 'CLIPBOARD_GET' || ac === 'CLIPBOARD_SET' || ac === 'CLIPBOARD_CLEAR') {
                if (ac === 'CLIPBOARD_GET') {
                    const iDstC = this._inputIde('Salvar Conteúdo em ($Var)', fmtSigVar(passo.variavelDestino || ''));
                    if (dlIds.vars) iDstC.input.setAttribute('list', dlIds.vars);
                    iDstC.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = limparSigiloVar(iDstC.input.value); }));
                    box.append(iDstC.wrap);
                } else if (ac === 'CLIPBOARD_SET') {
                    const iTxtC = this._inputIde('Texto para Copiar', passo.texto || '');
                    iTxtC.input.addEventListener('change', () => mutar(() => { passo.texto = iTxtC.input.value; }));
                    box.append(iTxtC.wrap);
                } else {
                    box.appendChild(dom('div', { color: '#94a3b8', fontSize: '10.5px', padding: '4px 0' }, 'Limpa a área de transferência sem parâmetros adicionais.'));
                }
            } else if (ac === 'READ_SUBTELA_STATES') {
                const opsSubR = [{ valor: '', rotulo: '-- Tela Atual --' }].concat((Array.isArray(ctx && ctx.subtelas) ? ctx.subtelas : []).map((s) => ({ valor: s.id, rotulo: '#' + (s.nome || s.id) })));
                const sSubR = this._selectIde('Subtela (#)', opsSubR, passo.subtelaId || '');
                sSubR.select.addEventListener('change', () => mutar(() => { passo.subtelaId = sSubR.select.value; }));
                box.append(sSubR.wrap);
            } else if (ac === 'DOM_REFRESH_BINDINGS') {
                const sObRf = this._selectIde('Objeto Alvo (vazio=todos)', opcoesObj, passo.objeto || '');
                sObRf.select.addEventListener('change', () => mutar(() => { passo.objeto = sObRf.select.value; }));
                box.append(sObRf.wrap);
            } else if (ac === 'SEMAPHORE_DELEGATE' || ac === 'SEMAPHORE_REVOKE') {
                const iSemT = this._inputIde('Semáforo / Token', passo.variavel || passo.token || '');
                iSemT.input.addEventListener('change', () => mutar(() => { passo.variavel = iSemT.input.value.trim(); }));
                box.append(iSemT.wrap);
            } else if (ac === 'DISPATCH_ACTION') {
                const sObDa = this._selectIde('Objeto (@)', opcoesObj, passo.objeto || '');
                sObDa.select.addEventListener('change', () => mutar(() => { passo.objeto = sObDa.select.value; }));
                const iEvDa = this._inputIde('Tipo Evento', passo.tipoEvento || 'input');
                iEvDa.input.addEventListener('change', () => mutar(() => { passo.tipoEvento = iEvDa.input.value.trim(); }));
                box.append(sObDa.wrap, iEvDa.wrap);
            } else if (ac === 'BREAK' || ac === 'CONTINUE') {
                box.appendChild(dom('div', { color: '#fb923c', fontSize: '10.5px', padding: '4px 0' }, ac === 'BREAK' ? 'Interrompe o laço atual imediatamente.' : 'Avança para a próxima iteração do laço.'));
            }

            /* ADR-027: Campo universal de Contingência (fallback) aplicável a qualquer instrução do fluxo */
            if (!['COMMENT', 'BREAK', 'CONTINUE', 'FALLBACK_CHAIN'].includes(ac)) {
                const fbOrig = passo.fallback !== undefined ? passo.fallback : passo.failback;
                const fbAtualStr = fbOrig
                    ? (fbOrig.tipo === 'valor'
                        ? JSON.stringify(fbOrig.valor)
                        : (fbOrig.expressao || this._descreverFallbackCurto(fbOrig)))
                    : '';
                const iFbUni = this._inputIde('🛟 Failback em erro/vazio (opc.: null, "", funcao())', fbAtualStr);
                if (dlIds.todos) iFbUni.input.setAttribute('list', dlIds.todos);
                iFbUni.input.addEventListener('change', () => mutar(() => {
                    const vFb = iFbUni.input.value.trim();
                    if (!vFb) { delete passo.fallback; delete passo.failback; return; }
                    const pMdFb = this._obterParserMd();
                    passo.fallback = (pMdFb && typeof pMdFb._compilarClausulaFallbackSpec === 'function')
                        ? pMdFb._compilarClausulaFallbackSpec(vFb)
                        : { tipo: 'expressao', expressao: vFb };
                }));
                box.appendChild(iFbUni.wrap);
            }

            /* ADR-021: Faixa compacta de referência e sugestão de sigilos canônicos no editor de linha */
            const barSig = dom('div', {
                gridColumn: '1 / -1', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                flexWrap: 'wrap', gap: '4px', paddingTop: '4px', marginTop: '2px', borderTop: '1px dashed #1e293b',
                fontSize: '10px', color: '#94a3b8'
            });
            const legSig = dom('span', null, 'Sigilos (padrão visual; aceito também sem símbolo): ');
            const chipsSig = dom('div', { display: 'inline-flex', flexWrap: 'wrap', gap: '4px' });
            [
                ['$Var', '#a3e635', 'Variáveis ($v_X, $global.X)'],
                ['@Obj', '#38bdf8', 'Objetos DOM (@Obj_Botao, @Obj.exists)'],
                ['#Jan', '#2dd4bf', 'Janelas / Subtelas (#Win_Tela.exists)'],
                ['%Evt', '#34d399', 'Eventos (%Evt_Carga)'],
                ['func()', '#c4b5fd', 'Funções e procedimentos sempre com ()']
            ].forEach(([txtS, corS, tipS]) => {
                const sp = dom('code', { padding: '0 4px', borderRadius: '3px', background: '#020617', border: '1px solid #334155', color: corS, fontFamily: 'Consolas, monospace', fontSize: '9.5px' }, txtS);
                sp.title = tipS;
                chipsSig.appendChild(sp);
            });
            barSig.append(legSig, chipsSig);
            box.appendChild(barSig);
            return box;
        }

        // =====================================================================
        // NIVEL 2: EDITOR IDE DE OBJETOS DA PAGINA
        // =====================================================================
        _iniciarNovoObjeto(ctx, subtelaIdPadrao = '') {
            const filtroStAt = (this.visaoAtual && this.visaoAtual.filtroSubtela && this.visaoAtual.filtroSubtela !== 'TODAS' && this.visaoAtual.filtroSubtela !== '__contexto__') ? this.visaoAtual.filtroSubtela : '';
            const subPad = subtelaIdPadrao !== '' ? String(subtelaIdPadrao || filtroStAt) : '';
            const nomeJan = this._obterNomeJanelaSubtela(ctx, subPad);
            const sufixoO = Date.now().toString(36).slice(-4);
            const idNovo = this._sugerirNomeComPai('Obj_', '', nomeJan, '') + (nomeJan ? '_' : '') + sufixoO;
            this.cacheRascunhosObj[idNovo] = {
                _novo: true,
                _origem: 'usuario',
                contextoId: ctx.id,
                subtelaId: subPad,
                id: idNovo,
                descricao: '',
                frames: [],
                seletores: [{ tipo: 'CSS', expressao: '', cardinalidade: 'unico', indicePadrao: '', descricao: '' }]
            };
            this.historicoUndoSeletor = [];
            this.abrirItemEmAba('editor_objeto', idNovo, idNovo);
        }

        _garantirVariavelAutoObjeto(ctx, ob) {
            if (!ctx || !ob || !ob.id) return;
            const slot = this._garantirSlotVariaveisUsuario(ctx.id);
            const pac = this._obterPacoteVariaveisContexto(ctx);
            const listaAtual = Array.isArray(slot.vinculosDom) ? slot.vinculosDom.slice() : pac.vinculosDom.slice();
            const nomeJanAuto = this._obterNomeJanelaSubtela(ctx, ob.subtelaId);
            const nomeVarAuto = this._sugerirNomeComPai('Var_', '', ob.id, nomeJanAuto);
            const jaTemPorObj = listaAtual.some((v) => v && v.objeto === ob.id);
            const jaTemPorNome = listaAtual.some((v) => v && v.variavel === nomeVarAuto);
            if (!jaTemPorObj && !jaTemPorNome) {
                listaAtual.push({
                    variavel: nomeVarAuto,
                    objeto: ob.id,
                    indice: ob.indicePadrao || '1',
                    propriedade: 'Text',
                    eventos: 'auto',
                    aoMudarRotina: '',
                    regex: ''
                });
                slot.vinculosDom = listaAtual;
            }
        }

        async _salvarObjetoAtual(ctx, evitarRender = false) {
            const idAntigo = this.visaoAtual.itemId;
            const ob = this.cacheRascunhosObj[idAntigo];
            if (!ob) return false;
            const idNovo = this._aplicarPrefixoUid(ob.id, 'Obj_');
            ob.id = idNovo;
            const selsLimpos = ob.seletores.filter((s) => String(s.expressao || '').trim());
            if (!idNovo || selsLimpos.length === 0) {
                this.avisoTexto = 'Informe um UID válido (sem espaços) e ao menos 1 seletor válido.';
                this.avisoTipo = 'erro';
                this.renderizar();
                return false;
            }
            const IntObjS = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
            if (IntObjS && typeof IntObjS.auditarObjeto === 'function') {
                const rObjS = IntObjS.auditarObjeto(Object.assign({}, ob, { id: idNovo, seletores: selsLimpos }), idNovo);
                if (!rObjS.ok) {
                    this.notificarCentral('erro', `Contrato bloqueou salvamento de "@_${idNovo}": ${rObjS.erros[0].mensagem}`, { origem: 'salvar_objeto', codigo: 'CONTRATO_SALVAR_OBJ' }); return false;
                }
            }
            if (idNovo !== idAntigo) {
                const objsExistentes = this.obterObjetosContexto(ctx);
                if (objsExistentes[idNovo]) {
                    this.avisoTexto = 'Já existe outro objeto com o UID "' + idNovo + '" neste contexto.';
                    this.avisoTipo = 'erro';
                    this.renderizar();
                    return false;
                }
                if (this.objetosUsuario[idAntigo]) delete this.objetosUsuario[idAntigo];
                delete this.cacheRascunhosObj[idAntigo];
                this.cacheRascunhosObj[idNovo] = ob;
                this._propagarRenomeacaoNoContexto(ctx, 'objeto', idAntigo, idNovo);
                ob.id = idNovo;
                ob._idOriginal = idNovo;
                const slotV = this._garantirSlotVariaveisUsuario(ctx.id);
                const pacV = this._obterPacoteVariaveisContexto(ctx);
                const listaV = Array.isArray(slotV.vinculosDom) ? slotV.vinculosDom : pacV.vinculosDom.slice();
                let alterouVinc = false;
                listaV.forEach((v) => {
                    if (v && v.objeto === idAntigo) {
                        v.objeto = idNovo;
                        if (v.variavel === 'v_' + idAntigo) v.variavel = 'v_' + idNovo;
                        alterouVinc = true;
                    }
                });
                if (alterouVinc) slotV.vinculosDom = listaV;
                const abaAnt = this.abasAbertas.find((a) => a.chave === 'editor_objeto:' + idAntigo);
                if (abaAnt) {
                    abaAnt.chave = 'editor_objeto:' + idNovo;
                    abaAnt.itemId = idNovo;
                    abaAnt.titulo = idNovo;
                    abaAnt.sujo = false;
                }
                this.visaoAtual.itemId = idNovo;
            } else {
                ob.id = idNovo;
            }
            const eraNovo = Boolean(ob._novo);
            this.objetosUsuario[idNovo] = {
                contextoId: ctx.id,
                subtelaId: ob.subtelaId,
                tela: ob.subtelaId || 'principal',
                desabilitado: Boolean(ob.desabilitado),
                cardinalidade: ob.cardinalidade || 'unico',
                indicePadrao: ob.indicePadrao || '',
                frames: ob.frames,
                descricao: ob.descricao,
                seletor: selsLimpos[0].expressao,
                tipo: selsLimpos[0].tipo,
                seletores: selsLimpos.map((s) => ({ tipo: s.tipo.toLowerCase(), expressao: s.expressao.trim(), desabilitado: Boolean(s.desabilitado) }))
            };
            if (eraNovo) {
                this._garantirVariavelAutoObjeto(ctx, ob);
            }
            ob._novo = false;
            const aba = this.abasAbertas.find((a) => a.chave === 'editor_objeto:' + idNovo);
            if (aba) aba.sujo = false;
            await this.persistirTudo('Objeto "' + idNovo + '" salvo no BD (Ctrl+S) e ativo no motor!', !evitarRender);
            if (!(this.guiaAbertaPorCtx && this.guiaAbertaPorCtx[ctx.id] === false)) {
                try { await this.executarPseudoTesteContexto(ctx, false, true); } catch (_) { }
            }
            return true;
        }

        _wsEditorObjetoIde(area, ctx) {
            const idAtual = this.visaoAtual.itemId;
            if (!this.cacheRascunhosObj[idAtual]) {
                const objs = this.obterObjetosContexto(ctx);
                const orig = objs[idAtual];
                if (!orig) {
                    area.appendChild(dom('div', { color: '#fca5a5' }, 'Objeto não encontrado.'));
                    return area;
                }
                const sels = this.normalizarSeletores(orig);
                this.cacheRascunhosObj[idAtual] = {
                    _novo: false,
                    _origem: orig._origem,
                    _editado: orig._editado,
                    contextoId: ctx.id,
                    subtelaId: orig.subtelaId || '',
                    id: idAtual,
                    desabilitado: Boolean(orig.desabilitado || orig.desativado),
                    descricao: orig.descricao || orig.nomeOriginalPad || '',
                    cardinalidade: orig.cardinalidade || 'unico',
                    indicePadrao: orig.indicePadrao || '',
                    frames: Array.isArray(orig.frames) ? clonar(orig.frames) : [],
                    seletores: sels.length > 0 ? sels : [{ tipo: 'CSS', expressao: '' }]
                };
            }

            const ob = this.cacheRascunhosObj[idAtual];
            const refs = this.mapearReferenciasObjetos(ctx)[ob.id] || [];
            const emUso = refs.length > 0;
            const marcarSujoObj = () => {
                this.marcarVisaoAtualSujaEAutoFixar(ctx, true);
            };

            const box = dom('div', { padding: '10px', background: '#1e293b', border: '1px solid ' + (ob.desabilitado ? '#b45309' : '#334155'), borderRadius: '6px' });

            if (ob.desabilitado) {
                const barraEstadoObj = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px', padding: '5px 8px', borderRadius: '5px', background: 'rgba(180, 83, 9, 0.22)', border: '1px solid #d97706' });
                barraEstadoObj.appendChild(dom('span', { fontSize: '11px', fontWeight: '700', color: '#fbbf24' },
                    '🚫 OBJETO DESABILITADO: linhas que o utilizam ficam suspensas e continuam na próxima ação (IF avalia como ausente).'));
                box.appendChild(barraEstadoObj);
            }

            const g1 = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1fr 1.4fr 1.4fr', gap: '6px', marginBottom: '8px' });
            const fId = this._inputIde('UID', ob.id);
            fId.input.addEventListener('input', () => { ob.id = this._sanitizarUid(fId.input.value); marcarSujoObj(); });

            const opcoesSub = [{ valor: '', rotulo: '🏛️ Contexto (Janela Principal)' }].concat((ctx.subtelas || []).map((s) => ({ valor: s.id, rotulo: s.nome || s.id }))); const fSub = this._selectIde('Janela / Subtela', opcoesSub, ob.subtelaId || '');
            fSub.select.addEventListener('change', () => { ob.subtelaId = fSub.select.value; marcarSujoObj(); });

            const fFrames = this._inputIde('Cadeia de iframes (vírgula)', (ob.frames || []).join(', '));
            fFrames.input.addEventListener('input', () => { ob.frames = fFrames.input.value.split(',').map((s) => s.trim()).filter(Boolean); marcarSujoObj(); });

            const fDesc = this._inputIde('Descrição', ob.descricao);
            fDesc.input.addEventListener('input', () => { ob.descricao = fDesc.input.value; marcarSujoObj(); });

            const modoCardAtual = (ob.cardinalidade === 'multiplo' && ob.indicePadrao)
                ? 'multiplo:custom'
                : (ob.cardinalidade === 'multiplo' ? 'multiplo:' : 'unico:');
            const wrapCard = dom('div', { display: 'flex', flexDirection: 'column', gap: '3px' });
            const lblCard = dom('label', { fontSize: '10.5px', color: '#94a3b8', fontWeight: '600' }, 'Cardinalidade / Índice (Fixo ou Variável)');
            const linCard = dom('div', { display: 'flex', gap: '4px', alignItems: 'center' });
            const selCard = document.createElement('select');
            Object.assign(selCard.style, { flex: '1', minWidth: '0', padding: '5px 6px', borderRadius: '4px', background: '#020617', color: '#f8fafc', border: '1px solid #334155', fontSize: '11.5px' });
            [
                { valor: 'unico:', rotulo: '1:1 Único (1º)' },
                { valor: 'multiplo:', rotulo: '1:N Coleção (todos)' },
                { valor: 'multiplo:custom', rotulo: 'Fixo ou Variável' }
            ].forEach((op) => {
                const oEl = dom('option', null, op.rotulo);
                oEl.value = op.valor;
                if (op.valor === modoCardAtual) oEl.selected = true;
                selCard.appendChild(oEl);
            });
            const inpIdxCard = document.createElement('input');
            inpIdxCard.type = 'text';
            inpIdxCard.value = ob.indicePadrao || '';
            inpIdxCard.placeholder = '1, last ou ${this.v}';
            inpIdxCard.title = 'Índice fixo (1, 2, last) ou variável (${this.var}; vazia/nula = 0)';
            inpIdxCard.setAttribute('list', 'dlVarsCardObj');
            if (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) {
                window.JusGovAutomateStudioIntellisense.anexarContratoCampo(inpIdxCard, 'indice_obj');
            }
            Object.assign(inpIdxCard.style, { width: '115px', padding: '5px 6px', borderRadius: '4px', background: '#020617', color: '#a7f3d0', border: '1px solid #334155', fontSize: '11.5px', fontFamily: 'Consolas, monospace', display: modoCardAtual === 'multiplo:custom' ? 'block' : 'none' });
            const dlVarsCard = document.createElement('datalist');
            dlVarsCard.id = 'dlVarsCardObj';
            const pacVarsCard = this._obterPacoteVariaveisContexto(ctx);
            const sugestoesCard = ['1', '2', '3', 'last'].concat(
                Object.keys(pacVarsCard.escalares || {}).map((v) => '${this.' + v + '}'),
                (pacVarsCard.vinculosDom || []).map((v) => '${this.' + v.variavel + '}')
            );
            sugestoesCard.forEach((sg) => { const op = document.createElement('option'); op.value = sg; dlVarsCard.appendChild(op); });
            selCard.addEventListener('change', () => {
                const v = selCard.value;
                if (v === 'multiplo:custom') {
                    ob.cardinalidade = 'multiplo';
                    if (!ob.indicePadrao) ob.indicePadrao = '1';
                    inpIdxCard.value = ob.indicePadrao;
                    inpIdxCard.style.display = 'block';
                } else {
                    const [cd, ix] = v.split(':');
                    ob.cardinalidade = cd || 'unico';
                    ob.indicePadrao = ix || '';
                    inpIdxCard.style.display = 'none';
                }
                marcarSujoObj();
            });
            inpIdxCard.addEventListener('input', () => {
                ob.cardinalidade = 'multiplo';
                ob.indicePadrao = inpIdxCard.value.trim();
                marcarSujoObj();
            });
            linCard.appendChild(selCard);
            linCard.appendChild(inpIdxCard);
            linCard.appendChild(dlVarsCard);
            wrapCard.appendChild(lblCard);
            wrapCard.appendChild(linCard);
            g1.style.gridTemplateColumns = '0.95fr 0.95fr 1.55fr 1.35fr';
            g1.appendChild(fId.wrap); g1.appendChild(fSub.wrap); g1.appendChild(wrapCard); g1.appendChild(fDesc.wrap);
            box.appendChild(g1);
            const refQualObj = this._obterCaminhoQualificadoObjeto(ctx, ob);
            box.appendChild(dom('div', { fontSize: '10.5px', color: '#94a3b8', marginBottom: '6px' }, '💡 Suporta CSS, XPath e referência no código: ' + refQualObj + '[1], ' + refQualObj + '[2], ' + refQualObj + '[last].'));

            const cabSels = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' });
            const esqCabSels = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            esqCabSels.appendChild(dom('strong', { color: '#38bdf8', fontSize: '11.5px' }, 'Seletores CSS / XPath Limpos (busca do 1º ao último; o 1º encontrado vence)'));
/* Botão Online unificado no cabeçalho superior do Studio (ADR-017) */
            cabSels.appendChild(esqCabSels);
            const btnsSel = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' });
            btnsSel.appendChild(this._btnIde('↩ Undo Seletor', '#334155', '#cbd5e1', () => {
                if (this.historicoUndoSeletor.length > 0) {
                    ob.seletores = this.historicoUndoSeletor.pop();
                    this.renderizar();
                }
            }, this.historicoUndoSeletor.length === 0));
            btnsSel.appendChild(this._btnIde('🎯 Capturar da Guia', '#059669', '#ffffff', async () => {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') return;
                const abas = (await chrome.tabs.query({})).filter((a) => a && a.id && /^https?:\/\//i.test(String(a.url || '')));
                if (abas.length === 0) {
                    this.avisoTexto = 'Nenhuma guia HTTP/HTTPS aberta para capturar objeto.';
                    this.avisoTipo = 'erro';
                    this.renderizar();
                    return;
                }
                const stAlvoObj = ob.subtelaId ? (ctx.subtelas || []).find((s) => s && s.id === ob.subtelaId) : null;
                const abasCompativeis = stAlvoObj
                    ? abas.filter((a) => typeof this._subtelaCorrespondeUrlETitulo === 'function' && this._subtelaCorrespondeUrlETitulo(ctx, stAlvoObj, String(a.url || ''), a.title))
                    : abas.filter((a) => this._urlPertenceBaseContexto(ctx, String(a.url || '')));
                if (abasCompativeis.length === 0) {
                    this.avisoTexto = stAlvoObj
                        ? ('Nenhuma guia aberta corresponde à janela selecionada "' + (stAlvoObj.nome || stAlvoObj.id) + '".')
                        : 'Nenhuma guia aberta corresponde ao Contexto (Janela Principal).';
                    this.avisoTipo = 'alerta';
                    this.renderizar();
                    return;
                }
                const alvo = abasCompativeis.slice().sort((a, b) => String(b.url || '').length - String(a.url || '').length)[0];
                const onCapt = (changes, area) => {
                    if (area !== 'local' || !changes.jusgovUltimoObjetoCapturado || !changes.jusgovUltimoObjetoCapturado.newValue) return;
                    const cap = changes.jusgovUltimoObjetoCapturado.newValue;
                    if (cap.modoDestino !== 'captura_objeto' || cap.objetoId !== ob.id) return;
                    chrome.storage.onChanged.removeListener(onCapt);
                    if (Array.isArray(cap.seletores) && cap.seletores.length > 0) {
                        this.historicoUndoSeletor.push(clonar(ob.seletores));
                        ob.seletores = cap.seletores.slice();
                        const stDetectada = this._identificarSubtelaPorUrlETitulo(ctx, cap.urlPagina, cap.tituloPagina);
                        if (stDetectada && stDetectada.id) {
                            ob.subtelaId = stDetectada.id;
                        }
                        if (!String(ob.descricao || '').trim() && String(cap.obsUsuario || '').trim()) {
                            ob.descricao = String(cap.obsUsuario || '').trim();
                        }
                        marcarSujoObj();
                        const infoTela = stDetectada ? (' · Subtela: ' + (stDetectada.nome || stDetectada.id)) : '';
                        this.avisoTexto = `Objeto capturado (${cap.seletores.length} seletor(es) CSS/XPATH)${infoTela}!`;
                        this.avisoTipo = 'ok';
                        this.renderizar();
                    }
                };
                if (chrome.storage && chrome.storage.onChanged) chrome.storage.onChanged.addListener(onCapt);
                await chrome.tabs.update(alvo.id, { active: true });
                if (alvo.windowId && chrome.windows) chrome.windows.update(alvo.windowId, { focused: true }).catch(() => { });
                const abaOrigCap = (chrome.tabs && typeof chrome.tabs.getCurrent === 'function') ? await new Promise((rC) => chrome.tabs.getCurrent((t) => rC(t || null))) : null;
                _comEnviarAba(alvo.id, { acao: 'JUSGOV_INICIAR_CAPTURA_OBJETO', modoDestino: 'captura_objeto', contextoId: ctx.id, objetoId: ob.id, abaOrigemId: abaOrigCap ? abaOrigCap.id : 0, janelaOrigemId: abaOrigCap ? abaOrigCap.windowId : 0 }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            }));

            btnsSel.appendChild(this._btnIde('+ Adicionar seletor alternativo', '#0284c7', '#ffffff', () => {
                ob.seletores.push({ tipo: 'XPATH', expressao: '', cardinalidade: 'unico', indicePadrao: '', descricao: '' });
                marcarSujoObj();
                this.renderizar();
            }));
            btnsSel.appendChild(this._btnIde(ob.desabilitado ? '✓ Reativar Objeto' : '🚫 Desabilitar Objeto', ob.desabilitado ? '#059669' : '#78350f', ob.desabilitado ? '#ffffff' : '#fde68a', () => {
                ob.desabilitado = !ob.desabilitado;
                marcarSujoObj();
                this.renderizar();
            }));
            cabSels.appendChild(btnsSel);
            box.appendChild(cabSels);

            ob.seletores.forEach((sel, idx) => {
                const check = this.validarSeletor(sel.expressao, sel.tipo);
                const row = dom('div', { display: 'grid', gridTemplateColumns: '48px 78px minmax(180px, 1fr) 26px auto', gap: '5px', alignItems: 'center', marginBottom: '5px', padding: '2px 4px', borderRadius: '4px', border: '1px solid transparent' });
                const badgeOrdem = dom('span', { textAlign: 'center', color: idx === 0 ? '#38bdf8' : '#94a3b8', fontSize: '11px', fontWeight: '700', fontFamily: 'Consolas, monospace', cursor: 'grab', userSelect: 'none', background: '#0f172a', border: '1px solid #334155', borderRadius: '4px', padding: '3px 2px' }, '⋮⋮ ' + (idx + 1) + 'º');
                badgeOrdem.title = 'Arraste ou use ↑ / ↓ para alterar a ordem de busca (1º ao último)';
                badgeOrdem.draggable = true;
                badgeOrdem.addEventListener('dragstart', (ev) => {
                    this._idxDragSeletorObj = idx;
                    if (ev.dataTransfer) { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', String(idx)); }
                    row.style.opacity = '0.5';
                });
                badgeOrdem.addEventListener('dragend', () => { row.style.opacity = '1'; row.style.borderColor = 'transparent'; });
                row.addEventListener('dragover', (ev) => {
                    if (typeof this._idxDragSeletorObj === 'number' && this._idxDragSeletorObj !== idx) {
                        ev.preventDefault();
                        row.style.borderColor = '#38bdf8';
                    }
                });
                row.addEventListener('dragleave', () => { row.style.borderColor = 'transparent'; });
                row.addEventListener('drop', (ev) => {
                    ev.preventDefault();
                    row.style.borderColor = 'transparent';
                    const origem = this._idxDragSeletorObj;
                    this._idxDragSeletorObj = null;
                    if (typeof origem === 'number' && origem !== idx && origem >= 0 && origem < ob.seletores.length) {
                        this.historicoUndoSeletor.push(clonar(ob.seletores));
                        const [movido] = ob.seletores.splice(origem, 1);
                        ob.seletores.splice(idx, 0, movido);
                        marcarSujoObj(); this.renderizar();
                    }
                });

                const sTipo = document.createElement('select');
                Object.assign(sTipo.style, { padding: '4px', borderRadius: '4px', background: '#020617', color: '#f8fafc', border: '1px solid #334155', fontSize: '11px', fontFamily: 'Consolas, monospace' });
                ['CSS', 'XPATH', 'TEXTO'].forEach((t) => {
                    const op = dom('option', null, t);
                    op.value = t;
                    if (t === sel.tipo) op.selected = true;
                    sTipo.appendChild(op);
                });
                sTipo.addEventListener('change', () => { sel.tipo = sTipo.value; marcarSujoObj(); this.renderizar(); });

                const inpExpr = document.createElement('input');
                inpExpr.type = 'text';
                inpExpr.value = sel.expressao;
                inpExpr.dataset.ideFocusId = 'sel-obj-' + ob.id + '-' + idx;
                Object.assign(inpExpr.style, { padding: '4px 7px', borderRadius: '4px', background: '#020617', color: '#a7f3d0', border: '1px solid ' + (check.ok ? '#334155' : '#ef4444'), fontSize: '11.5px', fontFamily: 'Consolas, monospace' });
                inpExpr.addEventListener('input', () => { sel.expressao = inpExpr.value; marcarSujoObj(); this.renderizar(); });

                const stIcon = dom('span', { textAlign: 'center', color: check.ok ? '#34d399' : '#f87171', fontWeight: '700' }, check.ok ? '✓' : '⚠');
                stIcon.title = check.ok ? 'Sintaxe válida' : check.msg;

                const inspAtual = this.inspecaoObjetoVivo && this.inspecaoObjetoVivo[ob.id];
                const rSelAtual = inspAtual && Array.isArray(inspAtual.resultadosPorSeletor) ? inspAtual.resultadosPorSeletor[idx] : null;
                const selDesab = Boolean(sel.desabilitado);
                if (selDesab) {
                    row.style.opacity = '0.5';
                    inpExpr.style.textDecoration = 'line-through';
                    inpExpr.style.color = '#64748b';
                }
                const podeNavegarOnline = !selDesab && Boolean(rSelAtual && rSelAtual.encontrado);

                const acoes = dom('div', { display: 'flex', gap: '2px', alignItems: 'center' });
                acoes.appendChild(this._microBtn(selDesab ? '🚫' : '👁', selDesab ? 'Reativar seletor' : 'Desativar seletor sem deletar', false, () => {
                    this.historicoUndoSeletor.push(clonar(ob.seletores));
                    sel.desabilitado = !selDesab;
                    marcarSujoObj(); this.renderizar();
                }, selDesab ? '#fbbf24' : '#94a3b8'));
                acoes.appendChild(this._microBtn('↖Pai', podeNavegarOnline ? 'Subir ao Pai (online)' : 'Disponível apenas quando verificado e encontrado na guia (online)', !podeNavegarOnline, () => {
                    this.historicoUndoSeletor.push(clonar(ob.seletores));
                    const s = sel.expressao.trim();
                    if (sel.tipo === 'XPATH') sel.expressao = s.endsWith('/..') ? s + '/..' : (s.lastIndexOf('/') > 1 ? s.slice(0, s.lastIndexOf('/')) : s + '/..');
                    else { const p = s.split(/\s*>\s*/); sel.expressao = p.length > 1 ? p.slice(0, -1).join(' > ') : ':has(> ' + s + ')'; }
                    marcarSujoObj(); this.renderizar();
                }));
                acoes.appendChild(this._microBtn('↘Filho', podeNavegarOnline ? 'Descer ao Filho (online)' : 'Disponível apenas quando verificado e encontrado na guia (online)', !podeNavegarOnline, () => {
                    this.historicoUndoSeletor.push(clonar(ob.seletores));
                    const s = sel.expressao.trim();
                    if (sel.tipo === 'XPATH') sel.expressao = s.endsWith('/..') ? s.slice(0, -3) : s + '/*[1]';
                    else { const m = s.match(/^:has\(>\s*(.+)\)$/); sel.expressao = m ? m[1] : s + ' > *'; }
                    marcarSujoObj(); this.renderizar();
                }));
                acoes.appendChild(this._microBtn('↑', 'Mover para cima (prioridade maior)', idx === 0, () => {
                    this.historicoUndoSeletor.push(clonar(ob.seletores));
                    const t = ob.seletores[idx - 1]; ob.seletores[idx - 1] = ob.seletores[idx]; ob.seletores[idx] = t;
                    marcarSujoObj(); this.renderizar();
                }));
                acoes.appendChild(this._microBtn('↓', 'Mover para baixo (prioridade menor)', idx >= ob.seletores.length - 1, () => {
                    this.historicoUndoSeletor.push(clonar(ob.seletores));
                    const t = ob.seletores[idx + 1]; ob.seletores[idx + 1] = ob.seletores[idx]; ob.seletores[idx] = t;
                    marcarSujoObj(); this.renderizar();
                }));
                acoes.appendChild(this._microBtn('×', 'Remover seletor', ob.seletores.length <= 1, () => {
                    this.historicoUndoSeletor.push(clonar(ob.seletores));
                    ob.seletores.splice(idx, 1); marcarSujoObj(); this.renderizar();
                }, '#fca5a5'));
                if (rSelAtual) {
                    if (rSelAtual.vencedor) {
                        row.style.borderColor = '#10b981';
                        row.style.background = 'rgba(6, 78, 59, 0.25)';
                        const bWin = this._pill('🏆 VENCEU (' + rSelAtual.qtd + ')', '#064e3b', '#34d399');
                        bWin.title = 'Primeiro seletor encontrado no DOM: este é o utilizado pelo motor.';
                        acoes.prepend(bWin);
                    } else if (rSelAtual.encontrado) {
                        const bSec = this._pill('✓ ' + rSelAtual.qtd, '#0f172a', '#93c5fd');
                        bSec.title = 'Encontrado (' + rSelAtual.qtd + '), mas outro seletor anterior venceu.';
                        acoes.prepend(bSec);
                    } else {
                        const bZero = this._pill('0', '#0f172a', '#64748b');
                        bZero.title = 'Nenhum elemento encontrado para este seletor.';
                        acoes.prepend(bZero);
                    }
                }
                row.appendChild(badgeOrdem); row.appendChild(sTipo); row.appendChild(inpExpr); row.appendChild(stIcon); row.appendChild(acoes);
                box.appendChild(row);
            });

            const inspObj = this.inspecaoObjetoVivo && this.inspecaoObjetoVivo[ob.id];
            if (inspObj) {
                const boxInsp = dom('div', {
                    marginTop: '8px',
                    padding: '8px 10px',
                    background: '#020617',
                    border: '1px solid ' + (inspObj.encontrado ? '#0d9488' : '#475569'),
                    borderRadius: '6px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                });
                const cabInsp = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '11px' });
                cabInsp.appendChild(dom('strong', { color: inspObj.encontrado ? '#34d399' : '#fca5a5' },
                    inspObj.encontrado
                        ? ('🟢 Encontrado(s): ' + inspObj.qtd + ' elemento(s) · "' + (inspObj.titulo || '-') + '"')
                        : ('⚪ Nenhum elemento encontrado na guia "' + (inspObj.titulo || '-') + '"')));
                const acInsp = dom('div', { display: 'flex', gap: '4px', alignItems: 'center' });
                acInsp.appendChild(dom('span', { fontSize: '10px', color: '#64748b', fontFamily: 'Consolas, monospace' }, inspObj.url ? inspObj.url.slice(0, 65) : ''));
                acInsp.appendChild(this._microBtn('✕', 'Fechar painel de inspeção', false, () => { delete this.inspecaoObjetoVivo[ob.id]; this.renderizar(); }, '#94a3b8'));
                cabInsp.appendChild(acInsp);
                boxInsp.appendChild(cabInsp);

                const propsMap = inspObj.propriedades || {};
                const chavesProps = Object.keys(propsMap);
                if (chavesProps.length > 0) {
                    const gradeProps = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '5px' });
                    chavesProps.forEach((nomeP) => {
                        const valP = String(propsMap[nomeP]);
                        const chipP = dom('div', {
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '2px 7px',
                            background: '#0f172a',
                            border: '1px solid #1e293b',
                            borderRadius: '4px',
                            fontFamily: 'Consolas, monospace',
                            fontSize: '10.5px',
                            cursor: 'pointer'
                        });
                        chipP.title = 'Clique para associar uma variável usando a propriedade "' + nomeP + '"';
                        chipP.appendChild(dom('strong', { color: '#38bdf8' }, nomeP + ':'));
                        chipP.appendChild(dom('span', { color: '#a7f3d0', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, valP));
                        chipP.addEventListener('click', async () => {
                            const salvou = await this._salvarObjetoAtual(ctx, true);
                            if (!salvou) return;
                            this.abaVariaveisAtiva = 'vinculos';
                            this.rascunhoNovoVinculoDom = {
                                variavel: 'v_' + ob.id + '_' + nomeP.replace(/[^A-Za-z0-9_]/g, ''),
                                objeto: nomeP.toLowerCase() === 'pagetitle' ? '__page__' : ob.id,
                                indice: ob.indicePadrao || '1',
                                propriedade: nomeP,
                                eventos: 'auto',
                                aoMudarRotina: '',
                                transformacoes: '',
                                regex: ''
                            };
                            this.navegarPara({ tipo: 'variaveis' });
                        });
                        gradeProps.appendChild(chipP);
                    });
                    boxInsp.appendChild(gradeProps);
                }
                box.appendChild(boxInsp);
            }

            const catObjAfe = this._listarCatalogoObjeto(inspObj);
            const boxAfe = dom('div', { marginTop: '8px', padding: '8px 10px', background: '#0b1120', border: '1px solid #334155', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
            const cabAfe = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' });
            const esqCabAfe = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            esqCabAfe.appendChild(dom('strong', { color: '#38bdf8', fontSize: '11.5px' }, catObjAfe.onlineEncontrado ? '⚡ Atributos, Funções & Eventos Detectados no Elemento (Ao Vivo)' : '📚 Atributos, Funções & Eventos do Objeto (Associar a Variáveis)'));
/* Botão Online unificado no cabeçalho superior do Studio (ADR-017) */
            cabAfe.appendChild(esqCabAfe);
            if (catObjAfe.onlineEncontrado) {
                cabAfe.appendChild(this._pill('✓ Validado no DOM', '#064e3b', '#34d399'));
            }
            boxAfe.appendChild(cabAfe);

            const vincularAfeVar = async (origemTipo, nomeItem) => {
                const salvou = await this._salvarObjetoAtual(ctx, true);
                if (!salvou) return;
                this.abaVariaveisAtiva = 'vinculos';
                const suf = String(nomeItem || 'val').replace(/[^A-Za-z0-9_]/g, '_');
                this.rascunhoNovoVinculoDom = {
                    variavel: 'v_' + ob.id + '_' + suf,
                    objeto: nomeItem.toLowerCase() === 'pagetitle' ? '__page__' : ob.id,
                    origemTipo,
                    indice: (ob.seletores && ob.seletores[0] && ob.seletores[0].indicePadrao) || '1',
                    propriedade: origemTipo === 'atributo' ? nomeItem : 'Text',
                    funcaoOrigem: origemTipo === 'funcao' ? nomeItem : '',
                    eventos: origemTipo === 'evento' ? nomeItem : 'auto',
                    aoMudarRotina: '',
                    transformacoes: '',
                    regex: ''
                };
                this.navegarPara({ tipo: 'variaveis' });
            };

            const padroesAtributos = new Set(['exists', 'count', 'pagetitle', 'tag', 'Text', 'Own Text', 'number', 'hasnumber', 'disabled', 'readOnly', 'checked', 'selected', 'hidden', 'class', 'title', 'value', 'href', 'src', 'id', 'name', 'aria-label', 'data-id', 'innerHTML']);
            if (catObjAfe.onlineEncontrado) {
                ob.capacidadesDetectadas = {
                    ts: Date.now(),
                    atributos: catObjAfe.atributos.filter((it) => it && it.valor !== null && it.valor !== undefined).map((it) => it.nome),
                    funcoes: catObjAfe.funcoes.slice(),
                    eventos: catObjAfe.eventos.slice()
                };
            }
            const mkGrupoAfe = (tituloGrp, corTit, itens, tipoOrig) => {
                const gBox = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
                gBox.appendChild(dom('span', { fontSize: '10.5px', fontWeight: '700', color: corTit, marginRight: '4px' }, tituloGrp + ':'));
                itens.forEach((it) => {
                    const nm = typeof it === 'string' ? it : it.nome;
                    const val = (it && typeof it === 'object' && it.valor !== null && it.valor !== undefined) ? String(it.valor) : null;
                    const inexistenteOnline = catObjAfe.onlineEncontrado && tipoOrig === 'atributo' && val === null;
                    const novoDetectado = catObjAfe.onlineEncontrado && tipoOrig === 'atributo' && val !== null && !padroesAtributos.has(nm);
                    const ch = dom('span', {
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: novoDetectado ? '#451a03' : '#0f172a',
                        border: '1px solid ' + (inexistenteOnline ? '#1e293b' : (novoDetectado ? '#d97706' : (val !== null ? '#0f766e' : '#1e293b'))),
                        fontFamily: 'Consolas, monospace',
                        fontSize: '10px',
                        color: inexistenteOnline ? '#475569' : (novoDetectado ? '#fde68a' : (val !== null ? '#a7f3d0' : '#cbd5e1')),
                        opacity: inexistenteOnline ? '0.4' : '1',
                        cursor: inexistenteOnline ? 'not-allowed' : 'pointer',
                        pointerEvents: inexistenteOnline ? 'none' : 'auto'
                    }, (novoDetectado ? '✨ ' : '') + (val !== null ? (nm + ': ' + (val ? val.slice(0, 32) + (val.length > 32 ? '...' : '') : '""')) : nm));
                    ch.title = inexistenteOnline
                        ? ('Não existe neste elemento (' + nm + ')')
                        : ((val !== null ? ('Valor atual: ' + (val ? JSON.stringify(val) : '"" (vazio)') + '\n') : '') + (novoDetectado ? '✨ Novo atributo detectado no elemento · ' : '') + 'Clique para associar uma variável ao ' + tipoOrig + ' "' + nm + '"');
                    if (!inexistenteOnline) {
                        ch.addEventListener('mouseenter', () => {
                            if (!catObjAfe.onlineEncontrado && !(this.guiaAbertaPorCtx && this.guiaAbertaPorCtx[ctx.id] === false)) {
                                if (!this._inspHoverEmCurso) this._inspHoverEmCurso = {};
                                if (!this._inspHoverEmCurso[ob.id]) {
                                    this._inspHoverEmCurso[ob.id] = true;
                                    this.verificarObjetoNaGuia(ctx, ob).finally(() => { setTimeout(() => { if (this._inspHoverEmCurso) delete this._inspHoverEmCurso[ob.id]; }, 3000); });
                                }
                            }
                        });
                        ch.addEventListener('click', () => vincularAfeVar(tipoOrig, nm));
                    }
                    gBox.appendChild(ch);
                });
                boxAfe.appendChild(gBox);
            };
            mkGrupoAfe('Atributos', '#38bdf8', catObjAfe.atributos, 'atributo');
            mkGrupoAfe('Funções', '#c084fc', catObjAfe.funcoes, 'funcao');
            mkGrupoAfe('Eventos', '#34d399', catObjAfe.eventos, 'evento');
            box.appendChild(boxAfe);

            const pacVarsEdObj = this._obterPacoteVariaveisContexto(ctx);
            const varsDoObj = (pacVarsEdObj.vinculosDom || [])
                .filter((v) => v && v.objeto === ob.id)
                .sort((a, b) => String(a.variavel || '').localeCompare(String(b.variavel || ''), 'pt-BR', { sensitivity: 'base' }));
            if (!this._varsObjExpandido) this._varsObjExpandido = {};
            const expVarsObj = this._varsObjExpandido[ob.id] !== undefined ? Boolean(this._varsObjExpandido[ob.id]) : (varsDoObj.length <= 10);
            const boxVarsObj = dom('div', { marginTop: '8px', padding: '7px 9px', background: '#0b1120', border: '1px solid #164e63', borderRadius: '5px', display: 'flex', flexDirection: 'column', gap: '5px' });
            const cabVarsObj = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' });
            cabVarsObj.appendChild(dom('strong', { color: '#22d3ee', fontSize: '11px' }, '🔗 Variáveis Associadas a este Objeto (' + varsDoObj.length + ')'));
            const acVarsObj = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '4px' });
            acVarsObj.appendChild(this._microBtn(expVarsObj ? '⤡' : '⤢', expVarsObj ? 'Contrair lista de variáveis' : 'Expandir lista de variáveis', false, () => {
                this._varsObjExpandido[ob.id] = !expVarsObj;
                this.renderizar();
            }, '#94a3b8'));
            acVarsObj.appendChild(this._microBtn('+ Associar', 'Adicionar nova variável associada a este objeto', false, async () => {
                const salvou = await this._salvarObjetoAtual(ctx, true);
                if (!salvou) return;
                const janObj = this._obterNomeJanelaSubtela(ctx, ob.subtelaId);
                const baseVarObj = this._sugerirNomeComPai('Var_', '', ob.id, janObj);
                this.abaVariaveisAtiva = 'vinculos';
                this.rascunhoNovoVinculoDom = {
                    variavel: baseVarObj + (varsDoObj.length > 0 ? ('_' + (varsDoObj.length + 1)) : ''),
                    objeto: ob.id, indice: ob.indicePadrao || '1', propriedade: 'Text', eventos: 'auto', aoMudarRotina: '', transformacoes: '', regex: ''
                };
                this.navegarPara({ tipo: 'variaveis' });
            }, '#34d399'));
            cabVarsObj.appendChild(acVarsObj);
            boxVarsObj.appendChild(cabVarsObj);
            if (varsDoObj.length === 0) {
                boxVarsObj.appendChild(dom('span', { color: '#64748b', fontSize: '10.5px', fontStyle: 'italic' }, 'Nenhuma variável associada ainda.'));
            } else if (expVarsObj) {
                const tblVo = dom('table', { width: '100%', tableLayout: 'auto', borderCollapse: 'collapse', fontFamily: 'Consolas, monospace', fontSize: '11px' });
                const vivasEdObj = (this.variaveisVivasGuia && this.variaveisVivasGuia.valores) || null;
                const estadoCtxVo = this.estadoTesteVivo && this.estadoTesteVivo[ctx.id];
                varsDoObj.forEach((vO) => {
                    const trV = dom('tr');
                    const tdV = (el, css = {}) => { const td = dom('td', Object.assign({ padding: '4px 6px', verticalAlign: 'middle', borderTop: '1px solid #1e293b' }, css)); td.appendChild(el); trV.appendChild(td); };
                    const lkV = dom('strong', { color: '#22d3ee', whiteSpace: 'nowrap', cursor: 'pointer' }, vO.variavel + (vO.indice ? ' [' + vO.indice + ']' : ''));
                    lkV.title = 'Clique para editar a variável ' + vO.variavel;
                    lkV.addEventListener('click', () => { this.abaVariaveisAtiva = 'vinculos'; this.rascunhoNovoVinculoDom = Object.assign(clonar(vO), { _origemEdicao: clonar(vO) }); this.navegarPara({ tipo: 'variaveis' }); });
                    tdV(lkV, { whiteSpace: 'nowrap', width: '1%' });
                    const txtOrigV = vO.origemTipo === 'funcao' ? ('⚙️ ' + (vO.funcaoOrigem || 'click')) : (vO.origemTipo === 'evento' ? ('⚡ evento:' + (vO.eventos || 'click')) : (vO.propriedade || 'Text'));
                    const txtPropV = txtOrigV + (vO.transformacoes ? ' ✂ ' + vO.transformacoes : '') + (vO.regex ? ' /' + vO.regex + '/' : '');
                    tdV(this._pill(txtPropV, '#020617', '#fde68a'), { whiteSpace: 'nowrap', width: '1%' });
                    tdV(this._pill('⚡ ' + (vO.eventos || 'auto'), '#020617', '#34d399'), { whiteSpace: 'nowrap', width: '1%' });
                    const polErroV = vO.aoFalhar === 'manter_anterior';
                    tdV(this._pill(polErroV ? '🔒 mantém' : '🧹 zera', '#020617', polErroV ? '#fbbf24' : '#94a3b8'), { whiteSpace: 'nowrap', width: '1%' });
                    const infoV = estadoCtxVo && estadoCtxVo.historicoVars && estadoCtxVo.historicoVars[vO.variavel];
                    let txtResV = '', corResV = '#64748b', tipResV = '', bordaResV = 'none';
                    if (infoV) {
                        if (infoV.status === 'erro') { txtResV = '⚠ Erro'; corResV = '#fca5a5'; bordaResV = '1px dashed #dc2626'; tipResV = String(infoV.erro || 'Erro ao avaliar vínculo DOM.'); }
                        else if (infoV.status === 'ok') { txtResV = infoV.atual === null ? '= null' : (infoV.atual === '' ? '= "" (vazio)' : ('= ' + JSON.stringify(infoV.atual))); corResV = (infoV.atual === null || infoV.atual === '') ? '#94a3b8' : '#6ee7b7'; tipResV = 'Atualizado em ' + this._formatarDataHoraCurta(infoV.ultimoTs || (estadoCtxVo && estadoCtxVo.ts)); }
                        else if (infoV.status === 'vazio') { txtResV = infoV.atual === null ? '= null' : '= "" (vazio)'; corResV = '#94a3b8'; tipResV = 'Verificado em ' + this._formatarDataHoraCurta(infoV.ultimoTs || (estadoCtxVo && estadoCtxVo.ts)); }
                        else if (infoV.status === 'stale') { txtResV = '★ ' + JSON.stringify(infoV.ultimoValido); corResV = '#fbbf24'; bordaResV = '1px solid #f59e0b'; tipResV = 'Sem retorno agora · Último retorno em ' + this._formatarDataHoraCurta(infoV.ultimoTs); }
                    } else if (vivasEdObj && vivasEdObj[vO.variavel] !== undefined) {
                        txtResV = vivasEdObj[vO.variavel] === null ? '= null' : (vivasEdObj[vO.variavel] === '' ? '= "" (vazio)' : ('= ' + JSON.stringify(vivasEdObj[vO.variavel])));
                        corResV = (vivasEdObj[vO.variavel] === null || vivasEdObj[vO.variavel] === '') ? '#94a3b8' : '#6ee7b7';
                    }
                    const spResV = dom('span', { color: corResV, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', borderBottom: bordaResV }, txtResV);
                    if (tipResV) spResV.title = tipResV;
                    tdV(spResV, { maxWidth: '340px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
                    tdV(this._microBtn('✎', 'Editar vínculo', false, () => { this.abaVariaveisAtiva = 'vinculos'; this.rascunhoNovoVinculoDom = Object.assign(clonar(vO), { _origemEdicao: clonar(vO) }); this.navegarPara({ tipo: 'variaveis' }); }, '#38bdf8'), { width: '1%', whiteSpace: 'nowrap' });
                    tblVo.appendChild(trV);
                });
                boxVarsObj.appendChild(tblVo);
            }
            box.appendChild(boxVarsObj);

            const refBox = dom('div', { marginTop: '8px', padding: '6px 8px', background: '#0f172a', borderRadius: '4px', fontSize: '11px' });
            if (refs.length === 0) {
                refBox.appendChild(dom('span', { color: '#64748b' }, 'Referências: nenhum comando utiliza este objeto no momento.'));
            } else {
                refBox.appendChild(dom('strong', { color: '#fca5a5' }, '🔒 Em uso por ' + refs.length + ' comando(s) (clique para abrir): '));
                refBox.appendChild(this._microBtn('🔎 Fixar no Índice Global', 'Manter todos os usos no índice persistente', false, () => {
                    this.painelBuscaGlobalAberto = true;
                    this.termoBuscaGlobal = ob.id;
                    this.renderizar();
                }, '#38bdf8'));
                refs.forEach((r) => {
                    const lk = dom('span', { color: '#60a5fa', textDecoration: 'underline', cursor: 'pointer', marginRight: '8px' }, r.nome);
                    lk.addEventListener('click', () => this.abrirItemEmAba('editor_comando', r.id, r.nome));
                    refBox.appendChild(lk);
                });
            }
            box.appendChild(refBox);

            const rod = dom('div', { display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '10px' });
            if (ob._origem === 'interno' && (this.objetosUsuario[ob.id] || ob._editado)) {
                rod.appendChild(this._btnIde('↺ Restaurar Original', '#78350f', '#fde68a', async () => {
                    delete this.objetosUsuario[ob.id];
                    delete this.cacheRascunhosObj[ob.id];
                    await this.persistirTudo('Objeto "' + ob.id + '" restaurado ao original.');
                }));
            }
            const podeExcluir = ob._origem === 'usuario' && !ob._novo && !emUso;
            if (ob._origem === 'usuario' && !ob._novo) {
                rod.appendChild(this._btnIde(emUso ? '🔒 Em uso (Protegido)' : '🗑️ Excluir Objeto', '#7f1d1d', '#fecaca', async () => {
                    if (!podeExcluir) return;
                    delete this.objetosUsuario[ob.id];
                    delete this.cacheRascunhosObj[ob.id];
                    const slot = this._garantirSlotVariaveisUsuario(ctx.id);
                    const pacObj = this._obterPacoteVariaveisContexto(ctx);
                    slot.vinculosDom = (Array.isArray(slot.vinculosDom) ? slot.vinculosDom : pacObj.vinculosDom).filter((v) => v && v.objeto !== ob.id);
                    this.fecharAba('editor_objeto:' + ob.id);
                    await this.persistirTudo('Objeto e variável associada excluídos.');
                }, !podeExcluir));
            }
            rod.appendChild(this._btnIde('🔗 Associar a Variável', '#0e7490', '#ffffff', async () => {
                const salvou = await this._salvarObjetoAtual(ctx, true);
                if (!salvou) return;
                this._garantirVariavelAutoObjeto(ctx, ob);
                const pacVinc = this._obterPacoteVariaveisContexto(ctx);
                const existente = pacVinc.vinculosDom.find((v) => v && (v.objeto === ob.id || v.variavel === 'v_' + ob.id));
                this.abaVariaveisAtiva = 'vinculos';
                this.rascunhoNovoVinculoDom = existente
                    ? clonar(existente)
                    : { variavel: 'v_' + ob.id, objeto: ob.id, indice: ob.indicePadrao || '1', propriedade: 'Text', eventos: 'auto', aoMudarRotina: '', regex: '' };
                this.navegarPara({ tipo: 'variaveis' });
            }));
            rod.appendChild(this._btnIde('💾 Salvar Objeto (Ctrl+S)', '#059669', '#ffffff', () => this._salvarObjetoAtual(ctx)));
            box.appendChild(rod);

            area.appendChild(box);
            return area;
        }

        async _persistirRegrasMapeamentoGlobal(regrasNovas) {
            if (!Array.isArray(regrasNovas) || regrasNovas.length === 0) return;
            if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.sync) return;
            try {
                await new Promise((resolve) => {
                    chrome.storage.sync.get(['regrasMapeamentoElementos'], (res) => {
                        const atuais = Array.isArray(res && res.regrasMapeamentoElementos) ? res.regrasMapeamentoElementos : [];
                        const validas = regrasNovas.filter((r) => r && r.expressao && String(r.expressao).trim());
                        const atualizadas = atuais.concat(validas);
                        chrome.storage.sync.set({ regrasMapeamentoElementos: atualizadas }, () => {
                            if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                                _comEnviarRuntime({ acao: 'regrasMapeamentoAtualizadas', regrasMapeamentoElementos: atualizadas }).catch(() => { });
                            }
                            resolve();
                        });
                    });
                });
            } catch (_) { }
        }

        abrirMapeamentoManualAvancado(ctx, subtelaIdOpcional = '', aoSalvarPersonalizado = null) {
            const ClsDlg = (typeof window !== 'undefined' && typeof window.JusGovDialogoMapeamentoRegra === 'function')
                ? window.JusGovDialogoMapeamentoRegra
                : ((typeof window !== 'undefined' && window.parent && window.parent !== window && typeof window.parent.JusGovDialogoMapeamentoRegra === 'function')
                    ? window.parent.JusGovDialogoMapeamentoRegra
                    : null);
            if (!ClsDlg) {
                this.avisoTexto = 'Módulo de Mapeamento Manual Avançado (XPath / CSS) não está carregado nesta página.';
                this.avisoTipo = 'erro';
                this.renderizar();
                return;
            }
            const dlg = new ClsDlg();
            const subAlvo = subtelaIdOpcional
                || (this.visaoAtual && this.visaoAtual.filtroSubtela && this.visaoAtual.filtroSubtela !== 'TODAS' ? this.visaoAtual.filtroSubtela : '')
                || (ctx && Array.isArray(ctx.subtelas) && ctx.subtelas[0] && ctx.subtelas[0].id)
                || '';
            dlg.abrirModal(
                document.body,
                { cssSimples: '', xpathRel: '', xpathAbs: '', seletorCss: '', seletorCss2: '' },
                {
                    modoManualVazio: true,
                    aoSalvarRegras: async (regrasNovas) => {
                        if (!Array.isArray(regrasNovas) || regrasNovas.length === 0) return;
                        await this._persistirRegrasMapeamentoGlobal(regrasNovas);
                        if (typeof aoSalvarPersonalizado === 'function') {
                            aoSalvarPersonalizado(regrasNovas);
                            return;
                        }
                        let criados = 0;
                        regrasNovas.forEach((rn, idxR) => {
                            const expr = String((rn && rn.expressao) || '').trim();
                            if (!expr) return;
                            const tipoSel = String((rn && rn.tipoSeletor) || 'CSS').toUpperCase().includes('XPATH') ? 'XPATH' : 'CSS';
                            const baseNome = String((rn && rn.observacao) || '').trim()
                                .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                                .replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 22);
                            const idBase = (baseNome ? ('obj_' + baseNome) : ('objMap_' + Date.now().toString(36).slice(-4))) + (regrasNovas.length > 1 ? ('_' + (idxR + 1)) : '');
                            const idFinal = this.objetosUsuario[idBase] ? (idBase + '_' + Date.now().toString(36).slice(-3)) : idBase;
                            this.objetosUsuario[idFinal] = {
                                contextoId: (ctx && ctx.id) ? ctx.id : '',
                                subtelaId: subAlvo,
                                tela: subAlvo || 'principal',
                                frames: [],
                                descricao: String((rn && rn.observacao) || ('Mapeado (' + expr.slice(0, 36) + ')')),
                                seletor: expr,
                                tipo: tipoSel,
                                seletores: [{ tipo: tipoSel.toLowerCase(), expressao: expr }]
                            };
                            criados++;
                        });
                        if (criados > 0) {
                            await this.persistirTudo(`🧭 ${criados} elemento(s) adicionado(s) na subtela "${subAlvo}" via Mapeamento Manual Avançado (XPath / CSS)!`);
                        } else {
                            this.avisoTexto = '🧭 Regra(s) salva(s) no Mapeamento Manual Avançado (XPath / CSS).';
                            this.avisoTipo = 'ok';
                            this.renderizar();
                        }
                    }
                }
            );
        }

        _urlPertenceBaseContexto(ctx, urlPagina) {
            const url = String(urlPagina || '').trim().toLowerCase();
            if (!url) return false;
            const urlNorm = url.replace(/^https?:/i, '');
            const bases = Array.isArray(ctx && ctx.urlsBase) ? ctx.urlsBase : [];
            return bases.some((b) => {
                const bruto = String(b || '').trim().toLowerCase();
                if (!bruto) return false;
                if (bruto === '*' || bruto === '<all_urls>' || bruto === '*://*/*') return true;
                let pref = bruto.replace(/^https?:\/\//i, '//').replace(/^\*:\/\//i, '//').replace(/\/?\*+$/, '').replace(/\/+$/, '');
                if (!pref) return false;
                if (!pref.startsWith('//')) pref = '//' + pref.replace(/^\/+/, '');
                if (pref.includes('*') || pref.includes('?')) {
                    return this._casarPadraoSubtelaFlex(urlNorm, pref.endsWith('*') ? pref : (pref + '*'));
                }
                return urlNorm.startsWith(pref);
            });
        }

        _casarPadraoSubtelaFlex(texto, padrao) {
            const p = String(padrao || '').trim();
            if (!p) return false;
            if (p === '*' || p === '/*') return true;
            if (/^\/.+\/[a-z]*$/i.test(p)) {
                try {
                    const ult = p.lastIndexOf('/');
                    return new RegExp(p.slice(1, ult), p.slice(ult + 1)).test(texto);
                } catch (_) { return false; }
            }
            if (/^\^|\$$|\\[dwsbDWBS]|[\(\)\[\]\{\}+|]/.test(p)) {
                try { return new RegExp(p, 'i').test(texto); } catch (_) { return false; }
            }
            const rxStr = '^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$';
            try { return new RegExp(rxStr, 'i').test(texto); } catch (_) { return false; }
        }

        _avaliarMatchSubtela(ctx, st, urlPagina, tituloPagina) {
            if (!st) return { ok: false, maxPesoRota: 0, temTitulo: false };
            const url = String(urlPagina || '').trim();
            const tit = String(tituloPagina || '').trim();
            const rotas = (Array.isArray(st.rotas) ? st.rotas : []).map((r) => String(r || '').trim()).filter(Boolean);
            const tits = (Array.isArray(st.titulos) ? st.titulos : (st.tituloPadrao ? [st.tituloPadrao] : [])).map((t) => String(t || '').trim()).filter(Boolean);
            if (rotas.length === 0 && tits.length === 0) return { ok: false, maxPesoRota: 0, temTitulo: false };
            if (!url && !tit) return { ok: false, maxPesoRota: 0, temTitulo: false };

            let caminhoRel = '';
            try {
                const uo = new URL(url);
                caminhoRel = (uo.pathname || '/') + (uo.search || '') + (uo.hash || '');
            } catch (_) {
                caminhoRel = url;
            }
            const urlSemProto = url.replace(/^https?:/i, '');
            const bases = Array.isArray(ctx && ctx.urlsBase) ? ctx.urlsBase : [];
            const pertenceBase = bases.length === 0 ? true : this._urlPertenceBaseContexto(ctx, url);

            const casarRota = (padraoBruto) => {
                const p = String(padraoBruto || '').trim();
                if (!p) return { ok: false, peso: 0 };
                if (p === '*' || p === '/*') return { ok: Boolean(pertenceBase || st.tipoContainer === 'iframe'), peso: 1 };
                if (p.startsWith('//')) {
                    return { ok: this._casarPadraoSubtelaFlex(urlSemProto, p), peso: p.replace(/\*+$/, '').length + 25 };
                }
                if (/^https?:\/\//i.test(p)) {
                    return { ok: this._casarPadraoSubtelaFlex(url, p), peso: p.replace(/\*+$/, '').length + 25 };
                }
                if (bases.length > 0) {
                    for (let i = 0; i < bases.length; i++) {
                        const bl = String(bases[i] || '').trim().replace(/\/+$/, '');
                        if (!bl) continue;
                        const comb = bl + (p.startsWith('/') ? p : ('/' + p));
                        const alvoUrl = bl.startsWith('//') ? urlSemProto : url;
                        if (this._casarPadraoSubtelaFlex(alvoUrl, comb)) return { ok: true, peso: p.length + 50 };
                    }
                }
                return { ok: Boolean(pertenceBase) && this._casarPadraoSubtelaFlex(caminhoRel, p), peso: p.length + 40 };
            };

            let maxPesoRota = rotas.length === 0 ? 1 : 0;
            let okUrl = rotas.length === 0;
            rotas.forEach((r) => {
                const res = casarRota(r);
                if (res.ok) {
                    okUrl = true;
                    if (res.peso > maxPesoRota) maxPesoRota = res.peso;
                }
            });

            const okTit = (tits.length === 0 || (st.tipoContainer === 'iframe' && !tit)) ? true : tits.some((t) => this._casarPadraoSubtelaFlex(tit, t));
            return { ok: Boolean(okUrl && okTit), maxPesoRota, temTitulo: tits.length > 0 };
        }

        _subtelaCorrespondeUrlETitulo(ctx, st, urlPagina, tituloPagina) {
            return this._avaliarMatchSubtela(ctx, st, urlPagina, tituloPagina).ok;
        }

        _identificarSubtelaPorUrlETitulo(ctx, urlPagina, tituloPagina) {
            const subtelas = Array.isArray(ctx && ctx.subtelas) ? ctx.subtelas : [];
            if (subtelas.length === 0) return null;
            let melhor = null;
            let melhorScore = -1;
            const mapaIds = new Map(subtelas.map((s) => [s.id, s]));
            const profSub = (s) => {
                let d = 0, cur = s, guard = 0;
                while (cur && cur.paiSubtelaId && mapaIds.has(cur.paiSubtelaId) && guard++ < 10) {
                    d += 1;
                    cur = mapaIds.get(cur.paiSubtelaId);
                }
                return d;
            };
            subtelas.forEach((st) => {
                const ev = this._avaliarMatchSubtela(ctx, st, urlPagina, tituloPagina);
                if (!ev.ok) return;
                const score = (profSub(st) * 1000) + ev.maxPesoRota + (ev.temTitulo ? 100 : 0);
                if (score > melhorScore) {
                    melhorScore = score;
                    melhor = st;
                }
            });
            return melhor;
        }

        async _capturarObjetoDaGuiaRapido(ctx, subtelaPadrao, aoConcluirId) {
            if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') return;
            const abas = (await chrome.tabs.query({})).filter((a) => a && a.id && /^https?:\/\//i.test(String(a.url || '')));
            if (abas.length === 0) {
                this.avisoTexto = 'Abra uma guia HTTP/HTTPS do sistema alvo antes de capturar o objeto.';
                this.avisoTipo = 'erro';
                this.renderizar();
                return;
            }
            const urlsCtx = Array.isArray(ctx && ctx.urlsBase) ? ctx.urlsBase : [];
            const alvo = abas.find((a) => urlsCtx.some((u) => String(a.url || '').toLowerCase().startsWith(String(u || '').toLowerCase().replace(/\/+$/, '')))) || abas.find((a) => !a.active) || abas[0];
            const idTemp = 'objCap_' + Math.random().toString(36).slice(2, 5);
            const onCapt = (changes, area) => {
                if (area !== 'local' || !changes.jusgovUltimoObjetoCapturado || !changes.jusgovUltimoObjetoCapturado.newValue) return;
                const cap = changes.jusgovUltimoObjetoCapturado.newValue;
                if (cap.modoDestino !== 'captura_objeto' || cap.objetoId !== idTemp) return;
                chrome.storage.onChanged.removeListener(onCapt);
                if (Array.isArray(cap.seletores) && cap.seletores.length > 0) {
                    const primeiro = cap.seletores[0];
                    const stDetectada = this._identificarSubtelaPorUrlETitulo(ctx, cap.urlPagina, cap.tituloPagina);
                    const subIdFinal = (stDetectada && stDetectada.id) || subtelaPadrao || '';
                    const titPag = String(cap.tituloPagina || '').trim();
                    const descSub = stDetectada ? (stDetectada.descricao || stDetectada.nome || '') : '';
                    const descFinal = String(cap.obsUsuario || '').trim()
                        || (titPag && descSub && titPag !== descSub ? (titPag + ' · ' + descSub) : (titPag || descSub))
                        || cap.rotuloSugerido
                        || String(cap.descricao || '').trim()
                        || ('Capturado (' + primeiro.expressao.slice(0, 34) + ')');
                    const refBase = String(cap.obsUsuario || '').trim() || ((cap.tag ? cap.tag + '_' : '') + String(primeiro.expressao || '').replace(/^[.#\/\[\]@*]+/, ''));
                    const idFinal = this._gerarUidPorReferencia(refBase, 'obj');
                    this.objetosUsuario[idFinal] = {
                        contextoId: ctx.id, subtelaId: subIdFinal,
                        frames: [], descricao: descFinal,
                        seletor: primeiro.expressao, tipo: primeiro.tipo || 'CSS',
                        seletores: cap.seletores.map((s) => ({ tipo: String(s.tipo || 'CSS').toLowerCase(), expressao: s.expressao.trim() }))
                    };
                    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) chrome.storage.local.set({ [CHAVE_OBJETOS_USUARIO]: this.objetosUsuario });
                    this.avisoTexto = '🎯 Objeto "@' + idFinal + '" capturado na subtela "' + (stDetectada ? (stDetectada.nome || subIdFinal) : subIdFinal) + '" e vinculado à instrução!';
                    this.avisoTipo = 'ok';
                    if (typeof aoConcluirId === 'function') aoConcluirId(idFinal);
                }
            };
            if (chrome.storage && chrome.storage.onChanged) chrome.storage.onChanged.addListener(onCapt);
            await chrome.tabs.update(alvo.id, { active: true });
            if (alvo.windowId && chrome.windows) chrome.windows.update(alvo.windowId, { focused: true }).catch(() => { });
            const abaOrigRap = (chrome.tabs && typeof chrome.tabs.getCurrent === 'function') ? await new Promise((rC) => chrome.tabs.getCurrent((t) => rC(t || null))) : null;
            _comEnviarAba(alvo.id, { acao: 'JUSGOV_INICIAR_CAPTURA_OBJETO', modoDestino: 'captura_objeto', contextoId: ctx.id, objetoId: idTemp, abaOrigemId: abaOrigRap ? abaOrigRap.id : 0, janelaOrigemId: abaOrigRap ? abaOrigRap.windowId : 0 }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
        }

        abrirEditorObjetosLote(subtelaFiltro, listaIds, tituloLote) {
            const ctx = this.obterContexto(this.contextoAbertoId);
            if (!ctx) return;
            const objs = this.obterObjetosContexto(ctx);
            const idsValidos = (Array.isArray(listaIds) ? listaIds : Object.keys(objs)).filter((id) => Boolean(objs[id]));
            if (idsValidos.length === 0) {
                this.avisoTexto = 'Nenhum objeto encontrado neste painel/seleção para edição em lote.';
                this.avisoTipo = 'alerta'; this.renderizar(); return;
            }
            this.rascunhoLoteObjetos = {
                titulo: tituloLote || subtelaFiltro || 'Edição em Lote', subtelaMassa: '',
                itens: idsValidos.map((id) => {
                    const o = objs[id], sels = this.normalizarSeletores(o), s0 = sels[0] || { tipo: 'CSS', expressao: '' };
                    return { id, desabilitado: Boolean(o.desabilitado || o.desativado), subtelaId: o.subtelaId || '', tipo: s0.tipo || 'CSS', expressao: s0.expressao || '', extras: sels.slice(1), descricao: o.descricao || o.nomeOriginalPad || '' };
                })
            };
            this.abrirItemEmAba('editor_objetos_lote', 'lote_' + idsValidos.length + '_objs', 'Lote (' + idsValidos.length + ' objs)');
        }

        async _salvarObjetosLoteAtual(ctx) {
            if (!this.rascunhoLoteObjetos || !Array.isArray(this.rascunhoLoteObjetos.itens)) return;
            const IntLt = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
            if (IntLt && typeof IntLt.validarSeletorPorTipo === 'function') {
                for (const itChk of this.rascunhoLoteObjetos.itens) {
                    if (!itChk || !String(itChk.expressao || '').trim()) continue;
                    const rChk = IntLt.validarSeletorPorTipo(itChk.expressao, itChk.tipo || 'CSS');
                    if (!rChk.ok) {
                        this.notificarCentral('erro', `Lote bloqueado em "@_${itChk.id}": ${rChk.erros[0]}`, { origem: 'salvar_lote', codigo: 'CONTRATO_LOTE' }); return;
                    }
                }
            }
            let salvos = 0;
            this.rascunhoLoteObjetos.itens.forEach((it) => {
                const expr = String(it.expressao || '').trim();
                if (!it.id || !expr) return;
                const todosSels = [{ tipo: String(it.tipo || 'CSS').toLowerCase(), expressao: expr }].concat((it.extras || []).map((e) => ({ tipo: String(e.tipo || 'CSS').toLowerCase(), expressao: String(e.expressao || '').trim() })).filter((e) => e.expressao));
                this.objetosUsuario[it.id] = {
                    contextoId: ctx.id, subtelaId: it.subtelaId || '',
                    tela: it.subtelaId || 'principal',
                    desabilitado: Boolean(it.desabilitado),
                    frames: this._resolverCadeiaFramesSubtela(ctx, it.subtelaId),
                    descricao: it.descricao || '', seletor: expr, tipo: it.tipo || 'CSS', seletores: todosSels
                };
                delete this.cacheRascunhosObj[it.id]; salvos += 1;
            });
            await this.persistirTudo('Lote salvo com sucesso: ' + salvos + ' objeto(s) atualizados no contexto "' + ctx.id + '" (Ctrl+S)!');
        }

        _wsEditorObjetosLote(area, ctx) {
            if (!this.rascunhoLoteObjetos || !Array.isArray(this.rascunhoLoteObjetos.itens)) {
                area.appendChild(dom('div', { color: '#94a3b8' }, 'Nenhum lote ativo. Volte ao Mapa Visual (Wireframe) e clique no título de um painel.'));
                return area;
            }
            const lote = this.rascunhoLoteObjetos;
            const opSubsLote = [{ valor: '', rotulo: '🏛️ Contexto (Janela Principal)' }].concat(
                (ctx.subtelas || []).map((s) => ({ valor: s.id, rotulo: (s.tipoContainer === 'iframe' ? '🪟 ' : '📍 ') + (s.nome || s.id) }))
            );
            const cab = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px', padding: '8px 10px', background: '#1e293b', border: '1px solid #f59e0b', borderRadius: '6px' });
            cab.appendChild(dom('strong', { color: '#fde68a', fontSize: '12.5px' }, '🧩 Edição Múltipla em Lote - ' + lote.titulo + ' (' + lote.itens.length + ' objetos)'));
            cab.appendChild(this._btnIde('💾 Salvar Lote (Ctrl+S)', '#059669', '#ffffff', () => this._salvarObjetosLoteAtual(ctx)));
            area.appendChild(cab);

            const barraMassa = dom('div', { display: 'grid', gridTemplateColumns: '1.4fr auto', gap: '6px', alignItems: 'end', marginBottom: '8px', padding: '6px 10px', background: '#0f172a', border: '1px dashed #475569', borderRadius: '6px' });
            const sMassaSub = this._selectIde('Mover Todos para Janela / Subtela / Subframe', [{ valor: '__manter__', rotulo: '-- Manter individual --' }].concat(opSubsLote), lote.subtelaMassa || '__manter__');
            barraMassa.appendChild(sMassaSub.wrap);
            barraMassa.appendChild(this._btnIde('⚡ Aplicar a Todos do Lote', '#0284c7', '#ffffff', () => {
                const nvSub = sMassaSub.select.value;
                if (nvSub !== '__manter__') {
                    lote.itens.forEach((it) => { it.subtelaId = nvSub; });
                }
                this.renderizar();
            }));
            area.appendChild(barraMassa);

            const grade = dom('div', { display: 'flex', flexDirection: 'column', gap: '4px' });
            lote.itens.forEach((it) => {
                const val = this.validarSeletor(it.expressao, it.tipo);
                const row = dom('div', { display: 'grid', gridTemplateColumns: '155px 135px 70px minmax(220px, 1.6fr) 22px minmax(140px, 1fr) auto', gap: '5px', alignItems: 'center', padding: '4px 8px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '5px', fontFamily: 'Consolas, monospace', fontSize: '11px' });
                const lkId = dom('strong', { color: '#38bdf8', cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, '@' + it.id);
                lkId.title = 'Abrir editor individual detalhado'; lkId.addEventListener('click', () => this.abrirItemEmAba('editor_objeto', it.id, it.id));
                const selSub = document.createElement('select'); Object.assign(selSub.style, { padding: '3px', borderRadius: '4px', background: '#020617', color: '#cbd5e1', border: '1px solid #334155', fontSize: '10.5px', fontFamily: 'Consolas, monospace' });
                opSubsLote.forEach((op) => { const o = dom('option', null, op.rotulo); o.value = op.valor; if (op.valor === String(it.subtelaId || '')) o.selected = true; selSub.appendChild(o); });
                selSub.addEventListener('change', () => { it.subtelaId = selSub.value; });
                const selTp = document.createElement('select'); Object.assign(selTp.style, { padding: '3px', borderRadius: '4px', background: '#020617', color: '#f8fafc', border: '1px solid #334155', fontSize: '10.5px', fontFamily: 'Consolas, monospace' });
                ['CSS', 'XPATH', 'TEXTO'].forEach((t) => { const o = dom('option', null, t); o.value = t; if (t === String(it.tipo || 'CSS').toUpperCase()) o.selected = true; selTp.appendChild(o); });
                selTp.addEventListener('change', () => { it.tipo = selTp.value; this.renderizar(); });
                const inpEx = document.createElement('input'); inpEx.type = 'text'; inpEx.value = it.expressao; inpEx.dataset.ideFocusId = 'lote-expr-' + it.id;
                Object.assign(inpEx.style, { padding: '3px 6px', borderRadius: '4px', background: '#020617', color: '#a7f3d0', border: '1px solid ' + (val.ok ? '#334155' : '#ef4444'), fontSize: '11px', fontFamily: 'Consolas, monospace' });
                inpEx.addEventListener('input', () => {
                    it.expressao = inpEx.value;
                    if (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) {
                        const rL = window.JusGovAutomateStudioIntellisense.validarSeletorPorTipo(inpEx.value, it.tipo || 'CSS');
                        inpEx.style.borderColor = rL.ok ? '#334155' : '#ef4444';
                        if (!rL.ok) inpEx.title = '⚠ ' + rL.erros[0];
                    }
                });
                const icOk = dom('span', { textAlign: 'center', color: val.ok ? '#34d399' : '#f87171', fontWeight: '700' }, val.ok ? '✓' : '⚠'); icOk.title = val.ok ? 'Seletor válido' : val.msg;
                const inpDs = document.createElement('input'); inpDs.type = 'text'; inpDs.value = it.descricao; inpDs.placeholder = 'Descrição'; inpDs.dataset.ideFocusId = 'lote-desc-' + it.id;
                Object.assign(inpDs.style, { padding: '3px 6px', borderRadius: '4px', background: '#020617', color: '#e2e8f0', border: '1px solid #334155', fontSize: '10.5px' });
                inpDs.addEventListener('input', () => { it.descricao = inpDs.value; });
                row.appendChild(lkId); row.appendChild(selSub); row.appendChild(selTp); row.appendChild(inpEx); row.appendChild(icOk); row.appendChild(inpDs);
                row.appendChild(this._microBtn('1:1', 'Abrir editor individual completo', false, () => this.abrirItemEmAba('editor_objeto', it.id, it.id), '#38bdf8'));
                grade.appendChild(row);
            });
            area.appendChild(grade);
            return area;
        }

        _gerarSufixoUnico(base, conjuntoExistentes) {
            const limpar = (s) => this._sanitizarUid(String(s || 'item'));
            const raiz = limpar(base) || 'item';
            let tentativa = '';
            do {
                const rnd = Math.random().toString(36).slice(2, 6);
                tentativa = raiz + '_' + rnd;
            } while (conjuntoExistentes && conjuntoExistentes.has(tentativa));
            return tentativa;
        }

        async _duplicarContexto(ctx) {
            if (!ctx) return;
            const existentes = new Set(this.listarContextos().map((x) => x && x.id).filter(Boolean));
            const novoId = this._gerarSufixoUnico(ctx.id, existentes);
            const copia = clonar(ctx);
            copia.id = novoId;
            copia.nome = (ctx.nome || ctx.id) + ' (' + novoId.split('_').pop() + ')';
            copia.origem = 'usuario';
            copia.habilitado = false;
            copia.repositorioObjetos = clonar(this.obterObjetosContexto(ctx));
            copia.comandosInternos = clonar(this.obterComandosContexto(ctx)).map((cm) => Object.assign({}, cm, { contextoId: novoId, ativo: false, desabilitado: true }));
            this.contextosUsuario.push(copia);
            const pacOrig = this._obterPacoteVariaveisContexto(ctx);
            this.variaveisUsuario[novoId] = {
                escalares: clonar(pacOrig.escalares || {}),
                ocultas: [],
                vinculosDom: clonar(pacOrig.vinculosDom || []),
                matrizes: clonar(pacOrig.matrizes || {})
            };
            await this.persistirTudo('Contexto duplicado como "' + novoId + '" (criado desabilitado por segurança).');
        }

        /* ADR-039 / ROOT-20: Perfil de execução Modo Desenvolvimento vs. Modo Usuário (definido unicamente no manifest.json) */
        obterPerfilExecucaoManifesto() {
            try {
                const hlp = (typeof self !== 'undefined' && self.JusGovConfigHelpers) || (typeof window !== 'undefined' && window.JusGovConfigHelpers) || null;
                if (hlp && typeof hlp.obterPerfilExecucaoManifesto === 'function') return hlp.obterPerfilExecucaoManifesto();
                const m = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') ? (chrome.runtime.getManifest() || {}) : {};
                const vn = String(m.version_name || '').trim();
                if (/(?:^|[-._\s])(rc\d*|pre[-._]?release|prerelease|preview|candidate|entrega)(?:$|[-._\s\d])/i.test(vn)) {
                    return { modo: 'usuario', canal: 'pre-release', ehDesenvolvimento: false, ehUsuario: true, ehPreRelease: true, ehProducao: false, versionName: vn };
                }
                const md = vn.match(/(?:^|[-._\s])(dev|alpha|alfa|beta|canary|nightly|debug|local|wip|snapshot|exp|lab)(?:$|[-._\s\d])/i);
                if (md) return { modo: 'desenvolvimento', canal: md[1].toLowerCase(), ehDesenvolvimento: true, ehUsuario: false, ehPreRelease: false, ehProducao: false, versionName: vn };
                return { modo: 'usuario', canal: 'producao', ehDesenvolvimento: false, ehUsuario: true, ehPreRelease: false, ehProducao: true, versionName: vn };
            } catch (_) {
                return { modo: 'usuario', canal: 'producao', ehDesenvolvimento: false, ehUsuario: true, ehPreRelease: false, ehProducao: true, versionName: '' };
            }
        }

        ehModoDesenvolvimento() {
            return Boolean(this.obterPerfilExecucaoManifesto().ehDesenvolvimento);
        }

        /* Alias retrocompatível (ADR-037 -> ADR-039) */
        ehVersaoBeta() {
            return this.ehModoDesenvolvimento();
        }

        /* Copia texto para a área de transferência com fallback seguro e toast visual discreto */
        async _copiarTextoSeguro(texto, mensagemToast = '') {
            const s = String(texto ?? '');
            if (!s) return false;
            try {
                if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                    await navigator.clipboard.writeText(s);
                } else {
                    throw new Error('sem_clipboard_api');
                }
            } catch (_) {
                try {
                    const ta = document.createElement('textarea');
                    ta.value = s;
                    ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    ta.remove();
                } catch (_e) { }
            }
            const msg = mensagemToast || ('Copiado: ' + s.slice(0, 60) + (s.length > 60 ? '…' : ''));
            const toast = document.createElement('div');
            toast.textContent = '📋 ' + msg;
            toast.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:2147483647;background:#0f172a;color:#6ee7b7;border:1px solid #059669;border-radius:6px;padding:6px 10px;font-size:11px;font-family:Consolas,monospace;box-shadow:0 6px 18px rgba(0,0,0,0.45);pointer-events:none;max-width:440px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
            document.body.appendChild(toast);
            setTimeout(() => { if (toast.parentNode) toast.remove(); }, 1800);
            return true;
        }

        /* Extrai o texto real do item/elemento clicado na interface para o botão direito (especialmente em Beta) */
        _extrairTextoElementoInterface(elAlvo, extraInfo = null) {
            if (extraInfo && extraInfo.textoCopiar) return String(extraInfo.textoCopiar).trim();
            if (!elAlvo || !(elAlvo instanceof Element)) return '';
            const tag = String(elAlvo.tagName || '').toUpperCase();
            if (tag === 'INPUT' || tag === 'TEXTAREA') {
                const sIni = typeof elAlvo.selectionStart === 'number' ? elAlvo.selectionStart : 0;
                const sFim = typeof elAlvo.selectionEnd === 'number' ? elAlvo.selectionEnd : 0;
                if (sFim > sIni) return String(elAlvo.value || '').slice(sIni, sFim).trim();
                return String(elAlvo.value || elAlvo.placeholder || '').trim();
            }
            if (tag === 'SELECT') {
                const opSel = elAlvo.options && elAlvo.selectedIndex >= 0 ? elAlvo.options[elAlvo.selectedIndex] : null;
                return String((opSel && opSel.textContent) || elAlvo.value || '').trim();
            }
            if (extraInfo && extraInfo.rotulo) return String(extraInfo.rotulo).replace(/\s+/g, ' ').trim();
            const cand = elAlvo.closest('button, a, label, th, td, code, strong, h1, h2, h3, h4, li, [title], span, div') || elAlvo;
            const bruto = String(cand.textContent || cand.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
            return bruto.length > 500 ? bruto.slice(0, 500) : bruto;
        }

        /* Extrai identificador técnico (@Obj, Var_, Win_, Evt_, rotina) próximo ao cursor */
        _extrairIdentificadorAlvo(elAlvo, extraInfo = null) {
            if (extraInfo && extraInfo.idItem) return String(extraInfo.idItem).trim();
            if (!elAlvo || !(elAlvo instanceof Element)) return '';
            const comAttr = elAlvo.closest('[data-copiar-nome]');
            if (comAttr && comAttr.dataset && comAttr.dataset.copiarNome) return String(comAttr.dataset.copiarNome).trim();
            const rxPref = /[@#$%]?(?:Obj_|Win_|Frm_|CMD_|Cmd_|Evt_|Var_|cfg_|tabela|v_|c_|s_|t_|al_|g_)[A-Za-z0-9_.\-ºª]+/i;
            let cur = elAlvo;
            for (let d = 0; d < 4 && cur && cur !== this.container; d++) {
                const txt = String(cur.textContent || '').replace(/\s+/g, ' ').trim();
                if (txt && txt.length <= 180) {
                    const m = txt.match(rxPref);
                    if (m) return m[0];
                }
                cur = cur.parentElement;
            }
            return '';
        }

        /* ADR-037: Menu de botão direito UNIFICADO em 100% do editor (árvore, abas, campos editáveis, workspace e modo Beta) */
        _abrirMenuContextoStudio(ev, extraInfo = null) {
            ['jusgov-studio-contextmenu', 'jusgov-studio-ctx-copy', 'jusgov-studio-context-menu'].forEach((idM) => {
                const ant = document.getElementById(idM);
                if (ant) ant.remove();
            });
            const ctx = this.contextoAbertoId ? this.obterContexto(this.contextoAbertoId) : null;
            const perfilExecStudio = this.obterPerfilExecucaoManifesto();
            const ehBeta = Boolean(perfilExecStudio && perfilExecStudio.ehDesenvolvimento);
            const tagCanalDev = ehBeta ? String(perfilExecStudio.canal || 'dev').toUpperCase() : '';
            const tg = (ev && ev.target instanceof Element) ? ev.target : null;
            const tagTg = tg ? String(tg.tagName || '').toUpperCase() : '';
            const ehCampoTexto = Boolean(tg && (tagTg === 'INPUT' || tagTg === 'TEXTAREA' || tg.isContentEditable));

            const menu = dom('div', {
                position: 'fixed', left: '8px', top: '8px',
                zIndex: '2147483647', minWidth: '245px', maxWidth: '330px', maxHeight: '85vh', overflowY: 'auto',
                background: '#0f172a', border: '1px solid #38bdf8', borderRadius: '8px',
                boxShadow: '0 14px 36px rgba(0,0,0,0.72)', padding: '5px', display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '11.5px'
            });
            menu.id = 'jusgov-studio-contextmenu';
            menu.setAttribute('data-jusgov-ignore', 'true');

            const fechar = () => {
                if (menu.parentNode) menu.remove();
                document.removeEventListener('mousedown', onFora, true);
                document.removeEventListener('keydown', onEsc, true);
            };
            const onFora = (e) => { if (!menu.contains(e.target)) fechar(); };
            const onEsc = (e) => { if (e.key === 'Escape') fechar(); };
            const addSec = (tit) => menu.appendChild(dom('div', { fontSize: '9.5px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', padding: '5px 8px 2px', letterSpacing: '0.04em' }, tit));
            const addItem = (rotulo, fn, cor = '#e2e8f0') => {
                const it = dom('button', {
                    textAlign: 'left', background: 'transparent', border: 'none', color: cor,
                    padding: '5px 8px', borderRadius: '5px', cursor: 'pointer', fontSize: '11.5px', width: '100%',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                }, rotulo);
                it.type = 'button';
                it.addEventListener('mouseenter', () => { it.style.background = '#1e293b'; });
                it.addEventListener('mouseleave', () => { it.style.background = 'transparent'; });
                it.addEventListener('click', (eClick) => { eClick.stopPropagation(); fechar(); fn(); });
                menu.appendChild(it);
            };

            /* 1) Ações específicas do item clicado na Árvore ou na Barra de Guias */
            if (extraInfo && extraInfo.origem === 'aba' && extraInfo.aba) {
                const ab = extraInfo.aba;
                addSec('Guia · ' + (ab.titulo || ab.chave));
                if (!ab.fixada) {
                    addItem('📌 Fixar Guia em Paralelo', () => { ab.fixada = true; this.renderizar(); }, '#38bdf8');
                }
                addItem('× Fechar esta Guia', () => this.fecharAba(ab.chave), '#fca5a5');
                if (this.abasAbertas.length > 1) {
                    addItem('× Fechar Outras Guias', () => {
                        this.abasAbertas = this.abasAbertas.filter((x) => x && (x.chave === ab.chave || x.sujo));
                        this.renderizar();
                    }, '#f8fafc');
                }
            } else if (extraInfo && extraInfo.origem === 'arvore') {
                addSec('Árvore · ' + String(extraInfo.rotulo || 'Item').slice(0, 32));
                if (typeof extraInfo.onAbrir === 'function') {
                    addItem('📂 Abrir', () => extraInfo.onAbrir(), '#f8fafc');
                }
                if (extraInfo.visaoFixar && extraInfo.visaoFixar.tipo !== 'raiz_contexto') {
                    const jaFixa = this.estaVisaoFixada(extraInfo.visaoFixar, ctx);
                    addItem(jaFixa ? '📌 Desafixar / Fechar Guia' : '📌 Fixar em Guia Paralela', () => this.alternarFixacaoVisao(extraInfo.visaoFixar, { navegar: !jaFixa }), '#38bdf8');
                }
                if (typeof extraInfo.onDuplicar === 'function') {
                    addItem('⧉ Duplicar / Criar como Base', () => extraInfo.onDuplicar(), '#fde68a');
                }
                if (Array.isArray(extraInfo.acoesExtras)) {
                    extraInfo.acoesExtras.forEach((ac) => {
                        if (ac && typeof ac.fn === 'function') addItem(ac.rotulo, ac.fn, ac.cor || '#e2e8f0');
                    });
                }
            }

            /* 2) Ações de Edição quando o clique direito ocorrer em campo editável (input / textarea) */
            if (ehCampoTexto && tg) {
                addSec('Edição de Campo');
                const sIni = typeof tg.selectionStart === 'number' ? tg.selectionStart : 0;
                const sFim = typeof tg.selectionEnd === 'number' ? tg.selectionEnd : 0;
                const valCampo = String(tg.value !== undefined ? tg.value : (tg.textContent || ''));
                const trechoSel = sFim > sIni ? valCampo.slice(sIni, sFim) : '';
                if (trechoSel) {
                    addItem('📋 Copiar Seleção', () => this._copiarTextoSeguro(trechoSel, 'Seleção copiada!'), '#6ee7b7');
                    if (!tg.readOnly && !tg.disabled && tg.value !== undefined) {
                        addItem('✂️ Recortar Seleção', () => {
                            this._copiarTextoSeguro(trechoSel, 'Seleção recortada!');
                            tg.value = valCampo.slice(0, sIni) + valCampo.slice(sFim);
                            tg.dispatchEvent(new Event('input', { bubbles: true }));
                        }, '#fde68a');
                    }
                }
                if (!tg.readOnly && !tg.disabled && tg.value !== undefined) {
                    addItem('📥 Colar', async () => {
                        try {
                            const txtClip = await navigator.clipboard.readText();
                            if (txtClip !== undefined) {
                                tg.focus();
                                tg.value = valCampo.slice(0, sIni) + txtClip + valCampo.slice(sFim);
                                tg.dispatchEvent(new Event('input', { bubbles: true }));
                            }
                        } catch (_) { }
                    }, '#93c5fd');
                    addItem('🔘 Selecionar Tudo', () => { tg.focus(); if (typeof tg.select === 'function') tg.select(); }, '#cbd5e1');
                    if (valCampo) {
                        addItem('🧹 Limpar Campo', () => { tg.focus(); tg.value = ''; tg.dispatchEvent(new Event('input', { bubbles: true })); }, '#fca5a5');
                    }
                }
            }

            /* 3) Cópia Inteligente & Garantia Obrigatória Beta ("📋 Copiar Texto") */
            const textoSelMenu = (typeof window !== 'undefined' && window.getSelection) ? String(window.getSelection() || '').trim() : '';
            const textoUiAlvo = this._extrairTextoElementoInterface(tg, extraInfo);
            const identAlvo = this._extrairIdentificadorAlvo(tg, extraInfo);
            if (ehBeta || textoSelMenu || identAlvo) {
                addSec(ehBeta ? `Cópia Rápida (Dev · ${tagCanalDev})` : 'Cópia Rápida');
                if (textoSelMenu) {
                    addItem(`📋 Copiar Seleção ("${textoSelMenu.slice(0, 28)}${textoSelMenu.length > 28 ? '…' : ''}")`, () => this._copiarTextoSeguro(textoSelMenu, 'Seleção copiada!'), '#6ee7b7');
                }
                /* Regra Beta obrigatória: SEMPRE oferecer no mínimo "📋 Copiar Texto" do item/interface clicada */
                if (ehBeta) {
                    const txtFinalCopia = textoUiAlvo || textoSelMenu || identAlvo || (ctx ? (ctx.nome || ctx.id) : 'JusGovBR Studio');
                    const prevCopia = txtFinalCopia.slice(0, 32) + (txtFinalCopia.length > 32 ? '…' : '');
                    addItem(`📋 Copiar Texto ("${prevCopia}")`, () => this._copiarTextoSeguro(txtFinalCopia, 'Texto copiado!'), '#7dd3fc');
                }
                if (identAlvo) {
                    const limpoId = identAlvo.replace(/^[@#$%]/, '');
                    if (/^@|^Obj_/i.test(identAlvo)) {
                        addItem(`📋 Copiar "@${limpoId}"`, () => this._copiarTextoSeguro('@' + limpoId, `Copiado "@${limpoId}"`), '#a7f3d0');
                        addItem(`📋 Copiar "obj.${limpoId}"`, () => this._copiarTextoSeguro('obj.' + limpoId, `Copiado "obj.${limpoId}"`), '#cbd5e1');
                    } else if (/^\$|^(?:Var_|v_|c_|s_|t_|al_|g_|_)/i.test(identAlvo)) {
                        addItem(`📋 Copiar "$${limpoId}"`, () => this._copiarTextoSeguro('$' + limpoId, `Copiado "$${limpoId}"`), '#a3e635');
                        addItem(`📋 Copiar "\${${limpoId}}"`, () => this._copiarTextoSeguro('${' + limpoId + '}', `Copiado "\${${limpoId}}"`), '#cbd5e1');
                    } else if (identAlvo !== textoUiAlvo) {
                        addItem(`📋 Copiar "${identAlvo}"`, () => this._copiarTextoSeguro(identAlvo, `Copiado "${identAlvo}"`), '#cbd5e1');
                    }
                }
            }

            /* 4) Ações Globais do Studio */
            if (!ctx) {
                addSec('Raiz do Studio');
                addItem('✨ + Novo Contexto de Site', () => { this.rascunhoNovoContexto = { id: 'ctx_' + Date.now().toString(36).slice(-4), nome: '', urlsBase: '//' }; this.renderizar(); }, '#93c5fd');
                addItem('📘 Guia Marca', () => this.abrirModalEspecificacaoFormalJg(), '#e9d5ff');
                addItem('⬇ Exportar Todos os Contextos', () => this.exportarJson());
                addItem('⬆ Importar Backup (.md / .json)', () => this.importarJson());
            } else {
                addSec('Criação & Navegação');
                addItem('🧩 + Novo Objeto DOM (@)', () => this._iniciarNovoObjeto(ctx), '#7dd3fc');
                addItem('⚡ + Novo Comando / Função ()', () => this._iniciarNovoComando(ctx), '#93c5fd');
                addItem('🎯 + Novo Vínculo DOM', () => { this.rascunhoNovoVinculoDom = { variavel: 'NovoVinculo', objeto: Object.keys(this.obterObjetosContexto(ctx))[0] || '', indice: '1', propriedade: 'Text', eventos: 'auto', aoFalhar: 'zerar', aoMudarRotina: '', transformacoes: '', regex: '' }; this.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'vinculos' }); }, '#22d3ee');
                addItem('🔎 Procurar Global no Contexto', () => { this.painelBuscaGlobalAberto = !this.painelBuscaGlobalAberto; this.renderizar(); });
                addSec('Ferramentas & Engenharia');
                addItem('🎯 Captura Avançada (Guias/Índices)', () => this._abrirModalCapturaAvancadaGuia(ctx), '#5eead4');
                addItem('🧭 Mapeamento XPath/CSS', () => this.abrirMapeamentoManualAvancado(ctx));
                addItem('🧬 IR/AST, WIT & Runtime', () => this.navegarPara({ tipo: 'pipeline_compilador' }), '#34d399');
                addItem('⏪ Time-Travel & Traces', () => this.navegarPara({ tipo: 'timetravel_traces' }), '#38bdf8');
                addItem('🔬 Reauditar Parser Agora', () => { const r = this.executarAuditoriaProfundaContexto(ctx, 'menu_contexto'); if (r) this.abrirModalDiagnosticosCamada1(r, 'auditoria_profunda'); }, '#fde68a');
                addItem('⚙️ Configurações do Contexto', () => this.navegarPara({ tipo: 'configuracoes_ctx' }), '#fbbf24');
                addItem('🤖 Modelo IA (.md)', () => this.abrirModalPromptIaExterna(ctx, null), '#e9d5ff');
                addItem('📘 Guia Marca', () => this.abrirModalEspecificacaoFormalJg(), '#c4b5fd');
                addItem('⬇ Exportar Contexto (.md)', () => this.exportarJson(ctx));
            }


            document.body.appendChild(menu);
            const rc = menu.getBoundingClientRect();
            const vw = window.innerWidth || 1280;
            const vh = window.innerHeight || 720;
            menu.style.left = Math.max(8, Math.min(ev.clientX, vw - rc.width - 8)) + 'px';
            menu.style.top = Math.max(8, Math.min(ev.clientY, vh - rc.height - 8)) + 'px';
            setTimeout(() => { document.addEventListener('mousedown', onFora, true); document.addEventListener('keydown', onEsc, true); }, 10);
        }

        async _abrirModalCapturaAvancadaGuia(ctx) {
            const ant = document.getElementById('jusgov-studio-modal-captura-av'); if (ant) ant.remove();
            let abas = [];
            try {
                if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.query === 'function') {
                    abas = (await chrome.tabs.query({})).filter((a) => a && a.id && /^https?:\/\//i.test(String(a.url || '')));
                }
            } catch (_) { }
            const ov = dom('div', { position: 'fixed', inset: '0', zIndex: '2147483646', background: 'rgba(2, 6, 23, 0.84)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px' });
            ov.id = 'jusgov-studio-modal-captura-av'; ov.setAttribute('data-jusgov-ignore', 'true');
            const card = dom('div', { width: '100%', maxWidth: '640px', background: '#0f172a', border: '1px solid #0d9488', borderRadius: '10px', padding: '14px', color: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '10px', boxShadow: '0 16px 40px rgba(0,0,0,0.65)' });
            card.appendChild(dom('strong', { color: '#5eead4', fontSize: '13.5px' }, '🎯 Captura Avançada de Elementos em Guias Abertas (Genérica + Ocorrência)'));
            const opAbas = abas.length ? abas.map((a) => ({ valor: String(a.id), rotulo: (a.title || a.url || 'Guia').slice(0, 58) })) : [{ valor: '', rotulo: '(Nenhuma guia HTTP/HTTPS aberta)' }];
            const sGuia = this._selectIde('Guia Aberta Alvo', opAbas, opAbas[0].valor);
            const sTipoGen = this._selectIde('Tipo Genérico de Elemento', [
                { valor: 'a[href]', rotulo: '🔗 Links (a[href])' },
                { valor: 'iframe, frame', rotulo: '🪟 Frames / Iframes (iframe, frame)' },
                { valor: 'button, [role="button"], input[type="button"], input[type="submit"]', rotulo: '🔘 Botões' },
                { valor: 'input:not([type="hidden"]), textarea, select', rotulo: '📝 Campos de Formulário' },
                { valor: 'table tr', rotulo: '📊 Linhas de Tabela (table tr)' },
                { valor: 'custom', rotulo: '✏️ Seletor CSS Customizado' }
            ], 'a[href]');
            const iSelCustom = this._inputIde('Seletor CSS (se customizado)', '');
            const iUid = this._inputIde('UID do Objeto', 'obj_' + Date.now().toString(36).slice(-4));
            const sOcorr = this._selectIde('Ocorrência / Índice do Elemento', [
                { valor: '1', rotulo: '1º (Primeiro)' },
                { valor: '2', rotulo: '2º (Segundo)' },
                { valor: '3', rotulo: '3º (Terceiro)' },
                { valor: 'last', rotulo: 'Último (last)' },
                { valor: 'todos', rotulo: 'Todos (Coleção 1:N)' }
            ], '1');
            const grid = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' });
            grid.appendChild(sTipoGen.wrap); grid.appendChild(sOcorr.wrap);
            grid.appendChild(iUid.wrap); grid.appendChild(iSelCustom.wrap);
            card.appendChild(sGuia.wrap); card.appendChild(grid);
            const rod = dom('div', { display: 'flex', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' });
            rod.appendChild(this._btnIde('🎯 Capturar Pontual na Guia', '#0369a1', '#ffffff', () => {
                ov.remove();
                this._capturarObjetoDaGuiaRapido(ctx, '', null);
            }));
            const dirB = dom('div', { display: 'flex', gap: '6px' });
            dirB.appendChild(this._btnIde('💾 Criar Objeto Genérico', '#059669', '#ffffff', async () => {
                const idObj = this._sanitizarUid(iUid.input.value);
                const sel = sTipoGen.select.value === 'custom' ? iSelCustom.input.value.trim() : sTipoGen.select.value;
                if (!idObj || !sel) return;
                const abaSel = abas.find((a) => String(a.id) === sGuia.select.value);
                const stAuto = abaSel ? this._identificarSubtelaPorUrlETitulo(ctx, abaSel.url, abaSel.title) : null;
                const idxEsc = sOcorr.select.value;
                this.objetosUsuario[idObj] = {
                    contextoId: ctx.id,
                    subtelaId: (stAuto && stAuto.id) || '',
                    cardinalidade: idxEsc === 'todos' ? 'multiplo' : 'unico',
                    indicePadrao: idxEsc === 'todos' ? '' : idxEsc,
                    frames: [],
                    descricao: 'Captura genérica (' + (abaSel ? (abaSel.title || '').slice(0, 36) : 'contexto') + ')',
                    seletor: sel, tipo: 'CSS',
                    seletores: [{ tipo: 'css', expressao: sel, prioridade: 1 }]
                };
                ov.remove();
                await this.persistirTudo('Objeto "' + idObj + '" (' + idxEsc + ') associado a ' + ((stAuto && stAuto.id) ? ('@' + stAuto.id) : 'Contexto Principal') + '!');
                this.abrirItemEmAba('editor_objeto', idObj, idObj);
            }));
            dirB.appendChild(this._btnIde('Cancelar', '#334155', '#e2e8f0', () => ov.remove()));
            rod.appendChild(dirB); card.appendChild(rod);
            ov.appendChild(card); ov.addEventListener('click', (ev) => { if (ev.target === ov) ov.remove(); });
            (document.documentElement || document.body).appendChild(ov);
        }

        abrirModalEspecificacaoFormalJg() {
            if (!this._modaisStudio && typeof window !== 'undefined' && typeof window.JusGovStudioModais === 'function') {
                this._modaisStudio = new window.JusGovStudioModais(this);
            }
            if (this._modaisStudio) return this._modaisStudio.abrirModalEspecificacaoFormalJg();
        }

        abrirModalPromptIaExterna(ctx, cmdOpcional) {
            if (!this._modaisStudio && typeof window !== 'undefined' && typeof window.JusGovStudioModais === 'function') {
                this._modaisStudio = new window.JusGovStudioModais(this);
            }
            if (this._modaisStudio) return this._modaisStudio.abrirModalPromptIaExterna(ctx, cmdOpcional);
        }

        _garantirSlotVariaveisUsuario(ctxId) {
            if (!this.variaveisUsuario || typeof this.variaveisUsuario !== 'object') this.variaveisUsuario = {};
            if (!this.variaveisUsuario[ctxId]) this.variaveisUsuario[ctxId] = { escalares: {}, ocultas: [], vinculosDom: null, matrizes: {} };
            const s = this.variaveisUsuario[ctxId];
            if (!s.escalares || typeof s.escalares !== 'object') s.escalares = {};
            if (!Array.isArray(s.ocultas)) s.ocultas = [];
            if (!s.matrizes || typeof s.matrizes !== 'object') s.matrizes = {};
            return s;
        }

        _obterPacoteVariaveisContexto(ctx) {
            if (!ctx) return { escalares: {}, originaisEscalares: {}, editadasEscalares: {}, vinculosDom: [], matrizes: {} };
            const slot = (this.variaveisUsuario && this.variaveisUsuario[ctx.id]) || {};
            const basePad = (ctx._origem === 'interno' && this.dadosBase && this.dadosBase.variaveisPadrao) ? this.dadosBase.variaveisPadrao : {};
            const origEsc = {};
            Object.keys(basePad).forEach((k) => {
                if (['configuracao', 'constantes', 'estadoExecucao'].includes(k) && basePad[k] && typeof basePad[k] === 'object' && !Array.isArray(basePad[k])) Object.assign(origEsc, clonar(basePad[k]));
                else origEsc[k] = clonar(basePad[k]);
            });
            if (ctx.estadoInicial && ctx.estadoInicial.variaveis && typeof ctx.estadoInicial.variaveis === 'object') Object.assign(origEsc, clonar(ctx.estadoInicial.variaveis));
            const escalares = Object.assign({}, origEsc, clonar(slot.escalares || {}));
            (Array.isArray(slot.ocultas) ? slot.ocultas : []).forEach((ko) => { delete escalares[ko]; });
            const vinculosDom = Array.isArray(slot.vinculosDom) ? clonar(slot.vinculosDom) : (Array.isArray(ctx.variaveisVinculadasDom) ? clonar(ctx.variaveisVinculadasDom) : []);
            const matrizes = {};
            if (ctx.matrizes && typeof ctx.matrizes === 'object') Object.keys(ctx.matrizes).forEach((km) => { if (Array.isArray(ctx.matrizes[km])) matrizes[km] = clonar(ctx.matrizes[km]); });
            if (slot.matrizes && typeof slot.matrizes === 'object') Object.keys(slot.matrizes).forEach((km) => { if (slot.matrizes[km] === null) delete matrizes[km]; else if (Array.isArray(slot.matrizes[km])) matrizes[km] = clonar(slot.matrizes[km]); });
            return { escalares, originaisEscalares: origEsc, editadasEscalares: slot.escalares || {}, vinculosDom, matrizes };
        }

        _formatarDataHoraCurta(ts) {
            const d = ts ? new Date(ts) : new Date();
            const p2 = (n) => String(n).padStart(2, '0');
            return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
        }

        async executarPseudoTesteContexto(ctx, recarregarAntes = false, silencioso = false) {
            if (!ctx || !ctx.id) return;
            if (recarregarAntes && typeof this.carregar === 'function') {
                await this.carregar().catch(() => { });
            }
            if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') return;
            const abas = (await chrome.tabs.query({})).filter((a) => a && a.id && /^https?:\/\//i.test(String(a.url || '')));
            const alvos = abas.filter((a) => this._urlPertenceBaseContexto(ctx, a.url));

            const prev = this.estadoTesteVivo[ctx.id] || { historicoVars: {}, historicoObjs: {}, guias: [] };
            const histVars = prev.historicoVars || {};
            const histObjs = prev.historicoObjs || {};
            const guiasInfo = [];
            const varsMescladas = {};
            const varsOkSet = new Set();
            const errosVarsMesclados = {};
            const objsMesclados = {};

            for (let i = 0; i < alvos.length; i++) {
                const aba = alvos[i];
                const subtelasAtivasAba = (Array.isArray(ctx.subtelas) ? ctx.subtelas : [])
                    .filter((st) => st && st.id && st.tipoContainer !== 'iframe' && this._subtelaCorrespondeUrlETitulo(ctx, st, aba.url, aba.title))
                    .map((st) => st.id);
                const framesAba = await this._obterFramesDaAba(aba.id);
                const estInjAba = { tentou: false };
                let infoGuiaAba = null;
                for (let f = 0; f < framesAba.length; f++) {
                    const frId = framesAba[f].frameId;
                    const resp = await this._enviarMensagemFrameComAutoInjecao(
                        aba.id,
                        frId,
                        { acao: 'AUTOMATE_TESTAR_CONTEXTO_VIVO', alvoFrameEspecifico: true, contextoId: ctx.id, abaPertenceContexto: true, subtelasAtivasAba },
                        estInjAba
                    );
                    if (resp && resp.ok) {
                        if (!infoGuiaAba) {
                            infoGuiaAba = {
                                tabId: aba.id,
                                titulo: resp.titulo || aba.title || '(sem título)',
                                url: aba.url || resp.url || '',
                                subtelasAtivas: [],
                                subtelasAtivasIds: []
                            };
                            guiasInfo.push(infoGuiaAba);
                        }
                        if (Array.isArray(resp.subtelasAtivas)) {
                            resp.subtelasAtivas.forEach((sn) => {
                                if (sn && !infoGuiaAba.subtelasAtivas.includes(sn)) infoGuiaAba.subtelasAtivas.push(sn);
                            });
                        }
                        if (Array.isArray(resp.subtelasAtivasIds)) {
                            resp.subtelasAtivasIds.forEach((sid) => {
                                if (sid && !infoGuiaAba.subtelasAtivasIds.includes(sid)) infoGuiaAba.subtelasAtivasIds.push(sid);
                            });
                        }
                        const errsFrame = (resp.errosVariaveis && typeof resp.errosVariaveis === 'object') ? resp.errosVariaveis : {};
                        if (resp.variaveis && typeof resp.variaveis === 'object') {
                            Object.keys(resp.variaveis).forEach((k) => {
                                const v = resp.variaveis[k];
                                const temErroNesteFrame = Boolean(errsFrame[k]);
                                const temVal = v !== undefined && v !== null && String(v) !== '';
                                if (!temErroNesteFrame) {
                                    varsOkSet.add(k);
                                    delete errosVarsMesclados[k];
                                } else if (!varsOkSet.has(k)) {
                                    errosVarsMesclados[k] = errsFrame[k];
                                }
                                if (varsMescladas[k] === undefined || temVal || (!temErroNesteFrame && !varsOkSet.has(k))) varsMescladas[k] = v;
                            });
                        }
                        Object.keys(errsFrame).forEach((k) => {
                            if (!varsOkSet.has(k) && errsFrame[k]) errosVarsMesclados[k] = errsFrame[k];
                        });
                        if (resp.objetos && typeof resp.objetos === 'object') {
                            Object.keys(resp.objetos).forEach((idO) => {
                                const oRes = resp.objetos[idO];
                                if (!objsMesclados[idO] || (oRes && oRes.encontrado)) objsMesclados[idO] = oRes;
                            });
                        }
                    }
                }
            }

            const agora = Date.now();
            const pac = this._obterPacoteVariaveisContexto(ctx);
            const todasChavesVar = new Set([].concat(Object.keys(varsMescladas), (pac.vinculosDom || []).map((v) => v.variavel), Object.keys(histVars)));
            todasChavesVar.forEach((k) => {
                const valAt = varsMescladas[k];
                const temAt = valAt !== undefined && valAt !== null && String(valAt) !== '';
                const ant = histVars[k] || {};
                if (errosVarsMesclados[k]) {
                    histVars[k] = { status: 'erro', erro: errosVarsMesclados[k], atual: valAt, ultimoValido: ant.ultimoValido, ultimoTs: ant.ultimoTs || agora };
                } else if (temAt) {
                    histVars[k] = { status: 'ok', atual: valAt, ultimoValido: valAt, ultimoTs: agora };
                } else if (varsOkSet.has(k)) {
                    histVars[k] = { status: 'ok', atual: valAt === undefined ? '' : valAt, ultimoValido: valAt === undefined ? '' : valAt, ultimoTs: agora };
                } else if (ant.ultimoValido !== undefined && ant.ultimoValido !== null && String(ant.ultimoValido) !== '') {
                    histVars[k] = { status: 'stale', atual: '', ultimoValido: ant.ultimoValido, ultimoTs: ant.ultimoTs || agora };
                } else {
                    histVars[k] = { status: 'vazio', atual: valAt === null ? null : '', ultimoValido: '', ultimoTs: 0 };
                }
            });

            const objsComVarVivaOk = new Set();
            (pac.vinculosDom || []).forEach((v) => {
                if (!v || !v.objeto || !v.variavel || v.objeto === '__page__') return;
                const pLow = String(v.propriedade || 'Text').trim().toLowerCase();
                if (pLow === 'exists' || pLow === 'existe' || pLow === 'count' || pLow === 'quantidade' || pLow === 'pagetitle') return;
                const hv = histVars[v.variavel];
                if (hv && hv.status === 'ok' && !errosVarsMesclados[v.variavel] && varsOkSet.has(v.variavel)) {
                    objsComVarVivaOk.add(v.objeto);
                }
            });
            const objsCtx = this.obterObjetosContexto(ctx);
            const todasChavesObj = new Set([].concat(Object.keys(objsCtx), Object.keys(objsMesclados), Object.keys(histObjs)));
            todasChavesObj.forEach((idO) => {
                const rO = objsMesclados[idO];
                const achouPorVar = objsComVarVivaOk.has(idO);
                const achou = Boolean((rO && rO.encontrado && rO.qtd > 0) || achouPorVar);
                const antO = histObjs[idO] || {};
                if (achou) {
                    const qtdEf = Math.max(achouPorVar ? 1 : 0, Number(rO && rO.qtd) || 0);
                    histObjs[idO] = { status: 'ok', qtd: qtdEf, ultimoQtd: qtdEf, ultimoTs: agora };
                } else if (antO.ultimoQtd > 0) {
                    histObjs[idO] = { status: 'stale', qtd: 0, ultimoQtd: antO.ultimoQtd, ultimoTs: antO.ultimoTs || agora };
                } else {
                    histObjs[idO] = { status: 'vazio', qtd: 0, ultimoQtd: 0, ultimoTs: 0 };
                }
            });

            this.estadoTesteVivo[ctx.id] = {
                ts: agora,
                guias: guiasInfo,
                historicoVars: histVars,
                historicoObjs: histObjs,
                valoresAtuais: varsMescladas
            };

            if (guiasInfo.length > 0) {
                this.variaveisVivasGuia = { url: guiasInfo[0].url, titulo: guiasInfo[0].titulo, ts: agora, valores: varsMescladas };
                if (!silencioso) {
                    this.avisoTexto = `▶ Teste executado em ${guiasInfo.length} guia(s) aberta(s): "${guiasInfo[0].titulo}"`;
                    this.avisoTipo = 'ok';
                }
            } else {
                if (this.estadoTesteVivo) delete this.estadoTesteVivo[ctx.id];
                this.variaveisVivasGuia = null;
                this.inspecaoObjetoVivo = {};
                if (!silencioso) {
                    this.avisoTexto = alvos.length === 0
                        ? 'Nenhuma guia compatível aberta encontrada.'
                        : 'Recarregue a(s) guia(s) do sistema para habilitar a pseudo-execução ao vivo.';
                    this.avisoTipo = 'alerta';
                }
            }
            this.renderizar();
        }

        alternarTesteContinuoContexto(ctx) {
            if (!ctx || !ctx.id) return;
            if (this.testeContinuo && this.testeContinuo.ativo && this.testeContinuo.contextoId === ctx.id) {
                this.pararTesteContinuoContexto();
                this.renderizar();
                return;
            }
            this.pararTesteContinuoContexto();
            const ctxId = ctx.id;
            const estadoLoop = {
                ativo: true,
                contextoId: ctxId,
                segundosRestantes: 1,
                ciclos: 0,
                emExecucao: false,
                timerId: null
            };
            this.testeContinuo = estadoLoop;
            const rodarCiclo = async () => {
                if (!this.testeContinuo || !this.testeContinuo.ativo || this.testeContinuo.contextoId !== ctxId) return;
                if (estadoLoop.emExecucao) return;
                estadoLoop.emExecucao = true;
                try {
                    const ctxAt = this.obterContexto(ctxId) || ctx;
                    estadoLoop.ciclos += 1;
                    estadoLoop.segundosRestantes = 1;
                    await this.executarPseudoTesteContexto(ctxAt, false, true);
                } finally {
                    estadoLoop.emExecucao = false;
                }
            };
            estadoLoop.timerId = setInterval(() => {
                if (!this.testeContinuo || !this.testeContinuo.ativo || this.testeContinuo.contextoId !== ctxId) {
                    this.pararTesteContinuoContexto();
                    return;
                }
                if (this.contextoAbertoId !== ctxId) {
                    this.pararTesteContinuoContexto();
                    return;
                }
                estadoLoop.segundosRestantes -= 1;
                if (estadoLoop.segundosRestantes <= 0) {
                    rodarCiclo();
                } else {
                    const btnCont = this.container && this.container.querySelector('[data-ide-btn-teste-cont="1"]');
                    if (btnCont) btnCont.textContent = '■ Parar (' + estadoLoop.segundosRestantes + 's · #' + estadoLoop.ciclos + ')';
                }
            }, 1000);
            rodarCiclo();
        }

        pararTesteContinuoContexto() {
            if (this.testeContinuo && this.testeContinuo.timerId) {
                clearInterval(this.testeContinuo.timerId);
            }
            this.testeContinuo = null;
        }

        async atualizarPresencaGuiaCtx(ctx, forcarRender = false) {
            if (!ctx || !ctx.id) return false;
            if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                this.guiaAbertaPorCtx[ctx.id] = false;
                return false;
            }
            try {
                const abas = (await chrome.tabs.query({})).filter((a) => a && a.id && /^https?:\/\//i.test(String(a.url || '')));
                const urlsCtx = Array.isArray(ctx.urlsBase) ? ctx.urlsBase : [];
                const tem = abas.some((a) => {
                    const aNorm = String(a.url || '').toLowerCase().replace(/^https?:\/\//i, '//');
                    return urlsCtx.some((u) => {
                        const bruto = String(u || '').trim().toLowerCase();
                        if (!bruto) return false;
                        if (bruto === '*' || bruto === '<all_urls>' || bruto === '*://*/*') return true;
                        const pref = bruto.replace(/^https?:\/\//i, '//').replace(/^\*:\/\//i, '//').replace(/\/?\*+$/, '').replace(/\/+$/, '');
                        return pref && aNorm.startsWith(pref);
                    });
                });
                const mudou = this.guiaAbertaPorCtx[ctx.id] !== tem;
                this.guiaAbertaPorCtx[ctx.id] = tem;
                if ((mudou || forcarRender) && (this.contextoAbertoId === ctx.id || !this.contextoAbertoId)) this.renderizar();
                return tem;
            } catch (_) {
                this.guiaAbertaPorCtx[ctx.id] = false;
                return false;
            }
        }

        _formatarUrlRelativaOuDominio(ctx, urlBruta) {
            const raw = String(urlBruta || '').trim();
            if (!raw) return '';
            try {
                const uo = new URL(raw);
                if (this._urlPertenceBaseContexto(ctx, raw)) {
                    return (uo.pathname || '/') + (uo.search || '') + (uo.hash || '');
                }
                return '//' + uo.host + (uo.pathname || '/') + (uo.search || '') + (uo.hash || '');
            } catch (_) {
                return raw;
            }
        }

        async consultarSugestoesOnlineSubtela(ctx, tipoContainer = 'janela', paiSubtelaId = '', forcarRender = true) {
            if (!ctx || !ctx.id) return { online: false, urlsSugeridas: [], itens: [] };
            if (!this.sugestoesOnlineCache) this.sugestoesOnlineCache = {};
            const tipo = (typeof tipoContainer === 'string' && tipoContainer) ? tipoContainer : 'janela';
            const pai = typeof paiSubtelaId === 'string' ? paiSubtelaId : '';
            const chave = ctx.id + '::' + tipo + '::' + pai;
            if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                const vazio = { online: false, urlsSugeridas: [], itens: [], ts: Date.now() };
                this.sugestoesOnlineCache[chave] = vazio;
                return vazio;
            }
            try {
                const abas = (await chrome.tabs.query({})).filter((a) => a && a.id && /^https?:\/\//i.test(String(a.url || '')));
                const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
                const mapaSub = new Map(subtelas.filter((s) => s && s.id).map((s) => [s.id, s]));
                let stPai = pai ? (mapaSub.get(pai) || null) : null;
                let g = 0;
                while (stPai && stPai.tipoContainer === 'iframe' && stPai.paiSubtelaId && g++ < 10) {
                    stPai = mapaSub.get(stPai.paiSubtelaId) || null;
                }
                const itens = [];
                const vistos = new Set();
                const addItem = (urlOrig, tituloGuia, ehFrame) => {
                    const valor = this._formatarUrlRelativaOuDominio(ctx, urlOrig);
                    if (!valor || vistos.has(valor)) return;
                    vistos.add(valor);
                    const ehRel = !valor.startsWith('//') && !/^https?:\/\//i.test(valor);
                    const ic = ehFrame ? (ehRel ? '🪟 ' : '🌐🪟 ') : (ehRel ? '📑 ' : '🌐 ');
                    const suf = tituloGuia ? (' - ' + String(tituloGuia).slice(0, 30)) : '';
                    itens.push({ valor, rotulo: ic + valor + suf });
                };

                if (tipo === 'iframe') {
                    let abasAlvo = abas.filter((a) => stPai
                        ? this._subtelaCorrespondeUrlETitulo(ctx, stPai, a.url, a.title)
                        : this._urlPertenceBaseContexto(ctx, a.url));
                    if (abasAlvo.length === 0) abasAlvo = abas.filter((a) => this._urlPertenceBaseContexto(ctx, a.url));
                    for (let i = 0; i < abasAlvo.length; i++) {
                        const aba = abasAlvo[i];
                        const frs = await this._obterFramesDaAba(aba.id);
                        frs.forEach((fr) => {
                            if (fr && fr.frameId !== 0 && /^https?:\/\//i.test(String(fr.url || ''))) {
                                addItem(fr.url, aba.title || '', true);
                            }
                        });
                    }
                } else {
                    const abasCtx = abas.filter((a) => this._urlPertenceBaseContexto(ctx, a.url));
                    const abasOutras = abas.filter((a) => !this._urlPertenceBaseContexto(ctx, a.url));
                    abasCtx.forEach((a) => addItem(a.url, a.title || '', false));
                    abasOutras.forEach((a) => addItem(a.url, a.title || '', false));
                }

                const res = { online: itens.length > 0, urlsSugeridas: itens.map((x) => x.valor), itens, ts: Date.now() };
                this.sugestoesOnlineCache[chave] = res;
                this.sugestoesOnlineCache[ctx.id] = res;
                if (forcarRender) this.renderizar();
                return res;
            } catch (_) {
                const vazio = { online: false, urlsSugeridas: [], itens: [], ts: Date.now() };
                this.sugestoesOnlineCache[chave] = vazio;
                return vazio;
            }
        }

        async _garantirInjecaoAutomateNaAba(tabId) {
            if (!tabId || typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return false;
            try {
                const r = await new Promise((res) => _comEnviarRuntime(
                    { acao: 'AUTOMATE_GARANTIR_INJECAO_ABA', tabId },
                    (resp) => res(chrome.runtime && chrome.runtime.lastError ? null : resp)
                ));
                if (r && r.ok) {
                    await new Promise((res) => setTimeout(res, 180));
                    return true;
                }
            } catch (_) { }
            return false;
        }

        async _enviarMensagemFrameComAutoInjecao(tabId, frameId, payload, estadoInjecaoAba) {
            const enviar = () => new Promise((res) => _comEnviarAba(
                tabId,
                payload,
                { frameId },
                (resp) => res(chrome.runtime && chrome.runtime.lastError ? null : resp)
            ));
            let resp = await enviar();
            if (!resp && estadoInjecaoAba && !estadoInjecaoAba.tentou) {
                estadoInjecaoAba.tentou = true;
                const okInj = await this._garantirInjecaoAutomateNaAba(tabId);
                if (okInj) resp = await enviar();
            }
            return resp;
        }

        async _obterFramesDaAba(tabId) {
            if (typeof chrome !== 'undefined' && chrome.webNavigation && typeof chrome.webNavigation.getAllFrames === 'function') {
                try {
                    const frs = await chrome.webNavigation.getAllFrames({ tabId });
                    if (Array.isArray(frs) && frs.length > 0) return frs;
                } catch (_) { }
            }
            return [{ frameId: 0 }];
        }

        async verificarObjetoNaGuia(ctx, ob) {
            if (!ctx || !ob) return;
            /* ADR-104 / BUG-180: Garante UID real mesmo quando objeto vem de obterObjetosContexto() com `_id` sem `id` */
            const idObjVer = String(ob.id || ob._id || (this.visaoAtual && this.visaoAtual.tipo === 'editor_objeto' ? this.visaoAtual.itemId : '') || 'Objeto').replace(/^@_?/, '');
            if (!ob.id && idObjVer) ob.id = idObjVer;
            if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') return;
            const abas = (await chrome.tabs.query({})).filter((a) => a && a.id && /^https?:\/\//i.test(String(a.url || '')));
            if (abas.length === 0) {
                this.avisoTexto = 'Abra uma guia HTTP/HTTPS para verificar este objeto.';
                this.avisoTipo = 'alerta'; this.renderizar(); return;
            }
            const subtelasCtx = Array.isArray(ctx && ctx.subtelas) ? ctx.subtelas : [];
            const mapaSub = new Map(subtelasCtx.filter((s) => s && s.id).map((s) => [s.id, s]));
            const stAlvo = ob.subtelaId ? (mapaSub.get(ob.subtelaId) || null) : null;
            const ehSubIframe = Boolean(stAlvo && stAlvo.tipoContainer === 'iframe');

            let candidatas = abas.filter((a) => {
                if (this._urlPertenceBaseContexto(ctx, a.url)) return true;
                if (stAlvo && !ehSubIframe && this._subtelaCorrespondeUrlETitulo(ctx, stAlvo, a.url, a.title)) return true;
                return false;
            });
            if (candidatas.length === 0) {
                this.inspecaoObjetoVivo[idObjVer] = { ok: true, encontrado: false, qtd: 0, resultadosPorSeletor: [], url: '', titulo: '' };
                this.avisoTexto = '⚪ Nenhuma guia aberta corresponde às URLs do contexto "' + (ctx.nome || ctx.id) + '".';
                this.avisoTipo = 'alerta';
                this.renderizar();
                return;
            }

            if (stAlvo && !ehSubIframe) {
                candidatas = candidatas.filter((a) => this._subtelaCorrespondeUrlETitulo(ctx, stAlvo, a.url, a.title));
                if (candidatas.length === 0) {
                    this.inspecaoObjetoVivo[idObjVer] = { ok: true, encontrado: false, qtd: 0, resultadosPorSeletor: [], url: '', titulo: '' };
                    this.avisoTexto = '⚪ Janela/Subtela "' + (stAlvo.nome || stAlvo.id) + '" não encontrada em nenhuma guia aberta (URL/título não corresponde).';
                    this.avisoTipo = 'alerta';
                    this.renderizar();
                    return;
                }
            } else if (stAlvo && ehSubIframe && stAlvo.paiSubtelaId) {
                let stAncJanela = mapaSub.get(stAlvo.paiSubtelaId);
                let gAnc = 0;
                while (stAncJanela && stAncJanela.tipoContainer === 'iframe' && stAncJanela.paiSubtelaId && gAnc++ < 10) {
                    stAncJanela = mapaSub.get(stAncJanela.paiSubtelaId);
                }
                if (stAncJanela && stAncJanela.tipoContainer !== 'iframe') {
                    candidatas = candidatas.filter((a) => this._subtelaCorrespondeUrlETitulo(ctx, stAncJanela, a.url, a.title));
                    if (candidatas.length === 0) {
                        this.inspecaoObjetoVivo[idObjVer] = { ok: true, encontrado: false, qtd: 0, resultadosPorSeletor: [], url: '', titulo: '' };
                        this.avisoTexto = '⚪ Janela pai "' + (stAncJanela.nome || stAncJanela.id) + '" do subframe "' + (stAlvo.nome || stAlvo.id) + '" não está aberta.';
                        this.avisoTipo = 'alerta';
                        this.renderizar();
                        return;
                    }
                }
            }

            const cadeiaFrames = this._resolverCadeiaFramesSubtela(ctx, ob.subtelaId);
            const framesObj = cadeiaFrames.length > 0 ? cadeiaFrames : (Array.isArray(ob.frames) ? ob.frames : []);
            const defEnviar = {
                contextoId: ctx.id,
                subtelaId: ob.subtelaId,
                frames: framesObj,
                cardinalidade: ob.cardinalidade || 'unico',
                indicePadrao: ob.indicePadrao || '',
                seletores: (Array.isArray(ob.seletores) ? ob.seletores : []).filter((s) => s && String(s.expressao || '').trim()).map((s) => ({ tipo: String(s.tipo || 'CSS').toLowerCase(), expressao: String(s.expressao).trim(), desabilitado: Boolean(s.desabilitado) }))
            };

            let melhorResp = null;
            let achouFrameAlvo = false;
            for (let i = 0; i < candidatas.length; i++) {
                const aba = candidatas[i];
                const framesBrutos = await this._obterFramesDaAba(aba.id);
                let framesAba = framesBrutos;
                if (stAlvo && ehSubIframe) {
                    framesAba = framesBrutos.filter((fr) => fr && fr.frameId !== 0 && this._subtelaCorrespondeUrlETitulo(ctx, stAlvo, fr.url || '', ''));
                    if (framesAba.length === 0) continue;
                    achouFrameAlvo = true;
                } else {
                    const topFr = framesBrutos.filter((fr) => fr && fr.frameId === 0);
                    const subFr = framesBrutos.filter((fr) => fr && fr.frameId !== 0);
                    framesAba = topFr.concat(subFr);
                    if (framesAba.length === 0) framesAba = [{ frameId: 0 }];
                    achouFrameAlvo = true;
                }
                const estInjObj = { tentou: false };
                for (let f = 0; f < framesAba.length; f++) {
                    const frId = framesAba[f].frameId;
                    const r = await this._enviarMensagemFrameComAutoInjecao(
                        aba.id,
                        frId,
                        { acao: 'AUTOMATE_INSPECIONAR_OBJETO_AO_VIVO', alvoFrameEspecifico: true, definicaoObjeto: defEnviar },
                        estInjObj
                    );
                    if (r && r.ok) {
                        if (!melhorResp || (r.encontrado && !melhorResp.encontrado)) {
                            melhorResp = Object.assign({}, r, { titulo: r.titulo || aba.title || '', url: aba.url || r.url || '' });
                        }
                        if (r.encontrado) break;
                    }
                }
                if (melhorResp && melhorResp.encontrado) break;
            }

            if (stAlvo && ehSubIframe && !achouFrameAlvo) {
                this.inspecaoObjetoVivo[idObjVer] = { ok: true, encontrado: false, qtd: 0, resultadosPorSeletor: [], url: '', titulo: '' };
                this.avisoTexto = '⚪ Subframe "' + (stAlvo.nome || stAlvo.id) + '" não encontrado (nenhum iframe aberto corresponde à URL/rota configurada).';
                this.avisoTipo = 'alerta';
                this.renderizar();
                return;
            }

            if (melhorResp && melhorResp.ok) {
                this.inspecaoObjetoVivo[idObjVer] = melhorResp;
                this.avisoTexto = melhorResp.encontrado
                    ? ('Objeto "@_' + idObjVer + '" localizado na guia (' + melhorResp.qtd + ' elemento(s))!')
                    : ('⚪ Objeto "@_' + idObjVer + '" não encontrado na guia "' + (melhorResp.titulo || '') + '".');
                this.avisoTipo = melhorResp.encontrado ? 'ok' : 'alerta';
                if (melhorResp.encontrado) {
                    try { await this.executarPseudoTesteContexto(ctx, false, true); } catch (_) { }
                }
            } else {
                this.avisoTexto = 'Recarregue a guia do sistema para habilitar a verificação ao vivo.';
                this.avisoTipo = 'alerta';
            }
            this.renderizar();
        }

        async consultarVariaveisVivasDaGuia(ctx) {
            return this.executarPseudoTesteContexto(ctx, false);
        }

        _obterCatalogoOperacoesVinculo() {
            return [
                {
                    grupo: '1. Texto (String)', cor: '#38bdf8',
                    itens: [
                        { v: 'trim', r: 'trim', d: 'Remove espaços em branco no início e no fim.', ex: '"  CIV  " | trim -> "CIV"' },
                        { v: 'compactar', r: 'compactar', d: 'Troca múltiplos espaços e quebras de linha por 1 espaço.', ex: '"A   B\\nC" | compactar -> "A B C"' },
                        { v: 'palavra(1)', r: 'palavra(1)', d: 'Extrai a N-ésima palavra (1 = 1ª, 2 = 2ª, -1 = última; aceita variável $idx).', ex: '"Portal Web Ativo" | palavra(1) -> "Portal"' },
                        { v: 'palavra(last)', r: 'palavra(last)', d: 'Extrai a última palavra do texto.', ex: '"1ª Vara Cível" | palavra(last) -> "Cível"' },
                        { v: 'palavras(1, 2)', r: 'palavras(1,2)', d: 'Extrai um intervalo de palavras (início até fim ou last).', ex: '"A B C D" | palavras(1, 2) -> "A B"' },
                        { v: 'inicio(3)', r: 'inicio(3)', d: 'Retorna os primeiros N caracteres.', ex: '"[CIV] Atos" | inicio(5) -> "[CIV]"' },
                        { v: 'meio(2, 3)', r: 'meio(2,3)', d: 'Subtexto a partir da posição inicial (base 1) com N caracteres.', ex: '"[CIV]" | meio(2, 3) -> "CIV"' },
                        { v: 'fim(4)', r: 'fim(4)', d: 'Retorna os últimos N caracteres.', ex: '"Proc 4002" | fim(4) -> "4002"' },
                        { v: 'antes("]")', r: 'antes("]")', d: 'Texto antes da 1ª ocorrência do delimitador.', ex: '"CIV] Tarefa" | antes("]") -> "CIV"' },
                        { v: 'depois("[")', r: 'depois("[")', d: 'Texto após a 1ª ocorrência do delimitador.', ex: '"[CIV]" | depois("[") -> "CIV]"' },
                        { v: 'entre("[", "]")', r: 'entre [ ]', d: 'Texto contido entre dois delimitadores.', ex: '"[CIV] Atos" | entre("[", "]") -> "CIV"' },
                        { v: 'split("-", 1)', r: 'split("-",1)', d: 'Divide pelo separador e retorna a parte N (ou last).', ex: '"1020-38" | split("-", 1) -> "1020"' },
                        { v: 'sub("de", "para")', r: 'sub', d: 'Substitui todas as ocorrências (aceita variáveis $de, $para).', ex: '"R$ 10" | sub("R$ ", "") -> "10"' },
                        { v: 'remover(".")', r: 'remover', d: 'Remove todas as ocorrências do trecho informado.', ex: '"1.234" | remover(".") -> "1234"' },
                        { v: 'prefixo("Proc: ")', r: 'prefixo', d: 'Adiciona texto ou variável ($Var) no início.', ex: '"123" | prefixo("Nº ") -> "Nº 123"' },
                        { v: 'apensar(" - OK")', r: 'apensar', d: 'Concatena texto ou variável ($Var) ao final.', ex: '"CIV" | apensar($v_Suf) -> "CIV..."' },
                        { v: 'pad_inicio(5, "0")', r: 'pad_inicio', d: 'Preenche à esquerda até completar N caracteres.', ex: '"42" | pad_inicio(5, "0") -> "00042"' },
                        { v: 'upper', r: 'upper', d: 'Converte todo o texto para MAIÚSCULAS.', ex: '"civ" | upper -> "CIV"' },
                        { v: 'lower', r: 'lower', d: 'Converte todo o texto para minúsculas.', ex: '"CIV" | lower -> "civ"' },
                        { v: 'capitalizar', r: 'capitalizar', d: 'Converte a 1ª letra de cada palavra para maiúscula.', ex: '"joão silva" | capitalizar -> "João Silva"' },
                        { v: 'sem_acentos', r: 'sem_acentos', d: 'Remove acentuação gráfica mantendo as letras.', ex: '"Decisão" | sem_acentos -> "Decisao"' },
                        { v: 'numeros', r: 'numeros', d: 'Mantém apenas dígitos numéricos (0-9).', ex: '"CPF 123-45" | numeros -> "12345"' },
                        { v: 'letras', r: 'letras', d: 'Mantém apenas letras.', ex: '"123ABC" | letras -> "ABC"' },
                        { v: 'cnj', r: 'cnj', d: 'Extrai número de processo no padrão CNJ.', ex: '"Autos 1020210-38.2025.4.01.4002" | cnj' },
                        { v: 'cpf', r: 'cpf', d: 'Aplica máscara oficial de CPF (000.000.000-00).', ex: '"12345678901" | cpf -> "123.456.789-01"' },
                        { v: 'cnpj', r: 'cnpj', d: 'Aplica máscara oficial de CNPJ (00.000.000/0000-00).', ex: '"12345678000199" | cnpj -> "12.345.678/0001-99"' },
                        { v: 'tamanho', r: 'tamanho', d: 'Retorna o comprimento do texto (número).', ex: '"TEXTO" | tamanho -> 5' },
                        { v: 'regex("(\\\\d+)")', r: 'regex', d: 'Extrai o 1º grupo de captura (ou match) da expressão regular.', ex: '"Item 45" | regex("(\\\\d+)") -> "45"' }
                    ]
                },
                {
                    grupo: '2. Booleana (Lógica / Comparação)', cor: '#34d399',
                    itens: [
                        { v: '="CIV"', r: '="CIV"', d: 'Igual a texto, número, data ou variável (=$v_Setor). Retorna true/false.', ex: '"CIV" | ="CIV" -> true  |  =$v_Alvo' },
                        { v: '!="JEF"', r: '!="JEF"', d: 'Diferente de texto, número, data ou variável (!=$v_Ant).', ex: '"CIV" | !="JEF" -> true' },
                        { v: '>=33', r: '>=33', d: 'Maior ou igual (também aceita ge(33), decimais BR >=-88,44, datas e >=$Var).', ex: '"40" | >=33 -> true  |  ge($v_Min)' },
                        { v: '<=100', r: '<=100', d: 'Menor ou igual (também aceita le(100), decimais BR <=-88,44, datas e <=$Var).', ex: '"50" | le(100) -> true' },
                        { v: '>0', r: '>0', d: 'Maior que número, data/hora ou variável (gt(0) ou >$v_Lim).', ex: '"12,5" | >0 -> true' },
                        { v: '<-88,44', r: '<-88,44', d: 'Menor que número (aceita vírgula decimal BR, sinal negativo e lt($Var)).', ex: '"-90,10" | <-88,44 -> true' },
                        { v: 'ge(33)', r: 'ge(33)', d: 'Forma funcional de >= (maior ou igual a número, data ou variável).', ex: 'ge(33)  |  ge($v_Meta)' },
                        { v: 'le(-88,44)', r: 'le(-88,44)', d: 'Forma funcional de <= (menor ou igual a número, data ou variável).', ex: 'le(-88,44)  |  le($v_Teto)' },
                        { v: 'entre_num(1; 100)', r: 'entre_num', d: 'Verifica se número ou data está dentro da faixa inclusiva [min; max].', ex: '"25" | entre_num(1; 100) -> true' },
                        { v: 'contem("sentença")', r: 'contem', d: 'Retorna true se o texto contiver o trecho ou variável ($Var).', ex: '"[CIV] Sentença" | contem("sentença") -> true' },
                        { v: 'nao_contem("erro")', r: 'nao_contem', d: 'Retorna true se NÃO contiver o trecho informado.', ex: '"OK" | nao_contem("erro") -> true' },
                        { v: 'comeca_com("[CIV]")', r: 'comeca_com', d: 'Retorna true se iniciar pelo prefixo informado.', ex: '"[CIV] Tarefa" | comeca_com("[CIV]") -> true' },
                        { v: 'termina_com("4002")', r: 'termina_com', d: 'Retorna true se terminar pelo sufixo informado.', ex: '"...4002" | termina_com("4002") -> true' },
                        { v: 'vazio', r: 'vazio', d: 'Retorna true se estiver em branco ou vazio.', ex: '"" | vazio -> true' },
                        { v: 'nao_vazio', r: 'nao_vazio', d: 'Retorna true se possuir conteúdo não vazio.', ex: '"Ativo" | nao_vazio -> true' },
                        { v: 'not', r: 'not', d: 'Inverte o resultado lógico anterior (true <-> false).', ex: '="CIV" | not -> false' },
                        { v: 'and($v_Ativo)', r: 'and($Var)', d: 'E lógico combinando o valor atual com outra variável.', ex: '>=10 | and($v_Ok) -> true' },
                        { v: 'or($v_Forcar)', r: 'or($Var)', d: 'OU lógico combinando o valor atual com outra variável.', ex: '="CIV" | or($v_Especial) -> true' }
                    ]
                },
                {
                    grupo: '3. Matemática (Cálculo Numérico)', cor: '#facc15',
                    itens: [
                        { v: '+2', r: '+2', d: 'Soma constante ou variável (+2, +10,5 ou +$v_Outro) e retorna número.', ex: '"10" | +2 -> 12  |  +$v_Bonus' },
                        { v: '-5', r: '-5', d: 'Subtrai constante ou variável (-5 ou -$v_Desconto) e retorna número.', ex: '"10" | -5 -> 5  |  -$v_Taxa' },
                        { v: '*2', r: '*2', d: 'Multiplica por constante ou variável (*1,5 ou *$v_Fator).', ex: '"8" | *2 -> 16' },
                        { v: '/2', r: '/2', d: 'Divide por constante ou variável (protegido contra divisão por zero).', ex: '"15" | /2 -> 7.5' },
                        { v: '%2', r: '%2', d: 'Resto da divisão por constante ou variável.', ex: '"7" | %2 -> 1' },
                        { v: 'inc', r: 'inc', d: 'Incrementa +1 no valor numérico (no código também aceita inc(var) ou var++).', ex: '"9" | inc -> 10' },
                        { v: 'dec', r: 'dec', d: 'Decrementa -1 no valor numérico (no código também aceita dec(var) ou var--).', ex: '"9" | dec -> 8' },
                        { v: 'modulo', r: 'modulo', d: 'Módulo matemático (valor absoluto: retira o sinal negativo!).', ex: '"-88,44" | modulo -> 88.44' },
                        { v: 'inverter_sinal', r: 'neg', d: 'Inverte o sinal do número (positivo <-> negativo).', ex: '"15" | inverter_sinal -> -15' },
                        { v: 'arredondar(2)', r: 'arredondar(2)', d: 'Arredonda para N casas decimais (0 por padrão).', ex: '"12,346" | arredondar(2) -> 12.35' },
                        { v: 'inteiro', r: 'inteiro', d: 'Retorna apenas a parte inteira sem casas decimais.', ex: '"19,90" | inteiro -> 19' },
                        { v: 'min(100)', r: 'min(100)', d: 'Limita o valor ao máximo informado (teto; aceita variável).', ex: '"150" | min(100) -> 100' },
                        { v: 'max(0)', r: 'max(0)', d: 'Garante valor mínimo informado (piso; aceita variável).', ex: '"-5" | max(0) -> 0' },
                        { v: 'numero', r: 'numero', d: 'Converte texto monetário/decimal BR ou US em número puro.', ex: '"R$ -1.234,56" | numero -> -1234.56' }
                    ]
                },
                {
                    grupo: '4. Data, Hora e Data/Hora', cor: '#c084fc',
                    itens: [
                        { v: 'data_br', r: 'data_br', d: 'Extrai e normaliza data para DD/MM/AAAA (aceita BR ou ISO).', ex: '"2026-12-06 14:20" | data_br -> "06/12/2026"' },
                        { v: 'hora_br', r: 'hora_br', d: 'Extrai e formata horário para HH:MM (use hora_seg p/ HH:MM:SS).', ex: '"06/12/2026 09:30:45" | hora_br -> "09:30"' },
                        { v: 'data_hora_br', r: 'data_hora_br', d: 'Extrai e normaliza data + hora completa (DD/MM/AAAA HH:MM[:SS]).', ex: '"2026-12-06T09:30:00" | data_hora_br -> "06/12/2026 09:30:00"' },
                        { v: 'hoje', r: 'hoje', d: 'Retorna a data atual do sistema em DD/MM/AAAA.', ex: 'hoje -> "06/12/2026"' },
                        { v: 'agora', r: 'agora', d: 'Retorna a data e hora exatas atuais em DD/MM/AAAA HH:MM:SS.', ex: 'agora -> "06/12/2026 09:30:00"' },
                        { v: '+dias(15)', r: '+dias(15)', d: 'Soma N dias à data ou data/hora (aceita variável +dias($v_Prazo)).', ex: '"06/12/2026" | +dias(10) -> "16/12/2026"' },
                        { v: '-dias(5)', r: '-dias(5)', d: 'Subtrai N dias da data ou data/hora.', ex: '"16/12/2026" | -dias(5) -> "11/12/2026"' },
                        { v: '+meses(1)', r: '+meses(1)', d: 'Soma (ou -meses(1) subtrai) meses mantendo o formato.', ex: '"06/12/2026" | +meses(2) -> "06/02/2027"' },
                        { v: '+anos(1)', r: '+anos(1)', d: 'Soma (ou -anos(1) subtrai) anos na data.', ex: '"06/12/2026" | +anos(1) -> "06/12/2027"' },
                        { v: '+horas(2)', r: '+horas(2)', d: 'Soma (ou -horas(2) subtrai) horas em HH:MM ou DD/MM/AAAA HH:MM.', ex: '"09:30" | +horas(2) -> "11:30"' },
                        { v: '+minutos(30)', r: '+minutos(30)', d: 'Soma (ou -minutos(15) subtrai) minutos em horário ou data/hora.', ex: '"09:30" | +minutos(45) -> "10:15"' },
                        { v: 'dias_ate("hoje")', r: 'dias_ate', d: 'Calcula dias entre a data do campo e outra data/hoje/$Var (retorna número).', ex: '"01/12/2026" | dias_ate("06/12/2026") -> 5' },
                        { v: 'horas_ate("agora")', r: 'horas_ate', d: 'Calcula diferença em horas até outra data/hora ou variável.', ex: '"08:00" | horas_ate("10:30") -> 2.5' },
                        { v: 'minutos_ate("agora")', r: 'minutos_ate', d: 'Calcula diferença em minutos entre dois horários ou datas/horas.', ex: '"08:00" | minutos_ate("09:30") -> 90' },
                        { v: 'dia', r: 'dia', d: 'Extrai o dia do mês como número (1..31); também existem mes, ano e dia_semana.', ex: '"06/12/2026" | mes -> 12' }
,
                        { v: '+dias_uteis(5)', r: '+dias_uteis(5)', d: 'Soma (ou -dias_uteis(5) subtrai) dias úteis ignorando sábados e domingos.', ex: '"11/12/2026" | +dias_uteis(2) -> "15/12/2026"' },
                        { v: 'dias_uteis_ate($_Fim)', r: 'dias_uteis_ate', d: 'Conta dias úteis entre a data atual e a data destino.', ex: '"11/12/2026" | dias_uteis_ate("15/12/2026") -> 2' }
                    ]
                },
                {
                    grupo: '5. Listas / Coleções (Arrays)', cor: '#fb923c', estruturado: true,
                    itens: [
                        { v: 'item(0)', r: 'item(0)', d: 'Acessa o item no índice N (base 0; aceita negativos ou last).', ex: '["A","B","C"] | item(1) -> "B"' },
                        { v: 'primeiro', r: 'primeiro', d: 'Retorna o primeiro elemento da lista.', ex: '["A","B"] | primeiro -> "A"' },
                        { v: 'ultimo', r: 'ultimo', d: 'Retorna o último elemento da lista.', ex: '["A","B"] | ultimo -> "B"' },
                        { v: 'fatia(1, 3)', r: 'fatia(1,3)', d: 'Recorta sublista do índice inicial até o final (exclusivo).', ex: '["A","B","C","D"] | fatia(1, 3) -> ["B","C"]' },
                        { v: 'juntar(", ")', r: 'juntar(", ")', d: 'Une os itens da lista em um único texto com separador.', ex: '["CIV","JEF"] | juntar(" | ") -> "CIV | JEF"' },
                        { v: 'unicos', r: 'unicos', d: 'Remove itens duplicados mantendo a ordem original.', ex: '["A","B","A"] | unicos -> ["A","B"]' },
                        { v: 'ordenar', r: 'ordenar', d: 'Ordena a lista em ordem crescente (numérica ou alfabética PT-BR).', ex: '["C","A","B"] | ordenar -> ["A","B","C"]' },
                        { v: 'inverter', r: 'inverter', d: 'Inverte a ordem dos elementos da lista (ou caracteres de texto).', ex: '["A","B","C"] | inverter -> ["C","B","A"]' },
                        { v: 'filtrar("JEF")', r: 'filtrar(...)', d: 'Mantém apenas itens que contêm o termo informado.', ex: '["1ª CIV","2ª JEF"] | filtrar("JEF") -> ["2ª JEF"]' },
                        { v: 'contar', r: 'contar', d: 'Retorna a quantidade total de itens na lista.', ex: '["A","B","C"] | contar -> 3' },
                        { v: 'contem_item("JEF")', r: 'contem_item', d: 'Retorna true se algum item da lista corresponder ao termo.', ex: '["CIV","JEF"] | contem_item("JEF") -> true' },
                        { v: 'indice("JEF")', r: 'indice', d: 'Retorna a posição (base 0) do item encontrado ou -1.', ex: '["CIV","JEF"] | indice("JEF") -> 1' }
                    ]
                },
                {
                    grupo: '6. Objetos / JSON (Dicionários)', cor: '#2dd4bf', estruturado: true,
                    itens: [
                        { v: 'prop("chave")', r: 'prop("chave")', d: 'Lê propriedade de um objeto/JSON (suporta caminho pontuado "a.b").', ex: '{"vara":"1ª CIV"} | prop("vara") -> "1ª CIV"' },
                        { v: 'definir("chave", "valor")', r: 'definir', d: 'Define ou atualiza uma chave no objeto JSON e retorna o objeto.', ex: '{} | definir("ok", true) -> {"ok":true}' },
                        { v: 'remover_prop("chave")', r: 'remover_prop', d: 'Remove a chave informada do objeto JSON.', ex: '{"a":1,"b":2} | remover_prop("b") -> {"a":1}' },
                        { v: 'chaves', r: 'chaves', d: 'Retorna a lista com os nomes das chaves do objeto.', ex: '{"a":1,"b":2} | chaves -> ["a","b"]' },
                        { v: 'valores', r: 'valores', d: 'Retorna a lista com todos os valores do objeto.', ex: '{"a":1,"b":2} | valores -> [1,2]' },
                        { v: 'para_json', r: 'para_json', d: 'Serializa objeto/lista/valor para texto JSON.', ex: '{"a":1} | para_json -> "{\"a\":1}"' },
                        { v: 'de_json', r: 'de_json', d: 'Converte texto JSON em objeto ou lista estruturada.', ex: '"{\"ok\":true}" | de_json | prop("ok") -> true' },
                        { v: 'mesclar($_OutroObj)', r: 'mesclar($_Obj)', d: 'Mescla chaves de outro objeto/variável JSON sobre o objeto atual.', ex: '{"a":1} | mesclar($_Extra) -> {"a":1,...}' }
                    ]
                },
                {
                    grupo: '7. DOM / Página Web (Automação)', cor: '#f472b6', estruturado: true,
                    itens: [
                        { v: 'texto_interno', r: 'texto_interno', d: 'Extrai o texto visível (innerText) do elemento DOM atual.', ex: '@_Cabecalho | texto_interno -> "1ª Vara Cível"' },
                        { v: 'html', r: 'html', d: 'Extrai o conteúdo innerHTML do elemento DOM atual.', ex: '@_Painel | html -> "<span>...</span>"' },
                        { v: 'valor_input', r: 'valor_input', d: 'Lê o atributo .value de inputs, selects ou textareas.', ex: '@_CampoData | valor_input -> "13/12/2026"' },
                        { v: 'atributo("href")', r: 'atributo("href")', d: 'Lê qualquer atributo HTML do elemento (href, title, id, class).', ex: '@_LinkAutos | atributo("href") -> "/pje/..."' },
                        { v: 'data_attr("id")', r: 'data_attr("id")', d: 'Lê atributo data-* (ex: data_attr("id") lê data-id).', ex: '@_Linha | data_attr("id") -> "4002"' },
                        { v: 'visivel', r: 'visivel', d: 'Retorna true se o elemento estiver visível no layout.', ex: '@_Modal | visivel -> true' },
                        { v: 'habilitado', r: 'habilitado', d: 'Retorna true se o elemento não estiver disabled / aria-disabled.', ex: '@_BtnEnviar | habilitado -> true' },
                        { v: 'existe', r: 'existe', d: 'Retorna true se o elemento existir conectado no DOM.', ex: '@_Aviso | existe -> false' },
                        { v: 'pai', r: 'pai', d: 'Navega para o elemento pai (parentElement) na cadeia do pipe.', ex: '@_Span | pai | atributo("class")' },
                        { v: 'filho(0)', r: 'filho(0)', d: 'Navega para o N-ésimo elemento filho (base 0 ou negativo).', ex: '@_Linha | filho(0) | texto_interno' },
                        { v: 'proximo', r: 'proximo', d: 'Navega para o próximo elemento irmão (nextElementSibling).', ex: '@_Rotulo | proximo | valor_input' }
                    ]
                },
                {
                    grupo: '8. Utilitários / Conversão e Fallback', cor: '#a78bfa', estruturado: true,
                    itens: [
                        { v: 'padrao("Não informado")', r: 'padrao("...")', d: 'Retorna o valor padrão caso a entrada seja nula ou vazia.', ex: '"" | padrao("Não informado") -> "Não informado"' },
                        { v: 'coalescer($_Var1, $_Var2)', r: 'coalescer(...)', d: 'Retorna o primeiro valor não vazio entre o atual e as variáveis (alias: coelescer).', ex: '"" | coalescer($_Alt, "OK") -> "OK"' },
                        { v: 'tipo', r: 'tipo', d: 'Retorna o tipo atual no pipe ("texto", "numero", "booleano", "lista", "objeto", "nulo").', ex: '123 | tipo -> "numero"' },
                        { v: 'url_encode', r: 'url_encode', d: 'Codifica texto para uso seguro em parâmetros de URL.', ex: '"1ª Vara" | url_encode -> "1%C2%AA%20Vara"' },
                        { v: 'url_decode', r: 'url_decode', d: 'Decodifica texto codificado em URL (%XX).', ex: '"1%C2%AA%20Vara" | url_decode -> "1ª Vara"' },
                        { v: 'base64_encode', r: 'base64_encode', d: 'Codifica texto UTF-8 em Base64.', ex: '"JEF" | base64_encode -> "SkVG"' },
                        { v: 'base64_decode', r: 'base64_decode', d: 'Decodifica texto Base64 para UTF-8.', ex: '"SkVG" | base64_decode -> "JEF"' },
                        { v: 'hash_md5', r: 'hash_md5', d: 'Calcula hash MD5 hexadecimal (32 chars) determinístico.', ex: '"JEF" | hash_md5 -> "a4b..."' },
                        { v: 'log', r: 'log', d: 'Registra o valor atual no log/console sem alterar o fluxo do pipe.', ex: 'trim | log | upper' }
                    ]
                }
            ];
        }

        _validarAcoesStringVinculo(acoesStr = '', regexOpc = '') {
            const cadeia = String(acoesStr || '').trim();
            const desaspar = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
            const simples = new Set([
                'trim', 'ltrim', 'trimstart', 'rtrim', 'trimend', 'compactar', 'squish',
                'upper', 'maiusculas', 'lower', 'minusculas', 'capitalizar', 'titulo', 'title',
                'sem_acentos', 'normalizar', 'inverter', 'reverse', 'tamanho', 'length', 'len',
                'cnj', 'processo', 'numeros', 'digits', 'letras', 'alpha', 'alfanum', 'alnum',
                'vazio', 'isblank', 'empty', 'nao_vazio', 'notblank', 'not_empty', 'eh_numero', 'isnumber', 'eh_data', 'isdate', 'not', '!',
                'numero', 'tonumber', 'modulo', 'abs', 'inverter_sinal', 'neg', 'inc', '++', 'dec', '--', 'inteiro', 'trunc', 'int', 'floor', 'piso', 'ceil', 'teto', 'arredondar', 'round',
                'hoje', 'today', 'agora', 'now', 'data_br', 'hora_br', 'hora_seg', 'data_hora_br', 'dia', 'mes', 'ano', 'dia_semana', 'timestamp',
                'cpf', 'cnpj', 'primeiro', 'first', 'ultimo', 'último', 'last', 'unicos', 'únicos', 'unique', 'ordenar', 'sort', 'contar', 'count',
                'chaves', 'keys', 'valores', 'values', 'para_json', 'to_json', 'de_json', 'from_json',
                'texto_interno', 'inner_text', 'html', 'inner_html', 'valor_input', 'input_value', 'visivel', 'visível', 'is_visible', 'habilitado', 'enabled', 'existe', 'exists', 'pai', 'parent', 'proximo', 'próximo', 'next',
                'tipo', 'typeof', 'url_encode', 'url_decode', 'base64_encode', 'base64_decode', 'hash_md5', 'md5', 'log'
            ]);
            const padroes = [
                /^(?:palavra|word)\(\s*(-?\d+|last|ultima|última|(?:\$\{[^}]+\}|\$[A-Za-z_][A-Za-z0-9_-]*|this\.[A-Za-z_][A-Za-z0-9_-]*|[A-Za-z_][A-Za-z0-9_-]*))\s*\)$/i,
                /^(?:inicio|início|left|esquerda|fim|right|direita|repetir|repeat)\(\s*(\d+)\s*\)$/i,
                /^(?:meio|mid|substr)\(\s*(\d+)\s*(?:,\s*(\d+)\s*)?\)$/i,
                /^(?:apensar|append|concat|sufixo|prefixo|prepend)\(\s*(.*?)\s*\)$/i,
                /^(?:remover|remove|depois_ultimo|depois_último|after_last|antes_ultimo|antes_último|before_last|depois|after|antes|before)\(\s*(.+?)\s*\)$/i,
                /^(?:pad_inicio|padstart|pad_fim|padend)\(\s*(\d+)\s*(?:,\s*(.*?)\s*)?\)$/i,
                /^(?:palavras|words)\(\s*(\d+)\s*,\s*(\d+|last)\s*\)$/i,
                /^entre\(\s*(.+?)\s*,\s*(.+?)\s*\)$/i,
                /^(?:parte|split)\(\s*(.+?)\s*,\s*(\d+|last)\s*\)$/i,
                /^(?:sub|replace)\(\s*(.+?)\s*,\s*(.*?)\s*\)$/i,
                /^slice\(\s*(-?\d+)\s*(?:,\s*(-?\d+)\s*)?\)$/i,
                /^(?:and|or|contem|contains|nao_contem|not_contains|comeca_com|startswith|termina_com|endswith)\(\s*(.+)\s*\)$/i,
                /^(?:entre_num|between)\(\s*(.+?)\s*[;,]\s*(.+)\s*\)$/i,
                /^(?:===|!==|==|!=|<>|>=|<=|=|>|<)\s*(.+)$/,
                /^(?:eq|ne|gt|lt|ge|le)(?:\(\s*(.+)\s*\)|\s+(.+))$/i,
                /^(?:arredondar|round)\(\s*(\d+)?\s*\)$/i,
                /^[+\-*/%]\s*(.+)$/,
                /^(?:somar|add|inc|subtrair|sub_num|dec|multiplicar|mul|dividir|div|resto|mod|min|max)\(\s*(.+)\s*\)$/i,
                /^[+-]?(?:somar_)?(?:dias|days|meses|months|anos|years|horas|hours|minutos|minutes|segundos|seconds)\(\s*(.+)\s*\)$/i,
                /^(?:dias_ate|diff_dias|horas_ate|diff_horas|minutos_ate|diff_minutos|dias_uteis_ate|dias_úteis_ate|diff_dias_uteis)\(\s*(.+)\s*\)$/i,
                /^[+-]?(?:somar_)?(?:dias_uteis|dias_úteis|business_days)\(\s*(.+)\s*\)$/i,
                /^item\(\s*(-?\d+|last|ultima|última)\s*\)$/i,
                /^(?:fatia|slice_lista)\(\s*(-?\d+)\s*(?:,\s*(-?\d+)\s*)?\)$/i,
                /^(?:juntar|join|padrao|padrão|default|log)\(\s*(.*?)\s*\)$/i,
                /^(?:filtrar|filter|contem_item|contém_item|has_item|indice|índice|index_of|prop|get_prop|remover_prop|del_prop|mesclar|merge|atributo|attr|data_attr|coalescer|coelescer|coalesce)\(\s*(.+)\s*\)$/i,
                /^(?:definir|set_prop)\(\s*(.+?)\s*,\s*(.+)\s*\)$/i,
                /^(?:filho|child)\(\s*(-?\d+)\s*\)$/i
            ];
            if (cadeia) {
                const passos = cadeia.split('|').map((s) => s.trim()).filter(Boolean);
                for (let i = 0; i < passos.length; i++) {
                    const p = passos[i];
                    if (simples.has(p.toLowerCase()) || simples.has(p)) continue;
                    const mRx = p.match(/^regex\(\s*(.+)\s*\)$/i);
                    if (mRx) {
                        try { new RegExp(desaspar(mRx[1]), 'i'); } catch (eRx) {
                            return 'Regex inválida em "' + p + '": ' + String(eRx && eRx.message ? eRx.message : eRx);
                        }
                        continue;
                    }
                    if (padroes.some((rx) => rx.test(p))) continue;
                    const PipeEngVal = (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || null;
                    if (PipeEngVal && typeof PipeEngVal.ehOperacaoSuportada === 'function' && PipeEngVal.ehOperacaoSuportada(p)) continue;
                    return 'Operação desconhecida: "' + p + '"';
                }
            }
            const rxStr = String(regexOpc || '').trim();
            if (rxStr) {
                try { new RegExp(rxStr, 'i'); } catch (eRxO) {
                    return 'Regex inválida: ' + String(eRxO && eRxO.message ? eRxO.message : eRxO);
                }
            }
            return null;
        }

        _wsVariaveisEMatrizes(area, ctx) {
            const pac = this._obterPacoteVariaveisContexto(ctx), objsCtx = this.obterObjetosContexto(ctx);
            const vivas = (this.variaveisVivasGuia && this.variaveisVivasGuia.valores) || null;
            const abaAt = this.abaVariaveisAtiva || 'todas', q = this.buscaLista.trim().toLowerCase();
            const barra = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '8px', padding: '7px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '6px' });
            const abasEsq = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
            const totalLocaisCtx = this.obterComandosContexto(ctx).reduce((acc, c) => acc + (Array.isArray(c && c.variaveisLocais) ? c.variaveisLocais.length : 0), 0);
            const totalConstsCtx = (ctx && ctx.constantesContexto && typeof ctx.constantesContexto === 'object') ? Object.keys(ctx.constantesContexto).length : 0;
            [{ id: 'todas', rot: '📋 Todas' }, { id: 'constantes', rot: '💎 Constantes (' + totalConstsCtx + ')' }, { id: 'vinculos', rot: '🎯 Vínculos DOM/Eventos (' + pac.vinculosDom.length + ')' }, { id: 'locais', rot: '🔒 Variáveis Locais (' + totalLocaisCtx + ')' }, { id: 'escalares', rot: '📌 Variáveis Contexto (' + Object.keys(pac.escalares).length + ')' }, { id: 'matrizes', rot: '📊 Matrizes 2D (' + Object.keys(pac.matrizes).length + ')' }, { id: 'semaforos', rot: '🚦 Semáforos & Globais' }].forEach((ab) => {
                abasEsq.appendChild(this._btnIde(ab.rot, abaAt === ab.id ? '#2563eb' : '#0f172a', '#f8fafc', () => { this.abaVariaveisAtiva = ab.id; this.renderizar(); }));
            });
            barra.appendChild(abasEsq);
            const acoesDir = dom('div', { display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' });
            const inpF = dom('input', { padding: '3.5px 7px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11px', minWidth: '155px' });
            inpF.placeholder = 'Filtrar...'; inpF.value = this.buscaLista; inpF.dataset.ideFocusId = 'busca-vars-gen';
            inpF.addEventListener('input', () => { this.buscaLista = inpF.value; this.renderizar(); });
            const totalVarsVis = totalConstsCtx + pac.vinculosDom.length + totalLocaisCtx + Object.keys(pac.escalares).length;
            if (totalVarsVis >= 8 || String(this.buscaLista || '').trim().length > 0) acoesDir.appendChild(inpF);
            // Botões de ação (+) e Verificar na Guia movidos para dentro de cada respectiva seção.
            barra.appendChild(acoesDir); area.appendChild(barra);
            /* ADR-064 / ARQ-99: Banner ao vivo de Duplicação de Variáveis e Ambiguidade de Hífen (`variavel-com-menos` vs `a - b`) */
            const audVarsCtx = (typeof this.obterAuditoriaParserContexto === 'function') ? this.obterAuditoriaParserContexto(ctx, false) : null;
            const diagVarsLista = [];
            if (audVarsCtx) {
                [...(audVarsCtx.erros || []), ...(audVarsCtx.avisos || [])].forEach((itV) => {
                    if (itV && (itV.fase === 'variavel' || itV.alvoTipo === 'variavel' || /^VAR_|^AMB_/.test(String(itV.codigo || '')))) {
                        diagVarsLista.push(itV);
                    }
                });
            }
            if (diagVarsLista.length > 0) {
                const temErroV = diagVarsLista.some((x) => x.severidade === 'erro');
                const bxVarDiag = dom('div', {
                    marginBottom: '8px', padding: '7px 10px', borderRadius: '6px',
                    background: temErroV ? '#450a0a' : '#422006',
                    border: '1px solid ' + (temErroV ? '#ef4444' : '#f59e0b'),
                    color: temErroV ? '#fecaca' : '#fde68a',
                    display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '11px'
                });
                bxVarDiag.appendChild(dom('strong', null,
                    temErroV
                        ? `⛔ Auditoria de Variáveis: ${diagVarsLista.length} alerta(s) de duplicação ou ambiguidade de hífen/subtração`
                        : `⚠ Auditoria de Variáveis: ${diagVarsLista.length} aviso(s) de nome com hífen ou sombreamento`
                ));
                diagVarsLista.slice(0, 8).forEach((dV) => {
                    bxVarDiag.appendChild(dom('div', { fontFamily: 'Consolas, monospace', fontSize: '10.5px' },
                        `${dV.severidade === 'erro' ? '⛔' : '⚠'} [${dV.codigo || 'VAR'}] ${dV.alvoNome ? dV.alvoNome + '(): ' : ''}${dV.mensagem || ''}`
                    ));
                });
                area.appendChild(bxVarDiag);
            }
            if (this.variaveisVivasGuia) area.appendChild(dom('div', { marginBottom: '8px', padding: '4px 8px', background: '#042f2e', border: '1px solid #0d9488', borderRadius: '4px', fontSize: '11px', color: '#99f6e4', fontFamily: 'Consolas, monospace' }, '🟢 Guia ativa: "' + (this.variaveisVivasGuia.titulo || '-') + '" (' + (this.variaveisVivasGuia.url || '').slice(0, 75) + ')'));
            if (abaAt === 'todas' || abaAt === 'constantes') this._renderSecaoConstantes(area, ctx, q);
            if (abaAt === 'todas' || abaAt === 'vinculos') this._renderSecaoVinculosDom(area, ctx, pac, objsCtx, vivas, q);
            if (abaAt === 'todas' || abaAt === 'locais') this._renderSecaoLocais(area, ctx, q);
            if (abaAt === 'todas' || abaAt === 'escalares') this._renderSecaoEscalares(area, ctx, pac, vivas, q);
            if (abaAt === 'todas' || abaAt === 'matrizes') this._renderSecaoMatrizes(area, ctx, pac, q);
            if (abaAt === 'todas' || abaAt === 'semaforos') this._renderSecaoSemaforos(area, ctx);
            return area;
        }
        _renderSecaoVinculosDom(area, ctx, pac, objsCtx, vivas, q) {
            const secV = dom('div', { marginBottom: '12px' });
            const cabV = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '6px', padding: '5px 8px', background: '#0f172a', borderRadius: '6px', borderLeft: '3px solid #22d3ee' });
            const esqCabV = dom('div', { display: 'flex', alignItems: 'center', gap: '8px' });
            esqCabV.appendChild(dom('strong', { color: '#22d3ee', fontSize: '12px' }, '🎯 Vínculos Objeto / Atributo / Função / Evento (' + pac.vinculosDom.length + ')'));
/* Botão Online unificado no cabeçalho superior do Studio (ADR-017) */
            cabV.appendChild(esqCabV);
            const acsCabV = dom('div', { display: 'flex', gap: '5px', alignItems: 'center' });

            acsCabV.appendChild(this._btnIde('+ Vínculo DOM', '#0e7490', '#ffffff', () => {
                const obj0 = Object.keys(objsCtx)[0] || '';
                const def0 = obj0 ? objsCtx[obj0] : null;
                const jan0 = def0 ? this._obterNomeJanelaSubtela(ctx, def0.subtelaId) : '';
                const varSug0 = obj0 ? this._sugerirNomeComPai('Var_', '', obj0, jan0) : 'NovoVinculo';
                this.rascunhoNovoVinculoDom = { variavel: varSug0, objeto: obj0, indice: '1', propriedade: 'Text', eventos: 'auto', aoMudarRotina: '', transformacoes: '', regex: '' };
                this.renderizar();
            }));
            cabV.appendChild(acsCabV);
            secV.appendChild(cabV);
            if (this.rascunhoNovoVinculoDom) {
                const rv = this.rascunhoNovoVinculoDom;
                const boxFv = dom('div', { padding: '8px 28px 8px 8px', marginBottom: '6px', background: '#0f172a', border: '1px solid #22d3ee', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
                this._anexarBotaoFecharCanto(boxFv, () => { this.rascunhoNovoVinculoDom = null; this.renderizar(); }, 'Fechar');
                const fv = dom('div', { display: 'grid', gridTemplateColumns: '0.9fr 1.4fr 0.65fr 0.9fr 0.9fr 0.9fr auto', gap: '5px', alignItems: 'end' });
                const iVn = this._inputIde('Variável (ex: NPROC)', rv.variavel);
                const iOb = this._inputIde('Objeto ID ou Seletor (<a class="x *">)', rv.objeto);
                iOb.input.setAttribute('list', 'dlObjsStudioCtx');
                const dl = document.createElement('datalist'); dl.id = 'dlObjsStudioCtx';
                ['__page__'].concat(Object.keys(objsCtx).sort()).forEach((idO) => { const op = document.createElement('option'); op.value = idO; dl.appendChild(op); });
                iOb.wrap.appendChild(dl);
                const wrapObCap = dom('div', { display: 'flex', gap: '3px', alignItems: 'end' });
                iOb.wrap.style.flex = '1'; wrapObCap.appendChild(iOb.wrap);
                wrapObCap.appendChild(this._btnIde('🎯', '#059669', '#fff', () => this._capturarObjetoDaGuiaRapido(ctx, '', (idCap) => { rv.objeto = idCap; this.renderizar(); })));
                const iIx = this._inputIde('Item (1, 2, last)', rv.indice || '');
                const sPr = this._inputIde('Propriedade do Objeto (Text, checked, disabled, attr...)', rv.propriedade || 'Text');
                sPr.input.setAttribute('list', 'dlPropsDomStudio');
                const dlProps = document.createElement('datalist'); dlProps.id = 'dlPropsDomStudio';
                ['Text', 'Own Text', 'value', 'checked', 'disabled', 'selected', 'readOnly', 'number', 'exists', 'hasnumber', 'count', 'pagetitle', 'title', 'href', 'src', 'class', 'id', 'aria-label'].forEach((pr) => {
                    const op = document.createElement('option'); op.value = pr; dlProps.appendChild(op);
                });
                sPr.wrap.appendChild(dlProps);
                const sEv = this._selectIde('Eventos', [{ valor: 'auto', rotulo: 'Auto (Carga/DOM/Clique)' }, { valor: 'click', rotulo: 'Ao Clicar (click)' }, { valor: 'change,input', rotulo: 'Ao Alterar (change)' }, { valor: 'load', rotulo: 'Ao Carregar Frame' }], rv.eventos || 'auto');
                const iRt = this._inputIde('Rotina ao Mudar (opc.)', rv.aoMudarRotina || '');

                const catalogoOps = this._obterCatalogoOperacoesVinculo();
                const fv2 = dom('div', { display: 'grid', gridTemplateColumns: '1.7fr 0.85fr 0.95fr', gap: '6px', alignItems: 'end' });
                const iTr = this._inputIde('Operações encadeadas (pipe |: 1..4 Primitivos · 5.Listas · 6.JSON · 7.DOM · 8.Util; aceita $_Var)', rv.transformacoes || '');
                iTr.wrap.style.position = 'relative';
                iTr.input.autocomplete = 'off';
                const iRx = this._inputIde('Regex / Máscara final (opc.)', rv.regex || '');
                const sAoFalhar = this._selectIde('Se objeto inexistente / erro', [
                    { valor: 'zerar', rotulo: '🧹 Zerar valor (null / "" / 0)' },
                    { valor: 'manter_anterior', rotulo: '🔒 Manter valor anterior' }
                ], rv.aoFalhar === 'manter_anterior' ? 'manter_anterior' : 'zerar');
                fv2.appendChild(iTr.wrap); fv2.appendChild(iRx.wrap); fv2.appendChild(sAoFalhar.wrap);

                const miniHelpBar = dom('div', {
                    padding: '4px 8px',
                    borderRadius: '4px',
                    background: 'var(--st-bg-deep, #020617)',
                    border: '1px solid var(--st-border, #334155)',
                    fontSize: '10.5px',
                    color: 'var(--st-fg-muted, #94a3b8)',
                    fontFamily: 'Consolas, monospace',
                    minHeight: '22px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexWrap: 'wrap'
                }, '💡 Passe o mouse sobre qualquer operação (no menu ou nos grupos abaixo) para ver detalhes e exemplos com valores e variáveis ($Var).');

                const exibirMiniHelp = (grpNome, grpCor, it) => {
                    while (miniHelpBar.firstChild) miniHelpBar.removeChild(miniHelpBar.firstChild);
                    miniHelpBar.appendChild(dom('strong', { color: grpCor }, '[' + grpNome + '] ' + it.v));
                    miniHelpBar.appendChild(dom('span', { color: 'var(--st-fg, #e2e8f0)', fontFamily: 'system-ui, sans-serif' }, '- ' + it.d));
                    miniHelpBar.appendChild(dom('span', { color: '#fde68a' }, 'Ex.: ' + it.ex));
                };

                const addAcao = (cmdStr, substituirUltimo = false) => {
                    const bruto = iTr.input.value;
                    if (substituirUltimo && bruto.includes('|')) {
                        const base = bruto.slice(0, bruto.lastIndexOf('|')).trim();
                        iTr.input.value = base ? (base + ' | ' + cmdStr) : cmdStr;
                    } else if (substituirUltimo) {
                        iTr.input.value = cmdStr;
                    } else {
                        const at = bruto.trim();
                        iTr.input.value = at ? (at + ' | ' + cmdStr) : cmdStr;
                    }
                    rv.transformacoes = iTr.input.value;
                };

                /* ADR-115 / UX-101: IntelliSense Orientado a Esquema (592 funções, Tab-Stops, Type-Narrowing, Signature Help em pt_BR e Validação Estrita) */
                const IntClsTr = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                const varsDisponiveisVinculo = () => {
                    const outV = [];
                    try {
                        const pacV = this._obterPacoteVariaveisContexto(ctx);
                        Object.keys((pacV && pacV.escalares) || {}).forEach((k) => outV.push('$_' + String(k).replace(/^\$_?/, '')));
                        ((pacV && pacV.vinculosDom) || []).forEach((b) => { if (b && b.variavel) outV.push('$_' + String(b.variavel).replace(/^\$_?/, '')); });
                        Object.keys((ctx && ctx.constantesContexto) || {}).forEach((k) => outV.push('&_' + String(k).replace(/^&_?/, '')));
                    } catch (_) { }
                    return Array.from(new Set(outV)).sort();
                };
                const ctrlIntTr = (IntClsTr && typeof IntClsTr.anexar === 'function')
                    ? IntClsTr.anexar(iTr.input, {
                        container: iTr.wrap,
                        helpBar: miniHelpBar,
                        tipoInicial: 'string',
                        obterIdioma: () => this.idiomaCodigoAutomate || 'pt_BR',
                        obterVariaveis: varsDisponiveisVinculo,
                        aoAlterar: (nv) => { rv.transformacoes = nv; }
                    })
                    : null;
                if (!ctrlIntTr) {
                    iTr.input.addEventListener('input', () => { rv.transformacoes = iTr.input.value; });
                }

                /* ADR-113 / UX-99: 4 Primitivos sempre na linha principal + switch inteligente para Tipos Estruturados & Utilitários (5. Listas, 6. JSON, 7. DOM, 8. Util) */
                const presetsBar = dom('div', { display: 'flex', flexDirection: 'column', gap: '3px' });
                const renderLinhaCat = (grp) => {
                    const lnGrp = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '3px', alignItems: 'center' });
                    lnGrp.appendChild(dom('span', { fontSize: '10px', fontWeight: '700', color: grp.cor, minWidth: '120px' }, grp.grupo.split(' (')[0] + ':'));
                    grp.itens.forEach((it) => {
                        const tipCompleto = `${it.v} [${grp.grupo}]\n${it.d}\nExemplo: ${it.ex}`;
                        const btnChip = this._microBtn(it.r, tipCompleto, false, () => addAcao(it.v, false), grp.cor);
                        btnChip.addEventListener('mouseenter', () => exibirMiniHelp(grp.grupo, grp.cor, it));
                        lnGrp.appendChild(btnChip);
                    });
                    return lnGrp;
                };
                const catsPrim = catalogoOps.filter((g) => !g.estruturado);
                const catsEstr = catalogoOps.filter((g) => g.estruturado);
                catsPrim.forEach((grp) => presetsBar.appendChild(renderLinhaCat(grp)));
                if (catsEstr.length > 0) {
                    const boxEstr = dom('div', {
                        display: this._pipesEstruturadosAberto ? 'flex' : 'none',
                        flexDirection: 'column', gap: '3px',
                        paddingTop: '4px', marginTop: '2px', borderTop: '1px dashed #334155'
                    });
                    catsEstr.forEach((grp) => boxEstr.appendChild(renderLinhaCat(grp)));
                    const linTogEstr = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' });
                    const btnTogEstr = this._microBtn(
                        this._pipesEstruturadosAberto ? '▾ Ocultar Estruturados & Utilitários (5..8)' : '▸ Estruturados & Utilitários (5. Listas · 6. JSON · 7. DOM · 8. Util)',
                        'Alternar exibição das categorias avançadas de pipe (também acessíveis digitando no campo acima)',
                        false,
                        () => {
                            this._pipesEstruturadosAberto = !Boolean(this._pipesEstruturadosAberto);
                            boxEstr.style.display = this._pipesEstruturadosAberto ? 'flex' : 'none';
                            btnTogEstr.textContent = this._pipesEstruturadosAberto ? '▾ Ocultar Estruturados & Utilitários (5..8)' : '▸ Estruturados & Utilitários (5. Listas · 6. JSON · 7. DOM · 8. Util)';
                        },
                        '#fb923c'
                    );
                    linTogEstr.appendChild(btnTogEstr);
                    /* ADR-114 / UX-100: Switch rápido bilíngue pt_BR <-> en_US (Help e tooltips permanecem sempre em pt_BR) */
                    const btnLangPipe = this._microBtn(
                        this.idiomaCodigoAutomate === 'en_US' ? '🇺🇸 en_US ⇄ pt_BR' : '🇧🇷 pt_BR ⇄ en_US',
                        'Alternar exibição dos comandos/pipes entre pt_BR e en_US (toda a ajuda e dicas permanecem em pt_BR)',
                        false,
                        () => {
                            const novoIdioma = this.idiomaCodigoAutomate === 'en_US' ? 'pt_BR' : 'en_US';
                            this.idiomaCodigoAutomate = novoIdioma;
                            const PipeEngTr = (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || null;
                            if (PipeEngTr && typeof PipeEngTr.traduzirPipe === 'function' && iTr.input.value.trim()) {
                                iTr.input.value = PipeEngTr.traduzirPipe(iTr.input.value, novoIdioma);
                                rv.transformacoes = iTr.input.value;
                            }
                            this.renderizar();
                        },
                        '#38bdf8'
                    );
                    const btnWizPipe = this._microBtn(
                        '🪄 Wizard (90 Cats)',
                        'Abrir Wizard visual dinâmico de fórmulas com parâmetros tipados (90 categorias / 592 funções, ajuda sempre em pt_BR)',
                        false,
                        () => { if (ctrlIntTr && typeof ctrlIntTr.abrirWizard === 'function') ctrlIntTr.abrirWizard(); },
                        '#a78bfa'
                    );
                    linTogEstr.appendChild(btnLangPipe);
                    linTogEstr.appendChild(btnWizPipe);
                    presetsBar.appendChild(linTogEstr);
                    presetsBar.appendChild(boxEstr);
                }
                presetsBar.appendChild(miniHelpBar);

                const salvarVinculo = async (continuarMesmoObj = false) => {
                    const nm = this._aplicarPrefixoUid(iVn.input.value.trim().replace(/^this\./, ''), 'Var_');
                    const propEsc = sPr.input.value.trim() || 'Text';
                    const obAlvo = propEsc.toLowerCase() === 'pagetitle' ? '__page__' : iOb.input.value.trim();
                    if (!nm || !obAlvo) return;
                    const slot = this._garantirSlotVariaveisUsuario(ctx.id);
                    const idxItem = iIx.input.value.trim();
                    const evSel = sEv.select.value;
                    const rotMudar = iRt.input.value.trim();
                    const transfStr = iTr.input.value.trim();
                    const rxStr = iRx.input.value.trim();
                    const IntVincS = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                    if (IntVincS && typeof IntVincS.auditarVinculo === 'function') {
                        const rVinc = IntVincS.auditarVinculo({ variavel: nm, transformacoes: transfStr, regex: rxStr, indice: idxItem });
                        if (!rVinc.ok) {
                            this.notificarCentral('erro', `Vínculo "$_${nm}" bloqueado pelo Contrato: ${rVinc.erros[0].mensagem}`, { origem: 'salvar_vinculo', codigo: 'CONTRATO_VINCULO' }); return;
                        }
                    }
                    const aoFalhSel = sAoFalhar.select.value;
                    const origEd = rv && rv._origemEdicao ? rv._origemEdicao : null;
                    const apenasRenomeou = Boolean(
                        origEd &&
                        origEd.variavel &&
                        origEd.variavel !== nm &&
                        String(origEd.objeto || '') === obAlvo &&
                        String(origEd.indice || '') === idxItem &&
                        String(origEd.propriedade || 'Text') === propEsc &&
                        String(origEd.eventos || 'auto') === evSel &&
                        String(origEd.aoMudarRotina || '') === rotMudar &&
                        String(origEd.transformacoes || '') === transfStr &&
                        String(origEd.regex || '') === rxStr &&
                        String(origEd.aoFalhar || 'zerar') === aoFalhSel
                    );
                    const lista = pac.vinculosDom.filter((x) => x.variavel !== nm && (!apenasRenomeou || x.variavel !== origEd.variavel));
                    if (apenasRenomeou) this._propagarRenomeacaoNoContexto(ctx, 'variavel', origEd.variavel, nm);
                    lista.push({
                        variavel: nm,
                        objeto: obAlvo,
                        indice: idxItem,
                        propriedade: propEsc,
                        eventos: evSel,
                        aoMudarRotina: rotMudar,
                        transformacoes: transfStr,
                        regex: rxStr,
                        aoFalhar: aoFalhSel
                    });
                    slot.vinculosDom = lista;
                    if (continuarMesmoObj) {
                        const qtdObj = lista.filter((x) => x && x.objeto === obAlvo).length;
                        const defAlvo = objsCtx[obAlvo] || null;
                        const janAlvo = defAlvo ? this._obterNomeJanelaSubtela(ctx, defAlvo.subtelaId) : '';
                        const baseSug = this._sugerirNomeComPai('Var_', '', obAlvo === '__page__' ? 'Pagina' : obAlvo, janAlvo);
                        this.rascunhoNovoVinculoDom = {
                            variavel: baseSug + '_' + (qtdObj + 1),
                            objeto: obAlvo,
                            indice: idxItem,
                            propriedade: 'Text',
                            eventos: evSel,
                            aoMudarRotina: '',
                            transformacoes: '',
                            regex: ''
                        };
                    } else {
                        this.rascunhoNovoVinculoDom = null;
                    }
                    await this.persistirTudo('Vínculo reativo "this.' + nm + '" salvo!' + (continuarMesmoObj ? ' Adicione outro para "' + obAlvo + '".' : ''));
                    await this.executarPseudoTesteContexto(ctx, false, true);
                };
                const bv = dom('div', { display: 'flex', gap: '3px' });
                bv.appendChild(this._btnIde('✓', '#059669', '#fff', () => salvarVinculo(false)));
                const btnMais = this._btnIde('✓+1', '#0284c7', '#fff', () => salvarVinculo(true));
                btnMais.title = 'Salvar e adicionar outra variável associada a este mesmo objeto';
                bv.appendChild(btnMais);
                bv.appendChild(this._btnIde('✕', '#334155', '#e2e8f0', () => { this.rascunhoNovoVinculoDom = null; this.renderizar(); }));
                fv.style.gridTemplateColumns = '0.85fr 1.25fr 0.55fr 1fr 0.9fr 0.85fr auto';
                fv.appendChild(iVn.wrap); fv.appendChild(wrapObCap); fv.appendChild(iIx.wrap); fv.appendChild(sPr.wrap); fv.appendChild(sEv.wrap); fv.appendChild(iRt.wrap); fv.appendChild(bv);
                boxFv.appendChild(fv);
                boxFv.appendChild(fv2);
                boxFv.appendChild(presetsBar);
                secV.appendChild(boxFv);
            }
            const vincFiltrados = pac.vinculosDom.filter((b) => !q || b.variavel.toLowerCase().includes(q) || String(b.objeto || '').toLowerCase().includes(q));
            if (vincFiltrados.length === 0) secV.appendChild(dom('div', { fontSize: '11px', color: '#64748b', fontStyle: 'italic', padding: '4px 6px' }, 'Nenhum vínculo DOM cadastrado. Clique em "+ Vínculo DOM" para associar variável a objeto/classe CSS/XPath e seus eventos.'));
            // Agrupar variáveis por Objeto (exibindo Objeto, Janela/Subtela, CSS/XPath e botão + para adicionar mais variáveis ao objeto)
            const gruposObj = new Map();
            vincFiltrados.forEach((b) => {
                const chaveObj = String(b.objeto || '__sem_objeto__');
                if (!gruposObj.has(chaveObj)) gruposObj.set(chaveObj, []);
                gruposObj.get(chaveObj).push(b);
            });
            const estadoCtx = this.estadoTesteVivo && this.estadoTesteVivo[ctx.id];
            const temTesteGrp = Boolean(estadoCtx && estadoCtx.ts);
            const gruposOrdenados = Array.from(gruposObj.keys()).sort((a, b) => String(a || '').localeCompare(String(b || ''), 'pt-BR', { sensitivity: 'base' }));
            /* ADR-107 / UX-91 / ROOT-30: Grade padronizada compartilhada para Vínculos DOM ($_UID) com alinhamento global entre grupos de @_Objeto */
            const audVincCtx = (typeof this.obterAuditoriaParserContexto === 'function') ? this.obterAuditoriaParserContexto(ctx, false) : null;
            const linhasVinc = [];
            gruposOrdenados.forEach((idObjGrp, idxGrp) => {
                const listaDoObj = gruposObj.get(idObjGrp).slice().sort((a, b) => String(a.variavel || '').localeCompare(String(b.variavel || ''), 'pt-BR', { sensitivity: 'base' }));
                const objDef = (idObjGrp && idObjGrp !== '__page__') ? objsCtx[idObjGrp] : null;
                const selsObj = objDef ? this.normalizarSeletores(objDef) : [];
                const sel0Obj = selsObj[0] || null;
                const subIdGrp = objDef ? (objDef.subtelaId || '') : '';
                const stGrp = subIdGrp && Array.isArray(ctx.subtelas) ? ctx.subtelas.find((s) => s && s.id === subIdGrp) : null;
                const histObjGrp = (temTesteGrp && idObjGrp && idObjGrp !== '__page__' && estadoCtx.historicoObjs) ? estadoCtx.historicoObjs[idObjGrp] : null;
                const objGrpOk = Boolean(histObjGrp && histObjGrp.status === 'ok' && histObjGrp.qtd > 0);
                const objGrpStale = Boolean(!objGrpOk && histObjGrp && histObjGrp.status === 'stale');
                const objGrpErro = Boolean(temTesteGrp && idObjGrp && idObjGrp !== '__page__' && !objGrpOk && !objGrpStale);
                const corEsqGrp = objGrpErro ? '#ef4444' : (objGrpOk ? '#059669' : (objGrpStale ? '#d97706' : '#164e63'));

                const hdrGrp = dom('div', {
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px',
                    padding: '4px 8px', marginTop: idxGrp > 0 ? '6px' : '0',
                    background: objGrpErro ? 'rgba(127, 29, 29, 0.28)' : '#0f172a',
                    border: '1px solid #164e63', borderLeft: '3px solid ' + corEsqGrp, borderRadius: '4px',
                    fontFamily: 'Consolas, monospace', fontSize: '11px'
                });
                const esqGrp = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: '0' });
                const lblObjGrp = dom('strong', { color: objGrpErro ? '#fca5a5' : (objGrpOk ? '#6ee7b7' : '#7dd3fc'), cursor: objDef ? 'pointer' : 'default' }, idObjGrp === '__page__' ? '🌐 Página / Janela Atual' : ('🧩 @_' + String(idObjGrp).replace(/^@_?/, '')));
                if (objDef) {
                    lblObjGrp.title = 'Clique para editar o objeto @_' + idObjGrp;
                    lblObjGrp.addEventListener('click', () => this.abrirItemEmAba('editor_objeto', idObjGrp, '@_' + idObjGrp));
                }
                esqGrp.appendChild(lblObjGrp);
                if (stGrp || subIdGrp) {
                    const pJan = this._pill('📍 #_' + String(stGrp ? (stGrp.id || stGrp.nome) : subIdGrp).replace(/^#_?/, '') + (stGrp && stGrp.tipoContainer === 'iframe' ? ' [iframe]' : ''), '#020617', '#93c5fd');
                    if (stGrp && Array.isArray(stGrp.rotas)) pJan.title = 'Rotas: ' + stGrp.rotas.join(' | ');
                    esqGrp.appendChild(pJan);
                }
                if (sel0Obj && sel0Obj.expressao) {
                    esqGrp.appendChild(this._pill(String(sel0Obj.tipo || 'CSS').toUpperCase() + ': ' + sel0Obj.expressao.slice(0, 58), '#020617', objGrpErro ? '#fca5a5' : '#a7f3d0'));
                }
                if (objGrpOk) esqGrp.appendChild(this._pill('✓ ' + histObjGrp.qtd, '#064e3b', '#6ee7b7'));
                else if (objGrpErro) esqGrp.appendChild(this._pill('⚠ não encontrado', '#450a0a', '#fca5a5'));
                else if (objGrpStale) esqGrp.appendChild(this._pill('⏱ ' + histObjGrp.ultimoQtd, '#451a03', '#fbbf24'));
                hdrGrp.appendChild(esqGrp);
                hdrGrp.appendChild(this._microBtn('+ Variável', 'Adicionar nova variável associada a @_' + idObjGrp, false, () => {
                    const janGrp = objDef ? this._obterNomeJanelaSubtela(ctx, objDef.subtelaId) : '';
                    const baseSugGrp = this._sugerirNomeComPai('', '', idObjGrp === '__page__' ? 'Pagina' : idObjGrp, janGrp);
                    const prim = listaDoObj[0] || {};
                    this.rascunhoNovoVinculoDom = {
                        variavel: baseSugGrp + '_' + (listaDoObj.length + 1), objeto: idObjGrp,
                        indice: prim.indice || (objDef && objDef.indicePadrao) || '1', propriedade: 'Text',
                        eventos: prim.eventos || 'auto', aoMudarRotina: '', transformacoes: '', regex: ''
                    };
                    this.renderizar();
                }, '#34d399'));

                listaDoObj.forEach((b, idxItemObj) => {
                    const erroSintaxe = this._validarAcoesStringVinculo(b.transformacoes, b.regex);
                    const infoVar = estadoCtx && estadoCtx.historicoVars && estadoCtx.historicoVars[b.variavel];
                    const ehErroVar = Boolean(erroSintaxe || (infoVar && infoVar.status === 'erro'));
                    const diagV = this._obterDiagnosticoItemAuditoria(audVincCtx, 'variavel', b.variavel);
                    const diagFinalV = erroSintaxe ? { erros: [{ mensagem: erroSintaxe, codigo: 'VINC_SINTAXE' }], avisos: diagV.avisos, qtdErros: 1 + diagV.qtdErros, qtdAvisos: diagV.qtdAvisos, total: 1 + diagV.total, simbolo: '⛔', cor: '#ef4444', primeiro: { alvoTipo: 'variavel', alvoId: b.variavel }, tooltip: '⛔ ' + erroSintaxe } : diagV;
                    const refsB = this._mapearReferenciasVariavelContexto(ctx, b.variavel);
                    const leV = this._montarParLeituraEscritaPadrao('vinc:' + idObjGrp + ':' + b.variavel, refsB, '', [
                        { rotulo: idObjGrp === '__page__' ? '🌐 Página' : ('🧩 @_' + String(idObjGrp).replace(/^@_?/, '')), cor: '#38bdf8', onClick: objDef ? (() => this.abrirItemEmAba('editor_objeto', idObjGrp, '@_' + idObjGrp)) : null }
                    ]);
                    const nmVLimpo = '$_' + String(b.variavel || '').replace(/^\$_?/, '');
                    const lkVar = dom('strong', { color: ehErroVar ? '#fca5a5' : '#22d3ee', fontFamily: 'Consolas, monospace', cursor: 'pointer' }, nmVLimpo + (b.indice ? ' [' + b.indice + ']' : ''));
                    lkVar.title = 'Clique para editar o vínculo ' + nmVLimpo;
                    lkVar.addEventListener('click', (ev) => { ev.stopPropagation(); this.rascunhoNovoVinculoDom = Object.assign(clonar(b), { _origemEdicao: clonar(b) }); this.renderizar(); });

                    const txtOrig = b.origemTipo === 'funcao' ? ('⚙️ ' + (b.funcaoOrigem || 'click')) : (b.origemTipo === 'evento' ? ('⚡ evento:' + (b.eventos || 'click')) : (b.propriedade || 'Text'));
                    const txtProp = txtOrig + (b.transformacoes ? ' ✂ ' + b.transformacoes : '') + (b.regex ? ' /' + b.regex + '/' : '');
                    const pTxtOrig = this._pill(txtProp, erroSintaxe ? '#450a0a' : '#020617', erroSintaxe ? '#fca5a5' : '#fde68a');
                    if (erroSintaxe) pTxtOrig.title = erroSintaxe;

                    const polErro = b.aoFalhar === 'manter_anterior';
                    const pErr = this._pill(polErro ? '🔒 mantém' : '🧹 zera', '#020617', polErro ? '#fbbf24' : '#94a3b8');

                    let txtGuia = ''; let corGuia = '#64748b';
                    if (ehErroVar) { txtGuia = '⚠ Erro'; corGuia = '#fca5a5'; }
                    else if (infoVar && infoVar.status === 'ok') { txtGuia = infoVar.atual === null ? '= null' : (infoVar.atual === '' ? '= ""' : ('= ' + JSON.stringify(infoVar.atual))); corGuia = infoVar.atual ? '#6ee7b7' : '#94a3b8'; }
                    else if (infoVar && infoVar.status === 'stale') { txtGuia = '⏱ ' + JSON.stringify(infoVar.ultimoValido); corGuia = '#fbbf24'; }
                    else if (vivas && vivas[b.variavel] !== undefined) { txtGuia = '= ' + JSON.stringify(vivas[b.variavel]); corGuia = '#6ee7b7'; }
                    const spGuia = dom('span', { color: corGuia, fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, txtGuia);
                    if (txtGuia) spGuia.title = txtGuia;

                    const btnDotV = this._microBtn(b.desabilitado ? '○' : '●', b.desabilitado ? 'Reativar vínculo' : 'Desabilitar vínculo', false, async (ev) => {
                        ev.stopPropagation();
                        const slot = this._garantirSlotVariaveisUsuario(ctx.id);
                        const cp = clonar(pac.vinculosDom);
                        const alvoB = cp.find((x) => x && x.variavel === b.variavel && x.objeto === b.objeto);
                        if (alvoB) alvoB.desabilitado = !Boolean(alvoB.desabilitado);
                        slot.vinculosDom = cp;
                        await this.persistirTudo(`Vínculo "${nmVLimpo}" ${alvoB && alvoB.desabilitado ? 'desabilitado' : 'reativado'}.`);
                    }, b.desabilitado ? '#64748b' : '#34d399');

                    const acB = dom('div', { display: 'inline-flex', gap: '3px' });
                    acB.appendChild(this._microBtn('✎', 'Editar vínculo', false, (ev) => { ev.stopPropagation(); this.rascunhoNovoVinculoDom = Object.assign(clonar(b), { _origemEdicao: clonar(b) }); this.renderizar(); }, '#38bdf8'));
                    acB.appendChild(this._microBtn('×', 'Remover variável associada', false, async (ev) => {
                        ev.stopPropagation();
                        const slot = this._garantirSlotVariaveisUsuario(ctx.id);
                        const cp = pac.vinculosDom.filter((x) => !(x && x.variavel === b.variavel && x.objeto === b.objeto));
                        slot.vinculosDom = cp;
                        await this.persistirTudo('Vínculo "' + nmVLimpo + '" removido.');
                    }, '#fca5a5'));

                    linhasVinc.push({
                        chave: idObjGrp + ':' + b.variavel,
                        cabecalhoGrupoEl: idxItemObj === 0 ? hdrGrp : null,
                        bg: '#1e293b', borda: '#475569', bordaEsq: '#22d3ee',
                        opacidade: b.desabilitado ? '0.48' : '1',
                        diag: diagFinalV,
                        acimaEl: leV.acimaEl,
                        abaixoEl: leV.abaixoEl,
                        celulas: {
                            hier: leV.parEl,
                            diag: this._criarBotaoDiagnosticoSimbolo(diagFinalV, () => { this.rascunhoNovoVinculoDom = Object.assign(clonar(b), { _origemEdicao: clonar(b) }); this.renderizar(); }),
                            status: btnDotV,
                            uid: lkVar,
                            descricao: b.descricao || (objDef && objDef.descricao ? objDef.descricao : ''),
                            prop: pTxtOrig,
                            evento: this._pill('⚡ ' + (b.eventos || 'auto'), '#020617', '#34d399'),
                            falha: pErr,
                            valor: spGuia,
                            acoes: acB
                        }
                    });
                });
            });
            if (linhasVinc.length > 0) {
                secV.appendChild(this._renderizarGradeEntidadesPadronizada({
                    itens: linhasVinc,
                    mostrarCabecalho: true,
                    colunas: [
                        { id: 'hier', titulo: 'L / E', largura: '96px', obrigatoria: true },
                        { id: 'diag', titulo: '', largura: '22px' },
                        { id: 'status', titulo: '', largura: '24px', obrigatoria: true },
                        { id: 'uid', titulo: 'UID $_', minCh: 16, maxCh: 28, obrigatoria: true },
                        { id: 'descricao', titulo: 'Descrição', prioridadeBaixa: true, minPx: 75, peso: 1 },
                        { id: 'prop', titulo: 'Propriedade / Regex', minCh: 18, maxCh: 36, obrigatoria: true },
                        { id: 'evento', titulo: 'Evento', largura: '84px', obrigatoria: true },
                        { id: 'falha', titulo: 'Erro', largura: '78px', obrigatoria: true },
                        { id: 'valor', titulo: 'Valor Vivo', minCh: 10, maxCh: 26 },
                        { id: 'acoes', titulo: 'Ações', largura: 'auto', obrigatoria: true }
                    ]
                }));
            }
            area.appendChild(secV);
        }
        _mapearReferenciasVariavelContexto(ctx, nomeVar) {
            const nm = String(nomeVar || '').trim();
            const leituras = [];
            const escritas = [];
            const porItem = new Map();
            if (!nm || !ctx) return { total: 0, leituras, escritas, itensNavegaveis: [] };
            const escRx = nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const nmBareRx = nm.replace(/^(?:\$\$_?|\$__?|\$_?|&_?|_+)/, '');
            const escBareRx = nmBareRx.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const rxIdent = new RegExp('(?:(?:\\$\\$_?|\\$__?|\\$_?|&_)' + escBareRx + '|(?<![A-Za-z0-9_$-])' + escRx + ')(?![A-Za-z0-9_$-])', 'i');
            const rxInterp = new RegExp('\\$\\{\\s*(?:this\\.)?(?:\\$\\$_?|\\$__?|\\$_?|&_)?(?:' + escBareRx + '|' + escRx + ')\\s*\\}', 'i');
            const casaNomeVar = (vRaw) => {
                if (!vRaw || typeof vRaw !== 'string') return false;
                const vL = vRaw.trim().replace(/^(?:\$\$_?|\$__?|\$_?|&_?|_+)/, '').toLowerCase();
                return Boolean(vL && (vL === nmBareRx.toLowerCase() || vRaw.trim().toLowerCase() === nm.toLowerCase()));
            };
            const regItem = (tipo, id, rotulo, ehEscrita, caminhoStr, detalhe) => {
                const entry = { tipo, id, rotulo, detalhe, caminho: caminhoStr || '' };
                if (ehEscrita) escritas.push(entry); else leituras.push(entry);
                const ch = `${tipo}::${id}`;
                if (!porItem.has(ch)) porItem.set(ch, { tipo, id, rotulo, leituras: 0, escritas: 0, caminhoPrimeiro: caminhoStr || '' });
                const it = porItem.get(ch);
                if (ehEscrita) it.escritas++; else it.leituras++;
                if (!it.caminhoPrimeiro && caminhoStr) it.caminhoPrimeiro = caminhoStr;
            };
            const camposEscrita = ['variavelDestino', 'variavelResultado', 'variavelErro', 'variavelItem', 'variavelIndice', 'botaoDestino', 'itemDestino', 'variavelFechadas', 'variavelAcoes', 'variavelToken', 'variavelResultados', 'destinoEncontrada'];
            const acoesEscritaVar = new Set(['SET_VAR', 'VAR_INC', 'VAR_DEC', 'EVAL_EXPRESSION', 'LIST_CREATE', 'LIST_ADD', 'LIST_REMOVE', 'LIST_SORT', 'LIST_UNIQUE', 'LIST_FILTER', 'GLOBAL_GET']);

            this.obterComandosContexto(ctx).forEach((cmd) => {
                if (!cmd) return;
                const rot = cmd.nome || cmd.id || 'Rotina';
                if (cmd.retornoSaida === nm) regItem('comando', cmd.id, rot, true, '', 'retornoSaida');
                if (cmd.executarUmaVezPor && (rxInterp.test(String(cmd.executarUmaVezPor)) || rxIdent.test(String(cmd.executarUmaVezPor)))) {
                    regItem('comando', cmd.id, rot, false, '', 'executarUmaVezPor');
                }
                const varrer = (lista, camBase) => {
                    if (!Array.isArray(lista)) return;
                    lista.forEach((p, idx) => {
                        if (!p || typeof p !== 'object') return;
                        const cam = camBase.concat([idx]);
                        const camStr = JSON.stringify(cam);
                        const ac = String(p.acao || p.tipo || '').toUpperCase();
                        if (casaNomeVar(p.variavel) && acoesEscritaVar.has(ac)) regItem('comando', cmd.id, rot, true, camStr, `${ac} (${nm} = ...)`);
                        camposEscrita.forEach((ce) => { if (casaNomeVar(p[ce])) regItem('comando', cmd.id, rot, true, camStr, `${ac}.${ce}`); });
                        if (ac === 'TABLE_LOOKUP' && typeof p.mapearColunas === 'string' && new RegExp(':(?:\\$_?)?(?:' + escBareRx + '|' + escRx + ')(?:\\s*,|\\s*$)', 'i').test(p.mapearColunas)) {
                            regItem('comando', cmd.id, rot, true, camStr, 'TABLE_LOOKUP.map');
                        }
                        const camposEscSet = new Set(['variavel', 'acao', 'tipo', ...camposEscrita]);
                        let marcouLei = false;
                        ['variavelFonte', 'variavelLista', 'variavelExecutarAcao', 'chave'].forEach((cl) => { if (casaNomeVar(p[cl])) marcouLei = true; });
                        if (p.condicao && typeof p.condicao === 'object') {
                            if (casaNomeVar(p.condicao.variavel) || casaNomeVar(p.condicao.esquerdo) || casaNomeVar(p.condicao.esquerda) || casaNomeVar(p.condicao.direitaVariavel)) marcouLei = true;
                            if (typeof p.condicao.fx === 'string' && (rxIdent.test(p.condicao.fx) || rxInterp.test(p.condicao.fx))) marcouLei = true;
                        }
                        ['fx', 'expressao', 'expressaoLista', 'valor', 'texto', 'textoEsperado', 'substatus', 'mensagem', 'padraoUrl', 'valorBusca', 'regexExtrair', 'busySelectors', 'timeoutMs', 'aguardarCargaMs', 'ms', 'de', 'ate'].forEach((cf) => {
                            if (typeof p[cf] === 'string' && (rxIdent.test(p[cf]) || rxInterp.test(p[cf]))) marcouLei = true;
                        });
                        if (p.argumentos && typeof p.argumentos === 'object') {
                            const valsA = Array.isArray(p.argumentos.__argsPosicionais) ? p.argumentos.__argsPosicionais : [];
                            if (valsA.some((a) => typeof a === 'string' && (rxIdent.test(a) || rxInterp.test(a)))) marcouLei = true;
                            Object.keys(p.argumentos).forEach((kA) => {
                                if (kA !== '__argsPosicionais' && typeof p.argumentos[kA] === 'string' && (rxIdent.test(p.argumentos[kA]) || rxInterp.test(p.argumentos[kA]))) marcouLei = true;
                            });
                        }
                        Object.keys(p).forEach((kProp) => {
                            if (camposEscSet.has(kProp)) return;
                            if (typeof p[kProp] === 'string' && (rxInterp.test(p[kProp]) || (kProp !== 'objeto' && kProp !== 'objetoVerificar' && rxIdent.test(p[kProp])))) marcouLei = true;
                        });
                        if (marcouLei) regItem('comando', cmd.id, rot, false, camStr, ac);
                        if (Array.isArray(p.passos)) varrer(p.passos, cam.concat(['passos']));
                        if (Array.isArray(p.entao)) varrer(p.entao, cam.concat(['entao']));
                        if (Array.isArray(p.senao)) varrer(p.senao, cam.concat(['senao']));
                        if (Array.isArray(p.tentar)) varrer(p.tentar, cam.concat(['tentar']));
                        if (Array.isArray(p.capturar)) varrer(p.capturar, cam.concat(['capturar']));
                        if (Array.isArray(p.ramos)) p.ramos.forEach((rm, ir) => varrer(rm, cam.concat(['ramos', ir])));
                        if (Array.isArray(p.casos)) p.casos.forEach((cs, ic) => varrer(cs && cs.passos, cam.concat(['casos', ic, 'passos'])));
                    });
                };
                varrer(cmd.passos || [], []);
            });
            const telas = (ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
            Object.keys(telas).forEach((tid) => {
                const t = telas[tid];
                if (t && Array.isArray(t.campos) && t.campos.some((c) => c && c.variavel === nm)) regItem('tela', tid, t.titulo || tid, true, '', 'Diálogo');
            });
            return { total: leituras.length + escritas.length, leituras, escritas, itensNavegaveis: Array.from(porItem.values()) };
        }

        _substituirReferenciasVariavelContexto(ctx, nomeAntigo, nomeNovo) {
            const escRx = nomeAntigo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const rxIdent = new RegExp(`(?<![A-Za-z0-9_$-])${escRx}(?![A-Za-z0-9_$-])`, 'g');
            const rxInterp = new RegExp(`\\$\\{\\s*(this\\.)?${escRx}\\s*\\}`, 'g');
            const subStr = (s) => (typeof s === 'string') ? s.replace(rxInterp, (_, th) => '${' + (th || '') + nomeNovo + '}') : s;
            const subExpr = (s) => (typeof s === 'string') ? subStr(s).replace(rxIdent, nomeNovo) : s;
            const camposId = ['variavel', 'variavelDestino', 'variavelResultado', 'variavelFonte', 'variavelLista', 'variavelErro', 'variavelItem', 'variavelIndice', 'botaoDestino', 'itemDestino', 'variavelExecutarAcao', 'variavelFechadas', 'variavelAcoes', 'variavelToken', 'variavelResultados', 'destinoEncontrada'];

            const varrerSub = (lista) => {
                let alt = false;
                if (!Array.isArray(lista)) return false;
                lista.forEach((p) => {
                    if (!p || typeof p !== 'object') return;
                    camposId.forEach((c) => { if (p[c] === nomeAntigo) { p[c] = nomeNovo; alt = true; } });
                    if (typeof p.mapearColunas === 'string') {
                        const nvM = p.mapearColunas.replace(new RegExp(`:${escRx}(?=\\s*,|\\s*$)`, 'g'), ':' + nomeNovo);
                        if (nvM !== p.mapearColunas) { p.mapearColunas = nvM; alt = true; }
                    }
                    if (p.condicao && typeof p.condicao === 'object') {
                        ['variavel', 'esquerdo', 'esquerda', 'direitaVariavel'].forEach((ck) => { if (p.condicao[ck] === nomeAntigo) { p.condicao[ck] = nomeNovo; alt = true; } });
                        if (typeof p.condicao.fx === 'string') { const nv = subExpr(p.condicao.fx); if (nv !== p.condicao.fx) { p.condicao.fx = nv; alt = true; } }
                    }
                    ['fx', 'expressao', 'expressaoLista'].forEach((cf) => {
                        if (typeof p[cf] === 'string') { const nv = subExpr(p[cf]); if (nv !== p[cf]) { p[cf] = nv; alt = true; } }
                    });
                    Object.keys(p).forEach((kProp) => {
                        if (typeof p[kProp] === 'string') { const nv = subStr(p[kProp]); if (nv !== p[kProp]) { p[kProp] = nv; alt = true; } }
                    });
                    if (Array.isArray(p.passos) && varrerSub(p.passos)) alt = true;
                    if (Array.isArray(p.entao) && varrerSub(p.entao)) alt = true;
                    if (Array.isArray(p.senao) && varrerSub(p.senao)) alt = true;
                    if (Array.isArray(p.tentar) && varrerSub(p.tentar)) alt = true;
                    if (Array.isArray(p.capturar) && varrerSub(p.capturar)) alt = true;
                    if (Array.isArray(p.ramos)) p.ramos.forEach((rm) => { if (varrerSub(rm)) alt = true; });
                    if (Array.isArray(p.casos)) p.casos.forEach((cs) => { if (cs && varrerSub(cs.passos)) alt = true; });
                });
                return alt;
            };

            this.obterComandosContexto(ctx).forEach((cmdOrig) => {
                const cp = clonar(cmdOrig);
                let alt = false;
                if (cp.retornoSaida === nomeAntigo) { cp.retornoSaida = nomeNovo; alt = true; }
                if (typeof cp.executarUmaVezPor === 'string') { const nv = subExpr(cp.executarUmaVezPor); if (nv !== cp.executarUmaVezPor) { cp.executarUmaVezPor = nv; alt = true; } }
                if (varrerSub(cp.passos || [])) alt = true;
                if (alt) {
                    const idxU = (this.comandosUsuario || []).findIndex((c) => c && c.id === cp.id);
                    if (idxU >= 0) this.comandosUsuario[idxU] = cp;
                    else { this.comandosOverrides = this.comandosOverrides || {}; this.comandosOverrides[cp.id] = cp; }
                    if (this.cacheRascunhosCmd && this.cacheRascunhosCmd[cp.id]) this.cacheRascunhosCmd[cp.id] = clonar(cp);
                }
            });
            const telas = (ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
            Object.keys(telas).forEach((tid) => {
                const t = telas[tid];
                if (t && Array.isArray(t.campos)) t.campos.forEach((c) => { if (c && c.variavel === nomeAntigo) c.variavel = nomeNovo; });
            });
        }
        async _renomearOuFundirVariavelContexto(ctx, pac, nomeAntigo, nomeNovoBruto, novoTipo, novoValorRaw) {
            const nomeNovo = String(nomeNovoBruto || '').trim().replace(/^this\./, '').replace(/\s+/g, '_');
            if (!nomeNovo) { window.alert('Informe um nome válido para a variável.'); return false; }
            let valConv = novoValorRaw;
            if (novoTipo === 'number') valConv = Number(novoValorRaw) || 0;
            else if (novoTipo === 'boolean') valConv = (novoValorRaw === true || novoValorRaw === 'true' || novoValorRaw === '1' || novoValorRaw === 'sim');
            else if (novoTipo === 'list') { try { valConv = String(novoValorRaw || '').trim().startsWith('[') ? JSON.parse(novoValorRaw) : String(novoValorRaw || '').split(',').map((x) => x.trim()).filter(Boolean); } catch (_) { valConv = []; } }
            else if (novoTipo === 'json') { try { valConv = JSON.parse(novoValorRaw || '{}'); } catch (_) { valConv = {}; } }
            const slot = this._garantirSlotVariaveisUsuario(ctx.id);
            if (nomeNovo === nomeAntigo) {
                slot.escalares[nomeAntigo] = valConv;
                this._editandoVarEscalarNome = null;
                await this.persistirTudo(`Variável "${nomeAntigo}" atualizada.`);
                return true;
            }
            const refs = this._mapearReferenciasVariavelContexto(ctx, nomeAntigo);
            const ehVinculoDom = Array.isArray(pac.vinculosDom) && pac.vinculosDom.some((b) => b && b.variavel === nomeNovo);
            if (ehVinculoDom) {
                if (refs.escritas.length > 0) {
                    const listaE = refs.escritas.slice(0, 8).map((e) => `• ${e.rotulo} (${e.detalhe})`).join('\n');
                    window.alert(`⛔ Operação proibida!\n\nA variável "${nomeNovo}" é vinculada a um Objeto DOM e é SOMENTE LEITURA (recebe valor apenas do objeto).\n\nForam encontradas ${refs.escritas.length} atribuição(ões) de "${nomeAntigo}" em:\n${listaE}\n\nRemova ou altere essas atribuições antes de redirecionar para "${nomeNovo}".`);
                    return false;
                }
                if (!window.confirm(`Redirecionar ${refs.leituras.length} leitura(s) de "${nomeAntigo}" para a variável vinculada a objeto "${nomeNovo}" (somente leitura) e remover "${nomeAntigo}"?`)) return false;
                this._substituirReferenciasVariavelContexto(ctx, nomeAntigo, nomeNovo);
                delete slot.escalares[nomeAntigo];
                if (pac.originaisEscalares[nomeAntigo] !== undefined && !slot.ocultas.includes(nomeAntigo)) slot.ocultas.push(nomeAntigo);
                this._editandoVarEscalarNome = null;
                await this.persistirTudo(`"${nomeAntigo}" redirecionada para vínculo DOM "${nomeNovo}" (${refs.leituras.length} ref.).`);
                return true;
            }
            const jaExiste = Object.prototype.hasOwnProperty.call(pac.escalares || {}, nomeNovo);
            if (jaExiste && !window.confirm(`A variável "${nomeNovo}" já existe!\n\nDeseja UNIR "${nomeAntigo}" em "${nomeNovo}"?\nTodas as ${refs.total} referência(s) serão substituídas por "${nomeNovo}" e "${nomeAntigo}" será removida.`)) return false;
            this._substituirReferenciasVariavelContexto(ctx, nomeAntigo, nomeNovo);
            slot.escalares[nomeNovo] = valConv;
            slot.ocultas = slot.ocultas.filter((x) => x !== nomeNovo);
            delete slot.escalares[nomeAntigo];
            if (pac.originaisEscalares[nomeAntigo] !== undefined && !slot.ocultas.includes(nomeAntigo)) slot.ocultas.push(nomeAntigo);
            this._editandoVarEscalarNome = null;
            await this.persistirTudo(jaExiste ? `Variáveis "${nomeAntigo}" + "${nomeNovo}" unidas (${refs.total} ref.).` : `Variável "${nomeAntigo}" renomeada para "${nomeNovo}" (${refs.total} ref.).`);
            return true;
        }

        _renderSecaoLocais(area, ctx, q) {
            const cmdsComLocais = this.obterComandosContexto(ctx).filter((c) => c && Array.isArray(c.variaveisLocais) && c.variaveisLocais.length > 0);
            const totalLoc = cmdsComLocais.reduce((acc, c) => acc + c.variaveisLocais.length, 0);
            const secL = dom('div', { marginBottom: '12px' });
            const cabL = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', padding: '5px 8px', background: '#0f172a', borderRadius: '6px', borderLeft: '3px solid #c084fc' });
            cabL.appendChild(dom('strong', { color: '#c084fc', fontSize: '12px' }, '🔒 Variáveis Locais por Função (' + totalLoc + ')'));
            secL.appendChild(cabL);
            if (cmdsComLocais.length === 0) {
                secL.appendChild(dom('div', { fontSize: '11px', color: '#64748b', fontStyle: 'italic', padding: '4px 8px' }, 'Nenhuma variável local declarada ainda. Abra uma função/comando e clique em "+ Local".'));
                area.appendChild(secL);
                return;
            }
            /* ADR-107 / UX-91 / ROOT-30: Grade padronizada compartilhada para Variáveis Locais ($__UID) com alinhamento global entre funções */
            const audLocCtx = (typeof this.obterAuditoriaParserContexto === 'function') ? this.obterAuditoriaParserContexto(ctx, false) : null;
            const linhasLoc = [];
            cmdsComLocais.forEach((cmd) => {
                const varsFiltradas = cmd.variaveisLocais.filter((vl) => !q || String(vl.nome || '').toLowerCase().includes(q) || String(cmd.nome || cmd.id || '').toLowerCase().includes(q));
                if (varsFiltradas.length === 0) return;
                const uidCmdL = String(cmd.id || cmd.nomePad || cmd.nome || 'rotina').replace(/\(\)\s*$/, '');
                const descCmdL = cmd.nome && cmd.nome !== uidCmdL ? cmd.nome : (cmd.descricao || '');
                const hdrL = dom('div', {
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px',
                    padding: '4px 8px', marginTop: linhasLoc.length > 0 ? '6px' : '0',
                    background: '#1e1b4b', border: '1px solid #312e81', borderLeft: '3px solid #a78bfa', borderRadius: '4px', fontSize: '11px'
                });
                const lblCmdL = dom('strong', { color: '#e0e7ff', fontFamily: 'Consolas, monospace' }, `⚡ ${uidCmdL}() (${varsFiltradas.length})`);
                lblCmdL.title = `${uidCmdL}()${descCmdL ? ' — ' + descCmdL : ''}`;
                hdrL.appendChild(lblCmdL);
                if (descCmdL) hdrL.appendChild(dom('span', { color: '#94a3b8', fontSize: '10.5px', flex: '1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginLeft: '6px' }, descCmdL));
                hdrL.appendChild(this._microBtn('Abrir Função', 'Ir para o editor de ' + uidCmdL + '()', false, () => this.abrirItemEmAba('editor_comando', cmd.id, uidCmdL + '()'), '#a5b4fc'));

                varsFiltradas.forEach((vl, idxL) => {
                    const nmLocLimpo = String(vl.nome || '').replace(/^(?:\$__?|_+)/, '');
                    const refsL = this._mapearReferenciasVariavelContexto(ctx, vl.nome);
                    const diagL = this._obterDiagnosticoItemAuditoria(audLocCtx, 'variavel', vl.nome);
                    const leL = this._montarParLeituraEscritaPadrao('loc:' + cmd.id + ':' + vl.nome, refsL, cmd.id);
                    const salvarCmdLocal = async (msgTxt) => {
                        const cp = clonar(cmd);
                        const idxU = (this.comandosUsuario || []).findIndex((c) => c && c.id === cp.id);
                        if (idxU >= 0) this.comandosUsuario[idxU] = cp; else { this.comandosOverrides = this.comandosOverrides || {}; this.comandosOverrides[cp.id] = cp; }
                        if (this.cacheRascunhosCmd && this.cacheRascunhosCmd[cp.id]) this.cacheRascunhosCmd[cp.id] = clonar(cp);
                        await this.persistirTudo(msgTxt);
                    };
                    const btnDotL = this._microBtn(vl.desabilitado ? '○' : '●', vl.desabilitado ? 'Reativar local' : 'Desabilitar local', false, async (ev) => {
                        ev.stopPropagation(); vl.desabilitado = !Boolean(vl.desabilitado); await salvarCmdLocal(`Local "$__${nmLocLimpo}" ${vl.desabilitado ? 'desabilitada' : 'reativada'}.`);
                    }, vl.desabilitado ? '#64748b' : '#34d399');
                    const acL = dom('div', { display: 'inline-flex', gap: '3px' });
                    acL.appendChild(this._microBtn('✎', 'Editar na função', false, (ev) => { ev.stopPropagation(); this.abrirItemEmAba('editor_comando', cmd.id, uidCmdL + '()'); }, '#38bdf8'));
                    acL.appendChild(this._microBtn('×', 'Excluir variável local', false, async (ev) => { ev.stopPropagation(); cmd.variaveisLocais.splice(idxL, 1); await salvarCmdLocal(`Local "$__${nmLocLimpo}" removida.`); }, '#fca5a5'));

                    linhasLoc.push({
                        chave: cmd.id + ':' + vl.nome,
                        cabecalhoGrupoEl: idxL === 0 ? hdrL : null,
                        bg: '#1e293b', borda: '#475569', bordaEsq: '#a78bfa',
                        opacidade: vl.desabilitado ? '0.48' : '1',
                        diag: diagL,
                        acimaEl: leL.acimaEl,
                        abaixoEl: leL.abaixoEl,
                        celulas: {
                            hier: leL.parEl,
                            diag: this._criarBotaoDiagnosticoSimbolo(diagL, () => this.abrirItemEmAba('editor_comando', cmd.id, uidCmdL + '()')),
                            status: btnDotL,
                            uid: dom('strong', { color: '#c4b5fd', fontFamily: 'Consolas, monospace' }, '$__' + nmLocLimpo),
                            descricao: vl.descricao || '',
                            tipo: this._pill(vl.tipo || 'string', '#020617', '#a5b4fc'),
                            valor: dom('span', { color: '#e2e8f0', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, JSON.stringify(vl.valor ?? '')),
                            acoes: acL
                        }
                    });
                });
            });
            if (linhasLoc.length > 0) {
                secL.appendChild(this._renderizarGradeEntidadesPadronizada({
                    itens: linhasLoc,
                    mostrarCabecalho: true,
                    colunas: [
                        { id: 'hier', titulo: 'L / E', largura: '96px', obrigatoria: true },
                        { id: 'diag', titulo: '', largura: '22px' },
                        { id: 'status', titulo: '', largura: '24px', obrigatoria: true },
                        { id: 'uid', titulo: 'UID $__', minCh: 14, maxCh: 28, obrigatoria: true },
                        { id: 'descricao', titulo: 'Descrição', prioridadeBaixa: true, minPx: 75, peso: 1 },
                        { id: 'tipo', titulo: 'Tipo', largura: '74px', obrigatoria: true },
                        { id: 'valor', titulo: 'Valor Inicial', flex: true, minPx: 120, peso: 1.1, obrigatoria: true },
                        { id: 'acoes', titulo: 'Ações', largura: 'auto', obrigatoria: true }
                    ]
                }));
            }
            area.appendChild(secL);
        }

        _renderSecaoEscalares(area, ctx, pac, vivas, q) {
            const secE = dom('div', { marginBottom: '12px' });
            const chavesE = Object.keys(pac.escalares).sort().filter((k) => !q || k.toLowerCase().includes(q) || JSON.stringify(pac.escalares[k]).toLowerCase().includes(q));
            const cabEsc = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', padding: '5px 8px', background: '#0f172a', borderRadius: '6px', borderLeft: '3px solid #a3e635' });
            cabEsc.appendChild(dom('strong', { color: '#a3e635', fontSize: '12px' }, '📌 Variáveis Contexto (' + chavesE.length + ')'));
            cabEsc.appendChild(this._btnIde('+ Variável / Lista', '#0369a1', '#ffffff', () => { this.rascunhoNovaVarEscalar = { nome: 'Var_Nova', tipo: 'string', valor: '' }; this.renderizar(); }));
            secE.appendChild(cabEsc);

            const dlId = 'dl-vars-destino-' + String(ctx.id || 'ctx').replace(/[^a-zA-Z0-9_-]/g, '_');
            const dl = document.createElement('datalist');
            dl.id = dlId;
            Object.keys(pac.escalares || {}).sort().forEach((nm) => { const o = document.createElement('option'); o.value = nm; o.label = 'Variável escalar (unir)'; dl.appendChild(o); });
            (pac.vinculosDom || []).forEach((b) => { if (b && b.variavel) { const o = document.createElement('option'); o.value = b.variavel; o.label = '🔒 Vínculo DOM (somente leitura)'; dl.appendChild(o); } });
            secE.appendChild(dl);

            if (this.rascunhoNovaVarEscalar) {
                const re = this.rascunhoNovaVarEscalar;
                const fe = dom('div', { display: 'grid', gridTemplateColumns: '1fr 0.7fr 1.8fr auto', gap: '6px', alignItems: 'end', padding: '8px 28px 8px 8px', marginBottom: '6px', background: '#0f172a', border: '1px solid #a3e635', borderRadius: '6px' });
                this._anexarBotaoFecharCanto(fe, () => { this.rascunhoNovaVarEscalar = null; this.renderizar(); }, 'Fechar');
                const iNm = this._inputIde('UID', re.nome);
                const sTp = this._selectIde('Tipo', [{ valor: 'string', rotulo: 'Texto (string)' }, { valor: 'number', rotulo: 'Número (number)' }, { valor: 'boolean', rotulo: 'Booleano (true/false)' }, { valor: 'list', rotulo: 'Lista / Vetor 1D' }, { valor: 'json', rotulo: 'Objeto JSON' }], re.tipo || 'string');
                const iVl = this._inputIde('Valor Inicial (Lista: itens por vírgula ou JSON)', re.valor);
                const be = dom('div', { display: 'flex', gap: '4px' });
                be.appendChild(this._btnIde('Salvar', '#059669', '#fff', async () => {
                    const nm = this._aplicarPrefixoUid(iNm.input.value.trim().replace(/^this\./, ''), 'Var_'); if (!nm) return;
                    const tp = sTp.select.value, raw = iVl.input.value; let valConv = raw;
                    if (tp === 'number') valConv = Number(raw) || 0;
                    else if (tp === 'boolean') valConv = (raw === 'true' || raw === '1' || raw === 'sim');
                    else if (tp === 'list') { try { valConv = raw.trim().startsWith('[') ? JSON.parse(raw) : raw.split(',').map((x) => x.trim()).filter(Boolean); } catch (_) { valConv = []; } }
                    else if (tp === 'json') { try { valConv = JSON.parse(raw || '{}'); } catch (_) { valConv = {}; } }
                    const slot = this._garantirSlotVariaveisUsuario(ctx.id); slot.escalares[nm] = valConv; slot.ocultas = slot.ocultas.filter((x) => x !== nm);
                    this.rascunhoNovaVarEscalar = null; await this.persistirTudo('Variável "this.' + nm + '" salva!');
                }));
                be.appendChild(this._btnIde('×', '#334155', '#e2e8f0', () => { this.rascunhoNovaVarEscalar = null; this.renderizar(); }));
                fe.appendChild(iNm.wrap); fe.appendChild(sTp.wrap); fe.appendChild(iVl.wrap); fe.appendChild(be); secE.appendChild(fe);
            }

            /* ADR-107 / UX-91 / ROOT-30: Grade padronizada compartilhada para Variáveis de Contexto ($_UID) */
            const audEscCtx = (typeof this.obterAuditoriaParserContexto === 'function') ? this.obterAuditoriaParserContexto(ctx, false) : null;
            const linhasEsc = chavesE.map((k) => {
                const v = pac.escalares[k];
                const tpSimples = Array.isArray(v) ? 'list' : (v !== null && typeof v === 'object' ? 'json' : (typeof v === 'boolean' ? 'boolean' : (typeof v === 'number' ? 'number' : 'string')));
                const tpReal = Array.isArray(v) ? ('lista[' + v.length + ']') : tpSimples;
                const refs = this._mapearReferenciasVariavelContexto(ctx, k);
                const diagE = this._obterDiagnosticoItemAuditoria(audEscCtx, 'variavel', k);
                const editandoEsta = (this._editandoVarEscalarNome === k);
                const slotDesab = this._garantirSlotVariaveisUsuario(ctx.id);
                const desabList = Array.isArray(slotDesab.desabilitadas) ? slotDesab.desabilitadas : [];
                const estaDesabVar = desabList.includes(k);

                const leE = this._montarParLeituraEscritaPadrao('esc:' + k, refs);

                const uidE = '$_' + String(k).replace(/^\$_?/, '');
                const nmEl = dom('strong', { color: pac.editadasEscalares[k] !== undefined ? '#fbbf24' : '#f8fafc', fontFamily: 'Consolas, monospace', cursor: 'pointer' }, uidE);
                nmEl.title = 'Clique para editar, renomear ou unir ' + uidE;
                nmEl.addEventListener('click', (ev) => { ev.stopPropagation(); this._editandoVarEscalarNome = editandoEsta ? null : k; this.renderizar(); });

                const pillTp = this._pill(tpReal, '#020617', Array.isArray(v) ? '#38bdf8' : (typeof v === 'boolean' ? '#34d399' : (typeof v === 'number' ? '#facc15' : '#94a3b8')));

                const valStrInp = (typeof v === 'object' && v !== null) ? JSON.stringify(v) : String(v ?? '');
                const inpVal = document.createElement('input'); inpVal.type = 'text'; inpVal.value = valStrInp; inpVal.dataset.ideFocusId = 'var-esc-' + k;
                Object.assign(inpVal.style, { padding: '2px 5px', borderRadius: '4px', background: '#020617', color: '#f8fafc', border: '1px solid #334155', fontSize: '11px', fontFamily: 'Consolas, monospace', width: '100%', boxSizing: 'border-box' });
                const tipoCtrVar = typeof v === 'boolean' ? 'boolean' : (typeof v === 'number' ? 'numero' : ((Array.isArray(v) || (v !== null && typeof v === 'object')) ? 'json' : 'expressao_marca'));
                const IntVarE = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                if (IntVarE) IntVarE.anexarContratoCampo(inpVal, tipoCtrVar);
                inpVal.addEventListener('change', async () => {
                    const raw = inpVal.value; let nv = raw;
                    if (IntVarE) {
                        const rV = IntVarE.validarValorPorContrato(raw, tipoCtrVar);
                        if (!rV.ok) {
                            this.notificarCentral('erro', `Variável "${uidE}" rejeitada (${tipoCtrVar}): ${rV.erros[0]}`, { origem: 'salvar_variavel', codigo: 'CONTRATO_VAR' }); return;
                        }
                    }
                    if (typeof v === 'boolean') nv = (raw === 'true' || raw === '1');
                    else if (typeof v === 'number') nv = Number(raw.replace(',', '.'));
                    else if (Array.isArray(v) || (v !== null && typeof v === 'object')) { nv = JSON.parse(raw); }
                    this._garantirSlotVariaveisUsuario(ctx.id).escalares[k] = nv; await this.persistirTudo('Variável "' + uidE + '" atualizada.');
                });

                const btnDotE = this._microBtn(estaDesabVar ? '○' : '●', estaDesabVar ? 'Reativar variável' : 'Desabilitar variável', false, async (ev) => {
                    ev.stopPropagation();
                    const s = this._garantirSlotVariaveisUsuario(ctx.id);
                    if (!Array.isArray(s.desabilitadas)) s.desabilitadas = [];
                    if (s.desabilitadas.includes(k)) s.desabilitadas = s.desabilitadas.filter((x) => x !== k);
                    else s.desabilitadas.push(k);
                    await this.persistirTudo(`Variável "${uidE}" ${s.desabilitadas.includes(k) ? 'desabilitada' : 'reativada'}.`);
                }, estaDesabVar ? '#64748b' : '#34d399');

                const acs = dom('div', { display: 'inline-flex', gap: '3px' });
                acs.appendChild(this._microBtn('✎', 'Editar, renomear ou substituir por vínculo DOM', false, (ev) => { ev.stopPropagation(); this._editandoVarEscalarNome = editandoEsta ? null : k; this.renderizar(); }, '#38bdf8'));
                if (pac.editadasEscalares[k] !== undefined && pac.originaisEscalares[k] !== undefined) {
                    acs.appendChild(this._microBtn('↺', 'Restaurar padrão', false, async (ev) => { ev.stopPropagation(); delete this._garantirSlotVariaveisUsuario(ctx.id).escalares[k]; await this.persistirTudo('Padrão de "' + uidE + '" restaurado.'); }, '#fbbf24'));
                }
                acs.appendChild(this._microBtn('×', 'Remover variável', false, async (ev) => { ev.stopPropagation(); const s = this._garantirSlotVariaveisUsuario(ctx.id); delete s.escalares[k]; if (pac.originaisEscalares[k] !== undefined && !s.ocultas.includes(k)) s.ocultas.push(k); await this.persistirTudo('Variável "' + uidE + '" removida.'); }, '#fca5a5'));

                let painelEdicao = null;
                if (editandoEsta) {
                    painelEdicao = dom('div', { padding: '8px 28px 8px 8px', background: '#0f172a', border: '1px solid #38bdf8', borderRadius: '5px', display: 'flex', flexDirection: 'column', gap: '6px' });
                    this._anexarBotaoFecharCanto(painelEdicao, () => { this._editandoVarEscalarNome = null; this.renderizar(); }, 'Fechar edição');
                    const grEd = dom('div', { display: 'grid', gridTemplateColumns: '1.2fr 0.7fr 1.4fr auto', gap: '6px', alignItems: 'end' });
                    const iEdNm = this._inputIde('UID (novo = renomear | existente = unir | vínculo DOM = somente leitura)', k);
                    iEdNm.input.setAttribute('list', dlId);
                    const sEdTp = this._selectIde('Tipo', [{ valor: 'string', rotulo: 'string' }, { valor: 'number', rotulo: 'number' }, { valor: 'boolean', rotulo: 'boolean' }, { valor: 'list', rotulo: 'list' }, { valor: 'json', rotulo: 'json' }], tpSimples);
                    const iEdVl = this._inputIde('Valor Inicial', valStrInp);
                    const bEd = dom('div', { display: 'flex', gap: '4px' });
                    bEd.appendChild(this._btnIde('Salvar / Refatorar', '#059669', '#fff', async () => { await this._renomearOuFundirVariavelContexto(ctx, pac, k, iEdNm.input.value, sEdTp.select.value, iEdVl.input.value); }));
                    bEd.appendChild(this._btnIde('Cancelar', '#334155', '#e2e8f0', () => { this._editandoVarEscalarNome = null; this.renderizar(); }));
                    grEd.append(iEdNm.wrap, sEdTp.wrap, iEdVl.wrap, bEd);
                    painelEdicao.appendChild(grEd);
                }

                const abaixoEsc = painelEdicao && leE.abaixoEl
                    ? (() => { const dW = dom('div', { display: 'flex', flexDirection: 'column', gap: '4px' }); dW.append(leE.abaixoEl, painelEdicao); return dW; })()
                    : (painelEdicao || leE.abaixoEl);

                return {
                    chave: k,
                    bg: editandoEsta ? '#263548' : '#1e293b',
                    borda: editandoEsta ? '#38bdf8' : '#475569',
                    bordaEsq: '#a3e635',
                    opacidade: estaDesabVar ? '0.48' : '1',
                    diag: diagE,
                    acimaEl: leE.acimaEl,
                    abaixoEl: abaixoEsc,
                    celulas: {
                        hier: leE.parEl,
                        diag: this._criarBotaoDiagnosticoSimbolo(diagE, () => { this._editandoVarEscalarNome = k; this.renderizar(); }),
                        status: btnDotE,
                        uid: nmEl,
                        tipo: pillTp,
                        valor: inpVal,
                        acoes: acs
                    }
                };
            });
            secE.appendChild(this._renderizarGradeEntidadesPadronizada({
                itens: linhasEsc,
                mostrarCabecalho: true,
                colunas: [
                    { id: 'hier', titulo: 'L / E', largura: '96px', obrigatoria: true },
                    { id: 'diag', titulo: '', largura: '22px' },
                    { id: 'status', titulo: '', largura: '24px', obrigatoria: true },
                    { id: 'uid', titulo: 'UID $_', minCh: 16, maxCh: 34, obrigatoria: true },
                    { id: 'tipo', titulo: 'Tipo', largura: '80px', obrigatoria: true },
                    { id: 'valor', titulo: 'Valor Inicial', flex: true, minPx: 180, peso: 1.5, obrigatoria: true },
                    { id: 'acoes', titulo: 'Ações', largura: 'auto', obrigatoria: true }
                ]
            }));
            area.appendChild(secE);
        }
        _mapearUsosMatrizContexto(ctx, idMatriz, colOpc = '') {
            const idM = String(idMatriz || '').trim();
            const col = String(colOpc || '').trim();
            const usos = [];
            if (!idM || !ctx) return usos;
            const escM = idM.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const escC = col ? col.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
            const rxMat = new RegExp(`(?:table\\.|this\\.)${escM}(?![A-Za-z0-9_$-])`);
            const rxColMap = col ? new RegExp(`(?:^|,)\\s*${escC}\\s*:`) : null;
            const rxColProp = col ? new RegExp(`${escM}\\[[^\\]]*\\]\\.${escC}(?![A-Za-z0-9_$-])`) : null;

            this.obterComandosContexto(ctx).forEach((cmd) => {
                if (!cmd) return;
                let qtd = 0;
                let camPrim = '';
                const varrer = (lista, camBase) => {
                    if (!Array.isArray(lista)) return;
                    lista.forEach((p, idx) => {
                        if (!p || typeof p !== 'object') return;
                        const cam = camBase.concat([idx]);
                        const ac = String(p.acao || p.tipo || '').toUpperCase();
                        let bateu = false;
                        if (ac === 'TABLE_LOOKUP' && (!p.tabela || p.tabela === idM)) {
                            if (!col) bateu = true;
                            else if (p.colunaBusca === col || (rxColMap && rxColMap.test(String(p.mapearColunas || '')))) bateu = true;
                        }
                        ['fx', 'expressao', 'expressaoLista'].forEach((cf) => {
                            if (typeof p[cf] === 'string') {
                                if (!col && rxMat.test(p[cf])) bateu = true;
                                else if (col && rxColProp && rxColProp.test(p[cf])) bateu = true;
                            }
                        });
                        if (bateu) { qtd++; if (!camPrim) camPrim = JSON.stringify(cam); }
                        if (Array.isArray(p.passos)) varrer(p.passos, cam.concat(['passos']));
                        if (Array.isArray(p.entao)) varrer(p.entao, cam.concat(['entao']));
                        if (Array.isArray(p.senao)) varrer(p.senao, cam.concat(['senao']));
                        if (Array.isArray(p.tentar)) varrer(p.tentar, cam.concat(['tentar']));
                        if (Array.isArray(p.capturar)) varrer(p.capturar, cam.concat(['capturar']));
                        if (Array.isArray(p.ramos)) p.ramos.forEach((rm, ir) => varrer(rm, cam.concat(['ramos', ir])));
                        if (Array.isArray(p.casos)) p.casos.forEach((cs, ic) => varrer(cs && cs.passos, cam.concat(['casos', ic, 'passos'])));
                    });
                };
                varrer(cmd.passos || [], []);
                if (qtd > 0) usos.push({ id: cmd.id, rotulo: cmd.nome || cmd.id, qtd, caminhoPrimeiro: camPrim });
            });
            return usos;
        }

        _substituirReferenciaMatrizOuColunaContexto(ctx, tabelaAlvo, opcoes = {}) {
            const idM = String(tabelaAlvo || '').trim();
            const novoId = String(opcoes.novoIdMatriz || '').trim();
            const colAnt = String(opcoes.colAntiga || '').trim();
            const colNov = String(opcoes.colNova || '').trim();
            let comandosAlterados = 0;
            let totalSubstituicoes = 0;
            if (!idM || !ctx) return { comandosAlterados, totalSubstituicoes };
            const escM = idM.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const escCA = colAnt ? colAnt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';

            const varrerSub = (lista) => {
                let alt = false;
                if (!Array.isArray(lista)) return false;
                lista.forEach((p) => {
                    if (!p || typeof p !== 'object') return;
                    const ac = String(p.acao || p.tipo || '').toUpperCase();
                    if (ac === 'TABLE_LOOKUP' && (!p.tabela || p.tabela === idM)) {
                        if (novoId && p.tabela === idM) { p.tabela = novoId; alt = true; totalSubstituicoes++; }
                        if (colAnt && colNov) {
                            if (p.colunaBusca === colAnt) { p.colunaBusca = colNov; alt = true; totalSubstituicoes++; }
                            if (typeof p.mapearColunas === 'string') {
                                const nvM = p.mapearColunas.replace(new RegExp(`(^|,)(\\s*)${escCA}(\\s*:)`, 'g'), `$1$2${colNov}$3`);
                                if (nvM !== p.mapearColunas) { p.mapearColunas = nvM; alt = true; totalSubstituicoes++; }
                            }
                        }
                    }
                    ['fx', 'expressao', 'expressaoLista'].forEach((cf) => {
                        if (typeof p[cf] !== 'string') return;
                        let s = p[cf];
                        if (novoId) s = s.replace(new RegExp(`(table\\.|this\\.)${escM}(?![A-Za-z0-9_$-])`, 'g'), `$1${novoId}`);
                        if (colAnt && colNov) {
                            s = s.replace(new RegExp(`(${escM}\\[[^\\]]*\\]\\.)` + escCA + `(?![A-Za-z0-9_$-])`, 'g'), `$1${colNov}`);
                            s = s.replace(new RegExp(`(table\\.${escM}\\.lookup\\(\\s*["'])` + escCA + `(["'])`, 'g'), `$1${colNov}$2`);
                        }
                        if (s !== p[cf]) { p[cf] = s; alt = true; totalSubstituicoes++; }
                    });
                    if (Array.isArray(p.passos) && varrerSub(p.passos)) alt = true;
                    if (Array.isArray(p.entao) && varrerSub(p.entao)) alt = true;
                    if (Array.isArray(p.senao) && varrerSub(p.senao)) alt = true;
                    if (Array.isArray(p.tentar) && varrerSub(p.tentar)) alt = true;
                    if (Array.isArray(p.capturar) && varrerSub(p.capturar)) alt = true;
                    if (Array.isArray(p.ramos)) p.ramos.forEach((rm) => { if (varrerSub(rm)) alt = true; });
                    if (Array.isArray(p.casos)) p.casos.forEach((cs) => { if (cs && varrerSub(cs.passos)) alt = true; });
                });
                return alt;
            };

            this.obterComandosContexto(ctx).forEach((cmdOrig) => {
                const cp = clonar(cmdOrig);
                if (varrerSub(cp.passos || [])) {
                    comandosAlterados++;
                    const idxU = (this.comandosUsuario || []).findIndex((c) => c && c.id === cp.id);
                    if (idxU >= 0) this.comandosUsuario[idxU] = cp;
                    else { this.comandosOverrides = this.comandosOverrides || {}; this.comandosOverrides[cp.id] = cp; }
                    if (this.cacheRascunhosCmd && this.cacheRascunhosCmd[cp.id]) this.cacheRascunhosCmd[cp.id] = clonar(cp);
                }
            });
            return { comandosAlterados, totalSubstituicoes };
        }
        _renderSecaoMatrizes(area, ctx, pac, q) {
            const secM = dom('div', { marginBottom: '12px' });
            const idsM = Object.keys(pac.matrizes);
            if (!this.matrizSelecionadaId || !pac.matrizes[this.matrizSelecionadaId]) this.matrizSelecionadaId = idsM[0] || '';
            if (this.rascunhoNovaMatriz) {
                const rm = this.rascunhoNovaMatriz;
                const fm = dom('div', { display: 'grid', gridTemplateColumns: '1fr 0.9fr 1.8fr auto', gap: '6px', alignItems: 'end', padding: '8px 28px 8px 8px', marginBottom: '6px', background: '#0f172a', border: '1px solid #6366f1', borderRadius: '6px' });
                this._anexarBotaoFecharCanto(fm, () => { this.rascunhoNovaMatriz = null; this.renderizar(); }, 'Fechar');
                const iMid = this._inputIde('UID', rm.id);
                const sModM = this._selectIde('Modelo', [{ valor: 'tabela', rotulo: 'Matriz 2D (Tabela)' }, { valor: 'nomeada', rotulo: 'Matriz Nomeada / N-D (Rótulos)' }], rm.modelo || 'tabela');
                const iCols = this._inputIde('Colunas ou Rótulos das Dimensões (vírgula)', rm.colunas);
                const bm = dom('div', { display: 'flex', gap: '4px' });
                bm.appendChild(this._btnIde('Criar Matriz', '#4f46e5', '#fff', async () => {
                    const idM = iMid.input.value.trim().replace(/^this\./, '').replace(/\s+/g, '_'), cols = iCols.input.value.split(',').map((c) => c.trim()).filter(Boolean);
                    if (!idM || cols.length === 0) return;
                    if (sModM.select.value === 'nomeada') {
                        this._garantirSlotVariaveisUsuario(ctx.id).escalares[idM] = { __matrizNomeada: true, dimensoes: cols, dados: { [cols[0] + '_1']: { [cols[1] || 'Valor']: '' } } };
                        this.abaVariaveisAtiva = 'escalares';
                    } else {
                        const lin0 = {}; cols.forEach((c) => { lin0[c] = ''; });
                        this._garantirSlotVariaveisUsuario(ctx.id).matrizes[idM] = [lin0]; this.matrizSelecionadaId = idM;
                    }
                    this.rascunhoNovaMatriz = null; await this.persistirTudo('Matriz "' + idM + '" criada!');
                }));
                bm.appendChild(this._btnIde('×', '#334155', '#e2e8f0', () => { this.rascunhoNovaMatriz = null; this.renderizar(); }));
                fm.appendChild(iMid.wrap); fm.appendChild(sModM.wrap); fm.appendChild(iCols.wrap); fm.appendChild(bm); secM.appendChild(fm);
            }
            const cabM = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' });
            const esqM = dom('div', { display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' });
            esqM.appendChild(dom('strong', { color: '#2dd4bf', fontSize: '12px' }, '📊 Matrizes 2D (' + idsM.length + ')'));
            esqM.appendChild(this._btnIde('+ Matriz 2D', '#4f46e5', '#ffffff', () => { this.rascunhoNovaMatriz = { id: 'matriz_' + Date.now().toString(36).slice(-3), colunas: 'Chave, Valor, Ativo' }; this.renderizar(); }));
            cabM.appendChild(esqM);
            if (idsM.length > 0) {
                const linhasMat = idsM.map((idM) => {
                    const arrM = Array.isArray(pac.matrizes[idM]) ? pac.matrizes[idM] : [];
                    const colsM = arrM.length > 0 ? Object.keys(arrM[0]) : [];
                    const usosM = this._mapearUsosMatrizContexto(ctx, idM);
                    const chHM = 'mat:' + idM;
                    const grpHM = this._criarParHierarquiaGenerico(chHM, usosM.length, 0, `Consultada em ${usosM.length} comando(s)`, 'Escritas/adições', { simbEsq: 'L', simbDir: 'E' });
                    const acimaM = this._hierarquiaExpandidaPadrao && this._hierarquiaExpandidaPadrao[chHM + ':p']
                        ? this._criarPainelRefsHierarquia('pai', 'Usada em', usosM.map((u) => ({
                            rotulo: `⚡ ${String(u.id || u.rotulo).replace(/\(\)\s*$/, '')}() (${u.qtd}x)`,
                            cor: '#2dd4bf',
                            onClick: () => { if (u.caminhoPrimeiro) this.caminhoLinhaSelecionada = u.caminhoPrimeiro; this.abrirItemEmAba('editor_comando', u.id, u.id + '()'); }
                        }))) : null;
                    const selecionadaM = this.matrizSelecionadaId === idM;
                    return {
                        chave: idM,
                        bg: selecionadaM ? '#134e4a' : '#1e293b',
                        borda: selecionadaM ? '#14b8a6' : '#334155',
                        bordaEsq: '#2dd4bf',
                        acimaEl: acimaM,
                        onClick: () => { this.matrizSelecionadaId = idM; this._editandoColunaMatriz = null; this._rascunhoNovaColunaMatriz = false; this.renderizar(); },
                        celulas: {
                            hier: grpHM,
                            uid: dom('strong', { color: '#5eead4', fontFamily: 'Consolas, monospace' }, '##_' + idM),
                            dim: this._pill(`${arrM.length} lin × ${colsM.length} col`, '#020617', '#99f6e4'),
                            descricao: colsM.join(', ')
                        }
                    };
                });
                secM.appendChild(this._renderizarGradeEntidadesPadronizada({
                    itens: linhasMat,
                    mostrarCabecalho: true,
                    colunas: [
                        { id: 'hier', titulo: 'L / E', largura: '96px', obrigatoria: true },
                        { id: 'uid', titulo: 'UID ##_', minCh: 14, maxCh: 28, obrigatoria: true },
                        { id: 'dim', titulo: 'Dimensões', largura: '115px', obrigatoria: true },
                        { id: 'descricao', titulo: 'Colunas', prioridadeBaixa: true, minPx: 90, peso: 1 }
                    ]
                }));
            }
            if (this.matrizSelecionadaId && pac.matrizes[this.matrizSelecionadaId]) {
                const idSel = this.matrizSelecionadaId;
                const matAt = pac.matrizes[idSel], colsAt = matAt.length > 0 ? Object.keys(matAt[0]) : ['Chave', 'Valor'];
                const dirM = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
                dirM.appendChild(this._btnIde('+ Nova Linha', '#0369a1', '#fff', async () => { const nova = {}; colsAt.forEach((c) => { nova[c] = ''; }); const cp = clonar(matAt); cp.push(nova); this._garantirSlotVariaveisUsuario(ctx.id).matrizes[idSel] = cp; await this.persistirTudo('Linha adicionada.'); }));
                dirM.appendChild(this._btnIde('+ Nova Coluna', '#0f766e', '#fff', () => { this._rascunhoNovaColunaMatriz = !this._rascunhoNovaColunaMatriz; this._editandoColunaMatriz = null; this.renderizar(); }));
                dirM.appendChild(this._btnIde('✎ Renomear Matriz', '#1e293b', '#7dd3fc', async () => {
                    const nv = window.prompt('Novo nome da Matriz 2D (todas as referências no código serão atualizadas):', idSel);
                    const limpo = String(nv || '').trim().replace(/^this\./, '').replace(/\s+/g, '_');
                    if (!limpo || limpo === idSel) return;
                    if (pac.matrizes[limpo]) { window.alert('Já existe uma matriz com o nome "' + limpo + '".'); return; }
                    const refRes = this._substituirReferenciaMatrizOuColunaContexto(ctx, idSel, { novoIdMatriz: limpo });
                    const slotM = this._garantirSlotVariaveisUsuario(ctx.id);
                    slotM.matrizes[limpo] = clonar(matAt);
                    slotM.matrizes[idSel] = null;
                    this.matrizSelecionadaId = limpo;
                    await this.persistirTudo(`Matriz "${idSel}" renomeada para "${limpo}" (${refRes.totalSubstituicoes} ref. atualizadas).`);
                }));
                dirM.appendChild(this._btnIde('🗑️ Excluir Matriz', '#7f1d1d', '#fecaca', async () => {
                    const usosM = this._mapearUsosMatrizContexto(ctx, idSel);
                    if (usosM.length > 0 && !window.confirm(`A matriz "${idSel}" é usada em ${usosM.length} comando(s). Deseja realmente excluir?`)) return;
                    this._garantirSlotVariaveisUsuario(ctx.id).matrizes[idSel] = null; this.matrizSelecionadaId = '';
                    await this.persistirTudo('Matriz "' + idSel + '" removida.');
                }));
                cabM.appendChild(dirM); secM.appendChild(cabM);

                // Uso Marca + Onde e usada (chips clicaveis)
                const usosMat = this._mapearUsosMatrizContexto(ctx, idSel);
                const barUsoM = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center', fontSize: '10.5px', color: '#94a3b8', fontFamily: 'Consolas, monospace', marginBottom: '5px' });
                barUsoM.appendChild(dom('span', {}, 'Uso Marca: table.' + idSel + '.lookup("' + colsAt[0] + '", "${this.value}", operator="contains") | this.' + idSel + '[0].' + colsAt[0]));
                if (usosMat.length > 0) {
                    barUsoM.appendChild(dom('strong', { color: '#cbd5e1', marginLeft: '6px' }, 'Usada em:'));
                    usosMat.forEach((u) => {
                        const bt = dom('button', { background: '#0f172a', color: '#7dd3fc', border: '1px solid #334155', borderRadius: '3px', padding: '0 5px', fontSize: '10px', cursor: 'pointer', maxWidth: '125px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, `⚡ ${u.rotulo} (${u.qtd})`); bt.title = ` ${u.rotulo} (${u.qtd} ref.)`;
                        bt.type = 'button';
                        bt.addEventListener('click', () => { if (u.caminhoPrimeiro) this.caminhoLinhaSelecionada = u.caminhoPrimeiro; this.abrirItemEmAba('editor_comando', u.id, u.rotulo || u.id); });
                        barUsoM.appendChild(bt);
                    });
                }
                secM.appendChild(barUsoM);

                // Form + Nova Coluna
                if (this._rascunhoNovaColunaMatriz) {
                    const fc = dom('div', { display: 'grid', gridTemplateColumns: '1.2fr 0.7fr 1fr auto', gap: '6px', alignItems: 'end', padding: '7px 28px 7px 7px', marginBottom: '6px', background: '#0f172a', border: '1px solid #0f766e', borderRadius: '5px' });
                    this._anexarBotaoFecharCanto(fc, () => { this._rascunhoNovaColunaMatriz = false; this.renderizar(); }, 'Fechar');
                    const iCn = this._inputIde('Nome da Nova Coluna', 'NovaColuna');
                    const sCt = this._selectIde('Tipo', [{ valor: 'string', rotulo: 'Texto (string)' }, { valor: 'number', rotulo: 'Número (number)' }, { valor: 'boolean', rotulo: 'Booleano (true/false)' }], 'string');
                    const iCv = this._inputIde('Valor Padrão', '');
                    const bc = dom('div', { display: 'flex', gap: '4px' });
                    bc.appendChild(this._btnIde('Adicionar', '#059669', '#fff', async () => {
                        const nmC = iCn.input.value.trim().replace(/\s+/g, '_');
                        if (!nmC || colsAt.includes(nmC)) { window.alert('Nome de coluna inválido ou já existente.'); return; }
                        const tpC = sCt.select.value; let vPad = iCv.input.value;
                        if (tpC === 'number') vPad = Number(vPad) || 0; else if (tpC === 'boolean') vPad = (vPad === 'true' || vPad === '1');
                        const cp = clonar(matAt); cp.forEach((r) => { r[nmC] = vPad; });
                        this._garantirSlotVariaveisUsuario(ctx.id).matrizes[idSel] = cp;
                        this._rascunhoNovaColunaMatriz = false;
                        await this.persistirTudo(`Coluna "${nmC}" adicionada em "${idSel}".`);
                    }));
                    bc.appendChild(this._btnIde('×', '#334155', '#e2e8f0', () => { this._rascunhoNovaColunaMatriz = false; this.renderizar(); }));
                    fc.appendChild(iCn.wrap); fc.appendChild(sCt.wrap); fc.appendChild(iCv.wrap); fc.appendChild(bc);
                    secM.appendChild(fc);
                }

                // Form Editar / Renomear / Excluir Coluna (refatora em todo o codigo!)
                if (this._editandoColunaMatriz && this._editandoColunaMatriz.matrizId === idSel && colsAt.includes(this._editandoColunaMatriz.coluna)) {
                    const colAlvo = this._editandoColunaMatriz.coluna;
                    const amostraVal = matAt.length > 0 ? matAt[0][colAlvo] : '';
                    const tpAtualC = typeof amostraVal === 'boolean' ? 'boolean' : (typeof amostraVal === 'number' ? 'number' : 'string');
                    const feC = dom('div', { display: 'grid', gridTemplateColumns: '1.3fr 0.7fr auto', gap: '6px', alignItems: 'end', padding: '7px 28px 7px 7px', marginBottom: '6px', background: '#0f172a', border: '1px solid #38bdf8', borderRadius: '5px' });
                    this._anexarBotaoFecharCanto(feC, () => { this._editandoColunaMatriz = null; this.renderizar(); }, 'Fechar');
                    const iEdC = this._inputIde(`Renomear Coluna "${colAlvo}" (refatora em todo o código)`, colAlvo);
                    const sEdCt = this._selectIde('Tipo', [{ valor: 'string', rotulo: 'Texto (string)' }, { valor: 'number', rotulo: 'Número (number)' }, { valor: 'boolean', rotulo: 'Booleano (true/false)' }], tpAtualC);
                    const bEdC = dom('div', { display: 'flex', gap: '4px' });
                    bEdC.appendChild(this._btnIde('Salvar / Refatorar', '#059669', '#fff', async () => {
                        const nvC = iEdC.input.value.trim().replace(/\s+/g, '_');
                        if (!nvC) return;
                        if (nvC !== colAlvo && colsAt.includes(nvC)) { window.alert('Já existe uma coluna com o nome "' + nvC + '".'); return; }
                        const nvTp = sEdCt.select.value;
                        const cp = matAt.map((r) => {
                            const nr = {};
                            Object.keys(r).forEach((kR) => {
                                const chDest = (kR === colAlvo) ? nvC : kR;
                                let vlR = r[kR];
                                if (kR === colAlvo) {
                                    if (nvTp === 'boolean') vlR = (vlR === true || vlR === 'true' || vlR === '1');
                                    else if (nvTp === 'number') vlR = Number(vlR) || 0;
                                    else vlR = String(vlR ?? '');
                                }
                                nr[chDest] = vlR;
                            });
                            return nr;
                        });
                        let refMsg = '';
                        if (nvC !== colAlvo) {
                            const rSub = this._substituirReferenciaMatrizOuColunaContexto(ctx, idSel, { colAntiga: colAlvo, colNova: nvC });
                            refMsg = ` (${rSub.totalSubstituicoes} ref. atualizadas em ${rSub.comandosAlterados} comando(s))`;
                        }
                        this._garantirSlotVariaveisUsuario(ctx.id).matrizes[idSel] = cp;
                        this._editandoColunaMatriz = null;
                        await this.persistirTudo(`Coluna "${colAlvo}" -> "${nvC}" salva${refMsg}.`);
                    }));
                    bEdC.appendChild(this._btnIde('🗑️ Excluir Coluna', '#7f1d1d', '#fecaca', async () => {
                        if (colsAt.length <= 1) { window.alert('A matriz precisa manter pelo menos 1 coluna.'); return; }
                        const usosCol = this._mapearUsosMatrizContexto(ctx, idSel, colAlvo);
                        if (!window.confirm(`Excluir a coluna "${colAlvo}" de "${idSel}"?${usosCol.length > 0 ? `\n\n⚠ Atenção: esta coluna é referenciada em ${usosCol.length} comando(s)!` : ''}`)) return;
                        const cp = clonar(matAt); cp.forEach((r) => { delete r[colAlvo]; });
                        this._garantirSlotVariaveisUsuario(ctx.id).matrizes[idSel] = cp;
                        this._editandoColunaMatriz = null;
                        await this.persistirTudo(`Coluna "${colAlvo}" removida.`);
                    }));
                    bEdC.appendChild(this._btnIde('Cancelar', '#334155', '#e2e8f0', () => { this._editandoColunaMatriz = null; this.renderizar(); }));
                    feC.appendChild(iEdC.wrap); feC.appendChild(sEdCt.wrap); feC.appendChild(bEdC);
                    secM.appendChild(feC);
                }

                const tb = dom('table', { width: '100%', borderCollapse: 'collapse', fontFamily: 'Consolas, monospace', fontSize: '11px' });
                const trH = dom('tr', { background: '#1e293b', color: '#38bdf8' }); trH.appendChild(dom('th', { padding: '4px 6px', textAlign: 'left', width: '34px' }, '#'));
                colsAt.forEach((c) => {
                    const ativaCol = this._editandoColunaMatriz && this._editandoColunaMatriz.matrizId === idSel && this._editandoColunaMatriz.coluna === c;
                    const th = dom('th', { padding: '4px 6px', textAlign: 'left', cursor: 'pointer', background: ativaCol ? '#0369a1' : 'transparent', color: ativaCol ? '#ffffff' : '#38bdf8', whiteSpace: 'nowrap' }, `${c} ✎`);
                    th.title = `Clique para renomear, alterar tipo ou excluir a coluna "${c}" (refatora em todo o código)`;
                    th.addEventListener('click', () => {
                        this._rascunhoNovaColunaMatriz = false;
                        this._editandoColunaMatriz = ativaCol ? null : { matrizId: idSel, coluna: c };
                        this.renderizar();
                    });
                    trH.appendChild(th);
                });
                trH.appendChild(dom('th', { padding: '4px 6px', width: '34px' }, '')); tb.appendChild(trH);
                matAt.forEach((rowObj, idxR) => {
                    if (q && !colsAt.some((c) => String(rowObj[c] ?? '').toLowerCase().includes(q))) return;
                    const tr = dom('tr', { borderBottom: '1px solid #1e293b' }); tr.appendChild(dom('td', { padding: '3px 6px', color: '#64748b' }, String(idxR)));
                    colsAt.forEach((c) => {
                        const td = dom('td', { padding: '2px 4px' }), valC = rowObj[c];
                        if (typeof valC === 'boolean') { const chk = document.createElement('input'); chk.type = 'checkbox'; chk.checked = valC; chk.addEventListener('change', async () => { const cp = clonar(matAt); cp[idxR][c] = chk.checked; this._garantirSlotVariaveisUsuario(ctx.id).matrizes[idSel] = cp; await this.persistirTudo(''); }); td.appendChild(chk); }
                        else { const sValC = String(valC ?? ''); const ic = document.createElement('input'); ic.type = 'text'; ic.value = sValC; ic.size = Math.max(4, Math.min(44, sValC.length + 2)); Object.assign(ic.style, { width: '100%', minWidth: '48px', padding: '2px 5px', background: '#020617', color: '#f8fafc', border: '1px solid #1e293b', borderRadius: '3px', fontSize: '11px', fontFamily: 'Consolas, monospace', boxSizing: 'border-box' }); ic.addEventListener('input', () => { ic.size = Math.max(4, Math.min(44, ic.value.length + 2)); }); ic.addEventListener('change', async () => { const cp = clonar(matAt); cp[idxR][c] = typeof valC === 'number' ? (Number(ic.value) || 0) : ic.value; this._garantirSlotVariaveisUsuario(ctx.id).matrizes[idSel] = cp; await this.persistirTudo(''); }); td.appendChild(ic); }
                        tr.appendChild(td);
                    });
                    const tdX = dom('td', { padding: '2px 4px', textAlign: 'center' }); tdX.appendChild(this._microBtn('×', 'Remover linha', false, async () => { const cp = clonar(matAt); cp.splice(idxR, 1); this._garantirSlotVariaveisUsuario(ctx.id).matrizes[idSel] = cp; await this.persistirTudo('Linha removida.'); }, '#fca5a5')); tr.appendChild(tdX); tb.appendChild(tr);
                });
                secM.appendChild(tb);
            } else { secM.appendChild(cabM); secM.appendChild(dom('div', { fontSize: '11px', color: '#64748b', fontStyle: 'italic' }, 'Nenhuma matriz 2D cadastrada neste contexto.')); }
            area.appendChild(secM);
        }
        _executarBuscaGlobal(ctx, consultaBruta) {
            const q = String(consultaBruta || '').trim();
            if (!q) return [];
            let testador = null;
            if (q.startsWith('/') && q.lastIndexOf('/') > 0) {
                const pU = q.lastIndexOf('/');
                try { const rx = new RegExp(q.slice(1, pU), q.slice(pU + 1) || 'i'); testador = (txt) => rx.test(String(txt || '')); } catch (_) { }
            }
            if (!testador && q.includes('*')) {
                try { const rx = new RegExp(q.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'), 'i'); testador = (txt) => rx.test(String(txt || '')); } catch (_) { }
            }
            if (!testador) {
                const termos = q.toLowerCase().split(/\s+/).filter(Boolean);
                testador = (txt) => { const low = String(txt || '').toLowerCase(); return termos.every((t) => low.includes(t)); };
            }
            const res = [];
            (ctx.subtelas || []).forEach((st) => {
                const blob = [st.id, st.nome, (st.rotas || []).join(' ')].join(' ');
                if (testador(blob)) res.push({ tipo: 'Subtela', iface: st.id, rotulo: st.nome || st.id, detalhe: (st.rotas || [])[0] || '', ir: () => this.navegarPara({ tipo: 'subtelas' }) });
            });
            const objs = this.obterObjetosContexto(ctx);
            Object.keys(objs).forEach((id) => {
                const o = objs[id], sels = this.normalizarSeletores(o).map((s) => s.expressao).join(' ');
                if (testador([id, o.subtelaId, o.descricao, sels].join(' '))) {
                    res.push({ tipo: 'Objeto DOM', iface: o.subtelaId || 'geral', rotulo: '@' + id, detalhe: sels.slice(0, 70), ir: () => this.abrirItemEmAba('editor_objeto', id, id) });
                }
            });
            const pac = this._obterPacoteVariaveisContexto(ctx);
            Object.keys(pac.escalares).forEach((kv) => {
                const valS = JSON.stringify(pac.escalares[kv]);
                if (testador(kv + ' ' + valS)) res.push({ tipo: 'Variável', iface: 'Variáveis & Matrizes', rotulo: 'this.' + kv, detalhe: valS.slice(0, 70), ir: () => { this.abaVariaveisAtiva = 'escalares'; this.navegarPara({ tipo: 'variaveis' }); } });
            });
            Object.keys(pac.matrizes).forEach((km) => {
                if (testador(km + ' ' + JSON.stringify(pac.matrizes[km]))) res.push({ tipo: 'Matriz', iface: 'Matrizes 2D', rotulo: km, detalhe: pac.matrizes[km].length + ' linhas', ir: () => { this.abaVariaveisAtiva = 'matrizes'; this.matrizSelecionadaId = km; this.navegarPara({ tipo: 'variaveis' }); } });
            });
            this.obterComandosContexto(ctx).forEach((cmd) => {
                if (testador([cmd.id, cmd.nome, cmd.gatilho, cmd.subtelaId].join(' '))) {
                    res.push({ tipo: 'Rotina', iface: cmd.subtelaId || 'geral', rotulo: cmd.nome || cmd.id, detalhe: 'gatilho: ' + (cmd.gatilho || 'manual'), ir: () => this.abrirItemEmAba('editor_comando', cmd.id, cmd.nome || cmd.id) });
                }
                (cmd.passos || []).forEach((p, idxP) => {
                    const j = JSON.stringify(p);
                    if (testador(j)) {
                        res.push({ tipo: 'Nó #' + (idxP + 1), iface: (cmd.subtelaId || 'geral') + ' -> ' + cmd.id, rotulo: (p.acao || 'STEP') + ' ' + (p.objeto || p.variavel || p.subfluxo || ''), detalhe: j.slice(0, 65), ir: () => { this.abrirItemEmAba('editor_comando', cmd.id, cmd.nome || cmd.id); this.caminhoLinhaSelecionada = [idxP]; this.caminhoLinhaEditando = [idxP]; this.renderizar(); } });
                    }
                });
            });
            return res;
        }

        _renderizarPainelBuscaGlobal(ctx) {
            const box = dom('div', { marginBottom: '10px', padding: '8px 10px', background: '#0b172a', border: '1px solid #0d9488', borderRadius: '6px' });
            const topo = dom('div', { display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap' });
            topo.appendChild(dom('strong', { color: '#5eead4', fontSize: '12px' }, '🔎 Procurar Global (Índice Persistente):'));
            const inp = dom('input', { flex: '1', minWidth: '240px', padding: '4px 8px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11.5px', fontFamily: 'Consolas, monospace' });
            inp.placeholder = 'Palavra, múltiplas palavras, curinga (alguma*coisa) ou /regex/i...';
            inp.value = this.termoBuscaGlobal || ''; inp.dataset.ideFocusId = 'busca-global-studio';
            inp.addEventListener('input', () => { this.termoBuscaGlobal = inp.value; this.renderizar(); });
            topo.appendChild(inp);
            const achados = this._executarBuscaGlobal(ctx, this.termoBuscaGlobal);
            topo.appendChild(this._pill(achados.length + ' ocorrência(s)', '#020617', '#5eead4'));
            topo.appendChild(this._microBtn('×', 'Fechar índice de procura', false, () => { this.painelBuscaGlobalAberto = false; this.renderizar(); }, '#fca5a5'));
            box.appendChild(topo);
            if (this.termoBuscaGlobal && achados.length === 0) {
                box.appendChild(dom('div', { fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }, 'Nenhuma correspondência encontrada para "' + this.termoBuscaGlobal + '".'));
            } else if (achados.length > 0) {
                const lista = dom('div', { maxHeight: '190px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '3px' });
                achados.slice(0, 80).forEach((it) => {
                    const row = dom('div', { display: 'grid', gridTemplateColumns: '88px 165px minmax(140px, 1fr) minmax(140px, 1.3fr)', gap: '6px', alignItems: 'center', padding: '3px 7px', background: '#020617', border: '1px solid #1e293b', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontFamily: 'Consolas, monospace' });
                    row.title = 'Clique para abrir mantendo este índice de procura visível';
                    row.addEventListener('mouseenter', () => { row.style.borderColor = '#14b8a6'; });
                    row.addEventListener('mouseleave', () => { row.style.borderColor = '#1e293b'; });
                    row.addEventListener('click', () => it.ir());
                    row.appendChild(this._pill(it.tipo, '#0f172a', '#38bdf8'));
                    row.appendChild(dom('span', { color: '#fbbf24', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, '📍 ' + it.iface));
                    row.appendChild(dom('strong', { color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, it.rotulo));
                    row.appendChild(dom('span', { color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, it.detalhe));
                    lista.appendChild(row);
                });
                box.appendChild(lista);
            }
            return box;
        }

        /* ADR-088 (1b): Gestão completa de Constantes Imutáveis (`💎`) diretamente na aba Variáveis do Studio */
        _renderSecaoConstantes(area, ctx, q) {
            if (!ctx.constantesContexto || typeof ctx.constantesContexto !== 'object') ctx.constantesContexto = {};
            const mapaC = ctx.constantesContexto;
            const chaves = Object.keys(mapaC).filter((k) => !q || `${k} ${(mapaC[k] && mapaC[k].valor) ?? ''} ${(mapaC[k] && mapaC[k].descricao) || ''}`.toLowerCase().includes(q)).sort();

            const secC = dom('div', { marginBottom: '12px' });
            const cabC = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '6px', padding: '5px 8px', background: '#0f172a', borderRadius: '6px', borderLeft: '3px solid #f472b6' });
            cabC.appendChild(dom('strong', { color: '#f472b6', fontSize: '12px' }, '💎 Constantes Imutáveis (' + chaves.length + ')'));

            const acsC = dom('div', { display: 'flex', gap: '5px', alignItems: 'center' });
            acsC.appendChild(this._btnIde('+ Nova Constante', '#9d174d', '#ffffff', () => {
                this._formNovaConstanteAberto = !this._formNovaConstanteAberto;
                this.renderizar();
            }));
            cabC.appendChild(acsC);
            secC.appendChild(cabC);

            if (this._formNovaConstanteAberto) {
                const frm = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center', padding: '6px 8px', marginBottom: '6px', background: '#1e1b4b', border: '1px solid #db2777', borderRadius: '5px' });
                const iNm = dom('input', { padding: '3px 6px', borderRadius: '4px', border: '1px solid #475569', background: '#020617', color: '#f8fafc', fontSize: '11px', width: '130px' });
                iNm.placeholder = 'Nome (ex: LIMITE_DIAS)';
                const sTp = dom('select', { padding: '3px 6px', borderRadius: '4px', border: '1px solid #475569', background: '#020617', color: '#f8fafc', fontSize: '11px' });
                ['string', 'number', 'boolean', 'json'].forEach((t) => { const o = document.createElement('option'); o.value = t; o.textContent = t; sTp.appendChild(o); });
                const iVl = dom('input', { padding: '3px 6px', borderRadius: '4px', border: '1px solid #475569', background: '#020617', color: '#f8fafc', fontSize: '11px', flex: '1', minWidth: '110px' });
                iVl.placeholder = 'Valor imutável';
                const iDs = dom('input', { padding: '3px 6px', borderRadius: '4px', border: '1px solid #475569', background: '#020617', color: '#f8fafc', fontSize: '11px', flex: '1', minWidth: '110px' });
                iDs.placeholder = 'Descrição opcional';
                frm.append(iNm, sTp, iVl, iDs, this._btnIde('✓ Salvar Constante', '#059669', '#ffffff', async () => {
                    const nm = String(iNm.value || '').trim().replace(/^(?:&_?|\$_?)/, '');
                    if (!nm) return;
                    const tp = sTp.value || 'string';
                    const IntCst = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                    if (IntCst) {
                        const rNm = IntCst.validarValorPorContrato(nm, 'sigilo_var');
                        const tpCtr = tp === 'number' ? 'numero' : (tp === 'boolean' ? 'boolean' : (tp === 'json' ? 'json' : 'expressao_marca'));
                        const rVl = IntCst.validarValorPorContrato(iVl.value, tpCtr);
                        if (!rNm.ok || !rVl.ok) {
                            this.notificarCentral('erro', `Constante "&_${nm}" inválida: ${(rNm.erros[0] || rVl.erros[0])}`, { origem: 'salvar_constante', codigo: 'CONTRATO_CONST' }); return;
                        }
                    }
                    let vl = iVl.value;
                    if (tp === 'number') vl = Number(String(vl).replace(',', '.'));
                    else if (tp === 'boolean') vl = (vl === 'true' || vl === '1' || vl === 'sim');
                    else if (tp === 'json') vl = JSON.parse(vl);
                    ctx.constantesContexto[nm] = { nome: nm, tipo: tp, valor: vl, descricao: String(iDs.value || '').trim() };
                    this._formNovaConstanteAberto = false;
                    await this.persistirTudo(`Constante 💎 $${nm} salva.`);
                }));
                secC.appendChild(frm);
            }

            if (chaves.length === 0) {
                secC.appendChild(dom('div', { padding: '5px 8px', color: '#64748b', fontSize: '11px', fontStyle: 'italic' }, 'Nenhuma constante declarada neste contexto. Clique em "+ Nova Constante" ou use const.set("NOME", valor).'));
            } else {
                const audCstCtx = (typeof this.obterAuditoriaParserContexto === 'function') ? this.obterAuditoriaParserContexto(ctx, false) : null;
                const linhasCst = chaves.map((k) => {
                    const item = mapaC[k] || { nome: k, tipo: 'string', valor: '', descricao: '' };
                    const uidC = '&_' + String(k || '').replace(/^(?:&_?|\$_?|C_)/i, '');
                    const refsC = this._mapearReferenciasVariavelContexto(ctx, k);
                    const diagC = this._obterDiagnosticoItemAuditoria(audCstCtx, 'variavel', k);
                    const leC = this._montarParLeituraEscritaPadrao('cst:' + k, refsC);
                    const valStrC = typeof item.valor === 'object' ? JSON.stringify(item.valor) : String(item.valor ?? '');
                    const elValC = dom('span', { color: '#fde68a', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, '= ' + valStrC);
                    elValC.title = valStrC;
                    const lblK = dom('strong', { color: '#f472b6', fontFamily: 'Consolas, monospace' }, uidC);
                    if (item.descricao) lblK.title = `${uidC}\n${item.descricao}`;
                    return {
                        chave: k,
                        bg: '#1e293b', borda: '#475569', bordaEsq: '#f472b6',
                        diag: diagC,
                        acimaEl: leC.acimaEl,
                        abaixoEl: leC.abaixoEl,
                        celulas: {
                            hier: leC.parEl,
                            diag: this._criarBotaoDiagnosticoSimbolo(diagC, () => this.navegarPara({ tipo: 'erros_auditoria' })),
                            uid: lblK,
                            descricao: item.descricao || '',
                            tipo: this._pill(item.tipo || typeof item.valor, '#0f172a', '#94a3b8'),
                            valor: elValC,
                            acoes: this._microBtn('×', 'Remover constante do contexto', false, async (ev) => {
                                ev.stopPropagation(); delete ctx.constantesContexto[k]; await this.persistirTudo(`Constante ${uidC} removida.`);
                            }, '#fca5a5')
                        }
                    };
                });
                secC.appendChild(this._renderizarGradeEntidadesPadronizada({
                    itens: linhasCst,
                    mostrarCabecalho: true,
                    colunas: [
                        { id: 'hier', titulo: 'L / E', largura: '96px', obrigatoria: true },
                        { id: 'diag', titulo: '', largura: '22px' },
                        { id: 'uid', titulo: 'UID &_', minCh: 14, maxCh: 28, obrigatoria: true },
                        { id: 'descricao', titulo: 'Descrição', prioridadeBaixa: true, minPx: 90, peso: 1 },
                        { id: 'tipo', titulo: 'Tipo', largura: '74px', obrigatoria: true },
                        { id: 'valor', titulo: 'Valor Imutável', flex: true, minPx: 140, peso: 1.2, obrigatoria: true },
                        { id: 'acoes', titulo: 'Ações', largura: 'auto', obrigatoria: true }
                    ]
                }));
            }
            area.appendChild(secC);
        }

        /* ADR-091 / UX-81: Agrupador unificado de TODOS os erros e avisos do contexto para a árvore (`💡 Erros`) e tela de diagnóstico */
        _agruparProblemasAuditoriaContexto(ctx, forcar = false) {
            const rel = (ctx && typeof this.obterAuditoriaParserContexto === 'function')
                ? this.obterAuditoriaParserContexto(ctx, forcar)
                : null;
            const erros = (rel && Array.isArray(rel.erros)) ? rel.erros : [];
            const avisos = (rel && Array.isArray(rel.avisos)) ? rel.avisos : [];
            const todos = [].concat(
                erros.map((e) => Object.assign({ severidade: 'erro' }, e)),
                avisos.map((a) => Object.assign({ severidade: 'aviso' }, a))
            );
            const grupos = {
                comandos: { id: 'comandos', icone: '⚡', titulo: 'Funções / Rotinas', cor: '#f87171', itens: [] },
                variaveis: { id: 'variaveis', icone: '📦', titulo: 'Variáveis & Constantes', cor: '#fbbf24', itens: [] },
                objetos: { id: 'objetos', icone: '🧩', titulo: 'Objetos DOM @', cor: '#38bdf8', itens: [] },
                eventos: { id: 'eventos', icone: '🔔', titulo: 'Eventos %', cor: '#34d399', itens: [] },
                subtelas: { id: 'subtelas', icone: '🪟', titulo: 'Telas / Subframes #', cor: '#2dd4bf', itens: [] },
                dialogos: { id: 'dialogos', icone: '💬', titulo: 'Diálogos', cor: '#c084fc', itens: [] },
                geral: { id: 'geral', icone: '⚙️', titulo: 'Estrutura / Geral', cor: '#94a3b8', itens: [] }
            };
            const classificar = (it) => {
                const tp = String((it && it.alvoTipo) || '').toLowerCase();
                const fs = String((it && it.fase) || '').toLowerCase();
                const cd = String((it && it.codigo) || '').toUpperCase();
                if (tp === 'comando' || fs === 'parser' || fs === 'serializador' || cd.includes('PARSER') || cd.includes('ACAO_DESCONHECIDA') || cd.includes('SUBFLUXO')) return 'comandos';
                if (tp === 'variavel' || fs === 'variavel' || cd.startsWith('VAR_') || cd.startsWith('AMB_')) return 'variaveis';
                if (tp === 'objeto' || cd.includes('OBJETO') || cd.includes('SELETOR')) return 'objetos';
                if (tp === 'evento' || cd.includes('EVENTO')) return 'eventos';
                if (tp === 'subtela' || cd.includes('SUBTELA') || cd.includes('ROTA')) return 'subtelas';
                if (tp === 'dialogo' || cd.includes('DIALOGO')) return 'dialogos';
                return 'geral';
            };
            todos.forEach((it) => {
                const gId = classificar(it);
                grupos[gId].itens.push(it);
            });
            const categoriasComProblemas = Object.values(grupos).filter((g) => g.itens.length > 0);
            return {
                relatorio: rel,
                totalErros: erros.length,
                totalAvisos: avisos.length,
                totalGeral: todos.length,
                todos,
                grupos,
                categoriasComProblemas
            };
        }

        _sugerirCorrecaoErro(item) {
            const cd = String((item && item.codigo) || '').toUpperCase();
            if (cd.includes('LINHA_NAO_RECONHECIDA') || cd.includes('PASSO_QUEBRA_PARSER')) {
                return 'Verifique a sintaxe da instrução na linha indicada (sigilos sem {}, parênteses/aspas balanceados e assinatura no catálogo 📖 Ajuda & Sintaxe).';
            }
            if (cd.includes('ACAO_DESCONHECIDA')) {
                return 'Esta ação não está reconhecida no catálogo/motor ou foi escrita com nome inválido. Ajuste o comando no Editor de Código ou atualize o passo.';
            }
            if (cd.includes('DELIMITADOR')) {
                return 'Há parênteses (), colchetes [], chaves {} ou aspas sem fechamento correspondente. Confira os pares na linha apontada.';
            }
            if (cd.includes('OBJETO_INEXISTENTE')) {
                return 'Cadastre o @Objeto ausente na seção Objetos (@) do contexto ou corrija o nome referenciado na rotina.';
            }
            if (cd.includes('SUBFLUXO_INEXISTENTE')) {
                return 'Crie a função/sub-rotina chamada ou corrija a grafia do nome na instrução.';
            }
            if (cd.includes('SELETOR')) {
                return 'Revise o seletor CSS/XPath do @Objeto e teste-o com o botão Verificar na Guia.';
            }
            if (cd.startsWith('VAR_') || cd.startsWith('AMB_')) {
                return 'Elimine a duplicação de declaração ou envolva expressões aritméticas com espaços ao redor de "-" para evitar ambiguidade com nomes hifenizados.';
            }
            if (cd.includes('EVENTO')) {
                return 'Vincule o evento a uma rotina existente e a uma tela (#) ou objeto (@) válido do contexto.';
            }
            if (cd.includes('CSP_EVAL')) {
                return 'Remova eval() ou new Function() (proibidos pela CSP Manifest V3 — ROOT-00) e utilize funções nativas da linguagem Marca.';
            }
            return 'Abra o item afetado pelos botões abaixo, corrija o ponto indicado e clique em Reauditar Agora para confirmar 0 problemas.';
        }

        /* ADR-093 / FEAT-162 (1b): Engine determinística de Correção Automática em 1 Clique para a Central `💡 Erros` */
        _mapearPassosRecursivoMutavel(passos, fnTransformar) {
            if (!Array.isArray(passos)) return 0;
            let alteracoes = 0;
            for (let i = 0; i < passos.length; i++) {
                const p = passos[i];
                if (!p || typeof p !== 'object') continue;
                const sub = fnTransformar(p, passos, i);
                if (sub === true) alteracoes++;
                else if (sub && typeof sub === 'object') { passos[i] = sub; alteracoes++; continue; }
                ['entao', 'senao', 'passos', 'tentar', 'capturar'].forEach((k) => {
                    if (Array.isArray(p[k])) alteracoes += this._mapearPassosRecursivoMutavel(p[k], fnTransformar);
                });
                if (Array.isArray(p.ramos)) {
                    p.ramos.forEach((rm) => {
                        alteracoes += this._mapearPassosRecursivoMutavel(Array.isArray(rm) ? rm : (rm && rm.passos), fnTransformar);
                    });
                }
                if (Array.isArray(p.casos)) {
                    p.casos.forEach((cs) => {
                        if (cs && Array.isArray(cs.passos)) alteracoes += this._mapearPassosRecursivoMutavel(cs.passos, fnTransformar);
                    });
                }
            }
            return alteracoes;
        }

        _obterCorrecaoAutomaticaErro(ctx, it) {
            if (!ctx || !it) return null;
            const cd = String(it.codigo || '').toUpperCase();
            const msg = String(it.mensagem || '');
            const idAlvo = String(it.alvoId || '');
            const obterCmdAlvo = () => (Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : []).find((c) => c && c.id === idAlvo) || null;
            const subtelaPadraoId = (Array.isArray(ctx.subtelas) && ctx.subtelas[0] && ctx.subtelas[0].id) ? ctx.subtelas[0].id : '';

            /* 1) Objeto ausente (@Objeto) -> Cadastrar no repositório do contexto */
            if (cd === 'OBJETO_NAO_CADASTRADO' || cd === 'EVENTO_OBJETO_INEXISTENTE' || cd === 'VINCULO_OBJETO_INEXISTENTE') {
                const mObj = msg.match(/@([A-Za-z_][A-Za-z0-9_-]*)/) || msg.match(/objeto\s+"?@?([A-Za-z_][A-Za-z0-9_-]*)"?/i);
                const objId = (mObj && mObj[1]) ? mObj[1].trim() : '';
                if (!objId) return null;
                return {
                    rotulo: `⚡ Cadastrar @${objId}`,
                    descricao: `Cria o objeto @${objId} no repositório deste contexto pronto para ajustar o seletor.`,
                    aplicar: () => {
                        const novoObj = {
                            contextoId: ctx.id,
                            subtelaId: subtelaPadraoId,
                            descricao: `${objId} (Auto-cadastrado via 💡 Erros)`,
                            seletor: `[data-alvo="${objId}"]`,
                            tipo: 'CSS',
                            seletores: [{ tipo: 'css', expressao: `[data-alvo="${objId}"]` }]
                        };
                        this.objetosUsuario[objId] = novoObj;
                        if (!ctx.repositorioObjetos || typeof ctx.repositorioObjetos !== 'object') ctx.repositorioObjetos = {};
                        ctx.repositorioObjetos[objId] = clonar(novoObj);
                        return `Objeto @${objId} cadastrado com sucesso.`;
                    }
                };
            }

            /* 2) Objeto sem seletor -> Preencher seletor base válido */
            if (cd === 'OBJETO_SEM_SELETOR' && idAlvo) {
                return {
                    rotulo: `⚡ Criar Seletor Base`,
                    descricao: `Adiciona seletor CSS inicial em @${idAlvo} para eliminar erro de objeto vazio.`,
                    aplicar: () => {
                        const selBase = `[data-alvo="${idAlvo}"]`;
                        const baseObj = Object.assign({ contextoId: ctx.id, subtelaId: subtelaPadraoId, descricao: idAlvo }, (ctx.repositorioObjetos && ctx.repositorioObjetos[idAlvo]) || {}, this.objetosUsuario[idAlvo] || {});
                        baseObj.seletor = selBase;
                        baseObj.tipo = 'CSS';
                        baseObj.seletores = [{ tipo: 'css', expressao: selBase }];
                        this.objetosUsuario[idAlvo] = baseObj;
                        if (ctx.repositorioObjetos) ctx.repositorioObjetos[idAlvo] = clonar(baseObj);
                        return `Seletor inicial adicionado em @${idAlvo}.`;
                    }
                };
            }

            /* 3) Sub-rotina/Função ausente -> Criar stub de rotina interna */
            if (cd === 'SUBROTINA_NAO_ENCONTRADA' || cd === 'EVENTO_COMANDO_INEXISTENTE') {
                const mSub = msg.match(/sub-rotina\s+"([A-Za-z_][A-Za-z0-9_-]*)\(\)"/i) || msg.match(/comando\s+"([A-Za-z_][A-Za-z0-9_-]*)"/i) || msg.match(/"([A-Za-z_][A-Za-z0-9_-]*)\(\)"/);
                const nomeSub = (mSub && mSub[1]) ? mSub[1].trim() : '';
                if (!nomeSub) return null;
                return {
                    rotulo: `⚡ Criar ${nomeSub}()`,
                    descricao: `Cria o esqueleto da sub-rotina interna ${nomeSub}() neste contexto.`,
                    aplicar: () => {
                        if (!Array.isArray(ctx.comandosInternos)) ctx.comandosInternos = [];
                        if (!ctx.comandosInternos.some((c) => c && String(c.id || '').toLowerCase() === nomeSub.toLowerCase())) {
                            ctx.comandosInternos.push({
                                id: nomeSub,
                                nome: nomeSub,
                                contextoId: ctx.id,
                                subtelaId: subtelaPadraoId,
                                tipoRotina: 'interna',
                                gatilho: 'manual',
                                ativo: true,
                                descricao: `${nomeSub} (Criada via 💡 Erros)`,
                                passos: [{ acao: 'COMMENT', modo: 'linha', texto: `TODO: implementar ${nomeSub}()` }]
                            });
                        }
                        return `Sub-rotina ${nomeSub}() criada no contexto.`;
                    }
                };
            }

            /* 4) Diálogo ausente -> Criar tela de diálogo vazia pronta para editar */
            if (cd === 'DIALOGO_INEXISTENTE') {
                const mDlg = msg.match(/inexistente\s+"([^"]+)"/i);
                const telaId = (mDlg && mDlg[1]) ? mDlg[1].trim() : '';
                if (!telaId) return null;
                return {
                    rotulo: `⚡ Criar Diálogo "${telaId}"`,
                    descricao: `Cria a tela declarativa "${telaId}" no contexto.`,
                    aplicar: () => {
                        if (!ctx.telasDialogo || typeof ctx.telasDialogo !== 'object') ctx.telasDialogo = {};
                        ctx.telasDialogo[telaId] = { id: telaId, titulo: telaId, compacta: true, botoes: ['OK', 'Cancelar'], campos: [] };
                        return `Diálogo "${telaId}" criado com sucesso.`;
                    }
                };
            }

            /* 5) Evento não encontrado -> Criar evento no contexto */
            if (cd === 'EVENTO_NAO_ENCONTRADO') {
                const mEv = msg.match(/%([A-Za-z_][A-Za-z0-9_-]*)/);
                const nmEv = (mEv && mEv[1]) ? mEv[1].trim() : '';
                if (!nmEv) return null;
                return {
                    rotulo: `⚡ Criar Evento %${nmEv}`,
                    descricao: `Cadastra o evento %${nmEv} no contexto.`,
                    aplicar: () => {
                        if (!Array.isArray(ctx.eventos)) ctx.eventos = [];
                        if (!ctx.eventos.some((e) => e && String(e.id || '').toLowerCase() === nmEv.toLowerCase())) {
                            ctx.eventos.push({ id: nmEv, nome: nmEv, ativo: true, alvoTipo: 'janela', subtelaId: subtelaPadraoId, tipoEvento: 'abertura', modo: 'sequencial', comandos: [] });
                        }
                        return `Evento %${nmEv} criado com sucesso.`;
                    }
                };
            }

            /* 6) Evento apontando para janela inexistente -> Vincular à 1ª subtela válida */
            if (cd === 'EVENTO_JANELA_INEXISTENTE' && idAlvo && subtelaPadraoId) {
                return {
                    rotulo: `⚡ Vincular a #${subtelaPadraoId}`,
                    descricao: `Redireciona o evento órfão para a tela válida #${subtelaPadraoId}.`,
                    aplicar: () => {
                        const evHit = (Array.isArray(ctx.eventos) ? ctx.eventos : []).find((e) => e && e.id === idAlvo);
                        if (!evHit) return false;
                        evHit.subtelaId = subtelaPadraoId;
                        evHit.alvoId = subtelaPadraoId;
                        return `Evento %${idAlvo} vinculado a #${subtelaPadraoId}.`;
                    }
                };
            }

            /* 7) Variável local duplicada na rotina -> Deduplicar mantendo a 1ª ocorrência */
            if (cd === 'VAR_DUPLICADA_LOCAL' && idAlvo) {
                const cmdD = obterCmdAlvo();
                if (!cmdD || !Array.isArray(cmdD.variaveisLocais)) return null;
                return {
                    rotulo: '⚡ Remover Duplicada',
                    descricao: `Mantém apenas a 1ª declaração de cada variável local em ${cmdD.nome || cmdD.id}().`,
                    aplicar: () => {
                        const vistas = new Set();
                        const antes = cmdD.variaveisLocais.length;
                        cmdD.variaveisLocais = cmdD.variaveisLocais.filter((vl) => {
                            const nm = (typeof vl === 'string' ? vl.split(':')[0].split('=')[0] : (vl && (vl.nome || vl.id))) || '';
                            const k = nm.trim().replace(/^\$/, '').toLowerCase();
                            if (!k || vistas.has(k)) return false;
                            vistas.add(k);
                            return true;
                        });
                        return `${Math.max(0, antes - cmdD.variaveisLocais.length)} variável(is) duplicada(s) removida(s).`;
                    }
                };
            }

            /* 8) Ação desconhecida -> Remapear alias legado (PJE_* -> WEB_SMART_*, etc.) ou comentar com segurança */
            if (cd === 'ACAO_DESCONHECIDA' && idAlvo) {
                const cmdA = obterCmdAlvo();
                if (!cmdA || !Array.isArray(cmdA.passos)) return null;
                const mAc = msg.match(/desconhecida\s+"([A-Z0-9_]+)"/i);
                const acAlvo = (mAc && mAc[1]) ? mAc[1].toUpperCase() : '';
                const ALIASES_REMAP = {
                    EMIT_EVENT: 'EVENT_EMIT', WAIT_EVENT: 'EVENT_WAIT', NET_WAIT_AFTER_ACTION: 'NET_AFTER_ACTION'
                };
                const novoAc = ALIASES_REMAP[acAlvo] || '';
                return {
                    rotulo: novoAc ? `⚡ Migrar p/ ${novoAc}` : '⚡ Converter em Comentário',
                    descricao: novoAc
                        ? `Substitui ação legada ${acAlvo} pela ação canônica genérica ${novoAc}.`
                        : `Converte o passo desconhecido "${acAlvo}" em comentário preservando o conteúdo para revisão.`,
                    aplicar: () => {
                        const qtd = this._mapearPassosRecursivoMutavel(cmdA.passos, (p) => {
                            if (String(p.acao || p.tipo || '').toUpperCase() !== acAlvo) return false;
                            if (novoAc) { p.acao = novoAc; return true; }
                            return { acao: 'COMMENT', modo: 'linha', texto: `[REVISAR ${acAlvo}] ` + JSON.stringify(p).slice(0, 120) };
                        });
                        return qtd > 0 ? `${qtd} passo(s) corrigido(s) em ${cmdA.nome || cmdA.id}().` : false;
                    }
                };
            }

            /* 9) Quebra de parser / linha não reconhecida -> Higienizar sigilos {} (ROOT-27) e recompilar ou comentar */
            if ((cd === 'PASSO_QUEBRA_PARSER' || cd === 'LINHA_NAO_RECONHECIDA') && idAlvo) {
                const cmdP = obterCmdAlvo();
                if (!cmdP || !Array.isArray(cmdP.passos)) return null;
                return {
                    rotulo: '⚡ Higienizar & Recompilar',
                    descricao: 'Remove chaves {} de sigilos (ROOT-27), tenta recompilar a linha ou converte em comentário seguro.',
                    aplicar: () => {
                        const ParserCls = (typeof window !== 'undefined' && window.JusGovAutomateParserMd) || null;
                        const parserInst = ParserCls ? new ParserCls() : null;
                        const qtd = this._mapearPassosRecursivoMutavel(cmdP.passos, (p) => {
                            if (String(p.acao || '').toUpperCase() !== 'PARSER_ERROR') return false;
                            const bruto = String(p.codigoBruto || '').trim();
                            if (bruto && parserInst && typeof parserInst.compilarBlocoJgParaPassos === 'function') {
                                const limpo = bruto
                                    .replace(/([$@#%&])\{\s*\1?([A-Za-z_][A-Za-z0-9_.\-ºª]*)\s*\}/g, '$1$2')
                                    .replace(/^(\$?[A-Za-z_][A-Za-z0-9_-]*)\s*===\s*(.+)$/, '$1 = $2');
                                const recomp = parserInst.compilarBlocoJgParaPassos([limpo], 'marca');
                                const errsR = Array.isArray(recomp && recomp.__errosParser) ? recomp.__errosParser : [];
                                if (errsR.length === 0 && Array.isArray(recomp) && recomp.length === 1 && recomp[0].acao !== 'PARSER_ERROR') {
                                    return recomp[0];
                                }
                            }
                            return { acao: 'COMMENT', modo: 'linha', texto: `[REVISAR] ${bruto || p.motivo || 'Linha inválida'}` };
                        });
                        return qtd > 0 ? `${qtd} quebra(s) de parser corrigida(s) em ${cmdP.nome || cmdP.id}().` : false;
                    }
                };
            }

            return null;
        }

        async _aplicarCorrecaoAutomaticaErro(ctx, it, opcoes = {}) {
            const fix = this._obterCorrecaoAutomaticaErro(ctx, it);
            if (!fix || typeof fix.aplicar !== 'function') return { ok: false, motivo: 'Sem correção automática disponível.' };
            const resMsg = fix.aplicar();
            if (!resMsg) return { ok: false, motivo: 'Nenhuma alteração aplicada.' };
            if (!opcoes.emLote) {
                await this.persistirTudo('⚡ ' + String(resMsg));
                this.executarAuditoriaProfundaContexto(ctx, 'autofix_1clique');
                this.renderizar();
            }
            return { ok: true, mensagem: String(resMsg) };
        }

        async _aplicarTodasCorrecoesAutomaticas(ctx) {
            const dados = this._agruparProblemasAuditoriaContexto(ctx, false);
            let aplicadas = 0;
            const vistosCh = new Set();
            for (let i = 0; i < dados.todos.length; i++) {
                const it = dados.todos[i];
                const chUn = `${it.codigo || ''}:${it.alvoId || ''}:${it.mensagem || ''}`;
                if (vistosCh.has(chUn)) continue;
                vistosCh.add(chUn);
                const r = await this._aplicarCorrecaoAutomaticaErro(ctx, it, { emLote: true });
                if (r && r.ok) aplicadas++;
            }
            if (aplicadas > 0) {
                await this.persistirTudo(`⚡ ${aplicadas} correção(ões) automática(s) aplicada(s) com sucesso!`);
                this.executarAuditoriaProfundaContexto(ctx, 'autofix_lote');
                this.renderizar();
            }
            return aplicadas;
        }

        _wsErrosAuditoria(area, ctx) {
            const dadosErr = this._agruparProblemasAuditoriaContexto(ctx, false);
            const catFiltro = this.filtroCategoriaErros || 'todas';
            const sevFiltro = this.filtroSeveridadeErros || 'todos';
            const qBusca = String(this.buscaErrosAuditoria || '').trim().toLowerCase();

            const topo = dom('div', {
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px',
                padding: '8px 10px', marginBottom: '8px', background: '#0f172a',
                border: '1px solid ' + (dadosErr.totalErros > 0 ? '#ef4444' : (dadosErr.totalAvisos > 0 ? '#f59e0b' : '#10b981')),
                borderLeft: '4px solid ' + (dadosErr.totalErros > 0 ? '#ef4444' : (dadosErr.totalAvisos > 0 ? '#f59e0b' : '#10b981')),
                borderRadius: '6px'
            });
            const titBox = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            titBox.append(
                dom('strong', { color: '#f8fafc', fontSize: '13px' }, '💡 Central de Erros & Diagnósticos'),
                this._pill(`⛔ ${dadosErr.totalErros} erro(s)`, '#450a0a', '#fca5a5'),
                this._pill(`⚠ ${dadosErr.totalAvisos} aviso(s)`, '#422006', '#fde68a')
            );

            const corrigiveisQtd = dadosErr.todos.filter((it) => Boolean(this._obterCorrecaoAutomaticaErro(ctx, it))).length;
            const acoesTopo = dom('div', { display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' });
            if (corrigiveisQtd > 0) {
                acoesTopo.appendChild(this._btnIde(`⚡ Corrigir Tudo (${corrigiveisQtd})`, '#059669', '#ffffff', () => {
                    this._aplicarTodasCorrecoesAutomaticas(ctx);
                }));
            }
            acoesTopo.append(
                this._btnIde('🔄 Reauditar Agora', '#0284c7', '#ffffff', () => {
                    this.executarAuditoriaProfundaContexto(ctx, 'painel_erros');
                    this.renderizar();
                }),
                this._btnIde('📋 Copiar Relatório Completo', '#334155', '#e2e8f0', async () => {
                    const linhasRep = dadosErr.todos.map((it, idx) =>
                        `${idx + 1}. [${String(it.severidade || 'erro').toUpperCase()}] [${it.codigo || 'DIAG'}] (${it.alvoTipo || it.fase || 'geral'}: ${it.alvoNome || it.alvoId || '-'}) L${it.linha || 0}:C${it.coluna || 1} — ${it.mensagem || ''}${it.trecho ? ' | Trecho: ' + it.trecho : ''}`
                    );
                    await this._copiarTextoSeguro(linhasRep.join('\n') || '0 erros ou avisos detectados.', 'Relatório de diagnósticos copiado!');
                })
            );
            topo.append(titBox, acoesTopo);
            area.appendChild(topo);

            if (dadosErr.totalGeral === 0) {
                area.appendChild(dom('div', {
                    padding: '16px', background: '#052e16', border: '1px solid #16a34a', borderRadius: '6px',
                    color: '#86efac', fontSize: '12px', fontWeight: '600'
                }, '✅ Nenhum erro ou aviso detectado neste contexto (funções, variáveis, objetos, eventos, telas e diálogos 100% íntegros).'));
                return area;
            }

            /* Barra de filtros por categoria, severidade e texto */
            const barFiltros = dom('div', {
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px',
                padding: '6px 8px', marginBottom: '10px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '6px'
            });
            const grpCats = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
            grpCats.appendChild(this._btnIde(`Todos (${dadosErr.totalGeral})`, catFiltro === 'todas' ? '#2563eb' : '#1e293b', '#f8fafc', () => { this.filtroCategoriaErros = 'todas'; this.renderizar(); }));
            dadosErr.categoriasComProblemas.forEach((g) => {
                grpCats.appendChild(this._btnIde(`${g.icone} ${g.titulo} (${g.itens.length})`, catFiltro === g.id ? '#2563eb' : '#1e293b', '#f8fafc', () => { this.filtroCategoriaErros = g.id; this.renderizar(); }));
            });

            const grpDir = dom('div', { display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' });
            const selSev = dom('select', { padding: '3px 6px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#e2e8f0', fontSize: '10.5px' });
            [['todos', 'Erros + Avisos'], ['erro', '⛔ Apenas Erros'], ['aviso', '⚠ Apenas Avisos']].forEach(([v, r]) => {
                const o = document.createElement('option'); o.value = v; o.textContent = r; if (v === sevFiltro) o.selected = true; selSev.appendChild(o);
            });
            selSev.addEventListener('change', () => { this.filtroSeveridadeErros = selSev.value; this.renderizar(); });

            const inpQ = dom('input', { padding: '3px 7px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11px', minWidth: '170px' });
            inpQ.placeholder = 'Filtrar por código, rotina, linha...';
            inpQ.value = this.buscaErrosAuditoria || '';
            inpQ.dataset.ideFocusId = 'busca-erros-auditoria';
            inpQ.addEventListener('input', () => { this.buscaErrosAuditoria = inpQ.value; this.renderizar(); });
            grpDir.append(selSev, inpQ);
            barFiltros.append(grpCats, grpDir);
            area.appendChild(barFiltros);

            const navegarParaEntidadeErro = (it, abrirNoEditorCodigo = false) => {
                const tp = String((it && it.alvoTipo) || '').toLowerCase();
                const idAlvo = String((it && it.alvoId) || '');
                if (tp === 'comando' && idAlvo) {
                    this.modoEditorComando = this.obterModoEditorIdealPorMonitor();
                    this.abrirItemEmAba('editor_comando', idAlvo, String(idAlvo).replace(/\(\)\s*$/, '') + '()');
                    if (abrirNoEditorCodigo && Number(it.linha) > 0) {
                        setTimeout(() => {
                            if (this._studioEditorLiveRef && this._studioEditorLiveRef.txtEd) {
                                this._selecionarLinhaNoEditorStudio(this._studioEditorLiveRef.txtEd, Number(it.linha));
                            }
                        }, 60);
                    }
                    return;
                }
                if (tp === 'objeto' && idAlvo) { this.abrirItemEmAba('editor_objeto', idAlvo, idAlvo); return; }
                if (tp === 'variavel') { this.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'todas' }); return; }
                if (tp === 'evento') { this.navegarPara({ tipo: 'eventos', itemId: idAlvo || null }); return; }
                if (tp === 'subtela') { this.navegarPara({ tipo: 'subtelas' }); return; }
                if (tp === 'dialogo') { this.navegarPara({ tipo: 'dialogos', dialogoSelecionadoId: idAlvo || '' }); return; }
            };

            const gruposParaMostrar = dadosErr.categoriasComProblemas.filter((g) => catFiltro === 'todas' || g.id === catFiltro);
            let exibidos = 0;

            gruposParaMostrar.forEach((grp) => {
                const itensF = grp.itens.filter((it) => {
                    if (sevFiltro !== 'todos' && String(it.severidade || 'erro') !== sevFiltro) return false;
                    if (qBusca && !`${it.codigo || ''} ${it.fase || ''} ${it.alvoNome || ''} ${it.alvoId || ''} ${it.mensagem || ''} ${it.trecho || ''} L${it.linha || ''}`.toLowerCase().includes(qBusca)) return false;
                    return true;
                });
                if (itensF.length === 0) return;
                exibidos += itensF.length;

                const secG = dom('div', { marginBottom: '12px' });
                const cabG = dom('div', {
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 8px',
                    background: '#0f172a', borderRadius: '5px', borderLeft: '3px solid ' + grp.cor, marginBottom: '6px'
                });
                cabG.append(
                    dom('strong', { color: grp.cor, fontSize: '12px' }, `${grp.icone} ${grp.titulo} (${itensF.length})`),
                    dom('span', { color: '#94a3b8', fontSize: '10.5px' }, `${itensF.filter((x) => x.severidade === 'erro').length} erro(s) · ${itensF.filter((x) => x.severidade !== 'erro').length} aviso(s)`)
                );
                secG.appendChild(cabG);

                itensF.forEach((it) => {
                    const ehErr = it.severidade !== 'aviso';
                    const card = dom('div', {
                        padding: '8px 10px', marginBottom: '6px', borderRadius: '6px',
                        background: ehErr ? 'rgba(69, 10, 10, 0.35)' : 'rgba(66, 32, 6, 0.32)',
                        border: '1px solid ' + (ehErr ? '#991b1b' : '#b45309'),
                        borderLeft: '3px solid ' + (ehErr ? '#ef4444' : '#f59e0b'),
                        display: 'flex', flexDirection: 'column', gap: '5px'
                    });

                    const linTopo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' });
                    const metaEsq = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
                    metaEsq.append(
                        this._pill(ehErr ? '⛔ ERRO' : '⚠ AVISO', ehErr ? '#7f1d1d' : '#78350f', ehErr ? '#fecaca' : '#fde68a'),
                        this._pill(String(it.codigo || 'DIAG'), '#020617', '#38bdf8'),
                        it.fase ? this._pill('fase: ' + it.fase, '#1e293b', '#cbd5e1') : dom('span', null, ''),
                        dom('strong', { color: '#f8fafc', fontSize: '11.5px', fontFamily: 'Consolas, monospace' }, (it.alvoNome || it.alvoId || 'Contexto') + (Number(it.linha) > 0 ? ` · L${it.linha}${Number(it.coluna) > 0 ? ':C' + it.coluna : ''}` : ''))
                    );

                    const fixDisp = this._obterCorrecaoAutomaticaErro(ctx, it);
                    const btsDir = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
                    if (fixDisp) {
                        btsDir.appendChild(this._microBtn(fixDisp.rotulo, fixDisp.descricao, false, () => {
                            this._aplicarCorrecaoAutomaticaErro(ctx, it);
                        }, '#34d399'));
                    }
                    if (it.alvoId) {
                        btsDir.appendChild(this._microBtn('✏️ Abrir Item', 'Abrir diretamente a entidade com problema', false, () => navegarParaEntidadeErro(it, false), '#38bdf8'));
                    }
                    if (String(it.alvoTipo || '').toLowerCase() === 'comando' && it.alvoId) {
                        btsDir.appendChild(this._microBtn('💻 Código L' + (it.linha || 1), 'Abrir rotina no Editor de Código saltando para a linha do erro', false, () => navegarParaEntidadeErro(it, true), '#fde68a'));
                    }
                    btsDir.appendChild(this._microBtn('📋', 'Copiar detalhes deste erro', false, () => this._copiarTextoSeguro(`[${it.codigo || 'DIAG'}] ${it.alvoNome || it.alvoId || ''} L${it.linha || 0}: ${it.mensagem || ''}${it.trecho ? '\nTrecho: ' + it.trecho : ''}`), '#94a3b8'));
                    linTopo.append(metaEsq, btsDir);
                    card.appendChild(linTopo);

                    card.appendChild(dom('div', { color: '#f1f5f9', fontSize: '11.5px', lineHeight: '1.38' }, String(it.mensagem || 'Problema detectado pelo auditor.')));

                    if (it.trecho) {
                        card.appendChild(dom('pre', {
                            margin: '0', padding: '5px 8px', background: '#020617', border: '1px solid #334155',
                            borderRadius: '4px', color: '#fca5a5', fontFamily: 'Consolas, monospace', fontSize: '11px',
                            whiteSpace: 'pre-wrap', wordBreak: 'break-word'
                        }, String(it.trecho)));
                    }

                    card.appendChild(dom('div', {
                        color: '#bae6fd', fontSize: '10.5px', padding: '4px 7px',
                        background: 'rgba(8, 47, 73, 0.45)', borderRadius: '4px', borderLeft: '2px solid #38bdf8'
                    }, '💡 Como corrigir: ' + this._sugerirCorrecaoErro(it)));

                    secG.appendChild(card);
                });
                area.appendChild(secG);
            });

            if (exibidos === 0) {
                area.appendChild(dom('div', { padding: '12px', color: '#94a3b8', fontSize: '11.5px' }, 'Nenhum diagnóstico corresponde aos filtros selecionados.'));
            }
            return area;
        }

        _renderSecaoSemaforos(area, ctx) {
            const internasSem = Array.isArray(ctx.variaveisInternasSemaforo) ? ctx.variaveisInternasSemaforo : [], globaisAssoc = Array.isArray(ctx.variaveisGlobaisAssociadas) ? ctx.variaveisGlobaisAssociadas : [];
            const secS = dom('div', { paddingTop: '6px', borderTop: '1px dashed #334155' });
            secS.appendChild(dom('strong', { color: '#c084fc', display: 'block', marginBottom: '5px', fontSize: '12px' }, '🚦 Semáforos Multi-Tarefa (' + internasSem.length + ') & Apelidos Globais (' + globaisAssoc.length + ')'));
            if (internasSem.length === 0 && globaisAssoc.length === 0) {
                secS.appendChild(dom('div', { padding: '5px 8px', color: '#64748b', fontSize: '11px', fontStyle: 'italic' }, 'Nenhum semáforo interno ou apelido global associado.'));
            } else {
                const linhasSem = [];
                internasSem.forEach((v) => {
                    const s = v.semaforo || {};
                    const uidS = '$_' + String(v.nome || '').replace(/^\$_?/, '');
                    const refsS = this._mapearReferenciasVariavelContexto(ctx, v.nome);
                    const leS = this._montarParLeituraEscritaPadrao('sem:' + v.nome, refsS);
                    linhasSem.push({
                        chave: 'sem:' + v.nome,
                        bg: '#1e293b', borda: '#475569', bordaEsq: '#34d399',
                        acimaEl: leS.acimaEl, abaixoEl: leS.abaixoEl,
                        celulas: {
                            hier: leS.parEl,
                            badge: this._pill('🚦 SEMÁFORO', '#020617', '#34d399'),
                            uid: dom('strong', { color: '#38bdf8', fontFamily: 'Consolas, monospace' }, uidS),
                            descricao: v.descricao || '',
                            modo: this._pill((s.modo || 'rwlock') + ' (' + (s.maxPermissoes || 1) + ')', '#020617', '#34d399')
                        }
                    });
                });
                globaisAssoc.forEach((a) => {
                    const apLimpo = String(a.apelido || '').replace(/^\${1,2}_?/, '');
                    const glLimpo = String(a.globalNome || '').replace(/^\${1,2}_?/, '');
                    const refsA = this._mapearReferenciasVariavelContexto(ctx, a.globalNome || a.apelido);
                    const leA = this._montarParLeituraEscritaPadrao('ga:' + apLimpo, refsA);
                    linhasSem.push({
                        chave: 'ga:' + apLimpo,
                        bg: '#1e293b', borda: '#475569', bordaEsq: '#c084fc',
                        acimaEl: leA.acimaEl, abaixoEl: leA.abaixoEl,
                        celulas: {
                            hier: leA.parEl,
                            badge: this._pill('🔗 GLOBAL', '#3b0764', '#e9d5ff'),
                            uid: dom('strong', { color: '#f0abfc', fontFamily: 'Consolas, monospace' }, '$$_' + apLimpo),
                            descricao: a.descricao || 'Variável compartilhada entre contextos',
                            modo: dom('span', { color: '#fbbf24', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, '← $$_' + glLimpo)
                        }
                    });
                });
                secS.appendChild(this._renderizarGradeEntidadesPadronizada({
                    itens: linhasSem,
                    mostrarCabecalho: true,
                    colunas: [
                        { id: 'hier', titulo: 'L / E', largura: '96px', obrigatoria: true },
                        { id: 'badge', titulo: 'Categoria', largura: '96px', obrigatoria: true },
                        { id: 'uid', titulo: 'UID $_ / $$_', minCh: 16, maxCh: 30, obrigatoria: true },
                        { id: 'descricao', titulo: 'Descrição', prioridadeBaixa: true, minPx: 90, peso: 1 },
                        { id: 'modo', titulo: 'Modo / Global', minCh: 14, maxCh: 28, obrigatoria: true }
                    ]
                }));
            }
            area.appendChild(secS);
        }

        // =====================================================================
                _renderizarStatusBarRodape(ctx) {
            const cmds = this.obterComandosContexto(ctx);
            const objs = this.obterObjetosContexto(ctx);
            const ativos = cmds.filter((c) => c.gatilho && c.gatilho !== 'manual' && c.ativo !== false).length;
            const sujas = this.abasAbertas.filter((a) => a.sujo).length;

            const bar = dom('div', {
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                padding: '4px 10px',
                background: '#020617',
                borderTop: '1px solid #1e293b',
                fontFamily: 'Consolas, monospace',
                fontSize: '10.5px',
                color: '#94a3b8'
            });

            const esq = dom('div', { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' });
            esq.appendChild(dom('span', { color: '#38bdf8', fontWeight: '700' }, '⚡ ' + ctx.id));
            esq.appendChild(dom('span', { color: '#34d399' }, '● ' + ativos + ' evento(s) ativo(s)'));
            esq.appendChild(dom('span', null, cmds.length + ' fluxos · ' + Object.keys(objs).length + ' objetos'));
            if (sujas > 0) {
                esq.appendChild(dom('span', { color: '#fbbf24', fontWeight: '700' }, '● ' + sujas + ' aba(s) não salva(s)'));
            }

            const dir = dom('div', { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' });
            dir.appendChild(dom('span', { color: '#64748b' }, 'Ctrl+S Salvar · Ctrl+Z Desfazer'));

            bar.appendChild(esq);
            bar.appendChild(dir);
            return bar;
        }


        /* =====================================================================
         * ADR-107 / UX-91 / ROOT-30: MOTOR COMPARTILHADO DRY DE LISTAGENS DO STUDIO
         * Base visual de `Comandos & Funções` aplicada uniformemente a todas as entidades
         * (Comandos, Objetos, Eventos, Constantes, Vínculos DOM, Locais, Escalares, Semáforos, Globais, Diálogos, Matrizes).
         * - Exibe apenas colunas aplicáveis com dados reais (ou obrigatórias).
         * - Coluna de Diagnóstico (símbolo puro ⛔/⚠ clicável) aparece automaticamente quando há erro/aviso, abrindo direto no item/linha.
         * - Coluna de Descrição tem baixa prioridade (minmax(80px, 1fr) + ellipsis) para exibir o máximo de colunas sem cortar UIDs ou dados.
         * - Suporte universal a Pai/Filho (⬆ / ⬇) expansível acima e abaixo de qualquer linha.
         * ===================================================================== */
        _obterDiagnosticoItemAuditoria(aud, tipo, id, nomeAlt = '') {
            const vazio = { erros: [], avisos: [], qtdErros: 0, qtdAvisos: 0, total: 0, simbolo: '', cor: '', primeiro: null, tooltip: '' };
            if (!aud || !id) return vazio;
            const tpLow = String(tipo || '').toLowerCase();
            const limparCh = (v) => String(v || '').trim().replace(/^(?:\$\$_?|\$__?|\$_?|&_?|@_?|#_?|%_?|@@_?|##_?)/, '').replace(/\(\)\s*$/, '').toLowerCase();
            const idL = limparCh(id);
            const nmL = nomeAlt ? limparCh(nomeAlt) : '';
            const casaItem = (it) => {
                if (!it) return false;
                const itTp = String(it.alvoTipo || '').toLowerCase();
                const itId = limparCh(it.alvoId);
                const itNm = limparCh(it.alvoNome);
                if (tpLow && itTp && itTp !== tpLow) return false;
                return Boolean((itId && (itId === idL || (nmL && itId === nmL))) || (itNm && (itNm === idL || (nmL && itNm === nmL))));
            };
            const erros = (Array.isArray(aud.erros) ? aud.erros : []).filter(casaItem);
            const avisos = (Array.isArray(aud.avisos) ? aud.avisos : []).filter(casaItem);
            const qtdErros = erros.length;
            const qtdAvisos = avisos.length;
            const total = qtdErros + qtdAvisos;
            if (total === 0) return vazio;
            const linhasTip = [].concat(
                erros.map((e) => `⛔ [${e.codigo || 'ERRO'}]${e.linha ? ' L' + e.linha : ''}: ${e.mensagem || ''}`),
                avisos.map((a) => `⚠ [${a.codigo || 'AVISO'}]${a.linha ? ' L' + a.linha : ''}: ${a.mensagem || ''}`)
            );
            return {
                erros, avisos, qtdErros, qtdAvisos, total,
                simbolo: qtdErros > 0 ? '⛔' : '⚠',
                cor: qtdErros > 0 ? '#ef4444' : '#f59e0b',
                primeiro: erros[0] || avisos[0] || null,
                tooltip: linhasTip.slice(0, 8).join('\n') + (linhasTip.length > 8 ? `\n... (+${linhasTip.length - 8})` : '') + '\n\nClique para abrir diretamente no ponto indicado'
            };
        }

        /* ADR-112 / UX-95: Detecção responsiva do monitor — grande (>= 1280px) abre em Split; pequeno abre em Código Condensado ('linhas') */
        /* ADR-113 / UX-98: Barra DRY compartilhada de inserção rápida no cursor (Variáveis, Constantes, Globais, Objetos, Telas, Eventos, Comandos, Funções e Operadores) */
        _criarBarraInsercaoExpressaoMarca(ctx, cmd, objsCtx, inputEl, aplicarFn, opcoes = {}) {
            if (!inputEl) return dom('div');
            inputEl.spellcheck = false;
            inputEl.autocomplete = 'off';
            if (!inputEl.style.fontFamily) inputEl.style.fontFamily = 'Consolas, monospace';
            const inserirNoCursor = (trecho) => {
                const s = inputEl.value || '';
                const a = typeof inputEl.selectionStart === 'number' ? inputEl.selectionStart : s.length;
                const b = typeof inputEl.selectionEnd === 'number' ? inputEl.selectionEnd : s.length;
                const antes = s.slice(0, a), depois = s.slice(b);
                const sepE = antes && !/[\s(!+"']$/.test(antes) && !/^[.\])?,;:]/.test(trecho) ? ' ' : '';
                const nv = antes + sepE + trecho + depois;
                inputEl.value = nv;
                if (typeof aplicarFn === 'function') aplicarFn(nv);
            };

            const pacFx = this._obterPacoteVariaveisContexto(ctx);
            const locaisCmdFx = (Array.isArray(cmd && cmd.variaveisLocais) ? cmd.variaveisLocais : []).map((v) => v && v.nome).filter(Boolean)
                .concat(String((cmd && cmd.parametrosEntrada) || '').split(',').map((p) => p.split('=')[0].trim()).filter(Boolean));
            const varsOpsFx = [{ valor: '', rotulo: '+ Variável / Constante...' }];
            Array.from(new Set(locaisCmdFx)).sort().forEach((n) => {
                const cl = String(n).replace(/^(?:\$__?|_+)/, '');
                varsOpsFx.push({ valor: '$__' + cl, rotulo: '🔒 $__' + cl });
            });
            Object.keys((ctx && ctx.constantesContexto) || {}).sort().forEach((n) => {
                const cl = String(n).replace(/^(?:&_?|\$_?|C_)/i, '');
                varsOpsFx.push({ valor: '&_' + cl, rotulo: '💎 &_' + cl });
            });
            (pacFx.vinculosDom || []).forEach((b) => {
                if (b && b.variavel) { const cl = String(b.variavel).replace(/^\$_?/, ''); varsOpsFx.push({ valor: '$_' + cl, rotulo: '🎯 $_' + cl }); }
            });
            Object.keys(pacFx.escalares || {}).sort().forEach((n) => {
                const cl = String(n).replace(/^\$_?/, '');
                varsOpsFx.push({ valor: '$_' + cl, rotulo: '📌 $_' + cl });
            });
            (Array.isArray(ctx && ctx.variaveisGlobaisAssociadas) ? ctx.variaveisGlobaisAssociadas : []).forEach((g) => {
                if (g && (g.globalNome || g.apelido)) {
                    const cl = String(g.globalNome || g.apelido).replace(/^\${1,2}_?/, '');
                    varsOpsFx.push({ valor: '$$_' + cl, rotulo: '🌐 $$_' + cl });
                }
            });

            const entOpsFx = [{ valor: '', rotulo: '+ Objeto / Tela / Evento / Comando...' }];
            Object.keys(objsCtx || {}).sort().forEach((idO) => {
                const clO = String(idO).replace(/^@_?/, '');
                if (opcoes.modo !== 'texto') entOpsFx.push({ valor: 'web.exists(@_' + clO + ')', rotulo: '🧩 web.exists(@_' + clO + ')' });
                entOpsFx.push({ valor: '@_' + clO, rotulo: '🧩 @_' + clO });
            });
            (Array.isArray(ctx && ctx.subtelas) ? ctx.subtelas : []).forEach((s) => {
                if (s && s.id) { const clS = String(s.id).replace(/^#_?/, ''); entOpsFx.push({ valor: opcoes.modo === 'texto' ? ('#_' + clS) : ('tab.exists(#_' + clS + ')'), rotulo: '📍 #_' + clS }); }
            });
            (this.obterEventosContexto(ctx) || []).forEach((ev) => {
                if (ev && ev.id) { const clE = String(ev.id).replace(/^%_?/, ''); entOpsFx.push({ valor: '%_' + clE, rotulo: '🔔 %_' + clE }); }
            });
            (this.obterComandosContexto(ctx) || []).forEach((cm) => {
                if (cm && cm.id) { const clC = String(cm.id).replace(/\(\)\s*$/, ''); entOpsFx.push({ valor: clC + '()', rotulo: '⚡ ' + clC + '()' }); }
            });

            const fnOpsFx = opcoes.modo === 'texto'
                ? [
                    { valor: '', rotulo: '+ Função Texto / Util...' },
                    { valor: 'Concat("Prefixo: ", $_Var)', rotulo: 'Concat(...) — Juntar textos' },
                    { valor: 'coalesce($_Var, "Padrão")', rotulo: 'coalesce(...) — Valor padrão' },
                    { valor: 'str.trim($_Var)', rotulo: 'str.trim(...) — Limpar espaços' },
                    { valor: 'str.upper($_Var)', rotulo: 'str.upper(...) — Maiúsculas' },
                    { valor: 'date.today()', rotulo: 'date.today() — Data hoje' },
                    { valor: '\\n', rotulo: '\\n — Quebra de linha' },
                    { valor: '\\t', rotulo: '\\t — Tabulação' }
                ]
                : [
                    { valor: '', rotulo: '+ Função / Operação...' },
                    { valor: '!isBlank($_Var)', rotulo: '!isBlank(...) — Não vazio' },
                    { valor: 'isBlank($_Var)', rotulo: 'isBlank(...) — Vazio' },
                    { valor: 'Concat("", $_Var)', rotulo: 'Concat(...) — Concatenar' },
                    { valor: 'coalesce($_Var, "")', rotulo: 'coalesce(...) — Fallback' },
                    { valor: 'contains($_Var, "")', rotulo: 'contains(texto, trecho)' },
                    { valor: 'startsWith($_Var, "")', rotulo: 'startsWith(texto, prefixo)' },
                    { valor: 'str.len($_Var) > 0', rotulo: 'str.len(texto) > 0' },
                    { valor: 'web.contains("")', rotulo: 'web.contains("texto")' }
                ];

            const mkMiniSel = (ops) => {
                const s = document.createElement('select');
                Object.assign(s.style, { padding: '2px 5px', borderRadius: '4px', background: '#020617', color: '#cbd5e1', border: '1px solid #334155', fontSize: '10px', fontFamily: 'Consolas, monospace', maxWidth: '215px' });
                ops.forEach((o) => { const elO = dom('option', null, o.rotulo); elO.value = o.valor; s.appendChild(elO); });
                s.addEventListener('change', () => { if (s.value) { inserirNoCursor(s.value); s.value = ''; } });
                return s;
            };

            const bar = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
            bar.append(mkMiniSel(varsOpsFx), mkMiniSel(entOpsFx), mkMiniSel(fnOpsFx));
            const opsBts = opcoes.modo === 'texto'
                ? ['+', '?:', '?.', '??', '\\n', '\\t']
                : ['&&', '||', '!', '===', '!=', '<>', '? :', '?:', '?.', '??'];
            opsBts.forEach((opTxt) => {
                bar.appendChild(this._microBtn(opTxt, 'Inserir ' + opTxt + ' no cursor', false, () => inserirNoCursor(opTxt === '? :' ? '? "" : ""' : opTxt), '#7dd3fc'));
            });
            /* ADR-115 / UX-101: IntelliSense com Tab-Stops + Wizard 90 Categorias acoplados à barra DRY de expressões */
            const IntClsFx = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
            if (IntClsFx && typeof IntClsFx.anexar === 'function') {
                const varsFxLista = varsOpsFx.map((x) => x.valor).filter(Boolean).concat(entOpsFx.map((x) => x.valor).filter((v) => v && /^[@#%]/.test(v)));
                const ctrlIntFx = IntClsFx.anexar(inputEl, {
                    container: inputEl.parentElement || bar,
                    tipoInicial: opcoes.modo === 'texto' ? 'string' : 'any',
                    validarTempoReal: false,
                    obterIdioma: () => this.idiomaCodigoAutomate || 'pt_BR',
                    obterVariaveis: () => varsFxLista,
                    aoAlterar: (nv) => { if (typeof aplicarFn === 'function') aplicarFn(nv); }
                });
                bar.appendChild(this._microBtn('🪄 Wizard Pipe', 'Abrir Wizard tipado de fórmulas Pipe (90 categorias / 592 funções)', false, () => ctrlIntFx.abrirWizard(), '#a78bfa'));
            }
            return bar;
        }

        obterModoEditorIdealPorMonitor(larguraOpc = null) {
            const w = Number.isFinite(Number(larguraOpc)) && Number(larguraOpc) > 0
                ? Number(larguraOpc)
                : ((typeof window !== 'undefined' && (window.innerWidth || (window.screen && window.screen.availWidth))) || 1280);
            return w >= 1280 ? 'split' : 'linhas';
        }

        _abrirPrimeiroDiagnosticoItem(diag, tipo, itemId, tituloFallback = '') {
            const prim = diag && diag.primeiro ? diag.primeiro : null;
            const tp = String((prim && prim.alvoTipo) || tipo || '').toLowerCase();
            const idAlvo = String((prim && prim.alvoId) || itemId || '');
            if (tp === 'comando' && idAlvo) {
                this.modoEditorComando = this.obterModoEditorIdealPorMonitor();
                this.abrirItemEmAba('editor_comando', idAlvo, tituloFallback || (idAlvo + '()'));
                const lnErr = Number(prim && prim.linha) || 0;
                if (lnErr > 0) {
                    setTimeout(() => {
                        if (this._studioEditorLiveRef && this._studioEditorLiveRef.txtEd) {
                            this._selecionarLinhaNoEditorStudio(this._studioEditorLiveRef.txtEd, lnErr);
                        }
                    }, 70);
                }
                return;
            }
            if (tp === 'objeto' && idAlvo) { this.abrirItemEmAba('editor_objeto', idAlvo, '@_' + idAlvo.replace(/^@_?/, '')); return; }
            if (tp === 'evento') { this.navegarPara({ tipo: 'eventos', itemId: idAlvo || null }); return; }
            if (tp === 'dialogo') { this.dialogoSelecionadoId = idAlvo; this.navegarPara({ tipo: 'dialogos', dialogoSelecionadoId: idAlvo }); return; }
            if (tp === 'variavel') { this.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'todas' }); return; }
            this.navegarPara({ tipo: 'erros_auditoria' });
        }

        _criarBotaoDiagnosticoSimbolo(diag, onClicar) {
            if (!diag || diag.total === 0) {
                return dom('span', { display: 'inline-block', width: '18px', textAlign: 'center', fontSize: '11px', opacity: '0.2' }, '');
            }
            const btn = dom('button', {
                border: 'none', background: 'transparent', padding: '0', margin: '0',
                cursor: 'pointer', fontSize: '12.5px', lineHeight: '1',
                color: diag.cor, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                width: '20px', height: '18px', borderRadius: '3px'
            }, diag.simbolo);
            btn.type = 'button';
            btn.title = diag.tooltip || (diag.qtdErros > 0 ? `${diag.qtdErros} erro(s)` : `${diag.qtdAvisos} aviso(s)`);
            btn.addEventListener('mouseenter', () => { btn.style.background = diag.qtdErros > 0 ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.18)'; });
            btn.addEventListener('mouseleave', () => { btn.style.background = 'transparent'; });
            btn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                if (typeof onClicar === 'function') onClicar(diag);
            });
            return btn;
        }

        _criarParHierarquiaGenerico(chaveBase, qtdPais, qtdFilhos, tipPais = '', tipFilhos = '', opcoes = {}) {
            if (!this._hierarquiaExpandidaPadrao) this._hierarquiaExpandidaPadrao = {};
            const pad2 = (n) => String(Math.max(0, Number(n) || 0)).padStart(2, '0');
            const simbP = (opcoes && opcoes.simbEsq) || '⬆';
            const simbF = (opcoes && opcoes.simbDir) || '⬇';
            const grp = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: '0' });
            const criarBtnH = (simb, qtd, ativo, corAtivo, bgAtivo, dica, chaveState) => {
                const tem = Number(qtd) > 0;
                const b = dom('button', {
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '2px',
                    minWidth: '42px', padding: '1px 5px', borderRadius: '3px',
                    border: '1px solid ' + (ativo ? corAtivo : '#334155'),
                    background: ativo ? bgAtivo : '#0f172a',
                    color: tem ? (ativo ? '#ffffff' : corAtivo) : '#475569',
                    fontFamily: 'Consolas, monospace', fontSize: '9.5px', fontWeight: '700',
                    cursor: tem ? 'pointer' : 'default', lineHeight: '1.35', opacity: tem ? '1' : '0.55'
                }, `${simb} ${pad2(qtd)}`);
                b.type = 'button';
                b.disabled = !tem;
                b.title = dica || (tem ? `${qtd} relação(ões) — clique para expandir/recolher` : 'Nenhuma relação');
                if (tem) {
                    b.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        this._hierarquiaExpandidaPadrao[chaveState] = !this._hierarquiaExpandidaPadrao[chaveState];
                        this.renderizar();
                    });
                }
                return b;
            };
            if (qtdPais !== null && qtdPais !== undefined) {
                const chP = chaveBase + ':p';
                grp.appendChild(criarBtnH(simbP, qtdPais, Boolean(this._hierarquiaExpandidaPadrao[chP]), '#60a5fa', '#1d4ed8', tipPais, chP));
            }
            if (qtdFilhos !== null && qtdFilhos !== undefined) {
                const chF = chaveBase + ':f';
                grp.appendChild(criarBtnH(simbF, qtdFilhos, Boolean(this._hierarquiaExpandidaPadrao[chF]), '#a78bfa', '#6d28d9', tipFilhos, chF));
            }
            return grp;
        }

        /* ADR-111 / UX-94: Par padronizado L/E (Leituras / Escritas) visualmente idêntico ao ⬆ Pai / ⬇ Filho de Comandos & Funções */
        _montarParLeituraEscritaPadrao(chaveBase, refs, filtroCmdId = '', extrasEscrita = []) {
            const listaL = ((refs && Array.isArray(refs.leituras)) ? refs.leituras : []).filter((r) => !filtroCmdId || r.id === filtroCmdId);
            const listaE = ((refs && Array.isArray(refs.escritas)) ? refs.escritas : []).filter((r) => !filtroCmdId || r.id === filtroCmdId);
            const agrupaPorDestino = (arr) => {
                const mp = new Map();
                arr.forEach((r) => {
                    const k = `${r.tipo || 'comando'}::${r.id || r.rotulo}`;
                    if (!mp.has(k)) mp.set(k, { tipo: r.tipo || 'comando', id: r.id, rotulo: r.rotulo, qtd: 0, caminho: r.caminho || '', detalhe: r.detalhe || '' });
                    const it = mp.get(k);
                    it.qtd++;
                    if (!it.caminho && r.caminho) it.caminho = r.caminho;
                });
                return Array.from(mp.values());
            };
            const grpL = agrupaPorDestino(listaL);
            const grpE = agrupaPorDestino(listaE);
            const qtdL = listaL.length;
            const qtdE = listaE.length + (Array.isArray(extrasEscrita) ? extrasEscrita.length : 0);
            const parEl = this._criarParHierarquiaGenerico(
                chaveBase,
                qtdL,
                qtdE,
                qtdL > 0 ? `${qtdL} leitura(s) em ${grpL.length} rotina(s) — clique para expandir acima` : 'Nenhuma leitura registrada',
                qtdE > 0 ? `${qtdE} escrita(s)/origem(ns) — clique para expandir abaixo` : 'Nenhuma escrita registrada',
                { simbEsq: 'L', simbDir: 'E' }
            );
            const montarChipRef = (it, corChip) => ({
                rotulo: `${it.tipo === 'tela' ? '💬 @@_' : '⚡ '}${String(it.id || it.rotulo).replace(/\(\)\s*$/, '')}${it.tipo === 'comando' ? '()' : ''}${it.qtd > 1 ? ' ×' + it.qtd : ''}`,
                cor: corChip,
                tooltip: `${it.rotulo || it.id}${it.detalhe ? ' (' + it.detalhe + ')' : ''} — clique para abrir`,
                onClick: it.tipo === 'comando'
                    ? (() => { if (it.caminho) this.caminhoLinhaSelecionada = it.caminho; this.abrirItemEmAba('editor_comando', it.id, String(it.id || '').replace(/\(\)\s*$/, '') + '()'); })
                    : (it.tipo === 'tela' ? (() => { this.dialogoSelecionadoId = it.id; this.navegarPara({ tipo: 'dialogos', dialogoSelecionadoId: it.id }); }) : null)
            });
            const acimaEl = this._hierarquiaExpandidaPadrao && this._hierarquiaExpandidaPadrao[chaveBase + ':p']
                ? this._criarPainelRefsHierarquia('pai', `Leituras (${qtdL})`, grpL.map((it) => montarChipRef(it, '#93c5fd')))
                : null;
            const itensEChips = [].concat(
                Array.isArray(extrasEscrita) ? extrasEscrita : [],
                grpE.map((it) => montarChipRef(it, '#c4b5fd'))
            );
            const abaixoEl = this._hierarquiaExpandidaPadrao && this._hierarquiaExpandidaPadrao[chaveBase + ':f']
                ? this._criarPainelRefsHierarquia('filho', `Escritas / Origem (${qtdE})`, itensEChips)
                : null;
            return { parEl, acimaEl, abaixoEl, qtdL, qtdE };
        }

        _criarPainelRefsHierarquia(direcao, titulo, itens = []) {
            if (!Array.isArray(itens) || itens.length === 0) return null;
            const ehPai = direcao === 'pai';
            const cor = ehPai ? '#60a5fa' : '#a78bfa';
            const box = dom('div', {
                marginLeft: '16px', marginTop: ehPai ? '2px' : '0', marginBottom: ehPai ? '0' : '3px',
                padding: '4px 8px', background: '#0b1120',
                border: '1px solid #1e293b', borderLeft: '2px solid ' + cor, borderRadius: '4px',
                display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px', fontSize: '10.5px'
            });
            box.appendChild(dom('span', { color: cor, fontWeight: '700', fontSize: '10px', whiteSpace: 'nowrap' }, (ehPai ? '⬆ ' : '⬇ ') + titulo + ':'));
            itens.forEach((it) => {
                const b = dom('button', {
                    background: '#1e293b', color: it.cor || '#e2e8f0', border: '1px solid #334155',
                    borderRadius: '3px', padding: '1px 6px', fontSize: '10px', fontFamily: 'Consolas, monospace',
                    cursor: typeof it.onClick === 'function' ? 'pointer' : 'default', whiteSpace: 'nowrap'
                }, it.rotulo || '');
                b.type = 'button';
                if (it.tooltip) b.title = it.tooltip;
                if (typeof it.onClick === 'function') b.addEventListener('click', (ev) => { ev.stopPropagation(); it.onClick(); });
                box.appendChild(b);
            });
            return box;
        }

        _renderizarGradeEntidadesPadronizada(opcoes = {}) {
            const itens = Array.isArray(opcoes.itens) ? opcoes.itens : [];
            const colsBrutas = Array.isArray(opcoes.colunas) ? opcoes.colunas : [];
            const wrap = dom('div', { display: 'flex', flexDirection: 'column', gap: opcoes.gap || '3px', width: '100%', marginBottom: opcoes.marginBottom || '8px' });
            if (itens.length === 0) return wrap;

            const ehVazioCel = (v) => v === undefined || v === null || v === '' || (v && v.nodeType === 1 && !v.textContent && v.children.length === 0 && !['INPUT', 'SELECT', 'BUTTON'].includes(v.tagName));

            /* 1) Filtrar apenas colunas aplicáveis: remove automaticamente colunas sem dados (ex: diag sem erros, hierarquia inexistente, colunas opcionais vazias) */
            const colsAtivas = colsBrutas.filter((col) => {
                if (!col || col.aplicavel === false) return false;
                if (col.obrigatoria) return true;
                if (col.id === 'diag') return itens.some((it) => it && it.diag && it.diag.total > 0);
                return itens.some((it) => {
                    if (!it || !it.celulas) return false;
                    const v = it.celulas[col.id];
                    if (v === undefined || v === null || v === '') return false;
                    if (typeof v === 'string') return v.trim().length > 0 && v.trim() !== '-';
                    return !ehVazioCel(v);
                });
            });

            /* 2) Calcular gridTemplateColumns único e uniforme (garante alinhamento vertical perfeito; Descrição tem baixa prioridade e corta com ellipsis) */
            const medirTextoCol = (col) => {
                let maxC = String(col.titulo || '').length;
                itens.forEach((it) => {
                    const v = it && it.celulas ? it.celulas[col.id] : '';
                    let len = 0;
                    if (typeof v === 'string' || typeof v === 'number') len = String(v).length;
                    else if (v && v.nodeType === 1) len = String(v.dataset && v.dataset.lenMedida ? v.dataset.lenMedida : (v.textContent || '')).trim().length;
                    if (len > maxC) maxC = len;
                });
                return maxC;
            };

            const temBaixaPrio = colsAtivas.some((c) => c.prioridadeBaixa);
            const tracks = colsAtivas.map((col) => {
                if (col.largura) return col.largura;
                if (col.id === 'diag') return '22px';
                if (col.id === 'status') return '24px';
                if (col.id === 'acoes') return 'auto';
                if (col.prioridadeBaixa) return `minmax(${col.minPx || 70}px, ${col.peso || 1}fr)`;
                if (col.flex) return `minmax(${col.minPx || 120}px, ${col.peso || 1.2}fr)`;
                const maxCh = medirTextoCol(col);
                const teto = Number(col.maxCh || 36);
                const piso = Number(col.minCh || 6);
                const chFinal = Math.max(piso, Math.min(teto, maxCh + (col.extraCh || 2)));
                if (col.id === 'uid' && !temBaixaPrio) return `minmax(${chFinal}ch, 1.4fr)`;
                return `${chFinal}ch`;
            });
            const templateCols = tracks.join(' ');

            /* 3) Cabeçalho compacto alinhado exatamente no mesmo grid */
            if (opcoes.mostrarCabecalho !== false) {
                const hdr = dom('div', {
                    display: 'grid', gridTemplateColumns: templateCols, alignItems: 'center', gap: '6px',
                    padding: '2px 8px', color: '#64748b', fontSize: '9.5px', fontWeight: '700',
                    textTransform: 'uppercase', letterSpacing: '0.04em', userSelect: 'none'
                });
                colsAtivas.forEach((col) => {
                    const celH = dom('div', {
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        textAlign: col.alinhamento || (col.id === 'acoes' ? 'right' : 'left')
                    }, col.titulo || '');
                    hdr.appendChild(celH);
                });
                wrap.appendChild(hdr);
            }

            /* 4) Renderização das linhas com cabeçalhos de grupo opcionais e blocos expansíveis acima/abaixo */
            itens.forEach((it) => {
                if (!it) return;
                if (it.cabecalhoGrupoEl) wrap.appendChild(it.cabecalhoGrupoEl);
                if (it.acimaEl) wrap.appendChild(it.acimaEl);

                const temErro = Boolean(it.diag && it.diag.qtdErros > 0);
                const temAviso = Boolean(!temErro && it.diag && it.diag.qtdAvisos > 0);
                const bordaEsqFinal = temErro ? '#ef4444' : (temAviso ? '#f59e0b' : (it.bordaEsq || '#475569'));
                const bordaFinal = temErro ? '#991b1b' : (temAviso ? '#92400e' : (it.borda || '#334155'));
                const bgFinal = temErro ? 'rgba(127, 29, 29, 0.22)' : (it.bg || '#1e293b');

                const row = dom('div', {
                    display: 'grid', gridTemplateColumns: templateCols, alignItems: 'center', gap: '6px',
                    padding: '4px 8px', background: bgFinal,
                    border: '1px solid ' + bordaFinal, borderLeft: '3px solid ' + bordaEsqFinal,
                    borderRadius: '4px', fontSize: '11.5px',
                    cursor: typeof it.onClick === 'function' ? 'pointer' : 'default',
                    opacity: it.opacidade !== undefined ? String(it.opacidade) : '1'
                });
                if (it.tooltip) row.title = it.tooltip;
                if (typeof it.onClick === 'function') row.addEventListener('click', (ev) => it.onClick(ev));

                colsAtivas.forEach((col) => {
                    const celWrap = dom('div', {
                        minWidth: '0',
                        overflow: col.permitirOverflow ? 'visible' : 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: col.permitirQuebra ? 'normal' : 'nowrap',
                        textAlign: col.alinhamento || (col.id === 'acoes' ? 'right' : 'left'),
                        display: col.id === 'acoes' || col.id === 'diag' || col.id === 'status' ? 'flex' : 'block',
                        justifyContent: col.id === 'acoes' ? 'flex-end' : (col.id === 'diag' || col.id === 'status' ? 'center' : 'flex-start'),
                        alignItems: 'center'
                    });
                    const val = it.celulas ? it.celulas[col.id] : null;
                    if (val && val.nodeType === 1) {
                        celWrap.appendChild(val);
                    } else if (val !== undefined && val !== null && val !== '') {
                        const txtStr = String(val);
                        const sp = dom('span', {
                            color: col.prioridadeBaixa ? '#94a3b8' : '#cbd5e1',
                            fontFamily: col.mono ? 'Consolas, monospace' : 'inherit',
                            fontSize: col.prioridadeBaixa ? '10.5px' : 'inherit'
                        }, txtStr);
                        if (col.prioridadeBaixa && txtStr) sp.title = txtStr;
                        celWrap.appendChild(sp);
                    }
                    row.appendChild(celWrap);
                });

                wrap.appendChild(row);
                if (it.abaixoEl) wrap.appendChild(it.abaixoEl);
            });

            return wrap;
        }

        // PRIMITIVAS DE UI COMPACTAS
        // =====================================================================
        _btnIde(txt, bg, cor, fn, desabilitado) {
            const bgLow = String(bg || '').toLowerCase();
            const ehSecundario = (bgLow === '#334155' || bgLow === '#1e293b');
            const bgFinal = desabilitado ? 'var(--st-bg-sub)' : (ehSecundario ? 'var(--st-bg-sub)' : bg);
            const corFinal = desabilitado ? 'var(--st-fg-dim)' : ((ehSecundario && String(cor || '').toLowerCase() === '#ffffff') ? 'var(--st-fg)' : cor);
            const b = dom('button', {
                padding: '3.5px 8px',
                borderRadius: '4px',
                border: '1px solid var(--st-border)',
                background: bgFinal,
                color: corFinal,
                fontSize: '11px',
                fontWeight: '600',
                cursor: desabilitado ? 'not-allowed' : 'pointer',
                whiteSpace: 'nowrap'
            }, txt);
            b.type = 'button';
            b.disabled = Boolean(desabilitado);
            if (!desabilitado && fn) b.addEventListener('click', fn);
            return b;
        }

        _microBtn(txt, dica, desab, fn, corCustom) {
            const b = dom('button', {
                padding: '1px 5px',
                borderRadius: '3px',
                border: '1px solid #334155',
                background: '#0f172a',
                color: desab ? '#334155' : (corCustom || '#cbd5e1'),
                fontFamily: 'Consolas, monospace',
                fontSize: '10.5px',
                cursor: desab ? 'default' : 'pointer'
            }, txt);
            b.type = 'button';
            b.disabled = Boolean(desab);
            if (dica) b.title = dica;
            if (!desab && fn) b.addEventListener('click', fn);
            return b;
        }

        _pill(txt, bg, cor) {
            return dom('span', {
                padding: '1px 6px',
                borderRadius: '999px',
                background: bg,
                color: cor,
                border: '1px solid #334155',
                fontSize: '10px',
                fontWeight: '700',
                whiteSpace: 'nowrap'
            }, txt);
        }

        /* ADR-115 / UX-15 / UX-26 / ENG-06: Central de Mensagens Unificada do Studio (Toast UX-15 + Monitor Global + Top-Layer opcional) */
        notificarCentral(nivel = 'info', mensagem = '', opcoes = {}) {
            const SYSLOG_NOMES = ['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug'];
            const SYSLOG_MAPA = {
                '0': 0, emerg: 0, log_emerg: 0, emergency: 0, emergencia: 0, panic: 0, fatal: 0,
                '1': 1, alert: 1, log_alert: 1, alerta_critico: 1,
                '2': 2, crit: 2, log_crit: 2, critical: 2, critico: 2,
                '3': 3, err: 3, log_err: 3, error: 3, erro: 3,
                '4': 4, warning: 4, log_warning: 4, warn: 4, aviso: 4, alerta: 4,
                '5': 5, notice: 5, log_notice: 5, notificacao: 5,
                '6': 6, info: 6, log_info: 6, informativo: 6, ok: 6, success: 6, sucesso: 6,
                '7': 7, debug: 7, log_debug: 7, depuracao: 7, trace: 7
            };
            const nivStr = String(nivel !== undefined && nivel !== null ? nivel : 'info').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            const syslogNivel = (typeof nivel === 'number' && Number.isFinite(nivel))
                ? Math.max(0, Math.min(7, Math.floor(nivel)))
                : (Object.prototype.hasOwnProperty.call(SYSLOG_MAPA, nivStr) ? SYSLOG_MAPA[nivStr] : 6);
            const syslogNome = SYSLOG_NOMES[syslogNivel] || 'info';
            const ehErro = syslogNivel <= 3;
            const ehAlerta = syslogNivel === 4;
            const msgLimpa = String(mensagem || '').replace(/^[✓✅⚠⚠️❌⛔ℹ\s]+/u, '').trim();
            if (!msgLimpa) return false;
            this.avisoTipo = ehErro ? 'erro' : (ehAlerta ? 'alerta' : 'ok');
            this.avisoTexto = (ehErro || ehAlerta) ? (`⚠ ${msgLimpa}`) : msgLimpa;

            if ((ehErro || ehAlerta || opcoes.forcarMonitor) && !opcoes.jaPublicouMonitor && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    _comEnviarRuntime({
                        acao: 'AUTOMATE_MONITOR_PUBLICAR_DIAGNOSTICO',
                        diagnostico: {
                            origem: String(opcoes.origem || 'studio_central'),
                            codigo: String(opcoes.codigo || (ehErro ? 'CONTRATO_BLOQUEIO' : 'CONTRATO_AVISO')),
                            severidade: syslogNome,
                            syslogNivel,
                            contextoId: String(opcoes.contextoId || this.contextoAbertoId || ''),
                            mensagem: msgLimpa,
                            ts: Date.now()
                        }
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                } catch (_) { }
            }

            if (opcoes.topLayer && typeof window !== 'undefined' && typeof window.JusGovLibUiTela === 'function') {
                try {
                    const uiT = new window.JusGovLibUiTela({ idHostPadrao: 'jusgov-studio-central-msg' });
                    uiT.exibirNaTela({
                        idHost: 'jusgov-studio-central-msg',
                        mensagem: this.avisoTexto,
                        corBorda: ehErro ? '#ef4444' : (ehAlerta ? '#f59e0b' : '#10b981'),
                        duracaoMs: ehErro ? 8000 : 4500,
                        posicao: 'topo_centro'
                    }).catch(() => { });
                } catch (_) { }
            }

            if (!opcoes.evitarRender && typeof this.renderizar === 'function') this.renderizar();
            return true;
        }

        _inputIde(rotulo, valor, contratoOpc = null) {
            const wrap = dom('div');
            wrap.appendChild(dom('label', { display: 'block', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }, rotulo));
            const input = dom('input', {
                width: '100%', padding: '3.5px 6px', borderRadius: '4px', border: '1px solid #334155',
                background: '#020617', color: '#f8fafc', fontSize: '11.5px', fontFamily: 'Consolas, monospace', boxSizing: 'border-box'
            });
            input.type = 'text';
            input.value = valor !== undefined && valor !== null ? String(valor) : '';
            wrap.appendChild(input);
            /* ADR-115 / UX-101: Contrato Universal de Parâmetros automático em todo o Studio (segurança & estabilidade livre de erros) */
            const IntCtr = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
            if (contratoOpc !== false && IntCtr && typeof IntCtr.anexarContratoCampo === 'function') {
                const rotLow = String(rotulo || '').toLowerCase();
                if (!rotLow.includes('operações encadeadas')) {
                    IntCtr.anexarContratoCampo(input, contratoOpc || rotulo, { container: wrap });
                }
            }
            return { wrap, input };
        }

        _selectIde(rotulo, opcoes, valorAtual) {
            const wrap = dom('div');
            wrap.appendChild(dom('label', { display: 'block', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }, rotulo));
            const select = dom('select', {
                width: '100%', padding: '3.5px 6px', borderRadius: '4px', border: '1px solid #334155',
                background: '#020617', color: '#f8fafc', fontSize: '11.5px', fontFamily: 'Consolas, monospace', boxSizing: 'border-box'
            });
            opcoes.forEach((op) => {
                const o = dom('option', null, op.rotulo);
                o.value = op.valor;
                if (String(op.valor) === String(valorAtual)) o.selected = true;
                select.appendChild(o);
            });
            wrap.appendChild(select);
            return { wrap, select };
        }
    }

    if (typeof window !== 'undefined') {
        window.JusGovOptionsAutomate = JusGovOptionsAutomate;
        const iniciar = () => {
            if (document.getElementById('containerAutomateComandosObjetos')) {
                window.__jusGovOptionsAutomate = new JusGovOptionsAutomate('containerAutomateComandosObjetos');
                window.__jusGovOptionsAutomate.inicializar();
            }
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', iniciar, { once: true });
        } else {
            iniciar();
        }
    }
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_studio";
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
            origem: "src/mod-automate/automate-studio.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
