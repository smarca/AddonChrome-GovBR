<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca de Seletores DOM/XPath
- Origem: src/lib-seletor/MODULO.md
- Hash: 306410333a0e0f4beb5e7a497f2a43b7
- Sign: be7a045bb6a0f124ea8a36155715a9bcff360db42a42f6aaf8bafb2ace29eeef
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/lib-seletor

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Motor de seletores CSS/XPath/Texto/PAD, travessia cross-iframe (>>), XPath reverso e dialogo visual de mapeamento.

## Inventario Real de Arquivos (4)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `lib-seletor.js` | 1042 | Resolver objetos de UI declarados em automate-dados.json (ou registrados |
| `lib-seletor-dialogo.js` | 1515 | DialogoMapeamentoRegra (window.JusGovDialogoMapeamentoRegra) |
| `lib-seletor-extratores.js` | 1070 | XPathExtratores (self.JusGovXPathExtratores) extends BaseModulo |
| `lib-seletor-pad.js` | 232 | AutomateSeletoresPad (self.JusGovAutomateSeletoresPad) extends BaseModulo |
