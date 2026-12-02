{
    "meta":  {
                 "versaoEsquema":  "1.1.0",
                 "modulo":  "mod-automate",
                 "nome":  "JusGovBR Automação de Tarefas - Motor Declarativo RPA",
                 "descricao":  "Motor de Automação de Tarefas do navegador com contextos hierárquicos por site/atividade (habilitado manualmente ou por domínios automáticos) e pacote pré-configurado para rotinas do PJe.",
                 "canal":  "beta",
                 "arquitetura":  "contextos_fechados_poo_v2"
             },
    "contextosAutomacao":  [
                               {
                                   "id":  "navegador_geral",
                                   "habilitado":  true,
                                   "paiId":  null,
                                   "filhos":  [
                                                  {
                                                      "habilitado":  true,
                                                      "id":  "pje_trf1_1g",
                                                      "fluxoPrincipal":  "pje_ciclo_principal_pad",
                                                      "urlsBase":  [
                                                                       "https://pje1g.trf1.jus.br/",
                                                                       "https://pje1gbeta.trf1.jus.br/"
                                                                   ],
                                                      "canal":  "beta",
                                                      "dominiosAutoAtivacao":  [
                                                                                   "https://pje1g.trf1.jus.br/*",
                                                                                   "https://pje1gbeta.trf1.jus.br/*",
                                                                                   "https://frontend.prd.cnj.cloud/*"
                                                                               ],
                                                      "ativarAutomaticamentePorDominio":  true,
                                                      "paiId":  "navegador_geral",
                                                      "nome":  "PJe 1º Grau - TRF1 (Produção e Beta)"
                                                  }
                                              ],
                                   "dominiosAutoAtivacao":  [

                                                            ],
                                   "nome":  "Navegador (Raiz Sem Execução Global)",
                                   "ativarAutomaticamentePorDominio":  false
                               }
                           ],
    "variaveisPadrao":  {
                            "automatePjeAtivo":  false,
                            "v_CFGSelecionar":  "Sequencial",
                            "v_CFGPrimeiroPlano":  true,
                            "v_CFGMarcarLidosDocsAutos":  true,
                            "v_CFGPrazosEmAbertoAguardar":  false,
                            "v_CFGEtiquetaEntrada":  false,
                            "v_CFGEtiquetaSaida":  true,
                            "v_CFGEtiquetaControleExcludente":  false,
                            "v_CFGPrazosEmAbertoVerf":  false,
                            "v_CFGEtqtListaRemoverTp0Txt":  "[A] Decisão CNJ - Prazo Suspenso AGU",
                            "v_CFGEtqtListaRemoverTp1Lista":  ".?A.? Contestação; .?A.? Réplica, .?A.? Convertido; .?A.? Aditamento; .?A.? Emenda, Análise Tutela, Aguardando Assinatura",
                            "v_CFGEtqtListaRemoverTp2Lista":  "Citar; Intimar; Notificar, Concluir; Correções; Homologar; Proposta; Ap(o|ó)s",
                            "v_CFGEtqtListaRemoverTp3Lista":  "Dist.; Perit(o|a), Evoluir; Expedir; Minutar; Analisar, Designar; Arquivar; Certificar; Remeter; Reme(ç|c)a Necess(á|a)ria, laudo|pauta|correç|pedido|prevenção|multirão|perícia|suspens|impugna",
                            "v_CFGEtqtListaIncluir1":  "",
                            "v_CFGEtqtListaIncluir2":  "",
                            "c_Processo_Mask":  "^.*?(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4}).*$",
                            "c_Listagem_Mask":  "^\\[(.*?)\\]\\s*(.*)$",
                            "c_Tarefa_Mask":  "^(.*?)\\s+(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4}).*?\\[(.*?)\\]\\s*(.*)$",
                            "c_NomeUsuario":  "Operador",
                            "c_Mov_NHistExtra":  5,
                            "v_Movimento_Primeiro":  "\u003e\u003e\u003e Próximo Processo \u003e\u003e\u003e\n",
                            "v_Movimento_Ultimo":  "",
                            "v_Movimento_Historico":  "",
                            "v_Movimento_Selecionado":  "",
                            "v_Movimento_SelecionadoX":  "",
                            "v_Movimento_MensagemExtra":  "",
                            "v_PrazosEmAberto_Existe":  false,
                            "v_ContadorProcSequencial":  0,
                            "v_ContadorProcSequencialX":  -1,
                            "v_ContadorProcSequencialMax":  0,
                            "_Processo_Agora_Autos":  "",
                            "_Processo_Agora_Tarefa":  "",
                            "_Processo_Agora_Listagem":  "",
                            "_Classe_Agora_Tarefa":  "",
                            "_Setor_Agora_Tarefa":  "",
                            "_Setor_Agora_Listagem":  "",
                            "_Tarefa_Agora_Tarefa":  "",
                            "_Tarefa_Antes_Listagem":  "",
                            "_Tarefa_Agora_Listagem":  "",
                            "v_VisualizarAutos":  true,
                            "v_VisualizarEtiqueta":  1,
                            "v_EtiquetaTarefaTp1":  true,
                            "v_EtiquetaTarefaTp2":  false,
                            "v_EtiquetaTarefaTp3":  false,
                            "v_VerificarPrazos":  0,
                            "v_Historico":  true,
                            "v_Habilitado":  true,
                            "v_Movimento_OK":  false,
                            "v_ModAuto_OK":  true,
                            "v_Checagem_OK":  false,
                            "_Unread_Agora_Autos":  false,
                            "_Unread_Antes_Autos":  false,
                            "v_inPrefetch":  0,
                            "v_inConfig":  true,
                            "v_EtiquetaEntrada":  "Relatório Silmar",
                            "v_EtiquetaSaida":  "Silmar TMP",
                            "v_EtiquetaExcluirTp0":  "",
                            "v_EtiquetaExcluirTp1":  "",
                            "v_EtiquetaExcluirTp2":  "",
                            "v_EtiquetaExcluirTp3":  "",
                            "v_IncluirEtiqueta":  "",
                            "v_EtiquetaX":  "",
                            "v_TimeLineX":  ""
                        },
    "opcoesDialogoConfig":  {
                                "modosSelecao":  [
                                                     {
                                                         "titulo":  "Manualmente (Sem Movimentar)",
                                                         "valor":  "Silente"
                                                     },
                                                     {
                                                         "titulo":  "Manualmente (Movimentando)",
                                                         "valor":  "Manual"
                                                     },
                                                     {
                                                         "titulo":  "Automáticamente (Primeiro Visível)",
                                                         "valor":  "Visivel"
                                                     },
                                                     {
                                                         "titulo":  "Sequencial (desde o #º Processo da Lista)",
                                                         "valor":  "Sequencial"
                                                     },
                                                     {
                                                         "titulo":  "Sequencial (Loop)",
                                                         "valor":  "Loop"
                                                     }
                                                 ],
                                "etiquetasRemoverTp1":  [
                                                            {
                                                                "titulo":  "Contestação; Réplica",
                                                                "valor":  ".?A.? Contestação; .?A.? Réplica"
                                                            },
                                                            {
                                                                "titulo":  "Convertido; Aditamento; Emenda",
                                                                "valor":  ".?A.? Convertido; .?A.? Aditamento; .?A.? Emenda"
                                                            },
                                                            {
                                                                "titulo":  "Análise Tutela",
                                                                "valor":  "Análise Tutela"
                                                            },
                                                            {
                                                                "titulo":  "Aguardando Assinatura",
                                                                "valor":  "Aguardando Assinatura"
                                                            }
                                                        ],
                                "etiquetasRemoverTp2":  [
                                                            {
                                                                "titulo":  "Citar; Intimar; Notificar",
                                                                "valor":  "Citar; Intimar; Notificar"
                                                            },
                                                            {
                                                                "titulo":  "Concluir; Correções; Homologar; Proposta; Após",
                                                                "valor":  "Concluir; Correções; Homologar; Proposta; Ap(o|ó)s"
                                                            }
                                                        ],
                                "etiquetasRemoverTp3":  [
                                                            {
                                                                "titulo":  "Dist; Perito",
                                                                "valor":  "Dist.; Perit(o|a)"
                                                            },
                                                            {
                                                                "titulo":  "Evoluir; Expedir; Minutar; Analisar",
                                                                "valor":  "Evoluir; Expedir; Minutar; Analisar"
                                                            },
                                                            {
                                                                "titulo":  "Designar; Arquivar; Certificar; Remeter",
                                                                "valor":  "Designar; Arquivar; Certificar; Remeter; Reme(ç|c)a Necess(á|a)ria"
                                                            },
                                                            {
                                                                "titulo":  "Pré Arquivamento (diversos)",
                                                                "valor":  "laudo|pauta|correç|pedido|prevenção|multirão|perícia|suspens|impugna"
                                                            }
                                                        ]
                            },
    "listaMovimentosPadrao":  [
                                  "\u003e\u003e\u003e Próximo Processo \u003e\u003e\u003e",
                                  "Preparar comunicação e outros expedientes",
                                  "\u003e---------",
                                  "+ Intimação SISTEMA MPF 10 dias",
                                  "+ Intimação DJEN Autor 5 dias, SISTEMA MPF 10 dias",
                                  "+ Intimação SISTEMA CEAB 5 dias, SISTEMA MPF 10 dias",
                                  "+ Intimação DJEN Autor 5 dias",
                                  "+ Intimação CEAB Autor 5 dias",
                                  "\u003e---------",
                                  "Conclusão para despacho - SEC",
                                  "Conclusão para decisão - SEC",
                                  "Conclusão para julgamento - SEC",
                                  "\u003e",
                                  "Conclusão para decisão - GAB",
                                  "Conclusão para julgamento - GAB",
                                  "\u003e---------",
                                  "Com data informada - Certificar trânsito em julgado",
                                  "Com data informada - Certificar trânsito em julgado; Arquivar",
                                  "Com data informada - Certificar trânsito em julgado e evoluir de classe",
                                  "\u003e---------",
                                  "Análise de secretaria",
                                  "Certificar trânsito em julgado",
                                  "Remeter à Instancia Superior",
                                  "Suspender ou sobrestar processo"
                              ],
    "tabelaMenuMovimentos":  [
                                 {
                                     "Movimento_Selecionado":  "^(.*)PADRÃO(.*)assinado(.*) pelo sistema(.*)$",
                                     "Tarefa_Cadastrada":  "Escolher expediente padrão e prazo",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  0,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Preparar comunicação e outros expedientes",
                                     "Tarefa_Cadastrada":  "Escolher rotina de comunicações e outros expedientes",
                                     "VisualizarAutos":  false,
                                     "VisualizarEtiqueta":  0,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  true,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Avaliar ato judicial URGENTE proferido",
                                     "VisualizarAutos":  false,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Avaliar ato judicial proferido",
                                     "VisualizarAutos":  false,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Triagem inicial URGENTES",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Triagem inicial",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Recebidos da rotina de comunicações e outros expedientes",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  true,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Recebidos da rotina de comunicações e outros expedientes - com manifestação",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  true,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Aguardar prazos em aberto",
                                     "Tarefa_Cadastrada":  "^(.*)Aguardando prazo automático$",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Suspender ou sobrestar processo",
                                     "Tarefa_Cadastrada":  "Definir prazo e tipo de sobrestamento",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  0,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  true,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Conclusão para despacho - GAB",
                                     "Tarefa_Cadastrada":  "Minutar Despacho - Gabinete",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  0,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Conclusão para decisão - GAB",
                                     "Tarefa_Cadastrada":  "Minutar Decisão - Gabinete",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  0,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Conclusão para julgamento - GAB",
                                     "Tarefa_Cadastrada":  "Minutar Sentença - Gabinete",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  0,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Conclusão para despacho - SEC",
                                     "Tarefa_Cadastrada":  "Minutar Despacho - Secretaria",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  true,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Conclusão para decisão - SEC",
                                     "Tarefa_Cadastrada":  "Minutar Decisão - Secretaria",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  true,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Conclusão para julgamento - SEC",
                                     "Tarefa_Cadastrada":  "Minutar Sentença - Secretaria",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  0,
                                     "Historico":  true,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Assinar Despacho - Gabinete",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Assinar Decisão - Gabinete",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Assinar Sentença - Gabinete",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Assinar Despacho - Secretaria",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  0,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Assinar Decisão - Secretaria",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  0,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Assinar Sentença - Secretaria",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  0,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Revisar Despacho - Gabinete",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Revisar Decisão - Gabinete",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Revisar Sentença - Gabinete",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Revisar Despacho - Secretaria",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Revisar Decisão - Secretaria",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Revisar Sentença - Secretaria",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Pendentes de análise SISBAJUD",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Pendentes de análise RENAJUD",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Pendentes de análise INFOJUD",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "",
                                     "Tarefa_Cadastrada":  "Pendentes de análise - outros convênios",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  1,
                                     "EtiquetaTarefaTp1":  true,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Certificar trânsito em julgado",
                                     "Tarefa_Cadastrada":  "Certificar trânsito em julgado - Definir data",
                                     "VisualizarAutos":  true,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Certificar automaticamente",
                                     "Tarefa_Cadastrada":  "Processos certificados com trânsito em julgado",
                                     "VisualizarAutos":  false,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 },
                                 {
                                     "Movimento_Selecionado":  "Arquivar",
                                     "Tarefa_Cadastrada":  "Definir tipo de arquivamento",
                                     "VisualizarAutos":  false,
                                     "VisualizarEtiqueta":  -1,
                                     "EtiquetaTarefaTp1":  false,
                                     "EtiquetaTarefaTp2":  false,
                                     "EtiquetaTarefaTp3":  false,
                                     "VerificarPrazos":  -1,
                                     "Historico":  false,
                                     "Habilitado":  true
                                 }
                             ],
    "algoritmosEsperaIteracao":  {
                                     "padrao":  {
                                                    "timeoutMs":  15000,
                                                    "intervaloPollingMs":  200,
                                                    "tentativasMax":  1,
                                                    "tipoRetry":  "fixo",
                                                    "atrasoInicialMs":  500,
                                                    "atrasoMaxMs":  2000
                                                },
                                     "rapido":  {
                                                    "timeoutMs":  5000,
                                                    "intervaloPollingMs":  150,
                                                    "tentativasMax":  1,
                                                    "tipoRetry":  "fixo",
                                                    "atrasoInicialMs":  250,
                                                    "atrasoMaxMs":  1000
                                                },
                                     "exponencialCurto":  {
                                                              "timeoutMs":  10000,
                                                              "intervaloPollingMs":  200,
                                                              "tentativasMax":  3,
                                                              "tipoRetry":  "exponencial",
                                                              "atrasoInicialMs":  1000,
                                                              "atrasoMaxMs":  2000
                                                          },
                                     "exponencialPadrao":  {
                                                               "timeoutMs":  15000,
                                                               "intervaloPollingMs":  250,
                                                               "tentativasMax":  4,
                                                               "tipoRetry":  "exponencial",
                                                               "atrasoInicialMs":  1000,
                                                               "atrasoMaxMs":  3000
                                                           },
                                     "aguardarAmpulheta":  {
                                                               "timeoutMs":  60000,
                                                               "intervaloPollingMs":  200,
                                                               "condicao":  "ausente_ou_oculto"
                                                           },
                                     "aguardarNovaTarefa":  {
                                                                "iteracoesMax":  30,
                                                                "intervaloMs":  250
                                                            },
                                     "loteExclusaoEtiqueta":  {
                                                                  "tamanhoLote":  5,
                                                                  "atrasoBaseMs":  850,
                                                                  "incrementoPorLoteMs":  50
                                                              }
                                 },
    "telas":  {
                  "janelaTarefasPje":  {
                                           "padraoUrl":  "/pje/ng2/dev.seam#/painel-usuario-interno",
                                           "padraoTitulo":  "Justiça Federal"
                                       },
                  "janelaAutosPje":  {
                                         "padraoUrl":  "/pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam",
                                         "padraoTitulo":  "Justiça Federal"
                                     }
              },
    "repositorioObjetos":  {
                               "autosPesquisa":  {
                                                     "nomeOriginalPad":  "Janela Autos PJE :: AP? Pesquisa",
                                                     "tela":  "janelaAutosPje",
                                                     "tipoObjeto":  "input",
                                                     "frames":  [

                                                                ],
                                                     "seletores":  [
                                                                       {
                                                                           "tipo":  "css",
                                                                           "expressao":  "input[id=\u0027divTimeLine:txtPesquisa\u0027]"
                                                                       },
                                                                       {
                                                                           "tipo":  "xpath",
                                                                           "expressao":  "//input[@id=\u0027divTimeLine:txtPesquisa\u0027 or @name=\u0027divTimeLine:txtPesquisa\u0027]"
                                                                       }
                                                                   ],
                                                     "contextoId":  "pje_trf1_1g",
                                                     "subtelaId":  "autos_digitais"
                                                 },
                               "autosNProc":  {
                                                  "nomeOriginalPad":  "Janela Autos PJE :: A? NProc_Autos",
                                                  "tela":  "janelaAutosPje",
                                                  "tipoObjeto":  "anchor",
                                                  "frames":  [

                                                             ],
                                                  "seletores":  [
                                                                    {
                                                                        "tipo":  "css",
                                                                        "expressao":  "#pageBody form#navbar ul li a.titulo-topo.dropdown-toggle.titulo-topo-desktop"
                                                                    },
                                                                    {
                                                                        "tipo":  "css",
                                                                        "expressao":  "a.titulo-topo"
                                                                    },
                                                                    {
                                                                        "tipo":  "xpath",
                                                                        "expressao":  "//form[@id=\u0027navbar\u0027]//a[contains(@class, \u0027titulo-topo\u0027)]"
                                                                    }
                                                                ],
                                                  "contextoId":  "pje_trf1_1g",
                                                  "subtelaId":  "autos_digitais"
                                              },
                               "autosMarcarLidos":  {
                                                        "nomeOriginalPad":  "Janela Autos PJE :: AB \u0027MarcarLidos\u0027",
                                                        "tela":  "janelaAutosPje",
                                                        "tipoObjeto":  "button",
                                                        "frames":  [

                                                                   ],
                                                        "seletores":  [
                                                                          {
                                                                              "tipo":  "css",
                                                                              "expressao":  ".panel-doc-nao-lido input[value=\u0027Marcar todos como lidos\u0027]"
                                                                          },
                                                                          {
                                                                              "tipo":  "xpath",
                                                                              "expressao":  "//div[contains(@class,\u0027panel-doc-nao-lido\u0027)]//input[@value=\u0027Marcar todos como lidos\u0027 or contains(@value,\u0027Marcar todos\u0027)]"
                                                                          }
                                                                      ],
                                                        "contextoId":  "pje_trf1_1g",
                                                        "subtelaId":  "autos_digitais"
                                                    },
                               "autosDocTimeLine":  {
                                                        "nomeOriginalPad":  "Janela Autos PJE :: AP? DocTimeLine",
                                                        "tela":  "janelaAutosPje",
                                                        "tipoObjeto":  "span",
                                                        "frames":  [

                                                                   ],
                                                        "seletores":  [
                                                                          {
                                                                              "tipo":  "css",
                                                                              "expressao":  "form#divTimeLine [id=\u0027divTimeLine:divEventosTimeLine\u0027] [id=\u0027divTimeLine:eventosTimeLineElement\u0027] a span",
                                                                              "filtroTextoRegex":  "${v_TimeLineX}"
                                                                          },
                                                                          {
                                                                              "tipo":  "xpath",
                                                                              "expressao":  "//div[@id=\u0027divTimeLine:eventosTimeLineElement\u0027]//a//span",
                                                                              "filtroTextoRegex":  "${v_TimeLineX}"
                                                                          }
                                                                      ],
                                                        "contextoId":  "pje_trf1_1g",
                                                        "subtelaId":  "autos_digitais"
                                                    },
                               "autosDocJuntado":  {
                                                       "nomeOriginalPad":  "Janela Autos PJE :: AP? DocJuntado",
                                                       "tela":  "janelaAutosPje",
                                                       "tipoObjeto":  "div",
                                                       "frames":  [

                                                                  ],
                                                       "seletores":  [
                                                                         {
                                                                             "tipo":  "css",
                                                                             "expressao":  "form#detalheDocumento [id=\u0027detalheDocumento:tituloDocumento\u0027] div[id^=\u0027detalheDocumento:\u0027] div",
                                                                             "filtroTextoRegex":  "${v_TimeLineX}"
                                                                         },
                                                                         {
                                                                             "tipo":  "xpath",
                                                                             "expressao":  "//div[@id=\u0027detalheDocumento:tituloDocumento\u0027]//div[starts-with(@id,\u0027detalheDocumento:\u0027)]//div",
                                                                             "filtroTextoRegex":  "${v_TimeLineX}"
                                                                         }
                                                                     ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "subtelaId":  "autos_digitais"
                                                   },
                               "autosFaseTimeLine":  {
                                                         "nomeOriginalPad":  "Janela Autos PJE :: AP? FaseTimeLine",
                                                         "tela":  "janelaAutosPje",
                                                         "tipoObjeto":  "span",
                                                         "frames":  [

                                                                    ],
                                                         "seletores":  [
                                                                           {
                                                                               "tipo":  "css",
                                                                               "expressao":  "form#divTimeLine [id=\u0027divTimeLine:divEventosTimeLine\u0027] [id=\u0027divTimeLine:eventosTimeLineElement\u0027] span.text-upper.texto-movimento",
                                                                               "filtroTextoRegex":  "${v_TimeLineX}"
                                                                           },
                                                                           {
                                                                               "tipo":  "xpath",
                                                                               "expressao":  "//div[@id=\u0027divTimeLine:eventosTimeLineElement\u0027]//span[contains(@class,\u0027texto-movimento\u0027)]",
                                                                               "filtroTextoRegex":  "${v_TimeLineX}"
                                                                           }
                                                                       ],
                                                         "contextoId":  "pje_trf1_1g",
                                                         "subtelaId":  "autos_digitais"
                                                     },
                               "listagemPesquisaTxt":  {
                                                           "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem PesquisaTxt",
                                                           "tela":  "janelaTarefasPje",
                                                           "tipoObjeto":  "input",
                                                           "frames":  [
                                                                          "iframe#ngFrame"
                                                                      ],
                                                           "seletores":  [
                                                                             {
                                                                                 "tipo":  "css",
                                                                                 "expressao":  "#divProcessosTarefa input#inputPesquisaTarefas"
                                                                             },
                                                                             {
                                                                                 "tipo":  "xpath",
                                                                                 "expressao":  "//div[@id=\u0027divProcessosTarefa\u0027]//input[@id=\u0027inputPesquisaTarefas\u0027]"
                                                                             }
                                                                         ],
                                                           "contextoId":  "pje_trf1_1g",
                                                           "subtelaId":  "painel_tarefas"
                                                       },
                               "listagemPesquisaBnt":  {
                                                           "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem PesquisaBnt",
                                                           "tela":  "janelaTarefasPje",
                                                           "tipoObjeto":  "button",
                                                           "frames":  [
                                                                          "iframe#ngFrame"
                                                                      ],
                                                           "seletores":  [
                                                                             {
                                                                                 "tipo":  "css",
                                                                                 "expressao":  "#divProcessosTarefa button[title=\u0027Pesquisar\u0027]"
                                                                             },
                                                                             {
                                                                                 "tipo":  "xpath",
                                                                                 "expressao":  "//div[@id=\u0027divProcessosTarefa\u0027]//button[@title=\u0027Pesquisar\u0027]"
                                                                             }
                                                                         ],
                                                           "contextoId":  "pje_trf1_1g",
                                                           "subtelaId":  "painel_tarefas"
                                                       },
                               "listagemTarefa":  {
                                                      "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem Tarefa",
                                                      "tela":  "janelaTarefasPje",
                                                      "tipoObjeto":  "span",
                                                      "frames":  [
                                                                     "iframe#ngFrame"
                                                                 ],
                                                      "seletores":  [
                                                                        {
                                                                            "tipo":  "css",
                                                                            "expressao":  "#divProcessosTarefa \u003e #divActions span[class*=\u0027tarefa\u0027]"
                                                                        },
                                                                        {
                                                                            "tipo":  "xpath",
                                                                            "expressao":  "//div[@id=\u0027divProcessosTarefa\u0027]/div[@id=\u0027divActions\u0027]//span[contains(@class,\u0027tarefa\u0027)]"
                                                                        }
                                                                    ],
                                                      "contextoId":  "pje_trf1_1g",
                                                      "subtelaId":  "painel_tarefas"
                                                  },
                               "listagemPaginador":  {
                                                         "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem Paginador",
                                                         "tela":  "janelaTarefasPje",
                                                         "tipoObjeto":  "label",
                                                         "frames":  [
                                                                        "iframe#ngFrame"
                                                                    ],
                                                         "seletores":  [
                                                                           {
                                                                               "tipo":  "css",
                                                                               "expressao":  "#agrupador-etiqueta-aberta p-datalist p-paginator p-dropdown label",
                                                                               "filtroTextoNaoVazio":  true
                                                                           },
                                                                           {
                                                                               "tipo":  "css",
                                                                               "expressao":  "#processosTarefa p-datalist p-paginator p-dropdown label",
                                                                               "filtroTextoNaoVazio":  true
                                                                           },
                                                                           {
                                                                               "tipo":  "xpath",
                                                                               "expressao":  "//*[@id=\u0027agrupador-etiqueta-aberta\u0027 or @id=\u0027processosTarefa\u0027]//p-paginator//p-dropdown//label[normalize-space(text())!=\u0027\u0027]"
                                                                           }
                                                                       ],
                                                         "contextoId":  "pje_trf1_1g",
                                                         "subtelaId":  "painel_tarefas"
                                                     },
                               "listagemProcessoItem":  {
                                                            "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem Processo#º",
                                                            "tela":  "janelaTarefasPje",
                                                            "tipoObjeto":  "span",
                                                            "frames":  [
                                                                           "iframe#ngFrame"
                                                                       ],
                                                            "seletores":  [
                                                                              {
                                                                                  "tipo":  "pad_custom",
                                                                                  "expressao":  "#agrupador-etiqueta-aberta a.selecionarProcesso:eq(${v_ContadorProcSequencialX}) span:eq(1)"
                                                                              },
                                                                              {
                                                                                  "tipo":  "pad_custom",
                                                                                  "expressao":  "processos-tarefa #processosTarefa a.selecionarProcesso:eq(${v_ContadorProcSequencialX}) span:eq(1)"
                                                                              },
                                                                              {
                                                                                  "tipo":  "pad_custom",
                                                                                  "expressao":  "#agrupador-etiqueta-aberta a.selecionarProcesso:eq(${v_ContadorProcSequencialX})"
                                                                              },
                                                                              {
                                                                                  "tipo":  "pad_custom",
                                                                                  "expressao":  "#processosTarefa a.selecionarProcesso:eq(${v_ContadorProcSequencialX})"
                                                                              }
                                                                          ],
                                                            "contextoId":  "pje_trf1_1g",
                                                            "subtelaId":  "painel_tarefas"
                                                        },
                               "listagemLerAutosBnt":  {
                                                           "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem LerAutosBnt#º",
                                                           "tela":  "janelaTarefasPje",
                                                           "tipoObjeto":  "button",
                                                           "frames":  [
                                                                          "iframe#ngFrame"
                                                                      ],
                                                           "seletores":  [
                                                                             {
                                                                                 "tipo":  "pad_custom",
                                                                                 "expressao":  "#processosTarefa \u003e p-datalist \u003e div \u003e div \u003e ul \u003e li \u003e processo-datalist-card \u003e div:eq(${v_ContadorProcSequencialX}) pje-link-autos-digitais \u003e button"
                                                                             },
                                                                             {
                                                                                 "tipo":  "pad_custom",
                                                                                 "expressao":  "#agrupador-etiqueta-aberta \u003e p-datalist \u003e div \u003e div \u003e ul \u003e li \u003e processo-datalist-card \u003e div:eq(${v_ContadorProcSequencialX}) pje-link-autos-digitais \u003e button"
                                                                             },
                                                                             {
                                                                                 "tipo":  "pad_custom",
                                                                                 "expressao":  "#processosTarefa pje-link-autos-digitais button:eq(${v_ContadorProcSequencialX})"
                                                                             },
                                                                             {
                                                                                 "tipo":  "pad_custom",
                                                                                 "expressao":  "#agrupador-etiqueta-aberta pje-link-autos-digitais button:eq(${v_ContadorProcSequencialX})"
                                                                             }
                                                                         ],
                                                           "contextoId":  "pje_trf1_1g",
                                                           "subtelaId":  "painel_tarefas"
                                                       },
                               "ampulhetaListagem":  {
                                                         "nomeOriginalPad":  "Janela Tarefas PJE :: Ampuleta Listagem",
                                                         "tela":  "janelaTarefasPje",
                                                         "tipoObjeto":  "spinner",
                                                         "frames":  [
                                                                        "iframe#ngFrame"
                                                                    ],
                                                         "seletores":  [
                                                                           {
                                                                               "tipo":  "css",
                                                                               "expressao":  "#divProcessosTarefa \u003e spinner \u003e div \u003e mat-progress-spinner \u003e svg \u003e circle"
                                                                           },
                                                                           {
                                                                               "tipo":  "css",
                                                                               "expressao":  "#divProcessosTarefa spinner mat-progress-spinner circle"
                                                                           }
                                                                       ],
                                                         "contextoId":  "pje_trf1_1g",
                                                         "subtelaId":  "painel_tarefas"
                                                     },
                               "ampulhetaTarefa":  {
                                                       "nomeOriginalPad":  "Janela Tarefas PJE :: Ampuleta Tarefa",
                                                       "tela":  "janelaTarefasPje",
                                                       "tipoObjeto":  "spinner",
                                                       "frames":  [
                                                                      "iframe#ngFrame"
                                                                  ],
                                                       "seletores":  [
                                                                         {
                                                                             "tipo":  "css",
                                                                             "expressao":  "#conteudoTarefa \u003e spinner \u003e div \u003e mat-progress-spinner \u003e svg \u003e circle"
                                                                         },
                                                                         {
                                                                             "tipo":  "css",
                                                                             "expressao":  "#conteudoTarefa spinner mat-progress-spinner circle"
                                                                         }
                                                                     ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "subtelaId":  "painel_tarefas"
                                                   },
                               "ampulhetaNotificacaoEtqt":  {
                                                                "nomeOriginalPad":  "Janela Tarefas PJE :: Ampuleta NotificaçãoEtqt",
                                                                "tela":  "janelaTarefasPje",
                                                                "tipoObjeto":  "spinner",
                                                                "frames":  [
                                                                               "iframe#ngFrame"
                                                                           ],
                                                                "seletores":  [
                                                                                  {
                                                                                      "tipo":  "css",
                                                                                      "expressao":  "app-root \u003e simple-notifications \u003e div \u003e simple-notification \u003e div"
                                                                                  }
                                                                              ],
                                                                "contextoId":  "pje_trf1_1g",
                                                                "subtelaId":  "painel_tarefas"
                                                            },
                               "etiquetaBnt":  {
                                                   "nomeOriginalPad":  "Janela Tarefas PJE :: Etiqueta Bnt",
                                                   "tela":  "janelaTarefasPje",
                                                   "tipoObjeto":  "button",
                                                   "frames":  [
                                                                  "iframe#ngFrame"
                                                              ],
                                                   "seletores":  [
                                                                     {
                                                                         "tipo":  "css",
                                                                         "expressao":  "#frameTarefas button#btn-gerenciar-etiquetas"
                                                                     },
                                                                     {
                                                                         "tipo":  "xpath",
                                                                         "expressao":  "//div[@id=\u0027frameTarefas\u0027]//button[@id=\u0027btn-gerenciar-etiquetas\u0027]"
                                                                     }
                                                                 ],
                                                   "contextoId":  "pje_trf1_1g",
                                                   "subtelaId":  "painel_tarefas"
                                               },
                               "etiquetaAtuais":  {
                                                      "nomeOriginalPad":  "Janela Tarefas PJE :: Etiqueta Atuais",
                                                      "tela":  "janelaTarefasPje",
                                                      "tipoObjeto":  "button",
                                                      "frames":  [
                                                                     "iframe#ngFrame"
                                                                 ],
                                                      "seletores":  [
                                                                        {
                                                                            "tipo":  "css",
                                                                            "expressao":  "#frameTarefas span[title*=\u0027Excluir etiqueta\u0027]",
                                                                            "filtroAtributo":  {
                                                                                                   "atributo":  "title",
                                                                                                   "operacao":  "RegexMatch",
                                                                                                   "valor":  "Excluir etiqueta .*${v_EtiquetaX}"
                                                                                               },
                                                                            "subSeletorFilho":  "i"
                                                                        }
                                                                    ],
                                                      "contextoId":  "pje_trf1_1g",
                                                      "subtelaId":  "painel_tarefas"
                                                  },
                               "etiquetaIncluir":  {
                                                       "nomeOriginalPad":  "Janela Tarefas PJE :: Etiqueta Incluir",
                                                       "tela":  "janelaTarefasPje",
                                                       "tipoObjeto":  "span",
                                                       "frames":  [
                                                                      "iframe#ngFrame"
                                                                  ],
                                                       "seletores":  [
                                                                         {
                                                                             "tipo":  "css",
                                                                             "expressao":  "#frameTarefas table#pje-mais-r-tabelaEtiquetasMaisUsadas td[title^=\u0027Adicionar Etiqueta:\u0027]",
                                                                             "filtroTextoContem":  "${v_EtiquetaX}"
                                                                         }
                                                                     ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "subtelaId":  "painel_tarefas"
                                                   },
                               "etiquetaPesquisaTxt":  {
                                                           "nomeOriginalPad":  "Janela Tarefas PJE :: Etiqueta PesquisaTxt",
                                                           "tela":  "janelaTarefasPje",
                                                           "tipoObjeto":  "input",
                                                           "frames":  [
                                                                          "iframe#ngFrame"
                                                                      ],
                                                           "seletores":  [
                                                                             {
                                                                                 "tipo":  "css",
                                                                                 "expressao":  "input#pje-mais-r-pesquisaEtiquetas"
                                                                             },
                                                                             {
                                                                                 "tipo":  "xpath",
                                                                                 "expressao":  "//input[@id=\u0027pje-mais-r-pesquisaEtiquetas\u0027]"
                                                                             }
                                                                         ],
                                                           "contextoId":  "pje_trf1_1g",
                                                           "subtelaId":  "painel_tarefas"
                                                       },
                               "etiquetaPesquisaIncluir":  {
                                                               "nomeOriginalPad":  "Janela Tarefas PJE :: Etiqueta PesquisaIncluir",
                                                               "tela":  "janelaTarefasPje",
                                                               "tipoObjeto":  "td",
                                                               "frames":  [
                                                                              "iframe#ngFrame"
                                                                          ],
                                                               "seletores":  [
                                                                                 {
                                                                                     "tipo":  "css",
                                                                                     "expressao":  "#frameTarefas tr[title*=\u0027${v_EtiquetaSaida}\u0027] td",
                                                                                     "filtroTextoContem":  "${v_EtiquetaSaida}"
                                                                                 },
                                                                                 {
                                                                                     "tipo":  "css",
                                                                                     "expressao":  "#frameTarefas tr[title*=\u0027${v_EtiquetaX}\u0027] td",
                                                                                     "filtroTextoContem":  "${v_EtiquetaX}"
                                                                                 }
                                                                             ],
                                                               "contextoId":  "pje_trf1_1g",
                                                               "subtelaId":  "painel_tarefas"
                                                           },
                               "tarefaProcessoTarefa":  {
                                                            "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa ProcessoTarefa",
                                                            "tela":  "janelaTarefasPje",
                                                            "tipoObjeto":  "anchor",
                                                            "frames":  [
                                                                           "iframe#ngFrame"
                                                                       ],
                                                            "seletores":  [
                                                                              {
                                                                                  "tipo":  "pad_custom",
                                                                                  "expressao":  "#frameTarefas div \u003e a[class*=\u0027processo\u0027]:eq(0)"
                                                                              },
                                                                              {
                                                                                  "tipo":  "css",
                                                                                  "expressao":  "#frameTarefas a[class*=\u0027processo\u0027]"
                                                                              }
                                                                          ],
                                                            "contextoId":  "pje_trf1_1g",
                                                            "subtelaId":  "painel_tarefas"
                                                        },
                               "tarefaLerAutosBnt":  {
                                                         "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa LerAutosBnt",
                                                         "tela":  "janelaTarefasPje",
                                                         "tipoObjeto":  "button",
                                                         "frames":  [
                                                                        "iframe#ngFrame"
                                                                    ],
                                                         "seletores":  [
                                                                           {
                                                                               "expressao":  "#frameTarefas pje-link-autos-digitais button",
                                                                               "tipo":  "css"
                                                                           },
                                                                           {
                                                                               "expressao":  "pje-cabecalho-tarefa button[title*=\"autos\" i]",
                                                                               "tipo":  "css"
                                                                           },
                                                                           {
                                                                               "expressao":  "pje-cabecalho-tarefa a[title*=\"autos\" i]",
                                                                               "tipo":  "css"
                                                                           },
                                                                           {
                                                                               "expressao":  "#frameTarefas button[title*=\"autos\" i]",
                                                                               "tipo":  "css"
                                                                           },
                                                                           {
                                                                               "expressao":  "#frameTarefas a[title*=\"autos\" i]",
                                                                               "tipo":  "css"
                                                                           },
                                                                           {
                                                                               "expressao":  "a[title=\"Abrir autos\"], button[title=\"Abrir autos\"]",
                                                                               "tipo":  "css"
                                                                           },
                                                                           {
                                                                               "expressao":  "//div[@id=\"frameTarefas\"]//button[contains(@title,\"autos\") or contains(@title,\"Autos\")]",
                                                                               "tipo":  "xpath"
                                                                           }
                                                                       ],
                                                         "contextoId":  "pje_trf1_1g",
                                                         "subtelaId":  "painel_tarefas"
                                                     },
                               "tarefaEncaminharBnt":  {
                                                           "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa EncaminharBnt",
                                                           "tela":  "janelaTarefasPje",
                                                           "tipoObjeto":  "button",
                                                           "frames":  [
                                                                          "iframe#ngFrame"
                                                                      ],
                                                           "seletores":  [
                                                                             {
                                                                                 "tipo":  "css",
                                                                                 "expressao":  "#frameTarefas button#btnTransicoesTarefa"
                                                                             },
                                                                             {
                                                                                 "tipo":  "xpath",
                                                                                 "expressao":  "//div[@id=\u0027frameTarefas\u0027]//button[@id=\u0027btnTransicoesTarefa\u0027]"
                                                                             }
                                                                         ],
                                                           "contextoId":  "pje_trf1_1g",
                                                           "subtelaId":  "painel_tarefas"
                                                       },
                               "tarefaEncaminharMenu":  {
                                                            "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa EncaminharMenu#",
                                                            "tela":  "janelaTarefasPje",
                                                            "tipoObjeto":  "anchor",
                                                            "frames":  [
                                                                           "iframe#ngFrame"
                                                                       ],
                                                            "seletores":  [
                                                                              {
                                                                                  "tipo":  "css",
                                                                                  "expressao":  "#frameTarefas ul \u003e li \u003e a",
                                                                                  "filtroTextoExato":  "${v_Movimento_SelecionadoX}"
                                                                              },
                                                                              {
                                                                                  "tipo":  "css",
                                                                                  "expressao":  "#frameTarefas ul \u003e li \u003e a",
                                                                                  "filtroTextoRegex":  "^${v_Movimento_SelecionadoX}$"
                                                                              },
                                                                              {
                                                                                  "tipo":  "css",
                                                                                  "expressao":  "#frameTarefas ul \u003e li \u003e a",
                                                                                  "filtroTextoRegex":  "(^${v_Movimento_SelecionadoX}|${v_Movimento_SelecionadoX}$)"
                                                                              },
                                                                              {
                                                                                  "tipo":  "css",
                                                                                  "expressao":  "#frameTarefas ul \u003e li \u003e a",
                                                                                  "filtroTextoRegex":  "${v_Movimento_SelecionadoX}"
                                                                              }
                                                                          ],
                                                            "contextoId":  "pje_trf1_1g",
                                                            "subtelaId":  "painel_tarefas"
                                                        },
                               "tarefaAlertInfoTxt":  {
                                                          "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa AlertInfo-Txt",
                                                          "tela":  "janelaTarefasPje",
                                                          "tipoObjeto":  "span",
                                                          "frames":  [
                                                                         "iframe#ngFrame",
                                                                         "iframe#frame-tarefa"
                                                                     ],
                                                          "seletores":  [
                                                                            {
                                                                                "tipo":  "css",
                                                                                "expressao":  "dt.alert.alert-info \u003e span.rich-messages-label"
                                                                            },
                                                                            {
                                                                                "tipo":  "css",
                                                                                "frames":  [
                                                                                               "iframe#ngFrame"
                                                                                           ],
                                                                                "expressao":  "#divMainPanel \u003e conteudo-tarefa \u003e div \u003e span",
                                                                                "filtroTextoExato":  "Aqui será exibida a tarefa selecionada"
                                                                            }
                                                                        ],
                                                          "contextoId":  "pje_trf1_1g",
                                                          "subtelaId":  "frame_tarefa_processo"
                                                      },
                               "tarefaTxtDtTransito":  {
                                                           "nomeOriginalPad":  "Janela Tarefas PJE :: TarefaTxt DTTransito",
                                                           "tela":  "janelaTarefasPje",
                                                           "tipoObjeto":  "div",
                                                           "frames":  [
                                                                          "iframe#ngFrame",
                                                                          "iframe#frame-tarefa"
                                                                      ],
                                                           "seletores":  [
                                                                             {
                                                                                 "tipo":  "css",
                                                                                 "expressao":  "span[id*=\u0027avisoTransito\u0027] \u003e div"
                                                                             },
                                                                             {
                                                                                 "tipo":  "css",
                                                                                 "expressao":  "[id*=\u0027avisoTransito\u0027]"
                                                                             }
                                                                         ],
                                                           "contextoId":  "pje_trf1_1g",
                                                           "subtelaId":  "frame_tarefa_processo"
                                                       },
                               "tarefaInDtTransito":  {
                                                          "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa IN DTTransito",
                                                          "tela":  "janelaTarefasPje",
                                                          "tipoObjeto":  "input",
                                                          "frames":  [
                                                                         "iframe#ngFrame",
                                                                         "iframe#frame-tarefa"
                                                                     ],
                                                          "seletores":  [
                                                                            {
                                                                                "tipo":  "css",
                                                                                "expressao":  "input[class*=\u0027dataTransito\u0027][id*=\u0027dataTransito\u0027]"
                                                                            },
                                                                            {
                                                                                "tipo":  "css",
                                                                                "expressao":  "input[id*=\u0027dataTransito\u0027]"
                                                                            }
                                                                        ],
                                                          "contextoId":  "pje_trf1_1g",
                                                          "subtelaId":  "frame_tarefa_processo"
                                                      },
                               "jefTopicoImplantarAgora":  {
                                                               "nomeOriginalPad":  "Janela Tarefas PJE :: JEF Tópico Implantar agora",
                                                               "tela":  "janelaTarefasPje",
                                                               "tipoObjeto":  "checkbox",
                                                               "frames":  [
                                                                              "iframe#ngFrame",
                                                                              "iframe#frame-tarefa"
                                                                          ],
                                                               "seletores":  [
                                                                                 {
                                                                                     "expressao":  "input[id*=\u0027checkboxEnvioImediatoDecoration:checkboxEnvioImediato\u0027 i]",
                                                                                     "tipo":  "css"
                                                                                 },
                                                                                 {
                                                                                     "expressao":  "input[type=\u0027checkbox\u0027][id*=\u0027checkboxEnvioImediato\u0027 i]",
                                                                                     "tipo":  "css"
                                                                                 }
                                                                             ],
                                                               "contextoId":  "pje_trf1_1g",
                                                               "subtelaId":  "frame_tarefa_processo"
                                                           },
                               "jefTopicoAdicionar":  {
                                                          "nomeOriginalPad":  "Janela Tarefas PJE :: JEF Tópico Adicionar",
                                                          "tela":  "janelaTarefasPje",
                                                          "tipoObjeto":  "button",
                                                          "frames":  [
                                                                         "iframe#ngFrame",
                                                                         "iframe#frame-tarefa"
                                                                     ],
                                                          "seletores":  [
                                                                            {
                                                                                "expressao":  "input[id*=\u0027btnAdicionarItemServicoInss\u0027 i]",
                                                                                "tipo":  "css"
                                                                            },
                                                                            {
                                                                                "expressao":  "button[id*=\u0027btnAdicionarItemServicoInss\u0027 i]",
                                                                                "tipo":  "css"
                                                                            },
                                                                            {
                                                                                "expressao":  "//input[@value=\u0027ADICIONAR\u0027] | //button[normalize-space()=\u0027ADICIONAR\u0027]",
                                                                                "tipo":  "xpath"
                                                                            }
                                                                        ],
                                                          "contextoId":  "pje_trf1_1g",
                                                          "subtelaId":  "frame_tarefa_processo"
                                                      },
                               "jefTopicoCxIntimacao":  {
                                                            "nomeOriginalPad":  "Janela Tarefas PJE :: JEF Tópico CX Intimação",
                                                            "tela":  "janelaTarefasPje",
                                                            "tipoObjeto":  "table",
                                                            "frames":  [
                                                                           "iframe#ngFrame",
                                                                           "iframe#frame-tarefa"
                                                                       ],
                                                            "seletores":  [
                                                                              {
                                                                                  "tipo":  "css",
                                                                                  "expressao":  "table[id*=\u0027modalIntimacaoInssContentTable\u0027]"
                                                                              }
                                                                          ],
                                                            "contextoId":  "pje_trf1_1g",
                                                            "subtelaId":  "frame_tarefa_processo"
                                                        }
                           },
    "comandosInternos":  [
                             {
                                 "id":  "pje_abrir_autos_novo_processo",
                                 "nome":  "PJe - Abrir Autos Digitais ao Selecionar Novo Processo",
                                 "origem":  "interno",
                                 "status":  "ativo",
                                 "ativo":  true,
                                 "gatilho":  "ao_selecionar_processo",
                                 "descricao":  "Ao selecionar um novo processo no PJe, aguarda tarefaLerAutosBnt ficar pronto, verifica se já há guia de Autos com autosNProc correspondente; se não houver, clica 1 única vez (com 1 tentativa extra apenas se o clique inicial falhar), aguarda confirmação em até 10s, sinaliza autosPesquisa e em seguida aciona Tópico-Síntese (1 vez para o processo).",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "limites":  {
                                                 "pollingMs":  400,
                                                 "timeoutMs":  15000,
                                                 "maxIteracoes":  500
                                             },
                                 "objetosUsados":  [
                                                       "tarefaProcessoTarefa",
                                                       "ampulhetaListagem",
                                                       "ampulhetaTarefa",
                                                       "tarefaLerAutosBnt",
                                                       "autosNProc",
                                                       "autosPesquisa"
                                                   ],
                                 "passos":  [
                                                {
                                                    "acao":  "SET_STATUS",
                                                    "status":  "${_Processo_Agora_Tarefa_N}",
                                                    "substatus":  "Verificando Autos...",
                                                    "detalhe":  "Processo: ${_Processo_Agora_Tarefa_N} | Modo: ${v_ModoMonitor}"
                                                },
                                                {
                                                    "acao":  "IF_CONDITION",
                                                    "condicao":  {
                                                                     "variavel":  "v_CFGVisualizarAutos",
                                                                     "operador":  "truthy"
                                                                 },
                                                    "entao":  [
                                                                  {
                                                                      "acao":  "TAB_CHECK_MATCH",
                                                                      "padraoUrl":  "listAutosDigitais.seam",
                                                                      "objetoVerificar":  "autosNProc",
                                                                      "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                      "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                                      "modoMatch":  "igual",
                                                                      "aguardarCargaMs":  0,
                                                                      "variavelDestino":  "v_AutosJaAberto"
                                                                  },
                                                                  {
                                                                      "acao":  "IF_CONDITION",
                                                                      "condicao":  {
                                                                                       "variavel":  "v_AutosJaAberto",
                                                                                       "operador":  "falsy"
                                                                                   },
                                                                      "entao":  [
                                                                                    {
                                                                                        "acao":  "SET_STATUS",
                                                                                        "status":  "${_Processo_Agora_Tarefa_N}",
                                                                                        "substatus":  "Abrindo Autos...",
                                                                                        "detalhe":  "Aguardando botão de Autos e acionando tarefaLerAutosBnt para ${_Processo_Agora_Tarefa_N}"
                                                                                    },
                                                                                    {
                                                                                        "acao":  "WAIT_ELEMENT",
                                                                                        "objeto":  "tarefaLerAutosBnt",
                                                                                        "timeoutMs":  4500
                                                                                    },
                                                                                    {
                                                                                        "acao":  "CLICK",
                                                                                        "objeto":  "tarefaLerAutosBnt",
                                                                                        "variavelResultado":  "v_ClicouAbrirAutos"
                                                                                    },
                                                                                    {
                                                                                        "acao":  "IF_CONDITION",
                                                                                        "condicao":  {
                                                                                                         "variavel":  "v_ClicouAbrirAutos",
                                                                                                         "operador":  "falsy"
                                                                                                     },
                                                                                        "entao":  [
                                                                                                      {
                                                                                                          "acao":  "WAIT_MS",
                                                                                                          "ms":  350
                                                                                                      },
                                                                                                      {
                                                                                                          "acao":  "CLICK",
                                                                                                          "objeto":  "tarefaLerAutosBnt",
                                                                                                          "variavelResultado":  "v_ClicouAbrirAutos"
                                                                                                      }
                                                                                                  ],
                                                                                        "senao":  [

                                                                                                  ]
                                                                                    },
                                                                                    {
                                                                                        "acao":  "TAB_CHECK_MATCH",
                                                                                        "padraoUrl":  "listAutosDigitais.seam",
                                                                                        "objetoVerificar":  "autosNProc",
                                                                                        "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                                        "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                                                        "modoMatch":  "igual",
                                                                                        "aguardarCargaMs":  10000,
                                                                                        "variavelDestino":  "v_AutosConfirmado"
                                                                                    }
                                                                                ],
                                                                      "senao":  [
                                                                                    {
                                                                                        "acao":  "SET_VAR",
                                                                                        "variavel":  "v_AutosConfirmado",
                                                                                        "valor":  true
                                                                                    }
                                                                                ]
                                                                  },
                                                                  {
                                                                      "acao":  "IF_CONDITION",
                                                                      "condicao":  {
                                                                                       "variavel":  "v_AutosConfirmado",
                                                                                       "operador":  "truthy"
                                                                                   },
                                                                      "entao":  [
                                                                                    {
                                                                                        "acao":  "TAB_ACTION_MATCH",
                                                                                        "padraoUrl":  "listAutosDigitais.seam",
                                                                                        "objetoVerificar":  "autosNProc",
                                                                                        "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                                        "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                                                        "modoMatch":  "igual",
                                                                                        "acaoNaAba":  "preencher",
                                                                                        "objetoAcao":  "autosPesquisa",
                                                                                        "textoPreencher":  "${_Processo_Agora_Tarefa_N}"
                                                                                    },
                                                                                    {
                                                                                        "acao":  "SET_STATUS",
                                                                                        "status":  "${_Processo_Agora_Tarefa_N}",
                                                                                        "substatus":  "Pronto ✓",
                                                                                        "detalhe":  "Autos confirmados (autosNProc = ${_Processo_Agora_Tarefa_N}) e sinalizados no campo de pesquisa"
                                                                                    }
                                                                                ],
                                                                      "senao":  [
                                                                                    {
                                                                                        "acao":  "TAB_ACTION_MATCH",
                                                                                        "padraoUrl":  "about:blank",
                                                                                        "textoEsperado":  "",
                                                                                        "acaoNaAba":  "fechar"
                                                                                    },
                                                                                    {
                                                                                        "acao":  "SET_STATUS",
                                                                                        "status":  "${_Processo_Agora_Tarefa_N}",
                                                                                        "substatus":  "Verificar Autos ⚠",
                                                                                        "detalhe":  "Os Autos de ${_Processo_Agora_Tarefa_N} não confirmaram abertura em 10s"
                                                                                    }
                                                                                ]
                                                                  }
                                                              ],
                                                    "senao":  [

                                                              ]
                                                },
                                                {
                                                    "acao":  "DISPATCH_ACTION",
                                                    "comando":  "AUTOMATE_BROADCAST_ABA",
                                                    "payload":  {
                                                                    "subAcao":  "AUTOMATE_EXECUTAR_TOPICO_SINTESE_UMA_VEZ",
                                                                    "payload":  {
                                                                                    "cnj":  "${_Processo_Agora_Tarefa_N}"
                                                                                }
                                                                }
                                                }
                                            ],
                                 "contextoId":  "pje_trf1_1g",
                                 "subtelaId":  "painel_tarefas",
                                 "categoria":  "evento",
                                 "versaoAlgoritmo":  3,
                                 "execucaoParalela":  false
                             },
                             {
                                 "id":  "pje_marcar_lidos_fechar_anterior",
                                 "nome":  "PJe - Marcar Documentos como Lidos e Fechar Autos Anteriores",
                                 "origem":  "interno",
                                 "status":  "ativo",
                                 "ativo":  true,
                                 "gatilho":  "ao_selecionar_processo",
                                 "descricao":  "Ao trocar de processo, localiza abas de Autos Digitais cujo autosNProc no DOM é diferente do processo atual, clica em autosMarcarLidos (se marcado em Parâmetros), aguarda 750ms, fecha a aba anterior e atualiza o status.",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "limites":  {
                                                 "delayMs":  750,
                                                 "timeoutMs":  10000,
                                                 "maxIteracoes":  5
                                             },
                                 "objetosUsados":  [
                                                       "autosNProc",
                                                       "autosMarcarLidos"
                                                   ],
                                 "passos":  [
                                                {
                                                    "modoMatch":  "diferente",
                                                    "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                    "acao":  "TAB_ACTION_MATCH",
                                                    "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                    "objetoVerificar":  "autosNProc",
                                                    "delayAposAcaoMs":  750,
                                                    "variavelFechadas":  "v_QtdAutosFechados",
                                                    "variavelExecutarAcao":  "v_CFGMarcarLidosDocsAutos",
                                                    "padraoUrl":  "listAutosDigitais.seam",
                                                    "acaoNaAba":  "clicar_e_fechar",
                                                    "variavelAcoes":  "v_QtdAutosMarcadosLidos",
                                                    "objetoAcao":  "autosMarcarLidos"
                                                },
                                                {
                                                    "entao":  [
                                                                  {
                                                                      "entao":  [
                                                                                    {
                                                                                        "substatus":  "Pronto ✓ (Ant. lido)",
                                                                                        "acao":  "SET_STATUS",
                                                                                        "detalhe":  "Processo: ${_Processo_Agora_Tarefa_N} | Autos anteriores marcados como lidos e fechados"
                                                                                    }
                                                                                ],
                                                                      "senao":  [
                                                                                    {
                                                                                        "substatus":  "Pronto ✓ (Ant. fech.)",
                                                                                        "acao":  "SET_STATUS",
                                                                                        "detalhe":  "Processo: ${_Processo_Agora_Tarefa_N} | Autos anteriores fechados"
                                                                                    }
                                                                                ],
                                                                      "acao":  "IF_CONDITION",
                                                                      "condicao":  {
                                                                                       "direita":  0,
                                                                                       "variavel":  "v_QtdAutosMarcadosLidos",
                                                                                       "operador":  "maior"
                                                                                   }
                                                                  }
                                                              ],
                                                    "acao":  "IF_CONDITION",
                                                    "condicao":  {
                                                                     "direita":  0,
                                                                     "variavel":  "v_QtdAutosFechados",
                                                                     "operador":  "maior"
                                                                 }
                                                }
                                            ],
                                 "contextoId":  "pje_trf1_1g",
                                 "subtelaId":  "painel_tarefas",
                                 "categoria":  "evento",
                                 "execucaoParalela":  false
                             },
                             {
                                 "id":  "pje_jef_topico_sintese",
                                 "nome":  "PJe (JEF) - Ativação Automatizada do Tópico-Síntese",
                                 "origem":  "interno",
                                 "status":  "ativo",
                                 "ativo":  true,
                                 "gatilho":  "ao_carregar_frame_tarefa",
                                 "executarUmaVezPor":  "${_Processo_Agora_Tarefa_N}",
                                 "descricao":  "No frame da tarefa do PJe (/pje/Processo/), executa UMA única vez a cada atualização do processo (sem loop): verifica se o Tópico-Síntese ainda não foi inserido, marca Envio automático, aguarda 350ms, clica em ADICIONAR e exibe Tópico-Síntese ✓.",
                                 "urlsAlvo":  [
                                                  "/pje/Processo/movimentar.seam*",
                                                  "/pje/Processo/*"
                                              ],
                                 "limites":  {
                                                 "delayMs":  350,
                                                 "timeoutMs":  15000,
                                                 "maxIteracoes":  1
                                             },
                                 "objetosUsados":  [
                                                       "jefTopicoImplantarAgora",
                                                       "jefTopicoAdicionar",
                                                       "jefTopicoCxIntimacao"
                                                   ],
                                 "passos":  [
                                                {
                                                    "entao":  [
                                                                  {
                                                                      "entao":  [
                                                                                    {
                                                                                        "substatus":  "Tópico-Síntese...",
                                                                                        "acao":  "SET_STATUS",
                                                                                        "detalhe":  "Ativando Envio automático e Tópico-Síntese no frame da tarefa"
                                                                                    },
                                                                                    {
                                                                                        "objeto":  "jefTopicoImplantarAgora",
                                                                                        "acao":  "CLICK_IF_UNCHECKED"
                                                                                    },
                                                                                    {
                                                                                        "ms":  350,
                                                                                        "acao":  "WAIT_MS"
                                                                                    },
                                                                                    {
                                                                                        "objeto":  "jefTopicoAdicionar",
                                                                                        "variavelResultado":  "v_TopicoSinteseClicou",
                                                                                        "acao":  "CLICK"
                                                                                    },
                                                                                    {
                                                                                        "acao":  "IF_CONDITION",
                                                                                        "condicao":  {
                                                                                                         "variavel":  "v_TopicoSinteseClicou",
                                                                                                         "operador":  "truthy"
                                                                                                     },
                                                                                        "entao":  [
                                                                                                      {
                                                                                                          "substatus":  "Tópico-Síntese ✓",
                                                                                                          "acao":  "SET_STATUS",
                                                                                                          "detalhe":  "Envio automático marcado e botão ADICIONAR acionado no Tópico-Síntese"
                                                                                                      },
                                                                                                      {
                                                                                                          "valor":  true,
                                                                                                          "variavel":  "v_TopicoSinteseAtivado",
                                                                                                          "acao":  "SET_VAR"
                                                                                                      }
                                                                                                  ],
                                                                                        "senao":  [

                                                                                                  ]
                                                                                    }
                                                                                ],
                                                                      "acao":  "IF_CONDITION",
                                                                      "condicao":  {
                                                                                       "operador":  "paginaContemTexto",
                                                                                       "texto":  "Clique em ADICIONAR para inserir o T[óo]pico-S[íi]ntese",
                                                                                       "regex":  true
                                                                                   }
                                                                  }
                                                              ],
                                                    "acao":  "IF_CONDITION",
                                                    "condicao":  {
                                                                     "objeto":  "jefTopicoCxIntimacao",
                                                                     "operador":  "naoExisteElemento"
                                                                 }
                                                }
                                            ],
                                 "contextoId":  "pje_trf1_1g",
                                 "subtelaId":  "frame_tarefa_processo",
                                 "categoria":  "evento",
                                 "execucaoParalela":  false,
                                 "execucaoUnicaPorProcesso":  true
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_main",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "ValoresPadrão"
                                                },
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "GetInfo_Tarefa_Listagem"
                                                },
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "DialogoCFG"
                                                },
                                                {
                                                    "passos":  [
                                                                   {
                                                                       "acao":  "CALL_SUBFLOW",
                                                                       "subfluxo":  "Selecionar_ListaAutos"
                                                                   },
                                                                   {
                                                                       "acao":  "CALL_SUBFLOW",
                                                                       "subfluxo":  "AutosDocs_Abrir"
                                                                   },
                                                                   {
                                                                       "acao":  "CALL_SUBFLOW",
                                                                       "subfluxo":  "AutosDocs_Fechar"
                                                                   },
                                                                   {
                                                                       "acao":  "CALL_SUBFLOW",
                                                                       "subfluxo":  "PrazosFases"
                                                                   },
                                                                   {
                                                                       "acao":  "CALL_SUBFLOW",
                                                                       "subfluxo":  "Etiqueta_Tarefas"
                                                                   },
                                                                   {
                                                                       "acao":  "CALL_SUBFLOW",
                                                                       "subfluxo":  "TarefaModAuto"
                                                                   },
                                                                   {
                                                                       "acao":  "CALL_SUBFLOW",
                                                                       "subfluxo":  "DialogoAção"
                                                                   },
                                                                   {
                                                                       "acao":  "CALL_SUBFLOW",
                                                                       "subfluxo":  "Movimentar_Chk"
                                                                   },
                                                                   {
                                                                       "acao":  "CALL_SUBFLOW",
                                                                       "subfluxo":  "Listagem_Chk"
                                                                   }
                                                               ],
                                                    "maxIteracoes":  500,
                                                    "acao":  "LOOP_WHILE",
                                                    "condicao":  {
                                                                     "variavel":  "v_ContinuarLoop",
                                                                     "operador":  "truthy"
                                                                 }
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Fluxo principal do PAD: inicializa valores padrão, lê tarefa atual, abre diálogo de parâmetros, seleciona processo, abre/fecha Autos, verifica prazos, aplica etiquetas, executa TarefaModAuto e encaminha.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  250,
                                                 "maxIteracoes":  500,
                                                 "timeoutMs":  60000
                                             },
                                 "nome":  "Main - Orquestrador Completo do Ciclo PJe",
                                 "objetosUsados":  [
                                                       "listagemTarefa",
                                                       "listagemProcessoItem",
                                                       "tarefaProcessoTarefa",
                                                       "tarefaLerAutosBnt"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "Main",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_valores_padrao",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "valor":  "Ler e Movimentar",
                                                    "variavel":  "v_CFGTarefaSequencia",
                                                    "acao":  "SET_VAR"
                                                },
                                                {
                                                    "valor":  "Sentença, Decisão, Despacho, Acórdão",
                                                    "variavel":  "v_CFGAutosLista",
                                                    "acao":  "SET_VAR"
                                                },
                                                {
                                                    "valor":  "PJE+R, D E S P A C H O, S E N T E N Ç A, D E C I S Ã O, Prioridade, Sigilo",
                                                    "variavel":  "c_EtiquetaManterPadrao",
                                                    "acao":  "SET_VAR"
                                                },
                                                {
                                                    "valor":  0,
                                                    "variavel":  "v_ContadorProcSequencialX",
                                                    "acao":  "SET_VAR"
                                                },
                                                {
                                                    "valor":  true,
                                                    "variavel":  "v_ContinuarLoop",
                                                    "acao":  "SET_VAR"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Carrega as constantes de máscaras regex (CNJ, setor/tarefa), marcas de controle de etiquetas e a tabela de 35 regras de movimentação no escopo fechado do contexto.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  0,
                                                 "maxIteracoes":  1,
                                                 "timeoutMs":  5000
                                             },
                                 "nome":  "ValoresPadrão - Inicializar Estado e 35 Regras",
                                 "objetosUsados":  [

                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "ValoresPadrão",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_checkagem",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "entao":  [
                                                                  {
                                                                      "valor":  true,
                                                                      "variavel":  "v_Chk_ProcTarefa",
                                                                      "acao":  "SET_VAR"
                                                                  }
                                                              ],
                                                    "senao":  [
                                                                  {
                                                                      "valor":  false,
                                                                      "variavel":  "v_Chk_ProcTarefa",
                                                                      "acao":  "SET_VAR"
                                                                  }
                                                              ],
                                                    "acao":  "IF_CONDITION",
                                                    "condicao":  {
                                                                     "direita":  "${_Processo_Agora_Tarefa_N}",
                                                                     "variavel":  "_Processo_Agora_Listagem_N",
                                                                     "operador":  "igual"
                                                                 }
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Compara os números CNJ extraídos na Listagem, no Cabeçalho da Tarefa e no topo dos Autos Digitais (autosNProc), gravando v_Chk_ProcTarefa.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  100,
                                                 "maxIteracoes":  1,
                                                 "timeoutMs":  5000
                                             },
                                 "nome":  "Checkagem - Consistência Listagem × Tarefa × Autos",
                                 "objetosUsados":  [
                                                       "listagemProcessoItem",
                                                       "tarefaProcessoTarefa",
                                                       "autosNProc"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "Checkagem",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_get_info_tarefa_listagem",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "acao":  "WAIT_NOT_ELEMENT",
                                                    "objeto":  "ampulhetaListagem",
                                                    "timeoutMs":  15000
                                                },
                                                {
                                                    "atributo":  "Own Text",
                                                    "acao":  "GET_ELEMENT_DETAIL",
                                                    "objeto":  "listagemTarefa",
                                                    "variavelDestino":  "_Tarefa_Agora_TXT"
                                                },
                                                {
                                                    "grupo":  1,
                                                    "variavelDestino":  "_Setor_Agora_Listagem",
                                                    "acao":  "REGEX_PARSE",
                                                    "padrao":  "^\\[(.*?)\\]\\s*(.*)$",
                                                    "variavelFonte":  "_Tarefa_Agora_TXT"
                                                },
                                                {
                                                    "grupo":  2,
                                                    "variavelDestino":  "_Tarefa_Agora_Listagem",
                                                    "acao":  "REGEX_PARSE",
                                                    "padrao":  "^\\[(.*?)\\]\\s*(.*)$",
                                                    "variavelFonte":  "_Tarefa_Agora_TXT"
                                                },
                                                {
                                                    "atributo":  "Own Text",
                                                    "acao":  "GET_ELEMENT_DETAIL",
                                                    "objeto":  "listagemPaginador",
                                                    "variavelDestino":  "t_PaginadorTxt"
                                                },
                                                {
                                                    "grupo":  1,
                                                    "variavelDestino":  "_Tarefa_Agora_Processos_QtdMax",
                                                    "acao":  "REGEX_PARSE",
                                                    "padrao":  "(\\d+)",
                                                    "variavelFonte":  "t_PaginadorTxt"
                                                },
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "SetInfo_Tarefa"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Aguarda ampulheta da listagem sumir, lê [Setor] e nome da tarefa atual em listagemTarefa, extrai total do paginador e aciona SetInfo_Tarefa.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  200,
                                                 "maxIteracoes":  1,
                                                 "timeoutMs":  15000
                                             },
                                 "nome":  "GetInfo_Tarefa_Listagem - Ler Tarefa e Paginador",
                                 "objetosUsados":  [
                                                       "ampulhetaListagem",
                                                       "listagemTarefa",
                                                       "listagemPaginador"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "GetInfo_Tarefa_Listagem",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_set_info_tarefa",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "substatus":  "Regra: ${_Tarefa_Agora_Listagem}",
                                                    "acao":  "SET_STATUS",
                                                    "detalhe":  "Cruzando tarefa com matriz de 35 regras"
                                                },
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "setInfoTarefa"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Localiza a tarefa atual na tabelaMenuMovimentos (35 regras) e define v_Movimento_SaidaPadrao, v_VisualizarAutos, flags Tp1..Tp3 e v_VerificarPrazos.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  0,
                                                 "maxIteracoes":  35,
                                                 "timeoutMs":  5000
                                             },
                                 "nome":  "SetInfo_Tarefa - Aplicar Regra da Matriz de 35 Tarefas",
                                 "objetosUsados":  [

                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "SetInfo_Tarefa",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_get_info_processo_listagem",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "atributo":  "Own Text",
                                                    "acao":  "GET_ELEMENT_DETAIL",
                                                    "objeto":  "listagemProcessoItem",
                                                    "variavelDestino":  "_Processo_Agora_Listagem"
                                                },
                                                {
                                                    "grupo":  1,
                                                    "variavelDestino":  "_Processo_Agora_Listagem_N",
                                                    "acao":  "REGEX_PARSE",
                                                    "padrao":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                    "variavelFonte":  "_Processo_Agora_Listagem"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Lê o texto do card #º na listagem de processos (listagemProcessoItem) e extrai a classe judicial e o número CNJ (_Processo_Agora_Listagem_N).",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  150,
                                                 "maxIteracoes":  1,
                                                 "timeoutMs":  8000
                                             },
                                 "nome":  "GetInfo_Processo_Listagem#º - Ler CNJ na Listagem",
                                 "objetosUsados":  [
                                                       "listagemProcessoItem"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "GetInfo_Processo_Listagem#º",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_get_info_processo_tarefa",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "acao":  "WAIT_NOT_ELEMENT",
                                                    "objeto":  "ampulhetaTarefa",
                                                    "timeoutMs":  10000
                                                },
                                                {
                                                    "atributo":  "Own Text",
                                                    "acao":  "GET_ELEMENT_DETAIL",
                                                    "objeto":  "tarefaProcessoTarefa",
                                                    "variavelDestino":  "_Processo_Agora_Tarefa"
                                                },
                                                {
                                                    "grupo":  1,
                                                    "variavelDestino":  "_Processo_Agora_Tarefa_N",
                                                    "acao":  "REGEX_PARSE",
                                                    "padrao":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                    "variavelFonte":  "_Processo_Agora_Tarefa"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Aguarda ampulheta da tarefa sumir e extrai a classe e o número CNJ exibidos em tarefaProcessoTarefa (_Processo_Agora_Tarefa_N).",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  150,
                                                 "maxIteracoes":  1,
                                                 "timeoutMs":  10000
                                             },
                                 "nome":  "GetInfo_Processo_Tarefa - Ler CNJ no Cabeçalho da Tarefa",
                                 "objetosUsados":  [
                                                       "ampulhetaTarefa",
                                                       "tarefaProcessoTarefa"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "GetInfo_Processo_Tarefa",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_aguardar_nova_tarefa",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "acao":  "WAIT_NOT_ELEMENT",
                                                    "objeto":  "ampulhetaListagem",
                                                    "timeoutMs":  10000
                                                },
                                                {
                                                    "atributo":  "Own Text",
                                                    "acao":  "GET_ELEMENT_DETAIL",
                                                    "objeto":  "listagemTarefa",
                                                    "variavelDestino":  "_Tarefa_Agora_TXT"
                                                },
                                                {
                                                    "passos":  [
                                                                   {
                                                                       "ms":  250,
                                                                       "acao":  "WAIT_MS"
                                                                   },
                                                                   {
                                                                       "atributo":  "Own Text",
                                                                       "acao":  "GET_ELEMENT_DETAIL",
                                                                       "objeto":  "listagemTarefa",
                                                                       "variavelDestino":  "_Tarefa_Agora_TXT"
                                                                   }
                                                               ],
                                                    "maxIteracoes":  30,
                                                    "acao":  "LOOP_WHILE",
                                                    "condicao":  {
                                                                     "direita":  "${_Tarefa_Anterior_TXT}",
                                                                     "variavel":  "_Tarefa_Agora_TXT",
                                                                     "operador":  "igual"
                                                                 }
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Aguarda até 30 iterações (250ms) até que o texto de listagemTarefa mude em relação a _Tarefa_Anterior_TXT.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  250,
                                                 "maxIteracoes":  30,
                                                 "timeoutMs":  10000
                                             },
                                 "nome":  "AguardarNovaTarefa - Aguardar Mudança de Tarefa",
                                 "objetosUsados":  [
                                                       "listagemTarefa",
                                                       "ampulhetaListagem"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "AguardarNovaTarefa",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_aguardar_novo_processo",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "acao":  "WAIT_NOT_ELEMENT",
                                                    "objeto":  "ampulhetaTarefa",
                                                    "timeoutMs":  15000
                                                },
                                                {
                                                    "atributo":  "Own Text",
                                                    "acao":  "GET_ELEMENT_DETAIL",
                                                    "objeto":  "tarefaProcessoTarefa",
                                                    "variavelDestino":  "_Processo_Agora_Tarefa"
                                                },
                                                {
                                                    "grupo":  1,
                                                    "variavelDestino":  "_Processo_Agora_Tarefa_N",
                                                    "acao":  "REGEX_PARSE",
                                                    "padrao":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                    "variavelFonte":  "_Processo_Agora_Tarefa"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Monitora tarefaProcessoTarefa até que o CNJ aberto seja diferente de _Processo_Anterior_Tarefa_N.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  250,
                                                 "maxIteracoes":  40,
                                                 "timeoutMs":  15000
                                             },
                                 "nome":  "AguardarNovoProcesso - Aguardar Troca de Processo",
                                 "objetosUsados":  [
                                                       "tarefaProcessoTarefa",
                                                       "ampulhetaTarefa"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "AguardarNovoProcesso",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_dialogo_cfg",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "dialogoCfg"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Abre o diálogo Parametros (modo Silente/Sequencial/Loop, Tp0..Tp3, etiqueta de inclusão, marcas de controle, marcar lidos e verificar prazos).",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  0,
                                                 "maxIteracoes":  1,
                                                 "timeoutMs":  60000
                                             },
                                 "nome":  "DialogoCFG - Modal de Parâmetros da Automação",
                                 "objetosUsados":  [

                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "DialogoCFG",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_dialogo_start_tarefa",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "acao":  "POPULATE_TEXT",
                                                    "objeto":  "listagemPesquisaTxt",
                                                    "texto":  ""
                                                },
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "dialogoStartTarefa"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Limpa o campo listagemPesquisaTxt e solicita confirmação para iniciar o processamento da tarefa atual.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  200,
                                                 "maxIteracoes":  1,
                                                 "timeoutMs":  30000
                                             },
                                 "nome":  "DialogoStartTarefa - Confirmação de Início na Tarefa",
                                 "objetosUsados":  [
                                                       "listagemPesquisaTxt"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "DialogoStartTarefa",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_selecionar_lista_autos",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "objeto":  "listagemProcessoItem",
                                                    "acao":  "CLICK"
                                                },
                                                {
                                                    "acao":  "WAIT_NOT_ELEMENT",
                                                    "objeto":  "ampulhetaTarefa",
                                                    "timeoutMs":  15000
                                                },
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "GetInfo_Processo_Tarefa"
                                                },
                                                {
                                                    "entao":  [
                                                                  {
                                                                      "acao":  "POPULATE_TEXT",
                                                                      "objeto":  "listagemPesquisaTxt",
                                                                      "texto":  "${_Processo_Agora_Listagem_N}"
                                                                  },
                                                                  {
                                                                      "objeto":  "listagemPesquisaBnt",
                                                                      "acao":  "CLICK"
                                                                  },
                                                                  {
                                                                      "ms":  600,
                                                                      "acao":  "WAIT_MS"
                                                                  },
                                                                  {
                                                                      "objeto":  "listagemProcessoItem",
                                                                      "acao":  "CLICK"
                                                                  },
                                                                  {
                                                                      "acao":  "POPULATE_TEXT",
                                                                      "objeto":  "listagemPesquisaTxt",
                                                                      "texto":  ""
                                                                  },
                                                                  {
                                                                      "objeto":  "listagemPesquisaBnt",
                                                                      "acao":  "CLICK"
                                                                  }
                                                              ],
                                                    "acao":  "IF_CONDITION",
                                                    "condicao":  {
                                                                     "direita":  "${_Processo_Agora_Listagem_N}",
                                                                     "variavel":  "_Processo_Agora_Tarefa_N",
                                                                     "operador":  "diferente"
                                                                 }
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Clica em listagemProcessoItem; se houver divergência entre listagem e tarefa, pesquisa pelo CNJ em listagemPesquisaTxt + listagemPesquisaBnt para sincronizar.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  350,
                                                 "maxIteracoes":  4,
                                                 "timeoutMs":  20000
                                             },
                                 "nome":  "Selecionar_ListaAutos - Selecionar #º Processo e Lista Timeline",
                                 "objetosUsados":  [
                                                       "listagemProcessoItem",
                                                       "listagemPesquisaTxt",
                                                       "listagemPesquisaBnt",
                                                       "listagemLerAutosBnt",
                                                       "tarefaProcessoTarefa"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "Selecionar_ListaAutos",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_autos_docs_abrir",
                                 "ativo":  false,
                                 "subtelaId":  "autos_digitais",
                                 "passos":  [
                                                {
                                                    "atributo":  "Own Text",
                                                    "acao":  "GET_ELEMENT_DETAIL",
                                                    "objeto":  "autosNProc",
                                                    "variavelDestino":  "_Processo_Agora_Autos"
                                                },
                                                {
                                                    "grupo":  1,
                                                    "variavelDestino":  "_Processo_Agora_Autos_N",
                                                    "acao":  "REGEX_PARSE",
                                                    "padrao":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                    "variavelFonte":  "_Processo_Agora_Autos"
                                                },
                                                {
                                                    "entao":  [
                                                                  {
                                                                      "objeto":  "autosMarcarLidos",
                                                                      "acao":  "CLICK"
                                                                  },
                                                                  {
                                                                      "ms":  500,
                                                                      "acao":  "WAIT_MS"
                                                                  }
                                                              ],
                                                    "acao":  "IF_CONDITION",
                                                    "condicao":  {
                                                                     "objeto":  "autosMarcarLidos",
                                                                     "operador":  "existeElemento"
                                                                 }
                                                },
                                                {
                                                    "acao":  "POPULATE_TEXT",
                                                    "objeto":  "autosPesquisa",
                                                    "texto":  "${_Processo_Agora_Autos_N}"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Confirma autosNProc nos Autos Digitais, clica em autosMarcarLidos, verifica prazos e pesquisa na timeline (autosPesquisa / autosDocTimeLine) as peças de v_CFGAutosLista.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  350,
                                                 "maxIteracoes":  10,
                                                 "timeoutMs":  20000
                                             },
                                 "nome":  "AutosDocs_Abrir - Abrir Autos, Validar CNJ e Filtrar Peças",
                                 "objetosUsados":  [
                                                       "listagemLerAutosBnt",
                                                       "autosNProc",
                                                       "autosMarcarLidos",
                                                       "autosPesquisa",
                                                       "autosDocTimeLine"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "AutosDocs_Abrir",
                                 "urlsAlvo":  [
                                                  "/pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_autos_docs_fechar",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "modoMatch":  "diferente",
                                                    "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                    "acao":  "TAB_ACTION_MATCH",
                                                    "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                    "objetoVerificar":  "autosNProc",
                                                    "delayAposAcaoMs":  750,
                                                    "padraoUrl":  "listAutosDigitais.seam",
                                                    "acaoNaAba":  "clicar_e_fechar",
                                                    "objetoAcao":  "autosMarcarLidos"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Localiza a guia de Autos anterior (autosNProc != processo atual), clica em autosMarcarLidos se habilitado e fecha a guia.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  750,
                                                 "maxIteracoes":  5,
                                                 "timeoutMs":  10000
                                             },
                                 "nome":  "AutosDocs_Fechar - Marcar Lidos e Fechar Guia de Autos",
                                 "objetosUsados":  [
                                                       "autosNProc",
                                                       "autosMarcarLidos"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "AutosDocs_Fechar",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_autos_docs_fechar_todos",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "comando":  "AUTOMATE_FECHAR_TODAS_ABAS_AUTOS",
                                                    "acao":  "DISPATCH_ACTION",
                                                    "payload":  {

                                                                }
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Fecha todas as guias abertas de listAutosDigitais.seam ao encerrar ou reiniciar o lote.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  100,
                                                 "maxIteracoes":  20,
                                                 "timeoutMs":  8000
                                             },
                                 "nome":  "AutosDocs_FecharTodos - Fechar Todas as Guias de Autos",
                                 "objetosUsados":  [

                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "AutosDocs_FecharTodos",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_prazos_fases",
                                 "ativo":  false,
                                 "subtelaId":  "autos_digitais",
                                 "passos":  [
                                                {
                                                    "substatus":  "Verificando Prazos...",
                                                    "acao":  "SET_STATUS",
                                                    "detalhe":  "Inspecionando fases e expedientes na timeline dos Autos"
                                                },
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "prazosFases"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Verifica expedientes/prazos em aberto e fases processuais relevantes em autosFaseTimeLine e autosDocJuntado.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  250,
                                                 "maxIteracoes":  10,
                                                 "timeoutMs":  12000
                                             },
                                 "nome":  "PrazosFases - Inspecionar Prazos e Fases na Timeline",
                                 "objetosUsados":  [
                                                       "autosFaseTimeLine",
                                                       "autosDocJuntado",
                                                       "autosPesquisa"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "PrazosFases",
                                 "urlsAlvo":  [
                                                  "/pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_etiqueta_tarefas",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "substatus":  "Etiquetas...",
                                                    "acao":  "SET_STATUS",
                                                    "detalhe":  "Aplicando regras de etiquetas na tarefa"
                                                },
                                                {
                                                    "objeto":  "etiquetaBnt",
                                                    "acao":  "CLICK"
                                                },
                                                {
                                                    "passos":  [
                                                                   {
                                                                       "objeto":  "etiquetaAtuais",
                                                                       "acao":  "CLICK"
                                                                   },
                                                                   {
                                                                       "ms":  300,
                                                                       "acao":  "WAIT_MS"
                                                                   }
                                                               ],
                                                    "maxIteracoes":  25,
                                                    "acao":  "LOOP_WHILE",
                                                    "condicao":  {
                                                                     "objeto":  "etiquetaAtuais",
                                                                     "operador":  "existeElemento"
                                                                 }
                                                },
                                                {
                                                    "entao":  [
                                                                  {
                                                                      "acao":  "POPULATE_TEXT",
                                                                      "objeto":  "etiquetaPesquisaTxt",
                                                                      "texto":  "${v_EtiquetaSaida}"
                                                                  },
                                                                  {
                                                                      "objeto":  "etiquetaPesquisaIncluir",
                                                                      "acao":  "CLICK"
                                                                  }
                                                              ],
                                                    "acao":  "IF_CONDITION",
                                                    "condicao":  {
                                                                     "variavel":  "v_EtiquetaSaida",
                                                                     "operador":  "truthy"
                                                                 }
                                                },
                                                {
                                                    "objeto":  "etiquetaBnt",
                                                    "acao":  "CLICK"
                                                },
                                                {
                                                    "acao":  "WAIT_NOT_ELEMENT",
                                                    "objeto":  "ampulhetaNotificacaoEtqt",
                                                    "timeoutMs":  10000
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Abre etiquetaBnt, remove etiquetas não protegidas por c_EtiquetaManterPadrao em etiquetaAtuais, inclui v_EtiquetaSaida e aguarda ampulhetaNotificacaoEtqt sumir.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  300,
                                                 "maxIteracoes":  25,
                                                 "timeoutMs":  20000
                                             },
                                 "nome":  "Etiqueta_Tarefas - Excluir Tp0..Tp3 e Incluir Etiqueta",
                                 "objetosUsados":  [
                                                       "etiquetaBnt",
                                                       "etiquetaAtuais",
                                                       "etiquetaIncluir",
                                                       "etiquetaPesquisaTxt",
                                                       "etiquetaPesquisaIncluir",
                                                       "ampulhetaNotificacaoEtqt"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "Etiqueta_Tarefas",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_tarefa_mod_auto",
                                 "ativo":  false,
                                 "subtelaId":  "frame_tarefa_processo",
                                 "passos":  [
                                                {
                                                    "entao":  [
                                                                  {
                                                                      "substatus":  "Data Trânsito...",
                                                                      "acao":  "SET_STATUS",
                                                                      "detalhe":  "Extraindo e preenchendo data de trânsito em julgado"
                                                                  },
                                                                  {
                                                                      "atributo":  "Own Text",
                                                                      "acao":  "GET_ELEMENT_DETAIL",
                                                                      "objeto":  "tarefaTxtDtTransito",
                                                                      "variavelDestino":  "t_DtTransito"
                                                                  },
                                                                  {
                                                                      "grupo":  1,
                                                                      "variavelDestino":  "t_DtTransitoLimpa",
                                                                      "acao":  "REGEX_PARSE",
                                                                      "padrao":  "(\\d{2}/\\d{2}/\\d{4})",
                                                                      "variavelFonte":  "t_DtTransito"
                                                                  },
                                                                  {
                                                                      "acao":  "POPULATE_TEXT",
                                                                      "objeto":  "tarefaInDtTransito",
                                                                      "texto":  "${t_DtTransitoLimpa}"
                                                                  }
                                                              ],
                                                    "acao":  "IF_CONDITION",
                                                    "condicao":  {
                                                                     "objeto":  "tarefaInDtTransito",
                                                                     "operador":  "existeElemento"
                                                                 }
                                                },
                                                {
                                                    "entao":  [
                                                                  {
                                                                      "objeto":  "jefTopicoImplantarAgora",
                                                                      "acao":  "CLICK_IF_UNCHECKED"
                                                                  },
                                                                  {
                                                                      "ms":  350,
                                                                      "acao":  "WAIT_MS"
                                                                  },
                                                                  {
                                                                      "objeto":  "jefTopicoAdicionar",
                                                                      "acao":  "CLICK"
                                                                  }
                                                              ],
                                                    "acao":  "IF_CONDITION",
                                                    "condicao":  {
                                                                     "objeto":  "jefTopicoCxIntimacao",
                                                                     "operador":  "naoExisteElemento"
                                                                 }
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Executa automações específicas dentro do frame da tarefa: preenchimento da data de trânsito em julgado (tarefaTxtDtTransito -\u003e tarefaInDtTransito) e ativação do Tópico-Síntese JEF.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  350,
                                                 "maxIteracoes":  5,
                                                 "timeoutMs":  15000
                                             },
                                 "nome":  "TarefaModAuto - Trânsito em Julgado e Tópico-Síntese JEF",
                                 "objetosUsados":  [
                                                       "tarefaTxtDtTransito",
                                                       "tarefaInDtTransito",
                                                       "tarefaAlertInfoTxt",
                                                       "jefTopicoImplantarAgora",
                                                       "jefTopicoAdicionar",
                                                       "jefTopicoCxIntimacao"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "TarefaModAuto",
                                 "urlsAlvo":  [
                                                  "/pje/Processo/movimentar.seam*",
                                                  "/pje/Processo/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_dialogo_acao_historico",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "dialogoAcaoHistorico"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Apresenta resumo das últimas fases/eventos do processo quando a regra da tarefa possui Historico = true.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  0,
                                                 "maxIteracoes":  1,
                                                 "timeoutMs":  30000
                                             },
                                 "nome":  "DialogoAção_Histórico - Exibir Histórico antes de Movimentar",
                                 "objetosUsados":  [

                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "DialogoAção_Histórico",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_dialogo_acao",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "modoMatch":  "igual",
                                                    "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                    "acao":  "TAB_ACTION_MATCH",
                                                    "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                    "objetoVerificar":  "autosNProc",
                                                    "textoPreencher":  "${_Processo_Agora_Tarefa_N}",
                                                    "padraoUrl":  "listAutosDigitais.seam",
                                                    "acaoNaAba":  "preencher",
                                                    "objetoAcao":  "autosPesquisa"
                                                },
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "dialogoAcao"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Preenche autosPesquisa com o CNJ como sinalizador de pronto e abre o seletor de movimento com a sugestão padrão da matriz de 35 regras.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  100,
                                                 "maxIteracoes":  1,
                                                 "timeoutMs":  60000
                                             },
                                 "nome":  "DialogoAção - Escolher Movimento de Saída",
                                 "objetosUsados":  [
                                                       "autosPesquisa"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "DialogoAção",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_encaminhar_bnt",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "objeto":  "tarefaEncaminharBnt",
                                                    "acao":  "CLICK"
                                                },
                                                {
                                                    "acao":  "WAIT_ELEMENT",
                                                    "objeto":  "tarefaEncaminharMenu",
                                                    "timeoutMs":  10000
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Clica no botão tarefaEncaminharBnt (Encaminhar para...) no cabeçalho da tarefa e aguarda a abertura da lista de transições.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  300,
                                                 "maxIteracoes":  3,
                                                 "timeoutMs":  10000
                                             },
                                 "nome":  "EncaminharBnt - Abrir Menu Encaminhar para...",
                                 "objetosUsados":  [
                                                       "tarefaEncaminharBnt",
                                                       "tarefaEncaminharMenu"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "EncaminharBnt",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_movimentar_menu_encaminhar",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "substatus":  "Movimentando...",
                                                    "acao":  "SET_STATUS",
                                                    "detalhe":  "Encaminhando processo para ${v_Movimento_Selecionado}"
                                                },
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "EncaminharBnt"
                                                },
                                                {
                                                    "objeto":  "tarefaEncaminharMenu",
                                                    "acao":  "CLICK"
                                                },
                                                {
                                                    "acao":  "WAIT_NOT_ELEMENT",
                                                    "objeto":  "ampulhetaTarefa",
                                                    "timeoutMs":  15000
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Aciona EncaminharBnt e clica na opção correspondente a v_MovimentoX dentro de tarefaEncaminharMenu (suporta encadeamento por ;).",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  400,
                                                 "maxIteracoes":  5,
                                                 "timeoutMs":  15000
                                             },
                                 "nome":  "Movimentar_MenuEncaminhar - Clicar na Transição Escolhida",
                                 "objetosUsados":  [
                                                       "tarefaEncaminharBnt",
                                                       "tarefaEncaminharMenu",
                                                       "ampulhetaTarefa"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "Movimentar_MenuEncaminhar",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_movimentar_chk",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "acao":  "WAIT_NOT_ELEMENT",
                                                    "objeto":  "ampulhetaListagem",
                                                    "timeoutMs":  15000
                                                },
                                                {
                                                    "acao":  "WAIT_NOT_ELEMENT",
                                                    "objeto":  "ampulhetaTarefa",
                                                    "timeoutMs":  15000
                                                },
                                                {
                                                    "acao":  "POPULATE_TEXT",
                                                    "objeto":  "listagemPesquisaTxt",
                                                    "texto":  ""
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Verifica se o processo encaminhado saiu efetivamente da tarefa atual e limpa o campo listagemPesquisaTxt.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  350,
                                                 "maxIteracoes":  5,
                                                 "timeoutMs":  15000
                                             },
                                 "nome":  "Movimentar_Chk - Confirmar Saída do Processo após Encaminhar",
                                 "objetosUsados":  [
                                                       "ampulhetaListagem",
                                                       "ampulhetaTarefa",
                                                       "tarefaProcessoTarefa",
                                                       "listagemPesquisaTxt"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "Movimentar_Chk",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_listagem_chk",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "atributo":  "Own Text",
                                                    "acao":  "GET_ELEMENT_DETAIL",
                                                    "objeto":  "listagemPaginador",
                                                    "variavelDestino":  "t_PaginadorTxt"
                                                },
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "listagemChk"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Avança contador sequencial ou página da listagem (listagemPaginador) até concluir a quantidade configurada.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  200,
                                                 "maxIteracoes":  5,
                                                 "timeoutMs":  10000
                                             },
                                 "nome":  "Listagem_Chk - Atualizar Saldo e Paginação da Listagem",
                                 "objetosUsados":  [
                                                       "listagemPaginador",
                                                       "listagemProcessoItem"
                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "Listagem_Chk",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             },
                             {
                                 "status":  "importado_pad",
                                 "id":  "pad_dialogo_loop",
                                 "ativo":  false,
                                 "subtelaId":  "painel_tarefas",
                                 "passos":  [
                                                {
                                                    "acao":  "CALL_SUBFLOW",
                                                    "subfluxo":  "dialogoLoop"
                                                }
                                            ],
                                 "categoria":  "subfluxo",
                                 "descricao":  "Ao finalizar o lote sequencial, consulta se o usuário deseja continuar mais um lote ou encerrar.",
                                 "origem":  "interno",
                                 "limites":  {
                                                 "delayMs":  0,
                                                 "maxIteracoes":  1,
                                                 "timeoutMs":  60000
                                             },
                                 "nome":  "DialogoLoop - Controle de Repetição de Lote",
                                 "objetosUsados":  [

                                                   ],
                                 "contextoId":  "pje_trf1_1g",
                                 "nomePad":  "DialogoLoop",
                                 "urlsAlvo":  [
                                                  "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                  "/pje/ng2/*",
                                                  "https://frontend.prd.cnj.cloud/*"
                                              ],
                                 "gatilho":  "manual",
                                 "execucaoParalela":  false
                             }
                         ],
    "fluxosDeclarativos":  {
                               "Main":  {
                                            "id":  "Main",
                                            "descricao":  "Ciclo principal de automação de tarefas e autos do PJe",
                                            "passos":  [
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "GetInfo_Tarefa_Listagem"
                                                           },
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "DialogoCFG"
                                                           },
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "Selecionar_ListaAutos"
                                                           },
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "AutosDocs_Abrir"
                                                           },
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "AutosDocs_Fechar"
                                                           },
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "PrazosFases"
                                                           },
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "Etiqueta_Tarefas"
                                                           },
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "TarefaModAuto"
                                                           },
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "DialogoAcao"
                                                           },
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "Movimentar_Chk"
                                                           },
                                                           {
                                                               "acao":  "CALL_SUBFLOW",
                                                               "subfluxo":  "Listagem_Chk"
                                                           }
                                                       ]
                                        }
                           },
    "contextos":  [
                      {
                          "id":  "pje_trf1_1g",
                          "canal":  "beta",
                          "origem":  "interno",
                          "ativarAutomaticamentePorDominio":  true,
                          "habilitado":  true,
                          "dominiosAutoAtivacao":  [
                                                       "https://pje1g.trf1.jus.br/*",
                                                       "https://pje1gbeta.trf1.jus.br/*",
                                                       "https://frontend.prd.cnj.cloud/*"
                                                   ],
                          "descricao":  "Contexto fechado POO do Processo Judicial Eletrônico (TRF1 1º Grau e 1º Grau Beta). Encapsula estado próprio (zero variáveis globais), 3 subtelas por rota, 26 objetos de interface, 7 comandos declarativos e 35 regras de movimentação.",
                          "estadoInicial":  {
                                                "configuracao":  {
                                                                     "escolherMovimentoJanelaPrincipal":  true,
                                                                     "marcarDocumentosLidos":  true,
                                                                     "verificarPrazos":  true,
                                                                     "etiquetasExcluir":  {
                                                                                              "tp2":  "",
                                                                                              "tp1":  "",
                                                                                              "tp3":  "",
                                                                                              "tp0":  ""
                                                                                          },
                                                                     "etiquetaIncluir":  "",
                                                                     "modoSelecao":  "Silente",
                                                                     "visualizarAutos":  true,
                                                                     "marcasControle":  "PJE+R, D E S P A C H O, S E N T E N Ç A, D E C I S Ã O, Prioridade, Sigilo"
                                                                 },
                                                "sessao":  {
                                                               "topicoSinteseAtivado":  false,
                                                               "autosConfirmado":  false,
                                                               "processoAnterior":  "",
                                                               "tarefaAtual":  "",
                                                               "processoAtual":  "",
                                                               "contadorSequencial":  0
                                                           }
                                            },
                          "repositorioObjetos":  {
                                                     "autosPesquisa":  {
                                                                           "nomeOriginalPad":  "Janela Autos PJE :: AP? Pesquisa",
                                                                           "tela":  "janelaAutosPje",
                                                                           "tipoObjeto":  "input",
                                                                           "frames":  [

                                                                                      ],
                                                                           "seletores":  [
                                                                                             {
                                                                                                 "tipo":  "css",
                                                                                                 "expressao":  "input[id=\u0027divTimeLine:txtPesquisa\u0027]"
                                                                                             },
                                                                                             {
                                                                                                 "tipo":  "xpath",
                                                                                                 "expressao":  "//input[@id=\u0027divTimeLine:txtPesquisa\u0027 or @name=\u0027divTimeLine:txtPesquisa\u0027]"
                                                                                             }
                                                                                         ],
                                                                           "contextoId":  "pje_trf1_1g",
                                                                           "subtelaId":  "autos_digitais"
                                                                       },
                                                     "autosNProc":  {
                                                                        "nomeOriginalPad":  "Janela Autos PJE :: A? NProc_Autos",
                                                                        "tela":  "janelaAutosPje",
                                                                        "tipoObjeto":  "anchor",
                                                                        "frames":  [

                                                                                   ],
                                                                        "seletores":  [
                                                                                          {
                                                                                              "tipo":  "css",
                                                                                              "expressao":  "#pageBody form#navbar ul li a.titulo-topo.dropdown-toggle.titulo-topo-desktop"
                                                                                          },
                                                                                          {
                                                                                              "tipo":  "css",
                                                                                              "expressao":  "a.titulo-topo"
                                                                                          },
                                                                                          {
                                                                                              "tipo":  "xpath",
                                                                                              "expressao":  "//form[@id=\u0027navbar\u0027]//a[contains(@class, \u0027titulo-topo\u0027)]"
                                                                                          }
                                                                                      ],
                                                                        "contextoId":  "pje_trf1_1g",
                                                                        "subtelaId":  "autos_digitais"
                                                                    },
                                                     "autosMarcarLidos":  {
                                                                              "nomeOriginalPad":  "Janela Autos PJE :: AB \u0027MarcarLidos\u0027",
                                                                              "tela":  "janelaAutosPje",
                                                                              "tipoObjeto":  "button",
                                                                              "frames":  [

                                                                                         ],
                                                                              "seletores":  [
                                                                                                {
                                                                                                    "tipo":  "css",
                                                                                                    "expressao":  ".panel-doc-nao-lido input[value=\u0027Marcar todos como lidos\u0027]"
                                                                                                },
                                                                                                {
                                                                                                    "tipo":  "xpath",
                                                                                                    "expressao":  "//div[contains(@class,\u0027panel-doc-nao-lido\u0027)]//input[@value=\u0027Marcar todos como lidos\u0027 or contains(@value,\u0027Marcar todos\u0027)]"
                                                                                                }
                                                                                            ],
                                                                              "contextoId":  "pje_trf1_1g",
                                                                              "subtelaId":  "autos_digitais"
                                                                          },
                                                     "autosDocTimeLine":  {
                                                                              "nomeOriginalPad":  "Janela Autos PJE :: AP? DocTimeLine",
                                                                              "tela":  "janelaAutosPje",
                                                                              "tipoObjeto":  "span",
                                                                              "frames":  [

                                                                                         ],
                                                                              "seletores":  [
                                                                                                {
                                                                                                    "tipo":  "css",
                                                                                                    "expressao":  "form#divTimeLine [id=\u0027divTimeLine:divEventosTimeLine\u0027] [id=\u0027divTimeLine:eventosTimeLineElement\u0027] a span",
                                                                                                    "filtroTextoRegex":  "${v_TimeLineX}"
                                                                                                },
                                                                                                {
                                                                                                    "tipo":  "xpath",
                                                                                                    "expressao":  "//div[@id=\u0027divTimeLine:eventosTimeLineElement\u0027]//a//span",
                                                                                                    "filtroTextoRegex":  "${v_TimeLineX}"
                                                                                                }
                                                                                            ],
                                                                              "contextoId":  "pje_trf1_1g",
                                                                              "subtelaId":  "autos_digitais"
                                                                          },
                                                     "autosDocJuntado":  {
                                                                             "nomeOriginalPad":  "Janela Autos PJE :: AP? DocJuntado",
                                                                             "tela":  "janelaAutosPje",
                                                                             "tipoObjeto":  "div",
                                                                             "frames":  [

                                                                                        ],
                                                                             "seletores":  [
                                                                                               {
                                                                                                   "tipo":  "css",
                                                                                                   "expressao":  "form#detalheDocumento [id=\u0027detalheDocumento:tituloDocumento\u0027] div[id^=\u0027detalheDocumento:\u0027] div",
                                                                                                   "filtroTextoRegex":  "${v_TimeLineX}"
                                                                                               },
                                                                                               {
                                                                                                   "tipo":  "xpath",
                                                                                                   "expressao":  "//div[@id=\u0027detalheDocumento:tituloDocumento\u0027]//div[starts-with(@id,\u0027detalheDocumento:\u0027)]//div",
                                                                                                   "filtroTextoRegex":  "${v_TimeLineX}"
                                                                                               }
                                                                                           ],
                                                                             "contextoId":  "pje_trf1_1g",
                                                                             "subtelaId":  "autos_digitais"
                                                                         },
                                                     "autosFaseTimeLine":  {
                                                                               "nomeOriginalPad":  "Janela Autos PJE :: AP? FaseTimeLine",
                                                                               "tela":  "janelaAutosPje",
                                                                               "tipoObjeto":  "span",
                                                                               "frames":  [

                                                                                          ],
                                                                               "seletores":  [
                                                                                                 {
                                                                                                     "tipo":  "css",
                                                                                                     "expressao":  "form#divTimeLine [id=\u0027divTimeLine:divEventosTimeLine\u0027] [id=\u0027divTimeLine:eventosTimeLineElement\u0027] span.text-upper.texto-movimento",
                                                                                                     "filtroTextoRegex":  "${v_TimeLineX}"
                                                                                                 },
                                                                                                 {
                                                                                                     "tipo":  "xpath",
                                                                                                     "expressao":  "//div[@id=\u0027divTimeLine:eventosTimeLineElement\u0027]//span[contains(@class,\u0027texto-movimento\u0027)]",
                                                                                                     "filtroTextoRegex":  "${v_TimeLineX}"
                                                                                                 }
                                                                                             ],
                                                                               "contextoId":  "pje_trf1_1g",
                                                                               "subtelaId":  "autos_digitais"
                                                                           },
                                                     "listagemPesquisaTxt":  {
                                                                                 "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem PesquisaTxt",
                                                                                 "tela":  "janelaTarefasPje",
                                                                                 "tipoObjeto":  "input",
                                                                                 "frames":  [
                                                                                                "iframe#ngFrame"
                                                                                            ],
                                                                                 "seletores":  [
                                                                                                   {
                                                                                                       "tipo":  "css",
                                                                                                       "expressao":  "#divProcessosTarefa input#inputPesquisaTarefas"
                                                                                                   },
                                                                                                   {
                                                                                                       "tipo":  "xpath",
                                                                                                       "expressao":  "//div[@id=\u0027divProcessosTarefa\u0027]//input[@id=\u0027inputPesquisaTarefas\u0027]"
                                                                                                   }
                                                                                               ],
                                                                                 "contextoId":  "pje_trf1_1g",
                                                                                 "subtelaId":  "painel_tarefas"
                                                                             },
                                                     "listagemPesquisaBnt":  {
                                                                                 "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem PesquisaBnt",
                                                                                 "tela":  "janelaTarefasPje",
                                                                                 "tipoObjeto":  "button",
                                                                                 "frames":  [
                                                                                                "iframe#ngFrame"
                                                                                            ],
                                                                                 "seletores":  [
                                                                                                   {
                                                                                                       "tipo":  "css",
                                                                                                       "expressao":  "#divProcessosTarefa button[title=\u0027Pesquisar\u0027]"
                                                                                                   },
                                                                                                   {
                                                                                                       "tipo":  "xpath",
                                                                                                       "expressao":  "//div[@id=\u0027divProcessosTarefa\u0027]//button[@title=\u0027Pesquisar\u0027]"
                                                                                                   }
                                                                                               ],
                                                                                 "contextoId":  "pje_trf1_1g",
                                                                                 "subtelaId":  "painel_tarefas"
                                                                             },
                                                     "listagemTarefa":  {
                                                                            "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem Tarefa",
                                                                            "tela":  "janelaTarefasPje",
                                                                            "tipoObjeto":  "span",
                                                                            "frames":  [
                                                                                           "iframe#ngFrame"
                                                                                       ],
                                                                            "seletores":  [
                                                                                              {
                                                                                                  "tipo":  "css",
                                                                                                  "expressao":  "#divProcessosTarefa \u003e #divActions span[class*=\u0027tarefa\u0027]"
                                                                                              },
                                                                                              {
                                                                                                  "tipo":  "xpath",
                                                                                                  "expressao":  "//div[@id=\u0027divProcessosTarefa\u0027]/div[@id=\u0027divActions\u0027]//span[contains(@class,\u0027tarefa\u0027)]"
                                                                                              }
                                                                                          ],
                                                                            "contextoId":  "pje_trf1_1g",
                                                                            "subtelaId":  "painel_tarefas"
                                                                        },
                                                     "listagemPaginador":  {
                                                                               "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem Paginador",
                                                                               "tela":  "janelaTarefasPje",
                                                                               "tipoObjeto":  "label",
                                                                               "frames":  [
                                                                                              "iframe#ngFrame"
                                                                                          ],
                                                                               "seletores":  [
                                                                                                 {
                                                                                                     "tipo":  "css",
                                                                                                     "expressao":  "#agrupador-etiqueta-aberta p-datalist p-paginator p-dropdown label",
                                                                                                     "filtroTextoNaoVazio":  true
                                                                                                 },
                                                                                                 {
                                                                                                     "tipo":  "css",
                                                                                                     "expressao":  "#processosTarefa p-datalist p-paginator p-dropdown label",
                                                                                                     "filtroTextoNaoVazio":  true
                                                                                                 },
                                                                                                 {
                                                                                                     "tipo":  "xpath",
                                                                                                     "expressao":  "//*[@id=\u0027agrupador-etiqueta-aberta\u0027 or @id=\u0027processosTarefa\u0027]//p-paginator//p-dropdown//label[normalize-space(text())!=\u0027\u0027]"
                                                                                                 }
                                                                                             ],
                                                                               "contextoId":  "pje_trf1_1g",
                                                                               "subtelaId":  "painel_tarefas"
                                                                           },
                                                     "listagemProcessoItem":  {
                                                                                  "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem Processo#º",
                                                                                  "tela":  "janelaTarefasPje",
                                                                                  "tipoObjeto":  "span",
                                                                                  "frames":  [
                                                                                                 "iframe#ngFrame"
                                                                                             ],
                                                                                  "seletores":  [
                                                                                                    {
                                                                                                        "tipo":  "pad_custom",
                                                                                                        "expressao":  "#agrupador-etiqueta-aberta a.selecionarProcesso:eq(${v_ContadorProcSequencialX}) span:eq(1)"
                                                                                                    },
                                                                                                    {
                                                                                                        "tipo":  "pad_custom",
                                                                                                        "expressao":  "processos-tarefa #processosTarefa a.selecionarProcesso:eq(${v_ContadorProcSequencialX}) span:eq(1)"
                                                                                                    },
                                                                                                    {
                                                                                                        "tipo":  "pad_custom",
                                                                                                        "expressao":  "#agrupador-etiqueta-aberta a.selecionarProcesso:eq(${v_ContadorProcSequencialX})"
                                                                                                    },
                                                                                                    {
                                                                                                        "tipo":  "pad_custom",
                                                                                                        "expressao":  "#processosTarefa a.selecionarProcesso:eq(${v_ContadorProcSequencialX})"
                                                                                                    }
                                                                                                ],
                                                                                  "contextoId":  "pje_trf1_1g",
                                                                                  "subtelaId":  "painel_tarefas"
                                                                              },
                                                     "listagemLerAutosBnt":  {
                                                                                 "nomeOriginalPad":  "Janela Tarefas PJE :: Listagem LerAutosBnt#º",
                                                                                 "tela":  "janelaTarefasPje",
                                                                                 "tipoObjeto":  "button",
                                                                                 "frames":  [
                                                                                                "iframe#ngFrame"
                                                                                            ],
                                                                                 "seletores":  [
                                                                                                   {
                                                                                                       "tipo":  "pad_custom",
                                                                                                       "expressao":  "#processosTarefa \u003e p-datalist \u003e div \u003e div \u003e ul \u003e li \u003e processo-datalist-card \u003e div:eq(${v_ContadorProcSequencialX}) pje-link-autos-digitais \u003e button"
                                                                                                   },
                                                                                                   {
                                                                                                       "tipo":  "pad_custom",
                                                                                                       "expressao":  "#agrupador-etiqueta-aberta \u003e p-datalist \u003e div \u003e div \u003e ul \u003e li \u003e processo-datalist-card \u003e div:eq(${v_ContadorProcSequencialX}) pje-link-autos-digitais \u003e button"
                                                                                                   },
                                                                                                   {
                                                                                                       "tipo":  "pad_custom",
                                                                                                       "expressao":  "#processosTarefa pje-link-autos-digitais button:eq(${v_ContadorProcSequencialX})"
                                                                                                   },
                                                                                                   {
                                                                                                       "tipo":  "pad_custom",
                                                                                                       "expressao":  "#agrupador-etiqueta-aberta pje-link-autos-digitais button:eq(${v_ContadorProcSequencialX})"
                                                                                                   }
                                                                                               ],
                                                                                 "contextoId":  "pje_trf1_1g",
                                                                                 "subtelaId":  "painel_tarefas"
                                                                             },
                                                     "ampulhetaListagem":  {
                                                                               "nomeOriginalPad":  "Janela Tarefas PJE :: Ampuleta Listagem",
                                                                               "tela":  "janelaTarefasPje",
                                                                               "tipoObjeto":  "spinner",
                                                                               "frames":  [
                                                                                              "iframe#ngFrame"
                                                                                          ],
                                                                               "seletores":  [
                                                                                                 {
                                                                                                     "tipo":  "css",
                                                                                                     "expressao":  "#divProcessosTarefa \u003e spinner \u003e div \u003e mat-progress-spinner \u003e svg \u003e circle"
                                                                                                 },
                                                                                                 {
                                                                                                     "tipo":  "css",
                                                                                                     "expressao":  "#divProcessosTarefa spinner mat-progress-spinner circle"
                                                                                                 }
                                                                                             ],
                                                                               "contextoId":  "pje_trf1_1g",
                                                                               "subtelaId":  "painel_tarefas"
                                                                           },
                                                     "ampulhetaTarefa":  {
                                                                             "nomeOriginalPad":  "Janela Tarefas PJE :: Ampuleta Tarefa",
                                                                             "tela":  "janelaTarefasPje",
                                                                             "tipoObjeto":  "spinner",
                                                                             "frames":  [
                                                                                            "iframe#ngFrame"
                                                                                        ],
                                                                             "seletores":  [
                                                                                               {
                                                                                                   "tipo":  "css",
                                                                                                   "expressao":  "#conteudoTarefa \u003e spinner \u003e div \u003e mat-progress-spinner \u003e svg \u003e circle"
                                                                                               },
                                                                                               {
                                                                                                   "tipo":  "css",
                                                                                                   "expressao":  "#conteudoTarefa spinner mat-progress-spinner circle"
                                                                                               }
                                                                                           ],
                                                                             "contextoId":  "pje_trf1_1g",
                                                                             "subtelaId":  "painel_tarefas"
                                                                         },
                                                     "ampulhetaNotificacaoEtqt":  {
                                                                                      "nomeOriginalPad":  "Janela Tarefas PJE :: Ampuleta NotificaçãoEtqt",
                                                                                      "tela":  "janelaTarefasPje",
                                                                                      "tipoObjeto":  "spinner",
                                                                                      "frames":  [
                                                                                                     "iframe#ngFrame"
                                                                                                 ],
                                                                                      "seletores":  [
                                                                                                        {
                                                                                                            "tipo":  "css",
                                                                                                            "expressao":  "app-root \u003e simple-notifications \u003e div \u003e simple-notification \u003e div"
                                                                                                        }
                                                                                                    ],
                                                                                      "contextoId":  "pje_trf1_1g",
                                                                                      "subtelaId":  "painel_tarefas"
                                                                                  },
                                                     "etiquetaBnt":  {
                                                                         "nomeOriginalPad":  "Janela Tarefas PJE :: Etiqueta Bnt",
                                                                         "tela":  "janelaTarefasPje",
                                                                         "tipoObjeto":  "button",
                                                                         "frames":  [
                                                                                        "iframe#ngFrame"
                                                                                    ],
                                                                         "seletores":  [
                                                                                           {
                                                                                               "tipo":  "css",
                                                                                               "expressao":  "#frameTarefas button#btn-gerenciar-etiquetas"
                                                                                           },
                                                                                           {
                                                                                               "tipo":  "xpath",
                                                                                               "expressao":  "//div[@id=\u0027frameTarefas\u0027]//button[@id=\u0027btn-gerenciar-etiquetas\u0027]"
                                                                                           }
                                                                                       ],
                                                                         "contextoId":  "pje_trf1_1g",
                                                                         "subtelaId":  "painel_tarefas"
                                                                     },
                                                     "etiquetaAtuais":  {
                                                                            "nomeOriginalPad":  "Janela Tarefas PJE :: Etiqueta Atuais",
                                                                            "tela":  "janelaTarefasPje",
                                                                            "tipoObjeto":  "button",
                                                                            "frames":  [
                                                                                           "iframe#ngFrame"
                                                                                       ],
                                                                            "seletores":  [
                                                                                              {
                                                                                                  "tipo":  "css",
                                                                                                  "expressao":  "#frameTarefas span[title*=\u0027Excluir etiqueta\u0027]",
                                                                                                  "filtroAtributo":  {
                                                                                                                         "atributo":  "title",
                                                                                                                         "operacao":  "RegexMatch",
                                                                                                                         "valor":  "Excluir etiqueta .*${v_EtiquetaX}"
                                                                                                                     },
                                                                                                  "subSeletorFilho":  "i"
                                                                                              }
                                                                                          ],
                                                                            "contextoId":  "pje_trf1_1g",
                                                                            "subtelaId":  "painel_tarefas"
                                                                        },
                                                     "etiquetaIncluir":  {
                                                                             "nomeOriginalPad":  "Janela Tarefas PJE :: Etiqueta Incluir",
                                                                             "tela":  "janelaTarefasPje",
                                                                             "tipoObjeto":  "span",
                                                                             "frames":  [
                                                                                            "iframe#ngFrame"
                                                                                        ],
                                                                             "seletores":  [
                                                                                               {
                                                                                                   "tipo":  "css",
                                                                                                   "expressao":  "#frameTarefas table#pje-mais-r-tabelaEtiquetasMaisUsadas td[title^=\u0027Adicionar Etiqueta:\u0027]",
                                                                                                   "filtroTextoContem":  "${v_EtiquetaX}"
                                                                                               }
                                                                                           ],
                                                                             "contextoId":  "pje_trf1_1g",
                                                                             "subtelaId":  "painel_tarefas"
                                                                         },
                                                     "etiquetaPesquisaTxt":  {
                                                                                 "nomeOriginalPad":  "Janela Tarefas PJE :: Etiqueta PesquisaTxt",
                                                                                 "tela":  "janelaTarefasPje",
                                                                                 "tipoObjeto":  "input",
                                                                                 "frames":  [
                                                                                                "iframe#ngFrame"
                                                                                            ],
                                                                                 "seletores":  [
                                                                                                   {
                                                                                                       "tipo":  "css",
                                                                                                       "expressao":  "input#pje-mais-r-pesquisaEtiquetas"
                                                                                                   },
                                                                                                   {
                                                                                                       "tipo":  "xpath",
                                                                                                       "expressao":  "//input[@id=\u0027pje-mais-r-pesquisaEtiquetas\u0027]"
                                                                                                   }
                                                                                               ],
                                                                                 "contextoId":  "pje_trf1_1g",
                                                                                 "subtelaId":  "painel_tarefas"
                                                                             },
                                                     "etiquetaPesquisaIncluir":  {
                                                                                     "nomeOriginalPad":  "Janela Tarefas PJE :: Etiqueta PesquisaIncluir",
                                                                                     "tela":  "janelaTarefasPje",
                                                                                     "tipoObjeto":  "td",
                                                                                     "frames":  [
                                                                                                    "iframe#ngFrame"
                                                                                                ],
                                                                                     "seletores":  [
                                                                                                       {
                                                                                                           "tipo":  "css",
                                                                                                           "expressao":  "#frameTarefas tr[title*=\u0027${v_EtiquetaSaida}\u0027] td",
                                                                                                           "filtroTextoContem":  "${v_EtiquetaSaida}"
                                                                                                       },
                                                                                                       {
                                                                                                           "tipo":  "css",
                                                                                                           "expressao":  "#frameTarefas tr[title*=\u0027${v_EtiquetaX}\u0027] td",
                                                                                                           "filtroTextoContem":  "${v_EtiquetaX}"
                                                                                                       }
                                                                                                   ],
                                                                                     "contextoId":  "pje_trf1_1g",
                                                                                     "subtelaId":  "painel_tarefas"
                                                                                 },
                                                     "tarefaProcessoTarefa":  {
                                                                                  "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa ProcessoTarefa",
                                                                                  "tela":  "janelaTarefasPje",
                                                                                  "tipoObjeto":  "anchor",
                                                                                  "frames":  [
                                                                                                 "iframe#ngFrame"
                                                                                             ],
                                                                                  "seletores":  [
                                                                                                    {
                                                                                                        "tipo":  "pad_custom",
                                                                                                        "expressao":  "#frameTarefas div \u003e a[class*=\u0027processo\u0027]:eq(0)"
                                                                                                    },
                                                                                                    {
                                                                                                        "tipo":  "css",
                                                                                                        "expressao":  "#frameTarefas a[class*=\u0027processo\u0027]"
                                                                                                    }
                                                                                                ],
                                                                                  "contextoId":  "pje_trf1_1g",
                                                                                  "subtelaId":  "painel_tarefas"
                                                                              },
                                                     "tarefaLerAutosBnt":  {
                                                                               "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa LerAutosBnt",
                                                                               "tela":  "janelaTarefasPje",
                                                                               "tipoObjeto":  "button",
                                                                               "frames":  [
                                                                                              "iframe#ngFrame"
                                                                                          ],
                                                                               "seletores":  [
                                                                                                 {
                                                                                                     "expressao":  "#frameTarefas pje-link-autos-digitais button",
                                                                                                     "tipo":  "css"
                                                                                                 },
                                                                                                 {
                                                                                                     "expressao":  "pje-cabecalho-tarefa button[title*=\"autos\" i]",
                                                                                                     "tipo":  "css"
                                                                                                 },
                                                                                                 {
                                                                                                     "expressao":  "pje-cabecalho-tarefa a[title*=\"autos\" i]",
                                                                                                     "tipo":  "css"
                                                                                                 },
                                                                                                 {
                                                                                                     "expressao":  "#frameTarefas button[title*=\"autos\" i]",
                                                                                                     "tipo":  "css"
                                                                                                 },
                                                                                                 {
                                                                                                     "expressao":  "#frameTarefas a[title*=\"autos\" i]",
                                                                                                     "tipo":  "css"
                                                                                                 },
                                                                                                 {
                                                                                                     "expressao":  "a[title=\"Abrir autos\"], button[title=\"Abrir autos\"]",
                                                                                                     "tipo":  "css"
                                                                                                 },
                                                                                                 {
                                                                                                     "expressao":  "//div[@id=\"frameTarefas\"]//button[contains(@title,\"autos\") or contains(@title,\"Autos\")]",
                                                                                                     "tipo":  "xpath"
                                                                                                 }
                                                                                             ],
                                                                               "contextoId":  "pje_trf1_1g",
                                                                               "subtelaId":  "painel_tarefas"
                                                                           },
                                                     "tarefaEncaminharBnt":  {
                                                                                 "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa EncaminharBnt",
                                                                                 "tela":  "janelaTarefasPje",
                                                                                 "tipoObjeto":  "button",
                                                                                 "frames":  [
                                                                                                "iframe#ngFrame"
                                                                                            ],
                                                                                 "seletores":  [
                                                                                                   {
                                                                                                       "tipo":  "css",
                                                                                                       "expressao":  "#frameTarefas button#btnTransicoesTarefa"
                                                                                                   },
                                                                                                   {
                                                                                                       "tipo":  "xpath",
                                                                                                       "expressao":  "//div[@id=\u0027frameTarefas\u0027]//button[@id=\u0027btnTransicoesTarefa\u0027]"
                                                                                                   }
                                                                                               ],
                                                                                 "contextoId":  "pje_trf1_1g",
                                                                                 "subtelaId":  "painel_tarefas"
                                                                             },
                                                     "tarefaEncaminharMenu":  {
                                                                                  "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa EncaminharMenu#",
                                                                                  "tela":  "janelaTarefasPje",
                                                                                  "tipoObjeto":  "anchor",
                                                                                  "frames":  [
                                                                                                 "iframe#ngFrame"
                                                                                             ],
                                                                                  "seletores":  [
                                                                                                    {
                                                                                                        "tipo":  "css",
                                                                                                        "expressao":  "#frameTarefas ul \u003e li \u003e a",
                                                                                                        "filtroTextoExato":  "${v_Movimento_SelecionadoX}"
                                                                                                    },
                                                                                                    {
                                                                                                        "tipo":  "css",
                                                                                                        "expressao":  "#frameTarefas ul \u003e li \u003e a",
                                                                                                        "filtroTextoRegex":  "^${v_Movimento_SelecionadoX}$"
                                                                                                    },
                                                                                                    {
                                                                                                        "tipo":  "css",
                                                                                                        "expressao":  "#frameTarefas ul \u003e li \u003e a",
                                                                                                        "filtroTextoRegex":  "(^${v_Movimento_SelecionadoX}|${v_Movimento_SelecionadoX}$)"
                                                                                                    },
                                                                                                    {
                                                                                                        "tipo":  "css",
                                                                                                        "expressao":  "#frameTarefas ul \u003e li \u003e a",
                                                                                                        "filtroTextoRegex":  "${v_Movimento_SelecionadoX}"
                                                                                                    }
                                                                                                ],
                                                                                  "contextoId":  "pje_trf1_1g",
                                                                                  "subtelaId":  "painel_tarefas"
                                                                              },
                                                     "tarefaAlertInfoTxt":  {
                                                                                "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa AlertInfo-Txt",
                                                                                "tela":  "janelaTarefasPje",
                                                                                "tipoObjeto":  "span",
                                                                                "frames":  [
                                                                                               "iframe#ngFrame",
                                                                                               "iframe#frame-tarefa"
                                                                                           ],
                                                                                "seletores":  [
                                                                                                  {
                                                                                                      "tipo":  "css",
                                                                                                      "expressao":  "dt.alert.alert-info \u003e span.rich-messages-label"
                                                                                                  },
                                                                                                  {
                                                                                                      "tipo":  "css",
                                                                                                      "frames":  [
                                                                                                                     "iframe#ngFrame"
                                                                                                                 ],
                                                                                                      "expressao":  "#divMainPanel \u003e conteudo-tarefa \u003e div \u003e span",
                                                                                                      "filtroTextoExato":  "Aqui será exibida a tarefa selecionada"
                                                                                                  }
                                                                                              ],
                                                                                "contextoId":  "pje_trf1_1g",
                                                                                "subtelaId":  "frame_tarefa_processo"
                                                                            },
                                                     "tarefaTxtDtTransito":  {
                                                                                 "nomeOriginalPad":  "Janela Tarefas PJE :: TarefaTxt DTTransito",
                                                                                 "tela":  "janelaTarefasPje",
                                                                                 "tipoObjeto":  "div",
                                                                                 "frames":  [
                                                                                                "iframe#ngFrame",
                                                                                                "iframe#frame-tarefa"
                                                                                            ],
                                                                                 "seletores":  [
                                                                                                   {
                                                                                                       "tipo":  "css",
                                                                                                       "expressao":  "span[id*=\u0027avisoTransito\u0027] \u003e div"
                                                                                                   },
                                                                                                   {
                                                                                                       "tipo":  "css",
                                                                                                       "expressao":  "[id*=\u0027avisoTransito\u0027]"
                                                                                                   }
                                                                                               ],
                                                                                 "contextoId":  "pje_trf1_1g",
                                                                                 "subtelaId":  "frame_tarefa_processo"
                                                                             },
                                                     "tarefaInDtTransito":  {
                                                                                "nomeOriginalPad":  "Janela Tarefas PJE :: Tarefa IN DTTransito",
                                                                                "tela":  "janelaTarefasPje",
                                                                                "tipoObjeto":  "input",
                                                                                "frames":  [
                                                                                               "iframe#ngFrame",
                                                                                               "iframe#frame-tarefa"
                                                                                           ],
                                                                                "seletores":  [
                                                                                                  {
                                                                                                      "tipo":  "css",
                                                                                                      "expressao":  "input[class*=\u0027dataTransito\u0027][id*=\u0027dataTransito\u0027]"
                                                                                                  },
                                                                                                  {
                                                                                                      "tipo":  "css",
                                                                                                      "expressao":  "input[id*=\u0027dataTransito\u0027]"
                                                                                                  }
                                                                                              ],
                                                                                "contextoId":  "pje_trf1_1g",
                                                                                "subtelaId":  "frame_tarefa_processo"
                                                                            },
                                                     "jefTopicoImplantarAgora":  {
                                                                                     "nomeOriginalPad":  "Janela Tarefas PJE :: JEF Tópico Implantar agora",
                                                                                     "tela":  "janelaTarefasPje",
                                                                                     "tipoObjeto":  "checkbox",
                                                                                     "frames":  [
                                                                                                    "iframe#ngFrame",
                                                                                                    "iframe#frame-tarefa"
                                                                                                ],
                                                                                     "seletores":  [
                                                                                                       {
                                                                                                           "expressao":  "input[id*=\u0027checkboxEnvioImediatoDecoration:checkboxEnvioImediato\u0027 i]",
                                                                                                           "tipo":  "css"
                                                                                                       },
                                                                                                       {
                                                                                                           "expressao":  "input[type=\u0027checkbox\u0027][id*=\u0027checkboxEnvioImediato\u0027 i]",
                                                                                                           "tipo":  "css"
                                                                                                       }
                                                                                                   ],
                                                                                     "contextoId":  "pje_trf1_1g",
                                                                                     "subtelaId":  "frame_tarefa_processo"
                                                                                 },
                                                     "jefTopicoAdicionar":  {
                                                                                "nomeOriginalPad":  "Janela Tarefas PJE :: JEF Tópico Adicionar",
                                                                                "tela":  "janelaTarefasPje",
                                                                                "tipoObjeto":  "button",
                                                                                "frames":  [
                                                                                               "iframe#ngFrame",
                                                                                               "iframe#frame-tarefa"
                                                                                           ],
                                                                                "seletores":  [
                                                                                                  {
                                                                                                      "expressao":  "input[id*=\u0027btnAdicionarItemServicoInss\u0027 i]",
                                                                                                      "tipo":  "css"
                                                                                                  },
                                                                                                  {
                                                                                                      "expressao":  "button[id*=\u0027btnAdicionarItemServicoInss\u0027 i]",
                                                                                                      "tipo":  "css"
                                                                                                  },
                                                                                                  {
                                                                                                      "expressao":  "//input[@value=\u0027ADICIONAR\u0027] | //button[normalize-space()=\u0027ADICIONAR\u0027]",
                                                                                                      "tipo":  "xpath"
                                                                                                  }
                                                                                              ],
                                                                                "contextoId":  "pje_trf1_1g",
                                                                                "subtelaId":  "frame_tarefa_processo"
                                                                            },
                                                     "jefTopicoCxIntimacao":  {
                                                                                  "nomeOriginalPad":  "Janela Tarefas PJE :: JEF Tópico CX Intimação",
                                                                                  "tela":  "janelaTarefasPje",
                                                                                  "tipoObjeto":  "table",
                                                                                  "frames":  [
                                                                                                 "iframe#ngFrame",
                                                                                                 "iframe#frame-tarefa"
                                                                                             ],
                                                                                  "seletores":  [
                                                                                                    {
                                                                                                        "tipo":  "css",
                                                                                                        "expressao":  "table[id*=\u0027modalIntimacaoInssContentTable\u0027]"
                                                                                                    }
                                                                                                ],
                                                                                  "contextoId":  "pje_trf1_1g",
                                                                                  "subtelaId":  "frame_tarefa_processo"
                                                                              }
                                                 },
                          "nome":  "PJe 1º Grau - TRF1",
                          "urlsBase":  [
                                           "https://pje1g.trf1.jus.br/",
                                           "https://pje1gbeta.trf1.jus.br/"
                                       ],
                          "subtelas":  [
                                           {
                                               "descricao":  "Tela principal Angular (ng2) e iframe#ngFrame onde os processos são listados, etiquetados e encaminhados.",
                                               "rotas":  [
                                                             "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                             "/pje/ng2/*",
                                                             "https://frontend.prd.cnj.cloud/*"
                                                         ],
                                               "nome":  "Painel do Usuário Interno (Listagem e Tarefas)",
                                               "id":  "painel_tarefas",
                                               "tipoContainer":  "janela",
                                               "estadosSubtela":  [
                                                                      { "id": "tarefa_atual_listagem", "nome": "Tarefa Atual na Listagem", "variavel": "_Tarefa_Agora_Listagem", "fonte": "objeto_dom", "objeto": "painelTarefaListagem" },
                                                                      { "id": "tarefa_atual_processo", "nome": "Tarefa Atual no Processo", "variavel": "_Tarefa_Agora_Tarefa", "fonte": "objeto_dom", "objeto": "painelCabecalhoTarefa" },
                                                                      { "id": "processo_atual_cnj", "nome": "Número do Processo Atual (CNJ)", "variavel": "_Processo_Agora_Tarefa", "fonte": "objeto_dom", "objeto": "painelCabecalhoTarefa", "regex": "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", "grupo": 1 }
                                                                  ],
                                               "subframesRegioes":  [
                                                                        { "id": "iframe_ngframe", "tipo": "iframe", "nome": "Iframe Principal da Tarefa (ngFrame)", "seletor": "iframe#ngFrame" },
                                                                        { "id": "regiao_listagem", "tipo": "div", "nome": "Painel Lateral de Listagem de Processos", "seletor": ".painel-listagem, #listaProcessos" },
                                                                        { "id": "modal_etiquetas", "tipo": "modal", "nome": "Modal / Popover de Etiquetas", "seletor": ".popover-etiquetas, .modal-dialog" }
                                                                    ]
                                           },
                                           {
                                               "descricao":  "Subtela interna da tarefa (/pje/Processo/movimentar.seam) para edição de minutas, Tópico-Síntese JEF e Trânsito em Julgado.",
                                               "rotas":  [
                                                             "/pje/Processo/movimentar.seam*",
                                                             "/pje/Processo/*"
                                                         ],
                                               "nome":  "Frame da Tarefa / Minuta / Tópico-Síntese",
                                               "id":  "frame_tarefa_processo",
                                               "paiSubtelaId":  "painel_tarefas",
                                               "tipoContainer":  "iframe",
                                               "seletorContainer":  "iframe#ngFrame, iframe[src*='movimentar.seam']",
                                               "excluirRotas":  [
                                                                    "*listAutosDigitais.seam*"
                                                                ],
                                               "estadosSubtela":  [
                                                                      { "id": "tarefa_frame", "nome": "Tarefa no Frame", "variavel": "_Tarefa_Agora_Tarefa", "fonte": "objeto_dom", "objeto": "painelCabecalhoTarefa" },
                                                                      { "id": "processo_frame", "nome": "CNJ no Frame da Tarefa", "variavel": "_Processo_Agora_Tarefa", "fonte": "objeto_dom", "objeto": "painelCabecalhoTarefa", "regex": "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", "grupo": 1 }
                                                                  ],
                                               "subframesRegioes":  [
                                                                        { "id": "regiao_topico_sintese", "tipo": "div", "nome": "Seção Tópico-Síntese (JEF)", "seletor": "input[id*='topicoSintese'], .topico-sintese" },
                                                                        { "id": "regiao_editor_minuta", "tipo": "iframe", "nome": "Editor Rich-Text / CKEditor", "seletor": "iframe.cke_wysiwyg_frame" }
                                                                    ]
                                           },
                                           {
                                               "descricao":  "Visualizador cronológico de documentos do processo (listAutosDigitais.seam), confirmação de CNJ (autosNProc), Marcar Lidos e sinalizador de pesquisa.",
                                               "rotas":  [
                                                             "/pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam*"
                                                         ],
                                               "nome":  "Janela / Guia de Autos Digitais",
                                               "id":  "autos_digitais",
                                               "tipoContainer":  "janela",
                                               "estadosSubtela":  [
                                                                      { "id": "processo_dom_autos", "nome": "Nº do Processo no DOM (autosNProc)", "variavel": "_Processo_Agora_Autos", "fonte": "objeto_dom", "objeto": "autosNProc", "regex": "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", "grupo": 1 },
                                                                      { "id": "processo_titulo_guia", "nome": "Nº do Processo no Título da Janela/Guia", "variavel": "_Processo_Titulo_Autos", "fonte": "titulo_documento", "regex": "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", "grupo": 1 }
                                                                  ],
                                               "subframesRegioes":  [
                                                                        { "id": "regiao_timeline_docs", "tipo": "div", "nome": "Timeline de Documentos", "seletor": "#divTimeLine, .timeline" },
                                                                        { "id": "regiao_visualizador_pdf", "tipo": "iframe", "nome": "Visualizador de PDF / Documento", "seletor": "iframe#frameHtml, iframe[src*='pdf']" }
                                                                    ]
                                           }
                                       ],
                          "comandosInternos":  [
                                                   {
                                                       "id":  "pje_abrir_autos_novo_processo",
                                                       "nome":  "PJe - Abrir Autos Digitais ao Selecionar Novo Processo",
                                                       "origem":  "interno",
                                                       "status":  "ativo",
                                                       "ativo":  true,
                                                       "gatilho":  "ao_selecionar_processo",
                                                       "descricao":  "Ao selecionar um novo processo no PJe, aguarda tarefaLerAutosBnt ficar pronto, verifica se já há guia de Autos com autosNProc correspondente; se não houver, clica 1 única vez (com 1 tentativa extra apenas se o clique inicial falhar), aguarda confirmação em até 10s, sinaliza autosPesquisa e em seguida aciona Tópico-Síntese (1 vez para o processo).",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "limites":  {
                                                                       "pollingMs":  400,
                                                                       "timeoutMs":  15000,
                                                                       "maxIteracoes":  500
                                                                   },
                                                       "objetosUsados":  [
                                                                             "tarefaProcessoTarefa",
                                                                             "ampulhetaListagem",
                                                                             "ampulhetaTarefa",
                                                                             "tarefaLerAutosBnt",
                                                                             "autosNProc",
                                                                             "autosPesquisa"
                                                                         ],
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "SET_STATUS",
                                                                          "status":  "${_Processo_Agora_Tarefa_N}",
                                                                          "substatus":  "Verificando Autos...",
                                                                          "detalhe":  "Processo: ${_Processo_Agora_Tarefa_N} | Modo: ${v_ModoMonitor}"
                                                                      },
                                                                      {
                                                                          "acao":  "IF_CONDITION",
                                                                          "condicao":  {
                                                                                           "variavel":  "v_CFGVisualizarAutos",
                                                                                           "operador":  "truthy"
                                                                                       },
                                                                          "entao":  [
                                                                                        {
                                                                                            "acao":  "TAB_CHECK_MATCH",
                                                                                            "padraoUrl":  "listAutosDigitais.seam",
                                                                                            "objetoVerificar":  "autosNProc",
                                                                                            "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                                            "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                                                            "modoMatch":  "igual",
                                                                                            "aguardarCargaMs":  0,
                                                                                            "variavelDestino":  "v_AutosJaAberto"
                                                                                        },
                                                                                        {
                                                                                            "acao":  "IF_CONDITION",
                                                                                            "condicao":  {
                                                                                                             "variavel":  "v_AutosJaAberto",
                                                                                                             "operador":  "falsy"
                                                                                                         },
                                                                                            "entao":  [
                                                                                                          {
                                                                                                              "acao":  "SET_STATUS",
                                                                                                              "status":  "${_Processo_Agora_Tarefa_N}",
                                                                                                              "substatus":  "Abrindo Autos...",
                                                                                                              "detalhe":  "Aguardando botão de Autos e acionando tarefaLerAutosBnt para ${_Processo_Agora_Tarefa_N}"
                                                                                                          },
                                                                                                          {
                                                                                                              "acao":  "WAIT_ELEMENT",
                                                                                                              "objeto":  "tarefaLerAutosBnt",
                                                                                                              "timeoutMs":  4500
                                                                                                          },
                                                                                                          {
                                                                                                              "acao":  "CLICK",
                                                                                                              "objeto":  "tarefaLerAutosBnt",
                                                                                                              "variavelResultado":  "v_ClicouAbrirAutos"
                                                                                                          },
                                                                                                          {
                                                                                                              "acao":  "IF_CONDITION",
                                                                                                              "condicao":  {
                                                                                                                               "variavel":  "v_ClicouAbrirAutos",
                                                                                                                               "operador":  "falsy"
                                                                                                                           },
                                                                                                              "entao":  [
                                                                                                                            {
                                                                                                                                "acao":  "WAIT_MS",
                                                                                                                                "ms":  350
                                                                                                                            },
                                                                                                                            {
                                                                                                                                "acao":  "CLICK",
                                                                                                                                "objeto":  "tarefaLerAutosBnt",
                                                                                                                                "variavelResultado":  "v_ClicouAbrirAutos"
                                                                                                                            }
                                                                                                                        ],
                                                                                                              "senao":  [

                                                                                                                        ]
                                                                                                          },
                                                                                                          {
                                                                                                              "acao":  "TAB_CHECK_MATCH",
                                                                                                              "padraoUrl":  "listAutosDigitais.seam",
                                                                                                              "objetoVerificar":  "autosNProc",
                                                                                                              "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                                                              "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                                                                              "modoMatch":  "igual",
                                                                                                              "aguardarCargaMs":  10000,
                                                                                                              "variavelDestino":  "v_AutosConfirmado"
                                                                                                          }
                                                                                                      ],
                                                                                            "senao":  [
                                                                                                          {
                                                                                                              "acao":  "SET_VAR",
                                                                                                              "variavel":  "v_AutosConfirmado",
                                                                                                              "valor":  true
                                                                                                          }
                                                                                                      ]
                                                                                        },
                                                                                        {
                                                                                            "acao":  "IF_CONDITION",
                                                                                            "condicao":  {
                                                                                                             "variavel":  "v_AutosConfirmado",
                                                                                                             "operador":  "truthy"
                                                                                                         },
                                                                                            "entao":  [
                                                                                                          {
                                                                                                              "acao":  "TAB_ACTION_MATCH",
                                                                                                              "padraoUrl":  "listAutosDigitais.seam",
                                                                                                              "objetoVerificar":  "autosNProc",
                                                                                                              "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                                                              "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                                                                              "modoMatch":  "igual",
                                                                                                              "acaoNaAba":  "preencher",
                                                                                                              "objetoAcao":  "autosPesquisa",
                                                                                                              "textoPreencher":  "${_Processo_Agora_Tarefa_N}"
                                                                                                          },
                                                                                                          {
                                                                                                              "acao":  "SET_STATUS",
                                                                                                              "status":  "${_Processo_Agora_Tarefa_N}",
                                                                                                              "substatus":  "Pronto ✓",
                                                                                                              "detalhe":  "Autos confirmados (autosNProc = ${_Processo_Agora_Tarefa_N}) e sinalizados no campo de pesquisa"
                                                                                                          }
                                                                                                      ],
                                                                                            "senao":  [
                                                                                                          {
                                                                                                              "acao":  "TAB_ACTION_MATCH",
                                                                                                              "padraoUrl":  "about:blank",
                                                                                                              "textoEsperado":  "",
                                                                                                              "acaoNaAba":  "fechar"
                                                                                                          },
                                                                                                          {
                                                                                                              "acao":  "SET_STATUS",
                                                                                                              "status":  "${_Processo_Agora_Tarefa_N}",
                                                                                                              "substatus":  "Verificar Autos ⚠",
                                                                                                              "detalhe":  "Os Autos de ${_Processo_Agora_Tarefa_N} não confirmaram abertura em 10s"
                                                                                                          }
                                                                                                      ]
                                                                                        }
                                                                                    ],
                                                                          "senao":  [

                                                                                    ]
                                                                      },
                                                                      {
                                                                          "acao":  "DISPATCH_ACTION",
                                                                          "comando":  "AUTOMATE_BROADCAST_ABA",
                                                                          "payload":  {
                                                                                          "subAcao":  "AUTOMATE_EXECUTAR_TOPICO_SINTESE_UMA_VEZ",
                                                                                          "payload":  {
                                                                                                          "cnj":  "${_Processo_Agora_Tarefa_N}"
                                                                                                      }
                                                                                      }
                                                                      }
                                                                  ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "subtelaId":  "painel_tarefas",
                                                       "categoria":  "evento",
                                                       "versaoAlgoritmo":  3,
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "id":  "pje_marcar_lidos_fechar_anterior",
                                                       "nome":  "PJe - Marcar Documentos como Lidos e Fechar Autos Anteriores",
                                                       "origem":  "interno",
                                                       "status":  "ativo",
                                                       "ativo":  true,
                                                       "gatilho":  "ao_selecionar_processo",
                                                       "descricao":  "Ao trocar de processo, localiza abas de Autos Digitais cujo autosNProc no DOM é diferente do processo atual, clica em autosMarcarLidos (se marcado em Parâmetros), aguarda 750ms, fecha a aba anterior e atualiza o status.",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "limites":  {
                                                                       "delayMs":  750,
                                                                       "timeoutMs":  10000,
                                                                       "maxIteracoes":  5
                                                                   },
                                                       "objetosUsados":  [
                                                                             "autosNProc",
                                                                             "autosMarcarLidos"
                                                                         ],
                                                       "passos":  [
                                                                      {
                                                                          "modoMatch":  "diferente",
                                                                          "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                          "acao":  "TAB_ACTION_MATCH",
                                                                          "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                                          "objetoVerificar":  "autosNProc",
                                                                          "delayAposAcaoMs":  750,
                                                                          "variavelFechadas":  "v_QtdAutosFechados",
                                                                          "variavelExecutarAcao":  "v_CFGMarcarLidosDocsAutos",
                                                                          "padraoUrl":  "listAutosDigitais.seam",
                                                                          "acaoNaAba":  "clicar_e_fechar",
                                                                          "variavelAcoes":  "v_QtdAutosMarcadosLidos",
                                                                          "objetoAcao":  "autosMarcarLidos"
                                                                      },
                                                                      {
                                                                          "entao":  [
                                                                                        {
                                                                                            "entao":  [
                                                                                                          {
                                                                                                              "substatus":  "Pronto ✓ (Ant. lido)",
                                                                                                              "acao":  "SET_STATUS",
                                                                                                              "detalhe":  "Processo: ${_Processo_Agora_Tarefa_N} | Autos anteriores marcados como lidos e fechados"
                                                                                                          }
                                                                                                      ],
                                                                                            "senao":  [
                                                                                                          {
                                                                                                              "substatus":  "Pronto ✓ (Ant. fech.)",
                                                                                                              "acao":  "SET_STATUS",
                                                                                                              "detalhe":  "Processo: ${_Processo_Agora_Tarefa_N} | Autos anteriores fechados"
                                                                                                          }
                                                                                                      ],
                                                                                            "acao":  "IF_CONDITION",
                                                                                            "condicao":  {
                                                                                                             "direita":  0,
                                                                                                             "variavel":  "v_QtdAutosMarcadosLidos",
                                                                                                             "operador":  "maior"
                                                                                                         }
                                                                                        }
                                                                                    ],
                                                                          "acao":  "IF_CONDITION",
                                                                          "condicao":  {
                                                                                           "direita":  0,
                                                                                           "variavel":  "v_QtdAutosFechados",
                                                                                           "operador":  "maior"
                                                                                       }
                                                                      }
                                                                  ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "subtelaId":  "painel_tarefas",
                                                       "categoria":  "evento",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "id":  "pje_jef_topico_sintese",
                                                       "nome":  "PJe (JEF) - Ativação Automatizada do Tópico-Síntese",
                                                       "origem":  "interno",
                                                       "status":  "ativo",
                                                       "ativo":  true,
                                                       "gatilho":  "ao_carregar_frame_tarefa",
                                                       "executarUmaVezPor":  "${_Processo_Agora_Tarefa_N}",
                                                       "descricao":  "No frame da tarefa do PJe (/pje/Processo/), executa UMA única vez a cada atualização do processo (sem loop): verifica se o Tópico-Síntese ainda não foi inserido, marca Envio automático, aguarda 350ms, clica em ADICIONAR e exibe Tópico-Síntese ✓.",
                                                       "urlsAlvo":  [
                                                                        "/pje/Processo/movimentar.seam*",
                                                                        "/pje/Processo/*"
                                                                    ],
                                                       "limites":  {
                                                                       "delayMs":  350,
                                                                       "timeoutMs":  15000,
                                                                       "maxIteracoes":  1
                                                                   },
                                                       "objetosUsados":  [
                                                                             "jefTopicoImplantarAgora",
                                                                             "jefTopicoAdicionar",
                                                                             "jefTopicoCxIntimacao"
                                                                         ],
                                                       "passos":  [
                                                                      {
                                                                          "entao":  [
                                                                                        {
                                                                                            "entao":  [
                                                                                                          {
                                                                                                              "substatus":  "Tópico-Síntese...",
                                                                                                              "acao":  "SET_STATUS",
                                                                                                              "detalhe":  "Ativando Envio automático e Tópico-Síntese no frame da tarefa"
                                                                                                          },
                                                                                                          {
                                                                                                              "objeto":  "jefTopicoImplantarAgora",
                                                                                                              "acao":  "CLICK_IF_UNCHECKED"
                                                                                                          },
                                                                                                          {
                                                                                                              "ms":  350,
                                                                                                              "acao":  "WAIT_MS"
                                                                                                          },
                                                                                                          {
                                                                                                              "objeto":  "jefTopicoAdicionar",
                                                                                                              "acao":  "CLICK"
                                                                                                          },
                                                                                                          {
                                                                                                              "substatus":  "Tópico-Síntese ✓",
                                                                                                              "acao":  "SET_STATUS",
                                                                                                              "detalhe":  "Envio automático marcado e botão ADICIONAR acionado no Tópico-Síntese"
                                                                                                          },
                                                                                                          {
                                                                                                              "valor":  true,
                                                                                                              "variavel":  "v_TopicoSinteseAtivado",
                                                                                                              "acao":  "SET_VAR"
                                                                                                          }
                                                                                                      ],
                                                                                            "acao":  "IF_CONDITION",
                                                                                            "condicao":  {
                                                                                                             "operador":  "paginaContemTexto",
                                                                                                             "texto":  "Clique em ADICIONAR para inserir o T[óo]pico-S[íi]ntese",
                                                                                                             "regex":  true
                                                                                                         }
                                                                                        }
                                                                                    ],
                                                                          "acao":  "IF_CONDITION",
                                                                          "condicao":  {
                                                                                           "objeto":  "jefTopicoCxIntimacao",
                                                                                           "operador":  "naoExisteElemento"
                                                                                       }
                                                                      }
                                                                  ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "subtelaId":  "frame_tarefa_processo",
                                                       "categoria":  "evento",
                                                       "execucaoParalela":  false,
                                                       "execucaoUnicaPorProcesso":  true
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_main",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "ValoresPadrão"
                                                                      },
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "GetInfo_Tarefa_Listagem"
                                                                      },
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "DialogoCFG"
                                                                      },
                                                                      {
                                                                          "passos":  [
                                                                                         {
                                                                                             "acao":  "CALL_SUBFLOW",
                                                                                             "subfluxo":  "Selecionar_ListaAutos"
                                                                                         },
                                                                                         {
                                                                                             "acao":  "CALL_SUBFLOW",
                                                                                             "subfluxo":  "AutosDocs_Abrir"
                                                                                         },
                                                                                         {
                                                                                             "acao":  "CALL_SUBFLOW",
                                                                                             "subfluxo":  "AutosDocs_Fechar"
                                                                                         },
                                                                                         {
                                                                                             "acao":  "CALL_SUBFLOW",
                                                                                             "subfluxo":  "PrazosFases"
                                                                                         },
                                                                                         {
                                                                                             "acao":  "CALL_SUBFLOW",
                                                                                             "subfluxo":  "Etiqueta_Tarefas"
                                                                                         },
                                                                                         {
                                                                                             "acao":  "CALL_SUBFLOW",
                                                                                             "subfluxo":  "TarefaModAuto"
                                                                                         },
                                                                                         {
                                                                                             "acao":  "CALL_SUBFLOW",
                                                                                             "subfluxo":  "DialogoAção"
                                                                                         },
                                                                                         {
                                                                                             "acao":  "CALL_SUBFLOW",
                                                                                             "subfluxo":  "Movimentar_Chk"
                                                                                         },
                                                                                         {
                                                                                             "acao":  "CALL_SUBFLOW",
                                                                                             "subfluxo":  "Listagem_Chk"
                                                                                         }
                                                                                     ],
                                                                          "maxIteracoes":  500,
                                                                          "acao":  "LOOP_WHILE",
                                                                          "condicao":  {
                                                                                           "variavel":  "v_ContinuarLoop",
                                                                                           "operador":  "truthy"
                                                                                       }
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Fluxo principal do PAD: inicializa valores padrão, lê tarefa atual, abre diálogo de parâmetros, seleciona processo, abre/fecha Autos, verifica prazos, aplica etiquetas, executa TarefaModAuto e encaminha.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  250,
                                                                       "maxIteracoes":  500,
                                                                       "timeoutMs":  60000
                                                                   },
                                                       "nome":  "Main - Orquestrador Completo do Ciclo PJe",
                                                       "objetosUsados":  [
                                                                             "listagemTarefa",
                                                                             "listagemProcessoItem",
                                                                             "tarefaProcessoTarefa",
                                                                             "tarefaLerAutosBnt"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "Main",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_valores_padrao",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "valor":  "Ler e Movimentar",
                                                                          "variavel":  "v_CFGTarefaSequencia",
                                                                          "acao":  "SET_VAR"
                                                                      },
                                                                      {
                                                                          "valor":  "Sentença, Decisão, Despacho, Acórdão",
                                                                          "variavel":  "v_CFGAutosLista",
                                                                          "acao":  "SET_VAR"
                                                                      },
                                                                      {
                                                                          "valor":  "PJE+R, D E S P A C H O, S E N T E N Ç A, D E C I S Ã O, Prioridade, Sigilo",
                                                                          "variavel":  "c_EtiquetaManterPadrao",
                                                                          "acao":  "SET_VAR"
                                                                      },
                                                                      {
                                                                          "valor":  0,
                                                                          "variavel":  "v_ContadorProcSequencialX",
                                                                          "acao":  "SET_VAR"
                                                                      },
                                                                      {
                                                                          "valor":  true,
                                                                          "variavel":  "v_ContinuarLoop",
                                                                          "acao":  "SET_VAR"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Carrega as constantes de máscaras regex (CNJ, setor/tarefa), marcas de controle de etiquetas e a tabela de 35 regras de movimentação no escopo fechado do contexto.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  0,
                                                                       "maxIteracoes":  1,
                                                                       "timeoutMs":  5000
                                                                   },
                                                       "nome":  "ValoresPadrão - Inicializar Estado e 35 Regras",
                                                       "objetosUsados":  [

                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "ValoresPadrão",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_checkagem",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "entao":  [
                                                                                        {
                                                                                            "valor":  true,
                                                                                            "variavel":  "v_Chk_ProcTarefa",
                                                                                            "acao":  "SET_VAR"
                                                                                        }
                                                                                    ],
                                                                          "senao":  [
                                                                                        {
                                                                                            "valor":  false,
                                                                                            "variavel":  "v_Chk_ProcTarefa",
                                                                                            "acao":  "SET_VAR"
                                                                                        }
                                                                                    ],
                                                                          "acao":  "IF_CONDITION",
                                                                          "condicao":  {
                                                                                           "direita":  "${_Processo_Agora_Tarefa_N}",
                                                                                           "variavel":  "_Processo_Agora_Listagem_N",
                                                                                           "operador":  "igual"
                                                                                       }
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Compara os números CNJ extraídos na Listagem, no Cabeçalho da Tarefa e no topo dos Autos Digitais (autosNProc), gravando v_Chk_ProcTarefa.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  100,
                                                                       "maxIteracoes":  1,
                                                                       "timeoutMs":  5000
                                                                   },
                                                       "nome":  "Checkagem - Consistência Listagem × Tarefa × Autos",
                                                       "objetosUsados":  [
                                                                             "listagemProcessoItem",
                                                                             "tarefaProcessoTarefa",
                                                                             "autosNProc"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "Checkagem",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_get_info_tarefa_listagem",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "WAIT_NOT_ELEMENT",
                                                                          "objeto":  "ampulhetaListagem",
                                                                          "timeoutMs":  15000
                                                                      },
                                                                      {
                                                                          "atributo":  "Own Text",
                                                                          "acao":  "GET_ELEMENT_DETAIL",
                                                                          "objeto":  "listagemTarefa",
                                                                          "variavelDestino":  "_Tarefa_Agora_TXT"
                                                                      },
                                                                      {
                                                                          "grupo":  1,
                                                                          "variavelDestino":  "_Setor_Agora_Listagem",
                                                                          "acao":  "REGEX_PARSE",
                                                                          "padrao":  "^\\[(.*?)\\]\\s*(.*)$",
                                                                          "variavelFonte":  "_Tarefa_Agora_TXT"
                                                                      },
                                                                      {
                                                                          "grupo":  2,
                                                                          "variavelDestino":  "_Tarefa_Agora_Listagem",
                                                                          "acao":  "REGEX_PARSE",
                                                                          "padrao":  "^\\[(.*?)\\]\\s*(.*)$",
                                                                          "variavelFonte":  "_Tarefa_Agora_TXT"
                                                                      },
                                                                      {
                                                                          "atributo":  "Own Text",
                                                                          "acao":  "GET_ELEMENT_DETAIL",
                                                                          "objeto":  "listagemPaginador",
                                                                          "variavelDestino":  "t_PaginadorTxt"
                                                                      },
                                                                      {
                                                                          "grupo":  1,
                                                                          "variavelDestino":  "_Tarefa_Agora_Processos_QtdMax",
                                                                          "acao":  "REGEX_PARSE",
                                                                          "padrao":  "(\\d+)",
                                                                          "variavelFonte":  "t_PaginadorTxt"
                                                                      },
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "SetInfo_Tarefa"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Aguarda ampulheta da listagem sumir, lê [Setor] e nome da tarefa atual em listagemTarefa, extrai total do paginador e aciona SetInfo_Tarefa.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  200,
                                                                       "maxIteracoes":  1,
                                                                       "timeoutMs":  15000
                                                                   },
                                                       "nome":  "GetInfo_Tarefa_Listagem - Ler Tarefa e Paginador",
                                                       "objetosUsados":  [
                                                                             "ampulhetaListagem",
                                                                             "listagemTarefa",
                                                                             "listagemPaginador"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "GetInfo_Tarefa_Listagem",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_set_info_tarefa",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "substatus":  "Regra: ${_Tarefa_Agora_Listagem}",
                                                                          "acao":  "SET_STATUS",
                                                                          "detalhe":  "Cruzando tarefa com matriz de 35 regras"
                                                                      },
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "setInfoTarefa"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Localiza a tarefa atual na tabelaMenuMovimentos (35 regras) e define v_Movimento_SaidaPadrao, v_VisualizarAutos, flags Tp1..Tp3 e v_VerificarPrazos.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  0,
                                                                       "maxIteracoes":  35,
                                                                       "timeoutMs":  5000
                                                                   },
                                                       "nome":  "SetInfo_Tarefa - Aplicar Regra da Matriz de 35 Tarefas",
                                                       "objetosUsados":  [

                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "SetInfo_Tarefa",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_get_info_processo_listagem",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "atributo":  "Own Text",
                                                                          "acao":  "GET_ELEMENT_DETAIL",
                                                                          "objeto":  "listagemProcessoItem",
                                                                          "variavelDestino":  "_Processo_Agora_Listagem"
                                                                      },
                                                                      {
                                                                          "grupo":  1,
                                                                          "variavelDestino":  "_Processo_Agora_Listagem_N",
                                                                          "acao":  "REGEX_PARSE",
                                                                          "padrao":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                          "variavelFonte":  "_Processo_Agora_Listagem"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Lê o texto do card #º na listagem de processos (listagemProcessoItem) e extrai a classe judicial e o número CNJ (_Processo_Agora_Listagem_N).",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  150,
                                                                       "maxIteracoes":  1,
                                                                       "timeoutMs":  8000
                                                                   },
                                                       "nome":  "GetInfo_Processo_Listagem#º - Ler CNJ na Listagem",
                                                       "objetosUsados":  [
                                                                             "listagemProcessoItem"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "GetInfo_Processo_Listagem#º",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_get_info_processo_tarefa",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "WAIT_NOT_ELEMENT",
                                                                          "objeto":  "ampulhetaTarefa",
                                                                          "timeoutMs":  10000
                                                                      },
                                                                      {
                                                                          "atributo":  "Own Text",
                                                                          "acao":  "GET_ELEMENT_DETAIL",
                                                                          "objeto":  "tarefaProcessoTarefa",
                                                                          "variavelDestino":  "_Processo_Agora_Tarefa"
                                                                      },
                                                                      {
                                                                          "grupo":  1,
                                                                          "variavelDestino":  "_Processo_Agora_Tarefa_N",
                                                                          "acao":  "REGEX_PARSE",
                                                                          "padrao":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                          "variavelFonte":  "_Processo_Agora_Tarefa"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Aguarda ampulheta da tarefa sumir e extrai a classe e o número CNJ exibidos em tarefaProcessoTarefa (_Processo_Agora_Tarefa_N).",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  150,
                                                                       "maxIteracoes":  1,
                                                                       "timeoutMs":  10000
                                                                   },
                                                       "nome":  "GetInfo_Processo_Tarefa - Ler CNJ no Cabeçalho da Tarefa",
                                                       "objetosUsados":  [
                                                                             "ampulhetaTarefa",
                                                                             "tarefaProcessoTarefa"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "GetInfo_Processo_Tarefa",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_aguardar_nova_tarefa",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "WAIT_NOT_ELEMENT",
                                                                          "objeto":  "ampulhetaListagem",
                                                                          "timeoutMs":  10000
                                                                      },
                                                                      {
                                                                          "atributo":  "Own Text",
                                                                          "acao":  "GET_ELEMENT_DETAIL",
                                                                          "objeto":  "listagemTarefa",
                                                                          "variavelDestino":  "_Tarefa_Agora_TXT"
                                                                      },
                                                                      {
                                                                          "passos":  [
                                                                                         {
                                                                                             "ms":  250,
                                                                                             "acao":  "WAIT_MS"
                                                                                         },
                                                                                         {
                                                                                             "atributo":  "Own Text",
                                                                                             "acao":  "GET_ELEMENT_DETAIL",
                                                                                             "objeto":  "listagemTarefa",
                                                                                             "variavelDestino":  "_Tarefa_Agora_TXT"
                                                                                         }
                                                                                     ],
                                                                          "maxIteracoes":  30,
                                                                          "acao":  "LOOP_WHILE",
                                                                          "condicao":  {
                                                                                           "direita":  "${_Tarefa_Anterior_TXT}",
                                                                                           "variavel":  "_Tarefa_Agora_TXT",
                                                                                           "operador":  "igual"
                                                                                       }
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Aguarda até 30 iterações (250ms) até que o texto de listagemTarefa mude em relação a _Tarefa_Anterior_TXT.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  250,
                                                                       "maxIteracoes":  30,
                                                                       "timeoutMs":  10000
                                                                   },
                                                       "nome":  "AguardarNovaTarefa - Aguardar Mudança de Tarefa",
                                                       "objetosUsados":  [
                                                                             "listagemTarefa",
                                                                             "ampulhetaListagem"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "AguardarNovaTarefa",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_aguardar_novo_processo",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "WAIT_NOT_ELEMENT",
                                                                          "objeto":  "ampulhetaTarefa",
                                                                          "timeoutMs":  15000
                                                                      },
                                                                      {
                                                                          "atributo":  "Own Text",
                                                                          "acao":  "GET_ELEMENT_DETAIL",
                                                                          "objeto":  "tarefaProcessoTarefa",
                                                                          "variavelDestino":  "_Processo_Agora_Tarefa"
                                                                      },
                                                                      {
                                                                          "grupo":  1,
                                                                          "variavelDestino":  "_Processo_Agora_Tarefa_N",
                                                                          "acao":  "REGEX_PARSE",
                                                                          "padrao":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                          "variavelFonte":  "_Processo_Agora_Tarefa"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Monitora tarefaProcessoTarefa até que o CNJ aberto seja diferente de _Processo_Anterior_Tarefa_N.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  250,
                                                                       "maxIteracoes":  40,
                                                                       "timeoutMs":  15000
                                                                   },
                                                       "nome":  "AguardarNovoProcesso - Aguardar Troca de Processo",
                                                       "objetosUsados":  [
                                                                             "tarefaProcessoTarefa",
                                                                             "ampulhetaTarefa"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "AguardarNovoProcesso",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_dialogo_cfg",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "dialogoCfg"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Abre o diálogo Parametros (modo Silente/Sequencial/Loop, Tp0..Tp3, etiqueta de inclusão, marcas de controle, marcar lidos e verificar prazos).",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  0,
                                                                       "maxIteracoes":  1,
                                                                       "timeoutMs":  60000
                                                                   },
                                                       "nome":  "DialogoCFG - Modal de Parâmetros da Automação",
                                                       "objetosUsados":  [

                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "DialogoCFG",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_dialogo_start_tarefa",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "POPULATE_TEXT",
                                                                          "objeto":  "listagemPesquisaTxt",
                                                                          "texto":  ""
                                                                      },
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "dialogoStartTarefa"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Limpa o campo listagemPesquisaTxt e solicita confirmação para iniciar o processamento da tarefa atual.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  200,
                                                                       "maxIteracoes":  1,
                                                                       "timeoutMs":  30000
                                                                   },
                                                       "nome":  "DialogoStartTarefa - Confirmação de Início na Tarefa",
                                                       "objetosUsados":  [
                                                                             "listagemPesquisaTxt"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "DialogoStartTarefa",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_selecionar_lista_autos",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "objeto":  "listagemProcessoItem",
                                                                          "acao":  "CLICK"
                                                                      },
                                                                      {
                                                                          "acao":  "WAIT_NOT_ELEMENT",
                                                                          "objeto":  "ampulhetaTarefa",
                                                                          "timeoutMs":  15000
                                                                      },
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "GetInfo_Processo_Tarefa"
                                                                      },
                                                                      {
                                                                          "entao":  [
                                                                                        {
                                                                                            "acao":  "POPULATE_TEXT",
                                                                                            "objeto":  "listagemPesquisaTxt",
                                                                                            "texto":  "${_Processo_Agora_Listagem_N}"
                                                                                        },
                                                                                        {
                                                                                            "objeto":  "listagemPesquisaBnt",
                                                                                            "acao":  "CLICK"
                                                                                        },
                                                                                        {
                                                                                            "ms":  600,
                                                                                            "acao":  "WAIT_MS"
                                                                                        },
                                                                                        {
                                                                                            "objeto":  "listagemProcessoItem",
                                                                                            "acao":  "CLICK"
                                                                                        },
                                                                                        {
                                                                                            "acao":  "POPULATE_TEXT",
                                                                                            "objeto":  "listagemPesquisaTxt",
                                                                                            "texto":  ""
                                                                                        },
                                                                                        {
                                                                                            "objeto":  "listagemPesquisaBnt",
                                                                                            "acao":  "CLICK"
                                                                                        }
                                                                                    ],
                                                                          "acao":  "IF_CONDITION",
                                                                          "condicao":  {
                                                                                           "direita":  "${_Processo_Agora_Listagem_N}",
                                                                                           "variavel":  "_Processo_Agora_Tarefa_N",
                                                                                           "operador":  "diferente"
                                                                                       }
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Clica em listagemProcessoItem; se houver divergência entre listagem e tarefa, pesquisa pelo CNJ em listagemPesquisaTxt + listagemPesquisaBnt para sincronizar.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  350,
                                                                       "maxIteracoes":  4,
                                                                       "timeoutMs":  20000
                                                                   },
                                                       "nome":  "Selecionar_ListaAutos - Selecionar #º Processo e Lista Timeline",
                                                       "objetosUsados":  [
                                                                             "listagemProcessoItem",
                                                                             "listagemPesquisaTxt",
                                                                             "listagemPesquisaBnt",
                                                                             "listagemLerAutosBnt",
                                                                             "tarefaProcessoTarefa"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "Selecionar_ListaAutos",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_autos_docs_abrir",
                                                       "ativo":  false,
                                                       "subtelaId":  "autos_digitais",
                                                       "passos":  [
                                                                      {
                                                                          "atributo":  "Own Text",
                                                                          "acao":  "GET_ELEMENT_DETAIL",
                                                                          "objeto":  "autosNProc",
                                                                          "variavelDestino":  "_Processo_Agora_Autos"
                                                                      },
                                                                      {
                                                                          "grupo":  1,
                                                                          "variavelDestino":  "_Processo_Agora_Autos_N",
                                                                          "acao":  "REGEX_PARSE",
                                                                          "padrao":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                          "variavelFonte":  "_Processo_Agora_Autos"
                                                                      },
                                                                      {
                                                                          "entao":  [
                                                                                        {
                                                                                            "objeto":  "autosMarcarLidos",
                                                                                            "acao":  "CLICK"
                                                                                        },
                                                                                        {
                                                                                            "ms":  500,
                                                                                            "acao":  "WAIT_MS"
                                                                                        }
                                                                                    ],
                                                                          "acao":  "IF_CONDITION",
                                                                          "condicao":  {
                                                                                           "objeto":  "autosMarcarLidos",
                                                                                           "operador":  "existeElemento"
                                                                                       }
                                                                      },
                                                                      {
                                                                          "acao":  "POPULATE_TEXT",
                                                                          "objeto":  "autosPesquisa",
                                                                          "texto":  "${_Processo_Agora_Autos_N}"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Confirma autosNProc nos Autos Digitais, clica em autosMarcarLidos, verifica prazos e pesquisa na timeline (autosPesquisa / autosDocTimeLine) as peças de v_CFGAutosLista.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  350,
                                                                       "maxIteracoes":  10,
                                                                       "timeoutMs":  20000
                                                                   },
                                                       "nome":  "AutosDocs_Abrir - Abrir Autos, Validar CNJ e Filtrar Peças",
                                                       "objetosUsados":  [
                                                                             "listagemLerAutosBnt",
                                                                             "autosNProc",
                                                                             "autosMarcarLidos",
                                                                             "autosPesquisa",
                                                                             "autosDocTimeLine"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "AutosDocs_Abrir",
                                                       "urlsAlvo":  [
                                                                        "/pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_autos_docs_fechar",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "modoMatch":  "diferente",
                                                                          "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                          "acao":  "TAB_ACTION_MATCH",
                                                                          "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                                          "objetoVerificar":  "autosNProc",
                                                                          "delayAposAcaoMs":  750,
                                                                          "padraoUrl":  "listAutosDigitais.seam",
                                                                          "acaoNaAba":  "clicar_e_fechar",
                                                                          "objetoAcao":  "autosMarcarLidos"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Localiza a guia de Autos anterior (autosNProc != processo atual), clica em autosMarcarLidos se habilitado e fecha a guia.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  750,
                                                                       "maxIteracoes":  5,
                                                                       "timeoutMs":  10000
                                                                   },
                                                       "nome":  "AutosDocs_Fechar - Marcar Lidos e Fechar Guia de Autos",
                                                       "objetosUsados":  [
                                                                             "autosNProc",
                                                                             "autosMarcarLidos"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "AutosDocs_Fechar",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_autos_docs_fechar_todos",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "comando":  "AUTOMATE_FECHAR_TODAS_ABAS_AUTOS",
                                                                          "acao":  "DISPATCH_ACTION",
                                                                          "payload":  {

                                                                                      }
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Fecha todas as guias abertas de listAutosDigitais.seam ao encerrar ou reiniciar o lote.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  100,
                                                                       "maxIteracoes":  20,
                                                                       "timeoutMs":  8000
                                                                   },
                                                       "nome":  "AutosDocs_FecharTodos - Fechar Todas as Guias de Autos",
                                                       "objetosUsados":  [

                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "AutosDocs_FecharTodos",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_prazos_fases",
                                                       "ativo":  false,
                                                       "subtelaId":  "autos_digitais",
                                                       "passos":  [
                                                                      {
                                                                          "substatus":  "Verificando Prazos...",
                                                                          "acao":  "SET_STATUS",
                                                                          "detalhe":  "Inspecionando fases e expedientes na timeline dos Autos"
                                                                      },
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "prazosFases"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Verifica expedientes/prazos em aberto e fases processuais relevantes em autosFaseTimeLine e autosDocJuntado.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  250,
                                                                       "maxIteracoes":  10,
                                                                       "timeoutMs":  12000
                                                                   },
                                                       "nome":  "PrazosFases - Inspecionar Prazos e Fases na Timeline",
                                                       "objetosUsados":  [
                                                                             "autosFaseTimeLine",
                                                                             "autosDocJuntado",
                                                                             "autosPesquisa"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "PrazosFases",
                                                       "urlsAlvo":  [
                                                                        "/pje/Processo/ConsultaProcesso/Detalhe/listAutosDigitais.seam*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_etiqueta_tarefas",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "substatus":  "Etiquetas...",
                                                                          "acao":  "SET_STATUS",
                                                                          "detalhe":  "Aplicando regras de etiquetas na tarefa"
                                                                      },
                                                                      {
                                                                          "objeto":  "etiquetaBnt",
                                                                          "acao":  "CLICK"
                                                                      },
                                                                      {
                                                                          "passos":  [
                                                                                         {
                                                                                             "objeto":  "etiquetaAtuais",
                                                                                             "acao":  "CLICK"
                                                                                         },
                                                                                         {
                                                                                             "ms":  300,
                                                                                             "acao":  "WAIT_MS"
                                                                                         }
                                                                                     ],
                                                                          "maxIteracoes":  25,
                                                                          "acao":  "LOOP_WHILE",
                                                                          "condicao":  {
                                                                                           "objeto":  "etiquetaAtuais",
                                                                                           "operador":  "existeElemento"
                                                                                       }
                                                                      },
                                                                      {
                                                                          "entao":  [
                                                                                        {
                                                                                            "acao":  "POPULATE_TEXT",
                                                                                            "objeto":  "etiquetaPesquisaTxt",
                                                                                            "texto":  "${v_EtiquetaSaida}"
                                                                                        },
                                                                                        {
                                                                                            "objeto":  "etiquetaPesquisaIncluir",
                                                                                            "acao":  "CLICK"
                                                                                        }
                                                                                    ],
                                                                          "acao":  "IF_CONDITION",
                                                                          "condicao":  {
                                                                                           "variavel":  "v_EtiquetaSaida",
                                                                                           "operador":  "truthy"
                                                                                       }
                                                                      },
                                                                      {
                                                                          "objeto":  "etiquetaBnt",
                                                                          "acao":  "CLICK"
                                                                      },
                                                                      {
                                                                          "acao":  "WAIT_NOT_ELEMENT",
                                                                          "objeto":  "ampulhetaNotificacaoEtqt",
                                                                          "timeoutMs":  10000
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Abre etiquetaBnt, remove etiquetas não protegidas por c_EtiquetaManterPadrao em etiquetaAtuais, inclui v_EtiquetaSaida e aguarda ampulhetaNotificacaoEtqt sumir.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  300,
                                                                       "maxIteracoes":  25,
                                                                       "timeoutMs":  20000
                                                                   },
                                                       "nome":  "Etiqueta_Tarefas - Excluir Tp0..Tp3 e Incluir Etiqueta",
                                                       "objetosUsados":  [
                                                                             "etiquetaBnt",
                                                                             "etiquetaAtuais",
                                                                             "etiquetaIncluir",
                                                                             "etiquetaPesquisaTxt",
                                                                             "etiquetaPesquisaIncluir",
                                                                             "ampulhetaNotificacaoEtqt"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "Etiqueta_Tarefas",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_tarefa_mod_auto",
                                                       "ativo":  false,
                                                       "subtelaId":  "frame_tarefa_processo",
                                                       "passos":  [
                                                                      {
                                                                          "entao":  [
                                                                                        {
                                                                                            "substatus":  "Data Trânsito...",
                                                                                            "acao":  "SET_STATUS",
                                                                                            "detalhe":  "Extraindo e preenchendo data de trânsito em julgado"
                                                                                        },
                                                                                        {
                                                                                            "atributo":  "Own Text",
                                                                                            "acao":  "GET_ELEMENT_DETAIL",
                                                                                            "objeto":  "tarefaTxtDtTransito",
                                                                                            "variavelDestino":  "t_DtTransito"
                                                                                        },
                                                                                        {
                                                                                            "grupo":  1,
                                                                                            "variavelDestino":  "t_DtTransitoLimpa",
                                                                                            "acao":  "REGEX_PARSE",
                                                                                            "padrao":  "(\\d{2}/\\d{2}/\\d{4})",
                                                                                            "variavelFonte":  "t_DtTransito"
                                                                                        },
                                                                                        {
                                                                                            "acao":  "POPULATE_TEXT",
                                                                                            "objeto":  "tarefaInDtTransito",
                                                                                            "texto":  "${t_DtTransitoLimpa}"
                                                                                        }
                                                                                    ],
                                                                          "acao":  "IF_CONDITION",
                                                                          "condicao":  {
                                                                                           "objeto":  "tarefaInDtTransito",
                                                                                           "operador":  "existeElemento"
                                                                                       }
                                                                      },
                                                                      {
                                                                          "entao":  [
                                                                                        {
                                                                                            "objeto":  "jefTopicoImplantarAgora",
                                                                                            "acao":  "CLICK_IF_UNCHECKED"
                                                                                        },
                                                                                        {
                                                                                            "ms":  350,
                                                                                            "acao":  "WAIT_MS"
                                                                                        },
                                                                                        {
                                                                                            "objeto":  "jefTopicoAdicionar",
                                                                                            "acao":  "CLICK"
                                                                                        }
                                                                                    ],
                                                                          "acao":  "IF_CONDITION",
                                                                          "condicao":  {
                                                                                           "objeto":  "jefTopicoCxIntimacao",
                                                                                           "operador":  "naoExisteElemento"
                                                                                       }
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Executa automações específicas dentro do frame da tarefa: preenchimento da data de trânsito em julgado (tarefaTxtDtTransito -\u003e tarefaInDtTransito) e ativação do Tópico-Síntese JEF.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  350,
                                                                       "maxIteracoes":  5,
                                                                       "timeoutMs":  15000
                                                                   },
                                                       "nome":  "TarefaModAuto - Trânsito em Julgado e Tópico-Síntese JEF",
                                                       "objetosUsados":  [
                                                                             "tarefaTxtDtTransito",
                                                                             "tarefaInDtTransito",
                                                                             "tarefaAlertInfoTxt",
                                                                             "jefTopicoImplantarAgora",
                                                                             "jefTopicoAdicionar",
                                                                             "jefTopicoCxIntimacao"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "TarefaModAuto",
                                                       "urlsAlvo":  [
                                                                        "/pje/Processo/movimentar.seam*",
                                                                        "/pje/Processo/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_dialogo_acao_historico",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "dialogoAcaoHistorico"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Apresenta resumo das últimas fases/eventos do processo quando a regra da tarefa possui Historico = true.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  0,
                                                                       "maxIteracoes":  1,
                                                                       "timeoutMs":  30000
                                                                   },
                                                       "nome":  "DialogoAção_Histórico - Exibir Histórico antes de Movimentar",
                                                       "objetosUsados":  [

                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "DialogoAção_Histórico",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_dialogo_acao",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "modoMatch":  "igual",
                                                                          "regexExtrair":  "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
                                                                          "acao":  "TAB_ACTION_MATCH",
                                                                          "textoEsperado":  "${_Processo_Agora_Tarefa_N}",
                                                                          "objetoVerificar":  "autosNProc",
                                                                          "textoPreencher":  "${_Processo_Agora_Tarefa_N}",
                                                                          "padraoUrl":  "listAutosDigitais.seam",
                                                                          "acaoNaAba":  "preencher",
                                                                          "objetoAcao":  "autosPesquisa"
                                                                      },
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "dialogoAcao"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Preenche autosPesquisa com o CNJ como sinalizador de pronto e abre o seletor de movimento com a sugestão padrão da matriz de 35 regras.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  100,
                                                                       "maxIteracoes":  1,
                                                                       "timeoutMs":  60000
                                                                   },
                                                       "nome":  "DialogoAção - Escolher Movimento de Saída",
                                                       "objetosUsados":  [
                                                                             "autosPesquisa"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "DialogoAção",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_encaminhar_bnt",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "objeto":  "tarefaEncaminharBnt",
                                                                          "acao":  "CLICK"
                                                                      },
                                                                      {
                                                                          "acao":  "WAIT_ELEMENT",
                                                                          "objeto":  "tarefaEncaminharMenu",
                                                                          "timeoutMs":  10000
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Clica no botão tarefaEncaminharBnt (Encaminhar para...) no cabeçalho da tarefa e aguarda a abertura da lista de transições.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  300,
                                                                       "maxIteracoes":  3,
                                                                       "timeoutMs":  10000
                                                                   },
                                                       "nome":  "EncaminharBnt - Abrir Menu Encaminhar para...",
                                                       "objetosUsados":  [
                                                                             "tarefaEncaminharBnt",
                                                                             "tarefaEncaminharMenu"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "EncaminharBnt",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_movimentar_menu_encaminhar",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "substatus":  "Movimentando...",
                                                                          "acao":  "SET_STATUS",
                                                                          "detalhe":  "Encaminhando processo para ${v_Movimento_Selecionado}"
                                                                      },
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "EncaminharBnt"
                                                                      },
                                                                      {
                                                                          "objeto":  "tarefaEncaminharMenu",
                                                                          "acao":  "CLICK"
                                                                      },
                                                                      {
                                                                          "acao":  "WAIT_NOT_ELEMENT",
                                                                          "objeto":  "ampulhetaTarefa",
                                                                          "timeoutMs":  15000
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Aciona EncaminharBnt e clica na opção correspondente a v_MovimentoX dentro de tarefaEncaminharMenu (suporta encadeamento por ;).",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  400,
                                                                       "maxIteracoes":  5,
                                                                       "timeoutMs":  15000
                                                                   },
                                                       "nome":  "Movimentar_MenuEncaminhar - Clicar na Transição Escolhida",
                                                       "objetosUsados":  [
                                                                             "tarefaEncaminharBnt",
                                                                             "tarefaEncaminharMenu",
                                                                             "ampulhetaTarefa"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "Movimentar_MenuEncaminhar",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_movimentar_chk",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "WAIT_NOT_ELEMENT",
                                                                          "objeto":  "ampulhetaListagem",
                                                                          "timeoutMs":  15000
                                                                      },
                                                                      {
                                                                          "acao":  "WAIT_NOT_ELEMENT",
                                                                          "objeto":  "ampulhetaTarefa",
                                                                          "timeoutMs":  15000
                                                                      },
                                                                      {
                                                                          "acao":  "POPULATE_TEXT",
                                                                          "objeto":  "listagemPesquisaTxt",
                                                                          "texto":  ""
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Verifica se o processo encaminhado saiu efetivamente da tarefa atual e limpa o campo listagemPesquisaTxt.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  350,
                                                                       "maxIteracoes":  5,
                                                                       "timeoutMs":  15000
                                                                   },
                                                       "nome":  "Movimentar_Chk - Confirmar Saída do Processo após Encaminhar",
                                                       "objetosUsados":  [
                                                                             "ampulhetaListagem",
                                                                             "ampulhetaTarefa",
                                                                             "tarefaProcessoTarefa",
                                                                             "listagemPesquisaTxt"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "Movimentar_Chk",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_listagem_chk",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "atributo":  "Own Text",
                                                                          "acao":  "GET_ELEMENT_DETAIL",
                                                                          "objeto":  "listagemPaginador",
                                                                          "variavelDestino":  "t_PaginadorTxt"
                                                                      },
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "listagemChk"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Avança contador sequencial ou página da listagem (listagemPaginador) até concluir a quantidade configurada.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  200,
                                                                       "maxIteracoes":  5,
                                                                       "timeoutMs":  10000
                                                                   },
                                                       "nome":  "Listagem_Chk - Atualizar Saldo e Paginação da Listagem",
                                                       "objetosUsados":  [
                                                                             "listagemPaginador",
                                                                             "listagemProcessoItem"
                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "Listagem_Chk",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   },
                                                   {
                                                       "status":  "importado_pad",
                                                       "id":  "pad_dialogo_loop",
                                                       "ativo":  false,
                                                       "subtelaId":  "painel_tarefas",
                                                       "passos":  [
                                                                      {
                                                                          "acao":  "CALL_SUBFLOW",
                                                                          "subfluxo":  "dialogoLoop"
                                                                      }
                                                                  ],
                                                       "categoria":  "subfluxo",
                                                       "descricao":  "Ao finalizar o lote sequencial, consulta se o usuário deseja continuar mais um lote ou encerrar.",
                                                       "origem":  "interno",
                                                       "limites":  {
                                                                       "delayMs":  0,
                                                                       "maxIteracoes":  1,
                                                                       "timeoutMs":  60000
                                                                   },
                                                       "nome":  "DialogoLoop - Controle de Repetição de Lote",
                                                       "objetosUsados":  [

                                                                         ],
                                                       "contextoId":  "pje_trf1_1g",
                                                       "nomePad":  "DialogoLoop",
                                                       "urlsAlvo":  [
                                                                        "/pje/ng2/dev.seam#/painel-usuario-interno*",
                                                                        "/pje/ng2/*",
                                                                        "https://frontend.prd.cnj.cloud/*"
                                                                    ],
                                                       "gatilho":  "manual",
                                                       "execucaoParalela":  false
                                                   }
                                               ],
                          "tabelaMenuMovimentos":  [
                                                       {
                                                           "Movimento_Selecionado":  "^(.*)PADRÃO(.*)assinado(.*) pelo sistema(.*)$",
                                                           "Tarefa_Cadastrada":  "Escolher expediente padrão e prazo",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  0,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Preparar comunicação e outros expedientes",
                                                           "Tarefa_Cadastrada":  "Escolher rotina de comunicações e outros expedientes",
                                                           "VisualizarAutos":  false,
                                                           "VisualizarEtiqueta":  0,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  true,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Avaliar ato judicial URGENTE proferido",
                                                           "VisualizarAutos":  false,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Avaliar ato judicial proferido",
                                                           "VisualizarAutos":  false,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Triagem inicial URGENTES",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Triagem inicial",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Recebidos da rotina de comunicações e outros expedientes",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  true,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Recebidos da rotina de comunicações e outros expedientes - com manifestação",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  true,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Aguardar prazos em aberto",
                                                           "Tarefa_Cadastrada":  "^(.*)Aguardando prazo automático$",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Suspender ou sobrestar processo",
                                                           "Tarefa_Cadastrada":  "Definir prazo e tipo de sobrestamento",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  0,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  true,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Conclusão para despacho - GAB",
                                                           "Tarefa_Cadastrada":  "Minutar Despacho - Gabinete",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  0,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Conclusão para decisão - GAB",
                                                           "Tarefa_Cadastrada":  "Minutar Decisão - Gabinete",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  0,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Conclusão para julgamento - GAB",
                                                           "Tarefa_Cadastrada":  "Minutar Sentença - Gabinete",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  0,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Conclusão para despacho - SEC",
                                                           "Tarefa_Cadastrada":  "Minutar Despacho - Secretaria",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  true,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Conclusão para decisão - SEC",
                                                           "Tarefa_Cadastrada":  "Minutar Decisão - Secretaria",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  true,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Conclusão para julgamento - SEC",
                                                           "Tarefa_Cadastrada":  "Minutar Sentença - Secretaria",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  0,
                                                           "Historico":  true,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Assinar Despacho - Gabinete",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Assinar Decisão - Gabinete",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Assinar Sentença - Gabinete",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Assinar Despacho - Secretaria",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  0,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Assinar Decisão - Secretaria",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  0,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Assinar Sentença - Secretaria",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  0,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Revisar Despacho - Gabinete",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Revisar Decisão - Gabinete",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Revisar Sentença - Gabinete",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Revisar Despacho - Secretaria",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Revisar Decisão - Secretaria",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Revisar Sentença - Secretaria",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Pendentes de análise SISBAJUD",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Pendentes de análise RENAJUD",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Pendentes de análise INFOJUD",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "",
                                                           "Tarefa_Cadastrada":  "Pendentes de análise - outros convênios",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  1,
                                                           "EtiquetaTarefaTp1":  true,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Certificar trânsito em julgado",
                                                           "Tarefa_Cadastrada":  "Certificar trânsito em julgado - Definir data",
                                                           "VisualizarAutos":  true,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Certificar automaticamente",
                                                           "Tarefa_Cadastrada":  "Processos certificados com trânsito em julgado",
                                                           "VisualizarAutos":  false,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       },
                                                       {
                                                           "Movimento_Selecionado":  "Arquivar",
                                                           "Tarefa_Cadastrada":  "Definir tipo de arquivamento",
                                                           "VisualizarAutos":  false,
                                                           "VisualizarEtiqueta":  -1,
                                                           "EtiquetaTarefaTp1":  false,
                                                           "EtiquetaTarefaTp2":  false,
                                                           "EtiquetaTarefaTp3":  false,
                                                           "VerificarPrazos":  -1,
                                                           "Historico":  false,
                                                           "Habilitado":  true
                                                       }
                                                   ],
                          "isolamento":  "fechado_poo",
                          "variaveisInternasSemaforo":  [
                                                            {
                                                                "valorPadrao":  "",
                                                                "tipo":  "string",
                                                                "descricao":  "Semáforo interno (Mutex=1) do contexto PJe que impede aberturas concorrentes dos Autos entre múltiplos frames/processos.",
                                                                "nome":  "s_AberturaAutosLock",
                                                                "semaforo":  {
                                                                                 "ativo":  true,
                                                                                 "leaseMs":  15000,
                                                                                 "timeoutMs":  8000,
                                                                                 "maxPermissoes":  1
                                                                             }
                                                            },
                                                            {
                                                                "valorPadrao":  false,
                                                                "tipo":  "boolean",
                                                                "descricao":  "Semáforo interno do contexto PJe para sincronizar a ativação única do Tópico-Síntese no frame da tarefa.",
                                                                "nome":  "s_TopicoSinteseLock",
                                                                "semaforo":  {
                                                                                 "ativo":  true,
                                                                                 "leaseMs":  12000,
                                                                                 "timeoutMs":  6000,
                                                                                 "maxPermissoes":  1
                                                                             }
                                                            }
                                                        ],
                          "execucaoContexto":  "paralelo"
                      }
                  ],
    "variaveisGlobaisPreDefinidas":  [
                                         {
                                             "valorPadrao":  "",
                                             "tipo":  "string",
                                             "descricao":  "Número CNJ compartilhado entre contextos distintos (ex.: PJe -\u003e SEI / e-Proc).",
                                             "nome":  "g_UltimoProcessoCompartilhado",
                                             "semaforo":  {
                                                              "ativo":  true,
                                                              "leaseMs":  15000,
                                                              "timeoutMs":  -1,
                                                              "maxPermissoes":  1,
                                                              "modo":  "rwlock",
                                                              "chaveAcesso":  "",
                                                              "tempoBloqueioSeg":  15,
                                                              "esperaSeg":  "-1",
                                                              "retencaoEscritaMs":  0
                                                          }
                                         },
                                         {
                                             "valorPadrao":  "[]",
                                             "tipo":  "json",
                                             "descricao":  "Fila sincronizada por semáforo para trocar resultados estruturados entre múltiplos contextos e processos.",
                                             "nome":  "g_FilaResultadosContextos",
                                             "semaforo":  {
                                                              "ativo":  true,
                                                              "leaseMs":  15000,
                                                              "timeoutMs":  -1,
                                                              "maxPermissoes":  1,
                                                              "modo":  "rwlock",
                                                              "chaveAcesso":  "",
                                                              "tempoBloqueioSeg":  15,
                                                              "esperaSeg":  "-1",
                                                              "retencaoEscritaMs":  0
                                                          }
                                         }
                                     ]
}