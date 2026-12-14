<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/pacotes/Base.md
- Hash: 661e730534ab8e2bb9924a9a55981de9
- Sign: f23c8c17d01cbf46c3debeef60dc9426ca52f15111542fdb98c42aebc6bcadcc
- ============================================================================ -->

# Contexto: Pje1g-Trf1-Base - Automação Base

- data: 12/12/2026 23:45:00
- linguagemPadrao: marca
- canal: beta
- habilitado: false
- urlsBase: https://pje1g.trf1.jus.br/
- escopoExecucao: global_browser
- permitirExecucoesParalelas: false
- sempreAtivo: false
- modoPartida: manual_guia
- dominiosAutoAtivacao: https://pje1g.trf1.jus.br/*

## Vinculos de Variaveis DOM
| Variavel | Objeto | Indice | Propriedade | Eventos | AoMudarRotina | Regex |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Listagem-Setor | Nome-Tarefa | 1 | Text | auto | - | - |
| Listagem-Tarefa | Nome-Tarefa | 1 | Text | auto | - | - |
| Selecionado-Tarefa | Tarefa-Dados | 1 | Text | auto | - | - |
| Selecionado-Setor | Tarefa-Dados | 1 | Text | auto | - | - |
| Selecionado-Processo_Tipo | Tarefa-Dados | 1 | Text | auto | - | - |
| Autos-Processo | Autos | 1 | Text | auto | - | - |
| Autos-Tipo | Autos | 1 | Text | auto | - | - |
| ForadoAr | ForadoAr | 1 | Text | auto | - | - |
| Selecionado-Processo | Tarefa-Dados | 1 | Text | auto | - | - |

## Subtelas, Subframes & Estados
| ID | Tipo | Pai | Nome | Rotas | Excluir Rotas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Painel-Interno | janela | - | Painel-Interno | /pje/ng2/dev.seam#/painel-usuario-interno | - |
| Consulta-Processo | janela | Painel-Interno | Consulta-Processo | /pje/Processo/ConsultaProcesso/Detalhe/* | - |

## Objetos DOM
| ID | Subtela | Tipo | Seletor | Descricao |
| :--- | :--- | :--- | :--- | :--- |
| Autos | Consulta-Processo | CSS | .titulo-topo | Autos Abertos para Leitura |
| Autos | Consulta-Processo | CSS | .titulo-topo-desktop | Autos Abertos para Leitura |
| BntAutos | Painel-Interno | CSS | #frameTarefas > * > div.col-md-5.btn-toolbar:nth-of-type(4) > button.btn.btn-sm:nth-of-type(3) > i.fa.fa-book | Lado Direito: Botão Ler Autos |
| BntAutos | Painel-Interno | CSS | #frameTarefas > div.vcenter.col-md-12 > div.col-md-5.btn-toolbar:nth-of-type(4) > button.btn.btn-sm:nth-of-type(3) > i.fa.fa-book | Lado Direito: Botão Ler Autos |
| ForadoAr | painel_tarefas | CSS | #overlay-servico-1 | Sistema Fora do Ar |
| Nome-Tarefa | Painel-Interno | CSS | .nome-tarefa | Lado Esquerdo : Lista de Processos |
| Tarefa-Dados | Painel-Interno | CSS | .processo-publico | Lado Direito: Processo |

## Metodo Primario: Cmd_VerificarIgualdadeProcessos - Verificar Processos
- subtela: painel_tarefas
- gatilho: manual
- ativo: true
- concorrencia: sequencial
- rotas: https://pje1g.trf1.jus.br/

```marca
status("Executando...");
if ($_Selecionado-Processo === "") {
}
```
