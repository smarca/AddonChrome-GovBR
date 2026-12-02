## Globais Compartilhadas
| Nome | Tipo | Valor Inicial | Semaforo | Permissoes | Descricao |
| :--- | :--- | :--- | :--- | :--- | :--- |
| g_ProcessoAtivoGlobal | string | - | rwlock_intent | 1 | Numero CNJ ativo sincronizado entre contextos e guias |

# Contexto: pje_trf1_1g - PJe 1º Grau - TRF1

- canal: beta
- habilitado: true
- configuracaoInicial: dialogoCfg
- urlsBase: https://pje1g.trf1.jus.br/ | https://pje1gbeta.trf1.jus.br/
- dominiosAutoAtivacao: https://pje1g.trf1.jus.br/* | https://pje1gbeta.trf1.jus.br/* | https://frontend.prd.cnj.cloud/*

## Propriedades e Estado Inicial
| Variavel | Tipo | Valor Inicial |
| :--- | :--- | :--- |
| v_CFGSelecionar | string | Silente |
| v_CFGPrimeiroPlano | boolean | true |
| v_CFGMarcarLidosDocsAutos | boolean | true |
| v_CFGPrazosEmAbertoVerf | boolean | false |
| v_CFGEtiquetaAuto | boolean | true |
| v_CFGEtiquetaEntrada | boolean | false |
| v_CFGEtiquetaSaida | boolean | true |
| v_CFGEtiquetaControleExcludente | boolean | false |
| v_CFGEtqtListaRemoverTp0Txt | string | [A] Decisão CNJ - Prazo Suspenso AGU |
| v_CFGEtqtListaRemoverTp1Lista | string | .?A.? Contestação\|.?A.? Réplica\|.?A.? Convertido\|.?A.? Aditamento\|.?A.? Emenda\|Análise Tutela\|Aguardando Assinatura |
| v_CFGEtqtListaRemoverTp2Lista | string | Citar\|Intimar\|Notificar\|Concluir\|Correções\|Homologar\|Proposta\|Ap(o\|ó)s |
| v_CFGEtqtListaRemoverTp3Lista | string | Dist\.\|Perit(o\|a)\|Evoluir\|Expedir\|Minutar\|Analisar\|Designar\|Arquivar\|Certificar\|Remeter\|Reme(ç\|c)a Necess(á\|a)ria\|laudo\|pauta\|correç\|pedido\|prevenção\|multirão\|perícia\|suspens\|impugna |
| v_CFGEtqtListaIncluir1 | string | - |
| v_CFGEtqtListaIncluir2 | string | - |
| c_NomeUsuario | string | Operador |
| c_Mov_NHistExtra | number | 5 |
| v_EtiquetaEntrada | string | - |
| v_EtiquetaSaida | string | - |
| v_EtqTp1 | boolean | false |
| v_EtqTp2 | boolean | false |
| v_UsarHistorico | boolean | true |
| v_VisualizarAutos | boolean | true |
| v_Movimento_Primeiro | string | >>> Próximo Processo >>> |
| v_Movimento_Ultimo | string | - |
| v_Movimento_Historico | string | - |
| v_Movimento_Selecionado | string | - |
| v_Movimento_Sugerido | string | - |
| v_Movimento_OK | boolean | false |
| v_PrazosEmAberto_Existe | boolean | false |
| v_ContadorProcSequencial | number | 0 |
| v_ContadorProcSequencialX | number | 0 |
| v_AvancarContador | boolean | true |
| _Processo_Agora_Autos | string | - |
| _Processo_Agora_Tarefa | string | - |
| _Processo_Agora_Tarefa_N | string | - |
| _Processo_Agora_Listagem | string | - |
| _Processo_Agora_Listagem_N | string | - |
| _Setor_Agora_Listagem | string | - |
| _Tarefa_Agora_TXT | string | - |
| _Tarefa_Agora_Tarefa | string | - |
| _Tarefa_Agora_Listagem | string | - |
| _Tarefa_Agora_Processos_QtdMax | number | 0 |
| v_Chk_ProcTarefa | boolean | false |
| v_inConfig | boolean | false |
| v_inConfigEtiquetas | boolean | false |

## Variaveis Internas com Semaforo
| Nome | Tipo | Semaforo | Permissoes | EsperaSeg | Descricao |
| :--- | :--- | :--- | :--- | :--- | :--- |
| s_ControleAbaAutos | boolean | rwlock_intent | 1 | 5 | Controle atomico de abertura e fechamento da guia de Autos Digitais |
| s_ControleEtiquetas | boolean | mutex | 1 | 5 | Exclusao mutua na manipulacao de etiquetas da tarefa |

## Globais Associadas por Apelido
| Apelido Local | Global Origem |
| :--- | :--- |
| al_ProcessoGlobal | g_ProcessoAtivoGlobal |

## Telas e Dialogos Compactos

### Tela: cfg_inicial - Parâmetros Iniciais (Compacto)
- compacta: true
- botoes: Automatizar | Etiquetas... | Silente | Cancel
| Variavel | Tipo | Rotulo | Opcoes | Grupo |
| :--- | :--- | :--- | :--- | :--- |
| v_CFGSelecionar | select | Como selecionar o processo? | Silente, Manual, Sequencial, Loop | Execução |
| v_CFGPrimeiroPlano | checkbox | Escolher Movimentação na Janela Principal | - | Execução |
| v_CFGMarcarLidosDocsAutos | checkbox | Marcar documentos dos Autos como Lidos | - | Autos |
| v_CFGPrazosEmAbertoVerf | checkbox | Verificar Prazos em Aberto na Timeline | - | Autos |
| v_CFGEtiquetaAuto | checkbox | Aplicar Regras Automáticas de Etiquetas | - | Etiquetas |

### Tela: cfg_etiquetas - Regras de Etiquetas Tp0..Tp3 (Compacto)
- compacta: true
- botoes: Salvar | Voltar
| Variavel | Tipo | Rotulo | Opcoes | Grupo |
| :--- | :--- | :--- | :--- | :--- |
| v_CFGEtqtListaRemoverTp0Txt | text | Remover Tp0 (sempre) | - | Remoção |
| v_CFGEtqtListaRemoverTp1Lista | text | Remover Tp1 (regex) | - | Remoção |
| v_CFGEtqtListaRemoverTp2Lista | text | Remover Tp2 (regex) | - | Remoção |
| v_CFGEtqtListaRemoverTp3Lista | text | Remover Tp3 (regex) | - | Remoção |
| v_CFGEtqtListaIncluir1 | text | Incluir 1 (ex: ?) | - | Inclusão |
| v_CFGEtqtListaIncluir2 | text | Incluir 2 (etiqueta extra) | - | Inclusão |
| v_CFGEtiquetaEntrada | checkbox | Marcar Etiqueta de Entrada | - | Controle |
| v_CFGEtiquetaSaida | checkbox | Marcar Etiqueta de Saída | - | Controle |
| v_CFGEtiquetaControleExcludente | checkbox | Entrada/Saída excludentes | - | Controle |

## Subtelas, Subframes & Estados
| ID | Tipo | Pai | Nome | Rotas | Excluir Rotas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| painel_tarefas | janela | - | Painel do Usuário Interno (Início, Listagem e Tarefas) | /pje/ng2/dev.seam#/painel-usuario-interno*, /pje/ng2/*, https://frontend.prd.cnj.cloud/* | - |
| frame_tarefa_processo | iframe | painel_tarefas | Frame da Tarefa / Minuta / Tópico-Síntese | /pje/Processo/movimentar.seam*, /pje/Processo/* | *listAutosDigitais.seam* |
| autos_digitais | janela | - | Janela / Guia de Autos Digitais | /pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam* | - |

### Estados Declarativos das Subtelas
| Subtela | ID Estado | Variavel | Fonte | Objeto | Regex | Grupo |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| painel_tarefas | tarefa_atual_listagem | _Tarefa_Agora_TXT | objeto_dom | listagemTarefa | - | 1 |
| painel_tarefas | tarefa_atual_processo | _Tarefa_Agora_Tarefa | objeto_dom | tarefaProcessoTarefa | - | 1 |
| painel_tarefas | processo_atual_cnj | _Processo_Agora_Tarefa_N | objeto_dom | tarefaProcessoTarefa | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | 1 |
| frame_tarefa_processo | processo_frame_cnj | _Processo_Agora_Tarefa_N | objeto_dom | tarefaProcessoTarefa | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | 1 |
| autos_digitais | processo_dom_autos | _Processo_Agora_Autos | objeto_dom | autosNProc | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | 1 |
| autos_digitais | processo_titulo_guia | _Processo_Titulo_Autos | titulo_documento | - | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | 1 |

### Subframes & Regioes
| Subtela | ID Regiao | Tipo | Nome | Seletor |
| :--- | :--- | :--- | :--- | :--- |
| painel_tarefas | iframe_ngframe | iframe | Iframe Principal da Tarefa (ngFrame) | iframe#ngFrame |
| painel_tarefas | regiao_listagem | div | Painel Lateral de Listagem de Processos | #divProcessosTarefa, #processosTarefa |
| painel_tarefas | modal_etiquetas | modal | Popover de Gerenciamento de Etiquetas | #pje-mais-r-tabelaEtiquetasMaisUsadas |
| frame_tarefa_processo | regiao_topico_sintese | div | Seção Tópico-Síntese (JEF) | table[id*='modalIntimacaoInssContentTable'] |
| autos_digitais | regiao_timeline_docs | div | Timeline de Documentos | #divTimeLine |

## Objetos DOM
> Nota do Motor: seletores CSS suportam travessia cross-iframe automática, interpolação `${var}` e pseudo-seletor `:eq(N)` resolvido pelo motor `JusGovAutomateSeletores`.

| ID | Subtela | Tipo | Seletor | Descricao |
| :--- | :--- | :--- | :--- | :--- |
| autosPesquisa | autos_digitais | CSS | input[id='divTimeLine:txtPesquisa'] | Campo de pesquisa na timeline (sinalizador OK) |
| autosNProc | autos_digitais | CSS | #pageBody form#navbar ul li a.titulo-topo.dropdown-toggle.titulo-topo-desktop | Número do processo no topo dos Autos |
| autosMarcarLidos | autos_digitais | CSS | .panel-doc-nao-lido input[value='Marcar todos como lidos'] | Botão Marcar todos os documentos como lidos |
| autosFaseTimeLine | autos_digitais | CSS | form#divTimeLine [id='divTimeLine:divEventosTimeLine'] [id='divTimeLine:eventosTimeLineElement'] span.text-upper.texto-movimento | Movimentos e prazos na timeline dos Autos |
| listagemPesquisaTxt | painel_tarefas | CSS | #divProcessosTarefa input#inputPesquisaTarefas | Campo de pesquisa de processos na tarefa |
| listagemPesquisaBnt | painel_tarefas | CSS | #divProcessosTarefa button[title='Pesquisar'] | Botão pesquisar na listagem |
| listagemTarefa | painel_tarefas | CSS | #divProcessosTarefa > #divActions span[class*='tarefa'] | Rótulo da tarefa atual na listagem |
| listagemPaginador | painel_tarefas | CSS | #agrupador-etiqueta-aberta p-datalist p-paginator p-dropdown label | Contador/paginador da listagem |
| listagemProcessoItem | painel_tarefas | CSS | #agrupador-etiqueta-aberta a.selecionarProcesso:eq(${v_ContadorProcSequencialX}) span:eq(1) | Card do processo na posição sequencial |
| ampulhetaListagem | painel_tarefas | CSS | #divProcessosTarefa > spinner > div > mat-progress-spinner > svg > circle | Spinner de carregamento da listagem |
| ampulhetaTarefa | painel_tarefas | CSS | #conteudoTarefa > spinner > div > mat-progress-spinner > svg > circle | Spinner de carregamento da tarefa |
| ampulhetaNotificacaoEtqt | painel_tarefas | CSS | app-root > simple-notifications > div > simple-notification > div | Notificação temporária de etiquetas |
| etiquetaBnt | painel_tarefas | CSS | #frameTarefas button#btn-gerenciar-etiquetas | Botão abrir gerenciador de etiquetas |
| etiquetaAtuais | painel_tarefas | CSS | #frameTarefas span[title*='Excluir etiqueta'] | Botões de exclusão das etiquetas atuais |
| etiquetaIncluir | painel_tarefas | CSS | #frameTarefas table#pje-mais-r-tabelaEtiquetasMaisUsadas td[title^='Adicionar Etiqueta:'] | Célula de inclusão rápida de etiqueta |
| etiquetaPesquisaTxt | painel_tarefas | CSS | input#pje-mais-r-pesquisaEtiquetas | Campo de busca de etiqueta |
| etiquetaPesquisaIncluir | painel_tarefas | CSS | #frameTarefas tr[title*='${v_EtiquetaSaida}'] td | Linha da etiqueta pesquisada para incluir |
| tarefaProcessoTarefa | painel_tarefas | CSS | #frameTarefas div > a[class*='processo']:eq(0) | Link com classe e número CNJ no cabeçalho da tarefa |
| tarefaLerAutosBnt | painel_tarefas | CSS | #frameTarefas pje-link-autos-digitais button | Botão abrir Autos Digitais no cabeçalho da tarefa |
| tarefaEncaminharBnt | painel_tarefas | CSS | #frameTarefas button#btnTransicoesTarefa | Botão Encaminhar (transições da tarefa) |
| tarefaEncaminharMenu | painel_tarefas | CSS | #frameTarefas ul > li > a | Opções do menu de encaminhamento |
| tarefaTxtDtTransito | frame_tarefa_processo | CSS | span[id*='avisoTransito'] > div | Aviso contendo data sugerida para trânsito em julgado |
| tarefaInDtTransito | frame_tarefa_processo | CSS | input[class*='dataTransito'][id*='dataTransito'] | Input da data de trânsito em julgado |
| jefTopicoImplantarAgora | frame_tarefa_processo | CSS | input[id*='checkboxEnvioImediatoDecoration:checkboxEnvioImediato' i] | Checkbox Implantar/Envio Imediato INSS (Tópico-Síntese) |
| jefTopicoAdicionar | frame_tarefa_processo | CSS | input[id*='btnAdicionarItemServicoInss' i] | Botão Adicionar Item de Serviço INSS |

## Tabela: tabelaMenuMovimentos - Matriz Tarefas e Movimentos
| Tarefa_Cadastrada | Movimento_Selecionado | VisualizarAutos | EtiquetaTarefaTp1 | EtiquetaTarefaTp2 | Historico |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Analisar determinações | - | true | true | true | true |
| Analisar secretaria | - | true | true | true | true |
| Analisar secretaria - Perícia | - | true | true | true | true |
| Analisar secretaria - urgente | - | true | true | true | true |
| Atos preparatórios de audiência | - | true | true | false | true |
| Avaliar determinações do magistrado | - | true | true | true | true |
| Certificar decurso de prazo | Certificar o trânsito em julgado | true | false | false | false |
| Certificar o trânsito em julgado | Prosseguir após trânsito em julgado | true | false | false | false |
| Confeccionar ato | Assinar ato | false | false | false | false |
| Confeccionar documento | Enviar para assinatura | false | false | false | false |
| Controlar perícia | - | true | false | false | true |
| Cumprir determinações | - | true | true | true | true |
| Cumprir determinações - urgente | - | true | true | true | true |
| Dar ciência às partes | Intimar | true | false | false | false |
| Desarquivar processo | Analisar secretaria | true | false | false | false |
| Designar audiência | - | true | false | false | true |
| Efetuar redistribuição | Redistribuir | true | false | false | false |
| Elaborar alvará | Enviar para assinatura | true | false | false | false |
| Elaborar cálculos | - | true | false | false | true |
| Elaborar certidão | - | true | false | false | true |
| Elaborar documento | - | true | false | false | true |
| Elaborar expediente | - | true | true | false | true |
| Enviar para publicação | Publicar DJe | false | false | false | false |
| Expedir requisição de pagamento | - | true | false | false | true |
| Intimar | - | true | false | false | true |
| Lançar movimentação | - | true | true | true | true |
| Minutar ato | Enviar para revisão | true | true | false | true |
| Minutar decisão | Concluso para decisão | true | true | false | true |
| Minutar despacho | Concluso para despacho | true | true | false | true |
| Minutar sentença | Concluso para sentença | true | true | false | true |
| Preparar comunicação | Enviar comunicação | true | false | false | true |
| Realizar ato ordinatório | Intimar | true | true | false | true |
| Retificar autuação | Finalizar retificação | true | false | false | false |
| Revisar Sentença - Secretaria | Concluso para sentença | true | true | false | true |
| Triagem inicial | Concluso para decisão | true | false | false | true |

## Metodo Primario: pje_ao_selecionar_processo - PJe - Ciclo Reativo ao Selecionar Processo (Manual / Silente)
- subtela: painel_tarefas
- gatilho: ao_selecionar_processo
- ativo: true
- concorrencia: paralela

```jg
// Disparado ao clicar em um processo na listagem esquerda e confirmar sua abertura no frame direito
subscreen.read("painel_tarefas")
this.getInfoProcessoTarefa()
if (isBlank(this._Processo_Agora_Tarefa_N)) {
  return
}
this.getInfoTarefaListagem()
parallel(mode="allSettled", timeoutMs=25000) {
  branch {
    this.autosDocsAbrir()
    this.autosDocsFechar()
    if (this.v_CFGPrazosEmAbertoVerf) {
      this.prazosFases()
    }
  }
  branch {
    if (this.v_CFGEtiquetaAuto) {
      this.etiquetaTarefas()
    }
  }
  branch {
    this.tarefaModAuto()
  }
}
if (this.v_CFGSelecionar != "Silente") {
  this.dialogoAcao()
  this.movimentarChk()
}
```

## Metodo Primario: pje_jef_topico_sintese - PJe (JEF) - Ativacao Automatizada do Topico-Sintese
- subtela: frame_tarefa_processo
- gatilho: ao_carregar_frame_tarefa
- ativo: true
- concorrencia: paralela
- quandoObjetoExiste: jefTopicoImplantarAgora
- executarUmaVezPor: ${_Processo_Agora_Tarefa_N}
```jg
subscreen.read("frame_tarefa_processo")
status("Ativando Tópico-Síntese JEF (${this._Processo_Agora_Tarefa_N})...")
this.v_MarcouTopico = web.check(obj.jefTopicoImplantarAgora)
if (this.v_MarcouTopico) {
  wait(250)
  if (web.exists(obj.jefTopicoAdicionar)) {
    web.click(obj.jefTopicoAdicionar)
  }
  this.v_TopicoSinteseAtivado = true
}
```
## Metodo Primario: main - Orquestrador Completo do Ciclo PJe (Manual / Sequencial / Loop)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true
- concorrencia: sequencial

```jg
// Fluxo principal completo OO + Procedural (zero sintaxe PAD legada)
try "Startup" onError="stop" {
  this.valoresPadrao()
}
while (true) max=500 {
  checkStop()
  try "CicloPrincipal" onError="continue" {
    this.getInfoTarefaListagem()
    // Configuracao inicial (dialogoCfg) e separada e acionada exclusivamente pelo botao Configurar (engrenagem)
    if (this.v_CFGSelecionar == "Manual" || this.v_CFGSelecionar == "Silente") {
      // Modo Manual / Silente: aguarda o operador entrar na tarefa e clicar manualmente no processo
      this.aguardarNovoProcesso()
    } else {
      // Modo Sequencial / Loop: seleciona o processo na listagem automaticamente
      this.selecionarListaAutos()
    }
    parallel(mode="allSettled", timeoutMs=25000) {
      branch {
        this.autosDocsAbrir()
        this.autosDocsFechar()
        this.prazosFases()
      }
      branch {
        this.etiquetaTarefas()
      }
      branch {
        this.tarefaModAuto()
      }
    }
    this.dialogoAcao()
    this.movimentarChk()
    this.listagemChk()  }
}
```

## Metodo Interno: valoresPadrao - Inicializar Estado da Sessao
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this.v_ContadorProcSequencial = 0
this.v_ContadorProcSequencialX = 0
this.v_AvancarContador = true
this.v_Movimento_OK = false
this.v_PrazosEmAberto_Existe = false
this.v_Chk_ProcTarefa = false
this.v_EtiquetaEntrada = "[Entrada] ${this.c_NomeUsuario}"
this.v_EtiquetaSaida = "[Saída] ${this.c_NomeUsuario}"
```

## Metodo Interno: checkagem - Consistencia Listagem x Tarefa
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_CFGSelecionar == "Manual" || this.v_CFGSelecionar == "Silente") {
  this.v_Chk_ProcTarefa = !isBlank(this._Processo_Agora_Tarefa_N)
} else {
  this.v_Chk_ProcTarefa = !isBlank(this._Processo_Agora_Listagem_N) && (this._Processo_Agora_Listagem_N == this._Processo_Agora_Tarefa_N)
}
return this.v_Chk_ProcTarefa
```

## Metodo Interno: getInfoTarefaListagem - Ler Tarefa Atual, Regra e Paginador
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
web.waitGone(obj.ampulhetaListagem, 12000)
this._Tarefa_Agora_TXT = web.read(obj.listagemTarefa)
this._Setor_Agora_Listagem = regex.parse(this._Tarefa_Agora_TXT, "^\\[(.*?)\\]\\s*(.*)$", 1)
this._Tarefa_Agora_Listagem = regex.parse(this._Tarefa_Agora_TXT, "^\\[(.*?)\\]\\s*(.*)$", 2)
if (isBlank(this._Tarefa_Agora_Listagem)) {
  this._Tarefa_Agora_Listagem = "${this._Tarefa_Agora_TXT}"
}
this.setInfoTarefa()
this._Paginador_Bruto = web.read(obj.listagemPaginador)
this._Tarefa_Agora_Processos_QtdMax = regex.parse(this._Paginador_Bruto, "(\\d+)\\s*$", 1)
```

## Metodo Interno: setInfoTarefa - Aplicar Regra da Tabela tabelaMenuMovimentos
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this.v_VisualizarAutos = true
this.v_EtqTp1 = true
this.v_EtqTp2 = false
this.v_RegraTarefaEncontrada = table.tabelaMenuMovimentos.lookup("Tarefa_Cadastrada", "${this._Tarefa_Agora_Listagem}", operator="contains", map="Movimento_Selecionado:v_Movimento_Sugerido,VisualizarAutos:v_VisualizarAutos,EtiquetaTarefaTp1:v_EtqTp1,EtiquetaTarefaTp2:v_EtqTp2,Historico:v_UsarHistorico")
if (!isBlank(this.v_Movimento_Sugerido)) {
  this.v_Movimento_Selecionado = "${this.v_Movimento_Sugerido}"
}
```

## Metodo Interno: getInfoProcessoListagem - Ler CNJ na Listagem
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this._Processo_Agora_Listagem = web.read(obj.listagemProcessoItem)
this._Processo_Agora_Listagem_N = regex.parse(this._Processo_Agora_Listagem, "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", 1)
```

## Metodo Interno: getInfoProcessoTarefa - Ler CNJ no Cabecalho da Tarefa
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
web.waitGone(obj.ampulhetaTarefa, 12000)
this._Processo_Agora_Tarefa = web.read(obj.tarefaProcessoTarefa)
this._Processo_Agora_Tarefa_N = regex.parse(this._Processo_Agora_Tarefa, "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", 1)
global.set("al_ProcessoGlobal", "${this._Processo_Agora_Tarefa_N}", op="ifDifferent")
```

## Metodo Interno: aguardarNovaTarefa - Aguardar Mudanca de Tarefa
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this._Tarefa_Antes_Esperar = "${this._Tarefa_Agora_TXT}"
while (this._Tarefa_Agora_TXT == this._Tarefa_Antes_Esperar) max=120 {
  wait(500)
  this._Tarefa_Agora_TXT = web.read(obj.listagemTarefa)
}
```

## Metodo Interno: aguardarNovoProcesso - Aguardar Abertura Manual de Processo no Frame Direito
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
status("Manual: aguardando clique em processo na tarefa...")
this._Proc_Antes_Esperar = "${this._Processo_Agora_Tarefa_N}"
while (isBlank(this._Processo_Agora_Tarefa_N) || (this._Processo_Agora_Tarefa_N == this._Proc_Antes_Esperar)) max=240 {
  checkStop()
  wait(350)
  web.waitGone(obj.ampulhetaTarefa, 8000)
  this.getInfoProcessoTarefa()
}
```

## Metodo Interno: dialogoCfg - Telas Compactas Separadas (Inicial e Etiquetas)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this.t_BntDlgCfg = dialog.form("cfg_inicial")
if (this.t_BntDlgCfg == "Etiquetas...") {
  this.t_BntDlgEtq = dialog.form("cfg_etiquetas")
  this.t_BntDlgCfg = dialog.form("cfg_inicial")
}
if (this.t_BntDlgCfg == "Cancel") {
  stop("Configuração cancelada pelo operador")
}
if (this.t_BntDlgCfg == "Silente") {
  this.v_CFGSelecionar = "Silente"
}
this.v_inConfig = false
```

## Metodo Interno: dialogoStartTarefa - Posicao Inicial Compacta
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this.v_PosicaoInicialInput = dialog.input("Iniciar Sequência na Tarefa", "Posição inicial (1..${this._Tarefa_Agora_Processos_QtdMax}):", default="1", button="t_BntStart")
if (this.t_BntStart == "OK") {
  this.v_ContadorProcSequencial = Max(0, Number(this.v_PosicaoInicialInput) - 1)
  this.v_ContadorProcSequencialX = "${this.v_ContadorProcSequencial}"
  this.v_AvancarContador = false
}
```

## Metodo Interno: selecionarListaAutos - Selecionar Processo na Listagem (Sequencial/Loop)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this.v_ContadorProcSequencialX = "${this.v_ContadorProcSequencial}"
this.getInfoProcessoListagem()
web.click(obj.listagemProcessoItem)
web.waitGone(obj.ampulhetaTarefa, 12000)
this.getInfoProcessoTarefa()
this.checkagem()
```

## Metodo Interno: autosDocsAbrir - Abrir Autos Digitais com Semaforo Exclusivo
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_VisualizarAutos && !isBlank(this._Processo_Agora_Tarefa_N)) {
  with lock(this.s_ControleAbaAutos, "intent_write") {
    status("Verificando Autos de ${this._Processo_Agora_Tarefa_N}...")
    this.v_AutosAbertoOk = tab.check("listAutosDigitais.seam", obj.autosNProc, regex="(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", expected="${this._Processo_Agora_Tarefa_N}", mode="equal")
    if (!this.v_AutosAbertoOk) {
      web.click(obj.tarefaLerAutosBnt)
      while (!this.v_AutosAbertoOk) max=16 {
        wait(500)
        this.v_AutosAbertoOk = tab.check("listAutosDigitais.seam", obj.autosNProc, regex="(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", expected="${this._Processo_Agora_Tarefa_N}", mode="equal")
      }
    }
    if (this.v_CFGPrimeiroPlano) {
      // Sinaliza no campo de pesquisa dos Autos que o processo esta sincronizado
      tab.action("listAutosDigitais.seam", target="autosNProc", regex="(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", expected="${this._Processo_Agora_Tarefa_N}", mode="equal", action="fill", actionTarget="autosPesquisa", text="${this._Processo_Agora_Tarefa_N}")
    }
  }
}
```

## Metodo Interno: autosDocsFechar - Marcar Lidos e Fechar Guia Anterior (com Semaforo)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (!isBlank(this._Processo_Agora_Tarefa_N)) {
  with lock(this.s_ControleAbaAutos, "intent_write") {
    tab.action("listAutosDigitais.seam", target="autosNProc", regex="(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", expected="${this._Processo_Agora_Tarefa_N}", mode="notEqual", action="clickAndClose", actionTarget="autosMarcarLidos", ifVar="v_CFGMarcarLidosDocsAutos")
  }
}
```

## Metodo Interno: autosDocsFecharTodos - Fechar Todas as Guias de Autos
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
with lock(this.s_ControleAbaAutos, "intent_write") {
  tab.action("listAutosDigitais.seam", mode="always", action="clickAndClose", actionTarget="autosMarcarLidos", ifVar="v_CFGMarcarLidosDocsAutos")
}
```

## Metodo Interno: prazosFases - Inspecionar Prazos na Timeline dos Autos
- subtela: autos_digitais
- gatilho: manual
- ativo: true

```jg
this.v_PrazosEmAberto_Existe = false
if (this.v_CFGPrazosEmAbertoVerf) {
  this.v_FasesTimeline = web.readAll(obj.autosFaseTimeLine)
  this.v_PrazosEmAberto_Existe = web.contains("Prazo em aberto")
}
```

## Metodo Interno: etiquetaTarefas - Varredura Completa Tp0..Tp3 + Entrada/Saida + Inclusao
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (!this.v_CFGEtiquetaAuto) {
  return
}
with lock(this.s_ControleEtiquetas, "exclusive") {
  status("Atualizando etiquetas (Tp0..Tp3)...")
  web.click(obj.etiquetaBnt)
  wait(250)
  // 1) Remocao Tp0 (sempre)
  if (!isBlank(this.v_CFGEtqtListaRemoverTp0Txt)) {
    web.clickMatching(obj.etiquetaAtuais, "${this.v_CFGEtqtListaRemoverTp0Txt}", attr="title")
  }
  // 2) Remocao Tp1 (quando habilitado pela matriz da tarefa)
  if (this.v_EtqTp1 && !isBlank(this.v_CFGEtqtListaRemoverTp1Lista)) {
    web.clickMatching(obj.etiquetaAtuais, "${this.v_CFGEtqtListaRemoverTp1Lista}", attr="title")
  }
  // 3) Remocao Tp2 (quando habilitado pela matriz da tarefa)
  if (this.v_EtqTp2 && !isBlank(this.v_CFGEtqtListaRemoverTp2Lista)) {
    web.clickMatching(obj.etiquetaAtuais, "${this.v_CFGEtqtListaRemoverTp2Lista}", attr="title")
  }
  // 4) Remocao Tp3
  if (!isBlank(this.v_CFGEtqtListaRemoverTp3Lista)) {
    web.clickMatching(obj.etiquetaAtuais, "${this.v_CFGEtqtListaRemoverTp3Lista}", attr="title")
  }
  // 5) Controle Entrada / Saida excludentes
  if (this.v_CFGEtiquetaControleExcludente && this.v_CFGEtiquetaSaida && !isBlank(this.v_EtiquetaEntrada)) {
    web.clickMatching(obj.etiquetaAtuais, "${this.v_EtiquetaEntrada}", attr="title")
  }
  // 6) Inclusao de Etiquetas (Entrada, Saida, Incluir1, Incluir2)
  if (this.v_CFGEtiquetaEntrada && !isBlank(this.v_EtiquetaEntrada)) {
    web.fill(obj.etiquetaPesquisaTxt, "${this.v_EtiquetaEntrada}")
    wait(180)
    web.click(obj.etiquetaIncluir)
  }
  if (this.v_CFGEtiquetaSaida && !isBlank(this.v_EtiquetaSaida)) {
    web.fill(obj.etiquetaPesquisaTxt, "${this.v_EtiquetaSaida}")
    wait(180)
    web.click(obj.etiquetaPesquisaIncluir)
  }
  if (!isBlank(this.v_CFGEtqtListaIncluir1)) {
    web.fill(obj.etiquetaPesquisaTxt, "${this.v_CFGEtqtListaIncluir1}")
    wait(180)
    web.click(obj.etiquetaIncluir)
  }
  if (!isBlank(this.v_CFGEtqtListaIncluir2)) {
    web.fill(obj.etiquetaPesquisaTxt, "${this.v_CFGEtqtListaIncluir2}")
    wait(180)
    web.click(obj.etiquetaIncluir)
  }
  web.click(obj.etiquetaBnt)
  web.waitGone(obj.ampulhetaNotificacaoEtqt, 5000)
}
```

## Metodo Interno: tarefaModAuto - Transito em Julgado e Topico-Sintese JEF
- subtela: frame_tarefa_processo
- gatilho: manual
- ativo: true

```jg
if (web.exists(obj.tarefaTxtDtTransito)) {
  this._TextoAvisoTransito = web.read(obj.tarefaTxtDtTransito)
  this._DataTransitoExtraida = regex.parse(this._TextoAvisoTransito, "(\\d{2}/\\d{2}/\\d{4})", 1)
  if (!isBlank(this._DataTransitoExtraida)) {
    web.fill(obj.tarefaInDtTransito, "${this._DataTransitoExtraida}")
  }
}
if (Contains(this._Tarefa_Agora_TXT, "Revisar Senten") || Contains(this._Tarefa_Agora_Tarefa, "Revisar Senten") || web.exists(obj.jefTopicoImplantarAgora)) {
  if (!web.exists(obj.jefTopicoImplantarAgora)) {
    web.wait(obj.jefTopicoImplantarAgora, 4000)
  }
  if (web.exists(obj.jefTopicoImplantarAgora)) {
    this._MarcouJef = web.check(obj.jefTopicoImplantarAgora)
    if (this._MarcouJef && web.exists(obj.jefTopicoAdicionar)) {
      wait(200)
      web.click(obj.jefTopicoAdicionar)
    }
  }
}
```
## Metodo Interno: dialogoAcaoHistorico - Atualizar Historico Recente
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_UsarHistorico && !isBlank(this.v_Movimento_Ultimo) && !Contains(this.v_Movimento_Historico, this.v_Movimento_Ultimo)) {
  this.v_Movimento_Historico = "${this.v_Movimento_Ultimo}\n${this.v_Movimento_Historico}"
}
```

## Metodo Interno: dialogoAcao - Escolha Compacta do Movimento (com Origem Explicita de Opcoes)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this.checkagem()
if (!this.v_Chk_ProcTarefa || (this.v_CFGSelecionar == "Silente")) {
  return
}
if (this.v_PrazosEmAberto_Existe) {
  this.t_BntPrazo = dialog.message("Atenção - Prazo em Aberto", "Prazo em aberto no processo ${this._Processo_Agora_Tarefa_N}. Prosseguir?", buttons="YesNo", timeout=30)
  if (this.t_BntPrazo == "No" || this.t_BntPrazo == "Cancel") {
    return
  }
}
if (this.v_CFGSelecionar == "Loop" && !isBlank(this.v_Movimento_Selecionado)) {
  this.v_Movimento_OK = true
  return
}
this.dialogoAcaoHistorico()
// Montagem explicita das opcoes: le transicoes reais do menu da tarefa + historico + opcoes fixas
this.encaminharBnt()
this.v_Lista_Movimentos = web.readAll(obj.tarefaEncaminharMenu)
this.v_Movimento_Selecionado = dialog.select("Movimentar Processo", "${this._Processo_Agora_Tarefa_N} (${this._Tarefa_Agora_Listagem})", items="v_Lista_Movimentos", fixed="${this.v_Movimento_Primeiro}|>>> Primeiro Processo <<<|>>> Sequencial ## <<<|>>> Modo Loop <<<|>>> Fechar Todos Autos <<<|>>> Etiquetas <<<|>>> Configuração <<<|Sair", button="t_BntDlg")
if (this.t_BntDlg == "Cancel") {
  this.v_Movimento_OK = false
  this.v_AvancarContador = false
  return
}
this.v_Movimento_Selecionado = regex.replace(this.v_Movimento_Selecionado, "^([*=>\\s]+|\\[[^\\]]*\\]\\s*)", "")
this.v_AvancarContador = true
switch ("${this.v_Movimento_Selecionado}") {
  case ~"Sair":
    stop("Encerrado pelo operador")
  case ~"Configuração":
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
    web.fill(obj.listagemPesquisaTxt, "")
    web.click(obj.listagemPesquisaBnt)
    this.v_ContadorProcSequencial = 0
    this.v_Movimento_OK = false
    this.v_AvancarContador = false
  case ~"Próximo Processo":
    // Incremento unico feito em listagemChk (sem duplicacao!)
    this.v_Movimento_OK = false
    this.v_AvancarContador = true
  default:
    this.v_Movimento_OK = !isBlank(this.v_Movimento_Selecionado)
}
```

## Metodo Interno: encaminharBnt - Abrir Menu de Transicoes da Tarefa
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
web.click(obj.tarefaEncaminharBnt)
web.wait(obj.tarefaEncaminharMenu, 8000)
```

## Metodo Interno: movimentarMenuEncaminhar - Clicar Transicao Escolhida
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_Movimento_OK && !isBlank(this.v_Movimento_Selecionado)) {
  status("Encaminhando: ${this.v_Movimento_Selecionado}...")
  this.encaminharBnt()
  web.clickText(obj.tarefaEncaminharMenu, "${this.v_Movimento_Selecionado}")
  this.v_Movimento_Ultimo = "${this.v_Movimento_Selecionado}"
  web.waitGone(obj.ampulhetaTarefa, 15000)
}
```

## Metodo Interno: movimentarChk - Executar e Validar Encaminhamento
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_Movimento_OK) {
  this.movimentarMenuEncaminhar()
  web.waitGone(obj.ampulhetaListagem, 12000)
}
```

## Metodo Interno: listagemChk - Avancar Contador Sem Duplicacao (Apenas Sequencial/Loop)
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
if (this.v_CFGSelecionar != "Manual" && this.v_CFGSelecionar != "Silente") {
  if (!this.v_Movimento_OK && this.v_AvancarContador) {
    this.v_ContadorProcSequencial += 1
  }
}
this._Paginador_Pos = web.read(obj.listagemPaginador)
```

## Metodo Interno: dialogoLoop - Confirmar Repeticao em Lote
- subtela: painel_tarefas
- gatilho: manual
- ativo: true

```jg
this.t_BntLoop = dialog.message("Modo Loop em Lote", "Repetir o movimento '${this.v_Movimento_Ultimo}' nos próximos processos?", buttons="YesNo", timeout=20)
if (this.t_BntLoop == "Yes" || this.t_BntLoop == "OK") {
  this.v_CFGSelecionar = "Loop"
  this.v_Movimento_Selecionado = "${this.v_Movimento_Ultimo}"
}
```
