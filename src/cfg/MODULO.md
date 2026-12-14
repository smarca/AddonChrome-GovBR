<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/MODULO.md
- Hash: 8be2f12acf33ea9e7510e319b384bb54
- Sign: 90a0b9d5227bd60bcc6d9ac36900c92fbd8c4f6f64d7217467ede6425adea27a
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/cfg

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Nucleo de orquestracao da extensao (Service Worker background, popup, options, onboarding, defaults e folhas de estilo globais).

## Inventario Real de Arquivos (25)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `background.js` | 1114 | - |
| `catalogo-elementos-sistemas.json` | 19 | - |
| `cfg-defaults.js` | 448 | - |
| `dados-forenses.json` | 176 | - |
| `editor_demo.js` | 590 | * Controlador modular para o Editor HTML Online Demo (contenteditable) |
| `editor_demo_helpers.js` | 114 | - |
| `estilos-temas.json` | 195 | - |
| `exemplos.js` | 651 | - |
| `exemplos.json` | 1647 | - |
| `global.css` | 265 | Centralizar variáveis de temas, reset base, botões, inputs, |
| `interface.json` | 279 | - |
| `lib-background.js` | 574 | LibBackground (self.JusGovLibBackground) extends BaseModulo |
| `onboarding.css` | 124 | Folha de estilos dedicada extraída de onboarding.html (ENG-00) |
| `onboarding.html` | 34 | Página HTML da extensão JusGovBR |
| `onboarding.js` | 164 | Tela dedicada de seleção inicial de perfil na 1ª instalação (FEAT-80) |
| `options.css` | 1314 | Folha de estilos específica de options.html (herda tokens, |
| `options.html` | 303 | Página de Opções, Configurações Globais, Sandbox Interativo, Central de Ajuda e Wiki Forense |
| `options.js` | 3268 | - |
| `options-laboratorio.js` | 517 | OptionsLaboratorio (window.JusGovOptionsLaboratorio) |
| `perfis.json` | 250 | - |
| `popup.css` | 452 | Folha de estilos dedicada extraída de popup.html (ENG-00) |
| `popup.html` | 109 | Interface do Action Popup (janela rápida ao clicar no ícone da extensão) |
| `popup.js` | 1342 | - |
| `popup-ui-helpers.js` | 232 | - |
| `regras-sistema.json` | 152 | - |
