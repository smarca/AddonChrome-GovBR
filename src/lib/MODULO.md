<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/MODULO.md
- Hash: 107bfc8afa44bcf2baffc9ae6c59005c
- Sign: fcbde121a55c7580edaace85a0e64a87e696f729c695bbfa1f9fb89a4b29f072
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/lib

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Bibliotecas transversais compartilhadas (BaseModulo, injecao MV3, escopo URL, montador de UI, temas, componentes top-layer e toasts).

## Inventario Real de Arquivos (11)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `lib-base-modulo.js` | 217 | - |
| `lib-block-addon.js` | 165 | JusGovBlockAddon (self.JusGovBlockAddon / window.JusGovBlockAddon) |
| `lib-escopo-url.js` | 233 | GerenciadorEscopoUrl (self.JusGovLibEscopoUrl / window.JusGovLibEscopoUrl) |
| `lib-geradores.js` | 547 | JusGovGeradores (self.JusGovGeradores / window.JusGovGeradores) |
| `lib-injecao.js` | 604 | JusGovInjecaoScripts (self.JusGovInjecaoScripts / window.JusGovInjecaoScripts) |
| `lib-montador-ui.js` | 379 | MontadorUI (self.JusGovMontadorUI) extends BaseModulo + helper self.JusGovAguardarMontagemUI(fn) |
| `lib-ui-ancorado.js` | 370 | GerenciadorUiAncorado (self.JusGovLibUiAncorado / window.JusGovLibUiAncorado) |
| `lib-ui-componentes.js` | 164 | JusGovLibUiComponentes (self.JusGovLibUiComponentes / window.JusGovLibUiComponentes) |
| `lib-ui-tela.js` | 368 | GerenciadorUiTela (self.JusGovLibUiTela / window.JusGovLibUiTela) |
| `lib-ui-tema.js` | 114 | JusGovLibUiTema (self.JusGovLibUiTema / window.JusGovLibUiTema) |
| `lib-urls.js` | 176 | JusGovUrls (self.JusGovUrls / window.JusGovUrls) |
