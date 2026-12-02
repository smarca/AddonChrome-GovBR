## Globais Compartilhadas
| Nome | Tipo | Valor Inicial | Semaforo | Permissoes | Descricao |
| :--- | :--- | :--- | :--- | :--- | :--- |
| g_ProcessoAtivoGlobal | string | "" | rwlock_intent | 1 | Numero CNJ ativo sincronizado entre contextos e guias |

# Contexto: pje_trf1_1g_ori - PJe 1º Grau - TRF1 (Paridade Integral PAD)

- canal: beta
- habilitado: true
- configuracaoInicial: dialogoCfg
- urlsBase: https://pje1g.trf1.jus.br/ | https://pje1gbeta.trf1.jus.br/
- dominiosAutoAtivacao: https://pje1g.trf1.jus.br/* | https://pje1gbeta.trf1.jus.br/* | https://frontend.prd.cnj.cloud/*
- capacidadesRequeridas: tab_manage | dom_cross_iframe | dialog_form

## Propriedades e Estado Inicial
| Variavel | Tipo | Valor Inicial |
| :--- | :--- | :--- |
| c_NomeUsuario | string | Silmar |
| c_Mov_NHistExtra | number | 5 |
| c_Processo_Mask | string | ^.*?(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}).*$ |
| c_Listagem_Mask | string | ^\[(.*?)\]\s*(.*)$ |
| c_Tarefa_Mask | string | ^(.*?)\s+(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}).*?\[(.*?)\]\s*(.*)$ |
| c_Tab_ListaMovimentos | list<string> | [] |
| v_CFGSelecionar | string | Sequencial |
| v_CFGPrimeiroPlano | boolean | true |
| v_CFGMarcarLidosDocsAutos | boolean | true |
| v_CFGPrazosEmAbertoVerf | boolean | false |
| v_CFGPrazosEmAbertoAguardar | boolean | false |
| v_CFGCheckagemEstrita | boolean | false |
| v_CFGEtiquetaEntrada | boolean | false |
| v_CFGEtiquetaSaida | boolean | true |
| v_CFGEtiquetaControleExcludente | boolean | false |
| v_CFGEtqtListaRemoverTp0Txt | string | [A] Decisão CNJ - Prazo Suspenso AGU |
| v_CFGEtqtListaRemoverTp1Lista | string | .?A.? Contestação; .?A.? Réplica, .?A.? Convertido; .?A.? Aditamento; .?A.? Emenda, Análise Tutela, Aguardando Assinatura |
| v_CFGEtqtListaRemoverTp2Lista | string | Citar; Intimar; Notificar, Concluir; Correções; Homologar; Proposta; Ap(o\|ó)s |
| v_CFGEtqtListaRemoverTp3Lista | string | Dist.; Perit(o\|a), Evoluir; Expedir; Minutar; Analisar, Designar; Arquivar; Certificar; Remeter; Reme(ç\|c)a Necess(á\|a)ria, laudo\|pauta\|correç\|pedido\|prevenção\|multirão\|perícia\|suspens\|impugna |
| v_CFGEtqtListaIncluir1 | string | "" |
| v_CFGEtqtListaIncluir2 | string | "" |
| v_EtiquetaEntrada | string | "" |
| v_EtiquetaSaida | string | "" |
| v_EtiquetaExcluirTp0 | string | "" |
| v_EtiquetaExcluirTp1 | string | "" |
| v_EtiquetaExcluirTp2 | string | "" |
| v_EtiquetaExcluirTp3 | string | "" |
| v_IncluirEtiqueta | string | "" |
| v_EtiquetaX | string | "" |
| v_Existe_EtiquetaEntrada | boolean | false |
| v_Existe_EtiquetaSaida | boolean | false |
| v_Habilitado | boolean | true |
| v_VisualizarAutos | boolean | true |
| v_VisualizarEtiqueta | number | 1 |
| v_EtiquetaTarefaTp1 | boolean | true |
| v_EtiquetaTarefaTp2 | boolean | false |
| v_EtiquetaTarefaTp3 | boolean | false |
| v_VerificarPrazos | number | 0 |
| v_Historico | boolean | true |
| v_Movimento_Primeiro | string | >>> Próximo Processo >>> |
| v_Movimento_Ultimo | string | "" |
| v_Movimento_Historico | string | "" |
| v_Movimento_Selecionado | string | "" |
| v_Movimento_SelecionadoX | string | "" |
| v_Movimento_MensagemExtra | string | "" |
| v_Movimento_OK | boolean | false |
| v_ModAuto_OK | boolean | true |
| v_Checagem_OK | boolean | false |
| v_PrazosEmAberto_Existe | boolean | false |
| v_inPrefetch | number | 0 |
| v_inConfig | boolean | true |
| v_TimeLineX | string | "" |
| v_ContadorProcSequencial | number | 0 |
| v_ContadorProcSequencialX | number | -1 |
| v_ContadorProcSequencialMax | number | 0 |
| _Processo_Agora_Autos | string | "" |
| _Processo_Agora_Tarefa | string | "" |
| _Processo_Agora_Listagem | string | "" |
| _Classe_Agora_Tarefa | string | "" |
| _Setor_Agora_Tarefa | string | "" |
| _Setor_Agora_Listagem | string | "" |
| _Tarefa_Agora_Tarefa | string | "" |
| _Tarefa_Antes_Listagem | string | "" |
| _Tarefa_Agora_Listagem | string | "" |
| _Unread_Agora_Autos | boolean | false |
| _Unread_Antes_Autos | boolean | false |
| tab_Principal | tabRef | null |
| tab_AutosAntes | tabRef | null |
| tab_AutosAgora | tabRef | null |

## Variaveis Internas com Semaforo
| Nome | Tipo | Semaforo | Permissoes | EsperaSeg | Descricao |
| :--- | :--- | :--- | :--- | :--- | :--- |
| s_CicloProcesso | boolean | mutex | 1 | 10 | Exclusao mutua entre o orquestrador main e o gatilho reativo de selecao |
| s_ControleAbaAutos | boolean | rwlock_intent | 1 | 5 | Controle atomico de abertura, leitura e fechamento das guias de Autos Digitais |
| s_DomPainelTarefas | boolean | mutex | 1 | 10 | Exclusao mutua para menus dropdown e popovers na janela principal de Tarefas |
| s_ControleEtiquetas | boolean | mutex | 1 | 5 | Exclusao mutua na manipulacao de etiquetas da tarefa |
| s_TopicoSintese | boolean | mutex | 1 | 5 | Exclusao mutua na ativacao automatica do Topico-Sintese JEF |

## Globais Associadas por Apelido
| Apelido Local | Global Origem |
| :--- | :--- |
| al_ProcessoGlobal | g_ProcessoAtivoGlobal |

## Telas e Dialogos Compactos

### Tela: cfg_inicial - Parâmetros Iniciais
- compacta: true
- botoes: Automatizar | Etiquetas... | Silente | Cancel
| Variavel | Tipo | Rotulo | Opcoes | Grupo |
| :--- | :--- | :--- | :--- | :--- |
| v_CFGSelecionar | select | Como selecionar o processo? | Silente:Manualmente (Sem Movimentar), Manual:Manualmente (Movimentando), Visivel:Automáticamente (Primeiro Visível), Sequencial:Sequencial (desde o #º Processo da Lista), Loop:Sequencial (Loop) | Execução |
| v_CFGPrimeiroPlano | checkbox | Escolher Movimentação na Janela Principal? | - | Execução |
| v_CFGMarcarLidosDocsAutos | checkbox | Ao ler autos, marcar documentos como Lidos? | - | Autos |
| v_CFGPrazosEmAbertoVerf | checkbox | Verificar Prazos em Aberto? | - | Prazos |
| v_CFGCheckagemEstrita | checkbox | Checagem Estrita (Listagem x Tarefa x Autos)? | - | Segurança |

### Tela: cfg_etiquetas - Parâmetros de Etiquetas (Tp0..Tp3 e Controle)
- compacta: true
- botoes: Salvar | Voltar
| Variavel | Tipo | Rotulo | Opcoes | Grupo |
| :--- | :--- | :--- | :--- | :--- |
| v_CFGEtqtListaRemoverTp0Txt | text | Lista de Etiquetas pra Remover Tp0 (sempre): | - | Remoção |
| v_CFGEtqtListaRemoverTp1Lista | multiselect | Lista de Etiquetas pra Remover Tp1: | .?A.? Contestação; .?A.? Réplica:Contestação; Réplica, .?A.? Convertido; .?A.? Aditamento; .?A.? Emenda:Convertido; Aditamento; Emenda, Análise Tutela:Análise Tutela, Aguardando Assinatura:Aguardando Assinatura | Remoção |
| v_CFGEtqtListaRemoverTp2Lista | multiselect | Lista de Etiquetas pra Remover Tp2: | Citar; Intimar; Notificar:Citar; Intimar; Notificar, Concluir; Correções; Homologar; Proposta; Ap(o\|ó)s:Concluir; Correções; Homologar; Proposta; Após | Remoção |
| v_CFGEtqtListaRemoverTp3Lista | multiselect | Lista de Etiquetas pra Remover Tp3: | Dist.; Perit(o\|a):Dist; Perito, Evoluir; Expedir; Minutar; Analisar:Evoluir; Expedir; Minutar; Analisar, Designar; Arquivar; Certificar; Remeter; Reme(ç\|c)a Necess(á\|a)ria:Designar; Arquivar; Certificar; Remeter, laudo\|pauta\|correç\|pedido\|prevenção\|multirão\|perícia\|suspens\|impugna:Pré Arquivamento (diversos) | Remoção |
| v_CFGEtqtListaIncluir1 | multiselect | Lista de Etiquetas pra Incluir (Rápida): | ?:? | Inclusão |
| v_CFGEtqtListaIncluir2 | text | Lista de Etiquetas pra Incluir (Texto ; ): | - | Inclusão |
| v_CFGEtiquetaEntrada | checkbox | Entrada: ${this.v_EtiquetaEntrada} | - | Controle |
| v_CFGEtiquetaSaida | checkbox | Saída: ${this.v_EtiquetaSaida} | - | Controle |
| v_CFGEtiquetaControleExcludente | checkbox | Entrada/Saida excludentes? | - | Controle |

## Subtelas, Subframes & Estados
| ID | Tipo | Pai | Nome | Rotas | Excluir Rotas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| painel_tarefas | janela | - | Painel do Usuário Interno (Início, Listagem e Tarefas) | /pje/ng2/dev.seam#/painel-usuario-interno*, /pje/ng2/*, https://frontend.prd.cnj.cloud/* | - |
| frame_tarefa_processo | iframe | painel_tarefas | Frame da Tarefa / Minuta / Tópico-Síntese | /pje/Processo/movimentar.seam*, /pje/Processo/* | *listAutosDigitais.seam* |
| autos_digitais | janela | - | Janela / Guia de Autos Digitais | /pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam* | - |

### Estados Declarativos das Subtelas
| Subtela | ID Estado | Variavel | Fonte | Objeto | Regex | Grupo |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| painel_tarefas | tarefa_atual_listagem | _Tarefa_Agora_Listagem | objeto_dom | listagemTarefa | ^\[(.*?)\]\s*(.*)$ | 2 |
| painel_tarefas | setor_atual_listagem | _Setor_Agora_Listagem | objeto_dom | listagemTarefa | ^\[(.*?)\]\s*(.*)$ | 1 |
| painel_tarefas | processo_atual_cnj | _Processo_Agora_Tarefa | objeto_dom | tarefaProcessoTarefa | ^(.*?)\s+(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}).*?\[(.*?)\]\s*(.*)$ | 2 |
| painel_tarefas | tarefa_atual_processo | _Tarefa_Agora_Tarefa | objeto_dom | tarefaProcessoTarefa | ^(.*?)\s+(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}).*?\[(.*?)\]\s*(.*)$ | 4 |
| autos_digitais | processo_dom_autos | _Processo_Agora_Autos | objeto_dom | autosNProc | ^.*?(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}).*$ | 1 |

### Subframes & Regioes
| Subtela | ID Regiao | Tipo | Nome | Seletor |
| :--- | :--- | :--- | :--- | :--- |
| painel_tarefas | iframe_ngframe | iframe | Iframe Principal da Tarefa (ngFrame) | iframe#ngFrame |
| painel_tarefas | regiao_listagem | div | Painel Lateral de Listagem de Processos | #divProcessosTarefa, #processosTarefa |
| painel_tarefas | modal_etiquetas | modal | Popover de Gerenciamento de Etiquetas | #pje-mais-r-tabelaEtiquetasMaisUsadas |
| frame_tarefa_processo | regiao_topico_sintese | div | Seção Tópico-Síntese (JEF) | table[id*='modalIntimacaoInssContentTable'] |
| autos_digitais | regiao_timeline_docs | div | Timeline de Documentos | #divTimeLine |

## Objetos DOM
> Nota do Motor: seletores suportam travessia cross-iframe `>>`, operadores `[attr@="regex"]`, `[text="..."]`, `[text*="..."]`, `[text@="regex"]`, pseudo-seletor `:eq(N)`, interpolação `${this.var}` e resolução automática em cascata por `Prioridade` crescente.

| ID | Prioridade | Subtela | Tipo | Seletor | Descricao |
| :--- | :--- | :--- | :--- | :--- | :--- |
| autosPesquisa | 1 | autos_digitais | CSS | input[id="divTimeLine:txtPesquisa"] | Campo de pesquisa na timeline dos Autos (sinalizador OK) |
| autosNProc | 1 | autos_digitais | CSS | #pageBody form#navbar ul li a.titulo-topo.dropdown-toggle.titulo-topo-desktop[href="#"] | Número do processo no cabeçalho da janela de Autos Digitais |
| autosMarcarLidos | 1 | autos_digitais | CSS | div.panel-doc-nao-lido input[value="Marcar todos como lidos"][text="Marcar todos como lidos"] | Botão Marcar todos como lidos na timeline |
| autosDocTimeLine | 1 | autos_digitais | CSS | form#divTimeLine [id="divTimeLine:divEventosTimeLine"] [id="divTimeLine:eventosTimeLineElement"] a > span[text@="${this.v_TimeLineX}"] | Documento na timeline dos Autos filtrado por regex |
| autosDocJuntado | 1 | autos_digitais | CSS | form#detalheDocumento [id="detalheDocumento:tituloDocumento"] div[id^="detalheDocumento:"] div[text@="${this.v_TimeLineX}"] | Informação de juntada do documento aberto nos Autos |
| autosFaseTimeLine | 1 | autos_digitais | CSS | form#divTimeLine [id="divTimeLine:divEventosTimeLine"] [id="divTimeLine:eventosTimeLineElement"] span.text-upper.texto-movimento[text@="${this.v_TimeLineX}"] | Movimento/fase na timeline dos Autos filtrado por regex |
| listagemPesquisaTxt | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#divProcessosTarefa input#inputPesquisaTarefas | Campo de pesquisa na listagem de processos |
| listagemPesquisaBnt | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#divProcessosTarefa button[title="Pesquisar"] | Botão pesquisar na listagem de processos |
| listagemTarefa | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#divProcessosTarefa > div#divActions span[class*="tarefa"] | Título da tarefa selecionada acima da listagem |
| listagemPaginador | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#agrupador-etiqueta-aberta p-datalist div p-paginator div p-dropdown div div label[text@=".+"] | Paginador na aba Agrupamento por Etiquetas (PagEtiqueta) |
| listagemPaginador | 2 | painel_tarefas | CSS | iframe#ngFrame >> div#processosTarefa p-datalist div p-paginator div p-dropdown div div label[text@=".+"] | Paginador na listagem normal de processos (PagNormal) |
| listagemProcessoItem | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#agrupador-etiqueta-aberta a.selecionarProcesso:eq(${this.v_ContadorProcSequencialX}) span:eq(1) | Card do processo #º na visão de Etiquetas |
| listagemProcessoItem | 2 | painel_tarefas | CSS | iframe#ngFrame >> processos-tarefa div#processosTarefa a.selecionarProcesso:eq(${this.v_ContadorProcSequencialX}) span:eq(1) | Card do processo #º na visão Comum |
| listagemLerAutosBnt | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#processosTarefa > p-datalist > div > div > ul > li > processo-datalist-card > div:eq(${this.v_ContadorProcSequencialX}) > div > div > pje-link-autos-digitais > button | Botão abrir Autos do processo #º na visão Comum |
| listagemLerAutosBnt | 2 | painel_tarefas | CSS | iframe#ngFrame >> div#agrupador-etiqueta-aberta > p-datalist > div > div > ul > li > processo-datalist-card > div:eq(${this.v_ContadorProcSequencialX}) > div > div > pje-link-autos-digitais > button | Botão abrir Autos do processo #º na visão Etiquetas |
| ampulhetaListagem | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#divProcessosTarefa > spinner > div > mat-progress-spinner > svg > circle | Spinner de carregamento da listagem esquerda |
| ampulhetaTarefa | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#conteudoTarefa > spinner > div > mat-progress-spinner > svg > circle | Spinner de carregamento do painel direito da tarefa |
| ampulhetaNotificacaoEtqt | 1 | painel_tarefas | CSS | iframe#ngFrame >> app-root > simple-notifications > div > simple-notification > div | Toast de notificação temporária de etiquetas |
| etiquetaBnt | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas button#btn-gerenciar-etiquetas | Botão abrir/fechar gerenciador de etiquetas |
| etiquetaAtuais | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas span[title@="Excluir etiqueta .*${this.v_EtiquetaX}"] > i | Ícone excluir etiqueta correspondente a v_EtiquetaX |
| etiquetaIncluir | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas table#pje-mais-r-tabelaEtiquetasMaisUsadas td[title^="Adicionar Etiqueta:"][text*="${this.v_EtiquetaX}"] | Botão de inclusão rápida na tabela PJe+R |
| etiquetaPesquisaTxt | 1 | painel_tarefas | CSS | iframe#ngFrame >> input#pje-mais-r-pesquisaEtiquetas | Campo de busca de etiqueta no gerenciador |
| etiquetaPesquisaIncluir | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas tr[title*="${this.v_EtiquetaX}"] td[text*="${this.v_EtiquetaX}"] | Célula de resultado da busca de etiqueta |
| tarefaProcessoTarefa | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas div > a[class*="processo"]:eq(0) | Link com Classe, CNJ, Setor e Tarefa no cabeçalho direito |
| tarefaLerAutosBnt | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#conteudoTarefa div#frameTarefas div.toolbar-processo button:eq(2) i.fa-book | Botão abrir Autos no cabeçalho da tarefa (seletor PAD) |
| tarefaLerAutosBnt | 2 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas pje-link-autos-digitais button | Botão abrir Autos no cabeçalho da tarefa (fallback) |
| tarefaEncaminharBnt | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas button#btnTransicoesTarefa | Botão Encaminhar para... |
| tarefaEncaminharMenu | 1 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas ul > li > a[title*="${this.v_Movimento_SelecionadoX}"][text="${this.v_Movimento_SelecionadoX}"] | Item de transição (Prioridade 1: Igual Valor) |
| tarefaEncaminharMenu | 2 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas ul > li > a[title@="${this.v_Movimento_SelecionadoX}"][text@="^${this.v_Movimento_SelecionadoX}$"] | Item de transição (Prioridade 2: Regexp Igual) |
| tarefaEncaminharMenu | 3 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas ul > li > a[title@="${this.v_Movimento_SelecionadoX}"][text@="(^${this.v_Movimento_SelecionadoX}\|${this.v_Movimento_SelecionadoX}$)"] | Item de transição (Prioridade 3: Regexp Início/Fim) |
| tarefaEncaminharMenu | 4 | painel_tarefas | CSS | iframe#ngFrame >> div#frameTarefas ul > li > a[title@="${this.v_Movimento_SelecionadoX}"][text@="${this.v_Movimento_SelecionadoX}"] | Item de transição (Prioridade 4: Regexp Contém) |
| tarefaAlertInfoTxt | 1 | painel_tarefas | CSS | iframe#ngFrame >> iframe#frame-tarefa >> dt.alert.alert-info > span.rich-messages-label | Alerta "Sem permissão para acessar a página." |
| tarefaAlertInfoTxt | 2 | painel_tarefas | CSS | iframe#ngFrame >> div#divMainPanel > conteudo-tarefa > div > span[text="Aqui será exibida a tarefa selecionada"] | Alerta de nenhuma tarefa selecionada |
| tarefaTxtDtTransito | 1 | frame_tarefa_processo | CSS | iframe#ngFrame >> iframe#frame-tarefa >> span[id*="avisoTransito"] > div | Aviso contendo possível data de trânsito em julgado |
| tarefaInDtTransito | 1 | frame_tarefa_processo | CSS | iframe#ngFrame >> iframe#frame-tarefa >> input[class*="dataTransito"][id*="dataTransito"] | Campo de entrada da data do trânsito em julgado |
| jefTopicoImplantarAgora | 1 | frame_tarefa_processo | CSS | iframe#ngFrame >> iframe#frame-tarefa >> input[id*="checkboxEnvioImediatoDecoration:checkboxEnvioImediato" i] | Checkbox Envio automático para implantação (JEF) |
| jefTopicoAdicionar | 1 | frame_tarefa_processo | CSS | iframe#ngFrame >> iframe#frame-tarefa >> input[id*="btnAdicionarItemServicoInss" i] | Botão ADICIONAR item de serviço INSS (JEF) |
| jefTopicoCxIntimacao | 1 | frame_tarefa_processo | CSS | iframe#ngFrame >> iframe#frame-tarefa >> table[id*="modalIntimacaoInssContentTable"] | Modal Intimação INSS aberta após clicar em Adicionar |

## Tabela: tabelaMenuMovimentos - Matriz Integral Tarefas e Movimentos (Paridade 100% PAD)
| Movimento_Selecionado | Tarefa_Cadastrada | VisualizarAutos | VisualizarEtiqueta | EtiquetaTarefaTp1 | EtiquetaTarefaTp2 | EtiquetaTarefaTp3 | VerificarPrazos | Historico | Habilitado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| ^(.*)PADRÃO(.*)assinado(.*) pelo sistema(.*)$ | Escolher expediente padrão e prazo | true | 0 | false | false | false | 0 | false | true |
| Preparar comunicação e outros expedientes | Escolher rotina de comunicações e outros expedientes | false | 0 | false | false | false | 0 | true | true |
| "" | Avaliar ato judicial URGENTE proferido | false | 1 | true | false | false | 0 | false | true |
| "" | Avaliar ato judicial proferido | false | 1 | true | false | false | 0 | false | true |
| "" | Triagem inicial URGENTES | true | 1 | false | false | false | -1 | false | true |
| "" | Triagem inicial | true | 1 | false | false | false | -1 | false | true |
| "" | Recebidos da rotina de comunicações e outros expedientes | true | 1 | false | true | false | 0 | false | true |
| "" | Recebidos da rotina de comunicações e outros expedientes - com manifestação | true | 1 | false | true | false | 0 | false | true |
| Aguardar prazos em aberto | ^(.*)Aguardando prazo automático$ | true | 1 | false | false | false | 0 | false | true |
| Suspender ou sobrestar processo | Definir prazo e tipo de sobrestamento | true | 0 | false | false | false | 0 | true | true |
| Conclusão para despacho - GAB | Minutar Despacho - Gabinete | true | 0 | false | false | false | 0 | false | true |
| Conclusão para decisão - GAB | Minutar Decisão - Gabinete | true | 0 | false | false | false | 0 | false | true |
| Conclusão para julgamento - GAB | Minutar Sentença - Gabinete | true | 0 | false | false | false | 0 | false | true |
| Conclusão para despacho - SEC | Minutar Despacho - Secretaria | true | 1 | true | false | false | 0 | true | true |
| Conclusão para decisão - SEC | Minutar Decisão - Secretaria | true | 1 | true | false | false | 0 | true | true |
| Conclusão para julgamento - SEC | Minutar Sentença - Secretaria | true | 1 | true | false | false | 0 | true | true |
| "" | Assinar Despacho - Gabinete | true | -1 | true | false | false | -1 | false | true |
| "" | Assinar Decisão - Gabinete | true | -1 | true | false | false | -1 | false | true |
| "" | Assinar Sentença - Gabinete | true | -1 | false | false | false | -1 | false | true |
| "" | Assinar Despacho - Secretaria | true | 0 | false | false | false | -1 | false | true |
| "" | Assinar Decisão - Secretaria | true | 0 | false | false | false | -1 | false | true |
| "" | Assinar Sentença - Secretaria | true | 0 | false | false | false | -1 | false | true |
| "" | Revisar Despacho - Gabinete | true | -1 | true | false | false | -1 | false | true |
| "" | Revisar Decisão - Gabinete | true | -1 | true | false | false | -1 | false | true |
| "" | Revisar Sentença - Gabinete | true | -1 | false | false | false | -1 | false | true |
| "" | Revisar Despacho - Secretaria | true | -1 | false | false | false | -1 | false | true |
| "" | Revisar Decisão - Secretaria | true | -1 | false | false | false | -1 | false | true |
| "" | Revisar Sentença - Secretaria | true | -1 | false | false | false | -1 | false | true |
| "" | Pendentes de análise SISBAJUD | true | 1 | true | false | false | -1 | false | true |
| "" | Pendentes de análise RENAJUD | true | 1 | true | false | false | -1 | false | true |
| "" | Pendentes de análise INFOJUD | true | 1 | true | false | false | -1 | false | true |
| "" | Pendentes de análise - outros convênios | true | 1 | true | false | false | -1 | false | true |
| Certificar trânsito em julgado | Certificar trânsito em julgado - Definir data | true | -1 | false | false | false | -1 | false | true |
| Certificar automaticamente | Processos certificados com trânsito em julgado | false | -1 | false | false | false | -1 | false | true |
| Arquivar | Definir tipo de arquivamento | false | -1 | false | false | false | -1 | false | true |

## Metodo Primario: main - Orquestrador Principal (Paridade Integral PAD com Paralelismo Seguro)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
try "Startup" {
  this.tab_Principal = tab.attach(urlContains="/pje/ng2/dev.seam#/painel-usuario-interno", timeoutMs=5000)
  if (!tab.isAlive(this.tab_Principal)) {
    this.tab_Principal = tab.current()
  }
  if (!tab.isAlive(this.tab_Principal)) {
    throw "Nenhuma guia ativa do PJe encontrada"
  }
  this.valoresPadrao()
} catch (err) {
  dialog.message(
    "Erro Startup (${err.method}:${err.line})",
    "Erro ao iniciar o Aplicativo de Automação.\nVocê deve iniciar o PJE no navegador Google Chrome e efetuar login antes!\n\n${err.method}\n${err.message}",
    botoes="OK",
    padrao="Button1",
    icone="error",
    timeoutSec=150
  )
  exit(0, "${err.method}")
}

while (true) {
  checkStop()
  try "Main-LOOP" {
    with lock(this.s_CicloProcesso, "exclusive") {
      tab.on(this.tab_Principal) {
        this.getInfoTarefaListagem()
        this.dialogoCfg()
        this.selecionarListaAutos()

        // Paralelismo seguro: domínios isolados (Guia de Autos vs. Painel de Tarefas)
        parallel(modo="allSettled", timeoutMs=45000) {
          branch {
            this.autosDocsAbrir()
            this.autosDocsFechar()
          }
          branch {
            this.prazosFases()
            this.etiquetaTarefas()
          }
        }

        // Executa após o join para garantir tab_AutosAgora disponível e sem colisão em v_Movimento_MensagemExtra
        this.tarefaModAuto()
        this.dialogoAcao()
        this.movimentarChk()
        this.listagemChk()
      }
    }
  } catch (err) {
    dialog.message(
      "Erro (${err.method}:${err.line})",
      "${err.method}\n\n${err.message}",
      botoes="OK",
      padrao="Button1",
      icone="error",
      timeoutSec=150
    )
    exit(0, "${err.method}")
  }
}
```

## Metodo Primario: pje_ao_selecionar_processo - Ciclo Reativo ao Selecionar Processo (Sem Colisão com main)
- subtela: painel_tarefas
- gatilho: ao_selecionar_processo
- ativo: true
- concorrencia: paralela

```jg
// Anti-colisão: se o orquestrador 'main' já estiver ativo, delega o ciclo a ele
if (runtime.isRunning("main")) {
  return
}
with lock(this.s_CicloProcesso, "exclusive") {
  this.tab_Principal = tab.current()
  if (isBlank(this.v_EtiquetaSaida) && isBlank(this.v_EtiquetaEntrada)) {
    this.valoresPadrao()
    this.v_inConfig = false
  }
  this.getInfoTarefaListagem()
  this.getInfoProcessoTarefa()
  if (isBlank(this._Processo_Agora_Tarefa)) {
    return
  }
  this.v_PrazosEmAberto_Existe = false
  this.v_Movimento_MensagemExtra = ""
  this.v_Checagem_OK = true
  this.v_Movimento_OK = false
  this._Processo_Agora_Autos = this.v_VisualizarAutos ? this._Processo_Agora_Tarefa : ""

  parallel(modo="allSettled", timeoutMs=45000) {
    branch {
      this.autosDocsAbrir()
      this.autosDocsFechar()
    }
    branch {
      this.prazosFases()
      this.etiquetaTarefas()
    }
  }

  this.tarefaModAuto()
  if (this.v_CFGSelecionar != "Silente") {
    this.dialogoAcao()
    this.movimentarChk()
  }
}
```

## Metodo Primario: pje_jef_topico_sintese - Ativação Reativa do Tópico-Síntese JEF
- subtela: frame_tarefa_processo
- gatilho: ao_carregar_frame_tarefa
- ativo: true
- concorrencia: paralela
- quandoObjetoExiste: jefTopicoImplantarAgora
- executarUmaVezPor: ${_Processo_Agora_Tarefa}

```jg
// Anti-colisão: se o orquestrador 'main' estiver ativo, tarefaModAuto já realiza esta ação
if (runtime.isRunning("main")) {
  return
}
with lock(this.s_TopicoSintese, "exclusive") {
  if (this._Setor_Agora_Listagem != "JEF") {
    return
  }
  if (web.exists(obj.jefTopicoImplantarAgora)) {
    status("Ativando Tópico-Síntese JEF (${this._Processo_Agora_Tarefa})...")
    web.press(obj.jefTopicoImplantarAgora, timeoutMs=60000)
    web.press(obj.jefTopicoAdicionar, timeoutMs=60000)
    web.wait(obj.jefTopicoCxIntimacao, timeoutMs=15000)
  }
}
```

## Metodo Interno: valoresPadrao - Configurações e Constantes Iniciais (Paridade PAD)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this.v_CFGSelecionar = "Sequencial"
this.v_Movimento_Primeiro = ">>> Próximo Processo >>>\n"
this.c_Tab_ListaMovimentos = [
  ">>> Próximo Processo >>>",
  "Preparar comunicação e outros expedientes",
  ">---------",
  "+ Intimação SISTEMA MPF 10 dias",
  "+ Intimação DJEN Autor 5 dias, SISTEMA MPF 10 dias",
  "+ Intimação SISTEMA CEAB 5 dias, SISTEMA MPF 10 dias",
  "+ Intimação DJEN Autor 5 dias",
  "+ Intimação CEAB Autor 5 dias",
  ">---------",
  "Conclusão para despacho - SEC",
  "Conclusão para decisão - SEC",
  "Conclusão para julgamento - SEC",
  ">",
  "Conclusão para decisão - GAB",
  "Conclusão para julgamento - GAB",
  ">---------",
  "Com data informada - Certificar trânsito em julgado",
  "Com data informada - Certificar trânsito em julgado; Arquivar",
  "Com data informada - Certificar trânsito em julgado e evoluir de classe",
  ">---------",
  "Análise de secretaria",
  "Certificar trânsito em julgado",
  "Remeter à Instancia Superior",
  "Suspender ou sobrestar processo"
]
this.c_NomeUsuario = "Silmar"
this.c_Mov_NHistExtra = 5
this.v_CFGMarcarLidosDocsAutos = true
this.v_CFGPrimeiroPlano = true
this.v_CFGPrazosEmAbertoAguardar = false

// Zerar variáveis de controle diversas
this.v_Movimento_Historico = ""
this.v_Movimento_Selecionado = ""
this.v_Movimento_SelecionadoX = ""
this.v_Movimento_MensagemExtra = ""
this.v_PrazosEmAberto_Existe = false
this.v_ContadorProcSequencial = 0
this.v_ContadorProcSequencialX = -1
this.v_ContadorProcSequencialMax = 0

// Zerar variáveis informativas
this._Processo_Agora_Autos = ""
this._Processo_Agora_Tarefa = ""
this._Processo_Agora_Listagem = ""
this._Classe_Agora_Tarefa = ""
this._Setor_Agora_Tarefa = ""
this._Setor_Agora_Listagem = ""
this._Tarefa_Agora_Tarefa = ""
this._Tarefa_Antes_Listagem = ""
this._Tarefa_Agora_Listagem = ""
this.v_VisualizarAutos = true

// Zerar variáveis de controle
this.v_Movimento_OK = false
this.v_ModAuto_OK = true
this.v_Checagem_OK = false
this._Unread_Agora_Autos = false
this._Unread_Antes_Autos = false
this.v_inPrefetch = 0
this.v_inConfig = true

// Referências de janelas de Autos
this.tab_AutosAntes = null
this.tab_AutosAgora = null

// Etiquetas padrão de controle
this.v_EtiquetaEntrada = "Relatório ${this.c_NomeUsuario}"
this.v_EtiquetaSaida = "${this.c_NomeUsuario} TMP"
```

## Metodo Interno: checkagem - Validação de Consistência (Listagem x Tarefa x Autos)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this.v_Checagem_OK = true
// No PAD original há EXIT FUNCTION logo após v_Checagem_OK = true.
// Controlado explicitamente por v_CFGCheckagemEstrita para manter paridade padrão sem código morto.
if (!this.v_CFGCheckagemEstrita) {
  return this.v_Checagem_OK
}

if (!isBlank(this._Processo_Agora_Tarefa) && !isBlank(this._Processo_Agora_Listagem) && (this._Processo_Agora_Listagem != this._Processo_Agora_Tarefa)) {
  this.v_Checagem_OK = false
  this.v_Movimento_OK = false
}

if (tab.isAlive(this.tab_AutosAgora)) {
  if (isBlank(this._Processo_Agora_Autos)) {
    if (this.v_VisualizarAutos) {
      this.v_Checagem_OK = false
      this.v_Movimento_OK = false
    }
  } else {
    if (!isBlank(this._Processo_Agora_Listagem) && (this._Processo_Agora_Autos != this._Processo_Agora_Listagem)) {
      this.v_Checagem_OK = false
      this.v_Movimento_OK = false
    } else if (!isBlank(this._Processo_Agora_Tarefa) && (this._Processo_Agora_Autos != this._Processo_Agora_Tarefa)) {
      this.v_Checagem_OK = false
      this.v_Movimento_OK = false
    }
  }
}
return this.v_Checagem_OK
```

## Metodo Interno: getInfoTarefaListagem - Ler Tarefa Acima da Listagem
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
web.waitGone(obj.ampulhetaListagem, 30000)
if (!isBlank(this._Tarefa_Agora_Listagem)) {
  this._Tarefa_Antes_Listagem = this._Tarefa_Agora_Listagem
}
this._Tarefa_Agora_Listagem = ""

try "GetInfoListagem" onError="ignore" {
  var bruto = ""
  retry(times=3, waitMs=1000, backoff="exponential", maxWaitMs=2000) {
    bruto = web.read(obj.listagemTarefa, atributo="ownText")
  }
  if (!isBlank(bruto)) {
    this._Setor_Agora_Listagem = regex.replace(bruto, this.c_Listagem_Mask, "$1", ignoreCase=true)
    this._Tarefa_Agora_Listagem = regex.replace(bruto, this.c_Listagem_Mask, "$2", ignoreCase=true)
  }
}

if (this._Tarefa_Agora_Listagem != this._Tarefa_Antes_Listagem) {
  this.setInfoTarefa()
}
```

## Metodo Interno: setInfoTarefa - Aplicar Parâmetros da Tabela tabelaMenuMovimentos
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
// Defaults em caso de erro ou inexistência
this.v_VerificarPrazos = 0
this.v_Habilitado = true
this.v_VisualizarAutos = true
this.v_VisualizarEtiqueta = 1
this.v_EtiquetaTarefaTp1 = true
this.v_EtiquetaTarefaTp2 = false
this.v_EtiquetaTarefaTp3 = false
this.v_Historico = true

var chaveBusca = ""
if (!isBlank(this._Tarefa_Agora_Listagem)) {
  chaveBusca = this._Tarefa_Agora_Listagem
} else if (!isBlank(this._Tarefa_Agora_Tarefa)) {
  chaveBusca = this._Tarefa_Agora_Tarefa
}

if (!isBlank(chaveBusca)) {
  var regs = table.tabelaMenuMovimentos.search("Tarefa_Cadastrada", chaveBusca, modo="contem", filtro={ Habilitado: true })
  var reg = table.tabelaMenuMovimentos.first(regs)
  if (!isBlankOrError(reg)) {
    this.v_Habilitado = coalesce(reg.Habilitado, true)
    this.v_VisualizarAutos = coalesce(reg.VisualizarAutos, true)
    this.v_VisualizarEtiqueta = coalesce(reg.VisualizarEtiqueta, 1)
    this.v_EtiquetaTarefaTp1 = coalesce(reg.EtiquetaTarefaTp1, true)
    this.v_EtiquetaTarefaTp2 = coalesce(reg.EtiquetaTarefaTp2, false)
    this.v_EtiquetaTarefaTp3 = coalesce(reg.EtiquetaTarefaTp3, false)
    this.v_VerificarPrazos = coalesce(reg.VerificarPrazos, 0)
    this.v_Historico = coalesce(reg.Historico, true)
  }
}
```

## Metodo Interno: getInfoProcessoListagem - Ler CNJ do Processo #º na Listagem Esquerda
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
web.waitGone(obj.ampulhetaTarefa, 30000)
web.waitGone(obj.ampulhetaListagem, 30000)
this._Processo_Agora_Listagem = ""

if (this.v_ContadorProcSequencial > this.v_ContadorProcSequencialMax) {
  try "LerPaginadorMax" onError="ignore" {
    var txtPag = web.read(obj.listagemPaginador, atributo="ownText")
    if (!isBlank(txtPag)) {
      this.v_ContadorProcSequencialMax = math.int(txtPag) - 1
    }
  }
}

if (this.v_ContadorProcSequencial <= this.v_ContadorProcSequencialMax) {
  try "GetInfoListagemProc" onError="ignore" {
    this._Processo_Agora_Listagem = ""
    var txtCard = ""
    retry(times=1, waitMs=2000) {
      txtCard = web.read(obj.listagemProcessoItem, atributo="ownText")
    }
    this._Processo_Agora_Listagem = regex.replace(txtCard, this.c_Processo_Mask, "$1", ignoreCase=true)
  }
}
```

## Metodo Interno: getInfoProcessoTarefa - Ler Classe, CNJ, Setor e Tarefa no Cabeçalho Direito
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
web.waitGone(obj.ampulhetaListagem, 30000)
web.waitGone(obj.ampulhetaTarefa, 30000)
this._Setor_Agora_Tarefa = ""
this._Tarefa_Agora_Tarefa = ""
this._Processo_Agora_Tarefa = ""
this._Classe_Agora_Tarefa = ""

try "GetInfoTarefas" onError="ignore" {
  var bruto = ""
  retry(times=3, waitMs=1000, backoff="exponential", maxWaitMs=2000) {
    bruto = web.read(obj.tarefaProcessoTarefa, atributo="ownText")
  }
  if (!isBlank(bruto)) {
    this._Classe_Agora_Tarefa = regex.replace(bruto, this.c_Tarefa_Mask, "$1", ignoreCase=true)
    this._Processo_Agora_Tarefa = regex.replace(bruto, this.c_Tarefa_Mask, "$2", ignoreCase=true)
    this._Setor_Agora_Tarefa = regex.replace(bruto, this.c_Tarefa_Mask, "$3", ignoreCase=true)
    this._Tarefa_Agora_Tarefa = regex.replace(bruto, this.c_Tarefa_Mask, "$4", ignoreCase=true)
    global.set("al_ProcessoGlobal", this._Processo_Agora_Tarefa, op="se_diferente")
  }
}
```

## Metodo Interno: aguardarNovaTarefa - Aguardar Mudança da Tarefa do Processo no Cabeçalho Direito
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (isBlank(this._Tarefa_Agora_Tarefa)) {
  return
}
var t_Int = 0
var t_Str = this._Tarefa_Agora_Tarefa
while (isBlank(this._Tarefa_Agora_Tarefa) || ((this._Tarefa_Agora_Tarefa == t_Str) && (t_Int < 30))) {
  checkStop()
  t_Int = t_Int + 1
  wait(250)
  this.getInfoProcessoTarefa()
}
web.waitGone(obj.ampulhetaListagem, 30000)
```

## Metodo Interno: aguardarNovoProcesso - Aguardar Seleção Manual de Novo Processo
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (isBlank(this._Processo_Agora_Tarefa)) {
  return
}
var t_Str = this._Processo_Agora_Tarefa
while (isBlank(this._Processo_Agora_Tarefa) || (this._Processo_Agora_Tarefa == t_Str)) {
  checkStop()
  wait(250)
  this.getInfoProcessoTarefa()
}
web.waitGone(obj.ampulhetaListagem, 30000)
```

## Metodo Interno: dialogoCfg - Configuração de Parâmetros, Troca de Tarefa e Compilação de Etiquetas
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this.v_PrazosEmAberto_Existe = false
this.v_Movimento_MensagemExtra = ""
this.v_CFGMarcarLidosDocsAutos = true
this.v_Checagem_OK = true
this.v_Movimento_OK = false

if (this._Tarefa_Agora_Listagem != this._Tarefa_Antes_Listagem) {
  if (!(this._Tarefa_Agora_Listagem in this._Tarefa_Antes_Listagem)) {
    this.v_inConfig = true
  } else {
    this.v_inConfig = false
    this.dialogoStartTarefa()
  }
}

if (!this.v_inConfig || (this.v_CFGSelecionar == "Silente")) {
  return
}

// Primeira Execução: garantir que exista uma tarefa selecionada na listagem
if (!web.exists(obj.listagemTarefa)) {
  if (isBlank(this._Tarefa_Agora_Listagem)) {
    dialog.message(
      "Automatizador PJE iniciado:",
      "Para iniciar, por favor selecionar uma tarefa qualquer dentro do PJE para continuar... ",
      botoes="OK",
      padrao="Button1",
      icone="info",
      timeoutSec=5
    )
  }
  web.wait(obj.listagemTarefa, timeoutMs=0)
}

this.autosDocsFecharTodos()

// Restaurar nomes padrão de entrada/saída para exibição correta nos rótulos do formulário
this.v_EtiquetaEntrada = "Relatório ${this.c_NomeUsuario}"
this.v_EtiquetaSaida = "${this.c_NomeUsuario} TMP"

this.v_inConfig = false
var resCfg = dialog.form("cfg_inicial")
while (resCfg.button == "Etiquetas...") {
  dialog.form("cfg_etiquetas")
  resCfg = dialog.form("cfg_inicial")
}

if (isBlankOrError(this.v_CFGSelecionar)) {
  exit(0, "Configuração encerrada")
}

this.v_Movimento_Selecionado = ""
this._Processo_Agora_Listagem = ""

// Etiquetas - Configurações
if (!this.v_CFGEtiquetaEntrada) {
  this.v_EtiquetaEntrada = ""
}
if (!this.v_CFGEtiquetaSaida) {
  this.v_EtiquetaSaida = ""
}

// ExcluirEtiquetasTp0 - Sempre
this.v_EtiquetaExcluirTp0 = this.v_EtiquetaEntrada
if (!isBlank(this.v_CFGEtqtListaRemoverTp0Txt)) {
  for (var itemTp0 in str.split(this.v_CFGEtqtListaRemoverTp0Txt, ";")) {
    var val0 = str.trim(itemTp0)
    if (!isBlank(val0)) {
      if (!isBlank(this.v_EtiquetaExcluirTp0)) {
        this.v_EtiquetaExcluirTp0 = "${this.v_EtiquetaExcluirTp0}|${val0}"
      } else {
        this.v_EtiquetaExcluirTp0 = val0
      }
    }
  }
  this.v_EtiquetaExcluirTp0 = regex.replace(this.v_EtiquetaExcluirTp0, "\\[|\\]", ".?", ignoreCase=false)
}
this.v_EtiquetaExcluirTp0 = str.trim(this.v_EtiquetaExcluirTp0)

// ExcluirEtiquetasTp1
this.v_EtiquetaExcluirTp1 = ""
if (!isBlank(this.v_CFGEtqtListaRemoverTp1Lista)) {
  for (var grp1 in str.split(this.v_CFGEtqtListaRemoverTp1Lista, ",")) {
    for (var item1 in str.split(str.trim(grp1), ";")) {
      var val1 = str.trim(item1)
      if (!isBlank(val1)) {
        if (!isBlank(this.v_EtiquetaExcluirTp1)) {
          this.v_EtiquetaExcluirTp1 = "${this.v_EtiquetaExcluirTp1}|${val1}"
        } else {
          this.v_EtiquetaExcluirTp1 = val1
        }
      }
    }
  }
}
this.v_EtiquetaExcluirTp1 = str.trim(this.v_EtiquetaExcluirTp1)

// ExcluirEtiquetasTp2
this.v_EtiquetaExcluirTp2 = ""
if (!isBlank(this.v_CFGEtqtListaRemoverTp2Lista)) {
  for (var grp2 in str.split(this.v_CFGEtqtListaRemoverTp2Lista, ",")) {
    for (var item2 in str.split(str.trim(grp2), ";")) {
      var val2 = str.trim(item2)
      if (!isBlank(val2)) {
        if (!isBlank(this.v_EtiquetaExcluirTp2)) {
          this.v_EtiquetaExcluirTp2 = "${this.v_EtiquetaExcluirTp2}|${val2}"
        } else {
          this.v_EtiquetaExcluirTp2 = val2
        }
      }
    }
  }
}
this.v_EtiquetaExcluirTp2 = str.trim(this.v_EtiquetaExcluirTp2)

// ExcluirEtiquetasTp3
this.v_EtiquetaExcluirTp3 = ""
if (!isBlank(this.v_CFGEtqtListaRemoverTp3Lista)) {
  for (var grp3 in str.split(this.v_CFGEtqtListaRemoverTp3Lista, ",")) {
    for (var item3 in str.split(str.trim(grp3), ";")) {
      var val3 = str.trim(item3)
      if (!isBlank(val3)) {
        if (!isBlank(this.v_EtiquetaExcluirTp3)) {
          this.v_EtiquetaExcluirTp3 = "${this.v_EtiquetaExcluirTp3}|${val3}"
        } else {
          this.v_EtiquetaExcluirTp3 = val3
        }
      }
    }
  }
}
this.v_EtiquetaExcluirTp3 = str.trim(this.v_EtiquetaExcluirTp3)

// Etiquetas a Incluir
this.v_IncluirEtiqueta = this.v_EtiquetaSaida
if (!isBlank(this.v_CFGEtqtListaIncluir1)) {
  for (var grpInc1 in str.split(this.v_CFGEtqtListaIncluir1, ",")) {
    for (var itemInc1 in str.split(str.trim(grpInc1), ";")) {
      var valInc1 = str.trim(itemInc1)
      if (!isBlank(valInc1)) {
        if (!isBlank(this.v_IncluirEtiqueta)) {
          this.v_IncluirEtiqueta = "${this.v_IncluirEtiqueta};${valInc1}"
        } else {
          this.v_IncluirEtiqueta = valInc1
          this.v_EtiquetaSaida = valInc1
        }
      }
    }
  }
}
if (!isBlank(this.v_CFGEtqtListaIncluir2)) {
  for (var itemInc2 in str.split(this.v_CFGEtqtListaIncluir2, ";")) {
    var valInc2 = str.trim(itemInc2)
    if (!isBlank(valInc2)) {
      if (!isBlank(this.v_IncluirEtiqueta)) {
        this.v_IncluirEtiqueta = "${this.v_IncluirEtiqueta};${valInc2}"
      } else {
        this.v_IncluirEtiqueta = valInc2
        this.v_EtiquetaSaida = valInc2
      }
    }
  }
}
this.v_IncluirEtiqueta = str.trim(this.v_IncluirEtiqueta)

this.v_inConfig = false
var bnt = resCfg.button
if ((bnt != "Yes" && bnt != "OK" && bnt != "Automatizar") || bnt == "Cancel" || bnt == "No" || bnt == "Silente") {
  this.v_CFGSelecionar = "Silente"
} else {
  this.dialogoStartTarefa()
}
this.getInfoTarefaListagem()
```

## Metodo Interno: dialogoStartTarefa - Posição Inicial na Listagem Sequencial/Loop
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
var bntRetorno = ""
this.v_ContadorProcSequencial = 0

if (this.v_CFGSelecionar == "Sequencial" || this.v_CFGSelecionar == "Loop") {
  web.wait(obj.listagemPaginador, timeoutMs=30000)
  var res = dialog.input(
    "Selecão de processos SEQUENCIAL:",
    "Começar do Início?",
    padrao="${this.v_ContadorProcSequencial + 1}",
    tipo="singleLine"
  )
  bntRetorno = res.button

  if ((bntRetorno != "Yes" && bntRetorno != "OK") || bntRetorno == "Cancel" || bntRetorno == "No") {
    web.fill(obj.listagemPesquisaTxt, "", modo="replace", emulateTyping=true, unfocus=true, timeoutMs=60000)
    try "ResetPesquisaStart" onError="ignore" {
      web.press(obj.listagemPesquisaBnt, timeoutMs=60000)
    }
    this.v_ContadorProcSequencial = 0
    return bntRetorno
  } else {
    var txtPag = "30"
    try "LerPaginadorStart" onError="ignore" {
      txtPag = web.read(obj.listagemPaginador, atributo="ownText")
    }
    this.v_ContadorProcSequencialMax = math.max(0, math.int(txtPag) - 1)
    this.v_ContadorProcSequencial = math.mod(math.max(0, math.int(res.value) - 1), this.v_ContadorProcSequencialMax + 1)
    this.v_ContadorProcSequencialX = this.v_ContadorProcSequencial
  }
}
return bntRetorno
```

## Metodo Interno: selecionarListaAutos - Selecionar Processo (Visível / Manual / Silente / Sequencial / Loop)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
loop Loop_Inicio {
  checkStop()
  var irParaConfig = false
  var cairNoSequencial = false

  if (this.v_CFGSelecionar == "Visivel") {
    if (host.hasCapability("window_focus")) {
      host.window.waitFocus("· Justiça Federal da 1ª Região", timeoutMs=0)
    }
    var ocrOk = false
    if (host.hasCapability("ocr_screen")) {
      try "OcrClick" {
        host.ocr.findAndClick(this.c_Processo_Mask, region={ x1: 95, y1: 300, x2: 850, y2: 1000 }, lang="pt-BR", timeoutMs=5000)
        ocrOk = true
      } catch (err) {
        ocrOk = false
      }
    }
    if (!ocrOk) {
      cairNoSequencial = true
    } else {
      web.waitGone(obj.ampulhetaListagem, 30000)
      if (this.v_VisualizarAutos) {
        web.waitGone(obj.ampulhetaTarefa, 30000)
        try "AbrirAutosVisivel" onError="ignore" {
          web.click(obj.tarefaLerAutosBnt, timeoutMs=60000)
        }
      }
      this.getInfoProcessoTarefa()
      this._Processo_Agora_Autos = this._Processo_Agora_Tarefa
    }
  }

  if (this.v_CFGSelecionar == "Manual" || this.v_CFGSelecionar == "Silente") {
    this.aguardarNovoProcesso()
    this._Processo_Agora_Autos = ""
    if (this.v_VisualizarAutos) {
      try "AbrirAutosManual" onError="ignore" {
        web.click(obj.tarefaLerAutosBnt, timeoutMs=60000)
      }
    }
    this.getInfoProcessoTarefa()
    if (isBlank(this._Processo_Agora_Tarefa)) {
      irParaConfig = true
    } else {
      if (this.v_VisualizarAutos) {
        this._Processo_Agora_Autos = this._Processo_Agora_Tarefa
      }
      this.v_inPrefetch = 0
    }
  } else if (this.v_CFGSelecionar == "Sequencial" || cairNoSequencial) {
    this._Processo_Agora_Autos = ""
    this.v_ContadorProcSequencialX = this.v_ContadorProcSequencial

    if (this.v_VisualizarAutos) {
      try "ClickLerAutosSequencial" onError="ignore" {
        retry(times=4, waitMs=1000, backoff="exponential", maxWaitMs=3000) {
          web.click(obj.listagemLerAutosBnt, timeoutMs=3000)
        }
      }
    }

    this.getInfoProcessoListagem()
    if (isBlank(this._Processo_Agora_Listagem)) {
      irParaConfig = true
    } else {
      if (this.v_VisualizarAutos) {
        this._Processo_Agora_Autos = this._Processo_Agora_Listagem
      }
      try "ClickCardSequencial" {
        retry(times=4, waitMs=1000, backoff="exponential", maxWaitMs=3000) {
          web.click(obj.listagemProcessoItem, timeoutMs=10000)
        }
      } catch (err) {
        irParaConfig = true
      }
    }

    // ErroListagem: recuperar divergência via campo de pesquisa
    if (!irParaConfig && !((this._Processo_Agora_Tarefa == this._Processo_Agora_Listagem) || isBlank(this._Processo_Agora_Listagem) || isBlank(this._Processo_Agora_Tarefa) || (this.v_inPrefetch == 0))) {
      web.fill(obj.listagemPesquisaTxt, this._Processo_Agora_Autos, modo="replace", emulateTyping=true, unfocus=true, timeoutMs=60000)
      try "PesquisarRecuperacao" onError="ignore" {
        web.press(obj.listagemPesquisaBnt, timeoutMs=60000)
      }
      this.v_ContadorProcSequencialX = 0
      var recuperou = false
      if (web.exists(obj.listagemLerAutosBnt)) {
        try "ClickCardRecuperado" {
          retry(times=1, waitMs=2000) {
            web.click(obj.listagemProcessoItem, timeoutMs=15000)
          }
          this.getInfoProcessoListagem()
          recuperou = true
        } catch (err) {
          recuperou = false
        }
      }
      if (!recuperou) {
        dialog.message(
          "Atenção - Erro ao escolher processo (Lista):${this.v_ContadorProcSequencial + 1}",
          "Listagem Agora: ${this._Processo_Agora_Listagem}\nAutos Agora: ${this._Processo_Agora_Autos}\n\n",
          botoes="OK",
          padrao="Button1",
          icone="error",
          timeoutSec=150
        )
        this.autosDocsFechar()
      }
      web.fill(obj.listagemPesquisaTxt, "", modo="replace", emulateTyping=true, unfocus=true, timeoutMs=60000)
      try "LimparPesquisaRecuperacao" onError="ignore" {
        web.press(obj.listagemPesquisaBnt, timeoutMs=60000)
      }
    }
  } else if (this.v_CFGSelecionar == "Loop") {
    this.v_VisualizarAutos = false
    this.v_CFGPrimeiroPlano = false
    this.v_VisualizarEtiqueta = -1
    this.v_ContadorProcSequencialX = this.v_ContadorProcSequencial
    this.v_CFGMarcarLidosDocsAutos = true
    this.getInfoProcessoListagem()
    if (isBlank(this._Processo_Agora_Listagem)) {
      exit(0, "Fim da listagem em modo Loop")
    }
    this._Processo_Agora_Autos = ""
    this.v_ContadorProcSequencialX = this.v_ContadorProcSequencial
    try "ClickCardLoop" {
      retry(times=4, waitMs=1000, backoff="exponential", maxWaitMs=3000) {
        web.click(obj.listagemProcessoItem, timeoutMs=3000)
      }
    } catch (err) {
      irParaConfig = true
    }
  }

  if (irParaConfig) {
    var bntStart = this.dialogoStartTarefa()
    if ((bntStart != "Yes" && bntStart != "OK") || bntStart == "Cancel" || bntStart == "No") {
      this.v_inConfig = true
      this.dialogoCfg()
    }
    continue Loop_Inicio
  }

  // Finalizações e conferência
  if (this.v_CFGSelecionar == "Manual" || this.v_CFGSelecionar == "Silente" || this.v_CFGSelecionar == "Visivel") {
    this.v_inPrefetch = 0
  } else if (this.v_CFGSelecionar == "Sequencial") {
    if (this.v_inPrefetch == 0) {
      this.getInfoProcessoTarefa()
    } else {
      this._Tarefa_Agora_Tarefa = ""
      this._Processo_Agora_Tarefa = ""
    }
  } else if (this.v_CFGSelecionar == "Loop") {
    this.getInfoProcessoTarefa()
  }

  this.checkagem()
  if (!this.v_Checagem_OK) {
    dialog.message(
      "Atenção - Erro ao escolher processo (Selecionar):",
      "Processo Listagem: <${this._Processo_Agora_Listagem}>\nProcesso Tarefa: <${this._Processo_Agora_Tarefa}>\nProcesso Autos: <${this._Processo_Agora_Autos}>\n\nO processo selecionado não é igual ao da tarefa.",
      botoes="OK",
      padrao="Button1",
      icone="error",
      timeoutSec=150
    )
    this.autosDocsFecharTodos()
    this.v_inPrefetch = 0
    this._Processo_Agora_Autos = ""
    this._Processo_Agora_Listagem = ""
    this._Processo_Agora_Tarefa = ""
    web.fill(obj.listagemPesquisaTxt, "", modo="replace", emulateTyping=true, unfocus=true, timeoutMs=60000)
    try "ResetPesquisaErroAbrir" onError="ignore" {
      web.press(obj.listagemPesquisaBnt, timeoutMs=15000)
    }
    continue Loop_Inicio
  }

  return
}
```

## Metodo Interno: autosDocsAbrir - Anexar, Validar e Ler Estado dos Autos Digitais
- subtela: autos_digitais
- gatilho: manual
- ativo: true

```jg
// Controle de Prefetch
if (this.v_inPrefetch < 0) {
  this.v_inPrefetch = 0
  return
} else if (this.v_inPrefetch > 0) {
  this.v_inPrefetch = -1 * this.v_inPrefetch
}

if (this.v_Checagem_OK) {
  this.checkagem()
}
if (!this.v_Checagem_OK) {
  return
}

with lock(this.s_ControleAbaAutos, "intent_write") {
  // Salvar guia anterior
  if (tab.isAlive(this.tab_AutosAgora)) {
    this.tab_AutosAntes = this.tab_AutosAgora
    this._Unread_Antes_Autos = this._Unread_Agora_Autos
  }

  loop Loop_AbrirAutos {
    checkStop()
    this.tab_AutosAgora = null
    var precisaJanelaInominada = false
    var erroAbrir = false

    if (!isBlank(this._Processo_Agora_Autos)) {
      this.tab_AutosAgora = tab.attach(titleContains="${this._Processo_Agora_Autos} · Justiça Federal da 1ª Região", timeoutMs=10000)
      if (!tab.isAlive(this.tab_AutosAgora)) {
        precisaJanelaInominada = true
      }
    } else if (this.v_VisualizarAutos) {
      precisaJanelaInominada = true
    }

    if (precisaJanelaInominada) {
      if (tab.isAlive(this.tab_AutosAntes)) {
        this.autosDocsFechar()
      }
      try "GetInfoAutos" {
        this.tab_AutosAgora = tab.attach(urlContains="/pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam?", timeoutMs=5000)
        if (tab.isAlive(this.tab_AutosAgora)) {
          var titulo = ""
          retry(times=1, waitMs=2000) {
            titulo = tab.title(this.tab_AutosAgora)
          }
          this._Processo_Agora_Autos = regex.replace(titulo, this.c_Processo_Mask, "$1", ignoreCase=true)
          if (isBlank(this._Processo_Agora_Autos)) {
            tab.on(this.tab_AutosAgora) {
              var txtHeader = ""
              retry(times=1, waitMs=2000) {
                txtHeader = web.read(obj.autosNProc, atributo="ownText")
              }
              this._Processo_Agora_Autos = regex.replace(txtHeader, this.c_Processo_Mask, "$1", ignoreCase=true)
            }
          }
        }
      } catch (err) {
        erroAbrir = true
      }
    }

    if (!erroAbrir) {
      this.checkagem()
      if (isBlank(this._Processo_Agora_Autos) && this.v_VisualizarAutos) {
        erroAbrir = true
      } else if (!this.v_Checagem_OK) {
        dialog.message(
          "Atenção - Processo Diferente (Abrir Docs Checagem):",
          "Autos Agora: <${this._Processo_Agora_Autos}>\nProcesso Listagem: <${this._Processo_Agora_Listagem}>\nProcesso Tarefa: <${this._Processo_Agora_Tarefa}>",
          botoes="OK",
          padrao="Button1",
          icone="warning",
          timeoutSec=30
        )
        this.autosDocsFechar()
        return
      }
    }

    if (erroAbrir) {
      if (this.v_CFGSelecionar == "Loop") {
        return
      }
      if (this.v_CFGSelecionar != "Silente") {
        dialog.message(
          "Atenção - Erro ao abrir processo (Abrir Docs):",
          "Autos Agora: <${this._Processo_Agora_Autos}>\nRestrição de Popup?\nJanela fechada manualmente?\nRecomendado: não fechar a janela dos autos!\n\nProcesso Listagem: <${this._Processo_Agora_Listagem}>\nProcesso Tarefa: <${this._Processo_Agora_Tarefa}>",
          botoes="OK",
          padrao="Button1",
          icone="error",
          timeoutSec=30
        )
      }
      with lock(this.s_DomPainelTarefas, "exclusive") {
        tab.on(this.tab_Principal) {
          this.getInfoProcessoTarefa()
          try "RetryClicarLerAutos" onError="ignore" {
            web.click(obj.tarefaLerAutosBnt, timeoutMs=60000)
          }
        }
      }
      continue Loop_AbrirAutos
    }

    try "UnreadCloseAndIsOpen" onError="ignore" {
      if (!tab.isAlive(this.tab_AutosAgora)) {
        this._Processo_Agora_Autos = ""
      } else {
        this._Unread_Agora_Autos = false
        tab.on(this.tab_AutosAgora) {
          if (web.exists(obj.autosMarcarLidos)) {
            this._Unread_Agora_Autos = true
          }
        }
      }
    }
    return
  }
}
```

## Metodo Interno: autosDocsFechar - Marcar Lidos e Fechar Guia Anterior (e Atual em Loop/Sem Visualização)
- subtela: autos_digitais
- gatilho: manual
- ativo: true

```jg
with lock(this.s_ControleAbaAutos, "intent_write") {
  if (tab.isAlive(this.tab_AutosAntes)) {
    try "ErroDocsFecharAntes" onError="ignore" {
      tab.on(this.tab_AutosAntes) {
        if (this.v_CFGMarcarLidosDocsAutos && this._Unread_Antes_Autos) {
          if (web.exists(obj.autosMarcarLidos)) {
            web.press(obj.autosMarcarLidos, timeoutMs=1000)
          }
          this._Unread_Antes_Autos = false
        }
      }
      tab.close(this.tab_AutosAntes)
    }
    this.tab_AutosAntes = null
  }

  if ((this.v_CFGSelecionar == "Loop" || !this.v_VisualizarAutos) && tab.isAlive(this.tab_AutosAgora)) {
    try "ErroDocsFecharAgora" onError="ignore" {
      tab.on(this.tab_AutosAgora) {
        if (this.v_CFGMarcarLidosDocsAutos && this._Unread_Agora_Autos) {
          if (web.exists(obj.autosMarcarLidos)) {
            web.press(obj.autosMarcarLidos, timeoutMs=1000)
          }
          this._Unread_Agora_Autos = false
        }
      }
      tab.close(this.tab_AutosAgora)
      this._Processo_Agora_Autos = ""
    }
    this.tab_AutosAgora = null
  }
}
```

## Metodo Interno: autosDocsFecharTodos - Fechar Todas as Guias de Autos Digitais Abertas
- subtela: autos_digitais
- gatilho: manual
- ativo: true

```jg
with lock(this.s_ControleAbaAutos, "intent_write") {
  try "ErroDocsFecharAbertos" onError="ignore" {
    if (tab.isAlive(this.tab_AutosAntes)) {
      tab.close(this.tab_AutosAntes)
      this.tab_AutosAntes = null
    }
    if (tab.isAlive(this.tab_AutosAgora)) {
      tab.close(this.tab_AutosAgora)
      this.tab_AutosAgora = null
      this._Processo_Agora_Autos = ""
      return
    }
  }

  try "ErroDocsFecharTodos" onError="ignore" {
    var guiasAutos = tab.list(urlContains="/pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam?")
    for (var guia in guiasAutos) {
      tab.close(guia)
    }
  }
}
```

## Metodo Interno: prazosFases - Verificar/Acionar Transições de Prazo no Menu da Tarefa (Paridade PAD)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_Checagem_OK) {
  this.checkagem()
}
if (!this.v_Checagem_OK) {
  return
}
if (this.v_CFGSelecionar == "Loop") {
  return
}

if ((this.v_CFGPrazosEmAbertoVerf && (this.v_VerificarPrazos != -1)) || (this.v_VerificarPrazos > 0)) {
  with lock(this.s_DomPainelTarefas, "exclusive") {
    tab.on(this.tab_Principal) {
      try "BlocoPrazosFases" onError="ignore" {
        if (!this.v_PrazosEmAberto_Existe) {
          // 1ª chamada: abrir menu e verificar se existe "Aguardar prazos em aberto"
          retry(times=2, waitMs=2000) {
            web.click(obj.tarefaEncaminharBnt, timeoutMs=60000)
          }
          this.v_Movimento_SelecionadoX = "Aguardar prazos em aberto"
          if (web.exists(obj.tarefaEncaminharMenu)) {
            this.v_PrazosEmAberto_Existe = true
            this.v_Movimento_MensagemExtra = "\n\nPrazos em Aberto"
            if (this.v_CFGPrazosEmAbertoAguardar) {
              web.click(obj.tarefaEncaminharMenu, timeoutMs=60000)
              this.aguardarNovaTarefa()
            } else {
              // Fecha o menu se apenas sinalizou sem clicar, evitando toggle acidental depois
              retry(times=2, waitMs=2000) {
                web.click(obj.tarefaEncaminharBnt, timeoutMs=60000)
              }
            }
          } else {
            // Fecha o menu pois a opção não existe
            retry(times=2, waitMs=2000) {
              web.click(obj.tarefaEncaminharBnt, timeoutMs=60000)
            }
          }
        } else {
          // 2ª chamada (via DialogoAção): abrir/verificar "Não aguardar prazo"
          this.v_Movimento_SelecionadoX = "Não aguardar prazo"
          if (!web.exists(obj.tarefaEncaminharMenu)) {
            retry(times=2, waitMs=2000) {
              web.click(obj.tarefaEncaminharBnt, timeoutMs=60000)
            }
          }
          if (web.exists(obj.tarefaEncaminharMenu)) {
            try "ClickNaoAguardarPrazo" onError="ignore" {
              web.click(obj.tarefaEncaminharMenu, timeoutMs=60000)
            }
            this.aguardarNovaTarefa()
            this.v_PrazosEmAberto_Existe = true
            this.v_Movimento_MensagemExtra = "\n\nPrazos em Aberto"
          } else {
            retry(times=2, waitMs=2000) {
              web.click(obj.tarefaEncaminharBnt, timeoutMs=60000)
            }
          }
        }
      }
    }
  }
}
```

## Metodo Interno: etiquetaTarefas - Gerenciamento Integral de Etiquetas (Tp0..Tp3, Proteção de Saída e Throttling)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_Checagem_OK) {
  this.checkagem()
}
if (!this.v_Checagem_OK) {
  return
}
if (this.v_VisualizarEtiqueta < 0) {
  return
}

with lock(this.s_DomPainelTarefas, "exclusive") {
  with lock(this.s_ControleEtiquetas, "exclusive") {
    tab.on(this.tab_Principal) {
      try "BlocoEtiquetas" onError="ignore" {
        web.click(obj.etiquetaBnt, timeoutMs=5000)

        // 1) Checar se etiqueta de saída já existe (se existir, protege contra remoção indesejada)
        this.v_Existe_EtiquetaSaida = false
        if (!isBlank(this.v_EtiquetaSaida)) {
          this.v_EtiquetaX = this.v_EtiquetaSaida
          if (web.exists(obj.etiquetaAtuais)) {
            this.v_Existe_EtiquetaSaida = true
          }
        }

        // 2) Checar e remover etiqueta de entrada, se existir
        this.v_Existe_EtiquetaEntrada = false
        if (!isBlank(this.v_EtiquetaEntrada)) {
          this.v_EtiquetaX = this.v_EtiquetaEntrada
          if (web.exists(obj.etiquetaAtuais)) {
            this.v_Existe_EtiquetaEntrada = true
            web.press(obj.etiquetaAtuais, timeoutMs=1000)
          }
        }

        // 3) Exclusão Tp0..Tp3 (apenas se etiqueta de saída ainda não existe)
        if (!this.v_Existe_EtiquetaSaida) {
          this.v_EtiquetaX = str.trim(this.v_EtiquetaExcluirTp0)
          if (this.v_EtiquetaTarefaTp1 && !isBlank(this.v_EtiquetaExcluirTp1)) {
            this.v_EtiquetaX = !isBlank(this.v_EtiquetaX) ? "${str.trim(this.v_EtiquetaX)}|${str.trim(this.v_EtiquetaExcluirTp1)}" : str.trim(this.v_EtiquetaExcluirTp1)
          }
          if (this.v_EtiquetaTarefaTp2 && !isBlank(this.v_EtiquetaExcluirTp2)) {
            this.v_EtiquetaX = !isBlank(this.v_EtiquetaX) ? "${str.trim(this.v_EtiquetaX)}|${str.trim(this.v_EtiquetaExcluirTp2)}" : str.trim(this.v_EtiquetaExcluirTp2)
          }
          if (this.v_EtiquetaTarefaTp3 && !isBlank(this.v_EtiquetaExcluirTp3)) {
            this.v_EtiquetaX = !isBlank(this.v_EtiquetaX) ? "${str.trim(this.v_EtiquetaX)}|${str.trim(this.v_EtiquetaExcluirTp3)}" : str.trim(this.v_EtiquetaExcluirTp3)
          }
          this.v_EtiquetaX = regex.replace(this.v_EtiquetaX, "\\[|\\]", ".?", ignoreCase=false)

          var t_IntDel = 0
          if (!isBlank(this.v_EtiquetaX)) {
            this.v_EtiquetaX = ".*(${str.trim(this.v_EtiquetaX)}).*"
            while (web.exists(obj.etiquetaAtuais)) max=100 {
              checkStop()
              t_IntDel = t_IntDel + 1
              if (math.mod(t_IntDel, 5) != 0) {
                web.press(obj.etiquetaAtuais, timeoutMs=1000, waitLoad=false)
                wait(850 + (math.int(t_IntDel / 5) * 50))
              } else {
                web.press(obj.etiquetaAtuais, timeoutMs=1000, waitLoad=true)
                web.waitGone(obj.ampulhetaNotificacaoEtqt, 10000)
              }
            }
          }
        }

        // 4) Inclusão de Etiquetas
        if (!isBlank(this.v_IncluirEtiqueta)) {
          var t_IntInc = 0
          for (var itemInc in str.split(this.v_IncluirEtiqueta, ";")) {
            this.v_EtiquetaX = str.trim(itemInc)
            if (isBlank(this.v_EtiquetaX)) {
              continue
            }

            var pulouDireto = false
            if (!isBlank(this.v_EtiquetaSaida) && (this.v_EtiquetaX in this.v_EtiquetaSaida)) {
              if (this.v_CFGEtiquetaControleExcludente && this.v_Existe_EtiquetaEntrada) {
                continue
              } else if (!this.v_Existe_EtiquetaSaida) {
                try "IncRapidaSaida" {
                  web.press(obj.etiquetaIncluir, timeoutMs=1500, waitLoad=false)
                  pulouDireto = true
                } catch (err) {
                  pulouDireto = false
                }
              }
            } else if (!isBlank(this.v_EtiquetaEntrada) && (this.v_EtiquetaX in this.v_EtiquetaEntrada)) {
              continue
            }

            if (!pulouDireto && !this.v_Existe_EtiquetaSaida) {
              if (!web.exists(obj.etiquetaAtuais)) {
                if (web.exists(obj.etiquetaIncluir)) {
                  try "IncRapidaPjeR" onError="ignore" {
                    web.press(obj.etiquetaIncluir, timeoutMs=1500, waitLoad=false)
                  }
                } else {
                  try "IncViaPesquisa" onError="ignore" {
                    web.fill(obj.etiquetaPesquisaTxt, this.v_EtiquetaX, modo="replace", emulateTyping=true, unfocus=true, timeoutMs=60000)
                    web.press(obj.etiquetaPesquisaIncluir, timeoutMs=5000)
                    web.fill(obj.etiquetaPesquisaTxt, "", modo="replace", emulateTyping=true, unfocus=true, timeoutMs=5000)
                  }
                }
              }
            }

            wait(850 + (math.int(t_IntInc / 5) * 50))
            t_IntInc = t_IntInc + 1
          }
        }

        // 5) Fechar gerenciador apenas se v_VisualizarEtiqueta <= 0 (se == 1 mantém aberto para o usuário)
        if (this.v_VisualizarEtiqueta <= 0) {
          web.click(obj.etiquetaBnt, timeoutMs=5000)
        }
      }
    }
  }
}
```

## Metodo Interno: tarefaModAuto - Automação Específica por Tarefa (Trânsito em Julgado e Tópico-Síntese JEF)
- subtela: frame_tarefa_processo
- gatilho: manual
- ativo: true

```jg
this.v_ModAuto_OK = true
if (this.v_Checagem_OK) {
  this.checkagem()
}
if (!this.v_Checagem_OK) {
  return
}

loop InicioModAuto {
  checkStop()
  if (isBlank(this._Tarefa_Agora_Tarefa)) {
    this.getInfoProcessoTarefa()
  }

  try "BlocoTarefaModAuto" {
    switch (this._Tarefa_Agora_Tarefa) {
      case == "Certificar trânsito em julgado - Definir data":
        if (!web.exists(obj.tarefaTxtDtTransito)) {
          return
        }

        // Data Trânsito Rápida (aviso do formulário da tarefa)
        var t_Str1 = ""
        try "LerAvisoTransito" onError="ignore" {
          t_Str1 = web.read(obj.tarefaTxtDtTransito, atributo="ownText")
        }
        t_Str1 = regex.parse(t_Str1, "\\d{2}/\\d{2}/\\d{4}", 0)

        // Garantir Autos Digitais abertos
        if (!tab.isAlive(this.tab_AutosAgora)) {
          this._Processo_Agora_Autos = this._Processo_Agora_Listagem
          try "AbrirAutosTransito" onError="ignore" {
            web.click(obj.tarefaLerAutosBnt, timeoutMs=60000)
          }
          this.autosDocsAbrir()
        }
        this.checkagem()
        if (!tab.isAlive(this.tab_AutosAgora) || !this.v_Checagem_OK) {
          this.v_ModAuto_OK = false
          return
        }

        // Verificar existência de Sentença/Audiência e ausência de Recurso/Trânsito posterior
        var t_Str2 = ""
        var t_Str3 = ""
        var t_Str4 = ""
        var t_Str5 = ""

        tab.on(this.tab_AutosAgora) {
          this.v_TimeLineX = "(Sentença|Audiência)"
          try "LerSentenca" onError="ignore" {
            t_Str2 = web.read(obj.autosDocTimeLine, atributo="ownText")
          }
        }
        if (isBlank(t_Str2)) {
          this.v_ModAuto_OK = false
          return
        }
        t_Str2 = regex.parse(t_Str2, "^\\d+", 0)

        tab.on(this.tab_AutosAgora) {
          this.v_TimeLineX = "(Recurso|Embargos|Agravo|Trânsito em Julgado)"
          try "LerRecurso" onError="ignore" {
            t_Str3 = web.read(obj.autosDocTimeLine, atributo="ownText")
          }
        }
        if (!isBlank(t_Str3)) {
          t_Str3 = regex.parse(t_Str3, "^\\d+", 0)
          // ID do recurso/trânsito posterior à sentença? Aborta automação
          if (toNumber(t_Str2) < toNumber(t_Str3)) {
            this.v_ModAuto_OK = false
            return
          }
        }

        // Se t_Str1 já for válida e <= hoje (DateDiff >= 0), usa diretamente; senão calcula via Autos
        var dt1 = !isBlank(t_Str1) ? date.parse(t_Str1, "dd/MM/yyyy", "pt-BR") : null
        var valorOkDireto = !isBlankOrError(dt1) && (date.diff(dt1, date.today(), "days") >= 0)

        if (!valorOkDireto) {
          tab.on(this.tab_AutosAgora) {
            this.v_TimeLineX = "Juntado(?!.*SISTEMA)"
            try "LerDocJuntado" onError="ignore" {
              t_Str4 = web.read(obj.autosDocJuntado, atributo="ownText")
            }
            this.v_TimeLineX = "(Decorrido Prazo de)"
            try "LerDecorridoPrazo" onError="ignore" {
              t_Str5 = web.read(obj.autosFaseTimeLine, atributo="ownText")
            }
          }
          t_Str4 = regex.parse(t_Str4, "\\d{2}/\\d{2}/\\d{4}", 0)
          t_Str5 = regex.parse(t_Str5, "\\d{2}/\\d{2}/\\d{4}", 0)

          var dt4 = !isBlank(t_Str4) ? date.parse(t_Str4, "dd/MM/yyyy", "pt-BR") : null
          var dt5 = !isBlank(t_Str5) ? date.parse(t_Str5, "dd/MM/yyyy", "pt-BR") : null

          // Escolher a maior data
          if (!isBlankOrError(dt5) && (isBlankOrError(dt4) || date.compare(dt4, dt5) < 0)) {
            t_Str1 = t_Str5
          } else {
            t_Str1 = t_Str4
          }

          // Rejeitar se mais antiga que 60 dias
          var dtFinal = !isBlank(t_Str1) ? date.parse(t_Str1, "dd/MM/yyyy", "pt-BR") : null
          if (!isBlankOrError(dtFinal) && (date.diff(dtFinal, date.today(), "days") > 60)) {
            t_Str1 = ""
          }
        }

        if (!isBlank(t_Str1)) {
          web.fill(obj.tarefaInDtTransito, t_Str1, modo="replace", emulateTyping=true, unfocus=true, timeoutMs=60000)
          this.v_Movimento_MensagemExtra = "\n\nTransito em Julgado: ${t_Str1}"
          this.v_ModAuto_OK = true
        } else {
          this.v_ModAuto_OK = false
          return
        }

      case == "Revisar Sentença - Secretaria":
        if (this._Setor_Agora_Listagem != "JEF") {
          return
        }
        with lock(this.s_TopicoSintese, "exclusive") {
          web.press(obj.jefTopicoImplantarAgora, timeoutMs=60000)
          web.press(obj.jefTopicoAdicionar, timeoutMs=60000)
          web.wait(obj.jefTopicoCxIntimacao, timeoutMs=30000)
        }

      case isEmpty():
        return

      default:
        return
    }
    return
  } catch (err) {
    if (this.v_CFGSelecionar == "Loop") {
      return
    }
    var bntErro = dialog.message(
      "Erro TarefaModAuto (${err.method}:${err.line})",
      "Erro de Automação (TarefaModAuto):\n${err.method}\n${err.message}\n\nRepetir?",
      botoes="YesNo",
      padrao="Button2",
      icone="error",
      timeoutSec=10
    )
    if (bntErro == "Yes" || bntErro == "OK" || (bntErro != "Cancel" && bntErro != "No")) {
      continue InicioModAuto
    }
    return
  }
}
```

## Metodo Interno: dialogoAcaoHistorico - Montagem e Truncamento do Histórico de Movimentos
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
var procRef = isBlank(this._Processo_Agora_Tarefa) ? this._Processo_Agora_Listagem : this._Processo_Agora_Tarefa
if ((procRef != this._Processo_Agora_Autos) || isBlank(this._Processo_Agora_Autos)) {
  return
}

// Inibir histórico de movimentos repetidos ou temporários
if (!isBlank(this.v_Movimento_Selecionado)) {
  this.v_Movimento_Historico = str.trim(str.replace(this.v_Movimento_Historico, this.v_Movimento_Selecionado, ""))
}
if (!(this.v_Movimento_Selecionado in "Preparar comunicação e outros expedientes")) {
  this.v_Movimento_Historico = str.trim(str.replace(this.v_Movimento_Historico, "Preparar comunicação e outros expedientes", ""))
}

// Consultar na tabela se o movimento permite histórico
if (this.v_Historico) {
  var regsHist = table.tabelaMenuMovimentos.search("Movimento_Selecionado", this.v_Movimento_Selecionado, modo="contem", filtro={ Habilitado: true })
  var regHist = table.tabelaMenuMovimentos.first(regsHist)
  var permHist = !isBlankOrError(regHist) ? coalesce(regHist.Historico, true) : true
  this.v_Historico = permHist && !(isBlank(this.v_Movimento_Selecionado) || (str.left(this.v_Movimento_Selecionado, 1) in ">") || ("Próximo Processo" in this.v_Movimento_Selecionado) || ("Reload" in this.v_Movimento_Selecionado))
}

// Normalizar quebras de linha e limitar por c_Mov_NHistExtra
this.v_Movimento_Historico = regex.replace(this.v_Movimento_Historico, "\\n\\n+", "\n", escapes=true)
if (!isBlank(this.v_Movimento_Historico)) {
  var linhasHist = str.split(this.v_Movimento_Historico, "\n")
  var linhasLim = []
  var idx = 0
  for (var l in linhasHist) {
    var lt = str.trim(l)
    if (!isBlank(lt) && idx <= this.c_Mov_NHistExtra) {
      linhasLim = linhasLim + [lt]
      idx = idx + 1
    }
  }
  this.v_Movimento_Historico = str.join(linhasLim, "\n")
}

if ("Intimação" in this.v_Movimento_Selecionado) {
  this.v_Historico = false
  this.v_Movimento_Primeiro = "${this.v_Movimento_Selecionado}\n"
} else if (isBlank(this.v_Movimento_Selecionado) || ("Próximo Processo" in this.v_Movimento_Selecionado)) {
  this.v_Historico = false
  this.v_Movimento_Primeiro = ""
} else if (this.v_Historico) {
  this.v_Movimento_Historico = !isBlank(this.v_Movimento_Historico) ? "${this.v_Movimento_Selecionado}\n${this.v_Movimento_Historico}" : this.v_Movimento_Selecionado
  this.v_Movimento_Primeiro = ""
} else {
  this.v_Movimento_Primeiro = "${this.v_Movimento_Selecionado}\n"
}

if (this.v_PrazosEmAberto_Existe) {
  this.v_Movimento_Primeiro = "Aguardar prazos em aberto\n${this.v_Movimento_Primeiro}\n"
}

this.v_Movimento_Ultimo = ""
if (this.v_CFGSelecionar == "Sequencial") {
  this.v_Movimento_Ultimo = ">>> Processo Sequencial ##º ? >>>\n"
}
```

## Metodo Interno: dialogoLoop - Alerta de Documento Não Lido (Petição) em Modo Loop
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_CFGSelecionar != "Loop") {
  return
}
if (this._Unread_Agora_Autos && this.v_CFGPrimeiroPlano) {
  try "LoopPeticaoNaoLida" onError="ignore" {
    var bntLoop = dialog.message(
      "Atenção - Documento não lido:",
      "Documento não lido (PETIÇÃO)!\nAutos Agora: <${this._Processo_Agora_Autos}>\n\nMovimentar?",
      botoes="YesNo",
      padrao="Button2",
      icone="warning",
      timeoutSec=30
    )
    if ((bntLoop != "Yes" && bntLoop != "OK") || bntLoop == "Cancel" || bntLoop == "No") {
      this.v_CFGMarcarLidosDocsAutos = false
      this.v_ContadorProcSequencial = this.v_ContadorProcSequencial + 1
      this.v_Movimento_OK = false
    } else if (tab.isAlive(this.tab_AutosAgora)) {
      tab.on(this.tab_AutosAgora) {
        web.press(obj.autosMarcarLidos, timeoutMs=1000)
      }
      this._Unread_Agora_Autos = false
    }
    if (tab.isAlive(this.tab_AutosAgora)) {
      tab.close(this.tab_AutosAgora)
      this.tab_AutosAgora = null
      this._Processo_Agora_Autos = ""
    }
  }
}
```

## Metodo Interno: dialogoAcao - Escolha do Movimento, Foco e Filtro de Comandos
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_Checagem_OK) {
  this.checkagem()
}
if (!this.v_Checagem_OK) {
  return
}

var pularDialogoParaFiltro = false
if (this.v_CFGSelecionar == "Loop" && !isBlank(this.v_Movimento_Selecionado)) {
  this.dialogoLoop()
  pularDialogoParaFiltro = true
}

if (!pularDialogoParaFiltro) {
  // Sinalizar na janela dos Autos que tudo está pronto e aguardar foco na janela principal
  if (this.v_CFGPrimeiroPlano && (this.v_CFGSelecionar != "Loop")) {
    try "Exibir-Timestamp" onError="ignore" {
      if (tab.isAlive(this.tab_AutosAgora)) {
        var procSinal = isBlank(this._Processo_Agora_Listagem) ? this._Processo_Agora_Tarefa : this._Processo_Agora_Listagem
        tab.on(this.tab_AutosAgora) {
          web.fill(obj.autosPesquisa, procSinal, modo="replace", emulateTyping=false, unfocus=false, timeoutMs=2000)
        }
      }
    }
    if (host.hasCapability("window_focus")) {
      host.window.waitFocus("· Justiça Federal da 1ª Região", timeoutMs=0)
    }
  }

  // Alerta de prazo em aberto
  if (this.v_PrazosEmAberto_Existe) {
    var bntPrazo = dialog.message(
      "Atenção - Prazo em Aberto:",
      "Prazo em Aberto!\nAutos Agora: <${this._Processo_Agora_Tarefa}>\n\nAguardar prazo?",
      botoes="YesNo",
      padrao="Button2",
      icone="warning",
      timeoutSec=30
    )
    // Paridade PAD: executa segunda fase de prazosFases (Não aguardar prazo) exceto se cancelado explicitamente
    if (bntPrazo != "Cancel") {
      this.prazosFases()
    }
  }

  if (this.v_CFGSelecionar == "Silente") {
    return
  }

  this.dialogoAcaoHistorico()

  // Montar lista explícita exatamente na ordem do PAD
  var itensDialogo = []
  for (var l1 in str.split("${this.v_Movimento_Primeiro}\n${this.v_Movimento_Historico}", "\n")) {
    var t1 = str.trim(l1)
    if (!isBlank(t1)) {
      itensDialogo = itensDialogo + [t1]
    }
  }
  itensDialogo = itensDialogo + this.c_Tab_ListaMovimentos
  itensDialogo = itensDialogo + [">----------------"]
  if (!isBlank(this.v_Movimento_Selecionado)) {
    itensDialogo = itensDialogo + ["= ${this.v_Movimento_Selecionado}"]
  }
  if (!isBlank(this.v_Movimento_Ultimo)) {
    itensDialogo = itensDialogo + ["= ${str.trim(this.v_Movimento_Ultimo)}"]
  }
  itensDialogo = itensDialogo + ["= >>> Primeiro Processo <<<", "= >>> Configuração <<<"]

  var resSel = dialog.select(
    "Movimentar Processo:",
    "${this.v_ContadorProcSequencial + 1}  : ${this._Processo_Agora_Autos}${this.v_Movimento_MensagemExtra}",
    itens=itensDialogo,
    allowEmpty=false,
    topMost=true
  )

  if (!this.v_CFGPrimeiroPlano && (this.v_CFGSelecionar != "Loop")) {
    if (host.hasCapability("keyboard_shortcut")) {
      host.keyboard.switchPreviousTab()
    }
  }

  this.v_Movimento_Selecionado = str.trim(resSel.value)
  this.v_Movimento_Selecionado = regex.replace(this.v_Movimento_Selecionado, "^((?:[^\\s\\)\\]]*[\\]\\)])|(?:[^\\p{L}\\p{N}\\s]\\S*\\s)\\s*)", "", ignoreCase=false)

  if ((resSel.button != "Yes" && resSel.button != "OK") || resSel.button == "Cancel" || resSel.button == "No") {
    this.v_inConfig = true
    this.v_Movimento_Selecionado = ""
    this.v_ContadorProcSequencial = 0
    this._Processo_Agora_Listagem = ""
    return
  }
}

// FiltroMovSelecionado
this.v_Movimento_OK = false
switch (this.v_Movimento_Selecionado) {
  case contains("Sair", ignoreCase=true):
    exit(0, "Encerrado pelo operador")
  case contains("Configuração", ignoreCase=true):
    this.v_inConfig = true
  case contains("Sequencial ##", ignoreCase=true):
    this.dialogoStartTarefa()
  case contains("Primeiro Processo", ignoreCase=true):
    web.fill(obj.listagemPesquisaTxt, "", modo="replace", emulateTyping=true, unfocus=true, timeoutMs=60000)
    try "ResetPrimeiroProc" onError="ignore" {
      web.press(obj.listagemPesquisaBnt, timeoutMs=60000)
    }
    this.v_ContadorProcSequencial = 0
  case contains("Próximo Processo", ignoreCase=true), contains("Reload", ignoreCase=true), == "Aguardar prazos em aberto", isEmpty(), startsWith(">", ignoreCase=true):
    this.v_Movimento_OK = false
  default:
    this.v_Movimento_OK = true
}
```

## Metodo Interno: encaminharBnt - Abrir Menu, Clicar na Transição e Aguardar Nova Tarefa
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
with lock(this.s_DomPainelTarefas, "exclusive") {
  tab.on(this.tab_Principal) {
    loop Erro_Retry {
      checkStop()
      web.click(obj.tarefaEncaminharBnt, timeoutMs=30000)
      this.getInfoProcessoTarefa()

      var menuEncontrado = false
      try "EsperarItemMenu" {
        web.wait(obj.tarefaEncaminharMenu, timeoutMs=15000)
        menuEncontrado = web.exists(obj.tarefaEncaminharMenu)
      } catch (err) {
        menuEncontrado = false
      }

      if (menuEncontrado) {
        try "ClicarItemMenu" {
          web.click(obj.tarefaEncaminharMenu, timeoutMs=15000)
          this.aguardarNovaTarefa()
          return
        } catch (err) {
          menuEncontrado = false
        }
      }

      // Erro_Menu
      if (this.v_CFGSelecionar == "Loop") {
        return
      }
      var bntRetry = dialog.message(
        "Repetir Tentativa de Menu não encontrado?",
        "${this.v_Movimento_Selecionado}\n\n${this.v_Movimento_SelecionadoX}",
        botoes="RetryCancel",
        padrao="Button1",
        icone="question",
        timeoutSec=10
      )
      if (bntRetry == "Retry") {
        // Fecha o menu atual antes de reabrir no próximo ciclo (paridade PAD)
        try "FecharMenuAntesRetry" onError="ignore" {
          web.click(obj.tarefaEncaminharBnt, timeoutMs=30000)
        }
        continue Erro_Retry
      }
      this.v_Movimento_SelecionadoX = ""
      return
    }
  }
}
```

## Metodo Interno: movimentarMenuEncaminhar - Execução de Comandos Múltiplos (;), Macros de Intimação (,) e Aprendizado
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (!this.v_Movimento_OK) {
  return
}

for (var cmdBruto in str.split(this.v_Movimento_Selecionado, ";")) {
  this.v_Movimento_SelecionadoX = ""
  if (str.indexOf(cmdBruto, ",") >= 0) {
    // Comando composto com vírgula (Macro de Intimação)
    var t_Str5 = str.trim(cmdBruto)
    t_Str5 = regex.replace(t_Str5, "^((?:[^\\s\\)\\]]*[\\]\\)])|(?:[^\\p{L}\\p{N}\\s]\\S*\\s)\\s*)", "", ignoreCase=false)
    var posEsp = str.indexOf(t_Str5, " ")
    var t_Resto = posEsp >= 0 ? str.trim(str.slice(t_Str5, posEsp + 1)) : ""
    t_Str5 = posEsp >= 0 ? str.trim(str.left(t_Str5, posEsp)) : t_Str5

    for (var subIntima in str.split(t_Resto, ",")) {
      var itemLimpo = str.trim(subIntima)
      var p1 = str.indexOf(itemLimpo, " ")
      var t_Tipo = p1 >= 0 ? str.trim(str.left(itemLimpo, p1)) : itemLimpo
      var t_Resto2 = p1 >= 0 ? str.trim(str.slice(itemLimpo, p1 + 1)) : ""
      var p2 = str.indexOf(t_Resto2, " ")
      var t_Parte = p2 >= 0 ? str.trim(str.left(t_Resto2, p2)) : t_Resto2
      var t_Prazo = p2 >= 0 ? str.trim(str.slice(t_Resto2, p2 + 1)) : ""

      if (str.startsWith(t_Str5, "Intima")) {
        if ((this._Tarefa_Agora_Tarefa != "Escolher rotina de comunicações e outros expedientes") && (this._Tarefa_Agora_Tarefa != "Escolher expediente padrão e prazo")) {
          this.v_Movimento_SelecionadoX = "Preparar nova comunicação ou expedientes"
          this.encaminharBnt()
        }
        if (this._Tarefa_Agora_Tarefa == "Escolher rotina de comunicações e outros expedientes") {
          if (t_Tipo in "DJEN") {
            this.v_Movimento_SelecionadoX = "Rotina Expedientes.*PADRÃO - DJEN.*- assinados pelo sistema"
          } else if (t_Tipo in "SISTEMA") {
            this.v_Movimento_SelecionadoX = "Rotina Expedientes.*PADRÃO - assinados pelo sistema"
          }
          this.encaminharBnt()
        }
        if (this._Tarefa_Agora_Tarefa == "Escolher expediente padrão e prazo") {
          if (t_Tipo in "DJEN") {
            this.v_Movimento_SelecionadoX = "Intimação.*${t_Parte}.*${t_Prazo}"
            this.v_Movimento_SelecionadoX = str.replace(this.v_Movimento_SelecionadoX, "Autor", "POLO ATIVO", ignoreCase=true)
            this.v_Movimento_SelecionadoX = str.replace(this.v_Movimento_SelecionadoX, "Réu", "POLO PASSIVO", ignoreCase=true)
          } else if (t_Tipo in "SISTEMA") {
            if (!(t_Parte in "MPF")) {
              this.v_Movimento_SelecionadoX = "Intimação.*Sistema.*${t_Parte}.*${t_Prazo}"
            } else {
              this.v_Movimento_SelecionadoX = "Intimação.*${t_Parte}.*Sistema.*${t_Prazo}"
            }
          }
          this.encaminharBnt()
        }
      }
    }
  } else {
    // Movimento simples (ou etapa de comando separado por ';')
    this.v_Movimento_SelecionadoX = str.trim(cmdBruto)
    this.encaminharBnt()

    var regsMov = table.tabelaMenuMovimentos.search("Movimento_Selecionado", this.v_Movimento_SelecionadoX, modo="contem", filtro={ Habilitado: true })
    var regMov = table.tabelaMenuMovimentos.first(regsMov)
    var v_Tarefa_Cadastrada = !isBlankOrError(regMov) ? str.trim(coalesce(regMov.Tarefa_Cadastrada, "")) : ""

    if (isBlank(v_Tarefa_Cadastrada)) {
      if (!isBlank(this._Tarefa_Agora_Listagem) && !isBlank(this._Tarefa_Agora_Tarefa) && (this._Tarefa_Agora_Tarefa != this._Tarefa_Agora_Listagem)) {
        table.tabelaMenuMovimentos.append({
          Movimento_Selecionado: this.v_Movimento_SelecionadoX,
          Tarefa_Cadastrada: this._Tarefa_Agora_Tarefa,
          VisualizarAutos: true,
          VisualizarEtiqueta: 1,
          EtiquetaTarefaTp1: true,
          EtiquetaTarefaTp2: false,
          EtiquetaTarefaTp3: false,
          VerificarPrazos: 0,
          Historico: true,
          Habilitado: true
        })
      }
    } else if (!(this._Tarefa_Agora_Tarefa in v_Tarefa_Cadastrada) && !(this._Tarefa_Agora_Tarefa in this.v_Movimento_SelecionadoX)) {
      if (this.v_CFGSelecionar == "Loop") {
        return
      }
      dialog.message(
        "Atenção - Erro no Movimento Anterior?",
        "Mov Selecionado: ${this.v_Movimento_SelecionadoX}\n\nTarefa Cadastrada: <${v_Tarefa_Cadastrada}>\nTarefa Agora: ${this._Tarefa_Agora_Tarefa}\n",
        botoes="OK",
        padrao="Button1",
        icone="error",
        timeoutSec=15
      )
    }
  }
}
```

## Metodo Interno: movimentarChk - Executar e Validar Resultado do Encaminhamento
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_Checagem_OK) {
  this.checkagem()
}
if (!this.v_Checagem_OK) {
  return
}
if (!this.v_Movimento_OK || !this.v_ModAuto_OK) {
  return
}

this.movimentarMenuEncaminhar()
web.waitGone(obj.ampulhetaTarefa, 30000)
this.getInfoProcessoTarefa()

// Conferir tarefa resultante para movimentos simples
if ((str.indexOf(this.v_Movimento_Selecionado, ",") < 0) && (str.indexOf(this.v_Movimento_Selecionado, ";") < 0)) {
  var regsChk = table.tabelaMenuMovimentos.search("Movimento_Selecionado", this.v_Movimento_Selecionado, modo="contem", filtro={ Habilitado: true })
  var regChk = table.tabelaMenuMovimentos.first(regsChk)
  var v_Tarefa_Cadastrada = !isBlankOrError(regChk) ? str.trim(coalesce(regChk.Tarefa_Cadastrada, "")) : ""

  if (isBlank(v_Tarefa_Cadastrada)) {
    if (!isBlank(this._Tarefa_Agora_Listagem) && !isBlank(this._Tarefa_Agora_Tarefa) && (this._Tarefa_Agora_Tarefa != this._Tarefa_Agora_Listagem)) {
      table.tabelaMenuMovimentos.append({
        Movimento_Selecionado: this.v_Movimento_Selecionado,
        Tarefa_Cadastrada: this._Tarefa_Agora_Tarefa,
        VisualizarAutos: true,
        VisualizarEtiqueta: 1,
        EtiquetaTarefaTp1: true,
        EtiquetaTarefaTp2: false,
        EtiquetaTarefaTp3: false,
        VerificarPrazos: 0,
        Historico: true,
        Habilitado: true
      })
    } else {
      dialog.message(
        "Atenção - Erro no Movimento Anterior?",
        "Mov Selecionado: ${this.v_Movimento_Selecionado}\n\nTarefa Cadastrada: <${v_Tarefa_Cadastrada}>\nTarefa Agora: ${this._Tarefa_Agora_Tarefa}\n",
        botoes="OK",
        padrao="Button1",
        icone="error",
        timeoutSec=60
      )
    }

    if (!(this._Tarefa_Agora_Tarefa in v_Tarefa_Cadastrada) && !(this._Tarefa_Agora_Tarefa in this.v_Movimento_Selecionado)) {
      if (web.exists(obj.tarefaAlertInfoTxt)) {
        web.fill(obj.listagemPesquisaTxt, "", modo="replace", emulateTyping=true, unfocus=true, timeoutMs=60000)
        try "ResetPesquisaAlerta" onError="ignore" {
          web.press(obj.listagemPesquisaBnt, timeoutMs=60000)
        }
      }
      if (this.v_CFGSelecionar == "Loop") {
        return
      }
    }
  }
}

// Conferir se o processo saiu da tarefa da listagem
if (!isBlank(this._Tarefa_Agora_Tarefa) && !isBlank(this._Tarefa_Agora_Listagem) && (this._Tarefa_Agora_Tarefa == this._Tarefa_Agora_Listagem)) {
  if (this.v_CFGSelecionar != "Loop") {
    dialog.message(
      "Atenção: Movimento Correto?",
      "Tarefa ${this._Tarefa_Agora_Tarefa}\nListagem: ${this._Tarefa_Agora_Listagem}",
      botoes="OK",
      padrao="Button1",
      icone="error",
      timeoutSec=60
    )
  }
  this.v_Movimento_OK = false
}
```

## Metodo Interno: listagemChk - Releitura e Avanço Determinístico do Contador Sequencial/Loop
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if ((this.v_CFGSelecionar != "Sequencial") && (this.v_CFGSelecionar != "Loop")) {
  return
}

this.v_ContadorProcSequencialX = this.v_ContadorProcSequencial
this.getInfoProcessoListagem()

if (isBlank(this._Processo_Agora_Listagem)) {
  this.v_inConfig = true
} else if (this._Processo_Agora_Listagem == this._Processo_Agora_Tarefa) {
  this.v_ContadorProcSequencial = this.v_ContadorProcSequencial + 1
  this._Processo_Agora_Listagem = ""
  if ((this.v_ContadorProcSequencial > this.v_ContadorProcSequencialMax) && (this.v_ContadorProcSequencialMax != 0)) {
    this.v_inConfig = true
  }
}
```