<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Produtividade e Pomodoro
- Origem: src/mod-produt/MODULO.md
- Hash: c38ea870d1afbe21e160424a614de75d
- Sign: 37f927a5ed3849c73af906347881385cfd3c3c82b9c39f6ead881c4fea687585
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/mod-produt

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Produtividade, Pomodoro adaptativo, controle de tempo de trabalho, bem-estar, audio offscreen e sincronizacao CRDT.

## Inventario Real de Arquivos (18)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `lib-produt-bem-estar.js` | 446 | BemEstarPomodoro (self.JusGovBemEstarPomodoro) |
| `mod-produt.js` | 713 | ModuloProdutividade (self.JusGovModuloProdutividade) |
| `opcoes.html` | 172 | Fragmento de Opções do módulo Produtividade e Pomodoro Inteligente |
| `options-pomodoro-inteligente.js` | 307 | JusGovOptionsPomodoroInteligente (window.JusGovOptionsPomodoroInteligente) |
| `produt-audio-offscreen.js` | 329 | ProdutAudioPcSpeaker (self.JusGovProdutAudioPcSpeaker) |
| `produt-barra-backdrop.js` | 196 | ProdutBarraBackdrop (self.JusGovProdutBarraBackdrop) extends BaseModulo |
| `produt-barra-geometria.js` | 581 | ProdutBarraGeometria (self.JusGovProdutBarraGeometria) extends BaseModulo |
| `produt-barra-injecao.js` | 2843 | ProdutBarraInjecao (self.JusGovProdutBarraInjecao) extends BaseModulo |
| `produt-bem-estar-cards.js` | 608 | - |
| `produt-estado-trabalho.js` | 686 | ProdutEstadoTrabalho (self.JusGovProdutEstadoTrabalho) extends BaseModulo |
| `produt-estatisticas-inteligente.js` | 388 | JusGovEstatisticaInteligenteDB (self.JusGovEstatisticaInteligenteDB) extends BaseModulo |
| `produt-ipc.js` | 514 | ProdutIpcRouter (self.JusGovProdutIpcRouter) extends BaseModulo |
| `produt-motor-ciclos.js` | 823 | ProdutMotorCiclos (self.JusGovProdutMotorCiclos) extends BaseModulo |
| `produt-motor-descanso.js` | 851 | ProdutMotorDescanso (self.JusGovProdutMotorDescanso) extends BaseModulo |
| `produt-motor-flexivel.js` | 661 | ProdutMotorFlexivel (self.JusGovProdutMotorFlexivel) extends BaseModulo |
| `produt-planos-inteligente.js` | 290 | JusGovPomodoroInteligente (self.JusGovPomodoroInteligente) extends BaseModulo |
| `produt-resumo-ui.js` | 494 | ProdutResumoUi (self.JusGovProdutResumoUi) extends BaseModulo |
| `produt-sync-nuvem.js` | 490 | ProdutSyncNuvem (self.JusGovProdutSyncNuvem) extends BaseModulo |
