/**
 * ============================================================================
 * ARQUIVO: src/mod-automate/automate-studio.js
 * PROJETO: JusGovBR - Copia Inteligente & PJe Turbo
 * AUTOR/CONTATO: smarca@gmail.com
 * ============================================================================
 * @MAPA-IA:
 * - Classe Exportada: JusGovOptionsAutomate (window.JusGovOptionsAutomate)
 * - Dependencia Visual: JusGovOptionsAutomateVisual (automate-studio-visual.js)
 * - Canal: 4. Beta (Isolado - fora de mod-debug ate promocao estavel)
 * - Responsabilidade: Studio Integrado de Automacao v4 - combina Arvore
 *   Hierarquica Condensada multi-nivel (Contexto -> Categoria -> Subtela ->
 *   Item) com Interface Visual Avancada (Mapa Arquitetural em 3 colunas,
 *   Fluxograma de Nos/Bifurcacoes e Modo Split Codigo + Fluxograma), Barra de
 *   Abas Abertas, Undo/Redo, Drag & Drop de passos, Ctrl+S e execucao direta
 *   a partir do Banco de Dados JSON.
 * ============================================================================
 */
(function () {
    'use strict';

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
        { acao: 'CALL_EVENT', icone: '🔔', cor: '#34d399', tag: 'EVENT', rotuloCurto: 'Disparar Evento', rotulo: 'Disparar Evento (Executar seus Comandos)' },
        { acao: 'RETRY_BLOCK', icone: '🔁', cor: '#f59e0b', tag: 'RETRY', rotuloCurto: 'Bloco Retry', rotulo: 'Repetir Bloco em Caso de Erro (Espera Progressiva)' },
        { acao: 'TAB_SCOPE', icone: '🗂️', cor: '#2dd4bf', tag: 'TAB.ON', rotuloCurto: 'Escopo de Guia', rotulo: 'Executar Bloco no Escopo de uma Guia (tab.on)' },
        { acao: 'ONCE_PER_KEY', icone: '🔑', cor: '#38bdf8', tag: 'ONCE', rotuloCurto: 'Executar 1x por Chave', rotulo: 'Executar Bloco Apenas 1x por Chave Única' },
        { acao: 'THROW_ERROR', icone: '💥', cor: '#ef4444', tag: 'THROW', rotuloCurto: 'Lançar Erro', rotulo: 'Lançar Exceção (capturável por Try/Catch)' },
        { acao: 'RETURN', icone: '↩️', cor: '#a78bfa', tag: 'RETURN', rotuloCurto: 'Retornar Valor', rotulo: 'Encerrar Sub-rotina e Retornar Valor' },
        { acao: 'TRY_CATCH', icone: '🛡️', cor: '#10b981', tag: 'TRY', rotuloCurto: 'Try / Catch (Continuar se Falhar)', rotulo: 'Bloco Protegido Tentar / Capturar Exceção' },
        { acao: 'PARALLEL', icone: '⚡', cor: '#f59e0b', tag: 'PARAL', rotuloCurto: 'Paralelo (Multi-Ramo)', rotulo: 'Executar Múltiplos Ramos Simultaneamente' },
        { acao: 'READ_SUBTELA_STATES', icone: '🧭', cor: '#38bdf8', tag: 'ESTADOS', rotuloCurto: 'Ler Estados Subtela', rotulo: 'Ler Estados Declarativos da Subtela' },
        { acao: 'EVAL_EXPRESSION', icone: 'ƒx', cor: '#a3e635', tag: 'FX', rotuloCurto: 'Expressão Power Fx', rotulo: 'Avaliar Expressão Segura (Power Fx)' },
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
        { acao: 'DISPATCH_ACTION', icone: '📨', cor: '#818cf8', tag: 'IPC', rotuloCurto: 'Mensagem SW', rotulo: 'Enviar Comando ao Background SW' }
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
        { valor: 'ao_selecionar_processo', rotulo: '⚡ Ao selecionar novo processo' },
        { valor: 'ao_carregar_frame_tarefa', rotulo: '🪟 Ao carregar frame de tarefa' },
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
            this.mapaVisualAmpliado = {};
            this.subtelasAmpliado = true;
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
            this.modoEditorComando = 'split'; // 'linhas' | 'fluxo' | 'split' | 'json'
            this.pilhaHistorico = [];
            this.abasAbertas = []; // [{ chave, tipo, itemId, titulo, sujo }]

            this.nosExpandidos = {
                subtelas: false,
                eventos: true,
                comandos: false,
                objetos: false,
                sub_cmd_painel_tarefas: true,
                sub_cmd_frame_tarefa_processo: false,
                sub_cmd_autos_digitais: false,
                sub_obj_painel_tarefas: false,
                sub_obj_frame_tarefa_processo: false,
                sub_obj_autos_digitais: true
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

            this.motorVisual = (typeof window !== 'undefined' && typeof window.JusGovOptionsAutomateVisual === 'function')
                ? new window.JusGovOptionsAutomateVisual(this)
                : null;

            this._registrarAtalhoTeclado();
            this._registrarMenuCopiarNomes();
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
            document.addEventListener('contextmenu', (ev) => {
                removerMenu();
                if (!this.container || !this.container.contains(ev.target)) return;
                const selTxt = (window.getSelection && String(window.getSelection().toString() || '').trim()) || '';
                if (selTxt.length > 0) return;
                const tg = ev.target;
                if (tg && tg.closest && tg.closest('input, textarea, select, [contenteditable="true"]')) return;
                const bruto = extrairNomeAlvo(tg);
                if (!bruto) return;
                ev.preventDefault();
                const temArroba = bruto.startsWith('@');
                const limpo = bruto.replace(/^@/, '');
                const ehObj = temArroba || /^Obj_/i.test(limpo);
                const ehVar = /^(?:Var_|v_|c_|s_|t_|al_|g_|_)[A-Za-z0-9_.\-ºª]+$/.test(limpo);
                const menu = document.createElement('div');
                menu.id = 'jusgov-studio-ctx-copy';
                menu.style.cssText = 'position:fixed;z-index:2147483647;min-width:170px;background:#0f172a;color:#e2e8f0;border:1px solid #38bdf8;border-radius:6px;padding:4px;box-shadow:0 10px 26px rgba(0,0,0,0.55);font-family:Consolas,monospace;font-size:11px;display:flex;flex-direction:column;gap:2px;';
                const addOp = (rotulo, valorCopiar) => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.textContent = rotulo;
                    b.style.cssText = 'text-align:left;background:transparent;color:#e2e8f0;border:none;border-radius:4px;padding:5px 8px;cursor:pointer;font-family:inherit;font-size:11px;white-space:nowrap;';
                    b.addEventListener('mouseenter', () => { b.style.background = '#1e293b'; b.style.color = '#38bdf8'; });
                    b.addEventListener('mouseleave', () => { b.style.background = 'transparent'; b.style.color = '#e2e8f0'; });
                    b.addEventListener('click', (eClick) => { eClick.stopPropagation(); removerMenu(); copiarTexto(valorCopiar); });
                    menu.appendChild(b);
                };
                addOp('📋 Copiar "' + limpo + '"', limpo);
                if (ehObj) {
                    addOp('📋 Copiar "@' + limpo + '"', '@' + limpo);
                    addOp('📋 Copiar "obj.' + limpo + '"', 'obj.' + limpo);
                } else if (ehVar) {
                    addOp('📋 Copiar "${' + limpo + '}"', '${' + limpo + '}');
                }
                document.body.appendChild(menu);
                const vw = window.innerWidth || 1280;
                const vh = window.innerHeight || 720;
                const rect = menu.getBoundingClientRect();
                menu.style.left = Math.max(6, Math.min(ev.clientX, vw - rect.width - 8)) + 'px';
                menu.style.top = Math.max(6, Math.min(ev.clientY, vh - rect.height - 8)) + 'px';
            });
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

        _aplicarPrefixoUid(bruto, tipoPrefixo = '') {
            const limpo = this._sanitizarUid(bruto);
            if (!limpo || !tipoPrefixo) return limpo;
            const raizPref = tipoPrefixo.replace(/_+$/, '');
            const rxPref = new RegExp('^' + raizPref + '_+', 'i');
            if (rxPref.test(limpo)) {
                const resto = limpo.replace(rxPref, '');
                return resto ? (tipoPrefixo + resto) : tipoPrefixo;
            }
            return tipoPrefixo + limpo;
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
            return miolo ? this._aplicarPrefixoUid(miolo, tipoPrefixo) : tipoPrefixo;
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

        async inicializar() {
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
            this.renderizar();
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
                tituloHome.addEventListener('click', () => {
                    if (!this.contextoAbertoId) return;
                    if (this.visaoAtual && this.visaoAtual.tipo === 'raiz_contexto') {
                        this.sairParaListaContextos();
                    } else {
                        this.navegarPara({ tipo: 'raiz_contexto', filtroSubtela: 'TODAS' });
                    }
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
                    chrome.runtime.sendMessage({ acao: 'AUTOMATE_ENCERRAR_SESSAO', escopo: 'todas' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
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
                        chrome.runtime.sendMessage({ acao: 'OBTER_PACOTES_MODULO', modulo: 'mod-automate' }, (x) => res(chrome.runtime.lastError ? null : x));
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
                        rPacs.itens.filter((it) => it.tipo === 'json' && it.dados).forEach((it) => addP(it.dados));
                        const ClsMdSt = (typeof window !== 'undefined' && typeof window.JusGovAutomateParserMd === 'function') ? window.JusGovAutomateParserMd : null;
                        if (ClsMdSt) {
                            const parserSt = new ClsMdSt();
                            rPacs.itens.filter((it) => it.tipo === 'md' && it.texto).forEach((it) => { try { addP(parserSt.compilarMarkdownParaDados(it.texto)); } catch (_) { } });
                        }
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
                    chrome.runtime.sendMessage({ acao: 'AUTOMATE_GLOBAL_STATUS' }, (r) => res(chrome.runtime.lastError ? null : r));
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
            if (msg) {
                this.avisoTexto = msg;
                this.avisoTipo = 'ok';
            }
            this.renderizar();
        }

        // =====================================================================
        // NAVEGACAO HIERARQUICA + BARRA DE ABAS ABERTAS
        // =====================================================================
        entrarNoContexto(ctxId) {
            this.pilhaHistorico = [];
            this.abasAbertas = [];
            this.cacheRascunhosCmd = {};
            this.cacheRascunhosObj = {};
            this.contextoAbertoId = ctxId;
            this.atualizarPresencaGuiaCtx(this.obterContexto(ctxId));
            this.visaoAtual = { tipo: 'raiz_contexto', filtroSubtela: 'TODAS', itemId: null };
            this.buscaLista = '';
            this.renderizar();
        }

        sairParaListaContextos() {
            this.contextoAbertoId = null;
            this.pilhaHistorico = [];
            this.abasAbertas = [];
            this.renderizar();
        }

        _descreverVisaoCurta(v) {
            if (!v) return 'Contextos';
            if (v.itemId) return String(v.itemId);
            const m = { raiz_contexto: 'Arquitetura', comandos: 'Comandos', eventos: 'Eventos', objetos: 'Objetos', subtelas: 'Subtelas', variaveis: 'Variáveis & Matrizes', editor_objetos_lote: 'Lote Objetos' };
            return m[v.tipo] || v.tipo || 'Anterior';
        }

        navegarPara(novaVisao) {
            this.avisoTexto = '';
            const snap = clonar(this.visaoAtual);
            snap._rotuloRetorno = this._descreverVisaoCurta(this.visaoAtual);
            this.pilhaHistorico.push(snap);
            this.visaoAtual = Object.assign({ filtroSubtela: 'TODAS', itemId: null }, novaVisao);
            this.caminhoLinhaEditando = null;
            this.caminhoLinhaSelecionada = null;
            this.pilhaUndoCmd = [];
            this.pilhaRedoCmd = [];
            this.renderizar();
        }

        abrirItemEmAba(tipoEditor, itemId, titulo) {
            const chave = tipoEditor + ':' + itemId;
            if (!this.abasAbertas.some((a) => a.chave === chave)) {
                this.abasAbertas.push({
                    chave,
                    tipo: tipoEditor,
                    itemId,
                    titulo: String(titulo || itemId),
                    sujo: false
                });
            }
            this.navegarPara({ tipo: tipoEditor, itemId, filtroSubtela: this.visaoAtual.filtroSubtela });
        }

        fecharAba(chave, ev) {
            if (ev) ev.stopPropagation();
            const idx = this.abasAbertas.findIndex((a) => a.chave === chave);
            if (idx < 0) return;
            const aba = this.abasAbertas[idx];
            delete this.cacheRascunhosCmd[aba.itemId];
            delete this.cacheRascunhosObj[aba.itemId];
            this.abasAbertas.splice(idx, 1);
            if (this.visaoAtual.tipo === aba.tipo && this.visaoAtual.itemId === aba.itemId) {
                if (this.abasAbertas.length > 0) {
                    const prox = this.abasAbertas[Math.max(0, idx - 1)];
                    this.visaoAtual = { tipo: prox.tipo, itemId: prox.itemId, filtroSubtela: 'TODAS' };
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
            const chave = 'editor_comando:' + this.visaoAtual.itemId;
            const aba = this.abasAbertas.find((a) => a.chave === chave);
            if (aba) aba.sujo = true;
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

        async excluirContexto(ctx) {
            if (!ctx || !ctx.id) return;
            const nomeExib = ctx.nome || ctx.id;
            if (typeof confirm === 'function' && !confirm(`Deseja excluir o contexto "${nomeExib}" (${ctx.id}) e todas as suas subtelas, rotinas, objetos e variáveis?`)) {
                return;
            }
            const idAlvo = ctx.id;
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
            if (this.contextoAbertoId === idAlvo) {
                this.contextoAbertoId = null;
                this.pilhaHistorico = [];
                this.abasAbertas = [];
            }
            await this.persistirTudo(`Contexto "${nomeExib}" excluído com sucesso.`);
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
                if (on) {
                    pill.textContent = '↻ Testando...';
                    pill.style.color = '#fcd34d';
                    await this.executarPseudoTesteContexto(ctxAlvo, false, false);
                } else {
                    pill.textContent = '↻ Verificando...';
                    pill.style.color = '#fcd34d';
                    const ficouOn = await this.atualizarPresencaGuiaCtx(ctxAlvo, true);
                    if (ficouOn) {
                        await this.executarPseudoTesteContexto(ctxAlvo, false, false);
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

        _envolverComCabecalhoHash(conteudoBruto, escopo) {
            const norm = String(conteudoBruto || '').replace(/\r\n?/g, '\n');
            const agora = new Date();
            const p2 = (n) => String(n).padStart(2, '0');
            const dataFmt = `${p2(agora.getDate())}/${p2(agora.getMonth() + 1)}/${agora.getFullYear()} ${p2(agora.getHours())}:${p2(agora.getMinutes())}:${p2(agora.getSeconds())}`;
            const cabSemHash = `/* ============================================================================\n * Addon: JusGovBR\n * Origem: automate\n * Escopo: ${escopo}\n * Data: ${dataFmt}\n * ============================================================================ */\n`;
            const hash = this._calcularHashAutomate(cabSemHash + norm);
            const cabComHash = `/* ============================================================================\n * Addon: JusGovBR\n * Origem: automate\n * Escopo: ${escopo}\n * Data: ${dataFmt}\n * Hash: ${hash}\n * ============================================================================ */\n`;
            return cabComHash + norm;
        }

        _validarEExtrairCabecalhoHash(textoBruto) {
            const bruto = String(textoBruto || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
            const m = bruto.match(/^\s*\/\*([\s\S]*?)\*\//);
            if (!m) return { ok: true, temHash: false, escopo: '', payload: bruto.trim() };
            const blocoCompleto = m[0];
            const bloco = m[1];
            const mOrig = bloco.match(/^[ \t]*\*?[ \t]*Origem:[ \t]*(.+)$/im);
            const origemArq = mOrig ? mOrig[1].trim().toLowerCase() : '';
            if (origemArq && origemArq !== 'automate') {
                return { ok: false, motivo: 'Este arquivo pertence a "' + origemArq + '" e nao pode ser importado em Automacao.' };
            }
            const mEsc = bloco.match(/^[ \t]*\*?[ \t]*Escopo:[ \t]*(.+)$/im);
            const escopo = mEsc ? mEsc[1].trim() : '';
            const matchesHash = [...bloco.matchAll(/^[ \t]*\*?[ \t]*Hash:[ \t]*([0-9a-fA-F]+)[ \t]*$/gim)];
            const payload = bruto.replace(/^\s*(?:\/\*[\s\S]*?\*\/\s*)+/, '').trim();
            if (matchesHash.length === 0) return { ok: true, temHash: false, escopo, payload };
            if (matchesHash.length > 1) return { ok: false, motivo: 'Múltiplas linhas de Hash no cabeçalho.' };
            const hashDeclarado = matchesHash[0][1].trim().toLowerCase();
            const linhasBloco = blocoCompleto.split('\n');
            let removeu = false;
            const filtradas = linhasBloco.filter((lin) => {
                if (!removeu && /^[ \t]*\*?[ \t]*Hash:[ \t]*[0-9a-fA-F]+[ \t]*$/i.test(lin)) { removeu = true; return false; }
                return true;
            });
            const paraHash = bruto.slice(0, m.index) + filtradas.join('\n') + bruto.slice(m.index + blocoCompleto.length);
            const hashCalc = this._calcularHashAutomate(paraHash).toLowerCase();
            if (hashCalc !== hashDeclarado) {
                return { ok: false, motivo: 'Hash de integridade inválido (arquivo adulterado ou corrompido).' };
            }
            return { ok: true, temHash: true, escopo, payload };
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
                variaveisGlobaisPreDefinidas: ctxAlvo ? [] : this.obterTodasGlobaisPreDefinidas(),
                variaveisPadrao: (!ctxAlvo && this.dadosBase.variaveisPadrao) ? this.dadosBase.variaveisPadrao : {},
                contextos: contextosConsolidados
            };
            const conteudoJson = this._envolverComCabecalhoHash(JSON.stringify(pacoteDados, null, 2), escopo);
            const conteudoMd = parserMd ? this._envolverComCabecalhoHash(parserMd.serializarDadosParaMarkdown(pacoteDados), escopo) : conteudoJson;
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

        importarJson(ctxAlvo = null, modoAnexar = false) {
            const inp = document.createElement('input');
            inp.type = 'file';
            inp.accept = '.md,.json,text/markdown,application/json';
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
                    const bruto = verHash.payload;
                    const parserMd = this._obterParserMd();
                    let contextosImp = [];
                    let globaisImp = [];
                    let tipoExpArq = verHash.escopo || '';

                    const nomeArqLow = String(f.name || '').toLowerCase();
                    const ehMd = nomeArqLow.endsWith('.md') || (!nomeArqLow.endsWith('.json') && bruto.trim().startsWith('#'));
                    if (ehMd) {
                        if (!parserMd) throw new Error('Parser Markdown indisponivel.');
                        const ast = parserMd.compilarMarkdownParaDados(bruto);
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

                    if (ctxAlvo) {
                        // Importação INTERNA (dentro de um contexto): importa apenas o conteúdo, preservando UID/nome do contexto atual
                        this._aplicarContextoImportado(contextosImp[0], ctxAlvo.id, ctxAlvo.nome, ctxAlvo.urlsBase, modoAnexar, false);
                        this.cacheRascunhosCmd = {};
                        this.cacheRascunhosObj = {};
                        await this.persistirTudo(modoAnexar
                            ? `Conteúdo anexado (diff inclusivo) ao contexto "${ctxAlvo.nome || ctxAlvo.id}"!`
                            : `Conteúdo substituído dentro do contexto "${ctxAlvo.nome || ctxAlvo.id}"!`);
                        return;
                    }

                    // Importação EXTERNA:
                    // Regra de Hash (UX-38): sem hash -> importa desabilitado; com hash válido -> preserva habilitação da configuração importada; nunca ignora contextos.
                    const forcarDesabPorHash = !verHash.temHash;
                    const atuais = this.listarContextos();
                    const ehBackupTodos = (tipoExpArq === 'backup_todos') || (contextosImp.length > 1 && tipoExpArq !== 'contexto_unico');
                    if (ehBackupTodos) {
                        if (globaisImp.length > 0) this.globaisUsuario = globaisImp;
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
                        const matchExist = atuais.find((c) => c.id === ci.id || (ci.nome && c.nome && c.nome.toLowerCase() === ci.nome.toLowerCase()));
                        const idAlvo = matchExist ? matchExist.id : (this._sanitizarUid(ci.id || ci.nome) || ('ctx_' + Date.now().toString(36).slice(-4)));
                        this._aplicarContextoImportado(ci, idAlvo, ci.nome || idAlvo, ci.urlsBase, false, forcarDesabPorHash);
                        this.cacheRascunhosCmd = {};
                        this.cacheRascunhosObj = {};
                        const notaHash = forcarDesabPorHash ? ' (sem hash: desabilitado)' : '';
                        await this.persistirTudo(matchExist
                            ? `Contexto "${ci.nome || idAlvo}" sobrescrito com sucesso${notaHash}!`
                            : `Novo contexto "${ci.nome || idAlvo}" importado com sucesso${notaHash}!`);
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
                const tag = ev.target && ev.target.tagName ? ev.target.tagName.toUpperCase() : '';
                if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ev.target && ev.target.isContentEditable)) return;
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
                    const arvoreEl = this._renderizarArvoreLateral(ctx);
                    if (!usarLarguraManual) {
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
                    corpo.appendChild(this._renderizarWorkspaceDireito(ctx));
                    shell.appendChild(corpo);
                    shell.appendChild(this._renderizarStatusBarRodape(ctx));
                }
            }

            if (this.avisoTexto) {
                const erro = this.avisoTipo === 'erro';
                const alerta = this.avisoTipo === 'alerta';
                const ehEmbed = this._ehModoEmbed();
                const textoAviso = String(this.avisoTexto).trim();
                const prefixoAviso = /^[✓✅⚠❌]/.test(textoAviso) ? '' : ((erro || alerta) ? '⚠ ' : '✓ ');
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
                fita.appendChild(dom('span', null, prefixoAviso + textoAviso));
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

                const ctxHabilitado = ctx.habilitado !== false;
                if (!ctxHabilitado) {
                    card.style.opacity = '0.62';
                    card.style.borderLeftColor = '#64748b';
                }
                const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' });
                topo.appendChild(dom('strong', { fontSize: '13.5px', color: '#f8fafc' }, '🏛️ ' + (ctx.nome || ctx.id)));
                const badgesTopo = dom('div', { display: 'flex', alignItems: 'center', gap: '4px' });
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
                metricas.appendChild(this._pill('🧩 ' + Object.keys(objs).length + ' objetos', '#0f172a', '#60a5fa'));
                card.appendChild(metricas);

                const rod = dom('div', { display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginTop: '2px', gap: '6px' });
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
            this.listarContextos().forEach((c) => {
                const assocs = Array.isArray(c.variaveisGlobaisAssociadas) ? c.variaveisGlobaisAssociadas : [];
                assocs.forEach((a) => {
                    if (a && a.globalNome === nomeGlobal) {
                        associacoes.push({ ctxId: c.id, ctxNome: c.nome || c.id, apelido: a.apelido || nomeGlobal });
                    }
                });
            });
            return { total: associacoes.length, associacoes };
        }

        _renderizarPainelGlobaisPreDefinidas() {
            const box = dom('div', {
                marginTop: '12px',
                padding: '10px 12px',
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
                const iNm = this._inputIde('UID (prefixo g_)', r.nome);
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

            const lista = dom('div', { display: 'flex', flexDirection: 'column', gap: '4px' });
            const globaisLista = this.obterTodasGlobaisPreDefinidas();
            if (globaisLista.length === 0) {
                lista.appendChild(dom('div', { padding: '8px', color: '#94a3b8', fontSize: '11px', fontStyle: 'italic' }, 'Nenhuma variável compartilhada cadastrada. Clique em "+ Nova Global" para criar.'));
            }
            globaisLista.forEach((g) => {
                const sem = g.semaforo || { ativo: true, modo: 'rwlock', maxPermissoes: 1, tempoBloqueioSeg: 15, esperaSeg: -1, timeoutMs: -1, leaseMs: 15000 };
                const modoSem = String(sem.modo || 'rwlock').toLowerCase();
                const espG = typeof sem.esperaSeg === 'number' ? sem.esperaSeg : -1;
                const bloqG = typeof sem.tempoBloqueioSeg === 'number' ? sem.tempoBloqueioSeg : Math.max(1, Math.round((sem.leaseMs || 15000) / 1000));
                const stVivo = (this.statusGlobaisVivo && this.statusGlobaisVivo['global:' + g.nome]) || null;
                const usos = this._contarUsosGlobal(g.nome);

                const row = dom('div', {
                    display: 'grid',
                    gridTemplateColumns: '165px 54px 205px minmax(160px, 1fr) auto',
                    gap: '8px',
                    alignItems: 'center',
                    padding: '5px 8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '4px',
                    fontFamily: 'Consolas, monospace',
                    fontSize: '11px'
                });
                row.appendChild(dom('strong', { color: '#fbbf24' }, g.nome));
                row.appendChild(dom('span', { color: '#94a3b8' }, g.tipo || 'string'));

                const txtModo = modoSem === 'rwlock' ? '🔒 RWLock'
                    : (modoSem === 'rwlock_intent' ? '✍️ IntentRW'
                        : (modoSem === 'readonly' ? '👁️ ReadOnly'
                            : (modoSem === 'barreira' ? '🚧 Barreira'
                                : (modoSem === 'semaforo' ? ('🚦 Sem(' + (sem.maxPermissoes || 1) + ')') : '🚦 Mutex'))));
                const txtKey = sem.chaveAcesso ? ' 🔑' : '';
                const pillCfg = this._pill(txtModo + txtKey + ' · Bloq ' + bloqG + 's · Esp ' + (espG < 0 ? '∞' : espG + 's'), '#020617', '#34d399');
                pillCfg.title = (sem.chaveAcesso ? 'Protegida por Chave de Acesso · ' : 'Acesso aberto entre contextos · ') +
                    'Bloqueio máx (lease): ' + bloqG + 's · Espera máx na fila: ' + (espG < 0 ? 'Indefinida (∞)' : espG + 's') +
                    (sem.retencaoEscritaMs ? (' · Retenção pós-escrita: ' + sem.retencaoEscritaMs + 'ms') : '');
                row.appendChild(pillCfg);

                const colInfo = dom('div', { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '0' });
                colInfo.appendChild(dom('span', { color: '#cbd5e1', fontFamily: 'sans-serif', fontSize: '11px' }, g.descricao || '-'));
                const valAtualBruto = (stVivo && stVivo.valor !== undefined) ? stVivo.valor : g.valorPadrao;
                const valAtualStr = (valAtualBruto === undefined || valAtualBruto === null || valAtualBruto === '')
                    ? '(vazio)'
                    : (typeof valAtualBruto === 'object' ? JSON.stringify(valAtualBruto).slice(0, 60) : String(valAtualBruto).slice(0, 60));
                const linhaVal = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '10px' });
                linhaVal.appendChild(dom('span', { color: '#a7f3d0' }, 'Valor: ' + valAtualStr));
                const pillUsos = this._pill(usos.total === 0 ? '0 usos' : (usos.total + ' uso(s)'), '#020617', usos.total === 0 ? '#94a3b8' : '#c084fc');
                pillUsos.title = usos.total === 0 ? 'Nenhum contexto associou esta global via apelido (pode ser excluída).' : ('Usada em: ' + usos.associacoes.map((a) => a.ctxNome + ' [' + a.apelido + ']').join(', '));
                linhaVal.appendChild(pillUsos);
                colInfo.appendChild(linhaVal);
                if (stVivo && (stVivo.versao > 0 || stVivo.bloqueada || stVivo.tamanhoFila > 0)) {
                    const txtEstado = (stVivo.intencaoEscrita ? '✍️ Intenção Escrita' : (stVivo.bloqueada ? ('🔒 Bloqueada (fila ' + stVivo.tamanhoFila + ')') : '🟢 Livre')) +
                        ' · v' + stVivo.versao +
                        (stVivo.dataMudancaLocal ? (' · Mudou: ' + stVivo.dataMudancaLocal) : '') +
                        (stVivo.autorUltimaMudanca ? (' por ' + stVivo.autorUltimaMudanca) : '');
                    colInfo.appendChild(dom('span', { color: stVivo.bloqueada ? '#fbbf24' : '#38bdf8', fontSize: '10px' }, txtEstado));
                }
                row.appendChild(colInfo);

                const acoesRow = dom('div', { display: 'flex', alignItems: 'center', gap: '4px' });
                acoesRow.appendChild(this._microBtn('✎', 'Editar controle, chave de acesso e tempos de bloqueio/espera', false, () => {
                    this.rascunhoNovaGlobal = {
                        _modoForm: 'editar',
                        nome: g.nome,
                        tipo: g.tipo || 'string',
                        valorPadrao: g.valorPadrao !== undefined ? String(g.valorPadrao) : '',
                        descricao: g.descricao || '',
                        modo: modoSem,
                        chaveAcesso: sem.chaveAcesso || '',
                        maxPermissoes: sem.maxPermissoes || 1,
                        tempoBloqueioSeg: bloqG,
                        esperaSeg: espG,
                        retencaoEscritaMs: sem.retencaoEscritaMs || 0
                    };
                    this.renderizar();
                }, '#38bdf8'));

                if (g._editado && g._origem === 'interno') {
                    acoesRow.appendChild(this._microBtn('↺', 'Restaurar configuração padrão da global interna', false, async () => {
                        this.globaisUsuario.splice(g._idxUsuario, 1);
                        await this.persistirTudo('Configuração padrão de "' + g.nome + '" restaurada.');
                    }, '#fbbf24'));
                }
                const podeExcluir = usos.total === 0;
                acoesRow.appendChild(this._microBtn('×', podeExcluir ? 'Excluir variável global (0 usos)' : ('Em uso por ' + usos.total + ' associação(ões) de contexto - remova os apelidos antes de excluir'), !podeExcluir, async () => {
                    if (g._origem === 'usuario' && g._idxUsuario >= 0) {
                        this.globaisUsuario.splice(g._idxUsuario, 1);
                    } else {
                        if (!Array.isArray(this.globaisOcultas)) this.globaisOcultas = [];
                        if (!this.globaisOcultas.includes(g.nome)) this.globaisOcultas.push(g.nome);
                        if (g._editado && g._idxUsuario >= 0) this.globaisUsuario.splice(g._idxUsuario, 1);
                    }
                    try {
                        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                            chrome.runtime.sendMessage({ acao: 'AUTOMATE_GLOBAL_EXCLUIR', chave: 'global:' + g.nome }, () => { void chrome.runtime.lastError; });
                        }
                    } catch (_) { }
                    await this.persistirTudo('Variável global "' + g.nome + '" excluída.');
                }, '#fca5a5'));
                row.appendChild(acoesRow);
                lista.appendChild(row);
            });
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
                    comandosInternos: [], repositorioObjetos: {}, tabelaMenuMovimentos: []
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
            const barra = dom('div', {
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '6px',
                padding: '6px 10px',
                background: '#020617',
                borderBottom: '1px solid #1e293b'
            });

            const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            const topoHist = this.pilhaHistorico.length > 0 ? this.pilhaHistorico[this.pilhaHistorico.length - 1] : null;
            const bVoltar = this._btnIde(topoHist ? ('↩ Voltar: ' + (topoHist._rotuloRetorno || this._descreverVisaoCurta(topoHist))) : '← Contextos', '#334155', '#f8fafc', () => this.voltarUmNivel());
            bVoltar.title = 'Voltar para o nível anterior (Atalho: tecla Backspace)';
            esq.appendChild(bVoltar);

            const bcRaiz = dom('span', { color: '#60a5fa', cursor: 'pointer', fontFamily: 'Consolas, monospace' }, 'contextos');
            bcRaiz.addEventListener('click', () => this.sairParaListaContextos());
            esq.appendChild(bcRaiz);
            esq.appendChild(dom('span', { color: '#475569' }, '/'));

            const bcCtx = dom('span', { color: '#38bdf8', cursor: 'pointer', fontWeight: '700', fontFamily: 'Consolas, monospace' }, ctx.id);
            bcCtx.addEventListener('click', () => this.navegarPara({ tipo: 'raiz_contexto' }));
            esq.appendChild(bcCtx);

            if (this.visaoAtual.tipo !== 'raiz_contexto') {
                esq.appendChild(dom('span', { color: '#475569' }, '/'));
                esq.appendChild(dom('span', { color: '#cbd5e1', fontFamily: 'Consolas, monospace' }, this.visaoAtual.tipo));
                if (this.visaoAtual.itemId) {
                    esq.appendChild(dom('span', { color: '#475569' }, '/'));
                    esq.appendChild(dom('span', { color: '#fbbf24', fontWeight: '700', fontFamily: 'Consolas, monospace' }, this.visaoAtual.itemId));
                }
            }

            const dir = dom('div', { display: 'flex', gap: '5px', alignItems: 'center' });
            const ctxHabAtual = ctx.habilitado !== false;
            dir.appendChild(this._pill(ctxHabAtual ? '● Ativo' : '○ Desabilitado', '#0f172a', ctxHabAtual ? '#34d399' : '#94a3b8'));
            dir.appendChild(this._microBtn('⚙️ Configurações', 'Abrir Configurações do Contexto', false, () => this.navegarPara({ tipo: 'configuracoes_ctx' }), '#38bdf8'));

            barra.appendChild(esq);
            barra.appendChild(dir);
            return barra;
        }

        _renderizarBarraAbasAbertas(ctx) {
            const faixa = dom('div', {
                display: 'flex',
                alignItems: 'center',
                gap: '2px',
                padding: '3px 8px 0 8px',
                background: '#090f1d',
                borderBottom: '1px solid #1e293b',
                overflowX: 'auto'
            });

            // Aba fixa "Visão Geral do Contexto"
            const ativaHome = this.visaoAtual.tipo === 'raiz_contexto';
            const tabHome = dom('div', {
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
            tabHome.addEventListener('click', () => this.navegarPara({ tipo: 'raiz_contexto' }));
            faixa.appendChild(tabHome);

            this.abasAbertas.forEach((aba) => {
                const ativa = this.visaoAtual.tipo === aba.tipo && this.visaoAtual.itemId === aba.itemId;
                const tab = dom('div', {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 8px 5px 10px',
                    borderRadius: '6px 6px 0 0',
                    background: ativa ? '#0f172a' : '#0b1324',
                    border: ativa ? '1px solid #334155' : '1px solid #1e293b',
                    borderBottom: 'none',
                    color: ativa ? '#f8fafc' : '#94a3b8',
                    fontSize: '11px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    maxWidth: '220px'
                });
                tab.addEventListener('click', () => this.navegarPara({ tipo: aba.tipo, itemId: aba.itemId }));

                const icone = aba.tipo === 'editor_comando' ? '⚡' : '🧩';
                const lbl = dom('span', { overflow: 'hidden', textOverflow: 'ellipsis' }, icone + ' ' + aba.itemId + (aba.sujo ? ' ●' : ''));
                if (aba.sujo) lbl.style.color = '#fbbf24';
                tab.appendChild(lbl);

                const btnX = dom('span', { color: '#64748b', fontWeight: '700', padding: '0 2px' }, '×');
                btnX.addEventListener('mouseenter', () => { btnX.style.color = '#f87171'; });
                btnX.addEventListener('mouseleave', () => { btnX.style.color = '#64748b'; });
                btnX.addEventListener('click', (ev) => this.fecharAba(aba.chave, ev));
                tab.appendChild(btnX);

                faixa.appendChild(tab);
            });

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

        _renderizarArvoreLateral(ctx) {
            const usarAlturaManual = Number.isFinite(this.alturaManualPx) && this.alturaManualPx >= 360;
            const nav = dom('div', {
                background: '#0b1120',
                borderRight: '1px solid #1e293b',
                padding: '6px',
                overflowY: usarAlturaManual ? 'auto' : 'visible',
                maxHeight: usarAlturaManual ? '100%' : 'none',
                fontFamily: 'Consolas, "Cascadia Code", monospace',
                fontSize: '11.5px',
                userSelect: 'none'
            });

            // Filtro rapido da arvore + Expandir/Recolher tudo
            const barraFiltro = dom('div', { display: 'flex', gap: '3px', marginBottom: '6px' });
            const inpTree = dom('input', {
                flex: '1',
                minWidth: '0',
                padding: '3px 6px',
                borderRadius: '4px',
                border: '1px solid #1e293b',
                background: '#020617',
                color: '#f8fafc',
                fontSize: '11px',
                fontFamily: 'Consolas, monospace'
            });
            inpTree.placeholder = '🔍 Filtrar árvore...';
            inpTree.value = this.buscaArvore;
            inpTree.dataset.ideFocusId = 'busca-arvore';
            inpTree.addEventListener('input', () => {
                this.buscaArvore = inpTree.value;
                this.renderizar();
            });
            barraFiltro.appendChild(inpTree);
            barraFiltro.appendChild(this._microBtn('⊞', 'Expandir toda a árvore', false, () => {
                Object.keys(this.nosExpandidos).forEach((k) => { this.nosExpandidos[k] = true; });
                this.renderizar();
            }));
            barraFiltro.appendChild(this._microBtn('⊟', 'Recolher toda a árvore', false, () => {
                Object.keys(this.nosExpandidos).forEach((k) => { this.nosExpandidos[k] = false; });
                this.renderizar();
            }));
            nav.appendChild(barraFiltro);

            const q = this.buscaArvore.trim().toLowerCase();
            const cmds = this.obterComandosContexto(ctx);
            const objs = this.obterObjetosContexto(ctx);
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const regras = Array.isArray(ctx.tabelaMenuMovimentos) ? ctx.tabelaMenuMovimentos : [];

            const filtroCmd = (c) => !q || c.id.toLowerCase().includes(q) || String(c.nome || '').toLowerCase().includes(q) || String(c.nomePad || '').toLowerCase().includes(q);
            const filtroObj = (id) => !q || id.toLowerCase().includes(q) || String(objs[id].descricao || objs[id].nomeOriginalPad || '').toLowerCase().includes(q);

            const eventos = cmds.filter((c) => c.gatilho && c.gatilho !== 'manual' && filtroCmd(c));
            const subfluxos = cmds.filter((c) => (!c.gatilho || c.gatilho === 'manual') && filtroCmd(c));
            const idsObjs = Object.keys(objs).sort().filter(filtroObj);

            const criarNoPai = (chave, icone, titulo, qtd, tipoVisao, nivel = 0) => {
                const aberto = q ? true : Boolean(this.nosExpandidos[chave]);
                const row = dom('div', {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '3px 5px 3px ' + (5 + nivel * 12) + 'px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    color: this.visaoAtual.tipo === tipoVisao ? '#60a5fa' : '#cbd5e1',
                    background: this.visaoAtual.tipo === tipoVisao ? '#1e293b' : 'transparent',
                    fontWeight: nivel === 0 ? '700' : '600'
                });
                const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '4px', overflow: 'hidden' });
                const seta = dom('span', { width: '12px', display: 'inline-block', color: '#94a3b8' }, aberto ? '▾' : '▸');
                seta.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    this.nosExpandidos[chave] = !this.nosExpandidos[chave];
                    this.renderizar();
                });
                esq.appendChild(seta);
                esq.appendChild(dom('span', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, icone + ' ' + titulo));
                row.appendChild(esq);
                row.appendChild(dom('span', { fontSize: '10px', color: '#64748b' }, String(qtd)));
                row.addEventListener('click', () => {
                    this.nosExpandidos[chave] = true;
                    if (tipoVisao === 'variaveis') {
                        this.abaVariaveisAtiva = 'todas';
                        this.matrizSelecionadaId = '';
                    }
                    if (tipoVisao) this.navegarPara({ tipo: tipoVisao, filtroSubtela: 'TODAS' });
                    else this.renderizar();
                });
                return { el: row, aberto };
            };

            const criarFolha = (rotulo, selecionado, corPonto, nivel, onClick) => {
                const f = dom('div', {
                    padding: '2.5px 6px 2.5px ' + (18 + nivel * 12) + 'px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    color: selecionado ? '#fbbf24' : '#94a3b8',
                    background: selecionado ? '#1e293b' : 'transparent'
                });
                f.appendChild(dom('span', { color: corPonto, marginRight: '4px' }, '●'));
                f.appendChild(dom('span', null, rotulo));
                f.title = rotulo;
                f.addEventListener('click', onClick);
                return f;
            };

            const idsStSet = new Set(subtelas.map((s) => s.id));
            const contarSub = (subId) => {
                const ehRaiz = !subId;
                const qtdF = cmds.filter((c) => {
                    const s = String((c && c.subtelaId) || '');
                    return ehRaiz ? (!s || s === '__contexto__' || !idsStSet.has(s)) : (s === subId);
                }).length;
                const qtdO = idsObjs.filter((id) => {
                    const s = String((objs[id] && objs[id].subtelaId) || '');
                    return ehRaiz ? (!s || s === '__contexto__' || !idsStSet.has(s)) : (s === subId);
                }).length;
                return { qtdF, qtdO };
            };

            // 1. Telas (inclui sempre o no raiz Contexto + hierarquia de janelas/subframes com contagens)
            const pSub = criarNoPai('subtelas', '🌐', 'Telas', subtelas.length, 'subtelas', 0);
            nav.appendChild(pSub.el);
            if (pSub.aberto) {
                const ctRaiz = contarSub('');
                nav.appendChild(criarFolha(
                    '🏛️ Contexto (Principal) · ' + ctRaiz.qtdF + '⚡ ' + ctRaiz.qtdO + '🧩',
                    this.visaoAtual.tipo === 'subtelas' && (!this.visaoAtual.filtroSubtela || this.visaoAtual.filtroSubtela === 'TODAS'),
                    '#38bdf8',
                    1,
                    () => this.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS' })
                ));
                const visStTree = new Set();
                const renderSubTree = (paiId, nivel) => {
                    subtelas.forEach((st) => {
                        const pEf = (st.paiSubtelaId && idsStSet.has(st.paiSubtelaId) && st.paiSubtelaId !== st.id) ? st.paiSubtelaId : '';
                        if (pEf === paiId && !visStTree.has(st.id)) {
                            visStTree.add(st.id);
                            const ctS = contarSub(st.id);
                            const icS = st.tipoContainer === 'iframe' ? '🪟 ' : '📍 ';
                            const rotSub = (nivel > 0 ? '↳ ' : '') + icS + (st.nome || st.id) + ' · ' + ctS.qtdF + '⚡ ' + ctS.qtdO + '🧩';
                            nav.appendChild(criarFolha(rotSub, this.visaoAtual.filtroSubtela === st.id, st.tipoContainer === 'iframe' ? '#c084fc' : '#38bdf8', 1 + nivel, () => {
                                this.navegarPara({ tipo: 'comandos', filtroSubtela: st.id });
                            }));
                            renderSubTree(st.id, nivel + 1);
                        }
                    });
                };
                renderSubTree('', 0);
                subtelas.forEach((st) => {
                    if (!visStTree.has(st.id)) {
                        const ctS = contarSub(st.id);
                        const icS = st.tipoContainer === 'iframe' ? '🪟 ' : '📍 ';
                        nav.appendChild(criarFolha(icS + (st.nome || st.id) + ' · ' + ctS.qtdF + '⚡ ' + ctS.qtdO + '🧩', this.visaoAtual.filtroSubtela === st.id, '#38bdf8', 1, () => {
                            this.navegarPara({ tipo: 'comandos', filtroSubtela: st.id });
                        }));
                    }
                });
            }

            // 2. Objetos (agrupados por Contexto / Tela / Subframe; clicar no grupo abre edicao em lote)
            const pObj = criarNoPai('objetos', '🧩', 'Objetos', idsObjs.length, 'objetos', 0);
            nav.appendChild(pObj.el);
            if (pObj.aberto) {
                const gruposSub = [{ id: '', nome: 'Contexto (Principal)', icone: '🏛️' }].concat(
                    subtelas.map((s) => ({ id: s.id, nome: s.nome || s.id, icone: s.tipoContainer === 'iframe' ? '🪟' : '📍' }))
                );
                gruposSub.forEach((gs) => {
                    const daSub = idsObjs.filter((id) => {
                        const sId = String(objs[id].subtelaId || '');
                        return gs.id === '' ? (!sId || sId === '__contexto__' || !idsStSet.has(sId)) : (sId === gs.id);
                    });
                    if (daSub.length === 0) return;
                    const chSub = 'sub_obj_' + (gs.id || '__ctx__');
                    const pSo = criarNoPai(chSub, gs.icone, gs.nome, daSub.length, null, 1);
                    pSo.el.title = 'Clique para editar todos os ' + daSub.length + ' objetos de "' + gs.nome + '" em lote';
                    pSo.el.addEventListener('click', () => {
                        this.abrirEditorObjetosLote(gs.id || '__contexto__', daSub, gs.nome);
                    });
                    nav.appendChild(pSo.el);
                    if (pSo.aberto) {
                        daSub.forEach((idObj) => {
                            const obOff = Boolean(objs[idObj].desabilitado || objs[idObj].desativado);
                            const nSels = this.normalizarSeletores(objs[idObj]).length;
                            const rotObj = (obOff ? '🚫 ' : '') + idObj + (nSels > 1 ? ' (×' + nSels + ')' : '');
                            nav.appendChild(criarFolha(rotObj, this.visaoAtual.itemId === idObj, obOff ? '#64748b' : (objs[idObj]._editado ? '#fbbf24' : '#38bdf8'), 2, () => {
                                this.abrirItemEmAba('editor_objeto', idObj, idObj);
                            }));
                        });
                    }
                });
            }

            // 3. Variáveis, Vínculos DOM & Matrizes (100% Genérico)
            const pacoteVars = this._obterPacoteVariaveisContexto(ctx);
            const idsMatrizes = Object.keys(pacoteVars.matrizes);
            const totalVarsGen = Object.keys(pacoteVars.escalares).length + pacoteVars.vinculosDom.length + idsMatrizes.length;
            if (this.nosExpandidos.variaveis === undefined) this.nosExpandidos.variaveis = true;
            const pVar = criarNoPai('variaveis', '🔢', 'Variáveis & Matrizes', totalVarsGen, 'variaveis', 0);
            nav.appendChild(pVar.el);
            if (pVar.aberto) {
                nav.appendChild(criarFolha('📌 Escalares & Listas (' + Object.keys(pacoteVars.escalares).length + ')', this.visaoAtual.tipo === 'variaveis' && this.abaVariaveisAtiva === 'escalares', '#a3e635', 1, () => {
                    this.abaVariaveisAtiva = 'escalares';
                    this.navegarPara({ tipo: 'variaveis' });
                }));
                nav.appendChild(criarFolha('🎯 Vínculos Objeto/Evento (' + pacoteVars.vinculosDom.length + ')', this.visaoAtual.tipo === 'variaveis' && this.abaVariaveisAtiva === 'vinculos', '#22d3ee', 1, () => {
                    this.abaVariaveisAtiva = 'vinculos';
                    this.navegarPara({ tipo: 'variaveis' });
                }));
                nav.appendChild(criarFolha('📊 Matrizes 2D (' + idsMatrizes.length + ')', this.visaoAtual.tipo === 'variaveis' && this.abaVariaveisAtiva === 'matrizes', '#2dd4bf', 1, () => {
                    this.abaVariaveisAtiva = 'matrizes';
                    this.navegarPara({ tipo: 'variaveis' });
                }));
                idsMatrizes.forEach((idM) => {
                    nav.appendChild(criarFolha(idM + ' [' + pacoteVars.matrizes[idM].length + ']', this.visaoAtual.tipo === 'variaveis' && this.abaVariaveisAtiva === 'matrizes' && this.matrizSelecionadaId === idM, '#34d399', 2, () => {
                        this.abaVariaveisAtiva = 'matrizes';
                        this.matrizSelecionadaId = idM;
                        this.navegarPara({ tipo: 'variaveis', itemId: idM });
                    }));
                });
                nav.appendChild(criarFolha('🚦 Semáforos & Apelidos (' + ((ctx.variaveisInternasSemaforo || []).length + (ctx.variaveisGlobaisAssociadas || []).length) + ')', this.visaoAtual.tipo === 'variaveis' && this.abaVariaveisAtiva === 'semaforos', '#c084fc', 1, () => {
                    this.abaVariaveisAtiva = 'semaforos';
                    this.navegarPara({ tipo: 'variaveis' });
                }));
            }

            // 4. Eventos (separados dos Comandos - associados a Janelas e Objetos)
            const evsCtx = this.obterEventosContexto(ctx);
            const pEvCat = criarNoPai('eventos', '🔔', 'Eventos', evsCtx.length, 'eventos', 0);
            nav.appendChild(pEvCat.el);
            if (pEvCat.aberto && evsCtx.length > 0) {
                const idsEvSet = new Set(evsCtx.map((e) => e.id));
                const visitEvTree = new Set();
                const renderEvTree = (paiId, nivel) => {
                    evsCtx.forEach((ev) => {
                        const pEf = (ev.eventoPaiId && idsEvSet.has(ev.eventoPaiId) && ev.eventoPaiId !== ev.id) ? ev.eventoPaiId : '';
                        if (pEf === paiId && !visitEvTree.has(ev.id)) {
                            visitEvTree.add(ev.id);
                            const alvoTxt = ev.alvoTipo === 'objeto'
                                ? ((ev.subtelaId ? (this._obterNomeJanelaSubtela(ctx, ev.subtelaId) || ev.subtelaId) : 'Win') + '.' + (ev.objetoId || 'Obj'))
                                : (ev.alvoTipo === 'janela' ? (this._obterNomeJanelaSubtela(ctx, ev.subtelaId) || ev.subtelaId || 'Win') : 'Contexto');
                            const rotEv = (nivel > 0 ? '↳ ' : '') + (ev.nome || ev.id) + ' (' + alvoTxt + ':' + (ev.tipoEvento || '') + ')';
                            nav.appendChild(criarFolha(rotEv, this.visaoAtual.tipo === 'eventos' && this.rascunhoEvento && this.rascunhoEvento.id === ev.id, ev.ativo !== false ? '#34d399' : '#64748b', 1 + nivel, () => {
                                this.rascunhoEvento = clonar(ev);
                                this.navegarPara({ tipo: 'eventos' });
                            }));
                            renderEvTree(ev.id, nivel + 1);
                        }
                    });
                };
                renderEvTree('', 0);
            }

            // 5. Comandos (Funcoes e Procedimentos separados dos Eventos)
            const totalComandos = subfluxos.length + eventos.length;
            const pFlux = criarNoPai('comandos', '⚡', 'Comandos', totalComandos, 'comandos', 0);
            nav.appendChild(pFlux.el);
            if (pFlux.aberto) {
                const gruposCmd = [{ id: '', nome: 'Contexto (Principal)', icone: '🏛️' }].concat(
                    subtelas.map((s) => ({ id: s.id, nome: s.nome || s.id, icone: s.tipoContainer === 'iframe' ? '🪟' : '📍' }))
                );
                gruposCmd.forEach((gc) => {
                    const daSub = cmds.filter((c) => {
                        const sid = String((c && c.subtelaId) || '');
                        return gc.id === '' ? (!sid || sid === '__contexto__' || !idsStSet.has(sid)) : (sid === gc.id);
                    });
                    if (daSub.length === 0) return;
                    const chSub = 'sub_cmd_' + (gc.id || '__ctx__');
                    const pSc = criarNoPai(chSub, gc.icone, gc.nome, daSub.length, null, 1);
                    nav.appendChild(pSc.el);
                    if (pSc.aberto) {
                        daSub.forEach((c) => {
                            const nPassos = Array.isArray(c.passos) ? c.passos.length : 0;
                            const rotC = (c.nomePad || c.nome || c.id) + (nPassos > 0 ? ' (' + nPassos + ')' : '');
                            nav.appendChild(criarFolha(rotC, this.visaoAtual.itemId === c.id, c._editado ? '#fbbf24' : '#818cf8', 2, () => {
                                this.abrirItemEmAba('editor_comando', c.id, c.nomePad || c.nome || c.id);
                            }));
                        });
                    }
                });
            }

            // 5. Projeto & Recursos (Separador limpo agrupando Dialogos, Parametros e Configuracoes)
            nav.appendChild(dom('div', {
                marginTop: '8px',
                paddingTop: '6px',
                borderTop: '1px solid #1e293b',
                fontSize: '9.5px',
                fontWeight: '700',
                color: '#64748b',
                letterSpacing: '0.4px',
                paddingLeft: '6px',
                marginBottom: '2px'
            }, 'Projeto & Recursos'));

            const telasDlg = (ctx && ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
            const idsDlgs = Object.keys(telasDlg);
            const chamDlgs = this._coletarDialogosChamadosRotinas(ctx);
            const pDlg = criarNoPai('dialogos', '💬', 'Diálogos', idsDlgs.length + chamDlgs.length, 'dialogos', 0);
            nav.appendChild(pDlg.el);
            if (pDlg.aberto) {
                idsDlgs.forEach((idD) => {
                    const defD = telasDlg[idD] || {};
                    nav.appendChild(criarFolha((defD.titulo || idD) + ' [' + idD + ']', this.visaoAtual.tipo === 'dialogos' && this.dialogoSelecionadoId === idD, '#f472b6', 1, () => {
                        this.dialogoSelecionadoId = idD;
                        this.navegarPara({ tipo: 'dialogos', itemId: idD });
                    }));
                });
                nav.appendChild(criarFolha('📋 Chamadas em Execução (' + chamDlgs.length + ')', this.visaoAtual.tipo === 'dialogos' && !this.dialogoSelecionadoId, '#fbbf24', 1, () => {
                    this.dialogoSelecionadoId = '';
                    this.navegarPara({ tipo: 'dialogos' });
                }));
            }

            const paramsInitCtx = (ctx && ctx.parametrosInicializacao && typeof ctx.parametrosInicializacao === 'object') ? ctx.parametrosInicializacao : {};
            const qtdParamsInit = Object.keys(paramsInitCtx.variaveisIniciais || {}).length;
            nav.appendChild(criarFolha('🎛️ Parâmetros Iniciais' + (qtdParamsInit > 0 ? ' (' + qtdParamsInit + ')' : ''), this.visaoAtual.tipo === 'parametros_iniciais', '#38bdf8', 0, () => {
                this.navegarPara({ tipo: 'parametros_iniciais' });
            }));

            nav.appendChild(criarFolha('⚙️ Configurações', this.visaoAtual.tipo === 'configuracoes_ctx', '#fbbf24', 0, () => {
                this.navegarPara({ tipo: 'configuracoes_ctx' });
            }));

            return nav;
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
                    else if (t === 'configuracoes_ctx') res = this._wsConfiguracoesContexto(area, ctx);
                    else if (t === 'variaveis' || t === 'estado' || t === 'regras') res = this._wsVariaveisEMatrizes(area, ctx);
                    else res = this._wsRaizContexto(area, ctx);
                }
                return (res && res.nodeType === 1) ? res : area;
            } catch (errWs) {
                const bxErr = dom('div', { padding: '12px', background: '#450a0a', border: '1px solid #ef4444', borderRadius: '6px', color: '#fecaca', display: 'flex', flexDirection: 'column', gap: '8px' });
                bxErr.appendChild(dom('strong', null, '⚠ Erro ao renderizar esta seção (' + t + '): ' + (errWs && errWs.message ? errWs.message : String(errWs))));
                bxErr.appendChild(this._btnIde('↩ Voltar ao Mapa do Contexto', '#1e293b', '#e2e8f0', () => this.navegarPara({ tipo: 'raiz_contexto' })));
                area.appendChild(bxErr);
                return area;
            }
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
            const ctxHabAtual = ctx.habilitado !== false;
            const permParalelo = ctx.permitirExecucoesParalelas === true;
            const sempreAtivoAtual = ctx.sempreAtivo === true;
            const salvarCampoCtx = async (patch, msg) => {
                Object.assign(ctx, patch);
                const idxCu = this.contextosUsuario.findIndex((x) => x && x.id === ctx.id);
                if (idxCu >= 0) Object.assign(this.contextosUsuario[idxCu], patch);
                else this.contextosUsuario.push(Object.assign({ id: ctx.id }, patch));
                await this.persistirTudo(msg);
            };

            const box = dom('div', { display: 'flex', flexDirection: 'column', gap: '10px' });
            box.appendChild(dom('strong', { color: '#f8fafc', fontSize: '13px' }, '⚙️ Configurações do Contexto: ' + (ctx.nome || ctx.id)));

            // 1. Estado & Execuções Paralelas
            const cardEst = dom('div', { padding: '10px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' });
            const grpToggles = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' });
            grpToggles.appendChild(this._btnIde(ctxHabAtual ? '✅ Contexto Habilitado' : '⛔ Contexto Desabilitado', ctxHabAtual ? '#065f46' : '#475569', ctxHabAtual ? '#6ee7b7' : '#e2e8f0', () => {
                const novoHab = !ctxHabAtual;
                if (!novoHab && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({ acao: 'AUTOMATE_ENCERRAR_SESSAO', contextoId: ctx.id, escopo: 'todas' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
                salvarCampoCtx({ habilitado: novoHab }, 'Contexto "' + (ctx.nome || ctx.id) + '" ' + (novoHab ? 'habilitado.' : 'desabilitado.'));
            }));
            grpToggles.appendChild(this._btnIde(permParalelo ? '⚡ Múltiplas Execuções Paralelas: SIM' : '🔒 Execução Única (Sem Paralelismo)', permParalelo ? '#0369a1' : '#334155', '#ffffff', () => {
                salvarCampoCtx({ permitirExecucoesParalelas: !permParalelo }, 'Execuções paralelas ' + (!permParalelo ? 'permitidas' : 'desativadas') + ' para "' + (ctx.nome || ctx.id) + '".');
            }));
            grpToggles.appendChild(this._btnIde(sempreAtivoAtual ? '♾️ Sempre Ativo: SIM (Contínuo)' : '1️⃣ Sempre Ativo: NÃO', sempreAtivoAtual ? '#0d9488' : '#334155', '#ffffff', () => {
                salvarCampoCtx({ sempreAtivo: !sempreAtivoAtual }, 'Modo Sempre Ativo ' + (!sempreAtivoAtual ? 'ativado' : 'desativado') + ' para "' + (ctx.nome || ctx.id) + '".');
            }));
            const escAtual = ctx.escopoExecucao === 'guia_mestre' ? 'guia_mestre' : 'global_browser';
            grpToggles.appendChild(this._btnIde(escAtual === 'global_browser' ? '🌐 Alcance: Todas as guias' : '📑 Alcance: Guia atual e filhas', escAtual === 'global_browser' ? '#4f46e5' : '#0f766e', '#ffffff', () => {
                const prox = escAtual === 'global_browser' ? 'guia_mestre' : 'global_browser';
                salvarCampoCtx({ escopoExecucao: prox }, 'Escopo alterado para ' + (prox === 'global_browser' ? 'Todas as guias.' : 'Guia atual e filhas.'));
            }));
            const partAtual = ctx.modoPartida === 'auto_url' ? 'auto_url' : 'manual_guia';
            grpToggles.appendChild(this._btnIde(partAtual === 'auto_url' ? '⚡ Disparo: Automático na URL' : '✋ Disparo: Manual (Guia + Somente Filhas)', partAtual === 'auto_url' ? '#b45309' : '#1e3a8a', '#ffffff', () => {
                const proxP = partAtual === 'auto_url' ? 'manual_guia' : 'auto_url';
                salvarCampoCtx({ modoPartida: proxP }, 'Modo de disparo alterado para ' + (proxP === 'auto_url' ? 'Automático ao detectar URL.' : 'Manual (Guia Mestre + somente filhas dela).'));
            }));
            cardEst.appendChild(grpToggles);
            box.appendChild(cardEst);

            // 2. Propriedades / URLs Base
            const cardProps = dom('div', { background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', overflow: 'hidden' });
            cardProps.appendChild(this._renderizarPainelPropriedadesContexto(ctx));
            box.appendChild(cardProps);

            // 3. Ferramentas e Atalhos do Contexto
            const cardFerr = dom('div', { padding: '10px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '8px' });
            cardFerr.appendChild(dom('strong', { color: '#38bdf8', fontSize: '12px' }, '🛠️ Ferramentas & Criação Rápida'));
            const linFerr = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '6px' });
            linFerr.appendChild(this._btnIde('🔎 Procurar Global', this.painelBuscaGlobalAberto ? '#b45309' : '#0f766e', '#ffffff', () => { this.painelBuscaGlobalAberto = !this.painelBuscaGlobalAberto; this.renderizar(); }));
            linFerr.appendChild(this._btnIde('🧭 Mapeamento XPath/CSS', '#1e3a8a', '#bfdbfe', () => this.abrirMapeamentoManualAvancado(ctx)));
            linFerr.appendChild(this._btnIde('🎯 Captura Avançada (Guias/Índices)', '#0f766e', '#ccfbf1', () => this._abrirModalCapturaAvancadaGuia(ctx)));
            linFerr.appendChild(this._btnIde('+ Objeto DOM', '#0369a1', '#ffffff', () => this._iniciarNovoObjeto(ctx)));
            linFerr.appendChild(this._btnIde('+ Comando / Evento', '#2563eb', '#ffffff', () => this._iniciarNovoComando(ctx)));
            linFerr.appendChild(this._btnIde('🤖 Modelo IA (.md)', '#4c1d95', '#e9d5ff', () => this.abrirModalPromptIaExterna(ctx, null)));
            linFerr.appendChild(this._btnIde('✅ Validar Estática Marca', '#065f46', '#d1fae5', () => {
                const objsV = this.obterObjetosContexto(ctx);
                const pacV = this._obterPacoteVariaveisContexto(ctx);
                const errosV = [], avisosV = [];
                (pacV.vinculosDom || []).forEach((v) => { if (v && v.objeto && v.objeto !== '__page__' && !objsV[v.objeto]) errosV.push('Vínculo this.' + v.variavel + ' -> @' + v.objeto + ' inexistente'); });
                Object.keys(objsV).forEach((idO) => { if (this.normalizarSeletores(objsV[idO]).length === 0) avisosV.push('Objeto @' + idO + ' sem seletores'); });
                this.avisoTexto = errosV.length ? ('Validação Marca: ' + errosV.length + ' erro(s) - ' + errosV.slice(0, 3).join('; ')) : ('Validação Marca OK (' + Object.keys(objsV).length + ' objetos, ' + (pacV.vinculosDom || []).length + ' vínculos' + (avisosV.length ? ', ' + avisosV.length + ' aviso(s)' : '') + ').');
                this.avisoTipo = errosV.length ? 'erro' : 'ok';
                this.renderizar();
            }));
            cardFerr.appendChild(linFerr);
            box.appendChild(cardFerr);

            // 4. Exportação, Importação (Substituir / Anexar Diff ⬆+) e Exclusão
            const cardIo = dom('div', { padding: '10px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '8px' });
            cardIo.appendChild(dom('strong', { color: '#fbbf24', fontSize: '12px' }, '📦 Exportação, Importação (com Hash) & Manutenção'));
            const linIo = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' });
            const bExpInt = this._btnIde('⬇ Exportar Contexto', '#1e293b', '#cbd5e1', () => this.exportarJson(ctx));
            bExpInt.title = 'Exporta este contexto (.md ou .json) com Hash de integridade';
            linIo.appendChild(bExpInt);
            const bImpInt = this._btnIde('⬆ Importar (Substituir)', '#1e293b', '#cbd5e1', () => this.importarJson(ctx, false));
            bImpInt.title = 'Substitui o conteúdo deste contexto (mantendo o nome/UID atual)';
            linIo.appendChild(bImpInt);
            const bImpDiff = this._btnIde('⬆+ Anexar (Diff)', '#0e7490', '#ffffff', () => this.importarJson(ctx, true));
            bImpDiff.title = 'Anexa ao contexto atual: sobrescreve itens de mesmo ID, adiciona novos e mantém os demais';
            linIo.appendChild(bImpDiff);
            linIo.appendChild(this._btnIde('📑 Duplicar Contexto', '#1e3a8a', '#bfdbfe', () => this._duplicarContexto(ctx)));
            linIo.appendChild(this._btnIde('🗑️ Excluir Contexto', '#7f1d1d', '#fecaca', () => this.excluirContexto(ctx)));
            cardIo.appendChild(linIo);
            box.appendChild(cardIo);

            area.appendChild(box);
            return area;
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
            if (!ctx.parametrosInicializacao || typeof ctx.parametrosInicializacao !== 'object') {
                const telasInit = (ctx && ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
                ctx.parametrosInicializacao = { dialogoInicialId: telasInit.cfg_inicial ? 'cfg_inicial' : '', modoPadrao: 'Perguntar', minimizarAoIniciar: true, variaveisIniciais: {} };
            }
            const p = ctx.parametrosInicializacao;
            if (!p.variaveisIniciais || typeof p.variaveisIniciais !== 'object') p.variaveisIniciais = {};
            const telas = (ctx && ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
            const idsTelas = Object.keys(telas);

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' });
            topo.appendChild(dom('strong', { color: '#f8fafc', fontSize: '13px' }, '⚙️ Parâmetros de Inicialização do Contexto'));
            topo.appendChild(this._btnIde('💾 Salvar Parâmetros', '#059669', '#ffffff', () => this._salvarParametrosIniciaisContexto(ctx, p)));
            area.appendChild(topo);

            const box = dom('div', { background: '#0f172a', border: '1px solid #334155', borderTop: '3px solid #38bdf8', borderRadius: '6px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '10px' });

            const g1 = dom('div', { display: 'grid', gridTemplateColumns: '1.3fr 1fr auto', gap: '8px', alignItems: 'end' });
            const opDlgs = [{ valor: '', rotulo: '-- Nenhum (Não exibir botão ⚙ no Popup) --' }].concat(
                idsTelas.map((idD) => ({ valor: idD, rotulo: (telas[idD].titulo || idD) + ' [' + idD + ']' }))
            );
            const sDlg = this._selectIde('Tela / Diálogo de Configuração Inicial', opDlgs, p.dialogoInicialId || '');
            sDlg.select.addEventListener('change', () => { p.dialogoInicialId = sDlg.select.value; });

            const sModo = this._selectIde('Modo Padrão ao dar Play', [
                { valor: 'Silente', rotulo: 'Silente (Automático)' },
                { valor: 'Automatizar', rotulo: 'Automatizar (Com confirmação)' },
                { valor: 'Perguntar', rotulo: 'Perguntar ao iniciar (abrir diálogo)' }
            ], p.modoPadrao || 'Perguntar');
            sModo.select.addEventListener('change', () => { p.modoPadrao = sModo.select.value; });

            const btnCriarCfg = this._btnIde('+ Criar Diálogo cfg_inicial', '#0284c7', '#ffffff', async () => {
                if (!ctx.telasDialogo || typeof ctx.telasDialogo !== 'object') ctx.telasDialogo = {};
                if (!ctx.telasDialogo.cfg_inicial) {
                    ctx.telasDialogo.cfg_inicial = {
                        id: 'cfg_inicial',
                        titulo: 'Parâmetros Iniciais - ' + (ctx.nome || ctx.id),
                        compacta: true,
                        botoes: ['Automatizar', 'Silente', 'Cancel'],
                        campos: [{ variavel: 'v_OpcaoInicial', tipo: 'text', rotulo: 'Opção Inicial', opcoes: [], grupo: 'Geral' }]
                    };
                }
                p.dialogoInicialId = 'cfg_inicial';
                await this._salvarTelasDialogoContexto(ctx, 'Diálogo "cfg_inicial" criado!');
                await this._salvarParametrosIniciaisContexto(ctx, p, 'Diálogo "cfg_inicial" vinculado aos parâmetros de inicialização.');
            });
            g1.appendChild(sDlg.wrap); g1.appendChild(sModo.wrap); g1.appendChild(btnCriarCfg);
            box.appendChild(g1);

            const chkWrap = dom('label', { display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#cbd5e1', fontSize: '11.5px', cursor: 'pointer' });
            const chkMin = document.createElement('input');
            chkMin.type = 'checkbox';
            chkMin.checked = p.minimizarAoIniciar !== false;
            chkMin.addEventListener('change', () => { p.minimizarAoIniciar = chkMin.checked; });
            chkWrap.appendChild(chkMin);
            chkWrap.appendChild(document.createTextNode('Minimizar barra flutuante automaticamente ao iniciar Play'));
            box.appendChild(chkWrap);

            // Tabela de Variáveis / Parâmetros Iniciais
            const secVars = dom('div', { borderTop: '1px dashed #334155', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' });
            const cabVars = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' });
            cabVars.appendChild(dom('strong', { color: '#38bdf8', fontSize: '12px' }, '📌 Variáveis de Inicialização (carregadas ao iniciar este contexto)'));
            cabVars.appendChild(this._btnIde('+ Parâmetro', '#2563eb', '#ffffff', () => {
                this.rascunhoNovoParamInit = { chave: '', valor: '' };
                this.renderizar();
            }));
            secVars.appendChild(cabVars);

            if (this.rascunhoNovoParamInit) {
                const rn = this.rascunhoNovoParamInit;
                const fr = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1.5fr auto', gap: '6px', alignItems: 'end', padding: '6px', background: '#020617', border: '1px solid #38bdf8', borderRadius: '5px' });
                const iCh = this._inputIde('Nome da Variável (ex: v_Limite)', rn.chave);
                const iVl = this._inputIde('Valor Inicial', rn.valor);
                const br = dom('div', { display: 'flex', gap: '4px' });
                br.appendChild(this._btnIde('Adicionar', '#059669', '#ffffff', async () => {
                    const k = iCh.input.value.trim().replace(/^this\./, '').replace(/\s+/g, '_');
                    if (!k) return;
                    p.variaveisIniciais[k] = iVl.input.value;
                    this.rascunhoNovoParamInit = null;
                    await this._salvarParametrosIniciaisContexto(ctx, p, 'Parâmetro "' + k + '" adicionado.');
                }));
                br.appendChild(this._btnIde('×', '#334155', '#e2e8f0', () => { this.rascunhoNovoParamInit = null; this.renderizar(); }));
                fr.appendChild(iCh.wrap); fr.appendChild(iVl.wrap); fr.appendChild(br);
                secVars.appendChild(fr);
            }

            const chavesP = Object.keys(p.variaveisIniciais);
            if (chavesP.length === 0) {
                secVars.appendChild(dom('div', { fontSize: '11px', color: '#64748b', fontStyle: 'italic' }, 'Nenhum parâmetro inicial cadastrado.'));
            } else {
                chavesP.forEach((k) => {
                    const rowP = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1.6fr auto', gap: '6px', alignItems: 'center', padding: '4px 8px', background: '#020617', border: '1px solid #1e293b', borderRadius: '4px' });
                    rowP.appendChild(dom('strong', { color: '#93c5fd', fontFamily: 'Consolas, monospace', fontSize: '11px' }, k));
                    const inpV = document.createElement('input');
                    inpV.type = 'text';
                    inpV.value = String(p.variaveisIniciais[k] ?? '');
                    Object.assign(inpV.style, { padding: '3px 6px', borderRadius: '4px', background: '#0f172a', color: '#a7f3d0', border: '1px solid #334155', fontSize: '11px', fontFamily: 'Consolas, monospace' });
                    inpV.addEventListener('input', () => { p.variaveisIniciais[k] = inpV.value; });
                    rowP.appendChild(inpV);
                    rowP.appendChild(this._microBtn('×', 'Remover parâmetro', false, async () => {
                        delete p.variaveisIniciais[k];
                        await this._salvarParametrosIniciaisContexto(ctx, p, 'Parâmetro "' + k + '" removido.');
                    }, '#fca5a5'));
                    secVars.appendChild(rowP);
                });
            }

            box.appendChild(secVars);
            area.appendChild(box);
            return area;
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
            if (!ctx.telasDialogo || typeof ctx.telasDialogo !== 'object') ctx.telasDialogo = {};
            const telas = ctx.telasDialogo;
            const idsTelas = Object.keys(telas);
            const chamados = this._coletarDialogosChamadosRotinas(ctx);

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' });
            topo.appendChild(dom('strong', { color: '#f8fafc', fontSize: '13px' }, `💬 Diálogos do Contexto (${idsTelas.length} declarados · ${chamados.length} chamadas em execução)`));
            const grpTopo = dom('div', { display: 'flex', gap: '6px' });
            grpTopo.appendChild(this._btnIde('+ Novo Diálogo', '#db2777', '#ffffff', async () => {
                const novoId = 'dlg_' + Date.now().toString(36).slice(-4);
                telas[novoId] = {
                    id: novoId,
                    titulo: 'Novo Diálogo (' + novoId + ')',
                    compacta: true,
                    botoes: ['OK', 'Cancel'],
                    campos: [{ variavel: 'v_Opcao', tipo: 'text', rotulo: 'Valor', opcoes: [], grupo: 'Geral' }]
                };
                this.dialogoSelecionadoId = novoId;
                await this._salvarTelasDialogoContexto(ctx, 'Diálogo "' + novoId + '" criado.');
            }));
            topo.appendChild(grpTopo);
            area.appendChild(topo);

            // 1) Formulários & Diálogos Declarados (Editáveis)
            const secDecl = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' });
            secDecl.appendChild(dom('div', { color: '#f472b6', fontWeight: '700', fontSize: '11.5px' }, '📋 Diálogos Declarados (Configuração, Variáveis Alteradas e Botões de Retorno)'));

            if (idsTelas.length === 0) {
                secDecl.appendChild(dom('div', { color: '#64748b', fontSize: '11.5px', fontStyle: 'italic' }, 'Nenhum diálogo declarado neste contexto. Clique em "+ Novo Diálogo".'));
            } else {
                const idsExibir = (this.dialogoSelecionadoId && telas[this.dialogoSelecionadoId])
                    ? [this.dialogoSelecionadoId].concat(idsTelas.filter((k) => k !== this.dialogoSelecionadoId))
                    : idsTelas;
                idsExibir.forEach((idT) => {
                    const def = telas[idT];
                    const destacado = this.dialogoSelecionadoId === idT;
                    const card = dom('div', {
                        background: '#0f172a',
                        border: '1px solid ' + (destacado ? '#ec4899' : '#334155'),
                        borderLeft: '3px solid #ec4899',
                        borderRadius: '6px',
                        padding: '8px 10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '7px'
                    });

                    const cab = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
                    cab.appendChild(dom('strong', { color: '#fbcfe8', fontSize: '12px', fontFamily: 'Consolas, monospace' }, `💬 ${idT} - ${def.titulo || idT}`));
                    const acs = dom('div', { display: 'flex', gap: '5px' });
                    acs.appendChild(this._btnIde('▶ Testar Diálogo', '#0284c7', '#ffffff', async () => {
                        const DlgCls = (typeof window !== 'undefined' && window.JusGovAutomateDialogos) ? window.JusGovAutomateDialogos : null;
                        if (!DlgCls) {
                            this.avisoTexto = 'Módulo de diálogos não carregado nesta página.';
                            this.avisoTipo = 'erro'; this.renderizar(); return;
                        }
                        const dlgInst = new DlgCls();
                        const pacDlg = this._obterPacoteVariaveisContexto(ctx);
                        const valsInit = Object.assign({}, pacDlg.escalares || {});
                        const resTeste = await dlgInst.exibirFormularioDeclarativoCompacto(def, valsInit);
                        this.avisoTexto = 'Teste Diálogo "' + idT + '" -> Botão: ' + (resTeste && resTeste.button ? resTeste.button : 'Cancel') + ' | Valores: ' + JSON.stringify((resTeste && resTeste.values) || {}).slice(0, 140);
                        this.avisoTipo = 'ok';
                        this.renderizar();
                    }));
                    acs.appendChild(this._btnIde('💾 Salvar', '#059669', '#ffffff', () => this._salvarTelasDialogoContexto(ctx, `Diálogo "${idT}" salvo.`)));
                    acs.appendChild(this._btnIde('🗑️', '#7f1d1d', '#fecaca', async () => {
                        delete telas[idT];
                        if (this.dialogoSelecionadoId === idT) this.dialogoSelecionadoId = '';
                        await this._salvarTelasDialogoContexto(ctx, `Diálogo "${idT}" removido.`);
                    }));
                    cab.appendChild(acs);
                    card.appendChild(cab);

                    const gridMeta = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '6px', alignItems: 'end' });
                    const fTit = this._inputIde('Título exibido', def.titulo || '');
                    fTit.input.addEventListener('input', () => { def.titulo = fTit.input.value; });
                    const fBtns = this._inputIde('Botões / Valores Retornados (separados por | )', Array.isArray(def.botoes) ? def.botoes.join(' | ') : 'OK | Cancel');
                    fBtns.input.addEventListener('input', () => {
                        def.botoes = fBtns.input.value.split('|').map((s) => s.trim()).filter(Boolean);
                    });
                    const lblComp = dom('label', { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#cbd5e1', paddingBottom: '5px', cursor: 'pointer' });
                    const chkComp = document.createElement('input');
                    chkComp.type = 'checkbox';
                    chkComp.checked = def.compacta !== false;
                    chkComp.addEventListener('change', () => { def.compacta = chkComp.checked; });
                    lblComp.append(chkComp, document.createTextNode('Compacto'));
                    gridMeta.append(fTit.wrap, fBtns.wrap, lblComp);
                    card.appendChild(gridMeta);

                    // Campos e Variáveis Alteradas
                    const boxCampos = dom('div', { display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' });
                    const cabCp = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' });
                    cabCp.appendChild(dom('span', { color: '#94a3b8', fontSize: '10.5px', fontWeight: '700' }, `Variáveis Alteradas / Campos (${(def.campos || []).length}):`));
                    cabCp.appendChild(this._microBtn('+ Campo', 'Adicionar campo vinculado a variável', false, () => {
                        if (!Array.isArray(def.campos)) def.campos = [];
                        def.campos.push({ variavel: 'v_NovoCampo', tipo: 'text', rotulo: 'Novo Campo', opcoes: [], grupo: 'Geral' });
                        this.renderizar();
                    }, '#34d399'));
                    boxCampos.appendChild(cabCp);

                    (Array.isArray(def.campos) ? def.campos : []).forEach((cp, idxCp) => {
                        const rowCp = dom('div', { display: 'grid', gridTemplateColumns: '150px 85px 1fr 1fr 90px auto', gap: '4px', alignItems: 'center' });
                        const mkInp = (val, ph, onCh, mono = false) => {
                            const i = document.createElement('input');
                            i.type = 'text'; i.value = val || ''; i.placeholder = ph;
                            Object.assign(i.style, { padding: '3px 6px', borderRadius: '4px', background: '#020617', color: mono ? '#a3e635' : '#e2e8f0', border: '1px solid #334155', fontSize: '10.5px', fontFamily: mono ? 'Consolas, monospace' : 'inherit' });
                            i.addEventListener('input', () => onCh(i.value));
                            return i;
                        };
                        const sTp = document.createElement('select');
                        Object.assign(sTp.style, { padding: '3px 4px', borderRadius: '4px', background: '#020617', color: '#38bdf8', border: '1px solid #334155', fontSize: '10.5px' });
                        ['text', 'number', 'textarea', 'date', 'checkbox', 'toggle', 'slider', 'select', 'radio', 'multiselect'].forEach((tOp) => {
                            const o = dom('option', null, tOp); o.value = tOp;
                            if ((cp.tipo || 'text') === tOp) o.selected = true;
                            sTp.appendChild(o);
                        });
                        sTp.addEventListener('change', () => { cp.tipo = sTp.value; });
                        rowCp.append(
                            mkInp(cp.variavel, 'v_Variavel', (v) => { cp.variavel = v.trim(); }, true),
                            sTp,
                            mkInp(cp.rotulo, 'Rótulo', (v) => { cp.rotulo = v; }),
                            mkInp(Array.isArray(cp.opcoes) ? cp.opcoes.join(', ') : '', 'Opções (vírgula) ou escala slider (0..100:5)', (v) => { cp.opcoes = v.split(',').map((s) => s.trim()).filter(Boolean); }),
                            mkInp(cp.grupo, 'Grupo', (v) => { cp.grupo = v; }),
                            this._microBtn('×', 'Remover campo', false, () => { def.campos.splice(idxCp, 1); this.renderizar(); }, '#fca5a5')
                        );
                        boxCampos.appendChild(rowCp);
                    });
                    card.appendChild(boxCampos);
                    secDecl.appendChild(card);
                });
            }
            area.appendChild(secDecl);

            // 2) Chamadas de Diálogos Durante a Execução (em todas as rotinas)
            const secCham = dom('div', { display: 'flex', flexDirection: 'column', gap: '6px' });
            secCham.appendChild(dom('div', { color: '#fbbf24', fontWeight: '700', fontSize: '11.5px' }, `⚡ Diálogos Exibidos Durante a Execução nas Rotinas (${chamados.length})`));
            if (chamados.length === 0) {
                secCham.appendChild(dom('div', { color: '#64748b', fontSize: '11.5px', fontStyle: 'italic' }, 'Nenhuma chamada dialog.* encontrada nas rotinas deste contexto.'));
            } else {
                const hdr = dom('div', { display: 'grid', gridTemplateColumns: '150px 110px 1fr 1fr 165px', gap: '6px', padding: '4px 8px', background: '#1e293b', borderRadius: '4px', fontSize: '10.5px', fontWeight: '700', color: '#94a3b8' });
                ['Rotina', 'Tipo', 'Diálogo / Título', 'Variáveis Alteradas', 'Retorno / Botões'].forEach((tH) => hdr.appendChild(dom('span', null, tH)));
                secCham.appendChild(hdr);
                chamados.forEach((ch) => {
                    const row = dom('div', { display: 'grid', gridTemplateColumns: '150px 110px 1fr 1fr 165px', gap: '6px', padding: '5px 8px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '4px', fontSize: '11px', alignItems: 'center' });
                    const lkRot = dom('span', { color: '#60a5fa', textDecoration: 'underline', cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, ch.comandoNome);
                    lkRot.title = 'Abrir rotina ' + ch.comandoId;
                    lkRot.addEventListener('click', () => this.abrirItemEmAba('editor_comando', ch.comandoId, ch.comandoNome));
                    const tagTp = dom('span', { color: '#f472b6', fontFamily: 'Consolas, monospace', fontSize: '10px' }, ch.acao);
                    const titEl = dom('span', { color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, ch.titulo + (ch.telaId ? ' [' + ch.telaId + ']' : ''));
                    titEl.title = ch.mensagem ? `${ch.titulo}\n${ch.mensagem}` : ch.titulo;
                    const varsEl = dom('span', { color: '#a3e635', fontFamily: 'Consolas, monospace', fontSize: '10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, ch.variaveisAlteradas.length > 0 ? ch.variaveisAlteradas.join(', ') : '-');
                    varsEl.title = ch.variaveisAlteradas.join(', ');
                    const retTxt = (ch.botaoDestino ? (ch.botaoDestino + ' ← ') : '') + ch.botoes;
                    const retEl = dom('span', { color: '#38bdf8', fontFamily: 'Consolas, monospace', fontSize: '10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, retTxt);
                    retEl.title = retTxt;
                    row.append(lkRot, tagTp, titEl, varsEl, retEl);
                    secCham.appendChild(row);
                });
            }
            area.appendChild(secCham);
            return area;
        }

        _wsRaizContexto(area, ctx) {
            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' });
            topo.appendChild(dom('strong', { color: '#f8fafc', fontSize: '13px' }, '🗺️ Visão Geral do Contexto - Escolha a Perspectiva:'));

            const grupoModo = dom('div', { display: 'flex', gap: '4px' });
            grupoModo.appendChild(this._btnIde(
                '🎨 Mapa Arquitetural Visual',
                this.modoRaizContexto === 'visual' ? '#2563eb' : '#1e293b',
                '#ffffff',
                () => { this.modoRaizContexto = 'visual'; this.renderizar(); }
            ));
            grupoModo.appendChild(this._btnIde(
                '🌲 Grade Condensada de Pastas',
                this.modoRaizContexto === 'pastas' ? '#2563eb' : '#1e293b',
                '#ffffff',
                () => { this.modoRaizContexto = 'pastas'; this.renderizar(); }
            ));
            topo.appendChild(grupoModo);
            area.appendChild(topo);

            if (this.modoRaizContexto === 'visual' && this.motorVisual) {
                area.appendChild(this.motorVisual.renderizarMapaVisualContexto(ctx));
                return area;
            }

            const cmds = this.obterComandosContexto(ctx);
            const objs = this.obterObjetosContexto(ctx);
            const eventos = cmds.filter((c) => c.gatilho && c.gatilho !== 'manual');
            const subfluxos = cmds.filter((c) => !c.gatilho || c.gatilho === 'manual');
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const regras = Array.isArray(ctx.tabelaMenuMovimentos) ? ctx.tabelaMenuMovimentos : [];

            const grade = dom('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '8px' });
            [
                { icone: '⚡', titulo: 'Eventos da Página', qtd: eventos.length + ' ativos', desc: 'Abertura de Autos, confirmação autosNProc, fechar anterior e Tópico-Síntese.', ir: 'eventos' },
                { icone: '📜', titulo: 'Comandos & Subfluxos', qtd: subfluxos.length + ' fluxos', desc: 'Todos os subfluxos importados do PAD e rotinas reutilizáveis.', ir: 'comandos' },
                { icone: '🧩', titulo: 'Objetos da Página', qtd: Object.keys(objs).length + ' objetos', desc: 'Seletores CSS e XPath limpos com validação e navegação Pai/Filho.', ir: 'objetos' },
                { icone: '🌐', titulo: 'Subtelas & Rotas', qtd: subtelas.length + ' subtelas', desc: 'Rotas específicas onde cada conjunto de objetos e eventos atua.', ir: 'subtelas' },
                { icone: '🔢', titulo: 'Variáveis Contexto', qtd: Object.keys(this._obterPacoteVariaveisContexto(ctx).escalares).length + ' vars', desc: 'Declaração, valores iniciais e verificação ao vivo (texto, número, booleano, lista).', ir: 'variaveis', aba: 'escalares' },
                { icone: '🎯', titulo: 'Vínculos DOM & Matrizes', qtd: Object.keys(this._obterPacoteVariaveisContexto(ctx).matrizes).length + ' matrizes', desc: 'Associação Variável <-> Objeto[1..N]/Evento e matrizes 2D genéricas editáveis.', ir: 'variaveis', aba: 'matrizes' }
            ].forEach((c) => {
                const box = dom('div', { padding: '9px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '6px', cursor: 'pointer' });
                box.addEventListener('click', () => { if (c.aba) this.abaVariaveisAtiva = c.aba; this.nosExpandidos[c.ir] = true; this.navegarPara({ tipo: c.ir }); });
                const t1 = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' });
                t1.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12px' }, c.icone + ' ' + c.titulo));
                t1.appendChild(this._pill(c.qtd, '#0f172a', '#38bdf8'));
                box.appendChild(t1);
                box.appendChild(dom('div', { fontSize: '11px', color: '#94a3b8' }, c.desc));
                grade.appendChild(box);
            });
            area.appendChild(grade);
            return area;
        }

        _extrairSubfluxosChamadosPassos(passos, acc = new Set()) {
            if (!Array.isArray(passos)) return acc;
            passos.forEach((p) => {
                if (!p || typeof p !== 'object') return;
                if (p.acao === 'CALL_SUBFLOW' && (p.subfluxo || p.nome)) acc.add(String(p.subfluxo || p.nome));
                ['entao', 'senao', 'passos', 'tentar', 'capturar'].forEach((k) => {
                    if (Array.isArray(p[k])) this._extrairSubfluxosChamadosPassos(p[k], acc);
                });
                if (Array.isArray(p.ramos)) {
                    p.ramos.forEach((r) => this._extrairSubfluxosChamadosPassos(Array.isArray(r) ? r : (r && r.passos), acc));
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
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const todosCmds = this.obterComandosContexto(ctx);
            const objsCtx = this.obterObjetosContexto(ctx);
            const ampliado = this.subtelasAmpliado !== false;
            const classificarRota = (rt) => {
                const s = String(rt || '').trim();
                if (s === '*' || s === '/*') return { rotulo: '🏠 Todas da URL Base (*)', cor: '#34d399', bg: '#064e3b' };
                if (/^https?:\/\//i.test(s)) {
                    const bases = Array.isArray(ctx && ctx.urlsBase) ? ctx.urlsBase : [];
                    const naBase = bases.some((b) => {
                        const bl = String(b || '').trim().replace(/\/+$/, '').toLowerCase();
                        return bl && s.toLowerCase().startsWith(bl);
                    });
                    return naBase
                        ? { rotulo: '🏠 URL Base', cor: '#38bdf8', bg: '#0c4a6e' }
                        : { rotulo: '🌐 URL Externa', cor: '#fbbf24', bg: '#451a03' };
                }
                return { rotulo: '🏠 Rota na URL Base', cor: '#38bdf8', bg: '#0c4a6e' };
            };
            const montarPreviewRotas = (valorStr) => {
                const wrapPrev = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px', alignItems: 'center' });
                const itens = String(valorStr || '').split('|').map((x) => x.trim()).filter(Boolean);
                if (itens.length === 0) {
                    wrapPrev.appendChild(dom('span', { fontSize: '10px', color: '#fca5a5' }, '⚠ Informe ao menos uma rota (ex.: * ou /caminho/* ou https://externa/*)'));
                    return wrapPrev;
                }
                itens.forEach((rt) => {
                    const cl = classificarRota(rt);
                    wrapPrev.appendChild(this._pill(cl.rotulo + ': ' + rt, cl.bg, cl.cor));
                });
                return wrapPrev;
            };
            const mapaNomesSt = new Map(subtelas.map((s) => [s.id, s.nome || s.id]));
            const opcoesPais = [{ valor: '', rotulo: '-- Nenhuma (Tela Raiz) --' }].concat(
                subtelas.map((s) => ({ valor: s.id, rotulo: s.nome || s.id }))
            );

            const col = this.motorVisual && typeof this.motorVisual._criarColunaVisual === 'function'
                ? this.motorVisual._criarColunaVisual(
                    '🌐 1. Subtelas, Subframes, Regiões & Estados Declarativos',
                    '#38bdf8',
                    [{ texto: subtelas.length + ' rotas', cor: '#38bdf8' }],
                    () => {
                        this.rascunhoNovaSubtela = this.rascunhoNovaSubtela ? null : { nome: '', tipoContainer: 'janela', paiSubtelaId: '', seletorFrame: '', rotas: '*' };
                        if (this.rascunhoNovaSubtela) this.consultarSugestoesOnlineSubtela(ctx, 'janela', '', true);
                        this.renderizar();
                    },
                    'Adicionar nova Tela, Subtela ou Rota',
                    () => { this.subtelasAmpliado = !ampliado; this.renderizar(); },
                    ampliado
                )
                : { wrap: area, corpo: area };
            if (col && col.wrap !== area && col.wrap.firstChild) {
                const badgeOnSub = this._criarBadgeOnlineOffline(
                    !(this.guiaAbertaPorCtx && this.guiaAbertaPorCtx[ctx.id] === false),
                    'Guia compatível aberta - clique para testar todos os elementos ao vivo',
                    'Offline - clique para verificar guias abertas e tentar ficar Online',
                    ctx
                );
                const dirCabCol = col.wrap.firstChild.lastChild;
                if (dirCabCol && dirCabCol !== col.wrap.firstChild.firstChild) {
                    dirCabCol.insertBefore(badgeOnSub, dirCabCol.firstChild);
                } else {
                    col.wrap.firstChild.appendChild(badgeOnSub);
                }
            }
            if (col.wrap !== area) area.appendChild(col.wrap);

            if (this.rascunhoNovaSubtela) {
                const r = this.rascunhoNovaSubtela;
                const tipoAt = r.tipoContainer || 'janela';
                const paiAt = r.paiSubtelaId || '';
                const sugKey = ctx.id + '::' + tipoAt + '::' + paiAt;
                const sug = (this.sugestoesOnlineCache && this.sugestoesOnlineCache[sugKey]) || null;
                const fb = dom('div', { padding: '8px', marginBottom: '4px', background: '#020617', border: '1px solid #38bdf8', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
                const linha1 = dom('div', { display: 'grid', gridTemplateColumns: '1.1fr 1fr 0.9fr 1.8fr auto', gap: '6px', alignItems: 'end' });
                const iNm = this._inputIde('UID (único, sem espaços)', r.nome || '');
                const sPai = this._selectIde('Subtela Pai (opcional)', opcoesPais, paiAt);
                const sTp = this._selectIde('Tipo', [{ valor: 'janela', rotulo: 'Janela / Guia' }, { valor: 'iframe', rotulo: 'Subframe (iframe)' }], tipoAt);
                const iRt = this._inputIde('Rota / URL (*, /rota/* ou https://...)', r.rotas || '*');
                const dlId = 'dlSugNovaSubWs';
                iRt.input.setAttribute('list', dlId);
                const dlSug = document.createElement('datalist'); dlSug.id = dlId;
                if (sug && Array.isArray(sug.itens)) {
                    sug.itens.forEach((it) => {
                        const op = document.createElement('option');
                        op.value = it.valor;
                        op.label = it.rotulo;
                        dlSug.appendChild(op);
                    });
                }
                iRt.wrap.appendChild(dlSug);
                iNm.input.addEventListener('input', () => { r.nome = iNm.input.value; });
                iRt.input.addEventListener('input', () => { r.rotas = iRt.input.value; });
                sPai.select.addEventListener('change', () => {
                    r.paiSubtelaId = sPai.select.value;
                    this.consultarSugestoesOnlineSubtela(ctx, r.tipoContainer || 'janela', r.paiSubtelaId, true);
                });
                sTp.select.addEventListener('change', () => {
                    r.tipoContainer = sTp.select.value;
                    this.consultarSugestoesOnlineSubtela(ctx, r.tipoContainer, r.paiSubtelaId || '', true);
                    this.renderizar();
                });
                const bs = dom('div', { display: 'flex', gap: '4px' });
                bs.appendChild(this._btnIde('Salvar', '#059669', '#ffffff', async () => {
                    const uidSub = this._aplicarPrefixoUid(iNm.input.value, 'Win_');
                    const rotasVal = iRt.input.value.split('|').map((x) => x.trim()).filter(Boolean);
                    if (!uidSub || rotasVal.length === 0) {
                        this.avisoTexto = 'Informe um UID válido (sem espaços) e ao menos uma rota.';
                        this.avisoTipo = 'erro'; this.renderizar(); return;
                    }
                    if (subtelas.some((s) => s.id === uidSub)) {
                        this.avisoTexto = 'UID "' + uidSub + '" já existe nesta tela!';
                        this.avisoTipo = 'erro'; this.renderizar(); return;
                    }
                    const nova = {
                        id: uidSub,
                        nome: uidSub,
                        tipoContainer: sTp.select.value || 'janela',
                        paiSubtelaId: sPai.select.value || undefined,
                        rotas: rotasVal
                    };
                    if (nova.tipoContainer === 'iframe' && r.seletorFrame && String(r.seletorFrame).trim()) {
                        nova.seletorFrame = String(r.seletorFrame).trim();
                    }
                    if (!nova.paiSubtelaId) delete nova.paiSubtelaId;
                    const idxCu = this.contextosUsuario.findIndex((x) => x.id === ctx.id);
                    const subAtualizadas = clonar(subtelas).concat([nova]);
                    if (idxCu >= 0) this.contextosUsuario[idxCu].subtelas = subAtualizadas;
                    else this.contextosUsuario.push({ id: ctx.id, subtelas: subAtualizadas });
                    this.rascunhoNovaSubtela = null;
                    await this.persistirTudo('Subtela "' + nova.nome + '" adicionada ao contexto.');
                }));
                bs.appendChild(this._btnIde('×', '#334155', '#e2e8f0', () => { this.rascunhoNovaSubtela = null; this.renderizar(); }));
                linha1.appendChild(iNm.wrap); linha1.appendChild(sPai.wrap); linha1.appendChild(sTp.wrap); linha1.appendChild(iRt.wrap); linha1.appendChild(bs);
                fb.appendChild(linha1);
                if ((sug && Array.isArray(sug.itens) && sug.itens.length > 0) || tipoAt === 'iframe') {
                    const linha2 = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'end' });
                    if (sug && Array.isArray(sug.itens) && sug.itens.length > 0) {
                        const opsSug = [{ valor: '', rotulo: tipoAt === 'iframe' ? '⚡ Selecionar frame aberto (' + sug.itens.length + ')...' : '⚡ Selecionar guia aberta (' + sug.itens.length + ')...' }].concat(sug.itens);
                        const sSug = this._selectIde('Sugestões online (ou digite manualmente acima)', opsSug, '');
                        sSug.wrap.style.flex = '1.4';
                        sSug.select.addEventListener('change', () => {
                            const valSel = sSug.select.value;
                            if (!valSel) return;
                            iRt.input.value = valSel;
                            r.rotas = this._truncarUrlAteInterrogacao(valSel);
                            sSug.select.value = '';
                            iRt.input.focus();
                            if (typeof iRt.input.setSelectionRange === 'function') {
                                try { iRt.input.setSelectionRange(valSel.length, valSel.length); } catch (_) { }
                            }
                        });
                        linha2.appendChild(sSug.wrap);
                    }
                    if (tipoAt === 'iframe') {
                        const iFrm = this._inputIde('Seletor do iframe (CSS, opcional, ex: iframe#ngFrame)', r.seletorFrame || '');
                        iFrm.wrap.style.flex = '1';
                        iFrm.input.addEventListener('input', () => { r.seletorFrame = iFrm.input.value; });
                        linha2.appendChild(iFrm.wrap);
                    }
                    fb.appendChild(linha2);
                }
                col.corpo.appendChild(fb);
            }

            const salvarSubtelasCtx = async (novasSubtelas, msg) => {
                const idxCu = this.contextosUsuario.findIndex((x) => x.id === ctx.id);
                if (idxCu >= 0) this.contextosUsuario[idxCu].subtelas = novasSubtelas;
                else this.contextosUsuario.push({ id: ctx.id, subtelas: novasSubtelas });
                await this.persistirTudo(msg);
            };

            const idsSubSetWs = new Set(subtelas.map((s) => s.id));
            const objsRaizWs = Object.keys(objsCtx).sort().filter((id) => {
                const sid = String((objsCtx[id] && objsCtx[id].subtelaId) || '');
                return !sid || sid === '__contexto__' || !idsSubSetWs.has(sid);
            });
            const cmdsRaizWs = todosCmds.filter((c) => {
                const sid = String((c && c.subtelaId) || '');
                return !sid || sid === '__contexto__' || !idsSubSetWs.has(sid);
            });
            const cardRaizCtx = dom('div', { padding: '9px 11px', background: '#0f172a', border: '1px solid #38bdf8', borderRadius: '7px', display: 'flex', flexDirection: 'column', gap: '6px' });
            const topoRaizCtx = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            const esqRaizCtx = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            esqRaizCtx.appendChild(dom('strong', { color: '#38bdf8', fontSize: '12px' }, '🏛️ Contexto (Janela Principal)'));
            const pFluxRaizWs = this._pill(cmdsRaizWs.length + ' fluxos', '#1e293b', '#a78bfa');
            pFluxRaizWs.style.cursor = 'pointer';
            pFluxRaizWs.title = 'Clique para ver os ' + cmdsRaizWs.length + ' fluxos associados ao Contexto (Janela Principal)';
            pFluxRaizWs.addEventListener('click', (ev) => { ev.stopPropagation(); this.navegarPara({ tipo: 'comandos', filtroSubtela: '__contexto__' }); });
            const pObjRaizWs = this._pill(objsRaizWs.length + ' objetos', '#1e293b', '#fcd34d');
            pObjRaizWs.style.cursor = 'pointer';
            pObjRaizWs.title = 'Clique para ver os ' + objsRaizWs.length + ' objetos DOM associados ao Contexto (Janela Principal)';
            pObjRaizWs.addEventListener('click', (ev) => { ev.stopPropagation(); this.navegarPara({ tipo: 'objetos', filtroSubtela: '__contexto__' }); });
            esqRaizCtx.appendChild(pFluxRaizWs);
            esqRaizCtx.appendChild(pObjRaizWs);
            topoRaizCtx.appendChild(esqRaizCtx);
            const acRaizCtx = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
            acRaizCtx.appendChild(this._microBtn('+Objeto', 'Criar novo objeto DOM diretamente no Contexto', false, () => this._iniciarNovoObjeto(ctx, ''), '#34d399'));
            acRaizCtx.appendChild(this._microBtn('+Subframe', 'Adicionar Subframe (iframe) na janela principal', false, () => {
                this.rascunhoNovaSubtela = { nome: '', tipoContainer: 'iframe', paiSubtelaId: '', rotas: '*' };
                this.renderizar();
            }, '#38bdf8'));
            topoRaizCtx.appendChild(acRaizCtx);
            cardRaizCtx.appendChild(topoRaizCtx);
            if (Array.isArray(ctx.urlsBase) && ctx.urlsBase.length > 0) {
                const wrapUB = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px' });
                ctx.urlsBase.forEach((u) => wrapUB.appendChild(this._pill('🌐 ' + u, '#020617', '#7dd3fc')));
                cardRaizCtx.appendChild(wrapUB);
            }
            if (cmdsRaizWs.length > 0 || objsRaizWs.length > 0) {
                const wrapItensRaiz = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', paddingTop: '4px', borderTop: '1px dashed #1e293b' });
                cmdsRaizWs.forEach((c) => {
                    const pC = this._pill('⚡ ' + (c.nome || c.id), '#1e1b4b', '#c4b5fd');
                    pC.style.cursor = 'pointer';
                    pC.title = 'Abrir fluxo "' + (c.nome || c.id) + '"';
                    pC.addEventListener('click', () => this.abrirItemEmAba('editor_comando', c.id, c.nome || c.id));
                    wrapItensRaiz.appendChild(pC);
                });
                objsRaizWs.forEach((idO) => {
                    const pO = this._pill('@' + idO, '#020617', '#fde68a');
                    pO.style.cursor = 'pointer';
                    pO.title = 'Abrir objeto DOM "@' + idO + '"';
                    pO.addEventListener('click', () => this.abrirItemEmAba('editor_objeto', idO, idO));
                    wrapItensRaiz.appendChild(pO);
                });
                cardRaizCtx.appendChild(wrapItensRaiz);
            }
            col.corpo.appendChild(cardRaizCtx);

            const ordenadas = this.motorVisual.ordenarSubtelasHierarquia(subtelas);
            ordenadas.forEach(({ st, idxOriginal: idxSt, nivel }) => {
                const estadosSt = Array.isArray(st.estadosSubtela) ? st.estadosSubtela : [];
                const regioesSt = Array.isArray(st.subframesRegioes) ? st.subframesRegioes : [];
                const cmdsSt = todosCmds.filter((c) => c.subtelaId === st.id);
                const subsChamados = new Set();
                cmdsSt.forEach((c) => this._extrairSubfluxosChamadosPassos(c.passos, subsChamados));

                const rotasSt = (Array.isArray(st.rotas) ? st.rotas : []).map((x) => String(x || '').trim()).filter(Boolean);
                const titsSt = (Array.isArray(st.titulos) ? st.titulos : (st.tituloPadrao ? [st.tituloPadrao] : [])).map((x) => String(x || '').trim()).filter(Boolean);
                const boxRotasSt = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px', alignItems: 'center' });
                if (rotasSt.length > 0 && titsSt.length > 0) boxRotasSt.appendChild(this._pill('⚡ Auto: URL + Título (Ambos)', '#1e293b', '#c084fc'));
                rotasSt.forEach((rt) => {
                    const cl = classificarRota(rt);
                    boxRotasSt.appendChild(this._pill(cl.rotulo + ': ' + rt, cl.bg, cl.cor));
                });
                titsSt.forEach((tt) => {
                    const ehRx = /^\/.+\/[a-z]*$/i.test(tt) || /^\^|\$$|\\[dwsbDWBS]|[\(\)\[\]\{\}+|]/.test(tt);
                    boxRotasSt.appendChild(this._pill((ehRx ? '🔎 Título RegExp: ' : '🏷️ Título: ') + tt, '#3b0764', '#e9d5ff'));
                });
                if (st.variavelRetornoTitulo) boxRotasSt.appendChild(this._pill('↳ Retorno: ' + st.variavelRetornoTitulo, '#064e3b', '#6ee7b7'));

                const acoesCard = [
                    this._microBtn('↳+', 'Adicionar subtela filha desta tela', false, (ev) => {
                        ev.stopPropagation();
                        this.rascunhoNovaSubtela = { nome: this._sugerirNomeComPai('Win_', '', st.nome || st.id, '') + '_', tipoContainer: 'janela', paiSubtelaId: st.id, rotas: '*' };
                        this.renderizar();
                    }, '#38bdf8'),

                    this._microBtn('+Estado', 'Adicionar estado declarativo (JSON)', false, (ev) => {
                        ev.stopPropagation();
                        this.rascunhoNovoEstadoSub = { subtelaIdx: idxSt, id: 'estado_' + Date.now().toString(36).slice(-3), nome: '', variavel: '_EstadoNovo', fonte: 'objeto_dom', objeto: '', regex: '' };
                        this.renderizar();
                    }, '#5eead4'),
                    this._microBtn('+Região', 'Adicionar região DOM auxiliar', false, (ev) => {
                        ev.stopPropagation();
                        this.rascunhoNovaRegiaoSub = { subtelaIdx: idxSt, id: 'reg_' + Date.now().toString(36).slice(-3), tipo: 'div', nome: '', seletor: '' };
                        this.renderizar();
                    }, '#93c5fd'),
                    this._microBtn('✎', 'Editar URLs, Título, Tipo e Pai desta subtela', false, (ev) => {
                        ev.stopPropagation();
                        const mesmo = this.rascunhoEdicaoSubtela && this.rascunhoEdicaoSubtela.idx === idxSt;
                        this.rascunhoEdicaoSubtela = mesmo ? null : {
                            idx: idxSt,
                            nome: st.nome || st.id,
                            tipoContainer: st.tipoContainer || 'janela',
                            seletorFrame: st.seletorFrame || '',
                            paiSubtelaId: st.paiSubtelaId || '',
                            rotas: rotasSt.join(' | '),
                            titulos: titsSt.join(' | '),
                            variavelRetornoTitulo: st.variavelRetornoTitulo || ''
                        };
                        this.renderizar();
                    }, '#38bdf8'),
                    this._microBtn('🗑️', 'Excluir esta subtela', false, async (ev) => {
                        ev.stopPropagation();
                        if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
                            if (!window.confirm('Excluir a janela/subtela "' + (st.nome || st.id) + '"?')) return;
                        }
                        const copiaSubs = clonar(subtelas);
                        const paiRemovido = copiaSubs[idxSt] ? (copiaSubs[idxSt].paiSubtelaId || '') : '';
                        copiaSubs.splice(idxSt, 1);
                        copiaSubs.forEach((s) => {
                            if (s && s.paiSubtelaId === st.id) {
                                if (paiRemovido) s.paiSubtelaId = paiRemovido;
                                else delete s.paiSubtelaId;
                            }
                        });
                        if (this.rascunhoEdicaoSubtela && this.rascunhoEdicaoSubtela.idx === idxSt) this.rascunhoEdicaoSubtela = null;
                        await salvarSubtelasCtx(copiaSubs, 'Subtela "' + (st.nome || st.id) + '" excluída.');
                    }, '#fca5a5')
                ];

                const corpoExtra = dom('div', { display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' });
                let temExtra = false;

                if (this.rascunhoEdicaoSubtela && this.rascunhoEdicaoSubtela.idx === idxSt) {
                    temExtra = true;
                    const ed = this.rascunhoEdicaoSubtela;
                    const boxEd = dom('div', { padding: '8px', background: '#020617', border: '1px solid #38bdf8', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
                    boxEd.addEventListener('click', (ev) => ev.stopPropagation());
                    const opPaisEd = [{ valor: '', rotulo: '-- Nenhuma (Raiz) --' }].concat(
                        subtelas.filter((s) => s.id !== st.id).map((s) => ({ valor: s.id, rotulo: s.nome || s.id }))
                    );
                    const ehFrmEd = (ed.tipoContainer || 'janela') === 'iframe';
                    const gEd = dom('div', { display: 'grid', gridTemplateColumns: ehFrmEd ? '1fr 0.85fr 1fr 1.2fr 1.6fr auto' : '1fr 0.85fr 1fr 1.8fr auto', gap: '6px', alignItems: 'end' });
                    const gTit = dom('div', { display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '6px', alignItems: 'end' });
                    const iNmEd = this._inputIde('UID / Descrição', ed.nome);
                    const sTpEd = this._selectIde('Tipo', [{ valor: 'janela', rotulo: 'Janela / Guia' }, { valor: 'iframe', rotulo: 'Subframe (iframe)' }], ed.tipoContainer || 'janela');
                    const sPaiEd = this._selectIde('Subtela Pai', opPaisEd, ed.paiSubtelaId || '');
                    const iFrmEd = this._inputIde('Seletor do iframe (CSS, ex: iframe#ngFrame)', ed.seletorFrame || '');
                    const iRtEd = this._inputIde('URLs / Rotas (* = URL Base, /rota/* ou https://externa/*, sep. por |)', ed.rotas);
                    const iTitEd = this._inputIde('Título(s) da Janela (coringa * ou ?, ex: titulo*qualquer, ou RegExp, sep. por |)', ed.titulos || '');
                    const iVarTitEd = this._inputIde('Variável Retorno Título/RegExp (opcional)', ed.variavelRetornoTitulo || '');
                    const prevBox = dom('div');
                    const atualizarPreview = () => {
                        prevBox.innerHTML = '';
                        const rtsArr = String(ed.rotas || '').split('|').map((x) => x.trim()).filter(Boolean);
                        const titsArr = String(ed.titulos || '').split('|').map((x) => x.trim()).filter(Boolean);
                        const modoTxt = (rtsArr.length > 0 && titsArr.length > 0)
                            ? '⚡ Critério automático: URL + Título (Ambos)'
                            : (titsArr.length > 0 ? '⚡ Critério automático: Somente Título' : (rtsArr.length > 0 ? '⚡ Critério automático: Somente URL' : '⚠ Preencha URL e/ou Título'));
                        prevBox.appendChild(this._pill(modoTxt, '#1e293b', (rtsArr.length === 0 && titsArr.length === 0) ? '#fca5a5' : '#c084fc'));
                        if (rtsArr.length > 0) prevBox.appendChild(montarPreviewRotas(ed.rotas));
                        if (titsArr.length > 0) {
                            const wt = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' });
                            titsArr.forEach((tt) => {
                                const ehRx = /^\/.+\/[a-z]*$/i.test(tt) || /^\^|\$$|\\[dwsbDWBS]|[\(\)\[\]\{\}+|]/.test(tt);
                                wt.appendChild(this._pill((ehRx ? '🔎 Título RegExp: ' : '🏷️ Título Coringa: ') + tt, '#3b0764', '#e9d5ff'));
                            });
                            prevBox.appendChild(wt);
                        }
                    };
                    atualizarPreview();
                    iNmEd.input.addEventListener('input', () => { ed.nome = iNmEd.input.value; });
                    sTpEd.select.addEventListener('change', () => { ed.tipoContainer = sTpEd.select.value; this.renderizar(); });
                    sPaiEd.select.addEventListener('change', () => { ed.paiSubtelaId = sPaiEd.select.value; });
                    iFrmEd.input.addEventListener('input', () => { ed.seletorFrame = iFrmEd.input.value; });
                    iRtEd.input.addEventListener('input', () => { ed.rotas = iRtEd.input.value; atualizarPreview(); });
                    iTitEd.input.addEventListener('input', () => { ed.titulos = iTitEd.input.value; atualizarPreview(); });
                    iVarTitEd.input.addEventListener('input', () => { ed.variavelRetornoTitulo = iVarTitEd.input.value; });
                    const bsEd = dom('div', { display: 'flex', gap: '4px' });
                    bsEd.appendChild(this._btnIde('✦ *', '#334155', '#34d399', () => { iRtEd.input.value = '*'; ed.rotas = '*'; atualizarPreview(); }));
                    bsEd.appendChild(this._btnIde('Salvar', '#059669', '#ffffff', async () => {
                        const rotasNovas = iRtEd.input.value.split('|').map((x) => x.trim()).filter(Boolean);
                        const titulosNovos = iTitEd.input.value.split('|').map((x) => x.trim()).filter(Boolean);
                        if (rotasNovas.length === 0 && titulosNovos.length === 0) return;
                        const modoAuto = (rotasNovas.length > 0 && titulosNovos.length > 0) ? 'e' : (titulosNovos.length > 0 ? 'titulo' : 'url');
                        const copiaSubs = clonar(subtelas);
                        const idSubAntigo = copiaSubs[idxSt].id;
                        const uidNovoSub = this._aplicarPrefixoUid(iNmEd.input.value, 'Win_') || idSubAntigo;
                        if (uidNovoSub !== idSubAntigo && copiaSubs.some((s, i) => i !== idxSt && s.id === uidNovoSub)) {
                            this.avisoTexto = 'Já existe outra subtela com o UID "' + uidNovoSub + '".';
                            this.avisoTipo = 'erro'; this.renderizar(); return;
                        }
                        copiaSubs[idxSt].id = uidNovoSub;
                        copiaSubs[idxSt].nome = uidNovoSub;
                        if (uidNovoSub !== idSubAntigo) {
                            copiaSubs.forEach((s) => { if (s && s.paiSubtelaId === idSubAntigo) s.paiSubtelaId = uidNovoSub; });
                            Object.keys(this.objetosUsuario).forEach((k) => {
                                const oU = this.objetosUsuario[k];
                                if (oU && oU.contextoId === ctx.id && oU.subtelaId === idSubAntigo) oU.subtelaId = uidNovoSub;
                            });
                            this._propagarRenomeacaoNoContexto(ctx, 'janela', idSubAntigo, uidNovoSub);
                        }
                        copiaSubs[idxSt].tipoContainer = sTpEd.select.value || 'janela';
                        const frmEdVal = iFrmEd.input.value.trim();
                        if (copiaSubs[idxSt].tipoContainer === 'iframe' && frmEdVal) copiaSubs[idxSt].seletorFrame = frmEdVal; else delete copiaSubs[idxSt].seletorFrame;
                        const paiEsc = sPaiEd.select.value || '';
                        if (paiEsc && paiEsc !== copiaSubs[idxSt].id) copiaSubs[idxSt].paiSubtelaId = paiEsc; else delete copiaSubs[idxSt].paiSubtelaId;
                        copiaSubs[idxSt].modoMatchTela = modoAuto;
                        copiaSubs[idxSt].rotas = rotasNovas;
                        if (titulosNovos.length > 0) copiaSubs[idxSt].titulos = titulosNovos; else delete copiaSubs[idxSt].titulos;
                        const vRet = iVarTitEd.input.value.trim();
                        if (vRet) copiaSubs[idxSt].variavelRetornoTitulo = vRet; else delete copiaSubs[idxSt].variavelRetornoTitulo;
                        this.rascunhoEdicaoSubtela = null;
                        await salvarSubtelasCtx(copiaSubs, 'Critérios (URL/Título) da subtela "' + copiaSubs[idxSt].nome + '" atualizados.');
                    }));
                    bsEd.appendChild(this._btnIde('×', '#334155', '#e2e8f0', () => { this.rascunhoEdicaoSubtela = null; this.renderizar(); }));
                    gEd.appendChild(iNmEd.wrap); gEd.appendChild(sTpEd.wrap); gEd.appendChild(sPaiEd.wrap);
                    if (ehFrmEd) gEd.appendChild(iFrmEd.wrap);
                    gEd.appendChild(iRtEd.wrap); gEd.appendChild(bsEd);
                    gTit.appendChild(iTitEd.wrap); gTit.appendChild(iVarTitEd.wrap);
                    boxEd.appendChild(gEd); boxEd.appendChild(gTit); boxEd.appendChild(prevBox);
                    corpoExtra.appendChild(boxEd);
                }

                if (regioesSt.length > 0) {
                    temExtra = true;
                    const bxReg = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
                    bxReg.appendChild(dom('span', { color: '#94a3b8', fontSize: '10.5px', fontWeight: '700' }, 'Subframes/Regiões:'));
                    regioesSt.forEach((rg, idxRg) => {
                        const chip = dom('span', { padding: '1px 6px', borderRadius: '4px', background: '#020617', border: '1px solid #334155', fontSize: '10.5px', color: '#93c5fd', fontFamily: 'Consolas, monospace' });
                        chip.textContent = (rg.tipo === 'iframe' ? '🪟 ' : (rg.tipo === 'modal' ? '💬 ' : '📦 ')) + rg.nome + ' [' + (rg.seletor || rg.id) + '] ';
                        const xBtn = dom('span', { color: '#fca5a5', cursor: 'pointer', marginLeft: '3px' }, '×');
                        xBtn.addEventListener('click', async (ev) => {
                            ev.stopPropagation();
                            const copiaSubs = clonar(subtelas);
                            copiaSubs[idxSt].subframesRegioes.splice(idxRg, 1);
                            await salvarSubtelasCtx(copiaSubs, 'Região removida da subtela.');
                        });
                        chip.appendChild(xBtn); bxReg.appendChild(chip);
                    });
                    corpoExtra.appendChild(bxReg);
                }

                if (estadosSt.length > 0) {
                    temExtra = true;
                    const bxEst = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
                    bxEst.appendChild(dom('span', { color: '#5eead4', fontSize: '10.5px', fontWeight: '700' }, 'Estados (JSON):'));
                    estadosSt.forEach((est, idxEst) => {
                        const chip = dom('span', { padding: '1px 6px', borderRadius: '4px', background: '#042f2e', border: '1px solid #0f766e', fontSize: '10.5px', color: '#99f6e4', fontFamily: 'Consolas, monospace' });
                        chip.textContent = est.nome + ' → ' + (est.variavel || est.id) + ' (' + (est.fonte || 'objeto_dom') + (est.objeto ? ':' + est.objeto : '') + ') ';
                        const xBtn = dom('span', { color: '#fca5a5', cursor: 'pointer', marginLeft: '3px' }, '×');
                        xBtn.addEventListener('click', async (ev) => {
                            ev.stopPropagation();
                            const copiaSubs = clonar(subtelas);
                            copiaSubs[idxSt].estadosSubtela.splice(idxEst, 1);
                            await salvarSubtelasCtx(copiaSubs, 'Estado removido da subtela.');
                        });
                        chip.appendChild(xBtn); bxEst.appendChild(chip);
                    });
                    corpoExtra.appendChild(bxEst);
                }

                if (subsChamados.size > 0) {
                    temExtra = true;
                    corpoExtra.appendChild(dom('div', { color: '#fbbf24', fontSize: '10.5px', fontFamily: 'Consolas, monospace' }, '↳ Chama subfluxos: ' + Array.from(subsChamados).join(' → ')));
                }

                if (this.rascunhoNovoEstadoSub && this.rascunhoNovoEstadoSub.subtelaIdx === idxSt) {
                    temExtra = true;
                    const re = this.rascunhoNovoEstadoSub;
                    const fe = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1fr 0.9fr 1fr 1fr auto', gap: '5px', alignItems: 'end', padding: '6px', background: '#020617', borderRadius: '4px', border: '1px solid #14b8a6' });
                    fe.addEventListener('click', (ev) => ev.stopPropagation());
                    const iENm = this._inputIde('UID', re.nome);
                    const iEVar = this._inputIde('Variável Destino', re.variavel);
                    const sEFt = this._selectIde('Fonte', [{ valor: 'objeto_dom', rotulo: 'Objeto DOM' }, { valor: 'titulo_documento', rotulo: 'Título Guia' }, { valor: 'url_atual', rotulo: 'URL Atual' }], re.fonte);
                    const iEObj = this._inputIde('Objeto DOM (ID)', re.objeto);
                    const iERx = this._inputIde('Regex (opc.)', re.regex);
                    const be = dom('div', { display: 'flex', gap: '3px' });
                    be.appendChild(this._btnIde('Salvar', '#059669', '#fff', async () => {
                        const copiaSubs = clonar(subtelas);
                        if (!Array.isArray(copiaSubs[idxSt].estadosSubtela)) copiaSubs[idxSt].estadosSubtela = [];
                        copiaSubs[idxSt].estadosSubtela.push({ id: re.id, nome: iENm.input.value.trim() || re.id, variavel: iEVar.input.value.trim(), fonte: sEFt.select.value, objeto: iEObj.input.value.trim(), regex: iERx.input.value.trim() });
                        this.rascunhoNovoEstadoSub = null;
                        await salvarSubtelasCtx(copiaSubs, 'Estado declarativo adicionado à subtela.');
                    }));
                    be.appendChild(this._btnIde('×', '#334155', '#e2e8f0', () => { this.rascunhoNovoEstadoSub = null; this.renderizar(); }));
                    fe.appendChild(iENm.wrap); fe.appendChild(iEVar.wrap); fe.appendChild(sEFt.wrap); fe.appendChild(iEObj.wrap); fe.appendChild(iERx.wrap); fe.appendChild(be);
                    corpoExtra.appendChild(fe);
                }

                if (this.rascunhoNovaRegiaoSub && this.rascunhoNovaRegiaoSub.subtelaIdx === idxSt) {
                    temExtra = true;
                    const rr = this.rascunhoNovaRegiaoSub;
                    const fr = dom('div', { display: 'grid', gridTemplateColumns: '0.8fr 1.2fr 1.4fr auto', gap: '5px', alignItems: 'end', padding: '6px', background: '#020617', borderRadius: '4px', border: '1px solid #3b82f6' });
                    fr.addEventListener('click', (ev) => ev.stopPropagation());
                    const sRTp = this._selectIde('Tipo', [{ valor: 'iframe', rotulo: 'iframe (Subframe)' }, { valor: 'div', rotulo: 'div (Região)' }, { valor: 'modal', rotulo: 'Modal / Painel' }], rr.tipo);
                    const iRNm = this._inputIde('UID', rr.nome);
                    const iRSel = this._inputIde('Seletor CSS/XPath', rr.seletor);
                    const br = dom('div', { display: 'flex', gap: '3px' });
                    br.appendChild(this._btnIde('Salvar', '#059669', '#fff', async () => {
                        const copiaSubs = clonar(subtelas);
                        if (!Array.isArray(copiaSubs[idxSt].subframesRegioes)) copiaSubs[idxSt].subframesRegioes = [];
                        copiaSubs[idxSt].subframesRegioes.push({ id: rr.id, tipo: sRTp.select.value, nome: iRNm.input.value.trim() || rr.id, seletor: iRSel.input.value.trim() });
                        this.rascunhoNovaRegiaoSub = null;
            this.rascunhoEvento = null;
                        await salvarSubtelasCtx(copiaSubs, 'Subframe/Região adicionado à subtela.');
                    }));
                    br.appendChild(this._btnIde('×', '#334155', '#e2e8f0', () => { this.rascunhoNovaRegiaoSub = null; this.renderizar(); }));
                    fr.appendChild(sRTp.wrap); fr.appendChild(iRNm.wrap); fr.appendChild(iRSel.wrap); fr.appendChild(br);
                    corpoExtra.appendChild(fr);
                }

                const card = this.motorVisual.criarCardSubtelaVisual({
                    ctx,
                    st,
                    nivel,
                    mapaNomes: mapaNomesSt,
                    cmds: todosCmds,
                    objs: objsCtx,
                    ampliado,
                    acoesExtra: acoesCard,
                    metaRotasExtra: boxRotasSt,
                    corpoExtra: temExtra ? corpoExtra : null,
                    clickNavega: false
                });
                col.corpo.appendChild(card);
            });
            return area;
        }

        _wsEventos(area, ctx) {
            const evs = this.obterEventosContexto(ctx);
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const objsCtx = this.obterObjetosContexto(ctx);
            const cmdsCtx = this.obterComandosContexto(ctx);
            const mapaSubs = new Map(subtelas.map((s) => [s.id, s]));

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' });
            topo.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12.5px' }, '🔔 Eventos de Janelas & Objetos (' + evs.length + ')'));

            const dir = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' });
            const inp = dom('input', { padding: '4px 8px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11.5px', minWidth: '200px' });
            inp.placeholder = 'Filtrar evento, janela, objeto...';
            inp.value = this.buscaLista;
            inp.dataset.ideFocusId = 'busca-lista-eventos';
            inp.addEventListener('input', () => { this.buscaLista = inp.value; this.renderizar(); });
            dir.appendChild(inp);
            dir.appendChild(this._btnIde('+ Novo Evento', '#059669', '#ffffff', () => {
                const st0 = subtelas[0] ? subtelas[0].id : '';
                this.rascunhoEvento = {
                    _origId: '',
                    id: 'Evt_' + (st0 ? this._removerPrefixoPadrao(this._obterNomeJanelaSubtela(ctx, st0) || st0) + '_' : '') + 'Abertura',
                    nome: '',
                    alvoTipo: st0 ? 'janela' : 'contexto',
                    subtelaId: st0,
                    objetoId: '',
                    tipoEvento: 'abertura',
                    eventoPaiId: '',
                    modoExecucao: 'sequencial',
                    comandos: [],
                    ativo: true
                };
                this.renderizar();
            }));
            topo.appendChild(dir);
            area.appendChild(topo);

            area.appendChild(dom('div', { fontSize: '11px', color: '#94a3b8', marginBottom: '8px', padding: '6px 9px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px' },
                'Eventos são associados manualmente a Janelas (ex.: Abertura, Pré-fechamento, Fechamento, Refresh, Navegação, Mudança de Conteúdo) ou a Objetos (ex.: Criação, Clique, Remoção, Mudança) e disparam 1 ou mais Comandos (sequenciais por padrão ou paralelos). Podem também ser aninhados sob outro Evento ou chamados por código via CALL_EVENT NomeDoEvento.'
            ));

            if (this.rascunhoEvento) {
                const r = this.rascunhoEvento;
                const boxEd = dom('div', { padding: '10px', marginBottom: '10px', background: '#0f172a', border: '1px solid #10b981', borderRadius: '7px', display: 'flex', flexDirection: 'column', gap: '8px' });
                boxEd.appendChild(dom('strong', { color: '#6ee7b7', fontSize: '12px' }, r._origId ? ('✎ Editar Evento: ' + r._origId) : '✨ Novo Evento'));

                const g1 = dom('div', { display: 'grid', gridTemplateColumns: 'minmax(160px, 1.2fr) minmax(140px, 1fr) minmax(160px, 1.2fr) minmax(180px, 1.3fr)', gap: '6px', alignItems: 'end' });
                const iUid = this._inputIde('UID do Evento (Evt_...)', r.nome || r.id || '');
                iUid.input.addEventListener('input', () => { r.nome = iUid.input.value; r.id = iUid.input.value; });

                const sAlvoTipo = this._selectIde('Categoria do Alvo', [
                    { valor: 'janela', rotulo: '📍 Janela / Tela (Win_...)' },
                    { valor: 'objeto', rotulo: '🧩 Objeto (Win.Obj_...)' },
                    { valor: 'contexto', rotulo: '🏛️ Contexto (Principal)' }
                ], r.alvoTipo || 'janela');

                const sTipoEv = this._selectIde('Tipo de Evento / Observer',
                    ((r.alvoTipo || 'janela') === 'objeto' ? CATALOGO_EVENTOS_OBJETO : CATALOGO_EVENTOS_JANELA).map((ce) => ({ valor: ce.id, rotulo: ce.rotulo })),
                    r.tipoEvento || ((r.alvoTipo || 'janela') === 'objeto' ? 'criacao' : 'abertura'));

                const opsAlvo = (r.alvoTipo === 'objeto')
                    ? Object.keys(objsCtx).sort().map((idO) => ({ valor: idO, rotulo: this._obterCaminhoQualificadoObjeto(ctx, Object.assign({ id: idO }, objsCtx[idO])) }))
                    : (r.alvoTipo === 'janela'
                        ? subtelas.map((s) => ({ valor: s.id, rotulo: (s.tipoContainer === 'iframe' ? '🪟 ' : '📍 ') + (s.nome || s.id) }))
                        : [{ valor: '__contexto__', rotulo: '🏛️ Contexto (Janela Principal)' }]);
                const valAlvoAt = r.alvoTipo === 'objeto' ? (r.objetoId || '') : (r.alvoTipo === 'janela' ? (r.subtelaId || '') : '__contexto__');
                const sAlvo = this._selectIde(r.alvoTipo === 'objeto' ? 'Objeto Alvo (Janela.Objeto)' : 'Janela / Tela Alvo',
                    opsAlvo.length > 0 ? opsAlvo : [{ valor: '', rotulo: '-- Nenhum cadastrado --' }],
                    valAlvoAt);

                sAlvoTipo.select.addEventListener('change', () => {
                    r.alvoTipo = sAlvoTipo.select.value;
                    if (r.alvoTipo === 'objeto') {
                        const firstO = Object.keys(objsCtx).sort()[0] || '';
                        r.objetoId = r.objetoId || firstO;
                        if (firstO && objsCtx[r.objetoId]) r.subtelaId = objsCtx[r.objetoId].subtelaId || '';
                        if (!CATALOGO_EVENTOS_OBJETO.some((x) => x.id === r.tipoEvento)) r.tipoEvento = 'criacao';
                    } else if (r.alvoTipo === 'janela') {
                        r.subtelaId = r.subtelaId || (subtelas[0] ? subtelas[0].id : '');
                        r.objetoId = '';
                        if (!CATALOGO_EVENTOS_JANELA.some((x) => x.id === r.tipoEvento)) r.tipoEvento = 'abertura';
                    } else {
                        r.subtelaId = '';
                        r.objetoId = '';
                        if (!CATALOGO_EVENTOS_JANELA.some((x) => x.id === r.tipoEvento)) r.tipoEvento = 'abertura';
                    }
                    this.renderizar();
                });
                sAlvo.select.addEventListener('change', () => {
                    if (r.alvoTipo === 'objeto') {
                        r.objetoId = sAlvo.select.value;
                        if (objsCtx[r.objetoId]) r.subtelaId = objsCtx[r.objetoId].subtelaId || '';
                    } else if (r.alvoTipo === 'janela') {
                        r.subtelaId = sAlvo.select.value;
                    }
                });
                sTipoEv.select.addEventListener('change', () => { r.tipoEvento = sTipoEv.select.value; });

                g1.appendChild(iUid.wrap);
                g1.appendChild(sAlvoTipo.wrap);
                g1.appendChild(sAlvo.wrap);
                g1.appendChild(sTipoEv.wrap);
                boxEd.appendChild(g1);

                const g2 = dom('div', { display: 'grid', gridTemplateColumns: '1.1fr 0.9fr 0.9fr', gap: '6px', alignItems: 'end' });
                const opsPaisEv = [{ valor: '', rotulo: '-- Nenhum (Evento Raiz do Contexto) --' }].concat(
                    evs.filter((e) => e && e.id && e.id !== r._origId).map((e) => ({ valor: e.id, rotulo: (e.nome || e.id) + ' [' + (e.tipoEvento || '') + ']' }))
                );
                const sPaiEv = this._selectIde('Evento Pai (opcional - ex.: Objeto dentro de Abertura da Janela)', opsPaisEv, r.eventoPaiId || '');
                sPaiEv.select.addEventListener('change', () => { r.eventoPaiId = sPaiEv.select.value; });

                const sModo = this._selectIde('Modo de Execução dos Comandos', [
                    { valor: 'sequencial', rotulo: '➡ Sequencial (Padrão)' },
                    { valor: 'paralelo', rotulo: '⇉ Paralelo (Simultâneo)' }
                ], r.modoExecucao || 'sequencial');
                sModo.select.addEventListener('change', () => { r.modoExecucao = sModo.select.value; });

                const iDedupEv = this._inputIde('🔁 Executar 1x por Chave (opcional)', r.executarUmaVezPor || '');
                iDedupEv.input.placeholder = 'Ex: ${_Processo_Agora_Tarefa}';
                iDedupEv.input.addEventListener('input', () => { r.executarUmaVezPor = iDedupEv.input.value.trim(); });

                g2.appendChild(sPaiEv.wrap);
                g2.appendChild(sModo.wrap);
                g2.appendChild(iDedupEv.wrap);
                boxEd.appendChild(g2);

                // Comandos associados (1 ou mais)
                const boxCmdsAssoc = dom('div', { padding: '7px', background: '#020617', border: '1px solid #334155', borderRadius: '5px', display: 'flex', flexDirection: 'column', gap: '5px' });
                boxCmdsAssoc.appendChild(dom('span', { fontSize: '10.5px', fontWeight: '700', color: '#c084fc' }, '⚡ Comandos (Funções/Procedimentos) executados por este Evento:'));
                const listaCmdsEd = Array.isArray(r.comandos) ? r.comandos : [];
                const linhaChipsCmd = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
                if (listaCmdsEd.length === 0) {
                    linhaChipsCmd.appendChild(dom('span', { fontSize: '10.5px', color: '#64748b', fontStyle: 'italic' }, 'Nenhum comando associado ainda. Selecione abaixo para adicionar.'));
                } else {
                    listaCmdsEd.forEach((cid, idxC) => {
                        const chipC = dom('span', { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 6px', borderRadius: '4px', background: '#1e1b4b', border: '1px solid #6366f1', color: '#e0e7ff', fontFamily: 'Consolas, monospace', fontSize: '10.5px' });
                        chipC.appendChild(dom('span', null, (idxC + 1) + '. ' + cid));
                        if (idxC > 0) {
                            chipC.appendChild(this._microBtn('↑', 'Mover comando para cima', false, () => {
                                const t = listaCmdsEd[idxC - 1]; listaCmdsEd[idxC - 1] = listaCmdsEd[idxC]; listaCmdsEd[idxC] = t;
                                r.comandos = listaCmdsEd; this.renderizar();
                            }, '#93c5fd'));
                        }
                        chipC.appendChild(this._microBtn('×', 'Remover comando deste evento', false, () => {
                            r.comandos = listaCmdsEd.filter((_, i) => i !== idxC);
                            this.renderizar();
                        }, '#fca5a5'));
                        linhaChipsCmd.appendChild(chipC);
                    });
                }
                boxCmdsAssoc.appendChild(linhaChipsCmd);

                const linAddCmd = dom('div', { display: 'flex', gap: '6px', alignItems: 'center' });
                const opsCmd = [{ valor: '', rotulo: '+ Selecionar Comando (Função / Procedimento)...' }].concat(
                    cmdsCtx.map((c) => ({ valor: c.nomePad || c.nome || c.id, rotulo: (c.nomePad || c.nome || c.id) + ' (' + c.id + ')' }))
                );
                const sAddCmd = this._selectIde('', opsCmd, '');
                sAddCmd.wrap.style.flex = '1';
                sAddCmd.select.addEventListener('change', () => {
                    const valC = sAddCmd.select.value;
                    if (!valC) return;
                    if (!Array.isArray(r.comandos)) r.comandos = [];
                    r.comandos.push(valC);
                    sAddCmd.select.value = '';
                    this.renderizar();
                });
                linAddCmd.appendChild(sAddCmd.wrap);
                boxCmdsAssoc.appendChild(linAddCmd);
                boxEd.appendChild(boxCmdsAssoc);

                const acEd = dom('div', { display: 'flex', justifyContent: 'flex-end', gap: '6px' });
                acEd.appendChild(this._btnIde('Salvar Evento', '#059669', '#ffffff', async () => {
                    const uidEv = this._aplicarPrefixoUid(iUid.input.value || ('Evt_' + (r.tipoEvento || 'Evento')), 'Evt_');
                    if (!uidEv) {
                        this.avisoTexto = 'Informe um UID válido para o Evento.'; this.avisoTipo = 'erro'; this.renderizar(); return;
                    }
                    const novoEv = {
                        id: uidEv,
                        nome: uidEv,
                        alvoTipo: sAlvoTipo.select.value || 'janela',
                        subtelaId: sAlvoTipo.select.value === 'janela' ? (sAlvo.select.value || '') : (r.alvoTipo === 'objeto' && objsCtx[sAlvo.select.value] ? (objsCtx[sAlvo.select.value].subtelaId || '') : ''),
                        objetoId: sAlvoTipo.select.value === 'objeto' ? (sAlvo.select.value || '') : '',
                        tipoEvento: sTipoEv.select.value,
                        eventoPaiId: sPaiEv.select.value || undefined,
                        modoExecucao: sModo.select.value || 'sequencial',
                        executarUmaVezPor: iDedupEv.input.value.trim() || undefined,
                        comandos: Array.isArray(r.comandos) ? r.comandos.slice() : [],
                        ativo: r.ativo !== false
                    };
                    if (!novoEv.eventoPaiId) delete novoEv.eventoPaiId;
                    if (!novoEv.executarUmaVezPor) delete novoEv.executarUmaVezPor;
                    if (!novoEv.subtelaId) delete novoEv.subtelaId;
                    if (!novoEv.objetoId) delete novoEv.objetoId;
                    const listaNov = clonar(evs);
                    const ixEx = r._origId ? listaNov.findIndex((e) => e && e.id === r._origId) : -1;
                    if (ixEx >= 0) {
                        listaNov[ixEx] = novoEv;
                        if (r._origId !== uidEv) {
                            listaNov.forEach((e) => { if (e && e.eventoPaiId === r._origId) e.eventoPaiId = uidEv; });
                        }
                    } else {
                        if (listaNov.some((e) => e && e.id === uidEv)) {
                            this.avisoTexto = 'Evento "' + uidEv + '" já existe neste contexto!'; this.avisoTipo = 'erro'; this.renderizar(); return;
                        }
                        listaNov.push(novoEv);
                    }
                    this.rascunhoEvento = null;
                    await this._salvarEventosContexto(ctx, listaNov, 'Evento "' + uidEv + '" salvo!');
                }));
                acEd.appendChild(this._btnIde('Cancelar', '#334155', '#e2e8f0', () => { this.rascunhoEvento = null; this.renderizar(); }));
                boxEd.appendChild(acEd);
                area.appendChild(boxEd);
            }

            const q = this.buscaLista.trim().toLowerCase();
            const evsFiltrados = evs.filter((ev) => {
                if (!ev) return false;
                if (this.visaoAtual.filtroSubtela && this.visaoAtual.filtroSubtela !== 'TODAS') {
                    if (this.visaoAtual.filtroSubtela === '__contexto__') {
                        if (ev.subtelaId) return false;
                    } else if (ev.subtelaId !== this.visaoAtual.filtroSubtela) return false;
                }
                if (!q) return true;
                return String(ev.id || '').toLowerCase().includes(q)
                    || String(ev.tipoEvento || '').toLowerCase().includes(q)
                    || String(ev.objetoId || '').toLowerCase().includes(q)
                    || String(ev.subtelaId || '').toLowerCase().includes(q);
            });

            if (evsFiltrados.length === 0) {
                area.appendChild(dom('div', { padding: '14px', background: '#0f172a', border: '1px dashed #334155', borderRadius: '6px', color: '#94a3b8', textAlign: 'center', fontSize: '11.5px' },
                    'Nenhum Evento cadastrado para este filtro. Clique em "+ Novo Evento" para associar observers de Janela ou Objeto a Comandos.'
                ));
            } else {
                const idsSetEv = new Set(evsFiltrados.map((e) => e.id));
                const ordenadosEv = [];
                const visEv = new Set();
                const percorrerEv = (paiId, nivel) => {
                    evsFiltrados.forEach((ev) => {
                        const pEf = (ev.eventoPaiId && idsSetEv.has(ev.eventoPaiId) && ev.eventoPaiId !== ev.id) ? ev.eventoPaiId : '';
                        if (pEf === paiId && !visEv.has(ev.id)) {
                            visEv.add(ev.id);
                            ordenadosEv.push({ ev, nivel });
                            percorrerEv(ev.id, nivel + 1);
                        }
                    });
                };
                percorrerEv('', 0);
                evsFiltrados.forEach((ev) => { if (!visEv.has(ev.id)) ordenadosEv.push({ ev, nivel: 0 }); });

                const listaEl = dom('div', { display: 'flex', flexDirection: 'column', gap: '6px' });
                ordenadosEv.forEach(({ ev, nivel }) => {
                    const metaCat = (ev.alvoTipo === 'objeto' ? CATALOGO_EVENTOS_OBJETO : CATALOGO_EVENTOS_JANELA).find((x) => x.id === ev.tipoEvento);
                    const alvoRot = ev.alvoTipo === 'objeto'
                        ? ('🧩 ' + (ev.objetoId && objsCtx[ev.objetoId] ? this._obterCaminhoQualificadoObjeto(ctx, Object.assign({ id: ev.objetoId }, objsCtx[ev.objetoId])) : (ev.objetoId || 'Obj')))
                        : (ev.alvoTipo === 'janela'
                            ? ('📍 ' + ((ev.subtelaId && mapaSubs.get(ev.subtelaId) ? (mapaSubs.get(ev.subtelaId).nome || ev.subtelaId) : ev.subtelaId) || 'Janela'))
                            : '🏛️ Contexto (Principal)');
                    const card = dom('div', {
                        marginLeft: (nivel * 18) + 'px',
                        padding: '8px 10px',
                        background: '#0f172a',
                        border: '1px solid #1e293b',
                        borderLeft: '3px solid ' + (ev.ativo !== false ? '#10b981' : '#64748b'),
                        borderRadius: '6px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '5px',
                        opacity: ev.ativo === false ? '0.62' : '1'
                    });
                    const linTop = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
                    const esqL = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
                    esqL.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12px' }, (nivel > 0 ? '↳ ' : '') + (ev.nome || ev.id)));
                    esqL.appendChild(this._pill(alvoRot, '#020617', '#7dd3fc'));
                    esqL.appendChild(this._pill(metaCat ? metaCat.rotulo : ev.tipoEvento, '#020617', '#fde68a'));
                    esqL.appendChild(this._pill(ev.modoExecucao === 'paralelo' ? '⇉ paralelo' : '➡ sequencial', '#020617', ev.modoExecucao === 'paralelo' ? '#f59e0b' : '#34d399'));
                    if (ev.executarUmaVezPor) esqL.appendChild(this._pill('🔁 1x: ' + ev.executarUmaVezPor, '#020617', '#38bdf8'));
                    if (metaCat && metaCat.observer) esqL.appendChild(dom('span', { fontSize: '9.5px', color: '#64748b', fontFamily: 'Consolas, monospace' }, metaCat.observer));
                    linTop.appendChild(esqL);

                    const dirL = dom('div', { display: 'flex', alignItems: 'center', gap: '4px' });
                    dirL.appendChild(this._microBtn('+ Sub-evento', 'Criar sub-evento de objeto disparado após este evento', false, () => {
                        const firstO = Object.keys(objsCtx).sort().find((k) => !ev.subtelaId || (objsCtx[k] && objsCtx[k].subtelaId === ev.subtelaId)) || Object.keys(objsCtx).sort()[0] || '';
                        this.rascunhoEvento = {
                            _origId: '',
                            id: 'Evt_' + this._removerPrefixoPadrao(firstO || 'Filho') + '_Criacao',
                            nome: '',
                            alvoTipo: 'objeto',
                            subtelaId: ev.subtelaId || '',
                            objetoId: firstO,
                            tipoEvento: 'criacao',
                            eventoPaiId: ev.id,
                            modoExecucao: 'sequencial',
                            comandos: [],
                            ativo: true
                        };
                        this.renderizar();
                    }, '#6ee7b7'));
                    dirL.appendChild(this._microBtn(ev.ativo !== false ? 'ON' : 'OFF', 'Ativar ou desativar evento', false, async () => {
                        const listaNov = clonar(evs);
                        const ix = listaNov.findIndex((x) => x && x.id === ev.id);
                        if (ix >= 0) {
                            listaNov[ix].ativo = ev.ativo === false;
                            await this._salvarEventosContexto(ctx, listaNov, 'Evento "' + ev.id + '" ' + (listaNov[ix].ativo ? 'ativado' : 'desativado') + '.');
                        }
                    }, ev.ativo !== false ? '#34d399' : '#94a3b8'));
                    dirL.appendChild(this._microBtn('✎', 'Editar evento', false, () => {
                        this.rascunhoEvento = Object.assign(clonar(ev), { _origId: ev.id });
                        this.renderizar();
                    }, '#38bdf8'));
                    dirL.appendChild(this._microBtn('×', 'Excluir evento', false, async () => {
                        const listaNov = clonar(evs).filter((x) => x && x.id !== ev.id);
                        await this._salvarEventosContexto(ctx, listaNov, 'Evento "' + ev.id + '" excluído.');
                    }, '#fca5a5'));
                    linTop.appendChild(dirL);
                    card.appendChild(linTop);

                    const linCmds = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
                    linCmds.appendChild(dom('span', { fontSize: '10px', color: '#94a3b8' }, 'Comandos:'));
                    const arrCmds = Array.isArray(ev.comandos) ? ev.comandos : [];
                    if (arrCmds.length === 0) {
                        linCmds.appendChild(dom('span', { fontSize: '10px', color: '#64748b', fontStyle: 'italic' }, '(nenhum comando associado)'));
                    } else {
                        arrCmds.forEach((cid, iC) => {
                            const cObj = cmdsCtx.find((c) => c && (c.id === cid || c.nomePad === cid || c.nome === cid));
                            const chip = dom('span', { padding: '1px 6px', borderRadius: '4px', background: '#1e1b4b', border: '1px solid #4338ca', color: '#c7d2fe', fontSize: '10px', fontFamily: 'Consolas, monospace', cursor: cObj ? 'pointer' : 'default' }, (iC + 1) + '. ' + cid);
                            if (cObj) {
                                chip.title = 'Clique para abrir/editar o comando ' + cid;
                                chip.addEventListener('click', () => this.abrirItemEmAba('editor_comando', cObj.id, cObj.nomePad || cObj.nome || cObj.id));
                            }
                            linCmds.appendChild(chip);
                        });
                    }
                    card.appendChild(linCmds);
                    listaEl.appendChild(card);
                });
                area.appendChild(listaEl);
            }
            return area;
        }

        _wsListaComandos(area, ctx, apenasEventos) {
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

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' });
            topo.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12.5px' },
                (apenasEventos ? '⚡ Eventos Reativos da Página' : '📜 Comandos, Eventos & Subfluxos') + ' (' + todos.length + ')'));

            const inp = dom('input', { padding: '4px 8px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11.5px', minWidth: '220px' });
            inp.placeholder = 'Filtrar comando ou subfluxo...';
            inp.value = this.buscaLista;
            inp.dataset.ideFocusId = 'busca-lista-cmd';
            inp.addEventListener('input', () => { this.buscaLista = inp.value; this.renderizar(); });

            const dir = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' });
            dir.appendChild(inp);
            dir.appendChild(this._btnIde('⊞ Expandir Subs', '#1e293b', '#cbd5e1', () => { todos.forEach((c) => { this.rotinasExpandidas[c.id] = true; }); this.renderizar(); }));
            dir.appendChild(this._btnIde('⊟ Condensar', '#1e293b', '#cbd5e1', () => { todos.forEach((c) => { this.rotinasExpandidas[c.id] = false; }); this.renderizar(); }));
            dir.appendChild(this._btnIde('+ Novo', '#2563eb', '#ffffff', () => this._iniciarNovoComando(ctx, apenasEventos ? 'ao_selecionar_processo' : 'manual')));
            topo.appendChild(dir);
            area.appendChild(topo);

            const q = this.buscaLista.trim().toLowerCase();
            const filtrados = todos.filter((c) => !q ||
                String(c.id || '').toLowerCase().includes(q) ||
                String(c.nome || '').toLowerCase().includes(q) ||
                String(c.nomePad || '').toLowerCase().includes(q));

            const todasCtx = this.obterComandosContexto(ctx);
            const mapaCmdPorChave = new Map();
            todasCtx.forEach((x) => {
                if (x.id) mapaCmdPorChave.set(String(x.id).toLowerCase(), x);
                if (x.nomePad) mapaCmdPorChave.set(String(x.nomePad).toLowerCase(), x);
                if (x.nome) mapaCmdPorChave.set(String(x.nome).toLowerCase(), x);
            });
            const padraoExpandido = filtrados.length <= 10;

            const primarias = filtrados.filter((c) => !this._ehRotinaInterna(c));
            const internas = filtrados.filter((c) => this._ehRotinaInterna(c));

            const renderizarArvoreSubENos = (c, nivel, visitados) => {
                const caixa = dom('div', { marginLeft: (18 + nivel * 14) + 'px', marginBottom: '5px', padding: '6px 8px', background: '#0b1120', borderLeft: '2px solid #475569', borderRadius: '0 4px 4px 0', display: 'flex', flexDirection: 'column', gap: '4px' });
                const chamados = Array.from(this._extrairSubfluxosChamadosPassos(c.passos));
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

                if (chamados.length > 0) {
                    caixa.appendChild(dom('div', { fontSize: '10px', color: '#a78bfa', fontWeight: '700', marginTop: '2px' }, '↳ Sub-rotinas chamadas (' + chamados.length + '):'));
                    chamados.forEach((subNome) => {
                        const subCmd = mapaCmdPorChave.get(String(subNome || '').toLowerCase());
                        if (!subCmd) {
                            caixa.appendChild(dom('div', { fontSize: '10.5px', color: '#64748b', fontFamily: 'Consolas, monospace', paddingLeft: '6px' }, '• ' + subNome + ' (nativa/externa)'));
                            return;
                        }
                        const chaveSubExp = c.id + '::' + subCmd.id;
                        const subChamados = Array.from(this._extrairSubfluxosChamadosPassos(subCmd.passos));
                        const subAberto = Boolean(this.rotinasExpandidas[chaveSubExp]);
                        const subRow = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', padding: '3px 7px', background: '#111827', border: '1px solid #1e293b', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' });
                        subRow.addEventListener('click', (ev) => { ev.stopPropagation(); this.abrirItemEmAba('editor_comando', subCmd.id, subCmd.nome || subCmd.id); });
                        const esqS = dom('div', { display: 'flex', alignItems: 'center', gap: '5px', minWidth: '0' });
                        if (subChamados.length > 0 || (subCmd.passos && subCmd.passos.length > 0)) {
                            const bS = this._microBtn(subAberto ? '▾' : '▸', 'Expandir nós/subs de ' + subCmd.id, false, (ev) => {
                                ev.stopPropagation();
                                this.rotinasExpandidas[chaveSubExp] = !subAberto;
                                this.renderizar();
                            }, '#a78bfa');
                            esqS.appendChild(bS);
                        }
                        esqS.appendChild(this._microBtn(subCmd.ativo !== false ? '●' : '○', 'Ativar/Desativar', false, async (ev) => { ev.stopPropagation(); await this.alternarAtivoComandoRapido(ctx, subCmd); }, subCmd.ativo !== false ? '#34d399' : '#64748b'));
                        esqS.appendChild(dom('span', { color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, subCmd.nome || subCmd.id));
                        if (subChamados.length > 0) esqS.appendChild(dom('span', { color: '#a78bfa', fontSize: '10px' }, '↳ ' + subChamados.length));
                        subRow.appendChild(esqS);
                        const dirS = dom('div', { display: 'flex', alignItems: 'center', gap: '6px' });
                        dirS.appendChild(dom('span', { color: '#94a3b8', fontFamily: 'Consolas, monospace', fontSize: '10px' }, this.contarPassosTotais(subCmd.passos) + ' nós'));
                        dirS.appendChild(this._microBtn('Editar ➔', 'Abrir no Studio', false, (ev) => { ev.stopPropagation(); this.abrirItemEmAba('editor_comando', subCmd.id, subCmd.nome || subCmd.id); }, '#60a5fa'));
                        subRow.appendChild(dirS);
                        caixa.appendChild(subRow);
                        if (subAberto && !visitados.has(subCmd.id) && nivel < 3) {
                            const proxVis = new Set(visitados); proxVis.add(subCmd.id);
                            caixa.appendChild(renderizarArvoreSubENos(subCmd, nivel + 1, proxVis));
                        }
                    });
                }
                return caixa;
            };

            const renderizarBlocoRotinas = (tituloSecao, corSecao, itens) => {
                if (itens.length === 0) return;
                area.appendChild(dom('div', { marginTop: '8px', marginBottom: '4px', fontSize: '11px', fontWeight: '700', color: corSecao, letterSpacing: '0.2px' }, tituloSecao + ' (' + itens.length + ')'));
                const lista = dom('div', { display: 'flex', flexDirection: 'column', gap: '3px', marginBottom: '6px' });
                itens.forEach((c) => {
                    const qtdLinhas = this.contarPassosTotais(c.passos);
                    const ehInt = this._ehRotinaInterna(c);
                    const chamados = Array.from(this._extrairSubfluxosChamadosPassos(c.passos));
                    const podeExpandir = chamados.length > 0 || (Array.isArray(c.passos) && c.passos.length > 0);
                    const expVal = this.rotinasExpandidas[c.id];
                    const estaExpandido = expVal !== undefined ? Boolean(expVal) : (padraoExpandido && !ehInt && chamados.length > 0);

                    const row = dom('div', {
                        display: 'grid',
                        gridTemplateColumns: '24px 24px minmax(180px, 1.6fr) 115px 115px 56px 96px auto',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '4px 8px',
                        background: ehInt ? '#172033' : '#1e293b',
                        border: '1px solid ' + (ehInt ? '#334155' : '#475569'),
                        borderLeft: '3px solid ' + (ehInt ? '#64748b' : '#34d399'),
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '11.5px'
                    });
                    row.addEventListener('click', () => this.abrirItemEmAba('editor_comando', c.id, c.nome || c.id));

                    const btnExp = this._microBtn(podeExpandir ? (estaExpandido ? '▾' : '▸') : '·', 'Expandir/Condensar sub-rotinas e nós', !podeExpandir, (ev) => {
                        ev.stopPropagation();
                        this.rotinasExpandidas[c.id] = !estaExpandido;
                        this.renderizar();
                    }, '#a78bfa');

                    const btnDot = this._microBtn(c.ativo !== false ? '●' : '○', 'Alternar Ativo/Inativo', false, async (ev) => {
                        ev.stopPropagation();
                        await this.alternarAtivoComandoRapido(ctx, c);
                    }, c.ativo !== false ? '#34d399' : '#64748b');

                    const colNome = dom('div', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
                    colNome.appendChild(dom('strong', { color: ehInt ? '#cbd5e1' : '#f8fafc' }, c.nome || c.id));
                    if (c._editado) colNome.appendChild(dom('span', { color: '#fbbf24', marginLeft: '5px', fontSize: '10px' }, '[EDITADO]'));
                    if (chamados.length > 0) colNome.appendChild(dom('span', { color: '#a78bfa', marginLeft: '6px', fontSize: '10px' }, '↳ ' + chamados.length + ' sub'));

                    const btnTipo = this._microBtn(ehInt ? '🔧 Interna ⇄' : '⚡ Primária ⇄', 'Alternar entre Rotina Primária e Rotina Interna/Acessória', false, async (ev) => {
                        ev.stopPropagation();
                        await this._alternarTipoRotina(ctx, c);
                    }, ehInt ? '#94a3b8' : '#34d399');

                    row.appendChild(btnExp);
                    row.appendChild(btnDot);
                    row.appendChild(colNome);
                    row.appendChild(dom('span', { color: '#94a3b8', fontFamily: 'Consolas, monospace', fontSize: '10.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, c.subtelaId || 'geral'));
                    row.appendChild(dom('span', { color: '#38bdf8', fontFamily: 'Consolas, monospace', fontSize: '10.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, c.gatilho || 'manual'));
                    row.appendChild(dom('span', { color: '#cbd5e1', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, qtdLinhas + ' nós'));
                    row.appendChild(btnTipo);
                    row.appendChild(this._microBtn('✎', 'Abrir editor avançado do fluxo', false, (ev) => {
                        ev.stopPropagation();
                        this.abrirItemEmAba('editor_comando', c.id, c.nome || c.id);
                    }, '#38bdf8'));
                    lista.appendChild(row);

                    if (estaExpandido && podeExpandir) {
                        lista.appendChild(renderizarArvoreSubENos(c, 0, new Set([c.id])));
                    }
                });
                area.appendChild(lista);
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
            topoEsqObj.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12.5px' }, '🧩 Objetos da Página no Contexto (' + Object.keys(objs).length + ')'));
            topoEsqObj.appendChild(this._criarBadgeOnlineOffline(!(this.guiaAbertaPorCtx && this.guiaAbertaPorCtx[ctx.id] === false), "", "", ctx));
            topo.appendChild(topoEsqObj);

            const inp = dom('input', { padding: '4px 8px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11.5px', minWidth: '220px' });
            inp.placeholder = 'Filtrar por ID, classe CSS ou XPath...';
            inp.value = this.buscaLista;
            inp.dataset.ideFocusId = 'busca-lista-obj';
            inp.addEventListener('input', () => { this.buscaLista = inp.value; this.renderizar(); });

            const dir = dom('div', { display: 'flex', gap: '6px' });
            dir.appendChild(inp);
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

            const lista = dom('div', { display: 'flex', flexDirection: 'column', gap: '3px' });
            ids.forEach((id) => {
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

                const row = dom('div', {
                    display: 'grid',
                    gridTemplateColumns: '145px 140px 64px minmax(170px, 1.4fr) 54px minmax(100px, 0.8fr) auto auto',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '4px',
                    opacity: estaDesabObj ? '0.52' : '1',
                    fontFamily: 'Consolas, monospace',
                    fontSize: '11px'
                });

                const selSub = document.createElement('select');
                Object.assign(selSub.style, {
                    padding: '2.5px 4px', borderRadius: '4px', background: '#020617',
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
                    await salvarInlineObj(id, o, sels, { subtelaId: selSub.value }, 'Janela do objeto "' + id + '" atualizada.');
                });

                const lblUid = dom('strong', {
                    color: estaDesabObj ? '#94a3b8' : (objOk === true ? '#6ee7b7' : (objOk === false ? '#fca5a5' : (o._editado ? '#fbbf24' : '#38bdf8'))),
                    textDecoration: estaDesabObj ? 'line-through' : 'none',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer'
                }, id);
                lblUid.title = objOk === true ? ('Encontrado na guia (' + (histObj.qtd || 1) + 'x) - clique para abrir editor avançado') : (objOk === false ? 'Não encontrado na guia - clique para abrir editor avançado' : 'Clique para abrir editor avançado');
                lblUid.addEventListener('click', () => this.abrirItemEmAba('editor_objeto', id, id));

                const selTp = document.createElement('select');
                Object.assign(selTp.style, { padding: '2.5px 3px', borderRadius: '4px', background: '#020617', color: '#f8fafc', border: '1px solid #334155', fontSize: '10.5px', fontFamily: 'Consolas, monospace' });
                ['CSS', 'XPATH', 'TEXTO'].forEach((t) => { const elO = dom('option', null, t); elO.value = t; if (t === String(sel0.tipo || 'CSS').toUpperCase()) elO.selected = true; selTp.appendChild(elO); });
                selTp.addEventListener('change', async (ev) => {
                    ev.stopPropagation();
                    const novaLista = sels.length > 0 ? sels.map((s, idx) => idx === 0 ? Object.assign({}, s, { tipo: selTp.value }) : s) : [{ tipo: selTp.value, expressao: '' }];
                    await salvarInlineObj(id, o, novaLista, { tipo: selTp.value }, 'Tipo do seletor de "' + id + '" atualizado.');
                });

                const inpSel = document.createElement('input');
                inpSel.type = 'text';
                inpSel.value = sel0.expressao || '';
                inpSel.placeholder = 'Seletor CSS / XPath...';
                Object.assign(inpSel.style, {
                    padding: '2.5px 6px', borderRadius: '4px', background: '#020617',
                    color: objOk === true ? '#6ee7b7' : (objOk === false ? '#fca5a5' : '#e2e8f0'),
                    border: '1px solid ' + (objOk === true ? '#10b981' : (objOk === false ? '#ef4444' : '#334155')),
                    fontSize: '11px', fontFamily: 'Consolas, monospace', width: '100%'
                });
                inpSel.title = sels.map((s) => '[' + s.tipo + '] ' + s.expressao).join('\n');
                inpSel.addEventListener('change', async (ev) => {
                    ev.stopPropagation();
                    const novoExp = inpSel.value.trim();
                    const novaLista = sels.length > 0 ? sels.map((s, idx) => idx === 0 ? Object.assign({}, s, { expressao: novoExp }) : s) : [{ tipo: selTp.value, expressao: novoExp }];
                    await salvarInlineObj(id, o, novaLista, { seletor: novoExp }, 'Seletor de "' + id + '" atualizado.');
                });

                const selCard = document.createElement('select');
                Object.assign(selCard.style, { padding: '2.5px 2px', borderRadius: '4px', background: '#020617', color: '#cbd5e1', border: '1px solid #334155', fontSize: '10px', fontFamily: 'Consolas, monospace' });
                [{ v: 'unico', r: '1:1' }, { v: 'multiplo', r: '1:N' }].forEach((cOp) => { const elO = dom('option', null, cOp.r); elO.value = cOp.v; if ((o.cardinalidade || 'unico') === cOp.v) elO.selected = true; selCard.appendChild(elO); });
                selCard.title = 'Cardinalidade (1:1 Único ou 1:N Múltiplo)';
                selCard.addEventListener('change', async (ev) => {
                    ev.stopPropagation();
                    await salvarInlineObj(id, o, sels, { cardinalidade: selCard.value }, 'Cardinalidade de "' + id + '" atualizada.');
                });

                const inpDesc = document.createElement('input');
                inpDesc.type = 'text';
                inpDesc.value = o.descricao || '';
                inpDesc.placeholder = 'Descrição...';
                Object.assign(inpDesc.style, { padding: '2.5px 6px', borderRadius: '4px', background: '#020617', color: '#cbd5e1', border: '1px solid #334155', fontSize: '10.5px', width: '100%' });
                inpDesc.addEventListener('change', async (ev) => {
                    ev.stopPropagation();
                    await salvarInlineObj(id, o, sels, { descricao: inpDesc.value.trim() }, 'Descrição de "' + id + '" atualizada.');
                });

                row.appendChild(selSub);
                row.appendChild(lblUid);
                row.appendChild(selTp);
                row.appendChild(inpSel);
                row.appendChild(selCard);
                row.appendChild(inpDesc);
                row.appendChild(this._microBtn(estaDesabObj ? '🚫' : '✓', estaDesabObj ? 'Desabilitado - clique para reativar objeto' : 'Ativo - clique para desabilitar objeto', false, async (ev) => {
                    ev.stopPropagation();
                    const novoDesab = !estaDesabObj;
                    await salvarInlineObj(id, o, sels, { desabilitado: novoDesab }, 'Objeto "' + id + '" ' + (novoDesab ? 'desabilitado.' : 'reativado.'));
                }, estaDesabObj ? '#f87171' : '#34d399'));
                row.appendChild(this._microBtn('✎', 'Abrir editor avançado do objeto', false, (ev) => {
                    ev.stopPropagation();
                    this.abrirItemEmAba('editor_objeto', id, id);
                }, '#38bdf8'));
                lista.appendChild(row);
            });

            area.appendChild(lista);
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
                    const novoNome = window.prompt('Nome da nova variável escalar de contexto (ex: Var_Resultado):', 'Var_');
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
                const sLocTp = this._selectIde('Tipo', [{ valor: 'string', rotulo: 'string' }, { valor: 'number', rotulo: 'number' }, { valor: 'boolean', rotulo: 'boolean' }], 'string');
                const iLocVl = this._inputIde('Valor Inicial', '');
                const bLoc = dom('div', { display: 'flex', gap: '3px' });
                bLoc.appendChild(this._btnIde('Adicionar', '#4f46e5', '#fff', () => {
                    const nm = iLocNm.input.value.trim().replace(/^this\./, '').replace(/\s+/g, '_');
                    if (!nm) return;
                    if (domBoundSet.has(nm)) { window.alert('⛔ "' + nm + '" já é variável vinculada a objeto DOM (somente leitura).'); return; }
                    const tp = sLocTp.select.value; let vl = iLocVl.input.value;
                    if (tp === 'number') vl = Number(vl) || 0; else if (tp === 'boolean') vl = (vl === 'true' || vl === '1');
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
            ['Obj.exists', '!Obj.exists', 'Obj.hasNumber', 'page.title', 'page.containsText("...")', 'oncePerKey(chave)', 'retry(times=3)', 'with lock(sem)', 'tab.on(tabRef)', 'dispararEvento("Evt_...")'].forEach((tok) => {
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
                { id: 'codigo', rotulo: '👁 Visualizar (.md / .json)' }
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

            // Renderizacao de acordo com o modo escolhido (Visualizador unificado somente leitura .md / .json)
            if (this.modoEditorComando === 'codigo') {
                const fmt = this.formatoVisualizacaoCodigo === 'json' ? 'json' : 'md';
                const parserMd = this._obterParserMd();
                const conteudoCod = fmt === 'json'
                    ? JSON.stringify(cmd.passos || [], null, 2)
                    : (parserMd ? parserMd.serializarPassosParaJg(cmd.passos || [], 0).join('\n') : '');
                const wrapCod = dom('div', { display: 'flex', flexDirection: 'column', gap: '6px' });
                const barCod = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', padding: '5px 8px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px' });
                const esqCod = dom('div', { display: 'flex', gap: '4px', alignItems: 'center' });
                esqCod.appendChild(this._btnIde('📄 Marca (.md)', fmt === 'md' ? '#0284c7' : '#1e293b', '#ffffff', () => { this.formatoVisualizacaoCodigo = 'md'; this.renderizar(); }));
                esqCod.appendChild(this._btnIde('{ } JSON', fmt === 'json' ? '#0284c7' : '#1e293b', '#ffffff', () => { this.formatoVisualizacaoCodigo = 'json'; this.renderizar(); }));
                esqCod.appendChild(dom('span', { color: '#94a3b8', fontSize: '10.5px', marginLeft: '6px' }, '🔒 Somente leitura - edite pelo Código Condensado ou Fluxograma'));
                barCod.appendChild(esqCod);
                barCod.appendChild(this._btnIde('📋 Copiar', '#334155', '#e2e8f0', () => {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        navigator.clipboard.writeText(conteudoCod).then(() => {
                            this.avisoTexto = 'Código copiado para a área de transferência!';
                            this.avisoTipo = 'ok';
                            this.renderizar();
                        }).catch(() => { });
                    }
                }));
                wrapCod.appendChild(barCod);
                const txtView = dom('textarea', {
                    width: '100%', minHeight: '420px', resize: 'vertical', padding: '10px',
                    background: '#020617', color: fmt === 'json' ? '#a7f3d0' : '#fde68a', border: '1px solid #334155',
                    borderRadius: '6px', fontFamily: 'Consolas, "Cascadia Code", monospace', fontSize: '12px', lineHeight: '1.45', boxSizing: 'border-box',
                    cursor: 'default', opacity: '0.96'
                });
                txtView.readOnly = true;
                txtView.value = conteudoCod;
                wrapCod.appendChild(txtView);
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
                            chrome.tabs.sendMessage(a.id, { acao: 'JUSGOV_GRAVADOR_ACOES_INICIAR' }, () => { void chrome.runtime.lastError; });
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
                            contextoId: ctx.id, subtelaId: cmdVivo.subtelaId || 'painel_tarefas',
                            descricao: (ult.texto || ult.tag) + ' (Gravado)',
                            seletor: ult.seletor, tipo: ult.tipoSeletor || 'CSS',
                            seletores: [{ tipo: (ult.tipoSeletor || 'CSS').toLowerCase(), expressao: ult.seletor }]
                        };
                        const passoNovo = { acao: ult.acao, objeto: ult.objetoId };
                        if (ult.acao === 'POPULATE_TEXT') passoNovo.texto = ult.valor || '';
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
                        if (a && a.id) chrome.tabs.sendMessage(a.id, { acao: 'JUSGOV_GRAVADOR_ACOES_PARAR' }, () => { void chrome.runtime.lastError; });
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

            const menu = dom('div', {
                position: 'fixed', zIndex: '2147483647', minWidth: '225px',
                background: '#0f172a', border: '1px solid #38bdf8', borderRadius: '7px',
                padding: '4px', boxShadow: '0 10px 28px rgba(0,0,0,0.65)',
                fontFamily: 'Inter, sans-serif', fontSize: '11.5px', color: '#f8fafc'
            });
            menu.id = 'jusgov-studio-context-menu';
            menu.setAttribute('data-jusgov-ignore', 'true');

            const addItem = (rotulo, cor, acaoFn, sepAntes) => {
                if (sepAntes) menu.appendChild(dom('div', { height: '1px', background: '#1e293b', margin: '3px 2px' }));
                const it = dom('div', { padding: '5px 9px', borderRadius: '4px', cursor: 'pointer', color: cor || '#e2e8f0' }, rotulo);
                it.addEventListener('mouseenter', () => { it.style.background = '#1e293b'; });
                it.addEventListener('mouseleave', () => { it.style.background = 'transparent'; });
                it.addEventListener('click', (ev) => { ev.stopPropagation(); menu.remove(); acaoFn(); });
                menu.appendChild(it);
            };

            addItem(this.caminhoLinhaEditando === chaveCaminho ? '✎ Fechar inspetor desta linha' : '✎ Editar parâmetros (Inspetor)', '#38bdf8', () => {
                this.caminhoLinhaEditando = this.caminhoLinhaEditando === chaveCaminho ? null : chaveCaminho;
                this.renderizar();
            });
            if (tipo === 'CALL_SUBFLOW' && passo.subfluxo && ctx) {
                addItem('↗ Abrir sub-rotina "' + passo.subfluxo + '"', '#818cf8', () => {
                    const achou = this.obterComandosContexto(ctx).find((c) => c.id === passo.subfluxo || c.nomePad === passo.subfluxo || c.nome === passo.subfluxo);
                    if (achou) this.abrirItemEmAba('editor_comando', achou.id, achou.nomePad || achou.id);
                });
            }
            addItem('+ Inserir instrução abaixo', '#a7f3d0', () => {
                this.empilharUndoComando();
                listaPassos.splice(idx + 1, 0, { acao: 'CLICK', objeto: Object.keys(objsCtx || {})[0] || '' });
                const nv = JSON.stringify(caminhoBase.concat([idx + 1]));
                this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
            }, true);
            addItem('+ Inserir decisão IF abaixo', '#d8b4fe', () => {
                this.empilharUndoComando();
                listaPassos.splice(idx + 1, 0, { acao: 'IF_CONDITION', fx: 'this.v_Condicao', condicao: { fx: 'this.v_Condicao' }, entao: [], senao: [] });
                const nv = JSON.stringify(caminhoBase.concat([idx + 1]));
                this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
            });
            if (tipo === 'IF_CONDITION') {
                addItem('↳ + Passo em ENTÃO (Verdadeiro)', '#4ade80', () => {
                    this.empilharUndoComando(); passo.entao = passo.entao || []; passo.entao.push({ acao: 'CLICK', objeto: '' });
                    const nv = JSON.stringify(caminhoAtual.concat(['entao', passo.entao.length - 1]));
                    this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
                });
                addItem('↳ + Passo em SENÃO (Falso)', '#f87171', () => {
                    this.empilharUndoComando(); passo.senao = passo.senao || []; passo.senao.push({ acao: 'WAIT_MS', ms: 300 });
                    const nv = JSON.stringify(caminhoAtual.concat(['senao', passo.senao.length - 1]));
                    this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
                });
            } else if (tipo === 'LOOP_WHILE' || tipo === 'LOOP_FOREACH' || tipo === 'LOOP_RANGE') {
                addItem('↳ + Passo dentro do LOOP', '#fb923c', () => {
                    this.empilharUndoComando(); passo.passos = passo.passos || []; passo.passos.push({ acao: 'WAIT_MS', ms: 300 });
                    const nv = JSON.stringify(caminhoAtual.concat(['passos', passo.passos.length - 1]));
                    this.caminhoLinhaSelecionada = nv; this.caminhoLinhaEditando = nv; this.marcarComandoSujo(); this.renderizar();
                });
            } else if (tipo === 'PARALLEL') {
                addItem('↳ + Novo Ramo Paralelo', '#fcd34d', () => {
                    this.empilharUndoComando(); passo.ramos = passo.ramos || []; passo.ramos.push([{ acao: 'WAIT_MS', ms: 200 }]);
                    this.marcarComandoSujo(); this.renderizar();
                });
            }
            addItem('🔀 Envolver esta linha em IF (...)', '#c084fc', () => {
                this.empilharUndoComando();
                const mov = clonar(passo), o0 = Object.keys(objsCtx || {})[0] || 'meuObjeto';
                listaPassos[idx] = { acao: 'IF_CONDITION', fx: 'web.exists(obj.' + o0 + ')', condicao: { operador: 'existeElemento', objeto: o0 }, entao: [mov], senao: [] };
                this.caminhoLinhaEditando = chaveCaminho; this.marcarComandoSujo(); this.renderizar();
            }, true);
            addItem('⚡ Envolver esta linha em Bloco Paralelo', '#fcd34d', () => {
                this.empilharUndoComando();
                listaPassos[idx] = { acao: 'PARALLEL', modo: 'allSettled', timeoutRamoMs: 20000, ramos: [[clonar(passo)], []] };
                this.marcarComandoSujo(); this.renderizar();
            });
            addItem('🔴 Gravar ações da guia a partir daqui', '#fca5a5', () => {
                const lAlvo = tipo === 'IF_CONDITION' ? (passo.entao = passo.entao || []) : ((tipo === 'LOOP_WHILE' || tipo === 'LOOP_FOREACH') ? (passo.passos = passo.passos || []) : null);
                this._alternarGravadorAcoesStudio(ctx, cmdRaiz, lAlvo);
            });
            addItem(estaOff ? '✓ Reabilitar instrução' : '🚫 Desabilitar instrução (off)', estaOff ? '#34d399' : '#fbbf24', () => {
                this.empilharUndoComando(); passo.desabilitado = !estaOff; delete passo.desativado;
                this.marcarComandoSujo(); this.renderizar();
            }, true);
            addItem('⧉ Duplicar instrução', '#cbd5e1', () => {
                this.empilharUndoComando(); listaPassos.splice(idx + 1, 0, clonar(passo));
                this.marcarComandoSujo(); this.renderizar();
            });
            if (idx > 0) addItem('↑ Mover para cima', '#cbd5e1', () => {
                this.empilharUndoComando(); const t = listaPassos[idx - 1]; listaPassos[idx - 1] = listaPassos[idx]; listaPassos[idx] = t;
                this.caminhoLinhaSelecionada = JSON.stringify(caminhoBase.concat([idx - 1])); this.marcarComandoSujo(); this.renderizar();
            });
            if (idx < listaPassos.length - 1) addItem('↓ Mover para baixo', '#cbd5e1', () => {
                this.empilharUndoComando(); const t = listaPassos[idx + 1]; listaPassos[idx + 1] = listaPassos[idx]; listaPassos[idx] = t;
                this.caminhoLinhaSelecionada = JSON.stringify(caminhoBase.concat([idx + 1])); this.marcarComandoSujo(); this.renderizar();
            });
            addItem('🗑️ Excluir instrução', '#f87171', () => {
                this.empilharUndoComando(); listaPassos.splice(idx, 1);
                this.caminhoLinhaEditando = null; this.caminhoLinhaSelecionada = null; this.marcarComandoSujo(); this.renderizar();
            }, true);

            document.body.appendChild(menu);
            const rect = menu.getBoundingClientRect();
            menu.style.left = Math.max(8, Math.min(clientX, window.innerWidth - rect.width - 10)) + 'px';
            menu.style.top = Math.max(8, Math.min(clientY, window.innerHeight - rect.height - 10)) + 'px';
            const fecharFora = (ev) => { if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener('mousedown', fecharFora, true); } };
            setTimeout(() => document.addEventListener('mousedown', fecharFora, true), 10);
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

            const contadorRef = { num: 0 };
            this._renderizarBlocoLinhas(box, cmd.passos, [], 0, contadorRef, cmd, objsCtx, ctx);
            if (cmd.passos.length === 0) box.appendChild(dom('div', { padding: '12px', color: '#64748b' }, '// Algoritmo vazio - clique em "+ Linha no Fim" ou "🔴 Gravar Ações".'));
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

                const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', minWidth: '0', flex: '1' });
                esq.appendChild(dom('span', { color: '#475569', width: '20px', flexShrink: '0', textAlign: 'right' }, numStr));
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
                } else if ((tipo === 'LOOP_WHILE' || tipo === 'LOOP_FOREACH' || tipo === 'LOOP_RANGE' || tipo === 'REGION' || tipo === 'GROUP') && Array.isArray(passo.passos) && passo.passos.length > 0) {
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
            const linkObj = (idObj) => {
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
                span.appendChild(dom('span', { color: '#a3e635' }, p.variavelDestino || ''));
            } else if (tipo === 'WAIT_ELEMENT' || tipo === 'WAIT_NOT_ELEMENT') {
                span.appendChild(linkObj(p.objeto || '?'));
                span.appendChild(dom('span', { color: '#64748b' }, ' (' + (p.timeoutMs || 10000) + 'ms)'));
            } else if (tipo === 'WAIT_MS') {
                span.appendChild(dom('span', { color: '#cbd5e1' }, (p.ms || 0) + ' ms'));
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
            } else if (tipo === 'IF_CONDITION' || tipo === 'LOOP_WHILE') {
                const c = p.condicao || {};
                const exprFx = String(p.fx || c.fx || '').trim();
                const pre = tipo === 'LOOP_WHILE' ? '[máx ' + (p.maxIteracoes || 10) + 'x] ' : '';
                if (pre) span.appendChild(dom('span', { color: '#fb923c', fontWeight: '600' }, pre));
                if (exprFx) {
                    const partesObj = exprFx.split(/\bobj\.([A-Za-z0-9_]+)\b/g);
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
                span.appendChild(dom('span', { color: '#a3e635' }, (p.variavel || '') + ' = ' + JSON.stringify(p.valor)));
            } else if (tipo === 'CALL_SUBFLOW') {
                const ehExt = p.escopoChamada === 'externa' || (p.contextoAlvo && ctx && p.contextoAlvo !== ctx.id);
                const badgeEsc = ehExt ? ('🌐 ' + (p.contextoAlvo || 'ext') + '::') : '🏠 ';
                const lkSub = dom('span', { color: ehExt ? '#fbbf24' : '#818cf8', fontWeight: '700', textDecoration: 'underline', cursor: 'pointer' }, badgeEsc + (p.subfluxo || '?'));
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
                    span.appendChild(dom('span', { color: '#34d399' }, ' -> ' + (p.variavelRetorno || p.variavelDestino)));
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
                span.appendChild(dom('span', { color: '#38bdf8' }, 'subtela.read("' + (p.subtelaId || '') + '")'));
            } else if (tipo === 'BIND_VAR_DOM') {
                span.appendChild(dom('span', { color: '#22d3ee', fontWeight: '700' }, (p.variavel || '?') + ' <- '));
                span.appendChild(linkObj((p.objeto || '?') + (p.indice ? '[' + p.indice + ']' : '')));
                span.appendChild(dom('span', { color: '#fde68a' }, '.' + (p.propriedade || 'Text') + ' @ ' + (p.eventos || 'auto')));
            } else if (tipo === 'BROWSER_ACTION') {
                span.appendChild(dom('span', { color: '#38bdf8' }, 'browser.' + (p.metodo || 'url') + '(' + (p.alvo || '') + ')' + (p.variavelDestino ? (' -> ' + p.variavelDestino) : '')));
            } else if (tipo === 'MATRIX_OP') {
                span.appendChild(dom('span', { color: '#2dd4bf' }, 'matrix.' + (p.op || 'get') + '(' + (p.nome || '') + (Array.isArray(p.chaves) && p.chaves.length ? (', [' + p.chaves.join('][') + ']') : '') + ')' + (p.variavelDestino ? (' -> ' + p.variavelDestino) : '')));
            } else if (tipo === 'EVAL_EXPRESSION') {
                span.appendChild(dom('span', { color: '#a3e635' }, (p.variavel || '?') + ' = '));
                span.appendChild(dom('span', { color: '#fde68a' }, p.expressao || p.fx || ''));
            } else if (tipo === 'VAR_INC' || tipo === 'VAR_DEC') {
                span.appendChild(dom('span', { color: '#a3e635' }, (p.variavel || '?') + (tipo === 'VAR_INC' ? ' += ' : ' -= ') + (p.valor !== undefined ? p.valor : 1)));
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
            return span;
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

        _renderizarInspetorLinha(passo, objsCtx, ctx) {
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
                Object.keys(objsCtx).sort().map((id) => ({ valor: id, rotulo: id + ' (' + (objsCtx[id].subtelaId || '') + ')' }))
            );

            const subtelaCmdPadrao = (this.cacheRascunhosCmd[this.visaoAtual.itemId] && this.cacheRascunhosCmd[this.visaoAtual.itemId].subtelaId) || 'painel_tarefas';
            const criarBtnCapturaRapida = (rotuloBtn, aoCapturar) => this._btnIde(rotuloBtn || '🎯 Capturar', '#059669', '#ffffff', () => {
                this._capturarObjetoDaGuiaRapido(ctx, subtelaCmdPadrao, (idCap) => mutar(() => aoCapturar(idCap)));
            });

            const ac = String(passo.acao || '').toUpperCase();
            if (['CLICK', 'CLICK_IF_UNCHECKED', 'POPULATE_TEXT', 'GET_ELEMENT_DETAIL', 'WAIT_ELEMENT', 'WAIT_NOT_ELEMENT', 'WEB_READ_ALL', 'WEB_CLICK_MATCHING', 'HOVER_ELEMENT'].includes(ac)) {
                const sObj = this._selectIde('Objeto DOM', opcoesObj, passo.objeto || '');
                sObj.select.addEventListener('change', () => mutar(() => { passo.objeto = sObj.select.value; }));
                const wrapObjCap = dom('div', { display: 'flex', gap: '4px', alignItems: 'end' });
                sObj.wrap.style.flex = '1';
                wrapObjCap.appendChild(sObj.wrap);
                wrapObjCap.appendChild(criarBtnCapturaRapida('🎯', (idCap) => { passo.objeto = idCap; }));
                box.appendChild(wrapObjCap);
            }

            if (ac === 'POPULATE_TEXT') {
                const iTxt = this._inputIde('Texto / ${variavel}', passo.texto || '');
                iTxt.input.addEventListener('change', () => mutar(() => { passo.texto = iTxt.input.value; }));
                box.appendChild(iTxt.wrap);
            } else if (ac === 'GET_ELEMENT_DETAIL') {
                const iAt = this._inputIde('Atributo (Own Text, Value, Title)', passo.atributo || 'Own Text');
                iAt.input.addEventListener('change', () => mutar(() => { passo.atributo = iAt.input.value; }));
                const iVar = this._inputIde('Salvar em Variável', passo.variavelDestino || '');
                iVar.input.addEventListener('change', () => mutar(() => { passo.variavelDestino = iVar.input.value; }));
                box.appendChild(iAt.wrap);
                box.appendChild(iVar.wrap);
            } else if (ac === 'WAIT_MS') {
                const iMs = this._inputIde('Tempo (ms)', String(passo.ms || 350));
                iMs.input.addEventListener('change', () => mutar(() => { passo.ms = Number(iMs.input.value) || 0; }));
                box.appendChild(iMs.wrap);
            } else if (ac === 'WAIT_ELEMENT' || ac === 'WAIT_NOT_ELEMENT') {
                const iTo = this._inputIde('Timeout (ms)', String(passo.timeoutMs || 10000));
                iTo.input.addEventListener('change', () => mutar(() => { passo.timeoutMs = Number(iTo.input.value) || 5000; }));
                box.appendChild(iTo.wrap);
            } else if (ac === 'SET_STATUS') {
                const iSt = this._inputIde('Status Principal (ex: CNJ)', passo.status || '');
                iSt.input.addEventListener('change', () => mutar(() => { if (iSt.input.value) passo.status = iSt.input.value; else delete passo.status; }));
                const iSub = this._inputIde('Substatus (Tarefa/Etapa)', passo.substatus || passo.texto || '');
                iSub.input.addEventListener('change', () => mutar(() => { passo.substatus = iSub.input.value; }));
                const iDet = this._inputIde('Detalhe (Tooltip)', passo.detalhe || '');
                iDet.input.addEventListener('change', () => mutar(() => { passo.detalhe = iDet.input.value; }));
                box.appendChild(iSt.wrap); box.appendChild(iSub.wrap); box.appendChild(iDet.wrap);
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
                const iVn = this._inputIde('Propriedade / Variável', passo.variavel || '');
                iVn.input.addEventListener('change', () => mutar(() => { passo.variavel = iVn.input.value; }));
                const iVv = this._inputIde('Valor', String(passo.valor !== undefined ? passo.valor : ''));
                iVv.input.addEventListener('change', () => mutar(() => {
                    const raw = iVv.input.value;
                    passo.valor = raw === 'true' ? true : (raw === 'false' ? false : (!Number.isNaN(Number(raw)) && raw !== '' ? Number(raw) : raw));
                }));
                box.appendChild(iVn.wrap); box.appendChild(iVv.wrap);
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
                const iEvVar = this._inputIde('Variável Destino', passo.variavel || '');
                iEvVar.input.addEventListener('change', () => mutar(() => { passo.variavel = iEvVar.input.value.trim(); }));
                const iEvFx = this._inputIde('Expressão (Marca / fx)', passo.expressao || passo.fx || '');
                iEvFx.input.addEventListener('change', () => mutar(() => { passo.expressao = iEvFx.input.value; }));
                box.appendChild(iEvVar.wrap); box.appendChild(iEvFx.wrap);
            } else if (ac === 'WEB_CLICK_MATCHING') {
                const iAtr = this._inputIde('Atributo (title, text)', passo.atributo || 'title');
                iAtr.input.addEventListener('change', () => mutar(() => { passo.atributo = iAtr.input.value.trim(); }));
                const iRgx = this._inputIde('Regex / ${variavel}', passo.regex || '');
                iRgx.input.addEventListener('change', () => mutar(() => { passo.regex = iRgx.input.value; }));
                box.appendChild(iAtr.wrap); box.appendChild(iRgx.wrap);
            } else if (ac === 'IF_CONDITION' || ac === 'LOOP_WHILE') {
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
                        const exprSug = fxAtual || (passo.condicao.objeto ? ('web.exists(obj.' + passo.condicao.objeto + ')') : 'this.v_Condicao');
                        passo.fx = exprSug; passo.condicao = { fx: exprSug };
                    } else if (nv === 'objeto') {
                        delete passo.fx; passo.condicao = { operador: 'existeElemento', objeto: passo.condicao.objeto || (Object.keys(objsCtx)[0] || '') };
                    } else {
                        delete passo.fx; passo.condicao = { operador: 'igual', variavel: passo.condicao.variavel || 'v_Modo', direita: '' };
                    }
                }));
                box.appendChild(sModoC.wrap);

                if (modoCond === 'fx') {
                    const iFx = this._inputIde('Condição Marca (ex: v_Ativo && !isBlank(_Proc))', fxAtual);
                    iFx.input.addEventListener('change', () => mutar(() => {
                        passo.fx = iFx.input.value.trim();
                        passo.condicao = { fx: passo.fx };
                    }));
                    const wFx = dom('div', { display: 'flex', gap: '4px', alignItems: 'end', gridColumn: 'span 2' });
                    iFx.wrap.style.flex = '1';
                    wFx.appendChild(iFx.wrap);
                    wFx.appendChild(criarBtnCapturaRapida('🎯 +Obj', (idCap) => {
                        const novoExpr = fxAtual ? (fxAtual + ' && web.exists(obj.' + idCap + ')') : ('web.exists(obj.' + idCap + ')');
                        passo.fx = novoExpr; passo.condicao = { fx: novoExpr };
                    }));
                    box.appendChild(wFx);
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
                    const todasVarsIf = Array.from(new Set([].concat(
                        varsLocaisCmd,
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
                            .concat(todasVarsIf.map((vn) => ({ valor: vn, rotulo: varsLocaisCmd.includes(vn) ? vn + ' (local)' : vn })));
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
                            .concat(todasVarsIf.map((vn) => ({ valor: vn, rotulo: varsLocaisCmd.includes(vn) ? vn + ' (local)' : vn })));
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
                const iUrl = this._inputIde('Filtro URL da Guia', passo.padraoUrl || 'listAutosDigitais.seam');
                iUrl.input.addEventListener('change', () => mutar(() => { passo.padraoUrl = iUrl.input.value; }));
                const sOv = this._selectIde('Objeto p/ Conferir DOM', opcoesObj, passo.objetoVerificar || '');
                sOv.select.addEventListener('change', () => mutar(() => { passo.objetoVerificar = sOv.select.value; }));
                const sMd = this._selectIde('Modo Match', [{ valor: 'igual', rotulo: 'igual (==)' }, { valor: 'diferente', rotulo: 'diferente (!=)' }, { valor: 'contem', rotulo: 'contem' }], passo.modoMatch || 'igual');
                sMd.select.addEventListener('change', () => mutar(() => { passo.modoMatch = sMd.select.value; }));
                const iEsp = this._inputIde('Texto Esperado (${CNJ})', passo.textoEsperado || '');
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
                    { valor: 'interna', rotulo: '🏠 Interna (Mesmo Contexto)' },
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
                tela: ob.subtelaId === 'autos_digitais' ? 'janelaAutosPje' : 'janelaTarefasPje',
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
                const a = this.abasAbertas.find((x) => x.chave === 'editor_objeto:' + ob.id);
                if (a) a.sujo = true;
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
            const badgeOnObj = this._criarBadgeOnlineOffline(
                !(this.guiaAbertaPorCtx && this.guiaAbertaPorCtx[ctx.id] === false),
                'Guia compatível aberta - clique para testar este objeto e seus seletores ao vivo',
                'Offline - clique para verificar guias abertas e tentar ficar Online',
                ctx
            );
            badgeOnObj.addEventListener('click', (ev) => { ev.stopImmediatePropagation(); this.verificarObjetoNaGuia(ctx, ob); }, true);
            esqCabSels.appendChild(badgeOnObj);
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
                chrome.tabs.sendMessage(alvo.id, { acao: 'JUSGOV_INICIAR_CAPTURA_OBJETO', modoDestino: 'captura_objeto', contextoId: ctx.id, objetoId: ob.id, abaOrigemId: abaOrigCap ? abaOrigCap.id : 0, janelaOrigemId: abaOrigCap ? abaOrigCap.windowId : 0 }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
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
            const badgeOnAfe = this._criarBadgeOnlineOffline(
                !(this.guiaAbertaPorCtx && this.guiaAbertaPorCtx[ctx.id] === false),
                'Clique para ler ao vivo todos os atributos, valores, funções e eventos deste objeto',
                'Offline - clique para verificar guias abertas e tentar ficar Online',
                ctx
            );
            badgeOnAfe.addEventListener('click', (ev) => { ev.stopImmediatePropagation(); this.verificarObjetoNaGuia(ctx, ob); }, true);
            esqCabAfe.appendChild(badgeOnAfe);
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
                                chrome.runtime.sendMessage({ acao: 'regrasMapeamentoAtualizadas', regrasMapeamentoElementos: atualizadas }).catch(() => { });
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
                || 'painel_tarefas';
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
                                contextoId: (ctx && ctx.id) ? ctx.id : 'pje_trf1_1g',
                                subtelaId: subAlvo,
                                tela: subAlvo === 'autos_digitais' ? 'janelaAutosPje' : 'janelaTarefasPje',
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
            chrome.tabs.sendMessage(alvo.id, { acao: 'JUSGOV_INICIAR_CAPTURA_OBJETO', modoDestino: 'captura_objeto', contextoId: ctx.id, objetoId: idTemp, abaOrigemId: abaOrigRap ? abaOrigRap.id : 0, janelaOrigemId: abaOrigRap ? abaOrigRap.windowId : 0 }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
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
            this.navegarPara({ tipo: 'editor_objetos_lote', filtroSubtela: subtelaFiltro || 'TODAS', itemId: 'lote_' + idsValidos.length + '_objs' });
        }

        async _salvarObjetosLoteAtual(ctx) {
            if (!this.rascunhoLoteObjetos || !Array.isArray(this.rascunhoLoteObjetos.itens)) return;
            let salvos = 0;
            this.rascunhoLoteObjetos.itens.forEach((it) => {
                const expr = String(it.expressao || '').trim();
                if (!it.id || !expr) return;
                const todosSels = [{ tipo: String(it.tipo || 'CSS').toLowerCase(), expressao: expr }].concat((it.extras || []).map((e) => ({ tipo: String(e.tipo || 'CSS').toLowerCase(), expressao: String(e.expressao || '').trim() })).filter((e) => e.expressao));
                this.objetosUsuario[it.id] = {
                    contextoId: ctx.id, subtelaId: it.subtelaId || '',
                    tela: it.subtelaId === 'autos_digitais' ? 'janelaAutosPje' : 'janelaTarefasPje',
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
                inpEx.addEventListener('input', () => { it.expressao = inpEx.value; });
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

        _abrirMenuContextoStudio(ev) {
            const ant = document.getElementById('jusgov-studio-contextmenu'); if (ant) ant.remove();
            const ctx = this.contextoAbertoId ? this.obterContexto(this.contextoAbertoId) : null;
            const menu = dom('div', {
                position: 'fixed', left: Math.min(window.innerWidth - 250, Math.max(8, ev.clientX)) + 'px',
                top: Math.min(window.innerHeight - 360, Math.max(8, ev.clientY)) + 'px',
                zIndex: '2147483647', minWidth: '235px', maxHeight: '85vh', overflowY: 'auto',
                background: '#0f172a', border: '1px solid #38bdf8', borderRadius: '8px',
                boxShadow: '0 14px 36px rgba(0,0,0,0.72)', padding: '5px', display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '11.5px'
            });
            menu.id = 'jusgov-studio-contextmenu';
            menu.setAttribute('data-jusgov-ignore', 'true');
            const fechar = () => { if (menu.parentNode) menu.remove(); document.removeEventListener('mousedown', onFora, true); document.removeEventListener('keydown', onEsc, true); };
            const onFora = (e) => { if (!menu.contains(e.target)) fechar(); };
            const onEsc = (e) => { if (e.key === 'Escape') fechar(); };
            const addSec = (tit) => menu.appendChild(dom('div', { fontSize: '9.5px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', padding: '5px 8px 2px', letterSpacing: '0.04em' }, tit));
            const addItem = (rotulo, fn, cor = '#e2e8f0') => {
                const it = dom('button', { textAlign: 'left', background: 'transparent', border: 'none', color: cor, padding: '5px 8px', borderRadius: '5px', cursor: 'pointer', fontSize: '11.5px', width: '100%' }, rotulo);
                it.type = 'button';
                it.addEventListener('mouseenter', () => { it.style.background = '#1e293b'; });
                it.addEventListener('mouseleave', () => { it.style.background = 'transparent'; });
                it.addEventListener('click', () => { fechar(); fn(); });
                menu.appendChild(it);
            };

            const textoSelMenu = (typeof window !== 'undefined' && window.getSelection) ? String(window.getSelection() || '').trim() : '';
            if (textoSelMenu) {
                addSec('Seleção');
                addItem('📋 Copiar Seleção', async () => {
                    try {
                        await navigator.clipboard.writeText(textoSelMenu);
                    } catch (_) {
                        try {
                            const ta = document.createElement('textarea');
                            ta.value = textoSelMenu;
                            ta.style.position = 'fixed';
                            ta.style.opacity = '0';
                            document.body.appendChild(ta);
                            ta.select();
                            document.execCommand('copy');
                            ta.remove();
                        } catch (_) { }
                    }
                    this.avisoTexto = 'Texto selecionado copiado!';
                    this.avisoTipo = 'ok';
                    this.renderizar();
                }, '#6ee7b7');
            }

            if (!ctx) {
                addSec('Básicas · Raiz do Studio');
                addItem('✨ + Novo Contexto de Site', () => { this.rascunhoNovoContexto = { id: 'ctx_' + Date.now().toString(36).slice(-4), nome: '', urlsBase: '//' }; this.renderizar(); }, '#93c5fd');
                addSec('Avançadas · Linguagem & Backup');
                addItem('📘 Guia Marca', () => this.abrirModalEspecificacaoFormalJg(), '#e9d5ff');
                addItem('⬇ Exportar Todos os Contextos', () => this.exportarJson());
                addItem('⬆ Importar Backup (.md / .json)', () => this.importarJson());
            } else {
                addSec('Básicas · Criação & Navegação');
                addItem('🧩 + Novo Objeto DOM', () => this._iniciarNovoObjeto(ctx), '#7dd3fc');
                addItem('⚡ + Novo Comando / Evento', () => this._iniciarNovoComando(ctx), '#93c5fd');
                addItem('🎯 + Novo Vínculo DOM', () => { this.abaVariaveisAtiva = 'vinculos'; this.rascunhoNovoVinculoDom = { variavel: 'Var_Nova', objeto: Object.keys(this.obterObjetosContexto(ctx))[0] || '', indice: '1', propriedade: 'Text', eventos: 'auto', aoFalhar: 'zerar', aoMudarRotina: '', transformacoes: '', regex: '' }; this.navegarPara({ tipo: 'variaveis' }); }, '#22d3ee');
                addItem('🔎 Procurar Global no Contexto', () => { this.painelBuscaGlobalAberto = !this.painelBuscaGlobalAberto; this.renderizar(); });
                addSec('Intermediárias · Captura & Telas');
                addItem('🎯 Captura Avançada (Guias/Índices)', () => this._abrirModalCapturaAvancadaGuia(ctx), '#5eead4');
                addItem('🧭 Mapeamento XPath/CSS', () => this.abrirMapeamentoManualAvancado(ctx));
                addItem('💬 Diálogos do Contexto', () => this.navegarPara({ tipo: 'dialogos' }));
                addItem('🔢 Variáveis & Matrizes', () => this.navegarPara({ tipo: 'variaveis' }));
                addItem('⚙️ Configurações do Contexto', () => this.navegarPara({ tipo: 'configuracoes' }));
                addSec('Avançadas · Engenharia & IA');
                addItem('📑 Duplicar Contexto (Desabilitado)', () => this._duplicarContexto(ctx), '#bfdbfe');
                addItem('🤖 Modelo IA (.md)', () => this.abrirModalPromptIaExterna(ctx, null), '#e9d5ff');
                addItem('📘 Guia Marca', () => this.abrirModalEspecificacaoFormalJg(), '#c4b5fd');
                addItem('⬇ Exportar Contexto (.md)', () => this.exportarJson(ctx));
                addItem('⬆+ Anexar Diff neste Contexto', () => this.importarJson(ctx, true), '#67e8f9');
            }
            document.body.appendChild(menu);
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
            document.body.appendChild(ov);
        }

        abrirModalEspecificacaoFormalJg() {
            const ant = document.getElementById('jusgov-studio-modal-spec-jg'); if (ant) ant.remove();
            const specTexto = [
                '# Linguagem Marca (.marca) - Guia de Referência',
                '',
                '## 1. Lexical & Scoping Rules',
                '- Strictly declarative Literate RPA embedded in Markdown (` ```marca ` blocks). Zero raw JS `eval`/`fetch`.',
                '- `this.<prop>`: Context instance state; MUST be declared in `## Propriedades e Estado Inicial`.',
                '- `var <name> = <expr>`: Block-scoped local variable.',
                '- `global.get("<alias>")` / `global.set("<alias>", val, op="always"|"if_diff")`: Cross-context atomic state.',
                '- Types: `string`, `number`, `boolean`, `date`, `list<T>`, `record`, `table`, `tabRef`, `error`.',
                '',
                '## 2. Control Flow & Error Handling',
                '- Conditionals: `if (cond) { ... } else if (c2) { ... } else { ... }`',
                '- Switch: `switch (expr) { case == "A": ... case contains("B", ignoreCase=true): ... case startsWith(">"): ... case regex("^\\\\+"): ... case isEmpty(): ... default: ... }`',
                '- Loops: `while (cond) [max=N] { ... }`, `for (var item in list) { ... }`, `loop Label { continue Label; break Label; }`',
                '- Structured Errors: `try "Name" [onError="ignore"|"continue"] { ... } catch (err) { ... } finally { ... }`',
                '- Declarative Retry: `retry(times=3, waitMs=1000, backoff="exponential", maxWaitMs=2000) { ... } onFail (err) { ... }`',
                '- Termination: `return [val]`, `checkStop()`, `exit(code, msg="")`.',
                '',
                '## 3. Concurrency, Locks, Scopes & Events (Marca v2)',
                '- Parallelism: `parallel(modo="allSettled", timeoutMs=30000) { branch { ... } branch { ... } }`',
                '- Async Lock (1:1 Mutex + Deferred Barrier): `with lock(this.s_Lock, "exclusive") { ... }`',
                '- Cancelable Scopes & Detached Workers: `scope("key:${id}") { spawn("w1") { ... } }`, `scope.cancel("key:*")`, `scope.isCancelled()`, `spawn("cleanup", detached=true) { ... }`',
                '- Internal Event Bus: `event.emit("name", payload)`, `event.wait("name", filter={...}, timeoutMs=15000)`, `on event("name") { ... }`',
                '- Reactive Triggers: `on dom.mount(obj.id)`, `on dom.change(obj.id, debounceMs=120)`, `on dom.unmount(obj.id)`, `on tab.beforeClose(tabRef)`.',
                '',
                '## 4. DOM Selectors, Priority Fallback & Containers',
                '- Multi-priority selectors (`Prioridade: 1, 2, 3...`) resolved in ascending order.',
                '- Cross-iframe / nested container traversal: `iframe#ngFrame >> iframe#frame-tarefa >> .box >> input[id*="dt"]`.',
                '- Attribute & text operators: `[attr="v"]`, `[attr*="v"]`, `[attr^="v"]`, `[attr$="v"]`, `[attr@="regex"]`, `[text="v"]`, `[text*="v"]`, `[text@="regex"]`, `:eq(N)`.',
                '- Reactive DOM Variable Bindings: `bind(this.VAR, obj.id[1], "Text", event="auto", onError="zerar"|"manter_anterior")`.',
                '',
                '## 5. Standard Library & APIs',
                '- Coercion: `isBlank`, `isError`, `isBlankOrError`, `coalesce`, `toString`, `toNumber`, `toInt`, `toBoolean`.',
                '- `str.*`: `trim`, `lower`, `upper`, `len`, `split`, `join`, `contains`, `startsWith`, `endsWith`, `indexOf`, `slice`, `left`, `right`, `replace`.',
                '- `regex.*`: `parse`, `match`, `matchAll`, `replace`, `escape`.',
                '- `math.*`: `int`, `floor`, `ceil`, `mod`, `min`, `max`, `abs`.',
                '- `date.*`: `today`, `now`, `parse(str, "dd/MM/yyyy", "pt-BR")`, `diff(d1, d2, "days")`, `compare(d1, d2)`.',
                '- `table.<id>.*`: `search`, `lookup`, `first`, `append`.',
                '- `web.*`: `click`, `press`, `fill`, `check`, `read`, `readAll`, `exists`, `wait`, `waitGone`, `clickMatching(obj, rx, attr, ignoreCase, limit)`, `clickText(obj, txt, mode="cascata")`.',
                '- `dom.*`: `waitMount`, `waitChange(obj, diferenteDe, timeoutMs)`, `waitGone`, `onMount`, `onChange`, `onUnmount`.',
                '- `net.*`: `afterAction(urlMatch, timeoutMs) { ... }`.',
                '- `ui.*`: `ensureOpen(btnObj, indicatorObj, timeoutMs)`, `ensureClosed(btnObj, indicatorObj, timeoutMs)`.',
                '- `tab.*`: `current`, `attach`, `list`, `isAlive`, `title`, `url`, `focus`, `close`, `on(ref) { ... }`, `background(ref) { ... }`, `waitFocus(ref)`.',
                '- `dialog.*`: `message`, `input`, `select`, `form(screenId)`.',
                '- `clipboard.*`: `get()`, `set(text)`.',
                '- `host.*`: `hasCapability(cap)`, `window.waitFocus`, `keyboard.switchPreviousTab`, `ocr.findAndClick`.',
                '- `runtime.isRunning("main")`: Anti-collision guard for reactive triggers.'
            ].join('\n');

            const ov = dom('div', { position: 'fixed', inset: '0', zIndex: '2147483646', background: 'rgba(2, 6, 23, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px' });
            ov.id = 'jusgov-studio-modal-spec-jg'; ov.setAttribute('data-jusgov-ignore', 'true');
            const card = dom('div', { width: '100%', maxWidth: '880px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', gap: '8px', background: '#0f172a', border: '1px solid #8b5cf6', borderRadius: '10px', padding: '14px', color: '#f8fafc', boxShadow: '0 16px 40px rgba(0,0,0,0.65)' });
            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            topo.appendChild(dom('strong', { color: '#e9d5ff', fontSize: '13.5px' }, '📘 Guia da Linguagem Marca (.marca)'));
            const btns = dom('div', { display: 'flex', gap: '6px' });
            const txt = dom('textarea', { width: '100%', minHeight: '420px', flex: '1', padding: '10px', background: '#020617', color: '#93c5fd', border: '1px solid #334155', borderRadius: '6px', fontFamily: 'Consolas, monospace', fontSize: '11.5px', lineHeight: '1.45', boxSizing: 'border-box' });
            txt.value = specTexto; txt.readOnly = true;
            const baixarSpec = async (arqNome, rotulo) => {
                try {
                    const urlExt = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
                        ? chrome.runtime.getURL('src/mod-automate/specs/' + arqNome)
                        : ('../mod-automate/specs/' + arqNome);
                    const r = await fetch(urlExt);
                    const conteudo = (r && r.ok) ? await r.text() : txt.value;
                    const blob = new Blob([conteudo], { type: 'text/markdown;charset=utf-8' });
                    const urlB = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = urlB; a.download = arqNome;
                    document.body.appendChild(a); a.click(); a.remove();
                    setTimeout(() => URL.revokeObjectURL(urlB), 1000);
                    this.avisoTexto = 'Download iniciado: ' + rotulo; this.avisoTipo = 'ok'; this.renderizar();
                } catch (_) {
                    this.avisoTexto = 'Falha ao baixar ' + arqNome; this.avisoTipo = 'erro'; this.renderizar();
                }
            };
            btns.appendChild(this._btnIde('⬇ Linguagem Marca', '#0f766e', '#ffffff', () => baixarSpec('17_ESPECIFICACAO_LINGUAGEM_MARCA.md', 'Linguagem Marca')));
            btns.appendChild(this._btnIde('⬇ Formato .md', '#0369a1', '#ffffff', () => baixarSpec('18_ESPECIFICACAO_FORMATO_MD_MARCA.md', 'Formato .md')));
            btns.appendChild(this._btnIde('⬇ Formato .json', '#1d4ed8', '#ffffff', () => baixarSpec('19_ESPECIFICACAO_FORMATO_JSON_MARCA.md', 'Formato .json')));
            btns.appendChild(this._btnIde('📋 Copy Spec for AI', '#6d28d9', '#ffffff', async () => { try { await navigator.clipboard.writeText(txt.value); } catch (_) { txt.select(); document.execCommand('copy'); } this.avisoTexto = 'Spec da linguagem Marca copiada!'; this.avisoTipo = 'ok'; this.renderizar(); }));
            btns.appendChild(this._btnIde('Close', '#334155', '#e2e8f0', () => ov.remove()));
            topo.appendChild(btns); card.appendChild(topo); card.appendChild(txt);
            ov.appendChild(card); ov.addEventListener('click', (ev) => { if (ev.target === ov) ov.remove(); });
            document.body.appendChild(ov);
        }

        abrirModalPromptIaExterna(ctx, cmdOpcional) {
            const ant = document.getElementById('jusgov-studio-modal-ia'); if (ant) ant.remove();
            const parserMd = this._obterParserMd();
            const pacoteCtx = { variaveisGlobaisPreDefinidas: this.obterTodasGlobaisPreDefinidas(), variaveisPadrao: (ctx.estadoInicial && ctx.estadoInicial.variaveis) || {}, contextos: [Object.assign({}, clonar(ctx), { repositorioObjetos: this.obterObjetosContexto(ctx), comandosInternos: cmdOpcional ? [clonar(cmdOpcional)] : this.obterComandosContexto(ctx) })] };
            const mdAtual = parserMd ? parserMd.serializarDadosParaMarkdown(pacoteCtx) : '';
            const cabGuia = [
                'Você é um especialista na linguagem Literate RPA .md + linguagem Marca do motor JusGovBR (Chrome MV3).',
                'Reescreva ou crie o pacote/método solicitado mantendo 100% de compatibilidade com JusGovAutomateParserMd.',
                'REGRAS E PRIMITIVAS COMPLETAS Marca:',
                '- NUNCA escreva JS DOM/fetch/eval puro; use apenas blocos ```marca e tabelas Markdown do schema.',
                '- Objetos DOM atravessam iframes same-origin automaticamente, suportam ${this.var} e :eq(N).',
                '- Expressões/Estado: this.x = "val", this.n += 1, this.n -= 1, isBlank/isEmpty/Trim/Upper/Lower/Len/Contains/StartsWith/EndsWith/Sum/Min/Max/Int/Round/Number/Text/If/Coalesce/Switch.',
                '- Fluxo/Concorrência: if (cond) { } else if (c2) { } else { }, if (web.exists(obj.id)) { }, if (!web.exists(obj.id)) { }, switch ("${this.v}") { case "A": case ~"Contem": case ^"Pref": default: }, while (cond) max=50 { }, for (it of this.lista) { }, for (i = 0..10) { }, try "Nome" onError="continue" { } catch (v_Erro) { }, parallel(modo="allSettled", timeoutMs=25000) { branch { ... } branch { ... } }, with lock(this.s_Lock, "intent_write") { }, off <stmt>, break, continue, checkStop(), return x, stop("msg").',
                '- Chamadas: this.metodo(), this.r = this.metodo(), async this.metodoParalelo().',
                '- Eventos e Vínculos DOM (sempre sintaxe Marca em inglês): gatilhos ao_abrir_pagina | ao_carregar_frame | ao_carregar_parte | ao_existir_objeto | ao_ocultar_objeto | ao_evento_objeto | ao_mudar_titulo | ao_mutar_dom; bind(this.NPROC, obj.processoPublico[1], "Text", event="auto"); índices obj.id[1], obj.id[2], obj.id[last] e curingas <a class="processo-publico *">.',
                '- Web/DOM: subtela.read("id"), status("txt"), wait(300), web.click(obj.id[1]), this.ok = web.check(obj.id), web.fill(obj.id, "txt"), this.t = web.text(obj.id[1]), this.n = web.number(obj.divContador), this.qtd = web.count(obj.itens), this.temN = web.hasNumber(obj.div), this.tit = web.title(), this.arr = web.readAll(obj.id), web.clickMatching(obj.id, "${this.rx}", atributo="title"), web.clickText(obj.menu, "txt"), web.hover(obj.id), web.sendKeys("Enter", objeto=obj.id), web.navigate("url"), web.wait(obj.id, 8000), web.waitGone(obj.spinner, 12000), web.waitContent("txt"), this.ok = web.contains("txt").',
                '- Multi-Guia: this.ok = tab.check("url", obj.id, regex="(...)", esperado="${this._Proc}", modo="igual"), tab.action("url", objeto="id", esperado="${this._Proc}", modo="diferente", acao="clicar_e_fechar", objetoAcao="idBtn", seVar="v_Flag").',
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
            const btns = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap' });
            const txt = dom('textarea', { width: '100%', minHeight: '380px', flex: '1', padding: '10px', background: '#020617', color: '#fde68a', border: '1px solid #334155', borderRadius: '6px', fontFamily: 'Consolas, monospace', fontSize: '11.5px', lineHeight: '1.4', boxSizing: 'border-box' });
            txt.value = cabGuia;
            btns.appendChild(this._btnIde('📋 Copiar Tudo p/ IA Externa', '#6d28d9', '#ffffff', async () => { try { await navigator.clipboard.writeText(txt.value); } catch (_) { txt.select(); document.execCommand('copy'); } this.avisoTexto = 'Prompt completo Marca + código .md copiado!'; this.avisoTipo = 'ok'; this.renderizar(); }));
            btns.appendChild(this._btnIde('📥 Compilar .md Colado no Studio', '#059669', '#ffffff', async () => {
                if (!parserMd) return; const bruto = txt.value.trim();
                if (cmdOpcional && !bruto.includes('# Contexto:')) {
                    const limpoJg = bruto.replace(/^```(?:marca|jg|js|rpa)?\s*/i, '').replace(/```\s*$/, '');
                    this.empilharUndoComando(); cmdOpcional.passos = parserMd.compilarBlocoJgParaPassos(limpoJg.split(/\r?\n/)); this.marcarComandoSujo(); ov.remove();
                    this.avisoTexto = 'Código Marca compilado na rotina "' + cmdOpcional.id + '"! Clique em Salvar (Ctrl+S).'; this.avisoTipo = 'ok'; this.renderizar(); return;
                }
                const compilado = parserMd.compilarMarkdownParaDados(bruto);
                if (compilado && Array.isArray(compilado.contextos) && compilado.contextos.length > 0) {
                    const cNovo = compilado.contextos[0]; Object.assign(this.objetosUsuario, cNovo.repositorioObjetos || {});
                    (cNovo.comandosInternos || []).forEach((cm) => { this.comandosOverrides[cm.id] = cm; delete this.cacheRascunhosCmd[cm.id]; });
                    ov.remove(); await this.persistirTudo('Pacote .md da IA importado e ativo no contexto "' + cNovo.id + '"!');
                }
            }));
            btns.appendChild(this._btnIde('Fechar (Esc)', '#334155', '#e2e8f0', () => ov.remove()));
            topo.appendChild(btns); card.appendChild(topo);
            card.appendChild(dom('div', { fontSize: '11px', color: '#94a3b8' }, 'Guia completo também disponível em docs/16_PROMPT_MODELO_IA_EXTERNA_JG.md. Copie para sua IA externa ou cole a resposta aqui e clique em Compilar.'));
            card.appendChild(txt); ov.appendChild(card); ov.addEventListener('click', (ev) => { if (ev.target === ov) ov.remove(); });
            document.body.appendChild(ov);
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
            if (Array.isArray(ctx.tabelaMenuMovimentos) && ctx.tabelaMenuMovimentos.length > 0 && !matrizes.tabelaMenuMovimentos) matrizes.tabelaMenuMovimentos = clonar(ctx.tabelaMenuMovimentos);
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
                const r = await new Promise((res) => chrome.runtime.sendMessage(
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
            const enviar = () => new Promise((res) => chrome.tabs.sendMessage(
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
                this.inspecaoObjetoVivo[ob.id] = { ok: true, encontrado: false, qtd: 0, resultadosPorSeletor: [], url: '', titulo: '' };
                this.avisoTexto = '⚪ Nenhuma guia aberta corresponde às URLs do contexto "' + (ctx.nome || ctx.id) + '".';
                this.avisoTipo = 'alerta';
                this.renderizar();
                return;
            }

            if (stAlvo && !ehSubIframe) {
                candidatas = candidatas.filter((a) => this._subtelaCorrespondeUrlETitulo(ctx, stAlvo, a.url, a.title));
                if (candidatas.length === 0) {
                    this.inspecaoObjetoVivo[ob.id] = { ok: true, encontrado: false, qtd: 0, resultadosPorSeletor: [], url: '', titulo: '' };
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
                        this.inspecaoObjetoVivo[ob.id] = { ok: true, encontrado: false, qtd: 0, resultadosPorSeletor: [], url: '', titulo: '' };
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
                this.inspecaoObjetoVivo[ob.id] = { ok: true, encontrado: false, qtd: 0, resultadosPorSeletor: [], url: '', titulo: '' };
                this.avisoTexto = '⚪ Subframe "' + (stAlvo.nome || stAlvo.id) + '" não encontrado (nenhum iframe aberto corresponde à URL/rota configurada).';
                this.avisoTipo = 'alerta';
                this.renderizar();
                return;
            }

            if (melhorResp && melhorResp.ok) {
                this.inspecaoObjetoVivo[ob.id] = melhorResp;
                this.avisoTexto = melhorResp.encontrado
                    ? ('Objeto "@' + ob.id + '" localizado na guia (' + melhorResp.qtd + ' elemento(s))!')
                    : ('⚪ Objeto "@' + ob.id + '" não encontrado na guia "' + (melhorResp.titulo || '') + '".');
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
                        { v: 'palavra(1)', r: 'palavra(1)', d: 'Extrai a N-ésima palavra (1 = 1ª, 2 = 2ª, -1 = última; aceita variável $idx).', ex: '"Justiça Federal" | palavra(1) -> "Justiça"' },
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
                        { v: 'tamanho', r: 'tamanho', d: 'Retorna o comprimento do texto (número).', ex: '"TRF1" | tamanho -> 4' },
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
                'hoje', 'today', 'agora', 'now', 'data_br', 'hora_br', 'hora_seg', 'data_hora_br', 'dia', 'mes', 'ano', 'dia_semana', 'timestamp'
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
                /^(?:dias_ate|diff_dias|horas_ate|diff_horas|minutos_ate|diff_minutos)\(\s*(.+)\s*\)$/i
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
            [{ id: 'todas', rot: '📋 Todas' }, { id: 'vinculos', rot: '🎯 Vínculos DOM/Eventos (' + pac.vinculosDom.length + ')' }, { id: 'locais', rot: '🔒 Variáveis Locais (' + totalLocaisCtx + ')' }, { id: 'escalares', rot: '📌 Variáveis Contexto (' + Object.keys(pac.escalares).length + ')' }, { id: 'matrizes', rot: '📊 Matrizes 2D (' + Object.keys(pac.matrizes).length + ')' }, { id: 'semaforos', rot: '🚦 Semáforos & Globais' }].forEach((ab) => {
                abasEsq.appendChild(this._btnIde(ab.rot, abaAt === ab.id ? '#2563eb' : '#0f172a', '#f8fafc', () => { this.abaVariaveisAtiva = ab.id; this.renderizar(); }));
            });
            barra.appendChild(abasEsq);
            const acoesDir = dom('div', { display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' });
            const inpF = dom('input', { padding: '3.5px 7px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11px', minWidth: '155px' });
            inpF.placeholder = 'Filtrar...'; inpF.value = this.buscaLista; inpF.dataset.ideFocusId = 'busca-vars-gen';
            inpF.addEventListener('input', () => { this.buscaLista = inpF.value; this.renderizar(); });
            acoesDir.appendChild(inpF);
            // Botões de ação (+) e Verificar na Guia movidos para dentro de cada respectiva seção.
            barra.appendChild(acoesDir); area.appendChild(barra);
            if (this.variaveisVivasGuia) area.appendChild(dom('div', { marginBottom: '8px', padding: '4px 8px', background: '#042f2e', border: '1px solid #0d9488', borderRadius: '4px', fontSize: '11px', color: '#99f6e4', fontFamily: 'Consolas, monospace' }, '🟢 Guia ativa: "' + (this.variaveisVivasGuia.titulo || '-') + '" (' + (this.variaveisVivasGuia.url || '').slice(0, 75) + ')'));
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
            esqCabV.appendChild(this._criarBadgeOnlineOffline(!(this.guiaAbertaPorCtx && this.guiaAbertaPorCtx[ctx.id] === false), "", "", ctx));
            cabV.appendChild(esqCabV);
            const acsCabV = dom('div', { display: 'flex', gap: '5px', alignItems: 'center' });

            acsCabV.appendChild(this._btnIde('+ Vínculo DOM', '#0e7490', '#ffffff', () => {
                const obj0 = Object.keys(objsCtx)[0] || '';
                const def0 = obj0 ? objsCtx[obj0] : null;
                const jan0 = def0 ? this._obterNomeJanelaSubtela(ctx, def0.subtelaId) : '';
                const varSug0 = obj0 ? this._sugerirNomeComPai('Var_', '', obj0, jan0) : 'Var_Nova';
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
                wrapObCap.appendChild(this._btnIde('🎯', '#059669', '#fff', () => this._capturarObjetoDaGuiaRapido(ctx, 'painel_tarefas', (idCap) => { rv.objeto = idCap; this.renderizar(); })));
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
                const iTr = this._inputIde('Operações encadeadas (pipe |: 1.String -> 2.Booleana -> 3.Matemática -> 4.Data/Hora; aceita $Variavel)', rv.transformacoes || '');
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

                // Menu suspenso agrupado com Mini-Help ao vivo no hover (substitui datalist sem duplicados!)
                let popMenuOps = null;
                const fecharPopOps = () => { if (popMenuOps && popMenuOps.parentNode) popMenuOps.remove(); popMenuOps = null; };
                const abrirOuFiltrarPopOps = (filtrarTexto = false) => {
                    fecharPopOps();
                    const segs = iTr.input.value.split('|');
                    const termo = filtrarTexto ? String(segs[segs.length - 1] || '').trim().toLowerCase() : '';
                    const menu = dom('div', {
                        position: 'absolute', top: '100%', left: '0', right: '0', marginTop: '2px',
                        maxHeight: '290px', overflowY: 'auto', zIndex: '9999',
                        background: 'var(--st-surface, #1e293b)', border: '1px solid var(--st-border, #475569)',
                        borderRadius: '6px', boxShadow: '0 10px 26px rgba(0,0,0,0.5)', padding: '4px'
                    });
                    const rodapeTipMenu = dom('div', {
                        position: 'sticky', bottom: '0', padding: '5px 7px', marginTop: '3px',
                        background: 'var(--st-bg-deep, #020617)', borderTop: '1px solid var(--st-border, #334155)',
                        fontSize: '10px', color: 'var(--st-fg, #e2e8f0)', lineHeight: '1.3'
                    }, 'Passe o mouse em um item para ver detalhes e exemplos.');
                    let totalItens = 0;
                    catalogoOps.forEach((grp) => {
                        const filtrados = grp.itens.filter((it) => !termo || it.v.toLowerCase().includes(termo) || it.d.toLowerCase().includes(termo));
                        if (filtrados.length === 0) return;
                        menu.appendChild(dom('div', {
                            padding: '3px 6px', fontSize: '10px', fontWeight: '700', color: grp.cor,
                            borderBottom: '1px solid var(--st-border, #334155)', marginTop: totalItens > 0 ? '4px' : '0'
                        }, grp.grupo));
                        filtrados.forEach((it) => {
                            totalItens++;
                            const rowIt = dom('div', {
                                padding: '3px 7px', cursor: 'pointer', borderRadius: '4px',
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px',
                                fontSize: '11px', fontFamily: 'Consolas, monospace', color: 'var(--st-fg, #f8fafc)'
                            });
                            rowIt.title = `${it.v} (${grp.grupo})\n${it.d}\nEx.: ${it.ex}`;
                            rowIt.appendChild(dom('strong', { color: grp.cor, flexShrink: '0' }, it.v));
                            rowIt.appendChild(dom('span', { fontSize: '10px', fontFamily: 'system-ui, sans-serif', color: 'var(--st-fg-muted, #94a3b8)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, it.d));
                            rowIt.addEventListener('mouseenter', () => {
                                rowIt.style.background = 'var(--st-hover, rgba(148,163,184,0.16))';
                                rodapeTipMenu.textContent = `${it.v}: ${it.d}  |  Ex.: ${it.ex}`;
                                exibirMiniHelp(grp.grupo, grp.cor, it);
                            });
                            rowIt.addEventListener('mouseleave', () => { rowIt.style.background = 'transparent'; });
                            rowIt.addEventListener('mousedown', (ev) => {
                                ev.preventDefault();
                                addAcao(it.v, Boolean(termo));
                                fecharPopOps();
                            });
                            menu.appendChild(rowIt);
                        });
                    });
                    if (totalItens === 0) return;
                    menu.appendChild(rodapeTipMenu);
                    popMenuOps = menu;
                    iTr.wrap.appendChild(menu);
                };
                iTr.input.addEventListener('focus', () => abrirOuFiltrarPopOps(false));
                iTr.input.addEventListener('input', () => { rv.transformacoes = iTr.input.value; abrirOuFiltrarPopOps(true); });
                iTr.input.addEventListener('blur', () => setTimeout(fecharPopOps, 160));
                iTr.input.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fecharPopOps(); });

                const presetsBar = dom('div', { display: 'flex', flexDirection: 'column', gap: '3px' });
                catalogoOps.forEach((grp) => {
                    const lnGrp = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '3px', alignItems: 'center' });
                    lnGrp.appendChild(dom('span', { fontSize: '10px', fontWeight: '700', color: grp.cor, minWidth: '108px' }, grp.grupo.split(' (')[0] + ':'));
                    grp.itens.forEach((it) => {
                        const tipCompleto = `${it.v} [${grp.grupo}]\n${it.d}\nExemplo: ${it.ex}`;
                        const btnChip = this._microBtn(it.r, tipCompleto, false, () => addAcao(it.v, false), grp.cor);
                        btnChip.addEventListener('mouseenter', () => exibirMiniHelp(grp.grupo, grp.cor, it));
                        lnGrp.appendChild(btnChip);
                    });
                    presetsBar.appendChild(lnGrp);
                });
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
            const tblWrap = gruposOrdenados.length > 0 ? dom('div', { background: '#0b1120', border: '1px solid #164e63', borderRadius: '6px', overflow: 'hidden' }) : null;
            const tblV = tblWrap ? dom('table', { width: '100%', tableLayout: 'auto', borderCollapse: 'collapse', fontFamily: 'Consolas, monospace', fontSize: '11px' }) : null;
            const addTd = (tr, el, extraCss = {}) => {
                const td = dom('td', Object.assign({ padding: '4px 8px', verticalAlign: 'middle', borderTop: '1px solid #1e293b' }, extraCss));
                td.appendChild(el);
                tr.appendChild(td);
                return td;
            };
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
                const trHdr = dom('tr');
                const tdHdr = dom('td', { padding: '0', borderTop: idxGrp > 0 ? '2px solid #164e63' : 'none', borderLeft: '3px solid ' + corEsqGrp });
                tdHdr.colSpan = 7;
                const hdrGrp = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', padding: '5px 8px', background: objGrpErro ? 'rgba(127, 29, 29, 0.28)' : '#0f172a', fontFamily: 'Consolas, monospace', fontSize: '11px' });
                const esqGrp = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: '0' });
                const lblObjGrp = dom('strong', { color: objGrpErro ? '#fca5a5' : (objGrpOk ? '#6ee7b7' : '#7dd3fc'), cursor: objDef ? 'pointer' : 'default' }, idObjGrp === '__page__' ? '🌐 Página / Janela Atual' : ('🧩 @' + idObjGrp));
                if (objDef) {
                    lblObjGrp.title = 'Clique para editar o objeto @' + idObjGrp;
                    lblObjGrp.addEventListener('click', () => this.abrirItemEmAba('editor_objeto', idObjGrp, idObjGrp));
                }
                esqGrp.appendChild(lblObjGrp);
                if (stGrp || subIdGrp) {
                    const pJan = this._pill('📍 ' + (stGrp ? (stGrp.nome || stGrp.id) : subIdGrp) + (stGrp && stGrp.tipoContainer === 'iframe' ? ' [iframe]' : ''), '#020617', '#93c5fd');
                    if (stGrp && Array.isArray(stGrp.rotas)) pJan.title = 'Rotas: ' + stGrp.rotas.join(' | ');
                    esqGrp.appendChild(pJan);
                }
                if (sel0Obj && sel0Obj.expressao) {
                    esqGrp.appendChild(this._pill(String(sel0Obj.tipo || 'CSS').toUpperCase() + ': ' + sel0Obj.expressao.slice(0, 58), '#020617', objGrpErro ? '#fca5a5' : '#a7f3d0'));
                }
                if (objGrpOk) {
                    const pStatusGrp = this._pill('✓ ' + histObjGrp.qtd, '#064e3b', '#6ee7b7');
                    pStatusGrp.title = histObjGrp.qtd + ' elemento(s) encontrado(s) na guia';
                    esqGrp.appendChild(pStatusGrp);
                } else if (objGrpErro) {
                    const pStatusGrp = this._pill('⚠ não encontrado', '#450a0a', '#fca5a5');
                    pStatusGrp.style.border = '1px solid #ef4444';
                    pStatusGrp.title = 'Objeto @' + idObjGrp + ' não encontrado na guia aberta';
                    esqGrp.appendChild(pStatusGrp);
                } else if (objGrpStale) {
                    const pStatusGrp = this._pill('⏱ ' + histObjGrp.ultimoQtd, '#451a03', '#fbbf24');
                    pStatusGrp.title = 'Não encontrado agora · Último retorno em ' + this._formatarDataHoraCurta(histObjGrp.ultimoTs);
                    esqGrp.appendChild(pStatusGrp);
                }
                hdrGrp.appendChild(esqGrp);
                const btnAddObj = this._microBtn('+ Variável', 'Adicionar nova variável associada a @' + idObjGrp, false, () => {
                    const janGrp = objDef ? this._obterNomeJanelaSubtela(ctx, objDef.subtelaId) : '';
                    const baseSugGrp = this._sugerirNomeComPai('Var_', '', idObjGrp === '__page__' ? 'Pagina' : idObjGrp, janGrp);
                    const prim = listaDoObj[0] || {};
                    this.rascunhoNovoVinculoDom = {
                        variavel: baseSugGrp + '_' + (listaDoObj.length + 1),
                        objeto: idObjGrp,
                        indice: prim.indice || (objDef && objDef.indicePadrao) || '1',
                        propriedade: 'Text',
                        eventos: prim.eventos || 'auto',
                        aoMudarRotina: '',
                        transformacoes: '',
                        regex: ''
                    };
                    this.renderizar();
                }, '#34d399');
                hdrGrp.appendChild(btnAddObj);
                tdHdr.appendChild(hdrGrp);
                trHdr.appendChild(tdHdr);
                tblV.appendChild(trHdr);
                listaDoObj.forEach((b) => {
                    const erroSintaxe = this._validarAcoesStringVinculo(b.transformacoes, b.regex);
                    const infoVar = estadoCtx && estadoCtx.historicoVars && estadoCtx.historicoVars[b.variavel];
                    const ehErroVar = Boolean(erroSintaxe || (infoVar && infoVar.status === 'erro'));
                    const rowB = dom('tr', ehErroVar ? { background: 'rgba(127, 29, 29, 0.22)' } : null);
                    const lkVar = dom('strong', { color: ehErroVar ? '#fca5a5' : '#22d3ee', whiteSpace: 'nowrap', cursor: 'pointer' }, b.variavel + (b.indice ? ' [' + b.indice + ']' : ''));
                    lkVar.title = 'Clique para editar o vínculo ' + b.variavel;
                    lkVar.addEventListener('click', () => { this.rascunhoNovoVinculoDom = Object.assign(clonar(b), { _origemEdicao: clonar(b) }); this.renderizar(); });
                    addTd(rowB, lkVar, { whiteSpace: 'nowrap', width: '1%' });
                    const txtOrig = b.origemTipo === 'funcao' ? ('⚙️ ' + (b.funcaoOrigem || 'click')) : (b.origemTipo === 'evento' ? ('⚡ evento:' + (b.eventos || 'click')) : (b.propriedade || 'Text'));
                    const txtProp = txtOrig + (b.transformacoes ? ' ✂ ' + b.transformacoes : '') + (b.regex ? ' /' + b.regex + '/' : '');
                    const pTxtOrig = this._pill(txtProp, erroSintaxe ? '#450a0a' : '#020617', erroSintaxe ? '#fca5a5' : '#fde68a');
                    if (erroSintaxe) {
                        pTxtOrig.style.border = '1px solid #ef4444';
                        pTxtOrig.title = erroSintaxe;
                    }
                    addTd(rowB, pTxtOrig, { whiteSpace: 'nowrap', width: '1%' });
                    addTd(rowB, this._pill('⚡ ' + (b.eventos || 'auto'), '#020617', '#34d399'), { whiteSpace: 'nowrap', width: '1%' });
                    const polErro = b.aoFalhar === 'manter_anterior';
                    const pErr = this._pill(polErro ? '🔒 mantém' : '🧹 zera', '#020617', polErro ? '#fbbf24' : '#94a3b8');
                    pErr.title = polErro ? 'Se o objeto não existir ou ocorrer erro ao obter o dado, mantém o valor anterior' : 'Se o objeto não existir ou ocorrer erro ao obter o dado, zera o valor (null / "" / 0)';
                    addTd(rowB, pErr, { whiteSpace: 'nowrap', width: '1%' });

                    let txtGuia = '';
                    let corGuia = '#64748b';
                    let tipGuia = '';
                    let bordaGuia = 'none';
                    if (ehErroVar) {
                        txtGuia = '⚠ Erro';
                        corGuia = '#fca5a5';
                        bordaGuia = '1px dashed #dc2626';
                        tipGuia = [erroSintaxe, (infoVar && infoVar.status === 'erro' && infoVar.erro) ? String(infoVar.erro) : ''].filter(Boolean).join(' | ') || 'Erro ao avaliar vínculo DOM na guia.';
                    } else if (infoVar) {
                        if (infoVar.status === 'ok') {
                            if (infoVar.atual === null) {
                                txtGuia = '= null';
                                corGuia = '#94a3b8';
                            } else if (infoVar.atual === '') {
                                txtGuia = '= "" (vazio)';
                                corGuia = '#94a3b8';
                            } else {
                                txtGuia = '= ' + JSON.stringify(infoVar.atual);
                                corGuia = '#6ee7b7';
                            }
                            tipGuia = 'Atualizado em ' + this._formatarDataHoraCurta(infoVar.ultimoTs || (estadoCtx && estadoCtx.ts));
                        } else if (infoVar.status === 'vazio') {
                            txtGuia = infoVar.atual === null ? '= null' : '= "" (vazio)';
                            corGuia = '#94a3b8';
                            tipGuia = 'Verificado em ' + this._formatarDataHoraCurta(infoVar.ultimoTs || (estadoCtx && estadoCtx.ts));
                        } else if (infoVar.status === 'stale') {
                            txtGuia = '⏱ ' + JSON.stringify(infoVar.ultimoValido);
                            corGuia = '#fbbf24';
                            bordaGuia = '1px dashed #d97706';
                            tipGuia = 'Sem retorno agora · Último retorno em ' + this._formatarDataHoraCurta(infoVar.ultimoTs);
                        }
                    } else if (vivas && vivas[b.variavel] !== undefined) {
                        if (vivas[b.variavel] === null) {
                            txtGuia = '= null';
                            corGuia = '#94a3b8';
                        } else if (vivas[b.variavel] === '') {
                            txtGuia = '= "" (vazio)';
                            corGuia = '#94a3b8';
                        } else {
                            txtGuia = '= ' + JSON.stringify(vivas[b.variavel]);
                            corGuia = '#6ee7b7';
                        }
                    }
                    const spGuia = dom('span', { color: corGuia, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', borderBottom: bordaGuia }, txtGuia);
                    if (tipGuia) spGuia.title = tipGuia;
                    addTd(rowB, spGuia, { width: 'auto', maxWidth: '380px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
                    if (b.desabilitado) rowB.style.opacity = '0.48';

                    const refsB = this._mapearReferenciasVariavelContexto(ctx, b.variavel);
                    const bxUsoB = dom('div', { display: 'inline-flex', gap: '3px', flexWrap: 'wrap', alignItems: 'center' });
                    if (refsB.itensNavegaveis.length === 0) {
                        bxUsoB.appendChild(dom('span', { color: '#475569', fontSize: '9.5px', fontStyle: 'italic' }, 'sem uso'));
                    } else {
                        refsB.itensNavegaveis.forEach((it) => {
                            const chB = dom('button', { background: '#0f172a', color: '#7dd3fc', border: '1px solid #334155', borderRadius: '3px', padding: '0 4px', fontSize: '9.5px', cursor: 'pointer', maxWidth: '105px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'inherit' }, `⚡ ${it.rotulo}`);
                            chB.type = 'button';
                            chB.title = `${it.rotulo} - Leituras: ${it.leituras} (clique para abrir)`;
                            chB.addEventListener('click', () => { if (it.tipo === 'comando') { if (it.caminhoPrimeiro) this.caminhoLinhaSelecionada = it.caminhoPrimeiro; this.abrirItemEmAba('editor_comando', it.id, it.rotulo || it.id); } });
                            bxUsoB.appendChild(chB);
                        });
                    }
                    addTd(rowB, bxUsoB, { width: '18%', maxWidth: '220px' });

                    const acB = dom('div', { display: 'inline-flex', gap: '3px' });
                    acB.appendChild(this._microBtn('✎', 'Editar vínculo', false, () => { this.rascunhoNovoVinculoDom = Object.assign(clonar(b), { _origemEdicao: clonar(b) }); this.renderizar(); }, '#38bdf8'));
                    acB.appendChild(this._microBtn(b.desabilitado ? '🚫' : '✓', b.desabilitado ? 'Reativar vínculo' : 'Desabilitar vínculo', false, async () => {
                        const slot = this._garantirSlotVariaveisUsuario(ctx.id);
                        const cp = clonar(pac.vinculosDom);
                        const alvoB = cp.find((x) => x && x.variavel === b.variavel && x.objeto === b.objeto);
                        if (alvoB) alvoB.desabilitado = !Boolean(alvoB.desabilitado);
                        slot.vinculosDom = cp;
                        await this.persistirTudo(`Vínculo "${b.variavel}" ${alvoB && alvoB.desabilitado ? 'desabilitado' : 'reativado'}.`);
                    }, b.desabilitado ? '#94a3b8' : '#34d399'));
                    acB.appendChild(this._microBtn('×', 'Remover variável associada', false, async () => {
                        const slot = this._garantirSlotVariaveisUsuario(ctx.id);
                        const cp = pac.vinculosDom.filter((x) => !(x && x.variavel === b.variavel && x.objeto === b.objeto));
                        slot.vinculosDom = cp;
                        const aindaTemDoObj = cp.some((x) => x && x.objeto === b.objeto);
                        if (!aindaTemDoObj && b.objeto && b.objeto !== '__page__' && objsCtx[b.objeto]) {
                            const refsObj = this.mapearReferenciasObjetos(ctx)[b.objeto] || [];
                            if (refsObj.length === 0 && this.objetosUsuario[b.objeto]) {
                                if (typeof window === 'undefined' || typeof window.confirm !== 'function' || window.confirm('Esta era a última variável do objeto "' + b.objeto + '". Excluir também o objeto?')) {
                                    delete this.objetosUsuario[b.objeto];
                                    delete this.cacheRascunhosObj[b.objeto];
                                    this.fecharAba('editor_objeto:' + b.objeto);
                                }
                            }
                        }
                        await this.persistirTudo('Vínculo "' + b.variavel + '" removido.');
                    }, '#fca5a5'));
                    addTd(rowB, acB, { whiteSpace: 'nowrap', width: '1%', textAlign: 'right' });
                    tblV.appendChild(rowB);
                });
            });
            if (tblWrap && tblV) {
                tblWrap.appendChild(tblV);
                secV.appendChild(tblWrap);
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
            const rxIdent = new RegExp(`(?<![A-Za-z0-9_$-])${escRx}(?![A-Za-z0-9_$-])`);
            const rxInterp = new RegExp(`\\$\\{\\s*(?:this\\.)?${escRx}\\s*\\}`);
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
                        if (p.variavel === nm && acoesEscritaVar.has(ac)) regItem('comando', cmd.id, rot, true, camStr, `${ac} (${nm} = ...)`);
                        camposEscrita.forEach((ce) => { if (p[ce] === nm) regItem('comando', cmd.id, rot, true, camStr, `${ac}.${ce}`); });
                        if (ac === 'TABLE_LOOKUP' && typeof p.mapearColunas === 'string' && new RegExp(`:${escRx}(?:\\s*,|\\s*$)`).test(p.mapearColunas)) {
                            regItem('comando', cmd.id, rot, true, camStr, 'TABLE_LOOKUP.map');
                        }
                        let marcouLei = false;
                        ['variavelFonte', 'variavelLista', 'variavelExecutarAcao'].forEach((cl) => { if (p[cl] === nm) marcouLei = true; });
                        if (p.condicao && typeof p.condicao === 'object') {
                            if (p.condicao.variavel === nm || p.condicao.esquerdo === nm || p.condicao.esquerda === nm || p.condicao.direitaVariavel === nm) marcouLei = true;
                            if (typeof p.condicao.fx === 'string' && rxIdent.test(p.condicao.fx)) marcouLei = true;
                        }
                        ['fx', 'expressao', 'expressaoLista'].forEach((cf) => { if (typeof p[cf] === 'string' && rxIdent.test(p[cf])) marcouLei = true; });
                        Object.keys(p).forEach((kProp) => { if (typeof p[kProp] === 'string' && rxInterp.test(p[kProp])) marcouLei = true; });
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
            cmdsComLocais.forEach((cmd) => {
                const varsFiltradas = cmd.variaveisLocais.filter((vl) => !q || String(vl.nome || '').toLowerCase().includes(q) || String(cmd.nome || cmd.id || '').toLowerCase().includes(q));
                if (varsFiltradas.length === 0) return;
                const grp = dom('div', { marginBottom: '6px', background: '#0b1120', border: '1px solid #312e81', borderRadius: '6px', overflow: 'hidden' });
                const topG = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 8px', background: '#1e1b4b', fontSize: '11px' });
                topG.appendChild(dom('strong', { color: '#e0e7ff' }, `⚡ ${cmd.nome || cmd.id} (${varsFiltradas.length})`));
                topG.appendChild(this._microBtn('Abrir Função', 'Ir para o editor desta função', false, () => this.abrirItemEmAba('editor_comando', cmd.id, cmd.nome || cmd.id), '#a5b4fc'));
                grp.appendChild(topG);
                const tblL = dom('table', { width: '100%', borderCollapse: 'collapse', fontFamily: 'Consolas, monospace', fontSize: '11px' });
                const addTdL = (trEl, child, st = {}) => { const td = dom('td', Object.assign({ padding: '3px 6px', verticalAlign: 'middle' }, st)); td.appendChild(child); trEl.appendChild(td); return td; };
                varsFiltradas.forEach((vl, idxL) => {
                    const rowL = dom('tr', { borderTop: '1px solid #1e293b', opacity: vl.desabilitado ? '0.48' : '1' });
                    addTdL(rowL, dom('strong', { color: '#c4b5fd', whiteSpace: 'nowrap' }, vl.nome), { width: '1%', whiteSpace: 'nowrap' });
                    addTdL(rowL, this._pill(vl.tipo || 'string', '#020617', '#a5b4fc'), { width: '1%', whiteSpace: 'nowrap' });
                    addTdL(rowL, dom('span', { color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }, JSON.stringify(vl.valor ?? '')), { width: '36%', minWidth: '160px', maxWidth: '420px' });
                    const refsL = this._mapearReferenciasVariavelContexto(ctx, vl.nome);
                    const usoCmd = refsL.itensNavegaveis.find((it) => it.tipo === 'comando' && it.id === cmd.id);
                    const spUsoL = dom('button', { background: '#0f172a', color: usoCmd ? '#7dd3fc' : '#475569', border: '1px solid #334155', borderRadius: '3px', padding: '0 5px', fontSize: '9.5px', cursor: 'pointer', maxWidth: '125px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, usoCmd ? `⚡ ${usoCmd.leituras}L / ${usoCmd.escritas}E` : 'sem uso');
                    spUsoL.type = 'button';
                    spUsoL.title = usoCmd ? `${cmd.nome || cmd.id} - Leituras: ${usoCmd.leituras} | Atribuições: ${usoCmd.escritas}` : 'Sem uso na função';
                    spUsoL.addEventListener('click', () => { if (usoCmd && usoCmd.caminhoPrimeiro) this.caminhoLinhaSelecionada = usoCmd.caminhoPrimeiro; this.abrirItemEmAba('editor_comando', cmd.id, cmd.nome || cmd.id); });
                    addTdL(rowL, spUsoL, { width: 'auto' });
                    const acL = dom('div', { display: 'inline-flex', gap: '3px' });
                    const salvarCmdLocal = async (msgTxt) => {
                        const cp = clonar(cmd);
                        const idxU = (this.comandosUsuario || []).findIndex((c) => c && c.id === cp.id);
                        if (idxU >= 0) this.comandosUsuario[idxU] = cp; else { this.comandosOverrides = this.comandosOverrides || {}; this.comandosOverrides[cp.id] = cp; }
                        if (this.cacheRascunhosCmd && this.cacheRascunhosCmd[cp.id]) this.cacheRascunhosCmd[cp.id] = clonar(cp);
                        await this.persistirTudo(msgTxt);
                    };
                    acL.appendChild(this._microBtn('✎', 'Editar na função', false, () => this.abrirItemEmAba('editor_comando', cmd.id, cmd.nome || cmd.id), '#38bdf8'));
                    acL.appendChild(this._microBtn(vl.desabilitado ? '🚫' : '✓', vl.desabilitado ? 'Reativar local' : 'Desabilitar local', false, async () => { vl.desabilitado = !Boolean(vl.desabilitado); await salvarCmdLocal(`Local "${vl.nome}" ${vl.desabilitado ? 'desabilitada' : 'reativada'}.`); }, vl.desabilitado ? '#94a3b8' : '#34d399'));
                    acL.appendChild(this._microBtn('×', 'Excluir variável local', false, async () => { cmd.variaveisLocais.splice(idxL, 1); await salvarCmdLocal(`Local "${vl.nome}" removida.`); }, '#fca5a5'));
                    addTdL(rowL, acL, { width: '1%', whiteSpace: 'nowrap', textAlign: 'right' });
                    tblL.appendChild(rowL);
                });
                grp.appendChild(tblL);
                secL.appendChild(grp);
            });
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

            const gradeE = dom('table', { width: '100%', borderCollapse: 'separate', borderSpacing: '0 3px', fontFamily: 'Consolas, monospace', fontSize: '11px' });
            const addTdE = (trEl, child, st = {}) => {
                const td = dom('td', Object.assign({ padding: '3px 6px', verticalAlign: 'middle' }, st));
                td.appendChild(child);
                trEl.appendChild(td);
                return td;
            };
            chavesE.forEach((k) => {
                const v = pac.escalares[k];
                const tpSimples = Array.isArray(v) ? 'list' : (v !== null && typeof v === 'object' ? 'json' : (typeof v === 'boolean' ? 'boolean' : (typeof v === 'number' ? 'number' : 'string')));
                const tpReal = Array.isArray(v) ? ('lista[' + v.length + ']') : tpSimples;
                const refs = this._mapearReferenciasVariavelContexto(ctx, k);
                const editandoEsta = (this._editandoVarEscalarNome === k);

                const row = dom('tr', { background: editandoEsta ? '#1e293b' : '#0b1120', outline: editandoEsta ? '1px solid #38bdf8' : '1px solid #1e293b', borderRadius: '4px' });
                const nmEl = dom('strong', { color: pac.editadasEscalares[k] !== undefined ? '#fbbf24' : '#cbd5e1', whiteSpace: 'nowrap', cursor: 'pointer' }, k);
                nmEl.title = 'Clique para editar, renomear ou unir esta variável';
                nmEl.addEventListener('click', () => { this._editandoVarEscalarNome = editandoEsta ? null : k; this.renderizar(); });
                addTdE(row, nmEl, { width: '1%', whiteSpace: 'nowrap' });

                const pillTp = this._pill(tpReal, '#020617', Array.isArray(v) ? '#38bdf8' : (typeof v === 'boolean' ? '#34d399' : (typeof v === 'number' ? '#facc15' : '#94a3b8')));
                addTdE(row, pillTp, { width: '1%', whiteSpace: 'nowrap' });

                const valStrInp = (typeof v === 'object' && v !== null) ? JSON.stringify(v) : String(v ?? '');
                const inpVal = document.createElement('input'); inpVal.type = 'text'; inpVal.value = valStrInp; inpVal.dataset.ideFocusId = 'var-esc-' + k;
                Object.assign(inpVal.style, { padding: '2px 5px', borderRadius: '4px', background: '#020617', color: '#f8fafc', border: '1px solid #334155', fontSize: '11px', fontFamily: 'Consolas, monospace', width: '100%', minWidth: '220px', boxSizing: 'border-box' });
                inpVal.addEventListener('change', async () => {
                    const raw = inpVal.value; let nv = raw;
                    if (typeof v === 'boolean') nv = (raw === 'true' || raw === '1');
                    else if (typeof v === 'number') nv = Number(raw) || 0;
                    else if (Array.isArray(v) || (v !== null && typeof v === 'object')) { try { nv = JSON.parse(raw); } catch (_) { nv = raw.split(',').map((s) => s.trim()).filter(Boolean); } }
                    this._garantirSlotVariaveisUsuario(ctx.id).escalares[k] = nv; await this.persistirTudo('Variável "' + k + '" atualizada.');
                });
                addTdE(row, inpVal, { width: '36%', minWidth: '240px', maxWidth: '480px', whiteSpace: 'nowrap' });

                const bxUsos = dom('div', { display: 'flex', gap: '3px', flexWrap: 'wrap', alignItems: 'center' });
                if (refs.itensNavegaveis.length === 0) {
                    bxUsos.appendChild(dom('span', { color: '#475569', fontSize: '10px', fontStyle: 'italic' }, 'sem uso'));
                } else {
                    refs.itensNavegaveis.forEach((it) => {
                        const chipU = dom('button', { background: '#0f172a', color: it.escritas > 0 ? '#fde68a' : '#7dd3fc', border: '1px solid #334155', borderRadius: '3px', padding: '0 4px', fontSize: '9.5px', cursor: 'pointer', maxWidth: '125px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'inherit' }, `${it.tipo === 'tela' ? '⚙' : '⚡'} ${it.rotulo}${it.escritas > 0 ? ' (✎)' : ''}`);
                        chipU.type = 'button';
                        chipU.title = `${it.rotulo} - Leituras: ${it.leituras} | Atribuições: ${it.escritas} (clique para abrir)`;
                        chipU.addEventListener('click', () => {
                            if (it.tipo === 'comando') { if (it.caminhoPrimeiro) this.caminhoLinhaSelecionada = it.caminhoPrimeiro; this.abrirItemEmAba('editor_comando', it.id, it.rotulo || it.id); }
                        });
                        bxUsos.appendChild(chipU);
                    });
                }
                addTdE(row, bxUsos, { width: 'auto' });

                const slotDesab = this._garantirSlotVariaveisUsuario(ctx.id);
                const desabList = Array.isArray(slotDesab.desabilitadas) ? slotDesab.desabilitadas : [];
                const estaDesabVar = desabList.includes(k);
                if (estaDesabVar) row.style.opacity = '0.48';

                const acs = dom('div', { display: 'inline-flex', gap: '3px' });
                acs.appendChild(this._microBtn('✎', 'Editar, renomear ou substituir por vínculo DOM', false, () => { this._editandoVarEscalarNome = editandoEsta ? null : k; this.renderizar(); }, '#38bdf8'));
                acs.appendChild(this._microBtn(estaDesabVar ? '🚫' : '✓', estaDesabVar ? 'Reativar variável' : 'Desabilitar variável', false, async () => {
                    const s = this._garantirSlotVariaveisUsuario(ctx.id);
                    if (!Array.isArray(s.desabilitadas)) s.desabilitadas = [];
                    if (s.desabilitadas.includes(k)) s.desabilitadas = s.desabilitadas.filter((x) => x !== k);
                    else s.desabilitadas.push(k);
                    await this.persistirTudo(`Variável "${k}" ${s.desabilitadas.includes(k) ? 'desabilitada' : 'reativada'}.`);
                }, estaDesabVar ? '#94a3b8' : '#34d399'));
                if (pac.editadasEscalares[k] !== undefined && pac.originaisEscalares[k] !== undefined) acs.appendChild(this._microBtn('↺', 'Restaurar padrão', false, async () => { delete this._garantirSlotVariaveisUsuario(ctx.id).escalares[k]; await this.persistirTudo('Padrão de "' + k + '" restaurado.'); }, '#fbbf24'));
                acs.appendChild(this._microBtn('×', 'Remover variável', false, async () => { const s = this._garantirSlotVariaveisUsuario(ctx.id); delete s.escalares[k]; if (pac.originaisEscalares[k] !== undefined && !s.ocultas.includes(k)) s.ocultas.push(k); await this.persistirTudo('Variável "' + k + '" removida.'); }, '#fca5a5'));
                addTdE(row, acs, { width: '1%', whiteSpace: 'nowrap', textAlign: 'right' });
                gradeE.appendChild(row);

                if (editandoEsta) {
                    const trEd = dom('tr', {});
                    const tdEd = dom('td', { padding: '0 0 4px 0' });
                    tdEd.colSpan = 5;
                    const pnEd = dom('div', { padding: '8px 28px 8px 8px', background: '#0f172a', border: '1px solid #38bdf8', borderRadius: '5px', display: 'flex', flexDirection: 'column', gap: '6px' });
                    this._anexarBotaoFecharCanto(pnEd, () => { this._editandoVarEscalarNome = null; this.renderizar(); }, 'Fechar edição');
                    const grEd = dom('div', { display: 'grid', gridTemplateColumns: '1.2fr 0.7fr 1.4fr auto', gap: '6px', alignItems: 'end' });
                    const iEdNm = this._inputIde('Nome (novo = renomear | existente = unir | vínculo DOM = somente leitura)', k);
                    iEdNm.input.setAttribute('list', dlId);
                    const sEdTp = this._selectIde('Tipo', [{ valor: 'string', rotulo: 'string' }, { valor: 'number', rotulo: 'number' }, { valor: 'boolean', rotulo: 'boolean' }, { valor: 'list', rotulo: 'list' }, { valor: 'json', rotulo: 'json' }], tpSimples);
                    const iEdVl = this._inputIde('Valor Inicial', (typeof v === 'object' && v !== null) ? JSON.stringify(v) : String(v ?? ''));
                    const bEd = dom('div', { display: 'flex', gap: '4px' });
                    bEd.appendChild(this._btnIde('Salvar / Refatorar', '#059669', '#fff', async () => { await this._renomearOuFundirVariavelContexto(ctx, pac, k, iEdNm.input.value, sEdTp.select.value, iEdVl.input.value); }));
                    bEd.appendChild(this._btnIde('Cancelar', '#334155', '#e2e8f0', () => { this._editandoVarEscalarNome = null; this.renderizar(); }));
                    grEd.appendChild(iEdNm.wrap); grEd.appendChild(sEdTp.wrap); grEd.appendChild(iEdVl.wrap); grEd.appendChild(bEd);
                    pnEd.appendChild(grEd);
                    if (Array.isArray(pac.vinculosDom) && pac.vinculosDom.length > 0) {
                        const opsDomSub = [{ valor: '', rotulo: '-- Ou selecionar Vínculo DOM (somente leitura) para substituir esta variável --' }]
                            .concat(pac.vinculosDom.filter((b) => b && b.variavel).map((b) => ({ valor: b.variavel, rotulo: `🎯 ${b.variavel} (${b.objeto || 'DOM'})` })));
                        const sDomSub = this._selectIde('Substituir por Variável Vinculada a Objeto (recomendado)', opsDomSub, '');
                        sDomSub.select.addEventListener('change', () => {
                            if (sDomSub.select.value) iEdNm.input.value = sDomSub.select.value;
                        });
                        pnEd.appendChild(sDomSub.wrap);
                    }

                    if (refs.itensNavegaveis.length > 0) {
                        const bxDet = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center', fontSize: '10px', color: '#94a3b8' });
                        bxDet.appendChild(dom('strong', { color: '#cbd5e1' }, `Referências (${refs.leituras.length} leitura(s), ${refs.escritas.length} atribuição(ões)):`));
                        refs.itensNavegaveis.forEach((it) => {
                            const bt = dom('button', { background: '#1e293b', color: it.escritas > 0 ? '#fbbf24' : '#38bdf8', border: '1px solid #334155', borderRadius: '4px', padding: '1px 6px', fontSize: '10px', cursor: 'pointer' }, `${it.rotulo} (👁${it.leituras} ✎${it.escritas})`);
                            bt.type = 'button';
                            bt.addEventListener('click', () => { if (it.tipo === 'comando') { if (it.caminhoPrimeiro) this.caminhoLinhaSelecionada = it.caminhoPrimeiro; this.abrirItemEmAba('editor_comando', it.id, it.rotulo || it.id); } });
                            bxDet.appendChild(bt);
                        });
                        pnEd.appendChild(bxDet);
                    }
                    tdEd.appendChild(pnEd);
                    trEd.appendChild(tdEd);
                    gradeE.appendChild(trEd);
                }
            });
            secE.appendChild(gradeE); area.appendChild(secE);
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
            idsM.forEach((idM) => esqM.appendChild(this._btnIde(idM + ' (' + pac.matrizes[idM].length + ')', this.matrizSelecionadaId === idM ? '#0d9488' : '#0f172a', '#f8fafc', () => { this.matrizSelecionadaId = idM; this._editandoColunaMatriz = null; this._rascunhoNovaColunaMatriz = false; this.renderizar(); })));
            cabM.appendChild(esqM);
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

        _renderSecaoSemaforos(area, ctx) {
            const internasSem = Array.isArray(ctx.variaveisInternasSemaforo) ? ctx.variaveisInternasSemaforo : [], globaisAssoc = Array.isArray(ctx.variaveisGlobaisAssociadas) ? ctx.variaveisGlobaisAssociadas : [];
            const secS = dom('div', { paddingTop: '6px', borderTop: '1px dashed #334155' });
            secS.appendChild(dom('strong', { color: '#c084fc', display: 'block', marginBottom: '5px', fontSize: '12px' }, '🚦 Semáforos Multi-Tarefa (' + internasSem.length + ') & Apelidos Globais (' + globaisAssoc.length + ')'));
            internasSem.forEach((v) => { const s = v.semaforo || {}; const rS = dom('div', { display: 'flex', gap: '8px', alignItems: 'center', padding: '3px 8px', marginBottom: '3px', background: '#0b1120', border: '1px solid #334155', borderRadius: '4px', fontFamily: 'Consolas, monospace', fontSize: '11px' }); rS.appendChild(dom('strong', { color: '#38bdf8' }, v.nome)); rS.appendChild(this._pill('🚦 ' + (s.modo || 'rwlock') + ' (' + (s.maxPermissoes || 1) + ')', '#020617', '#34d399')); rS.appendChild(dom('span', { color: '#94a3b8', fontFamily: 'sans-serif' }, v.descricao || '-')); secS.appendChild(rS); });
            globaisAssoc.forEach((a) => { const rA = dom('div', { display: 'flex', gap: '8px', alignItems: 'center', padding: '3px 8px', marginBottom: '3px', background: '#1e1b4b', border: '1px solid #6b21a8', borderRadius: '4px', fontFamily: 'Consolas, monospace', fontSize: '11px' }); rA.appendChild(this._pill('🔗 GLOBAL', '#3b0764', '#e9d5ff')); rA.appendChild(dom('strong', { color: '#f0abfc' }, a.apelido)); rA.appendChild(dom('span', { color: '#fbbf24' }, '<- ' + a.globalNome)); secS.appendChild(rA); });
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

        _inputIde(rotulo, valor) {
            const wrap = dom('div');
            wrap.appendChild(dom('label', { display: 'block', fontSize: '10px', color: '#94a3b8', marginBottom: '2px' }, rotulo));
            const input = dom('input', {
                width: '100%', padding: '3.5px 6px', borderRadius: '4px', border: '1px solid #334155',
                background: '#020617', color: '#f8fafc', fontSize: '11.5px', fontFamily: 'Consolas, monospace', boxSizing: 'border-box'
            });
            input.type = 'text';
            input.value = valor !== undefined && valor !== null ? String(valor) : '';
            wrap.appendChild(input);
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