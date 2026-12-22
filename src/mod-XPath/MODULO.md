<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Inspetor XPath e Estilos
- Origem: src/mod-XPath/MODULO.md
- Hash: 00ffde9d6d56e6d6ac52026a902f1460
- Sign: 4035b15b11859ac102972cf2fd804a656f53e62fa6a65478913b964cb840643e
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/mod-XPath

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Inspetor em tempo real (Ctrl+Alt+Shift / Ctrl+Shift+Insert), captura cross-frame e painel de mapeamento de elementos.

## Inventario Real de Arquivos (7)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `ajuda.html` | 94 | Fragmento de Central de Ajuda do módulo Mapeamento Manual (XPath / CSS) e Estilos/Temas |
| `mod-xpath.js` | 584 | ModuloXPath (window.JusGovModuloXPath) |
| `opcoes.html` | 96 | Fragmento de Opções do módulo Mapeamento Manual Avançado (XPath / CSS) e Estilos/Temas Personalizados |
| `options-estilos-temas.js` | 679 | OptionsEstilosTemas (self.JusGovOptionsEstilosTemas) extends BaseModulo |
| `options-mapeamento.js` | 847 | OptionsMapeamento (window.JusGovOptionsMapeamento) |
| `xpath-inspetor-ui.js` | 763 | XPathInspetorUi (self.JusGovXPathInspetorUi) extends BaseModulo |
| `xpath-regras-inspetor.js` | 683 | RegrasEInspetorDOM (window.JusGovRegrasEInspetor) |
