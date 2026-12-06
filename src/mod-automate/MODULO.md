# MODULO / BIBLIOTECA: src/mod-automate

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Motor declarativo de automacao por contextos (Linguagem Marca .marca/.md/.json), Studio IDE, eventos reativos e pacotes sequenciais.

## Inventario Real de Arquivos (14)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `automate-barra-pje.js` | 3001 | AutomateBarraPje (self.JusGovAutomateBarraPje) extends BaseModulo |
| `automate-contextos.js` | 438 | AutomateContextos (self.JusGovAutomateContextos) extends BaseModulo |
| `automate-dialogos.js` | 931 | Substituir nativamente os dialogos do Power Automate Desktop (`DialogoCFG` AdaptiveCard, |
| `automate-espera.js` | 689 | Executar algoritmos declarativos de espera de objetos (aguardar elemento aparecer, |
| `automate-fluxo-movimentos.js` | 68 | AutomateFluxoMovimentos (self.JusGovAutomateFluxoMovimentos) extends BaseModulo |
| `automate-fluxo-tarefas.js` | 67 | AutomateFluxoTarefas (self.JusGovAutomateFluxoTarefas) extends BaseModulo |
| `automate-motor-fluxo.js` | 3503 | Manter o estado de variaveis da automacao, interpretar passos declarativos JSON |
| `automate-parser-md.js` | 1860 | JusGovAutomateParserMd (self.JusGovAutomateParserMd / window.JusGovAutomateParserMd) extends BaseModulo |
| `automate-studio.html` | 132 | Studio Dedicado de Automação por Contextos (Aba Ampliada |
| `automate-studio.js` | 8613 | JusGovOptionsAutomate (window.JusGovOptionsAutomate) |
| `automate-studio-visual.js` | 1472 | JusGovOptionsAutomateVisual (window.JusGovOptionsAutomateVisual) |
| `mod-automate.js` | 2274 | Orquestrar o Modulo de Automacao PJe de forma 100% isolada e desacoplada, |
| `opcoes.html` | 58 | Fragmento de Opções do módulo Automação de Tarefas (Canal Beta) |
| `popup.html` | 60 | Fragmento do Minipopup do módulo Automação de Tarefas |
