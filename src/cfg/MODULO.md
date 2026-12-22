<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/MODULO.md
- Hash: 3425cd78772bce9ae3c246d99eeb5cab
- Sign: 8254bba2360430e2ac28166200219bd42422d7f4c005690935397713e3c48284
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/cfg

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Nucleo de orquestracao da extensao (Service Worker background, popup, options, onboarding, defaults e folhas de estilo globais).

## Inventario Real de Arquivos (38)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `background.js` | 3705 | Configurações & Núcleo |
| `catalogo-elementos-sistemas.json` | 28 | Configurações & Núcleo |
| `cfg-defaults.js` | 573 | Configurações & Núcleo |
| `dados-forenses.json` | 181 | Configurações & Núcleo |
| `editor_demo.js` | 713 | Configurações & Núcleo |
| `editor_demo_helpers.js` | 237 | Configurações & Núcleo |
| `estilos-temas.json` | 644 | Configurações & Núcleo |
| `exemplos.js` | 711 | Configurações & Núcleo |
| `exemplos.json` | 1811 | Configurações & Núcleo |
| `global.css` | 634 | Fonte unica de verdade visual reutilizando color-scheme |
| `interface.json` | 284 | Configurações & Núcleo |
| `lib-background.js` | 847 | LibBackground (self.JusGovLibBackground) extends BaseModulo |
| `offscreen.html` | 36 | Host único do Offscreen Document do addon (ativado sob demanda), |
| `offscreen.js` | 573 | JusGovOffscreenHost (self.JusGovOffscreenHost) |
| `onboarding.css` | 133 | Folha de estilos dedicada extraída de onboarding.html (ENG-00) |
| `onboarding.html` | 45 | Página HTML da extensão JusGovBR |
| `onboarding.js` | 290 | Configurações & Núcleo |
| `options-laboratorio.js` | 719 | OptionsLaboratorio (window.JusGovOptionsLaboratorio) |
| `options.css` | 1502 | Folha de estilos específica de options.html (herda tokens, |
| `options.html` | 393 | Página de Opções, Configurações Globais, Sandbox Interativo, Central de Ajuda e Wiki Forense |
| `options.js` | 3991 | Configurações & Núcleo |
| `perfis.json` | 255 | Configurações & Núcleo |
| `popup-ui-helpers.js` | 443 | Configurações & Núcleo |
| `popup.css` | 531 | Folha de estilos dedicada extraída de popup.html (ENG-00) |
| `popup.html` | 123 | Interface do Action Popup (janela rápida ao clicar no ícone da extensão) |
| `popup.js` | 1830 | Configurações & Núcleo |
| `regras-sistema.json` | 157 | Configurações & Núcleo |
| `sidepanel.css` | 1101 | Estilos dos 3 modos do Painel Lateral (Monitor, Debug e Dividir) com |
| `sidepanel.html` | 279 | Painel Lateral Nativo (chrome.sidePanel + fallback Janela Lateral Acoplada) |
| `sidepanel.js` | 3646 | Controlador global em tempo real do Painel Lateral (chrome.sidePanel |
| `mod-debug/debug-algoritmos.js` | 1689 | DebugAlgoritmos (window.JusGovDebugAlgoritmos) |
| `mod-debug/debug-fuzzing.js` | 707 | DebugFuzzing (window.JusGovDebugFuzzing) |
| `mod-debug/debug-geradores.js` | 601 | DebugGeradores (window.JusGovDebugGeradores) |
| `mod-debug/debug-integridade.js` | 545 | DebugIntegridade (self.JusGovDebugIntegridade) |
| `mod-debug/debug-mascaras.js` | 1652 | DebugMascaras (window.JusGovDebugMascaras) |
| `mod-debug/debug-selecao.js` | 3709 | DebugSelecao (window.JusGovDebugSelecao) |
| `mod-debug/debug-verificadores.js` | 952 | DebugVerificadores (window.JusGovDebugVerificadores) |
| `mod-debug/mod-debug.js` | 536 | ModuloDebug (window.JusGovModuloDebug) |
