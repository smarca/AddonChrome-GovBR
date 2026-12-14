<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Produtividade e Pomodoro
- Origem: src/mod-produt/MODULO.md
- Hash: 29532a97d188ab5b7dda6ba8dde92dc4
- Sign: 9d361fb85a8a452745c66852abe9938dd8e9577220ed6d106c66d192b972aa31
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/mod-produt

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Produtividade, Pomodoro adaptativo, controle de tempo de trabalho, bem-estar, audio offscreen e sincronizacao CRDT.

## Inventario Real de Arquivos (19)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `lib-produt-bem-estar.js` | 324 | BemEstarPomodoro (self.JusGovBemEstarPomodoro) |
| `mod-produt.js` | 577 | ModuloProdutividade (self.JusGovModuloProdutividade) |
| `opcoes.html` | 167 | Fragmento de Opções do módulo Produtividade e Pomodoro Inteligente |
| `options-pomodoro-inteligente.js` | 169 | JusGovOptionsPomodoroInteligente (window.JusGovOptionsPomodoroInteligente) |
| `produt-audio-offscreen.html` | 22 | - |
| `produt-audio-offscreen.js` | 199 | ProdutAudioPcSpeaker (self.JusGovProdutAudioPcSpeaker) |
| `produt-barra-backdrop.js` | 71 | ProdutBarraBackdrop (self.JusGovProdutBarraBackdrop) extends BaseModulo |
| `produt-barra-geometria.js` | 458 | ProdutBarraGeometria (self.JusGovProdutBarraGeometria) extends BaseModulo |
| `produt-barra-injecao.js` | 2624 | ProdutBarraInjecao (self.JusGovProdutBarraInjecao) extends BaseModulo |
| `produt-bem-estar-cards.js` | 483 | - |
| `produt-estado-trabalho.js` | 562 | ProdutEstadoTrabalho (self.JusGovProdutEstadoTrabalho) extends BaseModulo |
| `produt-estatisticas-inteligente.js` | 235 | JusGovEstatisticaInteligenteDB (self.JusGovEstatisticaInteligenteDB) extends BaseModulo |
| `produt-ipc.js` | 413 | ProdutIpcRouter (self.JusGovProdutIpcRouter) extends BaseModulo |
| `produt-motor-ciclos.js` | 656 | ProdutMotorCiclos (self.JusGovProdutMotorCiclos) extends BaseModulo |
| `produt-motor-descanso.js` | 727 | ProdutMotorDescanso (self.JusGovProdutMotorDescanso) extends BaseModulo |
| `produt-motor-flexivel.js` | 518 | ProdutMotorFlexivel (self.JusGovProdutMotorFlexivel) extends BaseModulo |
| `produt-planos-inteligente.js` | 160 | JusGovPomodoroInteligente (self.JusGovPomodoroInteligente) extends BaseModulo |
| `produt-resumo-ui.js` | 372 | ProdutResumoUi (self.JusGovProdutResumoUi) extends BaseModulo |
| `produt-sync-nuvem.js` | 353 | ProdutSyncNuvem (self.JusGovProdutSyncNuvem) extends BaseModulo |
