<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/pacotes/0.md
- Hash: 955f320aa9581a4fc7c4d6a5ec723369
- Sign: efd3d6756f1be9ad68df8d80df3a82a1ff46bd0d6eafa3b026e715aeacee89ee
- ============================================================================ -->

## Globais Compartilhadas

| Nome | Tipo | Valor Inicial | Semaforo | Permissoes | Descricao |
| :--- | :--- | :--- | :--- | :--- | :--- |
| ProcessoAtivoGlobal | string | - | rwlock | 1 | Numero CNJ do processo ativo compartilhado entre guias |
| SetorAtivoGlobal | string | - | rwlock | 1 | Setor ativo compartilhado entre iframes cross-origin |
| TarefaAtivaGlobal | string | - | rwlock | 1 | Nome da tarefa ativa compartilhado entre iframes cross-origin |

# Contexto: Pje1g-Trf1-Unificado - PJe 1o Grau (Unificado 3-em-1)

- data: 22/12/2026 02:45:00
- urlsBase: https://pje1g.trf1.jus.br/ | https://pje1gbeta.trf1.jus.br/ | https://frontend.prd.cnj.cloud/ | https://*.pje.jus.br/
- dominiosAutoAtivacao: https://pje1g.trf1.jus.br/* | https://pje1gbeta.trf1.jus.br/* | https://frontend.prd.cnj.cloud/* | https://*.pje.jus.br/*
- linguagemPadrao: marca
- canal: beta
- habilitado: true
- escopoExecucao: guia_mestre
- cicloMain: loop_reativo
- permitirExecucoesParalelas: false
- sempreAtivo: true
- modoPartida: manual_guia

## Parametros de Inicializacao

- dialogoInicialId: cfg_inicial
- modoPadrao: Perguntar
- minimizarAoIniciar: false

## Constantes Imutaveis

| Nome | Tipo | Valor | Descricao |
| :--- | :--- | :--- | :--- |
| REGEX_CNJ | string | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | Padrao CNJ oficial de numero de processo |
| TIMEOUT_AUTOS_MS | number | 10000 | Timeout padrao de carga de autos digitais |
| MAX_TENTATIVAS_AUTOS | number | 2 | Limite de tentativas seguras de abertura de autos |
| BUSY_SELECTORS | string | [id$=":status.start"]\|[id*="mpnlLoading"]\|.rich-mpnl-mask-div\|.loading\|.spinner\|.aguarde | Seletores de carregamento/overlay deste portal |
| LISTA_MOVIMENTOS | string | >>> Próximo Processo >>>\|Preparar comunicação e outros expedientes\|+ Intimação SISTEMA MPF 10 dias\|+ Intimação DJEN Autor 5 dias, SISTEMA MPF 10 dias\|+ Intimação SISTEMA CEAB 5 dias, SISTEMA MPF 10 dias\|+ Intimação DJEN Autor 5 dias\|+ Intimação CEAB Autor 5 dias\|Conclusão para despacho - SEC\|Conclusão para decisão - SEC\|Conclusão para julgamento - SEC\|Conclusão para decisão - GAB\|Conclusão para julgamento - GAB\|Com data informada - Certificar trânsito em julgado\|Com data informada - Certificar trânsito em julgado; Arquivar\|Com data informada - Certificar trânsito em julgado e evoluir de classe\|Análise de secretaria\|Certificar trânsito em julgado\|Remeter à Instancia Superior\|Suspender ou sobrestar processo | Lista fixa de movimentos rapidos |
| MAX_HISTORICO | number | 5 | Limite de itens no historico de movimentos |

## Preferencias

| Chave | Tipo | Valor Padrao | Descricao |
| :--- | :--- | :--- | :--- |
| CFG.NomeUsuario | string | Silmar | Nome padrao do usuario para etiquetas Entrada/Saida |
| EtiquetaSaida | string | Silmar TMP | Etiqueta padrao de saida aplicada ao processo |
| ModoPadrao | string | Sequencial | Modo operacional padrao do contexto |

## Vinculos de Variaveis DOM

| Variavel | Objeto | Indice | Propriedade | Eventos | AoMudarRotina | Regex | Espera | Ativo |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Listagem-Setor | Listagem | 1 | Text | auto | - | ^\[(.*?)\] | aguardar | true |
| Listagem-Tarefa | Listagem | 1 | Text | auto | - | ^\[.*?\]\s*(.*)$ | aguardar | true |
| Listagem-Processo | Listagem-Item | 1 | Text | auto | - | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | aguardar | true |
| Selecionado-Processo | Selecionado | 1 | Text | auto | - | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | aguardar | true |
| Selecionado-Setor | Selecionado | 1 | Text | auto | - | \[(.*?)\] | aguardar | true |
| Selecionado-Tarefa | Selecionado | 1 | Text | auto | - | \[.*?\]\s*(.*)$ | aguardar | true |
| Autos-Processo | Autos | 1 | Text | auto | - | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | vazio | true |

## Subtelas, Subframes & Estados

| ID | Tipo | Pai | Nome | Rotas | Excluir Rotas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Painel-Interno | janela | - | Painel-Interno | /pje/ng2/dev.seam#/painel-usuario-interno* | - |
| Painel-NgFrame | iframe | Painel-Interno | Painel-NgFrame | https://frontend.prd.cnj.cloud/#/painel-usuario-interno*, /#/painel-usuario-interno* | - |
| Consulta-Processo | janela | Painel-Interno | Consulta-Processo | /pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam*, /pje/Processo/ConsultaProcesso/Detalhe/* | - |
| Frame-Tarefa | iframe | Painel-NgFrame | Frame-Tarefa | /pje/Processo/movimentar.seam*, /pje/Processo/* | *listAutosDigitais.seam* |

### Subframes & Regioes

| Subtela | ID Regiao | Tipo | Nome | Seletor |
| :--- | :--- | :--- | :--- | :--- |
| Painel-Interno | reg_ngframe | iframe | Iframe Principal Angular (ngFrame) | iframe#ngFrame |
| Painel-NgFrame | reg_listagem | div | Painel Lateral de Listagem | #divProcessosTarefa, #processosTarefa |
| Painel-NgFrame | reg_frame_tarefas | div | Cabecalho e Barra da Tarefa | #frameTarefas |
| Consulta-Processo | reg_timeline | div | Timeline dos Autos Digitais | #divTimeLine |
| Consulta-Processo | reg_detalhe_doc | div | Detalhe do Documento nos Autos | form#detalheDocumento |
| Frame-Tarefa | reg_frame_tarefa | iframe | Iframe Interno da Tarefa | iframe#frame-tarefa |

## Objetos DOM

| ID | Subtela | Tipo | Seletor | Descricao | Ativo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Listagem | Painel-NgFrame | CSS | #divProcessosTarefa #divActions span.nome-tarefa | Nome da tarefa na listagem | true |
| Listagem | Painel-NgFrame | CSS | span.nome-tarefa | Nome da tarefa na listagem (Fallback) | true |
| Listagem-PesquisaTxt | Painel-NgFrame | CSS | #divProcessosTarefa input#inputPesquisaTarefas | Campo pesquisa rapida na listagem | true |
| Listagem-PesquisaBnt | Painel-NgFrame | CSS | #divProcessosTarefa button[title="Pesquisar"] | Botao pesquisar na listagem | true |
| Listagem-Paginador | Painel-NgFrame | CSS | #processosEtiqueta.active #agrupador-etiqueta-aberta p-paginator p-dropdown label | Paginador aba Etiquetas ativa | true |
| Listagem-Paginador | Painel-NgFrame | CSS | #processosTarefa.active p-paginator p-dropdown label | Paginador aba Processos ativa | true |
| Listagem-Item | Painel-NgFrame | CSS | #processosEtiqueta.active #agrupador-etiqueta-aberta a.selecionarProcesso:eq($_ContadorProcSequencial) | Card #X na aba Etiquetas ativa | true |
| Listagem-Item | Painel-NgFrame | CSS | #processosTarefa.active a.selecionarProcesso:eq($_ContadorProcSequencial) | Card #X na aba Processos ativa | true |
| Listagem-ProcessoTodos | Painel-NgFrame | CSS | #processosEtiqueta.active #agrupador-etiqueta-aberta a.selecionarProcesso | Todos os cards na aba Etiquetas ativa | true |
| Listagem-ProcessoTodos | Painel-NgFrame | CSS | #processosTarefa.active a.selecionarProcesso | Todos os cards na aba Processos ativa | true |
| Listagem-LerAutosBnt | Painel-NgFrame | CSS | #processosEtiqueta.active #agrupador-etiqueta-aberta processo-datalist-card:eq($_ContadorProcSequencial) pje-link-autos-digitais button | Botao Autos no card #X (Etiquetas) | true |
| Listagem-LerAutosBnt | Painel-NgFrame | CSS | #processosTarefa.active processo-datalist-card:eq($_ContadorProcSequencial) pje-link-autos-digitais button | Botao Autos no card #X (Processos) | true |
| Selecionado | Painel-NgFrame | CSS | #frameTarefas a.processo-publico | Cabecalho do processo selecionado | true |
| Selecionado | Painel-NgFrame | CSS | .processo-publico | Cabecalho do processo (Fallback) | true |
| BntAutos | Painel-NgFrame | CSS | #frameTarefas button[tooltip="Autos"]:not([disabled]) | Botao Ler Autos | true |
| BntAutos | Painel-NgFrame | CSS | #frameTarefas button[title*="Autos" i]:not([disabled]) | Botao Ler Autos por title | true |
| Tarefa-EncaminharBnt | Painel-NgFrame | CSS | button#btnTransicoesTarefa | Botao Encaminhar | true |
| Tarefa-EncaminharBnt | Painel-NgFrame | CSS | #frameTarefas button[tooltip="Encaminhar para..."] | Botao Encaminhar (Tooltip) | true |
| Tarefa-EncaminharMenu | Painel-NgFrame | CSS | ul.dropdown-transicoes > li > a | Itens do menu Encaminhar | true |
| Etiqueta-Bnt | Painel-NgFrame | CSS | button#btn-gerenciar-etiquetas | Botao Gerenciar Etiquetas | true |
| Etiqueta-Atuais | Painel-NgFrame | CSS | #frameTarefas div.selecionar-etiquetas div.labels-etiquetas div.label.label-info > span:nth-of-type(1) | Etiquetas atuais no popover | true |
| Etiqueta-RemoverBtn | Painel-NgFrame | CSS | #frameTarefas span.icon-desvincular-tag[title^="Excluir etiqueta"] | Botao X excluir etiqueta | true |
| Etiqueta-MaisUsadas | Painel-NgFrame | CSS | #pje-mais-r-tabelaEtiquetasMaisUsadas td[title^="Adicionar Etiqueta:"][title*="$__Etiqueta" i] | Historico rapido de etiquetas | true |
| Etiqueta-PesquisaTxt | Painel-NgFrame | CSS | #frameTarefas input[name="itPesquisarEtiquetas"]:not([style*="display: none"]) | Campo busca etiqueta nativo | true |
| Etiqueta-TabelaItens | Painel-NgFrame | CSS | #frameTarefas table.table-etiquetas tbody tr | Lista de etiquetas disponiveis | true |
| Etiqueta-Incluir | Painel-NgFrame | XPATH | //div[@id="frameTarefas"]//table[contains(@class,"table-etiquetas")]//tbody//tr[td[2][contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZÁÀÂÃÉÊÍÓÔÕÚÇ", "abcdefghijklmnopqrstuvwxyzáàâãéêíóôõúç"), translate("$__Etiqueta", "ABCDEFGHIJKLMNOPQRSTUVWXYZÁÀÂÃÉÊÍÓÔÕÚÇ", "abcdefghijklmnopqrstuvwxyzáàâãéêíóôõúç"))]]//button[contains(@class,"botao-selecionar")] | Botao selecionar etiqueta exata | true |
| Autos | Consulta-Processo | CSS | a.titulo-topo.titulo-topo-desktop | Titulo dos autos abertos | true |
| Autos | Consulta-Processo | CSS | .titulo-topo | Titulo dos autos abertos (Fallback) | true |
| Autos-MarcarLidos | Consulta-Processo | CSS | .panel-doc-nao-lido input[value="Marcar todos como lidos"] | Botao Marcar todos como lidos | true |
| Autos-MarcarLidos | Consulta-Processo | CSS | .panel-doc-nao-lido input[value*="Marcar todos" i], .panel-doc-nao-lido button, .panel-doc-nao-lido a | Botao Marcar todos como lidos (Fallback painel) | true |
| Autos-MarcarLidos | Consulta-Processo | CSS | input[value*="Marcar todos como lidos" i], button[title*="Marcar todos como lidos" i] | Botao Marcar todos como lidos (Fallback global) | true |
| Autos-Pesquisa | Consulta-Processo | CSS | input[id="divTimeLine:txtPesquisa"] | Campo pesquisa timeline dos autos | true |
| Autos-DocTimeLine | Consulta-Processo | CSS | form#divTimeLine [id="divTimeLine:eventosTimeLineElement"] a > span | Documentos na timeline dos autos | true |
| Autos-DocJuntado | Consulta-Processo | CSS | form#detalheDocumento .titulo-documento | Cabecalho documento juntado | true |
| Autos-FaseTimeLine | Consulta-Processo | CSS | form#divTimeLine [id="divTimeLine:eventosTimeLineElement"] span.texto-movimento | Movimentos/fases na timeline | true |
| Tarefa-AlertInfo | Frame-Tarefa | CSS | dt.alert.alert-info > span.rich-messages-label | Alerta informativo da tarefa | true |
| Tarefa-TxtDtTransito | Frame-Tarefa | CSS | span[id*="avisoTransito"] > div | Aviso de data de transito em julgado | true |
| Tarefa-InDtTransito | Frame-Tarefa | CSS | input[class*="dataTransito"][id*="dataTransito"] | Campo data de transito em julgado | true |
| Jef-TopicoImplantarAgora | Frame-Tarefa | CSS | input[id$=":checkboxEnvioImediato"] | JEF checkbox envio imediato | true |
| Jef-TopicoAdicionar | Frame-Tarefa | CSS | input[id$=":btnAdicionarItemServicoInss"] | JEF botao adicionar topico-sintese | true |
| Jef-TopicoCxIntimacao | Frame-Tarefa | CSS | div[id$=":modalIntimacaoInss"] | JEF modal intimacao INSS | true |
| Jef-TabelaIntimacoes | Frame-Tarefa | CSS | table[id$=":tableIntimacaoInss"] | JEF tabela intimacoes INSS | true |
| Listagem-CardContainer | Painel-NgFrame | CSS | #processosTarefa.active processo-datalist-card, #processosEtiqueta.active #agrupador-etiqueta-aberta processo-datalist-card | Container dos cards de processo | true |
| Lista-TarefasPendentes | Painel-NgFrame | CSS | #divTarefasPendentes a | Links de tarefas pendentes no menu esquerdo | true |

## Propriedades e Estado Inicial

| Variavel | Tipo | Valor Inicial |
| :--- | :--- | :--- |
| CFG | json | {"Selecionar":"Sequencial","PrimeiroPlano":true,"MarcarLidos":true,"PrazosVerf":false,"PrazosAguardar":false,"EtiquetaAuto":true,"CheckagemEstrita":false,"NomeUsuario":"Silmar","EtiquetaEntrada":false,"EtiquetaSaida":true,"EtiquetaExcludente":false,"EtiquetaEntradaTxt":"Relatório Silmar","EtiquetaSaidaTxt":"Silmar TMP","RemoverTp0":"\\[A\\] Decisão CNJ - Prazo Suspenso AGU","RemoverTp1":".?A.? Contestação\u007c.?A.? Réplica\u007c.?A.? Convertido\u007c.?A.? Aditamento\u007c.?A.? Emenda\u007cAnálise Tutela\u007cAguardando Assinatura","RemoverTp2":"Citar\u007cIntimar\u007cNotificar\u007cConcluir\u007cCorreções\u007cHomologar\u007cProposta\u007cAp(o\u007có)s","RemoverTp3":"Dist.\u007cPerit(o\u007ca)\u007cEvoluir\u007cExpedir\u007cMinutar\u007cAnalisar\u007cDesignar\u007cArquivar\u007cCertificar\u007cRemeter\u007cReme(ç\u007cc)a Necess(á\u007ca)ria\u007claudo\u007cpauta\u007ccorreç\u007cpedido\u007cprevenção\u007cmultirão\u007cperícia\u007csuspens\u007cimpugna","Incluir1":"","Incluir2":""} |
| Regra | json | {"VisualizarAutos":true,"VisualizarEtiqueta":1,"Tp1":true,"Tp2":false,"Tp3":false,"VerificarPrazos":0,"Historico":true,"MovSugerido":""} |
| ModAuto_OK | boolean | true |
| ContadorProcSequencial | number | 0 |
| ContadorProcSequencialMax | number | 0 |
| TarefaListagemAntes | string | - |
| Movimento_Historico | string | - |
| Movimento_MensagemExtra | string | - |
| Movimento_Primeiro | string | >>> Próximo Processo >>> |
| Movimento_Selecionado | string | - |
| Movimento_Ultimo | string | - |
| UltimoProcManual | string | - |

## Variaveis Internas com Semaforo

| Nome | Tipo | Semaforo | Permissoes | EsperaSeg | Descricao |
| :--- | :--- | :--- | :--- | :--- | :--- |
| s_TopicoSintese | boolean | mutex | 1 | 3 | Evita abrir duas vezes a janela de Intimacao INSS |
| s_Etiquetas | boolean | mutex | 1 | 3 | Evita conflito ao mexer nas etiquetas do processo |

## Telas e Dialogos Compactos

### Tela: cfg_inicial - Parametros Iniciais

- compacta: true
- botoes: Automatizar | Etiquetas... | Silente | Cancelar

| Variavel | Tipo | Rotulo | Opcoes | Grupo |
| :--- | :--- | :--- | :--- | :--- |
| CFG.Selecionar | select | Como selecionar o processo? | Silente, Manual, Visivel, Sequencial, Loop | Execucao |
| CFG.PrimeiroPlano | checkbox | Escolher Movimentacao na Janela Principal? | - | Execucao |
| CFG.MarcarLidos | checkbox | Ao ler autos, marcar documentos como Lidos? | - | Autos |
| CFG.PrazosVerf | checkbox | Verificar Prazos em Aberto? | - | Prazos |
| CFG.PrazosAguardar | checkbox | Acionar Aguardar Prazos Automaticamente? | - | Prazos |
| CFG.EtiquetaAuto | checkbox | Aplicar Regras Automaticas de Etiquetas? | - | Etiquetas |
| CFG.CheckagemEstrita | checkbox | Checagem Estrita (Listagem x Tarefa x Autos)? | - | Seguranca |

### Tela: cfg_etiquetas - Parametros de Etiquetas (Tp0..Tp3)

- compacta: true
- botoes: Salvar | Voltar

| Variavel | Tipo | Rotulo | Opcoes | Grupo |
| :--- | :--- | :--- | :--- | :--- |
| CFG.NomeUsuario | text | Nome do Usuario (Etiquetas Entrada/Saida) | - | Controle |
| CFG.RemoverTp0 | text | Remover Tp0 (sempre) | - | Remocao |
| CFG.RemoverTp1 | multiselect | Remover Tp1 | Contestação / Réplica => .?A.? Contestação\|.?A.? Réplica, Convertido / Aditamento / Emenda => .?A.? Convertido\|.?A.? Aditamento\|.?A.? Emenda, Análise Tutela => Análise Tutela, Aguardando Assinatura => Aguardando Assinatura | Remocao |
| CFG.RemoverTp2 | multiselect | Remover Tp2 | Citar / Intimar / Notificar => Citar\|Intimar\|Notificar, Concluir / Correções / Homologar / Proposta => Concluir\|Correções\|Homologar\|Proposta\|Ap(o\|ó)s | Remocao |
| CFG.RemoverTp3 | multiselect | Remover Tp3 | Dist / Perito => Dist.\|Perit(o\|a), Evoluir / Expedir / Minutar / Analisar => Evoluir\|Expedir\|Minutar\|Analisar, Designar / Arquivar / Certificar / Remeter => Designar\|Arquivar\|Certificar\|Remeter\|Reme(ç\|c)a Necess(á\|a)ria, Pré Arquivamento (diversos) => laudo\|pauta\|correç\|pedido\|prevenção\|multirão\|perícia\|suspens\|impugna | Remocao |
| CFG.Incluir1 | text | Incluir 1 (rapida ;) | - | Inclusao |
| CFG.Incluir2 | text | Incluir 2 (texto ;) | - | Inclusao |
| CFG.EtiquetaEntrada | checkbox | Marcar/Remover Etiqueta de Entrada | - | Controle |
| CFG.EtiquetaSaida | checkbox | Marcar Etiqueta de Saida | - | Controle |
| CFG.EtiquetaExcludente | checkbox | Entrada/Saida excludentes? | - | Controle |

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

## Sub-Automacoes

| ID | Nome | Grupo | Main | DialogoInicial | ModoPartida | Escopo | Ciclo | Concorrente | Eventos | Comandos | Subtelas | Ativo |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| classico | Fiel Classico | Completo | mainClassico | cfg_inicial | manual_guia | guia_mestre | loop_reativo | false | Classico_Abertura, Classico_TrocaProcesso, Classico_TopicoSinteseJef, Classico_TransitoJulgado | mainClassico, pje_ao_selecionar_processo, pje_jef_topico_sintese, pje_transito_julgado, valoresPadrao, aguardarEstabilizacaoPainel, checkagem, getInfoTarefaListagem, setInfoTarefa, aguardarNovoProcesso, dialogoCfg, dialogoStartTarefa, selecionarListaAutos, autosDocsAbrir, autosDocsFechar, prazosFases, incluirEtiquetaUnica, etiquetaTarefas, dialogoAcaoHistorico, dialogoLoop, dialogoAcao, movimentarMenuEncaminhar, movimentarChk, listagemChk | Painel-Interno, Painel-NgFrame, Consulta-Processo, Frame-Tarefa | true |
| otimizado | Otimizado Zero-Polling | Completo | mainOtimizado | cfg_inicial | manual_guia | guia_mestre | loop_reativo | false | Otimizado_Abertura, Otimizado_TrocaProcesso, Frame_TopicoSinteseJef, Frame_TransitoJulgado | mainOtimizado, aoSelecionarOtimizado, selecionarProximoCard, abrirAutosZeroPolling, organizarEtiquetasSeguro, rotinaTopicoSinteseJef, rotinaTransitoJulgado, decidirEEncaminhar | Painel-Interno, Painel-NgFrame, Consulta-Processo, Frame-Tarefa | true |
| moderno | Moderno Completo 159+ | Completo | mainModerno | cfg_inicial | manual_guia | guia_mestre | loop_reativo | false | Moderno_Abertura, Moderno_TrocaProcesso, Frame_TopicoSinteseJef, Frame_TransitoJulgado | mainModerno, aoSelecionarModerno, selecionarProcessoModerno, auditarAutosCompleto, aplicarEtiquetasModerno, rotinaTopicoSinteseJef, rotinaTransitoJulgado, encaminharValidado | Painel-Interno, Painel-NgFrame, Consulta-Processo, Frame-Tarefa | true |

## Eventos

| ID | Ativo | Categoria | Alvo | TipoEvento | Modo | Comandos | Executar1xPor | EventoPai |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Classico_Abertura | true | janela | Painel-NgFrame | abertura | sequencial | mainClassico | - | - |
| Classico_TrocaProcesso | true | objeto | Selecionado | mudanca_conteudo | sequencial | pje_ao_selecionar_processo | $_Selecionado-Processo | - |
| Classico_TopicoSinteseJef | true | objeto | Jef-TopicoImplantarAgora | criacao | sequencial | pje_jef_topico_sintese | $_page.url | - |
| Classico_TransitoJulgado | true | objeto | Tarefa-TxtDtTransito | criacao | sequencial | pje_transito_julgado | $_page.url | - |
| Otimizado_Abertura | true | janela | Painel-NgFrame | abertura | sequencial | mainOtimizado | - | - |
| Otimizado_TrocaProcesso | true | objeto | Selecionado | mudanca_conteudo | sequencial | aoSelecionarOtimizado | $_Selecionado-Processo | - |
| Moderno_Abertura | true | janela | Painel-NgFrame | abertura | sequencial | mainModerno | - | - |
| Moderno_TrocaProcesso | true | objeto | Selecionado | mudanca_conteudo | sequencial | aoSelecionarModerno | $_Selecionado-Processo | - |
| Frame_TopicoSinteseJef | true | objeto | Jef-TopicoImplantarAgora | criacao | sequencial | rotinaTopicoSinteseJef | $_page.url | - |
| Frame_TransitoJulgado | true | objeto | Tarefa-TxtDtTransito | criacao | sequencial | rotinaTransitoJulgado | $_page.url | - |

## Metodo Primario: mainClassico - Mestre da Automacao (Processo Raiz do Play)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*

```marca
// 1) Inicializa estado uma unica vez e registra observadores reativos 2 niveis (zero polling)
IF !$_MainInicializado THEN
BEGIN
  valoresPadrao()
  dom.watchObject(@_Selecionado, var = $_Selecionado-Processo, prop = "Text", regex = "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", onRefresh = "pje_ao_selecionar_processo") FALLBACK NULL
  dom.watchObject(@_Listagem, var = $_Listagem-Tarefa, prop = "Text", regex = "^\\[.*?\\]\\s*(.*)$") FALLBACK NULL
  getInfoTarefaListagem() FALLBACK NULL
  EXPR $_MainInicializado = TRUE
END
flow.checkStop()
sync.throttle("ciclo_mestre", 220) FALLBACK NULL
IF $_CFG.Selecionar === "Silente" THEN
BEGIN
  STATUS "Pronto (Silente / Eventos) · Aguardando troca de processo..."
  IF !type.isBlank($_Selecionado-Processo) && ($_Selecionado-Processo !== $_Autos-Processo) THEN
    pje_ao_selecionar_processo() FALLBACK NULL
  web.waitChange(@_Selecionado, 15000, attr = "Text") FALLBACK NULL
  RETURN
END
IF !$_StartTarefaPerguntado && ($_CFG.Selecionar === "Sequencial" || $_CFG.Selecionar === "Loop") THEN
BEGIN
  EXPR $_StartTarefaPerguntado = TRUE
  dialogoStartTarefa() FALLBACK NULL
END
TRY "Ciclo-Mestre" onError = "continue"
BEGIN
  getInfoTarefaListagem() FALLBACK NULL
  dialogoCfg()
  IF $_CFG.Selecionar === "Silente" THEN
  BEGIN
    STATUS "Alternado para Silente (Eventos) · Aguardando selecao..."
    RETURN
  END
  selecionarListaAutos()
  IF !type.isBlank($_Selecionado-Processo) && $_Checagem_OK THEN
  BEGIN
    autosDocsAbrir() FALLBACK FALSE
    PARALLEL mode = "allSettled", timeoutMs = 12000
    BEGIN
      BRANCH
        autosDocsFechar() FALLBACK NULL
      BRANCH
        etiquetaTarefas() FALLBACK NULL
      BRANCH
        pje_transito_julgado() FALLBACK NULL
    END
    prazosFases() FALLBACK NULL
    dialogoLoop() FALLBACK NULL
    dialogoAcao()
    movimentarChk()
    IF $_RetomarSequencialPosManual && !$_CancelouDialogoAcao THEN
    BEGIN
      EXPR $_CFG.Selecionar = "Sequencial"
      EXPR $_RetomarSequencialPosManual = FALSE
      STATUS "Processo manual concluido · Retomando modo Sequencial..."
    END
    listagemChk()
  END
END
CATCH $_ErrLoop
  DIALOG message("Erro no Ciclo Principal", text.concat("Falha recuperada: ", $_ErrLoop), buttons = "OK", timeout = 30)
```

## Metodo Primario: pje_ao_selecionar_processo - Ao Selecionar Processo (Reativo)

- subtela: Painel-NgFrame
- gatilho: ao_selecionar_processo
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- executarUmaVezPor: $_Selecionado-Processo
- variaveisLocais: _Proc_Alvo:string=""

```marca
IF $_CFG.Selecionar !== "Silente" THEN
  RETURN
EXPR $__Proc_Alvo = $_Selecionado-Processo
IF type.isBlank($__Proc_Alvo) THEN
  EXPR $__Proc_Alvo = dom.waitAndSync(@_Selecionado, $_Selecionado-Processo, "Text", 2000) FALLBACK ""
IF type.isBlank($__Proc_Alvo) THEN
  RETURN
getInfoTarefaListagem() FALLBACK NULL
IF $_Selecionado-Processo !== $__Proc_Alvo THEN
  RETURN
G.SET $$_ProcessoAtivoGlobal = $__Proc_Alvo, op = "ifDifferent" FALLBACK NULL
G.SET $$_SetorAtivoGlobal = logic.coalesce($_Listagem-Setor, $_Selecionado-Setor), op = "ifDifferent" FALLBACK NULL
G.SET $$_TarefaAtivaGlobal = logic.coalesce($_Selecionado-Tarefa, $_Listagem-Tarefa), op = "ifDifferent" FALLBACK NULL
autosDocsAbrir() FALLBACK FALSE
IF $_Selecionado-Processo === $__Proc_Alvo THEN
BEGIN
  PARALLEL mode = "allSettled", timeoutMs = 12000
  BEGIN
    BRANCH
      autosDocsFechar() FALLBACK NULL
    BRANCH
      etiquetaTarefas() FALLBACK NULL
    BRANCH
      pje_transito_julgado() FALLBACK NULL
    BRANCH
      pje_jef_topico_sintese() FALLBACK NULL
  END
END
IF $_Selecionado-Processo === $__Proc_Alvo THEN
BEGIN
  prazosFases() FALLBACK NULL
  STATUS text.concat("Pronto: ", $__Proc_Alvo)
END
```

## Metodo Interno: pje_jef_topico_sintese - Preencher Topico-Sintese JEF

- subtela: Frame-Tarefa
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: /pje/Processo/movimentar.seam? | /pje/Processo/movimentar.seam* | /pje/Processo/*
- variaveisLocais: _SetorAtual:string=""

```marca
EXPR $__SetorAtual = logic.coalesce($_Listagem-Setor, $_Selecionado-Setor)
IF type.isBlank($__SetorAtual) THEN
  G.GET $$_SetorAtivoGlobal -> $__SetorAtual FALLBACK ""
IF !type.isBlank($__SetorAtual) && $__SetorAtual !== "JEF" THEN
  RETURN
IF web.exists(@_Jef-TopicoCxIntimacao) || web.exists(@_Jef-TabelaIntimacoes) THEN
  RETURN
IF !web.exists(@_Jef-TopicoImplantarAgora) THEN
  RETURN
LOCK $_s_TopicoSintese, "exclusive"
BEGIN
  IF !web.exists(@_Jef-TopicoCxIntimacao) && !web.exists(@_Jef-TabelaIntimacoes) THEN
  BEGIN
    STATUS "Ativando Topico-Sintese JEF..."
    FALLBACK
      web.check(@_Jef-TopicoImplantarAgora)
    OR
      web.pointerClick(@_Jef-TopicoImplantarAgora)
    web.waitForElements(@_Jef-TopicoAdicionar, stabilizeMs = 150, visibleOnly = TRUE) FALLBACK WAIT 250
    FALLBACK
      web.pointerClick(@_Jef-TopicoAdicionar)
    OR
      web.click(@_Jef-TopicoAdicionar)
    web.waitForElements(@_Jef-TopicoCxIntimacao, stabilizeMs = 150, visibleOnly = TRUE) FALLBACK NULL
  END
END
```

## Metodo Interno: pje_transito_julgado - Preencher Data de Transito em Julgado (Com Trava de Sentenca e Recurso)

- subtela: Frame-Tarefa
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: /pje/Processo/movimentar.seam? | /pje/Processo/movimentar.seam* | /pje/Processo/*
- variaveisLocais: _AvisoTransito:string="", _DataTransito:string="", _DiasTransito:number=0, _TxtSent:string="", _IdSent:number=0, _TxtRec:string="", _IdRec:number=0, _TxtJunt:string="", _DataJunt:string="", _TxtDec:string="", _DataDec:string="", _ProcAutosTr:string=""

```marca
IF !web.exists(@_Tarefa-TxtDtTransito) THEN
  RETURN
EXPR $__AvisoTransito = web.read(@_Tarefa-TxtDtTransito, "Own Text") FALLBACK web.read(@_Tarefa-TxtDtTransito, "Text") FALLBACK ""
EXPR $__DataTransito = regex.parse($__AvisoTransito, "(\\d{2}/\\d{2}/\\d{4})", 1) FALLBACK ""
sync.waitSignal("autos_prontos", 3500) FALLBACK NULL
EXPR $__ProcAutosTr = tab.read(#_Consulta-Processo, @_Autos, regex = &_REGEX_CNJ, waitMs = 4000) FALLBACK ""
IF type.isBlank($__ProcAutosTr) THEN
BEGIN
  EXPR $_ModAuto_OK = FALSE
  EXPR $_Movimento_MensagemExtra = " | Transito aguardando abertura dos Autos Digitais"
  RETURN
END
EXPR $__TxtSent = tab.read(#_Consulta-Processo, @_Autos-DocTimeLine, regex = "(^\\d+.*?(?:Sentença|Audiência).*)", waitMs = 0) FALLBACK ""
IF type.isBlank($__TxtSent) THEN
BEGIN
  EXPR $_ModAuto_OK = FALSE
  EXPR $_Movimento_MensagemExtra = " | Transito bloqueado: sem Sentenca/Audiencia nos autos"
  RETURN
END
EXPR $__IdSent = type.toNumber(regex.parse($__TxtSent, "^(\\d+)", 1))
EXPR $__TxtRec = tab.read(#_Consulta-Processo, @_Autos-DocTimeLine, regex = "(^\\d+.*?(?:Recurso|Embargos|Agravo|Trânsito em Julgado).*)", waitMs = 0) FALLBACK ""
IF !type.isBlank($__TxtRec) THEN
BEGIN
  EXPR $__IdRec = type.toNumber(regex.parse($__TxtRec, "^(\\d+)", 1))
  IF $__IdRec > $__IdSent THEN
  BEGIN
    EXPR $_ModAuto_OK = FALSE
    EXPR $_Movimento_MensagemExtra = " | Transito bloqueado: recurso/transito posterior a sentenca"
    RETURN
  END
END
EXPR $__DiasTransito = -1
IF !type.isBlank($__DataTransito) THEN
  EXPR $__DiasTransito = date.diff(date.parse($__DataTransito), date.parse(date.today()), "days")
IF type.isBlank($__DataTransito) || $__DiasTransito < 0 THEN
BEGIN
  EXPR $__TxtJunt = tab.read(#_Consulta-Processo, @_Autos-DocJuntado, regex = "Juntado(?!.*SISTEMA).*?(\\d{2}/\\d{2}/\\d{4})", waitMs = 0) FALLBACK ""
  EXPR $__DataJunt = regex.parse($__TxtJunt, "(\\d{2}/\\d{2}/\\d{4})", 1) FALLBACK ""
  EXPR $__TxtDec = tab.read(#_Consulta-Processo, @_Autos-FaseTimeLine, regex = "Decorrido prazo de.*?(\\d{2}/\\d{2}/\\d{4})", waitMs = 0) FALLBACK ""
  EXPR $__DataDec = regex.parse($__TxtDec, "(\\d{2}/\\d{2}/\\d{4})", 1) FALLBACK ""
  IF !type.isBlank($__DataDec) && (type.isBlank($__DataJunt) || date.compare(date.parse($__DataJunt), date.parse($__DataDec)) < 0) THEN
    EXPR $__DataTransito = $__DataDec
  ELSE
    EXPR $__DataTransito = $__DataJunt
  IF !type.isBlank($__DataTransito) THEN
    EXPR $__DiasTransito = date.diff(date.parse($__DataTransito), date.parse(date.today()), "days")
END
IF !type.isBlank($__DataTransito) && $__DiasTransito >= 0 && $__DiasTransito <= 60 THEN
BEGIN
  web.fill(@_Tarefa-InDtTransito, $__DataTransito) FALLBACK NULL
  EXPR $_Movimento_MensagemExtra = text.concat(" | Transito em Julgado: ", $__DataTransito)
  EXPR $_ModAuto_OK = TRUE
  STATUS text.concat("Transito em julgado preenchido: ", $__DataTransito)
END
ELSE
BEGIN
  EXPR $_Movimento_MensagemExtra = text.concat(" | Data transito fora da faixa (", logic.coalesce($__DataTransito, "vazia"), ")")
  EXPR $_ModAuto_OK = FALSE
END
```

## Metodo Interno: valoresPadrao - Inicializar Estado da Sessao

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*

```marca
IF type.isBlank($_CFG.Selecionar) THEN
  EXPR $_CFG.Selecionar = "Sequencial"
IF type.isBlank($_CFG.NomeUsuario) THEN
  EXPR $_CFG.NomeUsuario = "Silmar"
EXPR $_Movimento_Primeiro = ">>> Próximo Processo >>>"
EXPR $_Movimento_Historico = ""
EXPR $_Movimento_MensagemExtra = ""
EXPR $_Movimento_Selecionado = ""
EXPR $_Movimento_Ultimo = ""
EXPR $_Movimento_OK = FALSE
EXPR $_ModAuto_OK = TRUE
EXPR $_Checagem_OK = FALSE
EXPR $_PrazosEmAberto_Existe = FALSE
EXPR $_ContadorProcSequencial = 0
EXPR $_ContadorProcSequencial = 0
EXPR $_ContadorProcSequencialMax = 0
EXPR $_inConfig = FALSE
EXPR $_TarefaListagemAntes = ""
EXPR $_RetomarSequencialPosManual = FALSE
EXPR $_UltimoProcManual = ""
EXPR $_CancelouDialogoAcao = FALSE
EXPR $_CFG.EtiquetaEntradaTxt = text.concat("Relatório ", $_CFG.NomeUsuario)
IF type.isBlank($_CFG.EtiquetaSaidaTxt) THEN
  EXPR $_CFG.EtiquetaSaidaTxt = text.concat($_CFG.NomeUsuario, " TMP")
```

## Metodo Interno: aguardarEstabilizacaoPainel - Aguardar Carregamento do PJe

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*

```marca
web.waitReady(800, busySelectors = &_BUSY_SELECTORS) FALLBACK NULL
sync.netIdle(120, 800) FALLBACK NULL
IF web.exists(@_Selecionado) THEN
  sync.domStable(@_Selecionado, 100, 800) FALLBACK NULL
```

## Metodo Interno: checkagem - Validar Consistencia Listagem x Tarefa x Autos

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- retornoSaida: Checagem_OK

```marca
EXPR $_Checagem_OK = FALSE
IF type.isBlank($_Selecionado-Processo) THEN
  dom.waitAndSync(@_Selecionado, $_Selecionado-Processo, "Text", 2000) FALLBACK ""
IF $_CFG.Selecionar === "Manual" || $_CFG.Selecionar === "Silente" || $_CFG.Selecionar === "Visivel" THEN
  EXPR $_Checagem_OK = !type.isBlank($_Selecionado-Processo) && regex.test("^\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4}$", $_Selecionado-Processo)
ELSE
  EXPR $_Checagem_OK = !type.isBlank($_Listagem-Processo) && ($_Listagem-Processo === $_Selecionado-Processo)
IF $_Checagem_OK && $_CFG.CheckagemEstrita && $_Regra.VisualizarAutos THEN
BEGIN
  IF !type.isBlank($_Autos-Processo) THEN
    EXPR $_Checagem_OK = ($_Autos-Processo === $_Selecionado-Processo)
END
IF !$_Checagem_OK THEN
  EXPR $_Movimento_OK = FALSE
RETURN $_Checagem_OK
```

## Metodo Interno: getInfoTarefaListagem - Ler Tarefa Atual e Paginador

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _TxtPag:string="", _NumPag:string=""

```marca
aguardarEstabilizacaoPainel()
dom.refreshBindings(@_Listagem) FALLBACK NULL
IF !type.isBlank($_Listagem-Setor) THEN
  G.SET $$_SetorAtivoGlobal = $_Listagem-Setor, op = "ifDifferent" FALLBACK NULL
IF !type.isBlank($_Listagem-Tarefa) && $_Listagem-Tarefa !== $_TarefaListagemAntes THEN
BEGIN
  setInfoTarefa()
  EXPR $_TarefaListagemAntes = $_Listagem-Tarefa
  G.SET $$_TarefaAtivaGlobal = $_Listagem-Tarefa, op = "ifDifferent" FALLBACK NULL
END
EXPR $__TxtPag = web.read(@_Listagem-Paginador, "Text") FALLBACK ""
IF !type.isBlank($__TxtPag) THEN
BEGIN
  EXPR $__NumPag = regex.parse($__TxtPag, "(\\d+)", 1) FALLBACK "0"
  EXPR $_ContadorProcSequencialMax = math.max(0, type.toNumber($__NumPag) - 1)
END
```

## Metodo Interno: setInfoTarefa - Carregar Regras da Tarefa

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _TarefaChave:string=""

```marca
EXPR $_Regra.VisualizarAutos = TRUE
EXPR $_Regra.VisualizarEtiqueta = 1
EXPR $_Regra.Tp1 = TRUE
EXPR $_Regra.Tp2 = FALSE
EXPR $_Regra.Tp3 = FALSE
EXPR $_Regra.VerificarPrazos = 0
EXPR $_Regra.Historico = TRUE
EXPR $_Regra.MovSugerido = ""
EXPR $__TarefaChave = logic.coalesce($_Listagem-Tarefa, $_Selecionado-Tarefa)
IF !type.isBlank($__TarefaChave) THEN
  ##_tabelaMenuMovimentos.lookup("Tarefa_Cadastrada", $__TarefaChave, operator = "contains", map = "Movimento_Selecionado:Regra.MovSugerido,VisualizarAutos:Regra.VisualizarAutos,VisualizarEtiqueta:Regra.VisualizarEtiqueta,EtiquetaTarefaTp1:Regra.Tp1,EtiquetaTarefaTp2:Regra.Tp2,EtiquetaTarefaTp3:Regra.Tp3,VerificarPrazos:Regra.VerificarPrazos,Historico:Regra.Historico")
IF !type.isBlank($_Regra.MovSugerido) && $_Regra.MovSugerido !== "-" THEN
  EXPR $_Movimento_Selecionado = $_Regra.MovSugerido
```

## Metodo Interno: aguardarNovoProcesso - Aguardar Proximo Processo (Com Verificadores CNJ e Troca Real)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _TxtCabNovo:string="", _ProcLidoNovo:string="", _CiclosEspera:number=0

```marca
IF $_RetomarSequencialPosManual THEN
  STATUS "Manual temporario (Sequencial pausado) · Selecione qualquer processo para retomar..."
ELSE
  STATUS "Modo Manual · Aguardando selecao de processo..."
EXPR $__CiclosEspera = 0
WHILE $__CiclosEspera < 20 MAX = 25 DO
BEGIN
  flow.checkStop()
  EXPR $__CiclosEspera += 1
  web.waitChange(@_Selecionado, 15000, attr = "Text") FALLBACK NULL
  aguardarEstabilizacaoPainel() FALLBACK NULL
  dom.waitAndSync(@_Selecionado, $_Selecionado-Processo, "Text", 2500) FALLBACK ""
  dom.refreshBindings(@_Selecionado) FALLBACK NULL
  EXPR $__TxtCabNovo = web.read(@_Selecionado, "Text") FALLBACK ""
  EXPR $__ProcLidoNovo = regex.parse($__TxtCabNovo, "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", 1) FALLBACK ""
  IF !type.isBlank($__ProcLidoNovo) THEN
  BEGIN
    IF type.isBlank($_UltimoProcManual) || $__ProcLidoNovo !== $_UltimoProcManual THEN
      RETURN
  END
END
```

## Metodo Interno: dialogoCfg - Parametros Iniciais e Etiquetas

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _BntDlg:string=""

```marca
EXPR $_PrazosEmAberto_Existe = FALSE
EXPR $_Checagem_OK = TRUE
EXPR $_Movimento_OK = FALSE
EXPR $_Movimento_MensagemExtra = ""
IF !type.isBlank($_Listagem-Tarefa) && !type.isBlank($_TarefaListagemAntes) && $_Listagem-Tarefa !== $_TarefaListagemAntes THEN
BEGIN
  IF !text.contains($_TarefaListagemAntes, $_Listagem-Tarefa) THEN
    EXPR $_inConfig = TRUE
  ELSE
  BEGIN
    EXPR $_inConfig = FALSE
    dialogoStartTarefa()
  END
END
IF !$_inConfig || ($_CFG.Selecionar === "Silente") THEN
  RETURN
IF !web.exists(@_Listagem) THEN
BEGIN
  STATUS "Selecione uma tarefa no PJe para continuar..."
  dom.waitAndSync(@_Listagem, $_Listagem-Tarefa, "Text", 60000) FALLBACK ""
END
tab.action(#_Consulta-Processo, target = "", regex = "", expected = "", mode = "always", action = "clickAndClose", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, text = "", onlyChildren = TRUE) FALLBACK NULL
EXPR $_inConfig = FALSE
DIALOG form(@@_cfg_inicial) -> $__BntDlg
WHILE $__BntDlg === "Etiquetas..." MAX = 10 DO
BEGIN
  DIALOG form(@@_cfg_etiquetas)
  DIALOG form(@@_cfg_inicial) -> $__BntDlg
END
IF $__BntDlg === "Cancelar" || $__BntDlg === "Cancel" THEN
  STOP "Configuracao cancelada pelo operador"
IF !type.isBlank($_CFG.NomeUsuario) THEN
BEGIN
  EXPR $_CFG.EtiquetaEntradaTxt = text.concat("Relatório ", $_CFG.NomeUsuario)
  IF type.isBlank($_CFG.EtiquetaSaidaTxt) THEN
    EXPR $_CFG.EtiquetaSaidaTxt = text.concat($_CFG.NomeUsuario, " TMP")
END
IF $__BntDlg === "Silente" THEN
  EXPR $_CFG.Selecionar = "Silente"
ELSE
  dialogoStartTarefa()
getInfoTarefaListagem()
```

## Metodo Interno: dialogoStartTarefa - Posicao Inicial Sequencial/Loop

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _PosInput:string="", _BntStart:string="", _Paginador_Texto:string=""

```marca
EXPR $_ContadorProcSequencial = 0
IF $_CFG.Selecionar === "Sequencial" || $_CFG.Selecionar === "Loop" THEN
BEGIN
  dom.waitAndSync(@_Listagem-Paginador, $__Paginador_Texto, "Text", 15000) FALLBACK ""
  getInfoTarefaListagem() FALLBACK NULL
  DIALOG input("Selecao SEQUENCIAL", text.concat("Comecar de qual processo (1..", $_ContadorProcSequencialMax + 1, ")?"), default = "1", button = $__BntStart) -> $__PosInput
  IF $__BntStart === "OK" THEN
    EXPR $_ContadorProcSequencial = math.max(0, type.toNumber($__PosInput) - 1)
  ELSE
  BEGIN
    web.fill(@_Listagem-PesquisaTxt, "") FALLBACK NULL
    web.click(@_Listagem-PesquisaBnt) FALLBACK NULL
    EXPR $_ContadorProcSequencial = 0
  END
END
```

## Metodo Interno: selecionarListaAutos - Selecionar Processo na Listagem (Viewport Visivel + Sequencial + Loop)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _TxtCard:string="", _ClicouVis:boolean=false

```marca
IF $_CFG.Selecionar === "Manual" || $_CFG.Selecionar === "Silente" THEN
BEGIN
  dom.waitAndSync(@_Selecionado, $_Selecionado-Processo, "Text", 1500) FALLBACK ""
  EXPR $__TxtCard = web.read(@_Selecionado, "Text") FALLBACK ""
  IF !type.isBlank($__TxtCard) THEN
  IF type.isBlank($_Selecionado-Processo) || (!type.isBlank($_UltimoProcManual) && $_Selecionado-Processo === $_UltimoProcManual) THEN
    aguardarNovoProcesso()
  aguardarEstabilizacaoPainel() FALLBACK NULL
  dom.refreshBindings(@_Selecionado) FALLBACK NULL
  getInfoTarefaListagem() FALLBACK NULL
  checkagem()
  IF $_Checagem_OK && !type.isBlank($_Selecionado-Processo) THEN
  BEGIN
    EXPR $_UltimoProcManual = $_Selecionado-Processo
    G.SET $$_ProcessoAtivoGlobal = $_Selecionado-Processo, op = "ifDifferent" FALLBACK NULL
    G.SET $$_SetorAtivoGlobal = logic.coalesce($_Listagem-Setor, $_Selecionado-Setor), op = "ifDifferent" FALLBACK NULL
    G.SET $$_TarefaAtivaGlobal = logic.coalesce($_Selecionado-Tarefa, $_Listagem-Tarefa), op = "ifDifferent" FALLBACK NULL
  END
  RETURN
END
IF $_CFG.Selecionar === "Visivel" THEN
BEGIN
  tab.waitFocus(60000) FALLBACK NULL
  EXPR $__ClicouVis = web.clickFirstVisible(@_Listagem-ProcessoTodos) FALLBACK FALSE
  IF $__ClicouVis THEN
  BEGIN
    aguardarEstabilizacaoPainel()
    dom.refreshBindings(@_Selecionado) FALLBACK NULL
    checkagem()
    IF $_Checagem_OK && !type.isBlank($_Selecionado-Processo) THEN
    BEGIN
      G.SET $$_ProcessoAtivoGlobal = $_Selecionado-Processo, op = "ifDifferent" FALLBACK NULL
      G.SET $$_SetorAtivoGlobal = logic.coalesce($_Listagem-Setor, $_Selecionado-Setor), op = "ifDifferent" FALLBACK NULL
      G.SET $$_TarefaAtivaGlobal = logic.coalesce($_Selecionado-Tarefa, $_Listagem-Tarefa), op = "ifDifferent" FALLBACK NULL
      RETURN
    END
  END
  EXPR $_ContadorProcSequencial = 0
END
IF $_CFG.Selecionar === "Loop" THEN
BEGIN
  EXPR $_Regra.VisualizarAutos = FALSE
  EXPR $_CFG.PrimeiroPlano = FALSE
  EXPR $_Regra.VisualizarEtiqueta = -1
END
aguardarEstabilizacaoPainel()
EXPR $__TxtCard = web.read(@_Listagem-Item, "Text") FALLBACK ""
IF type.isBlank($_Listagem-Processo) THEN
  dom.refreshBindings(@_Listagem-Item) FALLBACK NULL
IF type.isBlank($_Listagem-Processo) THEN
BEGIN
  IF $_CFG.Selecionar === "Loop" THEN
    STOP "Fim da listagem em modo Loop"
  EXPR $_inConfig = TRUE
  RETURN
END
IF $_CFG.Selecionar === "Sequencial" && $_Regra.VisualizarAutos THEN
  web.click(@_Listagem-LerAutosBnt) FALLBACK NULL
RETRY times = 3, waitMs = 800, backoff = "exponential", maxWaitMs = 4000
  web.click(@_Listagem-Item) FALLBACK NULL
aguardarEstabilizacaoPainel()
dom.refreshBindings(@_Selecionado) FALLBACK NULL
checkagem()
IF !$_Checagem_OK && !type.isBlank($_Listagem-Processo) THEN
BEGIN
  web.fill(@_Listagem-PesquisaTxt, $_Listagem-Processo) FALLBACK NULL
  web.click(@_Listagem-PesquisaBnt) FALLBACK NULL
  EXPR $_ContadorProcSequencial = 0
  web.click(@_Listagem-Item) FALLBACK NULL
  aguardarEstabilizacaoPainel()
  dom.refreshBindings(@_Selecionado) FALLBACK NULL
  web.fill(@_Listagem-PesquisaTxt, "") FALLBACK NULL
  web.click(@_Listagem-PesquisaBnt) FALLBACK NULL
  checkagem()
END
IF $_Checagem_OK && !type.isBlank($_Selecionado-Processo) THEN
BEGIN
  G.SET $$_ProcessoAtivoGlobal = $_Selecionado-Processo, op = "ifDifferent" FALLBACK NULL
  G.SET $$_SetorAtivoGlobal = logic.coalesce($_Listagem-Setor, $_Selecionado-Setor), op = "ifDifferent" FALLBACK NULL
  G.SET $$_TarefaAtivaGlobal = logic.coalesce($_Selecionado-Tarefa, $_Listagem-Tarefa), op = "ifDifferent" FALLBACK NULL
END
```

## Metodo Interno: autosDocsAbrir - Abrir Autos Digitais (Com Validacao de Carga, Pagina em Branco, Objeto e Processo Exigido)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _Proc_Abrir:string="", _HrefAutos:string="", _HrefCabecalho:string="", _TentativaAutos:number=0, _VerifAutos:record=null, _AutosCarregou:boolean=false, _AutosTemObj:boolean=false

```marca
EXPR $__Proc_Abrir = $_Selecionado-Processo
IF !$_Regra.VisualizarAutos || type.isBlank($__Proc_Abrir) THEN
  RETURN FALSE
EXPR $__VerifAutos = tab.verify(#_Consulta-Processo, @_Autos, expected = $__Proc_Abrir, regex = &_REGEX_CNJ, waitMs = 4500, onlyChildren = TRUE) FALLBACK NULL
IF $__VerifAutos && $__VerifAutos.ok THEN
BEGIN
  IF $_CFG.MarcarLidos THEN
    tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $__Proc_Abrir, mode = "equal", action = "click", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, text = "", onlyChildren = TRUE) FALLBACK NULL
  sync.signal("autos_prontos", $__Proc_Abrir) FALLBACK NULL
  RETURN TRUE
END
IF $__VerifAutos && $__VerifAutos.opened && ($__VerifAutos.isBlank || $__VerifAutos.mismatch) THEN
BEGIN
  STATUS "Fechando guia de autos em branco ou divergente..."
  tab.close(#_Consulta-Processo, onlyChildren = TRUE) FALLBACK 0
  WAIT 250
END
EXPR $__TentativaAutos = 0
WHILE $__TentativaAutos < &_MAX_TENTATIVAS_AUTOS && ($_Autos-Processo !== $__Proc_Abrir) MAX = 3 DO
BEGIN
  EXPR $__TentativaAutos += 1
  IF $_Selecionado-Processo !== $__Proc_Abrir THEN
    RETURN FALSE
  STATUS text.concat("Aguardando botao Autos estabilizar (tentativa ", $__TentativaAutos, ")...")
  web.waitForPageLoad(stabilizeMs = 150) FALLBACK NULL
  web.waitForElements(@_BntAutos, stabilizeMs = 180, visibleOnly = TRUE) FALLBACK WAIT 250
  IF $_Selecionado-Processo !== $__Proc_Abrir THEN
    RETURN FALSE
  dom.waitAndSync(@_BntAutos, $__HrefAutos, "href", 2500) FALLBACK ""
  dom.waitAndSync(@_Selecionado, $__HrefCabecalho, "href", 1500) FALLBACK ""
  IF $_Selecionado-Processo !== $__Proc_Abrir THEN
    RETURN FALSE
  STATUS text.concat("Abrindo autos digitais de ", $__Proc_Abrir, "...")
  FALLBACK
    web.pointerClick(@_BntAutos)
  OR
    web.click(@_BntAutos)
  EXPR $__VerifAutos = tab.verify(#_Consulta-Processo, @_Autos, expected = $__Proc_Abrir, regex = &_REGEX_CNJ, waitMs = &_TIMEOUT_AUTOS_MS, onlyChildren = TRUE) FALLBACK NULL
  EXPR $__AutosCarregou = FALSE
  EXPR $__AutosTemObj = FALSE
  IF $__VerifAutos && $__VerifAutos.loaded && !$__VerifAutos.isBlank THEN
    EXPR $__AutosCarregou = TRUE
  IF $__VerifAutos && $__VerifAutos.hasObject THEN
    EXPR $__AutosTemObj = TRUE
  IF $_Selecionado-Processo !== $__Proc_Abrir THEN
    RETURN FALSE
  IF $__VerifAutos && $__VerifAutos.ok && $__VerifAutos.matched && !type.isBlank($__VerifAutos.extractedText) THEN
  BEGIN
    STATUS text.concat("Autos confirmados: ", $_Autos-Processo)
    BREAK
  END
  IF !$__VerifAutos || !$__VerifAutos.opened THEN
    STATUS "Autos nao abriram; estabilizando painel para nova tentativa..."
  ELSEIF $__VerifAutos.isBlank THEN
  BEGIN
    STATUS "Guia de autos abriu em branco/erro; fechando para reabrir..."
    tab.close(#_Consulta-Processo, onlyChildren = TRUE) FALLBACK 0
  END
  ELSEIF $__VerifAutos.mismatch THEN
  BEGIN
    STATUS text.concat("Guia abriu processo divergente (", $__VerifAutos.extractedText, " <> ", $__Proc_Abrir, "); fechando...")
    tab.close(#_Consulta-Processo, onlyChildren = TRUE) FALLBACK 0
  END
  ELSEIF !$__VerifAutos.hasObject THEN
  BEGIN
    STATUS "Documento dos autos nao carregou completamente; fechando para reabrir..."
    tab.close(#_Consulta-Processo, onlyChildren = TRUE) FALLBACK 0
  END
  aguardarEstabilizacaoPainel() FALLBACK NULL
  WAIT 350
END
IF !type.isBlank($_Autos-Processo) && ($_Autos-Processo === $__Proc_Abrir) THEN
BEGIN
  IF $_CFG.MarcarLidos THEN
    tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $__Proc_Abrir, mode = "equal", action = "click", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, text = "", onlyChildren = TRUE) FALLBACK NULL
  sync.signal("autos_prontos", $__Proc_Abrir) FALLBACK NULL
END
RETURN (!type.isBlank($_Autos-Processo) && ($_Autos-Processo === $__Proc_Abrir))
```

## Metodo Interno: autosDocsFechar - Marcar Lidos e Fechar Autos Anteriores

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*

```marca
IF !type.isBlank($_Selecionado-Processo) THEN
  tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $_Selecionado-Processo, mode = "notEqual", action = "clickAndClose", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, text = "", onlyChildren = TRUE) FALLBACK NULL
IF $_CFG.Selecionar === "Loop" || !$_Regra.VisualizarAutos THEN
  tab.action(#_Consulta-Processo, target = "", regex = "", expected = "", mode = "always", action = "clickAndClose", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, text = "", onlyChildren = TRUE) FALLBACK NULL
```

## Metodo Interno: prazosFases - Inspecionar Prazos em Aberto no Menu da Tarefa

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _TemAguardar:boolean=false, _TemNaoAguardar:boolean=false

```marca
IF $_CFG.Selecionar === "Loop" THEN
  RETURN
IF ($_CFG.PrazosVerf && ($_Regra.VerificarPrazos !== -1)) || ($_Regra.VerificarPrazos > 0) THEN
BEGIN
  IF !$_PrazosEmAberto_Existe THEN
  BEGIN
    web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
    EXPR $__TemAguardar = web.contains("Aguardar prazos em aberto", target = @_Tarefa-EncaminharMenu) FALLBACK FALSE
    IF $__TemAguardar THEN
    BEGIN
      EXPR $_PrazosEmAberto_Existe = TRUE
      EXPR $_Movimento_MensagemExtra = text.concat($_Movimento_MensagemExtra, " | Prazos em Aberto")
      IF $_CFG.PrazosAguardar THEN
      BEGIN
        web.clickText(@_Tarefa-EncaminharMenu, "Aguardar prazos em aberto")
        web.waitChange(@_Selecionado, 15000, attr = "Text") FALLBACK NULL
      END
      ELSE
        web.ensureClosed(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 2500) FALLBACK NULL
    END
    ELSE
      web.ensureClosed(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 2500) FALLBACK NULL
  END
  ELSE
  BEGIN
    web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
    EXPR $__TemNaoAguardar = web.contains("Não aguardar prazo", target = @_Tarefa-EncaminharMenu) FALLBACK FALSE
    IF $__TemNaoAguardar THEN
    BEGIN
      web.clickText(@_Tarefa-EncaminharMenu, "Não aguardar prazo")
      web.waitChange(@_Selecionado, 15000, attr = "Text") FALLBACK NULL
    END
    ELSE
      web.ensureClosed(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 2500) FALLBACK NULL
  END
END
```

## Metodo Interno: incluirEtiquetaUnica - Pesquisar e Clicar Etiqueta no Popover

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- parametrosEntrada: $__Etiqueta = ""
- variaveisLocais: _JaExiste:boolean=false, _ClicouRapido:boolean=false, _ClicouTabela:boolean=false

```marca
IF type.isBlank($__Etiqueta) THEN
  RETURN
EXPR $__JaExiste = web.contains($__Etiqueta, target = @_Etiqueta-Atuais) FALLBACK FALSE
IF $__JaExiste THEN
  RETURN
IF web.exists(@_Etiqueta-MaisUsadas) THEN
BEGIN
  FALLBACK
    web.pointerClick(@_Etiqueta-MaisUsadas)
  OR
    web.click(@_Etiqueta-MaisUsadas)
  EXPR $__JaExiste = web.contains($__Etiqueta, target = @_Etiqueta-Atuais) FALLBACK FALSE
  IF $__JaExiste THEN
    RETURN
END
IF web.exists(@_Etiqueta-Incluir) THEN
BEGIN
  FALLBACK
    web.pointerClick(@_Etiqueta-Incluir)
  OR
    web.click(@_Etiqueta-Incluir)
  EXPR $__JaExiste = web.contains($__Etiqueta, target = @_Etiqueta-Atuais) FALLBACK FALSE
  IF $__JaExiste THEN
    RETURN
END
web.fill(@_Etiqueta-PesquisaTxt, $__Etiqueta) FALLBACK NULL
web.waitForElements(@_Etiqueta-Incluir, stabilizeMs = 150, visibleOnly = TRUE) FALLBACK NULL
web.waitContent($__Etiqueta, target = @_Etiqueta-TabelaItens, timeoutMs = 3000) FALLBACK NULL
FALLBACK
  web.pointerClick(@_Etiqueta-Incluir)
OR
  web.click(@_Etiqueta-Incluir)
OR
  web.clickText(@_Etiqueta-TabelaItens, $__Etiqueta)
web.fill(@_Etiqueta-PesquisaTxt, "") FALLBACK NULL
```

## Metodo Interno: etiquetaTarefas - Organizar Etiquetas (Paralelo, Sem Conflito e Fiel ao Fluxo)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _Proc_Etq:string="", _ExisteSaida:boolean=false, _ExisteEntrada:boolean=false, _EtqTrim:string=""

```marca
EXPR $__Proc_Etq = $_Selecionado-Processo
IF !$_CFG.EtiquetaAuto || ($_Regra.VisualizarEtiqueta < 0) || type.isBlank($__Proc_Etq) THEN
  RETURN
IF $_Regra.VisualizarAutos THEN
BEGIN
  IF type.isBlank($_Autos-Processo) || ($_Autos-Processo !== $__Proc_Etq) THEN
  IF type.isBlank($_Autos-Processo) || ($_Autos-Processo !== $__Proc_Etq) || ($_Selecionado-Processo !== $__Proc_Etq) THEN
  BEGIN
    STATUS text.concat("Etiquetas adiadas: processo dos autos nao confirmado para ", $__Proc_Etq)
    RETURN
  END
END
TRY "Etiquetas" onError = "continue"
BEGIN
  LOCK $_s_Etiquetas, "exclusive"
  BEGIN
    IF $_Selecionado-Processo !== $__Proc_Etq THEN
      RETURN
    web.ensureOpen(@_Etiqueta-Bnt, @_Etiqueta-PesquisaTxt, 4000) FALLBACK NULL
    EXPR $__ExisteSaida = FALSE
    IF $_CFG.EtiquetaSaida && !type.isBlank($_CFG.EtiquetaSaidaTxt) THEN
      EXPR $__ExisteSaida = web.contains($_CFG.EtiquetaSaidaTxt, target = @_Etiqueta-Atuais) FALLBACK FALSE
    EXPR $__ExisteEntrada = FALSE
    IF $_CFG.EtiquetaEntrada && !type.isBlank($_CFG.EtiquetaEntradaTxt) THEN
    BEGIN
      EXPR $__ExisteEntrada = web.contains($_CFG.EtiquetaEntradaTxt, target = @_Etiqueta-Atuais) FALLBACK FALSE
      IF $__ExisteEntrada THEN
        web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.EtiquetaEntradaTxt, attr = "title", delayMs = 120) FALLBACK NULL
    END
    IF !$__ExisteSaida THEN
    BEGIN
      IF !type.isBlank($_CFG.RemoverTp0) THEN
        web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp0, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 120) FALLBACK NULL
      IF $_Regra.Tp1 && !type.isBlank($_CFG.RemoverTp1) THEN
        web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp1, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 120) FALLBACK NULL
      IF $_Regra.Tp2 && !type.isBlank($_CFG.RemoverTp2) THEN
        web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp2, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 120) FALLBACK NULL
      IF $_Regra.Tp3 && !type.isBlank($_CFG.RemoverTp3) THEN
        web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp3, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 120) FALLBACK NULL
      IF $_CFG.EtiquetaSaida && !type.isBlank($_CFG.EtiquetaSaidaTxt) THEN
      BEGIN
        IF !($_CFG.EtiquetaExcludente && $__ExisteEntrada) THEN
          incluirEtiquetaUnica($_CFG.EtiquetaSaidaTxt)
      END
      IF !type.isBlank($_CFG.Incluir1) THEN
      BEGIN
        FOR ($_etq1 OF text.split($_CFG.Incluir1, ";")) DO
        BEGIN
          EXPR $__EtqTrim = text.trim($_etq1)
          IF !type.isBlank($__EtqTrim) THEN
            incluirEtiquetaUnica($__EtqTrim)
        END
      END
      IF !type.isBlank($_CFG.Incluir2) THEN
      BEGIN
        FOR ($_etq2 OF text.split($_CFG.Incluir2, ";")) DO
        BEGIN
          EXPR $__EtqTrim = text.trim($_etq2)
          IF !type.isBlank($__EtqTrim) THEN
            incluirEtiquetaUnica($__EtqTrim)
        END
      END
    END
    IF $_Regra.VisualizarEtiqueta <= 0 THEN
      web.ensureClosed(@_Etiqueta-Bnt, @_Etiqueta-PesquisaTxt, 2500) FALLBACK NULL
  END
END
```

## Metodo Interno: dialogoAcaoHistorico - Atualizar Historico de Movimentos (Fiel ao Fluxo)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*

```marca
IF type.isBlank($_Movimento_Ultimo) THEN
  RETURN
IF text.contains($_Movimento_Ultimo, "Próximo Processo", "Reload") || text.startsWith($_Movimento_Ultimo, ">") THEN
BEGIN
  EXPR $_Movimento_Primeiro = ">>> Próximo Processo >>>"
  RETURN
END
IF text.contains($_Movimento_Ultimo, "Intimação") THEN
BEGIN
  EXPR $_Movimento_Primeiro = $_Movimento_Ultimo
  RETURN
END
IF $_Regra.Historico && !text.contains($_Movimento_Historico, $_Movimento_Ultimo) THEN
BEGIN
  IF type.isBlank($_Movimento_Historico) THEN
    EXPR $_Movimento_Historico = $_Movimento_Ultimo
  ELSE
    EXPR $_Movimento_Historico = text.concat($_Movimento_Ultimo, "|", $_Movimento_Historico)
  EXPR $_Movimento_Historico = text.join(list.slice(text.split($_Movimento_Historico, "|"), 0, &_MAX_HISTORICO), "|")
END
IF $_PrazosEmAberto_Existe THEN
  EXPR $_Movimento_Primeiro = "Aguardar prazos em aberto"
ELSE
  EXPR $_Movimento_Primeiro = ">>> Próximo Processo >>>"
```

## Metodo Interno: dialogoLoop - Confirmar Repeticao em Lote

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _BntLoop:string=""

```marca
IF $_CFG.Selecionar !== "Loop" || type.isBlank($_Movimento_Ultimo) THEN
  RETURN
IF $_CFG.PrimeiroPlano THEN
BEGIN
  DIALOG message("Modo Loop", text.concat("Repetir o movimento '", $_Movimento_Ultimo, "' nos proximos processos?"), buttons = "Yes|No", timeout = 20) -> $__BntLoop
  IF $__BntLoop !== "Yes" THEN
  BEGIN
    EXPR $_CFG.Selecionar = "Sequencial"
    EXPR $_Movimento_Selecionado = ""
  END
END
```

## Metodo Interno: dialogoAcao - Escolha do Movimento (Macros Fluxo + Menu ao Vivo + Foco de Guia)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _BntPrazo:string="", _BntDlg:string="", _OpcoesFixas:string="", _ProcSinal:string="", _Lista_Movimentos:list=[]

```marca
IF !$_Checagem_OK || ($_CFG.Selecionar === "Silente") THEN
  RETURN
IF $_CFG.PrimeiroPlano && $_CFG.Selecionar !== "Loop" THEN
BEGIN
  IF $_Regra.VisualizarAutos THEN
  BEGIN
    EXPR $__ProcSinal = logic.coalesce($_Listagem-Processo, $_Selecionado-Processo)
    tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $__ProcSinal, mode = "equal", action = "fill", actionTarget = @_Autos-Pesquisa, text = $__ProcSinal, onlyChildren = TRUE) FALLBACK NULL
  END
  tab.waitFocus(120000) FALLBACK NULL
END
IF $_PrazosEmAberto_Existe THEN
BEGIN
  DIALOG message("Atencao - Prazo em Aberto", text.concat("Prazo em aberto no processo ", $_Selecionado-Processo, ". Liberar/nao aguardar prazo agora?"), buttons = "Yes|No", timeout = 30) -> $__BntPrazo
  IF $__BntPrazo === "Yes" || $__BntPrazo === "OK" THEN
    prazosFases() FALLBACK NULL
END
IF $_CFG.Selecionar === "Loop" && !type.isBlank($_Movimento_Selecionado) THEN
BEGIN
  EXPR $_Movimento_OK = TRUE
  RETURN
END
dialogoAcaoHistorico()
web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
EXPR $__Lista_Movimentos = web.readAll(@_Tarefa-EncaminharMenu, "Text") FALLBACK []
IF !type.isBlank($_Movimento_Historico) THEN
  EXPR $__OpcoesFixas = text.concat($_Movimento_Primeiro, "|", $_Movimento_Historico, "|", &_LISTA_MOVIMENTOS, "|>>> Primeiro Processo <<<|>>> Sequencial ## <<<|>>> Modo Manual <<<|>>> Modo Loop <<<|>>> Fechar Todos Autos <<<|>>> Etiquetas <<<|>>> Configuracao <<<|Sair")
ELSE
  EXPR $__OpcoesFixas = text.concat($_Movimento_Primeiro, "|", &_LISTA_MOVIMENTOS, "|>>> Primeiro Processo <<<|>>> Sequencial ## <<<|>>> Modo Manual <<<|>>> Modo Loop <<<|>>> Fechar Todos Autos <<<|>>> Etiquetas <<<|>>> Configuracao <<<|Sair")
EXPR $_CancelouDialogoAcao = FALSE
DIALOG select("Movimentar Processo", text.concat($_ContadorProcSequencial + 1, " : ", $_Selecionado-Processo, $_Movimento_MensagemExtra), items = $__Lista_Movimentos, fixed = $__OpcoesFixas, buttons = "⚙ Configurar:Configurar|↺ Reiniciar:Reiniciar|Executar:OK", onClose = "Configurar", button = $__BntDlg) -> $_Movimento_Selecionado
IF !$_CFG.PrimeiroPlano && $_CFG.Selecionar !== "Loop" THEN
  tab.switchPrevious() FALLBACK NULL
IF $__BntDlg === "Reiniciar" THEN
BEGIN
  EXPR $_CancelouDialogoAcao = TRUE
  EXPR $_Movimento_OK = FALSE
  dialogoStartTarefa()
  RETURN
END
IF $__BntDlg === "Configurar" || $__BntDlg === "Cancel" || $__BntDlg === "Cancelar" || $__BntDlg === "Esc" || $__BntDlg === "Fechar" THEN
BEGIN
  EXPR $_CancelouDialogoAcao = TRUE
  EXPR $_Movimento_OK = FALSE
  EXPR $_inConfig = TRUE
  RETURN
END
EXPR $_Movimento_Selecionado = text.trim($_Movimento_Selecionado)
EXPR $_Movimento_Selecionado = regex.replace($_Movimento_Selecionado, "^(?:\\[[^\\]]*\\]\\s*|[+*=-]\\s+)", "") FALLBACK $_Movimento_Selecionado
EXPR $_Movimento_Selecionado = text.trim($_Movimento_Selecionado)
SWITCH $_Movimento_Selecionado
BEGIN
  CASE ~"Sair":
  STOP "Encerrado pelo operador"
  CASE ~"Configuracao":
  EXPR $_inConfig = TRUE
  EXPR $_Movimento_OK = FALSE
  CASE ~"Configuração":
  EXPR $_inConfig = TRUE
  EXPR $_Movimento_OK = FALSE
  CASE ~"Etiquetas":
  DIALOG form(@@_cfg_etiquetas)
  EXPR $_Movimento_OK = FALSE
  CASE ~"Sequencial ##":
  dialogoStartTarefa()
  EXPR $_Movimento_OK = FALSE
  CASE ~"Modo Manual":
  IF $_CFG.Selecionar === "Sequencial" THEN
    EXPR $_RetomarSequencialPosManual = TRUE
  EXPR $_UltimoProcManual = $_Selecionado-Processo
  EXPR $_CFG.Selecionar = "Manual"
  EXPR $_CancelouDialogoAcao = TRUE
  EXPR $_Movimento_OK = FALSE
  CASE ~"Modo Loop":
  EXPR $_RetomarSequencialPosManual = FALSE
  EXPR $_CFG.Selecionar = "Loop"
  dialogoLoop()
  EXPR $_Movimento_OK = FALSE
  CASE ~"Fechar Todos Autos":
  tab.action(#_Consulta-Processo, target = "", regex = "", expected = "", mode = "always", action = "clickAndClose", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, text = "", onlyChildren = TRUE) FALLBACK NULL
  EXPR $_Movimento_OK = FALSE
  CASE ~"Primeiro Processo":
  web.fill(@_Listagem-PesquisaTxt, "") FALLBACK NULL
  web.click(@_Listagem-PesquisaBnt) FALLBACK NULL
  EXPR $_ContadorProcSequencial = 0
  EXPR $_Movimento_OK = FALSE
  CASE ~"Próximo Processo":
  EXPR $_Movimento_OK = FALSE
  CASE ~"Reload":
  EXPR $_Movimento_OK = FALSE
  CASE "Aguardar prazos em aberto":
  EXPR $_Movimento_OK = TRUE
  DEFAULT:
  IF type.isBlank($_Movimento_Selecionado) || text.startsWith($_Movimento_Selecionado, ">") THEN
    EXPR $_Movimento_OK = FALSE
  ELSE
    EXPR $_Movimento_OK = TRUE
END
```

## Metodo Interno: movimentarMenuEncaminhar - Executar Transicao ou Macro de Intimacao (Fiel ao Fluxo)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _CmdAtual:string="", _PosEsp:number=0, _RestoMacro:string="", _ItLimpo:string="", _P1:number=0, _TipoInt:string="", _R2:string="", _P2:number=0, _ParteInt:string="", _PrazoInt:string="", _ParteNorm:string="", _PadraoMenu:string=""

```marca
IF !$_Movimento_OK || type.isBlank($_Movimento_Selecionado) THEN
  RETURN
FOR ($_cmdBruto OF text.split($_Movimento_Selecionado, ";")) DO
BEGIN
  EXPR $__CmdAtual = text.trim($_cmdBruto)
  EXPR $__CmdAtual = regex.replace($__CmdAtual, "^(?:\\[[^\\]]*\\]\\s*|[+*=-]\\s+)", "") FALLBACK $__CmdAtual
  EXPR $__CmdAtual = text.trim($__CmdAtual)
  IF !type.isBlank($__CmdAtual) THEN
  BEGIN
    IF text.startsWith($__CmdAtual, "Intima") THEN
    BEGIN
      EXPR $__PosEsp = text.indexOf($__CmdAtual, " ")
      IF $__PosEsp >= 0 THEN
        EXPR $__RestoMacro = text.trim(text.slice($__CmdAtual, $__PosEsp + 1))
      ELSE
        EXPR $__RestoMacro = ""
      FOR ($_subInt OF text.split($__RestoMacro, ",")) DO
      BEGIN
        EXPR $__ItLimpo = text.trim($_subInt)
        IF !type.isBlank($__ItLimpo) THEN
        BEGIN
          EXPR $__P1 = text.indexOf($__ItLimpo, " ")
          IF $__P1 >= 0 THEN
          BEGIN
            EXPR $__TipoInt = text.upper(text.trim(text.left($__ItLimpo, $__P1)))
            EXPR $__R2 = text.trim(text.slice($__ItLimpo, $__P1 + 1))
          END
          ELSE
          BEGIN
            EXPR $__TipoInt = text.upper($__ItLimpo)
            EXPR $__R2 = ""
          END
          EXPR $__P2 = text.indexOf($__R2, " ")
          IF $__P2 >= 0 THEN
          BEGIN
            EXPR $__ParteInt = text.trim(text.left($__R2, $__P2))
            EXPR $__PrazoInt = text.trim(text.slice($__R2, $__P2 + 1))
          END
          ELSE
          BEGIN
            EXPR $__ParteInt = $__R2
            EXPR $__PrazoInt = ""
          END
          IF $_Selecionado-Tarefa !== "Escolher rotina de comunicações e outros expedientes" && $_Selecionado-Tarefa !== "Escolher expediente padrão e prazo" THEN
          BEGIN
            web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
            web.clickText(@_Tarefa-EncaminharMenu, "Preparar nova comunicação ou expedientes") FALLBACK NULL
            web.waitChange(@_Selecionado, 15000, attr = "Text") FALLBACK NULL
          END
          IF $_Selecionado-Tarefa === "Escolher rotina de comunicações e outros expedientes" THEN
          BEGIN
            web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
            IF text.contains($__TipoInt, "DJEN") THEN
            BEGIN
              FALLBACK
                web.clickText(@_Tarefa-EncaminharMenu, "Rotina Expedientes.*PADRÃO - DJEN.*- assinados pelo sistema")
              OR
                web.clickText(@_Tarefa-EncaminharMenu, "PADRÃO - DJEN")
            END
            ELSE
            BEGIN
              FALLBACK
                web.clickText(@_Tarefa-EncaminharMenu, "Rotina Expedientes.*PADRÃO - assinados pelo sistema")
              OR
                web.clickText(@_Tarefa-EncaminharMenu, "PADRÃO - assinados pelo sistema")
            END
            web.waitChange(@_Selecionado, 15000, attr = "Text") FALLBACK NULL
          END
          IF $_Selecionado-Tarefa === "Escolher expediente padrão e prazo" THEN
          BEGIN
            EXPR $__ParteNorm = text.replace(text.replace($__ParteInt, "Autor", "POLO ATIVO"), "Réu", "POLO PASSIVO")
            IF text.contains($__TipoInt, "DJEN") THEN
              EXPR $__PadraoMenu = text.concat("Intimação.*", $__ParteNorm, ".*", $__PrazoInt)
            ELSE
            BEGIN
              IF text.contains($__ParteNorm, "MPF") THEN
                EXPR $__PadraoMenu = text.concat("Intimação.*", $__ParteNorm, ".*Sistema.*", $__PrazoInt)
              ELSE
                EXPR $__PadraoMenu = text.concat("Intimação.*Sistema.*", $__ParteNorm, ".*", $__PrazoInt)
            END
            web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
            web.clickText(@_Tarefa-EncaminharMenu, $__PadraoMenu) FALLBACK NULL
            web.waitChange(@_Selecionado, 15000, attr = "Text") FALLBACK NULL
          END
        END
      END
    END
    ELSE
    BEGIN
      STATUS text.concat("Encaminhando: ", $__CmdAtual, "...")
      web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
      web.clickText(@_Tarefa-EncaminharMenu, $__CmdAtual) FALLBACK NULL
      web.waitChange(@_Selecionado, 15000, attr = "Text") FALLBACK NULL
    END
  END
END
EXPR $_Movimento_Ultimo = $_Movimento_Selecionado
```

## Metodo Interno: movimentarChk - Validar e Disparar Encaminhamento (Fiel ao Fluxo + Aprendizado Dinamico)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _AchouCad:boolean=false, _AlertFrame:record=null

```marca
IF !$_Checagem_OK || !$_Movimento_OK || !$_ModAuto_OK THEN
  RETURN
movimentarMenuEncaminhar()
aguardarEstabilizacaoPainel()
dom.refreshBindings(@_Selecionado) FALLBACK NULL
IF !text.contains($_Movimento_Selecionado, ",", ";") && !type.isBlank($_Selecionado-Tarefa) && ($_Selecionado-Tarefa !== $_Listagem-Tarefa) THEN
BEGIN
  EXPR $__AchouCad = ##_tabelaMenuMovimentos.lookup("Movimento_Selecionado", $_Movimento_Selecionado, operator = "contains", map = "")
  IF !$__AchouCad THEN
    table.tabelaMenuMovimentos.add(Movimento_Selecionado = $_Movimento_Selecionado, Tarefa_Cadastrada = $_Selecionado-Tarefa, VisualizarAutos = TRUE, Habilitado = TRUE)
END
EXPR $__AlertFrame = web.inFrame("iframe#frame-tarefa", "dt.alert.alert-info > span.rich-messages-label", "text") FALLBACK NULL
IF web.exists(@_Tarefa-AlertInfo) || (!type.isBlank($__AlertFrame) && !type.isBlank($__AlertFrame.valor)) THEN
BEGIN
  web.fill(@_Listagem-PesquisaTxt, "") FALLBACK NULL
  web.click(@_Listagem-PesquisaBnt) FALLBACK NULL
END
IF !type.isBlank($_Selecionado-Tarefa) && !type.isBlank($_Listagem-Tarefa) && ($_Selecionado-Tarefa === $_Listagem-Tarefa) THEN
BEGIN
  IF $_CFG.Selecionar !== "Loop" THEN
    DIALOG message("Atencao: Movimento Correto?", text.concat("Tarefa atual continua igual a listagem: ", $_Selecionado-Tarefa), buttons = "OK", timeout = 30)
  EXPR $_Movimento_OK = FALSE
END
```

## Metodo Interno: listagemChk - Avancar Contador Sequencial/Loop (Fiel ao Fluxo)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _TxtCardPos:string=""

```marca
IF $_CFG.Selecionar !== "Sequencial" && $_CFG.Selecionar !== "Loop" THEN
  RETURN
EXPR $__TxtCardPos = web.read(@_Listagem-Item, "Text") FALLBACK ""
IF type.isBlank($_Listagem-Processo) THEN
  dom.refreshBindings(@_Listagem-Item) FALLBACK NULL
IF type.isBlank($_Listagem-Processo) THEN
BEGIN
  EXPR $_inConfig = TRUE
  RETURN
END
IF $_Listagem-Processo === $_Selecionado-Processo THEN
BEGIN
  EXPR $_ContadorProcSequencial += 1
  IF $_ContadorProcSequencial > $_ContadorProcSequencialMax && $_ContadorProcSequencialMax > 0 THEN
    EXPR $_inConfig = TRUE
END
```

## Metodo Primario: mainOtimizado - Orquestrador Zero-Polling Completo

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _BntCfg:string="", _ChaveT:string="", _SelOk:boolean=false

```marca
IF !$_MainInicializado THEN
BEGIN
  IF type.isBlank($_CFG.EtiquetaSaidaTxt) THEN
    EXPR $_CFG.EtiquetaSaidaTxt = text.concat(logic.coalesce($_CFG.NomeUsuario, "Silmar"), " TMP")
  dom.watchObject(@_Selecionado, var = $_Selecionado-Processo, prop = "Text", regex = &_REGEX_CNJ, onRefresh = "aoSelecionarProcesso") FALLBACK NULL
  dom.watchObject(@_Listagem, var = $_Listagem-Tarefa, prop = "Text", regex = "^\\[.*?\\]\\s*(.*)$") FALLBACK NULL
  EXPR $_MainInicializado = TRUE
END
flow.checkStop()
sync.throttle("ciclo_otimizado", 160) FALLBACK NULL
sync.domStable(@_Listagem-CardContainer, 120, 3000) FALLBACK NULL
IF $_inConfig THEN
BEGIN
  EXPR $_inConfig = FALSE
  DIALOG form(@@_cfg_inicial) -> $__BntCfg
  WHILE $__BntCfg === "Etiquetas..." MAX = 8 DO
  BEGIN
    DIALOG form(@@_cfg_etiquetas)
    DIALOG form(@@_cfg_inicial) -> $__BntCfg
  END
  IF $__BntCfg === "Cancelar" || $__BntCfg === "Cancel" THEN
    STOP "Execucao cancelada pelo operador"
  IF $__BntCfg === "Silente" THEN
    EXPR $_CFG.Selecionar = "Silente"
END
dom.refreshBindings(@_Listagem) FALLBACK NULL
EXPR $__ChaveT = logic.coalesce($_Listagem-Tarefa, $_Selecionado-Tarefa)
IF !type.isBlank($__ChaveT) && $__ChaveT !== $_TarefaListagemAntes THEN
BEGIN
  EXPR $_TarefaListagemAntes = $__ChaveT
  EXPR $_Regra = { VisualizarAutos: TRUE, VisualizarEtiqueta: 1, Tp1: TRUE, Tp2: FALSE, Tp3: FALSE, MovSugerido: "" }
  ##_tabelaMenuMovimentos.lookup("Tarefa_Cadastrada", $__ChaveT, operator = "contains", map = "Movimento_Selecionado:Regra.MovSugerido,VisualizarAutos:Regra.VisualizarAutos,VisualizarEtiqueta:Regra.VisualizarEtiqueta,EtiquetaTarefaTp1:Regra.Tp1,EtiquetaTarefaTp2:Regra.Tp2,EtiquetaTarefaTp3:Regra.Tp3")
END
IF $_CFG.Selecionar === "Silente" THEN
BEGIN
  STATUS "Pronto (Otimizado Silente) · Aguardando troca de processo..."
  IF !type.isBlank($_Selecionado-Processo) && ($_Selecionado-Processo !== $_Autos-Processo) THEN
    aoSelecionarOtimizado() FALLBACK NULL
  web.waitChange(@_Selecionado, 15000, attr = "Text") FALLBACK NULL
  RETURN
END
EXPR $__SelOk = selecionarProximoCard() FALLBACK FALSE
IF !type.isBlank($_Selecionado-Processo) && $__SelOk THEN
BEGIN
  abrirAutosZeroPolling() FALLBACK FALSE
  PARALLEL mode = "allSettled", timeoutMs = 10000
  BEGIN
    BRANCH
      tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $_Selecionado-Processo, mode = "notEqual", action = "clickAndClose", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, onlyChildren = TRUE) FALLBACK NULL
    BRANCH
      organizarEtiquetasSeguro() FALLBACK NULL
    BRANCH
      rotinaTransitoJulgado() FALLBACK NULL
    BRANCH
      rotinaTopicoSinteseJef() FALLBACK NULL
  END
  decidirEEncaminhar() FALLBACK NULL
END
```

## Metodo Primario: aoSelecionarOtimizado - Reacao Imediata a Troca de Processo

- subtela: Painel-NgFrame
- gatilho: ao_selecionar_processo
- ativo: true
- concorrencia: sequencial
- executarUmaVezPor: $_Selecionado-Processo
- variaveisLocais: _ChaveS:string=""

```marca
IF type.isBlank($_Selecionado-Processo) THEN
  RETURN
G.SET $$_ProcessoAtivoGlobal = $_Selecionado-Processo, op = "ifDifferent" FALLBACK NULL
G.SET $$_SetorAtivoGlobal = logic.coalesce($_Listagem-Setor, $_Selecionado-Setor), op = "ifDifferent" FALLBACK NULL
G.SET $$_TarefaAtivaGlobal = logic.coalesce($_Selecionado-Tarefa, $_Listagem-Tarefa), op = "ifDifferent" FALLBACK NULL
STATUS text.concat("Otimizado ativo: ", $_Selecionado-Processo)
sync.domStable(@_Selecionado, 120, 3500) FALLBACK NULL
IF $_CFG.Selecionar === "Silente" THEN
BEGIN
  dom.refreshBindings(@_Listagem) FALLBACK NULL
  EXPR $__ChaveS = logic.coalesce($_Listagem-Tarefa, $_Selecionado-Tarefa)
  IF !type.isBlank($__ChaveS) && $__ChaveS !== $_TarefaListagemAntes THEN
  BEGIN
    EXPR $_TarefaListagemAntes = $__ChaveS
    EXPR $_Regra = { VisualizarAutos: TRUE, VisualizarEtiqueta: 1, Tp1: TRUE, Tp2: FALSE, Tp3: FALSE, MovSugerido: "" }
    ##_tabelaMenuMovimentos.lookup("Tarefa_Cadastrada", $__ChaveS, operator = "contains", map = "Movimento_Selecionado:Regra.MovSugerido,VisualizarAutos:Regra.VisualizarAutos,VisualizarEtiqueta:Regra.VisualizarEtiqueta,EtiquetaTarefaTp1:Regra.Tp1,EtiquetaTarefaTp2:Regra.Tp2,EtiquetaTarefaTp3:Regra.Tp3")
  END
  abrirAutosZeroPolling() FALLBACK FALSE
  PARALLEL mode = "allSettled", timeoutMs = 10000
  BEGIN
    BRANCH
      tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $_Selecionado-Processo, mode = "notEqual", action = "clickAndClose", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, onlyChildren = TRUE) FALLBACK NULL
    BRANCH
      organizarEtiquetasSeguro() FALLBACK NULL
    BRANCH
      rotinaTransitoJulgado() FALLBACK NULL
    BRANCH
      rotinaTopicoSinteseJef() FALLBACK NULL
  END
END
```

## Metodo Interno: selecionarProximoCard - Selecao Reativa pela Hierarquia DOM

- subtela: Painel-NgFrame
- gatilho: interno
- ativo: true
- variaveisLocais: _ClicouVis:boolean=false

```marca
IF $_CFG.Selecionar === "Manual" THEN
BEGIN
  dom.waitAndSync(@_Selecionado, $_Selecionado-Processo, "Text", 4000) FALLBACK ""
  RETURN !type.isBlank($_Selecionado-Processo)
END
IF $_CFG.Selecionar === "Visivel" THEN
BEGIN
  EXPR $__ClicouVis = web.clickFirstVisible(@_Listagem-ProcessoTodos) FALLBACK FALSE
  IF $__ClicouVis THEN
  BEGIN
    dom.waitAndSync(@_Selecionado, $_Selecionado-Processo, "Text", 4000) FALLBACK ""
    RETURN !type.isBlank($_Selecionado-Processo)
  END
END
dom.refreshBindings(@_Listagem-Item) FALLBACK NULL
IF type.isBlank($_Listagem-Processo) THEN
BEGIN
  IF $_CFG.Selecionar === "Loop" THEN
    STOP "Fim da listagem em modo Loop"
  EXPR $_inConfig = TRUE
  RETURN FALSE
END
IF $_Selecionado-Processo !== $_Listagem-Processo THEN
BEGIN
  web.smartClick(@_Listagem-Item) FALLBACK web.click(@_Listagem-Item)
  dom.waitAndSync(@_Selecionado, $_Selecionado-Processo, "Text", 5000) FALLBACK ""
END
RETURN (!type.isBlank($_Selecionado-Processo) && ($_Selecionado-Processo === $_Listagem-Processo))
```

## Metodo Interno: abrirAutosZeroPolling - Abertura e Validacao Direta de Autos

- subtela: Painel-NgFrame
- gatilho: interno
- ativo: true
- variaveisLocais: _Verif:record=null

```marca
IF !$_Regra.VisualizarAutos || type.isBlank($_Selecionado-Processo) THEN
  RETURN FALSE
EXPR $__Verif = tab.verify(#_Consulta-Processo, @_Autos, expected = $_Selecionado-Processo, regex = &_REGEX_CNJ, waitMs = 4500, onlyChildren = TRUE) FALLBACK NULL
IF $__Verif && $__Verif.ok THEN
BEGIN
  IF $_CFG.MarcarLidos THEN
    tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $_Selecionado-Processo, mode = "equal", action = "click", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, onlyChildren = TRUE) FALLBACK NULL
  sync.signal("autos_prontos", $_Selecionado-Processo) FALLBACK NULL
  RETURN TRUE
END
IF $__Verif && $__Verif.opened && ($__Verif.isBlank || $__Verif.mismatch) THEN
  tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $_Selecionado-Processo, mode = "notEqual", action = "clickAndClose", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, onlyChildren = TRUE) FALLBACK NULL
IF !web.exists(@_BntAutos) THEN
  RETURN FALSE
web.smartClick(@_BntAutos) FALLBACK web.pointerClick(@_BntAutos)
tab.verify(#_Consulta-Processo, @_Autos, expected = $_Selecionado-Processo, regex = &_REGEX_CNJ, waitMs = &_TIMEOUT_AUTOS_MS, onlyChildren = TRUE) FALLBACK NULL
IF !type.isBlank($_Autos-Processo) && ($_Autos-Processo === $_Selecionado-Processo) THEN
BEGIN
  IF $_CFG.MarcarLidos THEN
    tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $_Selecionado-Processo, mode = "equal", action = "click", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, onlyChildren = TRUE) FALLBACK NULL
  sync.signal("autos_prontos", $_Selecionado-Processo) FALLBACK NULL
  RETURN TRUE
END
RETURN FALSE
```

## Metodo Interno: organizarEtiquetasSeguro - Etiquetas Tp0..Tp3 + Saida com Mutex

- subtela: Painel-NgFrame
- gatilho: interno
- ativo: true
- variaveisLocais: _ExisteSaida:boolean=false, _Etiqueta:string=""

```marca
IF !$_CFG.EtiquetaAuto || $_Regra.VisualizarEtiqueta < 0 || type.isBlank($_Selecionado-Processo) THEN
  RETURN
IF $_Regra.VisualizarAutos && (type.isBlank($_Autos-Processo) || ($_Autos-Processo !== $_Selecionado-Processo)) THEN
  RETURN
LOCK $_s_Etiquetas, "exclusive"
BEGIN
  web.ensureOpen(@_Etiqueta-Bnt, @_Etiqueta-PesquisaTxt, 4000) FALLBACK NULL
  EXPR $__ExisteSaida = !type.isBlank($_CFG.EtiquetaSaidaTxt) && (web.contains($_CFG.EtiquetaSaidaTxt, target = @_Etiqueta-Atuais) FALLBACK FALSE)
  IF !$__ExisteSaida THEN
  BEGIN
    IF !type.isBlank($_CFG.RemoverTp0) THEN
      web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp0, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 80) FALLBACK NULL
    IF $_Regra.Tp1 && !type.isBlank($_CFG.RemoverTp1) THEN
      web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp1, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 80) FALLBACK NULL
    IF $_Regra.Tp2 && !type.isBlank($_CFG.RemoverTp2) THEN
      web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp2, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 80) FALLBACK NULL
    IF $_Regra.Tp3 && !type.isBlank($_CFG.RemoverTp3) THEN
      web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp3, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 80) FALLBACK NULL
    IF $_CFG.EtiquetaSaida && !type.isBlank($_CFG.EtiquetaSaidaTxt) THEN
    BEGIN
      EXPR $__Etiqueta = $_CFG.EtiquetaSaidaTxt
      IF web.exists(@_Etiqueta-MaisUsadas) THEN
      BEGIN
        FALLBACK
          web.pointerClick(@_Etiqueta-MaisUsadas)
        OR
          web.click(@_Etiqueta-MaisUsadas)
      END
      ELSE IF web.exists(@_Etiqueta-Incluir) THEN
      BEGIN
        FALLBACK
          web.pointerClick(@_Etiqueta-Incluir)
        OR
          web.click(@_Etiqueta-Incluir)
      END
      ELSE
      BEGIN
        web.fill(@_Etiqueta-PesquisaTxt, $__Etiqueta) FALLBACK NULL
        web.waitForElements(@_Etiqueta-Incluir, stabilizeMs = 150, visibleOnly = TRUE) FALLBACK NULL
        web.waitContent($__Etiqueta, target = @_Etiqueta-TabelaItens, timeoutMs = 3000) FALLBACK NULL
        FALLBACK
          web.pointerClick(@_Etiqueta-Incluir)
        OR
          web.click(@_Etiqueta-Incluir)
        OR
          web.clickText(@_Etiqueta-TabelaItens, $__Etiqueta)
        web.fill(@_Etiqueta-PesquisaTxt, "") FALLBACK NULL
      END
    END
  END
  IF $_Regra.VisualizarEtiqueta <= 0 THEN
    web.ensureClosed(@_Etiqueta-Bnt, @_Etiqueta-PesquisaTxt, 2000) FALLBACK NULL
END
```

## Metodo Interno: decidirEEncaminhar - Menu de Transicoes Reativo e Execucao Real

- subtela: Painel-NgFrame
- gatilho: interno
- ativo: true
- variaveisLocais: _BntEnc:string="", _OpFixO:string="", _ListaMovs:list=[], _MovSel:string=""

```marca
IF !web.exists(@_Tarefa-EncaminharBnt) THEN
  RETURN
web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
EXPR $__ListaMovs = web.readAll(@_Tarefa-EncaminharMenu, "Text") FALLBACK []
EXPR $__OpFixO = text.concat(logic.coalesce($_Regra.MovSugerido, ">>> Próximo Processo >>>"), "|", &_LISTA_MOVIMENTOS, "|>>> Configuracao <<<|Sair")
DIALOG select("Movimentar Processo (Otimizado)", text.concat($_ContadorProcSequencial + 1, " : ", $_Selecionado-Processo, $_Movimento_MensagemExtra), items = $__ListaMovs, fixed = $__OpFixO, buttons = "⚙ Configurar:Configurar|Executar:OK|Sair:Sair", onClose = "Configurar", button = $__BntEnc) -> $__MovSel
EXPR $_Movimento_MensagemExtra = ""
IF $__BntEnc === "Sair" || text.contains($__MovSel, "Sair") THEN
  STOP "Encerrado pelo operador"
IF $__BntEnc === "Configurar" || text.contains($__MovSel, "Configuracao") THEN
BEGIN
  EXPR $_inConfig = TRUE
  RETURN
END
IF type.isBlank($__MovSel) || text.startsWith($__MovSel, ">") THEN
BEGIN
  EXPR $_ContadorProcSequencial += 1
  RETURN
END
STATUS text.concat("Encaminhando: ", $__MovSel)
web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
web.clickText(@_Tarefa-EncaminharMenu, $__MovSel) FALLBACK NULL
web.waitChange(@_Selecionado, 12000, attr = "Text") FALLBACK NULL
dom.refreshBindings(@_Listagem-Item) FALLBACK NULL
IF $_Listagem-Processo === $_Selecionado-Processo THEN
  EXPR $_ContadorProcSequencial += 1
```

## Metodo Primario: mainModerno - Orquestrador Moderno (FSM + Signals + UI 0ms + IDB + Calendario)

- subtela: Painel-NgFrame
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://frontend.prd.cnj.cloud/#/painel-usuario-interno* | /#/painel-usuario-interno*
- variaveisLocais: _BntMod:string="", _DomTarefas:list=[], _SelOk:boolean=false, _HojeIso:string="", _DiaUtilTxt:string=""

```marca
IF !$_MainInicializado THEN
BEGIN
  EXPR $_CFG.NomeUsuario = prefs.get("NomeUsuario", logic.coalesce($_CFG.NomeUsuario, "Silmar")) FALLBACK "Silmar"
  EXPR $_CFG.EtiquetaSaidaTxt = prefs.get("EtiquetaSaida", logic.coalesce($_CFG.EtiquetaSaidaTxt, "Silmar TMP")) FALLBACK "Silmar TMP"
  fsm.define("ciclo_pje", { inicial: "ocioso", transicoes: { ocioso: { iniciar: "selecionando" }, selecionando: { auditar: "auditando_autos" }, auditando_autos: { decidir: "decidindo" }, decidindo: { concluir: "ocioso" } } }) FALLBACK NULL
  signal.create("proc_atual", "") FALLBACK NULL
  dom.watchObject(@_Selecionado, var = $_Selecionado-Processo, prop = "Text", regex = &_REGEX_CNJ, onRefresh = "aoSelecionarProcesso") FALLBACK NULL
  dom.watchObject(@_Listagem, var = $_Listagem-Tarefa, prop = "Text", regex = "^\\[.*?\\]\\s*(.*)$") FALLBACK NULL
  EXPR $__DomTarefas = web.readAll(@_Lista-TarefasPendentes, "Text") FALLBACK []
  STATUS text.concat("Tarefas carregadas: ", $__DomTarefas.length)
  EXPR $_MainInicializado = TRUE
END
flow.checkStop()
sync.throttle("ciclo_moderno", 150) FALLBACK NULL
IF $_inConfig THEN
BEGIN
  EXPR $_inConfig = FALSE
  DIALOG form(@@_cfg_inicial) -> $__BntMod
  WHILE $__BntMod === "Etiquetas..." MAX = 8 DO
  BEGIN
    DIALOG form(@@_cfg_etiquetas)
    DIALOG form(@@_cfg_inicial) -> $__BntMod
  END
  IF $__BntMod === "Cancelar" || $__BntMod === "Cancel" THEN
    STOP "Execucao cancelada pelo operador"
  prefs.set("NomeUsuario", $_CFG.NomeUsuario) FALLBACK NULL
  prefs.set("EtiquetaSaida", $_CFG.EtiquetaSaidaTxt) FALLBACK NULL
  IF $__BntMod === "Silente" THEN
    EXPR $_CFG.Selecionar = "Silente"
END
IF $_CFG.Selecionar === "Silente" THEN
BEGIN
  STATUS "Pronto (Moderno 159+ Silente) · Aguardando troca de processo..."
  IF !type.isBlank($_Selecionado-Processo) && ($_Selecionado-Processo !== $_Autos-Processo) THEN
    aoSelecionarModerno() FALLBACK NULL
  web.waitChange(@_Selecionado, 15000, attr = "Text") FALLBACK NULL
  RETURN
END
fsm.transition("ciclo_pje", "iniciar") FALLBACK NULL
EXPR $__SelOk = selecionarProcessoModerno() FALLBACK FALSE
IF !type.isBlank($_Selecionado-Processo) && $__SelOk THEN
BEGIN
  fsm.transition("ciclo_pje", "auditar") FALLBACK NULL
  EXPR $__HojeIso = date.plainDate() FALLBACK ""
  auditarAutosCompleto() FALLBACK NULL
  PARALLEL mode = "allSettled", timeoutMs = 12000
  BEGIN
    BRANCH
      aplicarEtiquetasModerno() FALLBACK NULL
    BRANCH
      rotinaTransitoJulgado() FALLBACK NULL
    BRANCH
      rotinaTopicoSinteseJef() FALLBACK NULL
  END
  fsm.transition("ciclo_pje", "decidir") FALLBACK NULL
  encaminharValidado() FALLBACK FALSE
  fsm.transition("ciclo_pje", "concluir") FALLBACK NULL
END
```

## Metodo Primario: aoSelecionarModerno - Atualizacao de Signal, Badge e Rotinas Silente

- subtela: Painel-NgFrame
- gatilho: ao_selecionar_processo
- ativo: true
- executarUmaVezPor: $_Selecionado-Processo
- variaveisLocais: _ChaveS:string="", _HojeIso:string="", _DiaUtilTxt:string=""

```marca
IF type.isBlank($_Selecionado-Processo) THEN
  RETURN
signal.set("proc_atual", $_Selecionado-Processo) FALLBACK NULL
G.SET $$_ProcessoAtivoGlobal = $_Selecionado-Processo, op = "ifDifferent" FALLBACK NULL
G.SET $$_SetorAtivoGlobal = logic.coalesce($_Listagem-Setor, $_Selecionado-Setor), op = "ifDifferent" FALLBACK NULL
G.SET $$_TarefaAtivaGlobal = logic.coalesce($_Selecionado-Tarefa, $_Listagem-Tarefa), op = "ifDifferent" FALLBACK NULL
EXPR $__HojeIso = date.plainDate() FALLBACK ""
STATUS text.concat("Moderno 159+ ativo: ", $_Selecionado-Processo)
IF $_CFG.Selecionar === "Silente" THEN
BEGIN
  dom.refreshBindings(@_Listagem) FALLBACK NULL
  EXPR $__ChaveS = logic.coalesce($_Listagem-Tarefa, $_Selecionado-Tarefa)
  IF !type.isBlank($__ChaveS) && ($__ChaveS !== $_TarefaListagemAntes) THEN
  BEGIN
    EXPR $_TarefaListagemAntes = $__ChaveS
    EXPR $_Regra = { VisualizarAutos: TRUE, VisualizarEtiqueta: 1, Tp1: TRUE, Tp2: FALSE, Tp3: FALSE, MovSugerido: "" }
    ##_tabelaMenuMovimentos.lookup("Tarefa_Cadastrada", $__ChaveS, operator = "contains", map = "Movimento_Selecionado:Regra.MovSugerido,VisualizarAutos:Regra.VisualizarAutos,VisualizarEtiqueta:Regra.VisualizarEtiqueta,EtiquetaTarefaTp1:Regra.Tp1,EtiquetaTarefaTp2:Regra.Tp2,EtiquetaTarefaTp3:Regra.Tp3")
  END
  auditarAutosCompleto() FALLBACK NULL
  PARALLEL mode = "allSettled", timeoutMs = 12000
  BEGIN
    BRANCH
      aplicarEtiquetasModerno() FALLBACK NULL
    BRANCH
      rotinaTransitoJulgado() FALLBACK NULL
    BRANCH
      rotinaTopicoSinteseJef() FALLBACK NULL
  END
END
```

## Metodo Interno: selecionarProcessoModerno - Selecao Reativa e Lookup de Tarefa

- subtela: Painel-NgFrame
- gatilho: interno
- ativo: true
- variaveisLocais: _ChaveMod:string=""

```marca
dom.refreshBindings(@_Listagem) FALLBACK NULL
EXPR $__ChaveMod = logic.coalesce($_Listagem-Tarefa, $_Selecionado-Tarefa)
IF !type.isBlank($__ChaveMod) && $__ChaveMod !== $_TarefaListagemAntes THEN
BEGIN
  EXPR $_TarefaListagemAntes = $__ChaveMod
  EXPR $_Regra = { VisualizarAutos: TRUE, VisualizarEtiqueta: 1, Tp1: TRUE, Tp2: FALSE, Tp3: FALSE, MovSugerido: "" }
  ##_tabelaMenuMovimentos.lookup("Tarefa_Cadastrada", $__ChaveMod, operator = "contains", map = "Movimento_Selecionado:Regra.MovSugerido,VisualizarAutos:Regra.VisualizarAutos,VisualizarEtiqueta:Regra.VisualizarEtiqueta,EtiquetaTarefaTp1:Regra.Tp1,EtiquetaTarefaTp2:Regra.Tp2,EtiquetaTarefaTp3:Regra.Tp3")
END
IF $_CFG.Selecionar === "Manual" THEN
BEGIN
  dom.waitAndSync(@_Selecionado, $_Selecionado-Processo, "Text", 4000) FALLBACK ""
  RETURN !type.isBlank($_Selecionado-Processo)
END
dom.refreshBindings(@_Listagem-Item) FALLBACK NULL
IF type.isBlank($_Listagem-Processo) THEN
BEGIN
  EXPR $_inConfig = TRUE
  RETURN FALSE
END
IF $_Selecionado-Processo !== $_Listagem-Processo THEN
BEGIN
  web.smartClick(@_Listagem-Item) FALLBACK web.click(@_Listagem-Item)
  sync.domStable(@_Selecionado, 120, 4000) FALLBACK NULL
  dom.waitAndSync(@_Selecionado, $_Selecionado-Processo, "Text", 5000) FALLBACK ""
END
RETURN (!type.isBlank($_Selecionado-Processo) && ($_Selecionado-Processo === $_Listagem-Processo))
```

## Metodo Interno: auditarAutosCompleto - Abertura, Leitura de Timeline e Log em IndexedDB

- subtela: Painel-NgFrame
- gatilho: interno
- ativo: true
- variaveisLocais: _VerifM:record=null, _Docs:list=[], _Fases:list=[], _ResumoAud:record=null

```marca
IF !$_Regra.VisualizarAutos || type.isBlank($_Selecionado-Processo) THEN
  RETURN NULL
EXPR $__VerifM = tab.verify(#_Consulta-Processo, @_Autos, expected = $_Selecionado-Processo, regex = &_REGEX_CNJ, waitMs = 4500, onlyChildren = TRUE) FALLBACK NULL
IF !$__VerifM || !$__VerifM.ok THEN
BEGIN
  IF $__VerifM && $__VerifM.opened && ($__VerifM.isBlank || $__VerifM.mismatch) THEN
    tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $_Selecionado-Processo, mode = "notEqual", action = "clickAndClose", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, onlyChildren = TRUE) FALLBACK NULL
  IF web.exists(@_BntAutos) THEN
  BEGIN
    web.smartClick(@_BntAutos) FALLBACK web.pointerClick(@_BntAutos)
    tab.verify(#_Consulta-Processo, @_Autos, expected = $_Selecionado-Processo, regex = &_REGEX_CNJ, waitMs = &_TIMEOUT_AUTOS_MS, onlyChildren = TRUE) FALLBACK NULL
  END
END
IF type.isBlank($_Autos-Processo) || ($_Autos-Processo !== $_Selecionado-Processo) THEN
  RETURN NULL
IF $_CFG.MarcarLidos THEN
  tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $_Selecionado-Processo, mode = "equal", action = "click", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, onlyChildren = TRUE) FALLBACK NULL
sync.signal("autos_prontos", $_Selecionado-Processo) FALLBACK NULL
tab.action(#_Consulta-Processo, target = @_Autos, regex = &_REGEX_CNJ, expected = $_Selecionado-Processo, mode = "notEqual", action = "clickAndClose", actionTarget = @_Autos-MarcarLidos, ifVar = $_CFG.MarcarLidos, onlyChildren = TRUE) FALLBACK NULL
EXPR $__Docs = tab.readAll(#_Consulta-Processo, @_Autos-DocTimeLine, onlyChildren = TRUE) FALLBACK []
EXPR $__Fases = tab.readAll(#_Consulta-Processo, @_Autos-FaseTimeLine, onlyChildren = TRUE) FALLBACK []
EXPR $__ResumoAud = { processo: $_Selecionado-Processo, docs: $__Docs.length, fases: $__Fases.length, data: date.plainDate() }
db.put("auditoria_pje", $_Selecionado-Processo, $__ResumoAud) FALLBACK NULL
RETURN $__ResumoAud
```

## Metodo Interno: aplicarEtiquetasModerno - Organizacao de Etiquetas com Mutex

- subtela: Painel-NgFrame
- gatilho: interno
- ativo: true
- variaveisLocais: _JaTemSaida:boolean=false, _Etiqueta:string=""

```marca
IF !$_CFG.EtiquetaAuto || $_Regra.VisualizarEtiqueta < 0 || type.isBlank($_Selecionado-Processo) THEN
  RETURN
IF $_Regra.VisualizarAutos && (type.isBlank($_Autos-Processo) || ($_Autos-Processo !== $_Selecionado-Processo)) THEN
  RETURN
LOCK $_s_Etiquetas, "exclusive"
BEGIN
  web.ensureOpen(@_Etiqueta-Bnt, @_Etiqueta-PesquisaTxt, 4000) FALLBACK NULL
  EXPR $__JaTemSaida = !type.isBlank($_CFG.EtiquetaSaidaTxt) && (web.contains($_CFG.EtiquetaSaidaTxt, target = @_Etiqueta-Atuais) FALLBACK FALSE)
  IF !$__JaTemSaida THEN
  BEGIN
    IF !type.isBlank($_CFG.RemoverTp0) THEN
      web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp0, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 80) FALLBACK NULL
    IF $_Regra.Tp1 && !type.isBlank($_CFG.RemoverTp1) THEN
      web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp1, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 80) FALLBACK NULL
    IF $_Regra.Tp2 && !type.isBlank($_CFG.RemoverTp2) THEN
      web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp2, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 80) FALLBACK NULL
    IF $_Regra.Tp3 && !type.isBlank($_CFG.RemoverTp3) THEN
      web.clickMatching(@_Etiqueta-RemoverBtn, $_CFG.RemoverTp3, attr = "title", excludeRegex = $_CFG.EtiquetaSaidaTxt, delayMs = 80) FALLBACK NULL
    IF $_CFG.EtiquetaSaida && !type.isBlank($_CFG.EtiquetaSaidaTxt) THEN
    BEGIN
      EXPR $__Etiqueta = $_CFG.EtiquetaSaidaTxt
      IF web.exists(@_Etiqueta-MaisUsadas) THEN
      BEGIN
        FALLBACK
          web.pointerClick(@_Etiqueta-MaisUsadas)
        OR
          web.click(@_Etiqueta-MaisUsadas)
      END
      ELSE IF web.exists(@_Etiqueta-Incluir) THEN
      BEGIN
        FALLBACK
          web.pointerClick(@_Etiqueta-Incluir)
        OR
          web.click(@_Etiqueta-Incluir)
      END
      ELSE
      BEGIN
        web.fill(@_Etiqueta-PesquisaTxt, $__Etiqueta) FALLBACK NULL
        web.waitForElements(@_Etiqueta-Incluir, stabilizeMs = 150, visibleOnly = TRUE) FALLBACK NULL
        web.waitContent($__Etiqueta, target = @_Etiqueta-TabelaItens, timeoutMs = 3000) FALLBACK NULL
        FALLBACK
          web.pointerClick(@_Etiqueta-Incluir)
        OR
          web.click(@_Etiqueta-Incluir)
        OR
          web.clickText(@_Etiqueta-TabelaItens, $__Etiqueta)
        web.fill(@_Etiqueta-PesquisaTxt, "") FALLBACK NULL
      END
    END
  END
  IF $_Regra.VisualizarEtiqueta <= 0 THEN
    web.ensureClosed(@_Etiqueta-Bnt, @_Etiqueta-PesquisaTxt, 2000) FALLBACK NULL
END
```

## Metodo Interno: rotinaTopicoSinteseJef - Topico-Sintese JEF

- subtela: Frame-Tarefa
- gatilho: interno
- ativo: true

```marca
IF web.exists(@_Jef-TopicoCxIntimacao) || web.exists(@_Jef-TabelaIntimacoes) || !web.exists(@_Jef-TopicoImplantarAgora) THEN
  RETURN
LOCK $_s_TopicoSintese, "exclusive"
BEGIN
  web.check(@_Jef-TopicoImplantarAgora) FALLBACK web.pointerClick(@_Jef-TopicoImplantarAgora)
  web.waitForElements(@_Jef-TopicoAdicionar, stabilizeMs = 120, visibleOnly = TRUE) FALLBACK NULL
  web.pointerClick(@_Jef-TopicoAdicionar) FALLBACK web.click(@_Jef-TopicoAdicionar)
END
```

## Metodo Interno: rotinaTransitoJulgado - Transito em Julgado com Calendario Oficial

- subtela: Frame-Tarefa
- gatilho: interno
- ativo: true
- variaveisLocais: _TxtTrM:string="", _DtTrM:string="", _ProxUtil:string=""

```marca
IF !web.exists(@_Tarefa-TxtDtTransito) THEN
  RETURN
EXPR $__TxtTrM = web.read(@_Tarefa-TxtDtTransito, "Text") FALLBACK ""
EXPR $__DtTrM = regex.parse($__TxtTrM, "(\\d{2}/\\d{2}/\\d{4})", 1) FALLBACK ""
IF !type.isBlank($__DtTrM) THEN
BEGIN
  web.fill(@_Tarefa-InDtTransito, $__DtTrM) FALLBACK NULL
  EXPR $__ProxUtil = date.nextBusinessDay(date.plainDate(), 1) FALLBACK ""
  EXPR $_Movimento_MensagemExtra = text.concat(" | Transito: ", $__DtTrM, " (Prox. util: ", $__ProxUtil, ")")
  STATUS text.concat("Transito validado: ", $__DtTrM)
END
```

## Metodo Interno: encaminharValidado - Encaminhamento com Schema Validate e Registro IDB

- subtela: Painel-NgFrame
- gatilho: interno
- ativo: true
- variaveisLocais: _CheckM:record=null, _BntM:string="", _FixM:string="", _ListaMovs:list=[], _MovSel:string=""

```marca
EXPR $__CheckM = schema.validate({ processo: $_Selecionado-Processo }, { required: ["processo"] }) FALLBACK { valido: FALSE }
IF !$__CheckM.valido || !web.exists(@_Tarefa-EncaminharBnt) THEN
  RETURN FALSE
web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
EXPR $__ListaMovs = web.readAll(@_Tarefa-EncaminharMenu, "Text") FALLBACK []
EXPR $__FixM = text.concat(logic.coalesce($_Regra.MovSugerido, ">>> Próximo Processo >>>"), "|", &_LISTA_MOVIMENTOS, "|>>> Configuracao <<<|Sair")
DIALOG select("Movimentar Processo (Moderno 159+)", text.concat($_ContadorProcSequencial + 1, " : ", $_Selecionado-Processo, $_Movimento_MensagemExtra), items = $__ListaMovs, fixed = $__FixM, buttons = "⚙ Configurar:Configurar|Executar:OK|Sair:Sair", onClose = "Configurar", button = $__BntM) -> $__MovSel
EXPR $_Movimento_MensagemExtra = ""
IF $__BntM === "Sair" || text.contains($__MovSel, "Sair") THEN
  STOP "Encerrado pelo operador"
IF $__BntM === "Configurar" || text.contains($__MovSel, "Configuracao") THEN
BEGIN
  EXPR $_inConfig = TRUE
  RETURN FALSE
END
IF type.isBlank($__MovSel) || text.startsWith($__MovSel, ">") THEN
BEGIN
  EXPR $_ContadorProcSequencial += 1
  RETURN FALSE
END
STATUS text.concat("Encaminhando (Moderno): ", $__MovSel)
web.ensureOpen(@_Tarefa-EncaminharBnt, @_Tarefa-EncaminharMenu, 4000) FALLBACK NULL
web.clickText(@_Tarefa-EncaminharMenu, $__MovSel) FALLBACK NULL
web.waitChange(@_Selecionado, 12000, attr = "Text") FALLBACK NULL
db.put("movimentos_pje", $_Selecionado-Processo, { movimento: $__MovSel, data: date.plainDate() }) FALLBACK NULL
dom.refreshBindings(@_Listagem-Item) FALLBACK NULL
IF $_Listagem-Processo === $_Selecionado-Processo THEN
  EXPR $_ContadorProcSequencial += 1
RETURN TRUE
```

## Estilos CSS

```css
/* Anti-Ampulhetas PJe (origin: USER - Parte 2.1 / ADR-185) */
[id="movimentarRegion:status.stop"],
[id*="mploading" i],
[class*="mploading" i] {
  pointer-events: none !important;
  cursor: auto !important;
  opacity: 0.01 !important;
  z-index: -99999 !important;
}
*, *::before, *::after {
  animation-delay: 0s !important;
  transition-duration: 0s !important;
}
```
