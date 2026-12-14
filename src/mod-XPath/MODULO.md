<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Inspetor XPath e Estilos
- Origem: src/mod-XPath/MODULO.md
- Hash: ce04b505e69b16f58cd0f708c030bf24
- Sign: e09685f0be86ece0bfafae27507bb8a5da00259e52fe5971aa564d7ee79e0e44
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/mod-XPath

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Inspetor em tempo real (Ctrl+Alt+Shift / Ctrl+Shift+Insert), captura cross-frame e painel de mapeamento de elementos.

## Inventario Real de Arquivos (7)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `ajuda.html` | 88 | Fragmento de Central de Ajuda do módulo Mapeamento Manual (XPath / CSS) e Estilos/Temas |
| `mod-xpath.js` | 426 | ModuloXPath (window.JusGovModuloXPath) |
| `opcoes.html` | 90 | Fragmento de Opções do módulo Mapeamento Manual Avançado (XPath / CSS) e Estilos/Temas Personalizados |
| `options-estilos-temas.js` | 539 | OptionsEstilosTemas (self.JusGovOptionsEstilosTemas) extends BaseModulo |
| `options-mapeamento.js` | 705 | OptionsMapeamento (window.JusGovOptionsMapeamento) |
| `xpath-inspetor-ui.js` | 667 | XPathInspetorUi (self.JusGovXPathInspetorUi) extends BaseModulo |
| `xpath-regras-inspetor.js` | 512 | RegrasEInspetorDOM (window.JusGovRegrasEInspetor) |
