/* ============================================================================
 * Addon: JusGovBR
 * Origem: automate
 * Escopo: contexto_unico
 * Data: 06/12/2026 00:37:07
 * Hash: 1b876acf37072083e388b388d0059dbd
 * ============================================================================ */
## Globais Compartilhadas
| Nome | Tipo | Valor Inicial | Semaforo | Permissoes | Descricao |
| :--- | :--- | :--- | :--- | :--- | :--- |
| g_ProcessoAtivoGlobal | string | - | rwlock_intent | 1 | Numero CNJ ativo sincronizado entre contextos e guias |

# Contexto: Pje1g-Trf1-Completo - PJe 1o Grau TRF1 (Base + PAD Otimizado Reativo)

- canal: beta
- habilitado: true
- configuracaoInicial: cfg_inicial
- urlsBase: https://pje1g.trf1.jus.br/ | https://pje1gbeta.trf1.jus.br/
- escopoExecucao: global_browser
- permitirExecucoesParalelas: false
- modoPartida: manual_guia
- dominiosAutoAtivacao: https://pje1g.trf1.jus.br/* | https://pje1gbeta.trf1.jus.br/*

## Propriedades e Estado Inicial
| Variavel | Tipo | Valor Inicial |
| :--- | :--- | :--- |
| _Classe_Agora_Tarefa | string | - |
| _Processo_Agora_Autos | string | - |
| _Processo_Agora_Listagem | string | - |
| _Processo_Agora_Tarefa | string | - |
| _Setor_Agora_Listagem | string | - |
| _Setor_Agora_Tarefa | string | - |
| _Tarefa_Agora_Listagem | string | - |
| _Tarefa_Agora_Tarefa | string | - |
| _Tarefa_Antes_Listagem | string | - |
| c_Listagem_Mask | string | ^\[(.*?)\]\s*(.*)$ |
| c_Mov_NHistExtra | number | 5 |
| c_NomeUsuario | string | Silmar |
| c_Processo_Mask | string | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) |
| c_Tarefa_Mask | string | ^(.*?)\s+(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}).*?\[(.*?)\]\s*(.*)$ |
| v_AvancarContador | boolean | true |
| v_CFGCheckagemEstrita | boolean | false |
| v_CFGEtiquetaAuto | boolean | true |
| v_CFGEtiquetaControleExcludente | boolean | false |
| v_CFGEtiquetaEntrada | boolean | false |
| v_CFGEtiquetaSaida | boolean | true |
| v_CFGEtqtListaIncluir1 | string | - |
| v_CFGEtqtListaIncluir2 | string | - |
| v_CFGEtqtListaRemoverTp0Txt | string | [A] Decisão CNJ - Prazo Suspenso AGU |
| v_CFGEtqtListaRemoverTp1Lista | string | .?A.? Contestação\|.?A.? Réplica\|.?A.? Convertido\|.?A.? Aditamento\|.?A.? Emenda\|Análise Tutela\|Aguardando Assinatura |
| v_CFGEtqtListaRemoverTp2Lista | string | Citar\|Intimar\|Notificar\|Concluir\|Correções\|Homologar\|Proposta\|Ap(o\|ó)s |
| v_CFGEtqtListaRemoverTp3Lista | string | Dist\.\|Perit(o\|a)\|Evoluir\|Expedir\|Minutar\|Analisar\|Designar\|Arquivar\|Certificar\|Remeter\|Reme(ç\|c)a Necess(á\|a)ria\|laudo\|pauta\|correç\|pedido\|prevenção\|multirão\|perícia\|suspens\|impugna |
| v_CFGMarcarLidosDocsAutos | boolean | true |
| v_CFGPrazosEmAbertoAguardar | boolean | false |
| v_CFGPrazosEmAbertoVerf | boolean | false |
| v_CFGPrimeiroPlano | boolean | true |
| v_CFGSelecionar | string | Sequencial |
| v_Checagem_OK | boolean | false |
| v_ContadorProcSequencial | number | 0 |
| v_ContadorProcSequencialMax | number | 0 |
| v_ContadorProcSequencialX | number | 0 |
| v_EtiquetaEntrada | string | - |
| v_EtiquetaSaida | string | - |
| v_EtiquetaTarefaTp1 | boolean | true |
| v_EtiquetaTarefaTp2 | boolean | false |
| v_EtiquetaTarefaTp3 | boolean | false |
| v_Historico | boolean | true |
| v_ModAuto_OK | boolean | true |
| v_Movimento_Historico | string | - |
| v_Movimento_MensagemExtra | string | - |
| v_Movimento_OK | boolean | false |
| v_Movimento_Primeiro | string | >>> Próximo Processo >>> |
| v_Movimento_Selecionado | string | - |
| v_Movimento_SelecionadoX | string | - |
| v_Movimento_Sugerido | string | - |
| v_Movimento_Ultimo | string | - |
| v_PrazosEmAberto_Existe | boolean | false |
| v_ProcessosIguais | boolean | false |
| v_VerificarPrazos | number | 0 |
| v_VisualizarAutos | boolean | true |
| v_VisualizarEtiqueta | number | 1 |
| v_inConfig | boolean | true |

## Variaveis Internas com Semaforo
| Nome | Tipo | Semaforo | Permissoes | EsperaSeg | Descricao |
| :--- | :--- | :--- | :--- | :--- | :--- |
| s_TopicoSintese | boolean | mutex | 1 | 5 | Evita abertura simultanea duplicada do modal Intimacao INSS |
| s_Etiquetas | boolean | mutex | 1 | 5 | Serializa inclusao e remocao de etiquetas no popover |

## Vinculos de Variaveis DOM
| Variavel | Objeto | Indice | Propriedade | Eventos | AoMudarRotina | Regex |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Var_Listagem-Setor | Obj_Nome-Tarefa | 1 | Text | auto | - | ^\[(.*?)\] |
| Var_Listagem-Tarefa | Obj_Nome-Tarefa | 1 | Text | auto | - | ^\[.*?\]\s*(.*)$ |
| Var_Selecionado-Processo | Obj_Tarefa-Dados | 1 | Text | auto | - | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) |
| Var_Selecionado-Processo_Tipo | Obj_Tarefa-Dados | 1 | Text | auto | - | ^([A-Za-zÀ-ÿ0-9]+)\s+\d{7}- |
| Var_Selecionado-Setor | Obj_Tarefa-Dados | 1 | Text | auto | - | \[(.*?)\] |
| Var_Selecionado-Tarefa | Obj_Tarefa-Dados | 1 | Text | auto | - | \[.*?\]\s*(.*)$ |
| Var_Autos-Processo | Obj_Autos | 1 | Text | auto | - | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) |
| Var_Autos-Tipo | Obj_Autos | 1 | Text | auto | - | ^([A-Za-zÀ-ÿ0-9]+)\s+\d{7}- |
| Var_ForadoAr | Obj_ForadoAr | 1 | Text | auto | - | - |

## Globais Associadas por Apelido
| Apelido Local | Global Origem |
| :--- | :--- |
| al_ProcessoGlobal | g_ProcessoAtivoGlobal |

## Telas e Dialogos Compactos

### Tela: cfg_inicial - Parametros Iniciais
- compacta: true
- botoes: Automatizar | Etiquetas... | Silente | Cancelar
| Variavel | Tipo | Rotulo | Opcoes | Grupo |
| :--- | :--- | :--- | :--- | :--- |
| v_CFGSelecionar | select | Como selecionar o processo? | Silente, Manual, Visivel, Sequencial, Loop | Execucao |
| v_CFGPrimeiroPlano | checkbox | Escolher Movimentacao na Janela Principal? | - | Execucao |
| v_CFGMarcarLidosDocsAutos | checkbox | Ao ler autos, marcar documentos como Lidos? | - | Autos |
| v_CFGPrazosEmAbertoVerf | checkbox | Verificar Prazos em Aberto? | - | Prazos |
| v_CFGPrazosEmAbertoAguardar | checkbox | Acionar Aguardar Prazos Automaticamente? | - | Prazos |
| v_CFGEtiquetaAuto | checkbox | Aplicar Regras Automaticas de Etiquetas? | - | Etiquetas |
| v_CFGCheckagemEstrita | checkbox | Checagem Estrita (Listagem x Tarefa x Autos)? | - | Seguranca |

### Tela: cfg_etiquetas - Parametros de Etiquetas (Tp0..Tp3)
- compacta: true
- botoes: Salvar | Voltar
| Variavel | Tipo | Rotulo | Opcoes | Grupo |
| :--- | :--- | :--- | :--- | :--- |
| v_CFGEtqtListaRemoverTp0Txt | text | Remover Tp0 (sempre) | - | Remocao |
| v_CFGEtqtListaRemoverTp1Lista | text | Remover Tp1 (regex) | - | Remocao |
| v_CFGEtqtListaRemoverTp2Lista | text | Remover Tp2 (regex) | - | Remocao |
| v_CFGEtqtListaRemoverTp3Lista | text | Remover Tp3 (regex) | - | Remocao |
| v_CFGEtqtListaIncluir1 | text | Incluir 1 (rapida) | - | Inclusao |
| v_CFGEtqtListaIncluir2 | text | Incluir 2 (texto ;) | - | Inclusao |
| v_CFGEtiquetaEntrada | checkbox | Marcar Etiqueta de Entrada | - | Controle |
| v_CFGEtiquetaSaida | checkbox | Marcar Etiqueta de Saida | - | Controle |
| v_CFGEtiquetaControleExcludente | checkbox | Entrada/Saida excludentes? | - | Controle |

## Subtelas, Subframes & Estados
| ID | Tipo | Pai | Nome | Rotas | Excluir Rotas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Win_Painel-Interno | janela | - | Win_Painel-Interno | /pje/ng2/dev.seam#/painel-usuario-interno* | - |
| Win_Consulta-Processo | janela | Win_Painel-Interno | Win_Consulta-Processo | /pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam?, /pje/Processo/ConsultaProcesso/Detalhe/* | - |
| Win_Frame-Tarefa | iframe | Win_Painel-Interno | Win_Frame-Tarefa | /pje/Processo/movimentar.seam?, /pje/Processo/movimentar.seam*, /pje/Processo/* | *listAutosDigitais.seam* |

### Estados Declarativos das Subtelas
| Subtela | ID Estado | Variavel | Fonte | Objeto | Regex | Grupo |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Win_Painel-Interno | est_setor_listagem | _Setor_Agora_Listagem | objeto_dom | Obj_Nome-Tarefa | ^\[(.*?)\]\s*(.*)$ | 1 |
| Win_Painel-Interno | est_tarefa_listagem | _Tarefa_Agora_Listagem | objeto_dom | Obj_Nome-Tarefa | ^\[(.*?)\]\s*(.*)$ | 2 |
| Win_Painel-Interno | est_proc_tarefa | _Processo_Agora_Tarefa | objeto_dom | Obj_Tarefa-Dados | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | 1 |
| Win_Painel-Interno | est_tarefa_proc | _Tarefa_Agora_Tarefa | objeto_dom | Obj_Tarefa-Dados | \[.*?\]\s*(.*)$ | 1 |
| Win_Consulta-Processo | est_proc_autos | _Processo_Agora_Autos | objeto_dom | Obj_Autos | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | 1 |

### Subframes & Regioes
| Subtela | ID Regiao | Tipo | Nome | Seletor |
| :--- | :--- | :--- | :--- | :--- |
| Win_Painel-Interno | reg_ngframe | iframe | Iframe Principal Angular (ngFrame) | iframe#ngFrame |
| Win_Painel-Interno | reg_listagem | div | Painel Lateral de Listagem | #divProcessosTarefa, #processosTarefa |
| Win_Painel-Interno | reg_frame_tarefas | div | Cabecalho e Barra da Tarefa | #frameTarefas |
| Win_Frame-Tarefa | reg_frame_tarefa | iframe | Iframe Interno da Tarefa | iframe#frame-tarefa |
| Win_Consulta-Processo | reg_timeline | div | Timeline dos Autos Digitais | #divTimeLine |

## Objetos DOM
| ID | Subtela | Tipo | Seletor | Descricao |
| :--- | :--- | :--- | :--- | :--- |
| Obj_ForadoAr | Win_Painel-Interno | CSS | #overlay-servico-1 | Sistema Fora do Ar (overlay topo) |
| Obj_Nome-Tarefa | Win_Painel-Interno | CSS | span.nome-tarefa | Lado Esquerdo: Nome da Tarefa na Listagem |
| Obj_Nome-Tarefa | Win_Painel-Interno | CSS | .nome-tarefa | Lado Esquerdo: Nome da Tarefa (fallback Base) |
| Obj_Tarefa-Dados | Win_Painel-Interno | CSS | #frameTarefas a.processo-publico | Lado Direito: Cabecalho do Processo Selecionado |
| Obj_Tarefa-Dados | Win_Painel-Interno | CSS | .processo-publico | Lado Direito: Processo (fallback Base) |
| Obj_BntAutos | Win_Painel-Interno | CSS | #frameTarefas button[tooltip="Autos"] | Lado Direito: Botao Ler Autos (tooltip nativo) |
| Obj_BntAutos | Win_Painel-Interno | CSS | #frameTarefas button.btn-primary:has(i.fa-book) | Lado Direito: Botao Ler Autos (icone fa-book) |
| Obj_BntAutos | Win_Painel-Interno | CSS | #frameTarefas > * > div.col-md-5.btn-toolbar:nth-of-type(4) > button.btn.btn-sm:nth-of-type(3) > i.fa.fa-book | Lado Direito: Botao Ler Autos (fallback Base) |
| Obj_Listagem-PesquisaTxt | Win_Painel-Interno | CSS | input#inputPesquisaTarefas | Listagem: Campo Pesquisa |
| Obj_Listagem-PesquisaTxt | Win_Painel-Interno | CSS | #divProcessosTarefa input[name="inputPesquisaTarefas"] | Listagem: Campo Pesquisa (fallback) |
| Obj_Listagem-PesquisaBnt | Win_Painel-Interno | CSS | #divProcessosTarefa button[title="Pesquisar"] | Listagem: Botao Pesquisar |
| Obj_Listagem-Paginador | Win_Painel-Interno | CSS | #processosTarefa p-paginator p-dropdown label | Listagem: Paginador (Processos) |
| Obj_Listagem-Paginador | Win_Painel-Interno | CSS | #agrupador-etiqueta-aberta p-paginator p-dropdown label | Listagem: Paginador (Etiquetas) |
| Obj_Listagem-Paginador | Win_Painel-Interno | CSS | p-paginator .ui-paginator-pages a.ui-paginator-page | Listagem: Paginas do Paginador (fallback) |
| Obj_Listagem-ProcessoItem | Win_Painel-Interno | CSS | #processosTarefa a.selecionarProcesso:eq(${v_ContadorProcSequencialX}) span.tarefa-numero-processo | Listagem: Card do Processo #o (Processos) |
| Obj_Listagem-ProcessoItem | Win_Painel-Interno | CSS | #agrupador-etiqueta-aberta a.selecionarProcesso:eq(${v_ContadorProcSequencialX}) span.tarefa-numero-processo | Listagem: Card do Processo #o (Etiquetas) |
| Obj_Listagem-ProcessoItem | Win_Painel-Interno | CSS | a.selecionarProcesso:eq(${v_ContadorProcSequencialX}) span.tarefa-numero-processo | Listagem: Card do Processo #o (fallback geral) |
| Obj_Ampulheta-Listagem | Win_Painel-Interno | CSS | #divProcessosTarefa mat-progress-spinner | Spinner da Listagem |
| Obj_Ampulheta-Tarefa | Win_Painel-Interno | CSS | #conteudoTarefa mat-progress-spinner | Spinner da Tarefa |
| Obj_Ampulheta-NotificacaoEtqt | Win_Painel-Interno | CSS | simple-notifications .simple-notification | Toast de Notificacao de Etiquetas |
| Obj_Tarefa-EncaminharBnt | Win_Painel-Interno | CSS | button#btnTransicoesTarefa | Tarefa: Botao Encaminhar |
| Obj_Tarefa-EncaminharBnt | Win_Painel-Interno | CSS | #frameTarefas button[tooltip="Encaminhar para..."] | Tarefa: Botao Encaminhar (fallback) |
| Obj_Tarefa-EncaminharMenu | Win_Painel-Interno | CSS | ul.dropdown-transicoes > li > a | Tarefa: Itens do Menu Encaminhar |
| Obj_Tarefa-EncaminharMenu | Win_Painel-Interno | CSS | ul[aria-labelledby="btnTransicoesTarefa"] > li > a | Tarefa: Itens do Menu Encaminhar (fallback) |
| Obj_Etiqueta-Bnt | Win_Painel-Interno | CSS | button#btn-gerenciar-etiquetas | Tarefa: Botao Gerenciar Etiquetas |
| Obj_Etiqueta-Bnt | Win_Painel-Interno | CSS | #frameTarefas button[tooltip="Etiquetas do processo"] | Tarefa: Botao Gerenciar Etiquetas (fallback) |
| Obj_Etiqueta-Atuais | Win_Painel-Interno | CSS | #frameTarefas span.icon-desvincular-tag[title^="Excluir etiqueta"] | Tarefa: Botao X de Etiquetas Atuais (somente cabecalho direito) |
| Obj_Etiqueta-Atuais | Win_Painel-Interno | CSS | #frameTarefas span[title*="Excluir etiqueta"] | Tarefa: Etiquetas Atuais (fallback) |
| Obj_Etiqueta-PesquisaTxt | Win_Painel-Interno | CSS | input#pje-mais-r-pesquisaEtiquetas | Tarefa: Campo Busca Etiqueta (PJe+R) |
| Obj_Etiqueta-PesquisaTxt | Win_Painel-Interno | CSS | input[name="itPesquisarEtiquetas"] | Tarefa: Campo Busca Etiqueta (nativo PJe) |
| Obj_Etiqueta-Incluir | Win_Painel-Interno | CSS | table#pje-mais-r-tabelaEtiquetasMaisUsadas td[title^="Adicionar Etiqueta:"] | Tarefa: Inclusao Rapida PJe+R (Ultimas usadas) |
| Obj_Etiqueta-Incluir | Win_Painel-Interno | CSS | #frameTarefas table.table-etiquetas tbody tr:first-child button.check-etiqueta | Tarefa: Primeiro item da tabela nativa de etiquetas |
| Obj_Etiqueta-TabelaItens | Win_Painel-Interno | CSS | #frameTarefas table.table-etiquetas tbody tr | Tarefa: Lista nativa de etiquetas disponiveis |
| Obj_Etiqueta-PesquisaIncluir | Win_Painel-Interno | CSS | table#pje-mais-r-tabelaEtiquetasMaisUsadas td[title*="${v_EtiquetaSaida}"] | Tarefa: Etiqueta de saida nas ultimas usadas |
| Obj_Etiqueta-PesquisaIncluir | Win_Painel-Interno | CSS | #frameTarefas table.table-etiquetas tbody tr[title*="${v_EtiquetaSaida}"] td | Tarefa: Resultado Busca Etiqueta de saida na tabela |
| Obj_Autos | Win_Consulta-Processo | CSS | a.titulo-topo.titulo-topo-desktop | Autos Abertos para Leitura (titulo topo) |
| Obj_Autos | Win_Consulta-Processo | CSS | .titulo-topo | Autos Abertos para Leitura (fallback Base) |
| Obj_Autos | Win_Consulta-Processo | CSS | .titulo-topo-desktop | Autos Abertos para Leitura (fallback desktop) |
| Obj_Autos-MarcarLidos | Win_Consulta-Processo | CSS | .panel-doc-nao-lido input[value="Marcar todos como lidos"] | Autos: Botao Marcar todos como lidos |
| Obj_Autos-Pesquisa | Win_Consulta-Processo | CSS | input[id="divTimeLine:txtPesquisa"] | Autos: Campo Pesquisa Timeline |
| Obj_Autos-FaseTimeLine | Win_Consulta-Processo | CSS | [id="divTimeLine:eventosTimeLineElement"] span.texto-movimento | Autos: Movimentos na Timeline |
| Obj_Autos-DocTimeLine | Win_Consulta-Processo | CSS | [id="divTimeLine:eventosTimeLineElement"] a.tl-documento | Autos: Documentos na Timeline |
| Obj_Autos-DocTimeLine | Win_Consulta-Processo | CSS | [id="divTimeLine:eventosTimeLineElement"] a | Autos: Links na Timeline (fallback) |
| Obj_Tarefa-TxtDtTransito | Win_Frame-Tarefa | CSS | span[id*="avisoTransito"] > div | Frame: Aviso de Data de Transito em Julgado |
| Obj_Tarefa-InDtTransito | Win_Frame-Tarefa | CSS | input[class*="dataTransito"][id*="dataTransito"] | Frame: Input Data de Transito em Julgado |
| Obj_Jef-TopicoImplantarAgora | Win_Frame-Tarefa | CSS | input[id$=":checkboxEnvioImediato"] | Frame: JEF Checkbox Envio Automatico / Implantar Agora |
| Obj_Jef-TopicoImplantarAgora | Win_Frame-Tarefa | CSS | input[id*="checkboxEnvioImediato" i] | Frame: JEF Checkbox Envio Automatico (fallback) |
| Obj_Jef-TopicoAdicionar | Win_Frame-Tarefa | CSS | input[id$=":btnAdicionarItemServicoInss"] | Frame: JEF Botao ADICIONAR Topico-Sintese |
| Obj_Jef-TopicoAdicionar | Win_Frame-Tarefa | CSS | input[id*="btnAdicionarItemServicoInss" i] | Frame: JEF Botao ADICIONAR (fallback) |
| Obj_Jef-TopicoCxIntimacao | Win_Frame-Tarefa | CSS | div[id$=":modalIntimacaoInss"] | Frame: JEF Modal Intimacao INSS |
| Obj_Jef-TopicoCxIntimacao | Win_Frame-Tarefa | CSS | table[id*="modalIntimacaoInssContentTable"] | Frame: JEF Modal Intimacao INSS (fallback tabela) |
| Obj_Jef-TitularBeneficio | Win_Frame-Tarefa | CSS | select[id$=":titularBeneficio"] | Frame: Modal INSS - Titular do Beneficio |
| Obj_Jef-TipoOrdem | Win_Frame-Tarefa | CSS | select[id$=":comboboxTipoOrigem"] | Frame: Modal INSS - Tipo de Ordem |
| Obj_Jef-ServicoPrevjud | Win_Frame-Tarefa | CSS | select[id$=":comboboxServico"] | Frame: Modal INSS - Servico PREVJUD |
| Obj_Jef-TipoRepresentacao | Win_Frame-Tarefa | CSS | select[id$=":comboboxTipoRepresentacao"] | Frame: Modal INSS - Representacao |
| Obj_Jef-CpfRepresentante | Win_Frame-Tarefa | CSS | input[id$=":inputCpfRepresentante"] | Frame: Modal INSS - CPF do Representante |

## Tabela: tabelaMenuMovimentos
| EtiquetaTarefaTp1 | EtiquetaTarefaTp2 | EtiquetaTarefaTp3 | Habilitado | Historico | Movimento_Selecionado | Tarefa_Cadastrada | VerificarPrazos | VisualizarAutos | VisualizarEtiqueta |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| false | false | false | true | false | ^(.*)PADRÃO(.*)assinado(.*) pelo sistema(.*)$ | Escolher expediente padrão e prazo | 0 | true | 0 |
| false | false | false | true | true | Preparar comunicação e outros expedientes | Escolher rotina de comunicações e outros expedientes | 0 | false | 0 |
| true | false | false | true | false | - | Avaliar ato judicial URGENTE proferido | 0 | false | 1 |
| true | false | false | true | false | - | Avaliar ato judicial proferido | 0 | false | 1 |
| false | false | false | true | false | - | Triagem inicial URGENTES | -1 | true | 1 |
| false | false | false | true | false | - | Triagem inicial | -1 | true | 1 |
| false | true | false | true | false | - | Recebidos da rotina de comunicações e outros expedientes | 0 | true | 1 |
| false | true | false | true | false | - | Recebidos da rotina de comunicações e outros expedientes - com manifestação | 0 | true | 1 |
| false | false | false | true | false | Aguardar prazos em aberto | ^(.*)Aguardando prazo automático$ | 0 | true | 1 |
| false | false | false | true | true | Suspender ou sobrestar processo | Definir prazo e tipo de sobrestamento | 0 | true | 0 |
| false | false | false | true | false | Conclusão para despacho - GAB | Minutar Despacho - Gabinete | 0 | true | 0 |
| false | false | false | true | false | Conclusão para decisão - GAB | Minutar Decisão - Gabinete | 0 | true | 0 |
| false | false | false | true | false | Conclusão para julgamento - GAB | Minutar Sentença - Gabinete | 0 | true | 0 |
| true | false | false | true | true | Conclusão para despacho - SEC | Minutar Despacho - Secretaria | 0 | true | 1 |
| true | false | false | true | true | Conclusão para decisão - SEC | Minutar Decisão - Secretaria | 0 | true | 1 |
| true | false | false | true | true | Conclusão para julgamento - SEC | Minutar Sentença - Secretaria | 0 | true | 1 |
| true | false | false | true | false | - | Assinar Despacho - Gabinete | -1 | true | -1 |
| true | false | false | true | false | - | Assinar Decisão - Gabinete | -1 | true | -1 |
| false | false | false | true | false | - | Assinar Sentença - Gabinete | -1 | true | -1 |
| false | false | false | true | false | - | Assinar Despacho - Secretaria | -1 | true | 0 |
| false | false | false | true | false | - | Assinar Decisão - Secretaria | -1 | true | 0 |
| false | false | false | true | false | - | Assinar Sentença - Secretaria | -1 | true | 0 |
| true | false | false | true | false | - | Revisar Despacho - Gabinete | -1 | true | -1 |
| true | false | false | true | false | - | Revisar Decisão - Gabinete | -1 | true | -1 |
| false | false | false | true | false | - | Revisar Sentença - Gabinete | -1 | true | -1 |
| false | false | false | true | false | - | Revisar Despacho - Secretaria | -1 | true | -1 |
| false | false | false | true | false | - | Revisar Decisão - Secretaria | -1 | true | -1 |
| false | false | false | true | false | - | Revisar Sentença - Secretaria | -1 | true | -1 |
| true | false | false | true | false | - | Pendentes de análise SISBAJUD | -1 | true | 1 |
| true | false | false | true | false | - | Pendentes de análise RENAJUD | -1 | true | 1 |
| true | false | false | true | false | - | Pendentes de análise INFOJUD | -1 | true | 1 |
| true | false | false | true | false | - | Pendentes de análise - outros convênios | -1 | true | 1 |
| false | false | false | true | false | Certificar trânsito em julgado | Certificar trânsito em julgado - Definir data | -1 | true | -1 |
| false | false | false | true | false | Certificar automaticamente | Processos certificados com trânsito em julgado | -1 | false | -1 |
| false | false | false | true | false | Arquivar | Definir tipo de arquivamento | -1 | false | -1 |

## Eventos
| ID | Ativo | Categoria | Alvo | TipoEvento | Modo | Comandos | Executar1xPor | EventoPai |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Evt_Painel_TrocaProcesso | false | objeto | Obj_Tarefa-Dados | mudanca_conteudo | sequencial | pje_ao_selecionar_processo | ${Var_Selecionado-Processo} | - |
| Evt_Frame_TopicoSinteseJef | false | objeto | Obj_Jef-TopicoImplantarAgora | criacao | sequencial | pje_jef_topico_sintese | ${_Processo_Agora_Tarefa} | - |

## Metodo Primario: Cmd_VerificarIgualdadeProcessos - Verificar igualdade de processos (Base)
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- retornoSaida: v_ProcessosIguais

```jg
status("Verificando igualdade de processos...")
this.getInfoProcessoTarefa()
if (!isBlank(this.Var_Selecionado-Processo) && !isBlank(this._Processo_Agora_Listagem)) {
  this.v_ProcessosIguais = (this.Var_Selecionado-Processo == this._Processo_Agora_Listagem)
} else {
  this.v_ProcessosIguais = !isBlank(this._Processo_Agora_Tarefa) && (this._Processo_Agora_Tarefa == this._Processo_Agora_Listagem)
}
return "${v_ProcessosIguais}"
```

## Metodo Primario: main - Orquestrador Principal (Otimizado Reativo - Latencia Zero)
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
try "Startup" onError="abort" {
  this.valoresPadrao()
} catch (v_ErrStartup) {
  dialog.message("Erro Startup", "Erro ao iniciar a automacao: ${v_ErrStartup}", buttons="OK", timeout=60)
  stop("Erro Startup")
}
while (true) max=500 {
  checkStop()
  try "Main-LOOP" onError="continue" {
    this.getInfoTarefaListagem()
    this.dialogoCfg()
    this.selecionarListaAutos()
    // Prioridade t=0: abrir Autos Digitais imediatamente para o operador ler
    this.autosDocsAbrir()
    // Segundo plano em paralelo enquanto operador le os autos (concorrencia estruturada)
    parallel(mode="allSettled", timeoutMs=25000) {
      branch {
        this.autosDocsFechar()
      }
      branch {
        this.etiquetaTarefas()
      }
      branch {
        this.tarefaModAuto()
      }
    }
    this.prazosFases()
    this.dialogoAcao()
    this.movimentarChk()
    this.listagemChk()
  } catch (v_ErrLoop) {
    dialog.message("Erro no Ciclo Principal", "${v_ErrLoop}", buttons="OK", timeout=60)
  }
}
```

## Metodo Primario: pje_ao_selecionar_processo - Ciclo Reativo ao Selecionar Processo (Por Evento)
- subtela: Win_Painel-Interno
- gatilho: ao_selecionar_processo
- ativo: true
- concorrencia: sequencial

```jg
this.getInfoTarefaListagem()
this.getInfoProcessoTarefa()
if (isBlank(this._Processo_Agora_Tarefa)) {
  return
}
global.set("g_ProcessoAtivoGlobal", "${this._Processo_Agora_Tarefa}", op="ifDifferent")
this.autosDocsAbrir()
parallel(mode="allSettled", timeoutMs=20000) {
  branch {
    this.autosDocsFechar()
  }
  branch {
    this.etiquetaTarefas()
  }
}
```

## Metodo Primario: pje_jef_topico_sintese - Ativacao Reativa do Topico-Sintese JEF
- subtela: Win_Frame-Tarefa
- gatilho: ao_existir_objeto
- ativo: true
- concorrencia: sequencial
- quandoObjetoExiste: Obj_Jef-TopicoImplantarAgora

```jg
if (this._Setor_Agora_Listagem != "JEF") {
  return
}
if (web.exists(obj.Obj_Jef-TopicoCxIntimacao)) {
  return
}
with lock(this.s_TopicoSintese, "exclusive") {
  web.check(obj.Obj_Jef-TopicoImplantarAgora)
  wait(250)
  web.click(obj.Obj_Jef-TopicoAdicionar)
  web.wait(obj.Obj_Jef-TopicoCxIntimacao, 15000)
}
```

## Metodo Interno: valoresPadrao - Inicializar Constantes e Estado da Sessao
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
this.v_CFGSelecionar = "Sequencial"
this.v_CFGPrimeiroPlano = true
this.v_CFGMarcarLidosDocsAutos = true
this.v_CFGPrazosEmAbertoAguardar = false
this.v_CFGCheckagemEstrita = false
this.v_Movimento_Primeiro = ">>> Próximo Processo >>>"
this.v_Movimento_Historico = ""
this.v_Movimento_MensagemExtra = ""
this.v_Movimento_Selecionado = ""
this.v_Movimento_SelecionadoX = ""
this.v_Movimento_OK = false
this.v_ModAuto_OK = true
this.v_Checagem_OK = false
this.v_PrazosEmAberto_Existe = false
this.v_ContadorProcSequencial = 0
this.v_ContadorProcSequencialX = 0
this.v_ContadorProcSequencialMax = 0
this.v_AvancarContador = true
this.v_inConfig = true
this._Processo_Agora_Autos = ""
this._Processo_Agora_Tarefa = ""
this._Processo_Agora_Listagem = ""
this._Tarefa_Agora_Tarefa = ""
this._Tarefa_Antes_Listagem = ""
this._Tarefa_Agora_Listagem = ""
this.v_EtiquetaEntrada = "Relatório ${this.c_NomeUsuario}"
this.v_EtiquetaSaida = "${this.c_NomeUsuario} TMP"
```

## Metodo Interno: checkagem - Verificar Consistencia Listagem x Tarefa x Autos
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- retornoSaida: v_Checagem_OK

```jg
if (this.v_CFGSelecionar == "Manual" || this.v_CFGSelecionar == "Silente") {
  this.v_Checagem_OK = !isBlank(this._Processo_Agora_Tarefa)
} else {
  this.v_Checagem_OK = !isBlank(this._Processo_Agora_Listagem) && (this._Processo_Agora_Listagem == this._Processo_Agora_Tarefa)
}
if (this.v_Checagem_OK && this.v_CFGCheckagemEstrita && !isBlank(this._Processo_Agora_Autos)) {
  this.v_Checagem_OK = (this._Processo_Agora_Autos == this._Processo_Agora_Tarefa)
}
return "${v_Checagem_OK}"
```

## Metodo Interno: getInfoTarefaListagem - Ler Tarefa Atual e Paginador
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
web.waitGone(obj.Obj_Ampulheta-Listagem, 30000)
if (!isBlank(this._Tarefa_Agora_Listagem)) {
  this._Tarefa_Antes_Listagem = this._Tarefa_Agora_Listagem
}
this._Tarefa_TxtBruto = web.read(obj.Obj_Nome-Tarefa, "Text")
this._Setor_Agora_Listagem = regex.parse(this._Tarefa_TxtBruto, "^\\[(.*?)\\]\\s*(.*)$", 1)
this._Tarefa_Agora_Listagem = regex.parse(this._Tarefa_TxtBruto, "^\\[(.*?)\\]\\s*(.*)$", 2)
if (isBlank(this._Tarefa_Agora_Listagem)) {
  this._Tarefa_Agora_Listagem = trim(this._Tarefa_TxtBruto)
}
if (this._Tarefa_Agora_Listagem != this._Tarefa_Antes_Listagem) {
  this.setInfoTarefa()
}
this._Paginador_Bruto = web.read(obj.Obj_Listagem-Paginador, "Text")
this.v_ContadorProcSequencialMax = math.max(0, toNumber(regex.parse(this._Paginador_Bruto, "(\\d+)", 1)) - 1)
```

## Metodo Interno: setInfoTarefa - Consultar Regra da Tarefa na tabelaMenuMovimentos
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
this.v_VisualizarAutos = true
this.v_VisualizarEtiqueta = 1
this.v_EtiquetaTarefaTp1 = true
this.v_EtiquetaTarefaTp2 = false
this.v_EtiquetaTarefaTp3 = false
this.v_VerificarPrazos = 0
this.v_Historico = true
this.v_Movimento_Sugerido = ""
this._AchouRegra = table.tabelaMenuMovimentos.lookup("Tarefa_Cadastrada", "${this._Tarefa_Agora_Listagem}", operator="contains", map="Movimento_Selecionado->v_Movimento_Sugerido,VisualizarAutos->v_VisualizarAutos,VisualizarEtiqueta->v_VisualizarEtiqueta,EtiquetaTarefaTp1->v_EtiquetaTarefaTp1,EtiquetaTarefaTp2->v_EtiquetaTarefaTp2,EtiquetaTarefaTp3->v_EtiquetaTarefaTp3,VerificarPrazos->v_VerificarPrazos,Historico->v_Historico")
if (!isBlank(this.v_Movimento_Sugerido)) {
  this.v_Movimento_Selecionado = "${this.v_Movimento_Sugerido}"
}
```

## Metodo Interno: getInfoProcessoListagem - Ler CNJ do Processo na Listagem
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
web.waitGone(obj.Obj_Ampulheta-Tarefa, 30000)
web.waitGone(obj.Obj_Ampulheta-Listagem, 30000)
this._Card_Bruto = web.read(obj.Obj_Listagem-ProcessoItem, "Text")
this._Processo_Agora_Listagem = regex.parse(this._Card_Bruto, "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", 1)
```

## Metodo Interno: getInfoProcessoTarefa - Ler Classe, CNJ, Setor e Tarefa no Cabecalho Direito
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
web.waitGone(obj.Obj_Ampulheta-Listagem, 30000)
web.waitGone(obj.Obj_Ampulheta-Tarefa, 30000)
this._Cabecalho_Bruto = web.read(obj.Obj_Tarefa-Dados, "Own Text")
if (isBlank(this._Cabecalho_Bruto)) {
  this._Cabecalho_Bruto = web.read(obj.Obj_Tarefa-Dados, "Text")
}
this._Classe_Agora_Tarefa = trim(regex.parse(this._Cabecalho_Bruto, "^(.*?)\\s+(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4}).*?\\[(.*?)\\]\\s*(.*)$", 1))
this._Processo_Agora_Tarefa = regex.parse(this._Cabecalho_Bruto, "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", 1)
this._Setor_Agora_Tarefa = trim(regex.parse(this._Cabecalho_Bruto, "^(.*?)\\s+(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4}).*?\\[(.*?)\\]\\s*(.*)$", 3))
this._Tarefa_Agora_Tarefa = trim(regex.parse(this._Cabecalho_Bruto, "^(.*?)\\s+(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4}).*?\\[(.*?)\\]\\s*(.*)$", 4))
```

## Metodo Interno: aguardarNovaTarefa - Aguardar Mudanca da Tarefa do Processo
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
if (isBlank(this._Tarefa_Agora_Tarefa)) {
  return
}
this._Tarefa_Antes = "${this._Tarefa_Agora_Tarefa}"
while (isBlank(this._Tarefa_Agora_Tarefa) || (this._Tarefa_Agora_Tarefa == this._Tarefa_Antes)) max=30 {
  checkStop()
  wait(250)
  this.getInfoProcessoTarefa()
}
web.waitGone(obj.Obj_Ampulheta-Listagem, 30000)
```

## Metodo Interno: aguardarNovoProcesso - Aguardar Selecao Manual de Processo
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
status("Aguardando selecao manual de processo...")
this._Proc_Antes = "${this._Processo_Agora_Tarefa}"
while (isBlank(this._Processo_Agora_Tarefa) || (this._Processo_Agora_Tarefa == this._Proc_Antes)) max=240 {
  checkStop()
  wait(250)
  this.getInfoProcessoTarefa()
}
web.waitGone(obj.Obj_Ampulheta-Listagem, 30000)
```

## Metodo Interno: dialogoCfg - Configuracao de Parametros Iniciais e Etiquetas
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
this.v_PrazosEmAberto_Existe = false
this.v_Checagem_OK = true
this.v_Movimento_OK = false
this.v_Movimento_MensagemExtra = ""
if (this._Tarefa_Agora_Listagem != this._Tarefa_Antes_Listagem) {
  if (!contains(this._Tarefa_Antes_Listagem, this._Tarefa_Agora_Listagem)) {
    this.v_inConfig = true
  } else {
    this.v_inConfig = false
    this.dialogoStartTarefa()
  }
}
if (!this.v_inConfig || (this.v_CFGSelecionar == "Silente")) {
  return
}
if (!web.exists(obj.Obj_Nome-Tarefa)) {
  status("Selecione uma tarefa no PJe para continuar...")
  web.wait(obj.Obj_Nome-Tarefa, 60000)
}
this.autosDocsFecharTodos()
this.v_inConfig = false
this.t_BntDlg = dialog.form("cfg_inicial")
while (this.t_BntDlg == "Etiquetas...") max=10 {
  dialog.form("cfg_etiquetas")
  this.t_BntDlg = dialog.form("cfg_inicial")
}
if (this.t_BntDlg == "Cancelar" || this.t_BntDlg == "Cancel") {
  stop("Configuracao cancelada pelo operador")
}
if (this.t_BntDlg == "Silente") {
  this.v_CFGSelecionar = "Silente"
} else {
  this.dialogoStartTarefa()
}
this.getInfoTarefaListagem()
```

## Metodo Interno: dialogoStartTarefa - Posicao Inicial Sequencial/Loop
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
this.v_ContadorProcSequencial = 0
if (this.v_CFGSelecionar == "Sequencial" || this.v_CFGSelecionar == "Loop") {
  web.wait(obj.Obj_Listagem-Paginador, 15000)
  this.v_PosInput = dialog.input("Selecao SEQUENCIAL", "Comecar de qual processo (1..${this.v_ContadorProcSequencialMax + 1})?", default="1", button="t_BntStart")
  if (this.t_BntStart == "OK") {
    this.v_ContadorProcSequencial = math.max(0, toNumber(this.v_PosInput) - 1)
    this.v_ContadorProcSequencialX = this.v_ContadorProcSequencial
    this.v_AvancarContador = false
  } else {
    web.fill(obj.Obj_Listagem-PesquisaTxt, "")
    web.click(obj.Obj_Listagem-PesquisaBnt)
    this.v_ContadorProcSequencial = 0
  }
}
```

## Metodo Interno: selecionarListaAutos - Selecionar Processo (Silente/Manual/Visivel/Sequencial/Loop)
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
if (this.v_CFGSelecionar == "Manual" || this.v_CFGSelecionar == "Silente") {
  this.aguardarNovoProcesso()
  this.checkagem()
  return
}
if (this.v_CFGSelecionar == "Visivel") {
  this.v_ContadorProcSequencial = 0
}
this.v_ContadorProcSequencialX = this.v_ContadorProcSequencial
this.getInfoProcessoListagem()
if (isBlank(this._Processo_Agora_Listagem)) {
  if (this.v_CFGSelecionar == "Loop") {
    stop("Fim da listagem em modo Loop")
  }
  this.v_inConfig = true
  return
}
retry(times=3, waitMs=800, backoff="exponential", maxWaitMs=4000) {
  web.click(obj.Obj_Listagem-ProcessoItem)
}
web.waitGone(obj.Obj_Ampulheta-Tarefa, 15000)
this.getInfoProcessoTarefa()
this.checkagem()
if (!this.v_Checagem_OK && !isBlank(this._Processo_Agora_Listagem)) {
  web.fill(obj.Obj_Listagem-PesquisaTxt, "${this._Processo_Agora_Listagem}")
  web.click(obj.Obj_Listagem-PesquisaBnt)
  web.waitGone(obj.Obj_Ampulheta-Listagem, 10000)
  this.v_ContadorProcSequencialX = 0
  web.click(obj.Obj_Listagem-ProcessoItem)
  web.waitGone(obj.Obj_Ampulheta-Tarefa, 15000)
  this.getInfoProcessoTarefa()
  web.fill(obj.Obj_Listagem-PesquisaTxt, "")
  web.click(obj.Obj_Listagem-PesquisaBnt)
  this.checkagem()
}
if (this.v_Checagem_OK && !isBlank(this._Processo_Agora_Tarefa)) {
  global.set("g_ProcessoAtivoGlobal", "${this._Processo_Agora_Tarefa}", op="ifDifferent")
}
```

## Metodo Interno: autosDocsAbrir - Abrir e Confirmar Autos Digitais
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
if (!this.v_VisualizarAutos || isBlank(this._Processo_Agora_Tarefa)) {
  return
}
status("Abrindo Autos de ${this._Processo_Agora_Tarefa}...")
this.v_AutosOk = tab.check("listAutosDigitais.seam", obj.Obj_Autos, regex="(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", expected="${this._Processo_Agora_Tarefa}", mode="equal")
if (!this.v_AutosOk) {
  web.wait(obj.Obj_BntAutos, 8000)
  web.click(obj.Obj_BntAutos)
  while (!this.v_AutosOk) max=20 {
    checkStop()
    wait(400)
    this.v_AutosOk = tab.check("listAutosDigitais.seam", obj.Obj_Autos, regex="(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", expected="${this._Processo_Agora_Tarefa}", mode="equal")
  }
}
if (this.v_AutosOk) {
  this._Processo_Agora_Autos = "${this._Processo_Agora_Tarefa}"
  if (this.v_CFGPrimeiroPlano) {
    tab.action("listAutosDigitais.seam", target="Obj_Autos", regex="(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", expected="${this._Processo_Agora_Tarefa}", mode="equal", action="fill", actionTarget="Obj_Autos-Pesquisa", ifVar="", text="${this._Processo_Agora_Tarefa}")
  }
}
```

## Metodo Interno: autosDocsFechar - Marcar Lidos e Fechar Autos Anteriores
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
if (!isBlank(this._Processo_Agora_Tarefa)) {
  tab.action("listAutosDigitais.seam", target="Obj_Autos", regex="(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", expected="${this._Processo_Agora_Tarefa}", mode="notEqual", action="clickAndClose", actionTarget="Obj_Autos-MarcarLidos", ifVar="v_CFGMarcarLidosDocsAutos", text="")
}
```

## Metodo Interno: autosDocsFecharTodos - Fechar Todas as Guias de Autos Digitais
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
tab.action("listAutosDigitais.seam", target="", regex="", expected="", mode="always", action="clickAndClose", actionTarget="Obj_Autos-MarcarLidos", ifVar="v_CFGMarcarLidosDocsAutos", text="")
```

## Metodo Interno: prazosFases - Inspecionar Prazos em Aberto no Menu da Tarefa
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
this.v_PrazosEmAberto_Existe = false
if (this.v_CFGSelecionar == "Loop") {
  return
}
if ((this.v_CFGPrazosEmAbertoVerf && (this.v_VerificarPrazos != -1)) || (this.v_VerificarPrazos > 0)) {
  this.encaminharBnt()
  this.v_PrazosEmAberto_Existe = web.contains("Aguardar prazos em aberto", target=obj.Obj_Tarefa-EncaminharMenu)
  if (this.v_PrazosEmAberto_Existe && this.v_CFGPrazosEmAbertoAguardar) {
    web.clickText(obj.Obj_Tarefa-EncaminharMenu, "Aguardar prazos em aberto")
    this.aguardarNovaTarefa()
  } else {
    web.click(obj.Obj_Tarefa-EncaminharBnt)
  }
}
```

## Metodo Interno: etiquetaTarefas - Excluir Tp0..Tp3 e Incluir Etiquetas (Com Semaforo)
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
if (!this.v_CFGEtiquetaAuto || (this.v_VisualizarEtiqueta < 0)) {
  return
}
with lock(this.s_Etiquetas, "exclusive") {
  status("Atualizando etiquetas...")
  web.click(obj.Obj_Etiqueta-Bnt)
  wait(250)
  if (!isBlank(this.v_CFGEtqtListaRemoverTp0Txt)) {
    web.clickMatching(obj.Obj_Etiqueta-Atuais, "${this.v_CFGEtqtListaRemoverTp0Txt}", attr="title", excludeRegex="${this.v_EtiquetaSaida}", delayMs=100)
  }
  if (this.v_EtiquetaTarefaTp1 && !isBlank(this.v_CFGEtqtListaRemoverTp1Lista)) {
    web.clickMatching(obj.Obj_Etiqueta-Atuais, "${this.v_CFGEtqtListaRemoverTp1Lista}", attr="title", excludeRegex="${this.v_EtiquetaSaida}", delayMs=100)
  }
  if (this.v_EtiquetaTarefaTp2 && !isBlank(this.v_CFGEtqtListaRemoverTp2Lista)) {
    web.clickMatching(obj.Obj_Etiqueta-Atuais, "${this.v_CFGEtqtListaRemoverTp2Lista}", attr="title", excludeRegex="${this.v_EtiquetaSaida}", delayMs=100)
  }
  if (this.v_EtiquetaTarefaTp3 && !isBlank(this.v_CFGEtqtListaRemoverTp3Lista)) {
    web.clickMatching(obj.Obj_Etiqueta-Atuais, "${this.v_CFGEtqtListaRemoverTp3Lista}", attr="title", excludeRegex="${this.v_EtiquetaSaida}", delayMs=100)
  }
  if (this.v_CFGEtiquetaControleExcludente && this.v_CFGEtiquetaSaida && !isBlank(this.v_EtiquetaEntrada)) {
    web.clickMatching(obj.Obj_Etiqueta-Atuais, "${this.v_EtiquetaEntrada}", attr="title", delayMs=100)
  }
  if (this.v_CFGEtiquetaEntrada && !isBlank(this.v_EtiquetaEntrada)) {
    web.fill(obj.Obj_Etiqueta-PesquisaTxt, "${this.v_EtiquetaEntrada}")
    wait(180)
    web.click(obj.Obj_Etiqueta-Incluir)
    web.fill(obj.Obj_Etiqueta-PesquisaTxt, "")
  }
  if (this.v_CFGEtiquetaSaida && !isBlank(this.v_EtiquetaSaida)) {
    web.fill(obj.Obj_Etiqueta-PesquisaTxt, "${this.v_EtiquetaSaida}")
    wait(180)
    web.click(obj.Obj_Etiqueta-PesquisaIncluir)
    web.fill(obj.Obj_Etiqueta-PesquisaTxt, "")
  }
  if (!isBlank(this.v_CFGEtqtListaIncluir1)) {
    for (etq1 of split(this.v_CFGEtqtListaIncluir1, ";")) {
      this._etqLimpa = trim(etq1)
      if (!isBlank(this._etqLimpa)) {
        web.fill(obj.Obj_Etiqueta-PesquisaTxt, "${this._etqLimpa}")
        wait(180)
        web.click(obj.Obj_Etiqueta-Incluir)
        web.fill(obj.Obj_Etiqueta-PesquisaTxt, "")
      }
    }
  }
  if (!isBlank(this.v_CFGEtqtListaIncluir2)) {
    for (etq2 of split(this.v_CFGEtqtListaIncluir2, ";")) {
      this._etqLimpa2 = trim(etq2)
      if (!isBlank(this._etqLimpa2)) {
        web.fill(obj.Obj_Etiqueta-PesquisaTxt, "${this._etqLimpa2}")
        wait(180)
        web.click(obj.Obj_Etiqueta-Incluir)
        web.fill(obj.Obj_Etiqueta-PesquisaTxt, "")
      }
    }
  }
  if (this.v_VisualizarEtiqueta <= 0) {
    web.click(obj.Obj_Etiqueta-Bnt)
  }
  web.waitGone(obj.Obj_Ampulheta-NotificacaoEtqt, 5000)
}
```

## Metodo Interno: tarefaModAuto - Transito em Julgado (Validacao Data) e Topico-Sintese JEF
- subtela: Win_Frame-Tarefa
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
this.v_ModAuto_OK = true
if (isBlank(this._Tarefa_Agora_Tarefa)) {
  this.getInfoProcessoTarefa()
}
// 1. Certificar transito em julgado - Definir data (valida data <= hoje e <= 60 dias)
if (web.exists(obj.Obj_Tarefa-TxtDtTransito)) {
  this._AvisoTransito = web.read(obj.Obj_Tarefa-TxtDtTransito, "Own Text")
  if (isBlank(this._AvisoTransito)) {
    this._AvisoTransito = web.read(obj.Obj_Tarefa-TxtDtTransito, "Text")
  }
  this._DataTransito = regex.parse(this._AvisoTransito, "(\\d{2}/\\d{2}/\\d{4})", 1)
  if (!isBlank(this._DataTransito)) {
    this._DiasTransito = date.diff(date.parse(this._DataTransito), date.today(), "days")
    if (this._DiasTransito >= 0 && this._DiasTransito <= 60) {
      web.fill(obj.Obj_Tarefa-InDtTransito, "${this._DataTransito}")
      this.v_Movimento_MensagemExtra = " | Transito em Julgado: ${this._DataTransito}"
      this.v_ModAuto_OK = true
    } else {
      this.v_Movimento_MensagemExtra = " | Data transito fora da faixa (${this._DataTransito})"
      this.v_ModAuto_OK = false
    }
  }
}
// 2. Revisar Sentenca JEF - Ativacao do Topico-Sintese / Modal Intimacao INSS
if (contains(this._Tarefa_Agora_Tarefa, "Revisar Senten") || web.exists(obj.Obj_Jef-TopicoImplantarAgora)) {
  if (this._Setor_Agora_Listagem == "JEF" && !web.exists(obj.Obj_Jef-TopicoCxIntimacao)) {
    this.pje_jef_topico_sintese()
  }
}
```

## Metodo Interno: dialogoAcaoHistorico - Atualizar e Truncar Historico de Movimentos
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
if (this.v_Historico && !isBlank(this.v_Movimento_Ultimo) && !contains(this.v_Movimento_Historico, this.v_Movimento_Ultimo)) {
  if (isBlank(this.v_Movimento_Historico)) {
    this.v_Movimento_Historico = "${this.v_Movimento_Ultimo}"
  } else {
    this.v_Movimento_Historico = "${this.v_Movimento_Ultimo},${this.v_Movimento_Historico}"
  }
  this._histArr = slice(split(this.v_Movimento_Historico, ","), 0, this.c_Mov_NHistExtra)
  this.v_Movimento_Historico = join(this._histArr, ",")
}
```

## Metodo Interno: dialogoLoop - Confirmar Repeticao em Lote
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
this.t_BntLoop = dialog.message("Modo Loop", "Repetir o movimento '${this.v_Movimento_Ultimo}' nos proximos processos?", buttons="Yes|No", timeout=20)
if (this.t_BntLoop == "Yes") {
  this.v_CFGSelecionar = "Loop"
  this.v_Movimento_Selecionado = "${this.v_Movimento_Ultimo}"
}
```

## Metodo Interno: dialogoAcao - Escolha do Movimento e Filtro de Comandos
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
if (!this.v_Checagem_OK || (this.v_CFGSelecionar == "Silente")) {
  return
}
if (this.v_PrazosEmAberto_Existe) {
  this.t_BntPrazo = dialog.message("Prazo em Aberto", "Prazo em aberto no processo ${this._Processo_Agora_Tarefa}. Prosseguir?", buttons="Yes|No", timeout=30)
  if (this.t_BntPrazo == "No") {
    return
  }
}
if (this.v_CFGSelecionar == "Loop" && !isBlank(this.v_Movimento_Selecionado)) {
  this.v_Movimento_OK = true
  return
}
this.dialogoAcaoHistorico()
this.encaminharBnt()
this.v_Lista_Movimentos = web.readAll(obj.Obj_Tarefa-EncaminharMenu, "Text")
this.v_Movimento_Selecionado = dialog.select("Movimentar Processo", "${this.v_ContadorProcSequencial + 1} : ${this._Processo_Agora_Tarefa}${this.v_Movimento_MensagemExtra}", items="v_Lista_Movimentos", fixed="${this.v_Movimento_Primeiro},>>> Primeiro Processo <<<,>>> Sequencial ## <<<,>>> Modo Loop <<<,>>> Fechar Todos Autos <<<,>>> Etiquetas <<<,>>> Configuracao <<<,Sair", button="t_BntDlg")
if (this.t_BntDlg == "Cancel" || this.t_BntDlg == "Cancelar") {
  this.v_Movimento_OK = false
  this.v_AvancarContador = false
  return
}
this.v_AvancarContador = true
switch ("${this.v_Movimento_Selecionado}") {
  case ~"Sair":
    stop("Encerrado pelo operador")
  case ~"Configuracao":
    this.v_inConfig = true
    this.v_Movimento_OK = false
    this.v_AvancarContador = false
  case ~"Etiquetas":
    dialog.form("cfg_etiquetas")
    this.v_Movimento_OK = false
    this.v_AvancarContador = false
  case ~"Sequencial ##":
    this.dialogoStartTarefa()
    this.v_Movimento_OK = false
  case ~"Modo Loop":
    this.dialogoLoop()
    this.v_Movimento_OK = false
    this.v_AvancarContador = false
  case ~"Fechar Todos Autos":
    this.autosDocsFecharTodos()
    this.v_Movimento_OK = false
    this.v_AvancarContador = false
  case ~"Primeiro Processo":
    web.fill(obj.Obj_Listagem-PesquisaTxt, "")
    web.click(obj.Obj_Listagem-PesquisaBnt)
    this.v_ContadorProcSequencial = 0
    this.v_Movimento_OK = false
    this.v_AvancarContador = false
  case ~"Próximo Processo":
    this.v_Movimento_OK = false
    this.v_AvancarContador = true
  default:
    this.v_Movimento_OK = !isBlank(this.v_Movimento_Selecionado)
}
```

## Metodo Interno: encaminharBnt - Abrir Menu de Transicoes
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
web.click(obj.Obj_Tarefa-EncaminharBnt)
web.wait(obj.Obj_Tarefa-EncaminharMenu, 10000)
```

## Metodo Interno: movimentarMenuEncaminhar - Comandos Multiplos (;) e Macros de Intimacao (,)
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
if (!this.v_Movimento_OK || isBlank(this.v_Movimento_Selecionado)) {
  return
}
for (cmdBruto of split(this.v_Movimento_Selecionado, ";")) {
  this.v_Movimento_SelecionadoX = trim(cmdBruto)
  if (!isBlank(this.v_Movimento_SelecionadoX)) {
    if (indexOf(this.v_Movimento_SelecionadoX, ",") >= 0 && startsWith(this.v_Movimento_SelecionadoX, "Intima")) {
      // Macro de intimacao composta (ex.: "Intimar DJEN Autor 15, SISTEMA Reu 15")
      this._posEsp = indexOf(this.v_Movimento_SelecionadoX, " ")
      this._restoMacro = if(this._posEsp >= 0, trim(slice(this.v_Movimento_SelecionadoX, this._posEsp + 1)), "")
      for (subInt of split(this._restoMacro, ",")) {
        this._itLimpo = trim(subInt)
        this._p1 = indexOf(this._itLimpo, " ")
        this._tTipo = if(this._p1 >= 0, upper(trim(left(this._itLimpo, this._p1))), upper(this._itLimpo))
        this._r2 = if(this._p1 >= 0, trim(slice(this._itLimpo, this._p1 + 1)), "")
        this._p2 = indexOf(this._r2, " ")
        this._tParte = if(this._p2 >= 0, trim(left(this._r2, this._p2)), this._r2)
        this._tPrazo = if(this._p2 >= 0, trim(slice(this._r2, this._p2 + 1)), "")
        if (this._Tarefa_Agora_Tarefa != "Escolher rotina de comunicações e outros expedientes" && this._Tarefa_Agora_Tarefa != "Escolher expediente padrão e prazo") {
          this.encaminharBnt()
          web.clickText(obj.Obj_Tarefa-EncaminharMenu, "Preparar nova comunicação ou expedientes")
          this.aguardarNovaTarefa()
        }
        if (this._Tarefa_Agora_Tarefa == "Escolher rotina de comunicações e outros expedientes") {
          this.encaminharBnt()
          if (contains(this._tTipo, "DJEN")) {
            web.clickText(obj.Obj_Tarefa-EncaminharMenu, "PADRÃO - DJEN")
          } else {
            web.clickText(obj.Obj_Tarefa-EncaminharMenu, "PADRÃO - assinados pelo sistema")
          }
          this.aguardarNovaTarefa()
        }
        if (this._Tarefa_Agora_Tarefa == "Escolher expediente padrão e prazo") {
          this._parteNorm = replace(replace(this._tParte, "Autor", "POLO ATIVO"), "Réu", "POLO PASSIVO")
          this.encaminharBnt()
          web.clickText(obj.Obj_Tarefa-EncaminharMenu, "Intimação ${this._parteNorm} ${this._tPrazo}")
          this.aguardarNovaTarefa()
        }
      }
    } else {
      status("Encaminhando: ${this.v_Movimento_SelecionadoX}...")
      this.encaminharBnt()
      web.clickText(obj.Obj_Tarefa-EncaminharMenu, "${this.v_Movimento_SelecionadoX}")
      web.waitGone(obj.Obj_Ampulheta-Tarefa, 15000)
      this.getInfoProcessoTarefa()
    }
  }
}
this.v_Movimento_Ultimo = "${this.v_Movimento_Selecionado}"
```

## Metodo Interno: movimentarChk - Executar e Validar Encaminhamento
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
if (this.v_Checagem_OK && this.v_Movimento_OK && this.v_ModAuto_OK) {
  this.movimentarMenuEncaminhar()
  web.waitGone(obj.Obj_Ampulheta-Listagem, 15000)
  this.getInfoProcessoTarefa()
}
```

## Metodo Interno: listagemChk - Avancar Contador Sequencial/Loop
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
if (this.v_CFGSelecionar == "Sequencial" || this.v_CFGSelecionar == "Loop") {
  if (!this.v_Movimento_OK && this.v_AvancarContador) {
    this.v_ContadorProcSequencial += 1
  }
}
```

## Metodo Interno: gravacaoLoop - Modelo Opcional de Acoes em Lote (Desabilitado por Padrao)
- subtela: Win_Painel-Interno
- gatilho: manual
- ativo: false
- concorrencia: sequencial

```jg
// Ative este metodo e descomente os passos com 'off' quando precisar de lote customizado
if (this.v_CFGSelecionar != "Loop") {
  return
}
off status("Bloco gravado em execucao...")
off this.encaminharBnt()
```
